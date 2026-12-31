import { rehearse } from '../shared/buildings/fine-skin.js';
import { AREAS, loaders } from '../areas/registry.js';
export function loadAreas({ view, live, $, canvas, press, world, areas, rooms, chosen, kit, light, film, scene, camera, walk, TX, TZ, play }) {
const descriptors = {};
// 每區顯示與否只在這裡決定：方塊模式、是否已載入、室內要隱藏的區
function swap(all = false) {
  for (const a of AREAS) {
    const done = !!areas[a] && (all || !view.solidView);
    world.stand[a].visible = !done;
    if (areas[a]) areas[a].group.visible = done && (all || !rooms.hidden.includes(a) && descriptors[a].visible(view.distant));
  }
  view.dirty = true;
}
$('blocks').onclick = () => {
  view.solidView = !view.solidView;
  press('blocks', view.solidView);
  swap();
  canvas.focus();
};
// 聲音預設關閉，按下按鈕後才開始
let loud = false;
$('sound').onclick = () => { loud = !loud; press('sound', loud); areas.life?.sound?.enable(loud); canvas.focus(); };
// 需時較長的著色器可在建模前先開始編譯
const compile = async group => { await light.sky; return film.compile(group, scene, camera); };
kit.warm = group => { light.dress(group); return compile(group); };
// 只編譯，不改材質。遲來的模型先等著色器在背景編譯好才加入場景，否則第一次繪製會停住幾秒
kit.compile = compile;
// 起點附近遲來的模型在這裡登記，near 等它們一起完成
const late = [];
kit.wait = promise => { late.push(Promise.race([promise, new Promise(go => setTimeout(go, 12000))])); return promise; };   // 最多等 12 秒，背景執行緒出錯也不會卡住
// 各區平行下載。建模分開排程，讓畫面、輸入和背景執行緒的回覆穿插執行。
const code = new Map(chosen.map(name => [name, loaders[name]().then(m => descriptors[name] = m.default)]));
const fetched = Promise.allSettled(code.values());
kit.pause = () => new Promise(done => setTimeout(done));
// 商店街和房屋同時顯示。先取貨品和材質，再於背景編譯。
kit.film = film;
const market = chosen.includes('houses') && import('../market.js')
  .then(m => m.buildMarket(kit, light))
  .catch(error => { console.error('[market]', error); });
fetched.then(() => {
  if (['houses', 'fine', 'garden'].some(a => chosen.includes(a))) { const { lit, plain } = rehearse(kit); kit.warm(lit).catch(() => {}); kit.compile(plain).catch(() => {}); }
});
// 先建城內，玩家站在廣場看到的都在這裡。店鋪由背景執行緒建造，所以最先交出。城內各區建好、著色器仍在編譯時，才開始建城外
function schedule() {
const rank = name => descriptors[name]?.priority ?? 30;
const first = chosen.filter(a => rank(a) < 20).sort((a, b) => rank(a) - rank(b)), rest = chosen.filter(a => rank(a) >= 20);
let left = first.length, open; const built = new Promise(go => { open = go; if (!left) go(); });
async function load(name) {
  let counted = !first.includes(name);
  const count = () => { if (!counted) { counted = true; if (!--left) open(); } };
  try {
    await fetched;
    const module = await code.get(name);
    await kit.pause();
    const made = await module.build(kit);
    count();
    if (!made?.group) return;
    made.group.name = name;
    light.dress(made.group);
    // 先在背景編譯著色器，加入場景時才不會停頓
    const [, shops] = await Promise.all([compile(made.group), name === 'houses' && market]);
    if (shops) {
      made.group.add(shops.group);
      shops.group.position.set(-kit.TX, 0, -kit.TZ);
      walk.add('market', shops.solids.map(s => ({ ...s, x:s.x - TX, z:s.z - TZ })));
      for (const target of shops.targets) play.target(target);
      globalThis.streetSample = shops;
      shops.show(true);
    }
    scene.add(made.group);
    areas[name] = made;
    // 城外的區以世界座標交出 solids，標明 world:true
    if (made.solids) walk.add(name, module.space === 'world' ? made.solids.map(s => ({ ...s, x:s.x - TX, z:s.z - TZ })) : made.solids);
    if (made.movers) walk.follow(made.movers);
    if (made.rooms) rooms.add(module.space === 'world' ? made.rooms.map(r => ({ ...r, x:r.x - TX, z:r.z - TZ, lights:r.lights?.map(l => ({ ...l, x:l.x - TX, z:l.z - TZ })) })) : made.rooms);
    if (made.sound) { $('sound').hidden = false; if (loud) made.sound.enable(true); }
    swap();
  } catch (error) { console.error(`[${name}]`, error); } finally { count(); }
}
// 天光遮蔽由上方畫一次全鎮得出，最遠只看 53 公尺，城外後來加入的區不影響廣場
const settle = () => { light.paintLamps(); swap(true); light.survey(areas); swap(); };
// near：起點附近齊備，可以開始走動。ready：全層齊備
const near = Promise.all(first.map(load)).then(() => Promise.all(late)).then(() => { settle(); live.journey.near(); });
// 先建道路和水域。其餘城外建模等到起點可操作，避免搶佔城內編譯的時間。
const outer = Promise.all(rest.map(async name => {
  await (rank(name) === 20 ? built : near);
  return load(name);
}));
const ready = Promise.all([near, outer]).then(() => {
  // 動物避開路旁的圍欄、營地和遺跡
  if (areas.beasts?.ground) for (const s of areas.wayside?.solids ?? []) if (s.kind !== 'ramp') areas.beasts.ground.block(s.x, s.z, s.r ?? Math.min(6, Math.hypot(s.w, s.d) / 2));
  if (rest.length) settle(); live.journey.ready(); });
return { near, ready };
}
const scheduled = fetched.then(schedule);
const near = scheduled.then(s => s.near), ready = scheduled.then(s => s.ready);
return { near, ready, swap };
}
