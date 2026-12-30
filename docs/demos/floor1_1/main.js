import * as THREE from 'three';
import { AREAS, buildWorld } from './world.js?v=10';
import { createKit } from './kit.js?v=5';
import { createLight } from './light.js?v=5';
import { createFilm } from './film.js?v=8';
import { createRun } from './play/travel-run.js?v=8';
import { createTravel } from './play/travel.js?v=1';
import { createWalk } from './walk.js?v=9';
import { createRooms } from './rooms.js?v=4';
import { createTerrain } from './terrain.js?v=5';
import { createPlay } from './play/core.js?v=7';
import { createUi } from './play/ui.js?v=4';
import { createJourney } from './play/journey.js?v=6';
import { createHero } from './play/hero.js?v=25';
import { createFollow } from './play/follow.js?v=24';
import { createCombat } from './play/combat.js?v=29';
import { FALL_VIEW } from './play/combat-data.js?v=23';
import { rehearse } from './areas/fine-skin.js?v=3';

const $ = id => document.getElementById(id), canvas = $('view');
// 戰鬥的數值表同時下載，不等它
const stats = fetch('../../shared/stats/stats-rules.json').then(r => r.json()); stats.catch(() => {});
const plan = await (await fetch('./layout.json?v=1')).json();
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
// 正式遊玩不等圖形驅動回傳編譯日誌。?shaders=debug 保留完整診斷。
renderer.debug.checkShaderErrors = new URLSearchParams(location.search).get('shaders') === 'debug';
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;
const terrain = createTerrain(plan), world = buildWorld(plan, terrain), { scene } = world;

const camera = new THREE.PerspectiveCamera(60, 1, .3, 6000);
const [TX, TZ] = plan.town.at, P = plan.places, V = plan.town.view;
// x, y, z, 朝向（0 為北，90 為東），俯仰，視角
const spots = {
  '城鎮全景':[TX, V.height, TZ - V.back, 180, -V.pitch, V.fov],
  '北門外':[TX, 6, TZ - 640, 180, 4], '北門大路（人的視線）':[TX, 1.7, TZ - 470, 180, 2],
  '水池花園':[TX + 5, 22, TZ + plan.town.poolN - 30, 180, -10], '轉移門廣場（人的視線）':[TX + 8, 1.7, TZ - 74, 180, 6],
  '黑鐵宮大廳（步行）':[TX, 1.7, TZ + plan.town.palace[0] - 47, 180, 8], '旅館（步行）':[TX - 2, 1.7, TZ - 374.5, 270, 6], '教堂（步行）':[TX + plan.town.church[0] - 32, 1.7, TZ + plan.town.church[1], 90, 9],
  '西北門外（步行）':[TX - 372, 1.7, TZ - 408, 318, 1], '霍倫卡村（步行）':[P.horunka[0] - 14, 1.7, P.horunka[1] + 72, 0, 1],
  '山谷（步行）':[88, 1.7, -160, 0, 5], '梅達伊（步行）':[436, 1.7, 112, 12, 2], '湖畔（步行）':[596, 1.7, 118, 128, 0], '拱橋（步行）':[480, 3.7, 438, 95, 0], '雲瀑台（步行）':[864, 5.8, 1212, 100, -6], '遺跡群（步行）':[866, 1.7, -140, 66, 4],
  '托爾巴納（步行）':[392, 1.7, -556, 100, 4], '迷宮塔前（步行）':[458, 1.7, -874, 350, 12], '北之洞窟（步行）':[-690, 1.7, -196, 0, 3], '雷傑爾（步行）':[-920, 1.7, 740, 225, 2],
  '商店街（步行）':[-51, 1.7, 800, 180, 4],
  '城鎮俯瞰':[TX - 560, 330, TZ - 620, 138, -26], '整層俯瞰':[0, 1500, 2350, 0, -38],
  '霍倫卡':[P.horunka[0] + 60, 32, P.horunka[1] + 170, 340, -10], '山谷':[plan.horst.gap - 10, 8, plan.horst.z + 260, 0, 3],
  '梅達伊與遺跡':[P.medai[0] - 60, 60, P.medai[1] + 190, 45, -10], '托爾巴納':[P.tolbana[0] - 70, 75, P.tolbana[1] + 215, 14, -17],
  '迷宮塔':[P.labyrinth[0] + 20, 5, P.labyrinth[1] + 420, 357, 10], '雷傑爾':[P.raizel[0] + 130, 28, P.raizel[1] + 120, 310, -8],
};
// 玩家和鏡頭分開：eye 為玩家的眼睛，步行時由它走路；鏡頭跟在後面。飛行和到達鏡頭時兩者相同
const eye = new THREE.Vector3(), seen = new THREE.Vector3();
let yaw = 0, pitch = 0, flying = true, keys = {}, drag, dirty = true;
const press = (id, on) => $(id).setAttribute('aria-pressed', String(on));
// 步行時，觸控的「升」「降」沒有用途，「降」改為跑步
const runKey = $('pad').querySelector('[data-key=KeyQ]'), riseKey = $('pad').querySelector('[data-key=KeyE]');
let journey = null, combat = null, run, travel = null;
function setFlying(on) { journey?.stop(); mode(on); }
function mode(on) { run?.stop(); const afoot = !flying && camera.position.equals(seen); flying = on; if (on) combat?.leave(); press('fly', on); runKey.textContent = on ? '降' : '跑'; runKey.dataset.key = on ? 'KeyQ' : 'ShiftLeft'; riseKey.textContent = on ? '升' : '自跑'; if (on) return; if (camera.fov < 50) lens(60); if (afoot) return; camera.position.y = Math.min(camera.position.y, world.height(camera.position.x, camera.position.z) + 40); eye.copy(camera.position); seen.copy(eye); follow.snap(true); hero.turnTo(yaw); }
// 把玩家放到一處，y 為腳底。鏡頭即時就位
function place(x, y, z) { run?.stop(); going.set(0, 0, 0); eye.set(x, y + 1.7, z); camera.position.copy(eye); seen.copy(eye); follow.snap(); }
function lens(fov) {
  camera.fov = fov;
  camera.updateProjectionMatrix();
  const k = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (innerHeight < 600 ? .46 : .4);
  for (const s of names.children) s.scale.set(k, k * .225, 1);
}
function go(name) {
  const [x, y, z, heading, tilt, fov = 60] = spots[name];
  journey?.stop(); play.close(); combat?.leave();
  camera.position.set(x, y === 1.7 ? world.height(x, z) + 1.7 : y, z);
  yaw = -THREE.MathUtils.degToRad(heading); pitch = THREE.MathUtils.degToRad(tilt);
  lens(fov); setFlying(y !== 1.7 && !name.includes('步行')); keys = {}; if (!flying) follow.snap();
  $('spot').value = name;
}
for (const name of Object.keys(spots)) $('spot').append(new Option(name, name));
$('spot').onchange = e => { go(e.target.value); canvas.focus(); };

// ---- 地名，大小不隨距離改變
const names = new THREE.Group();
for (const [text, x, y, z] of [['起點之鎮', TX, 190, TZ], ['黑鐵宮', TX, 100, TZ + plan.town.palace[0]], ['北門', TX, 64, TZ - plan.town.radius], ['水池花園', TX, 24, TZ + (plan.town.poolN + plan.town.poolS) / 2],
  ['霍倫卡', P.horunka[0], 34, P.horunka[1]], ['梅達伊', P.medai[0], 30, P.medai[1]], ['托爾巴納', P.tolbana[0], 56, P.tolbana[1]], ['迷宮塔', P.labyrinth[0], 122, P.labyrinth[1]], ['雷傑爾', P.raizel[0], 30, P.raizel[1]],
  ['北之洞窟', plan.horst.cave, 66, plan.horst.z], ['山谷', plan.horst.gap, 66, plan.horst.z], ['遺跡群', plan.horst.ruins, 60, plan.horst.z + 60]]) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 320; c.height = 72;
  g.font = '700 42px "Microsoft JhengHei","PingFang TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = '#0d2a42'; g.strokeText(text, 160, 37); g.fillStyle = '#fffefa'; g.fillText(text, 160, 37);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest:false, fog:false, sizeAttenuation:false }));
  s.position.set(x, y, z); s.userData.wide = g.measureText(text).width / 320;
  names.add(s);
}
// 步行時，地名不蓋住 45 公尺內的人，戰鬥中不顯示
const spot = new THREE.Vector3(), folkBoxes = [], taken = [];
function screen(x, y, z) { spot.set(x, y, z).project(camera); return spot.z < 1; }
function hush() {
  const fighting = combat.armed || combat.falling || !!areas.beasts?.engaged || !!areas.labyrinth?.engaged, k = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect; folkBoxes.length = 0;
  if (!fighting) for (const p of areas.folk?.people ?? []) {
    const far = Math.hypot(p.x - camera.position.x, p.z - camera.position.z); if (far > 45 || !screen(p.x, p.y + (p.tall ?? 1.7) + .45, p.z)) continue;
    const x = spot.x, top = spot.y; if (screen(p.x, p.y, p.z)) folkBoxes.push([x, .5 / Math.max(.5, far) / k, top, spot.y]);
  }
  // 近的地名先佔位置，後面重疊的不顯示。已顯示的稍為優先，免得閃動
  const rank = s => Math.hypot(s.position.x - camera.position.x, s.position.z - camera.position.z) * (s.visible ? .8 : 1);
  taken.length = 0;
  for (const s of [...names.children].sort((a, b) => rank(a) - rank(b))) {
    let on = !fighting && Math.hypot(s.position.x - camera.position.x, s.position.z - camera.position.z) < 700;   // 更遠的看地圖
    if (on && screen(s.position.x, s.position.y, s.position.z)) {
      const w = s.scale.x / 2 / k, h = s.scale.y / 2 / k * camera.aspect, x = spot.x, y = spot.y, half = w * (s.userData.wide ?? 1);
      if (folkBoxes.some(b => Math.abs(x - b[0]) < w + b[1] && y - h < b[2] && y + h > b[3]) || taken.some(t => Math.abs(x - t[0]) < half + t[2] && Math.abs(y - t[1]) < h * 1.5)) on = false;
      else taken.push([x, y, half]);
    }
    s.visible = on;
  }
}
// 地名在後製之後才畫，不受空氣和調色影響
const overlay = new THREE.Scene().add(names);

// ---- 操作
const toggles = {
  names(on) { names.visible = on; }, ceiling(on) { world.ceiling.visible = on; },
  perf(on) { $('stats').hidden = !on; }, fly:setFlying,
};
for (const [id, run] of Object.entries(toggles)) $(id).onclick = () => {
  const on = $(id).getAttribute('aria-pressed') !== 'true';
  if (id === 'fly' || id === 'blocks') play.close();
  press(id, on); run(on); canvas.focus();
};
const quick = { KeyF:'fly', KeyM:'map-open', KeyN:'names', KeyP:'perf' };
addEventListener('keydown', e => {
  if ($('plan').open || play.panel || e.ctrlKey || e.metaKey || e.altKey) return;
  // 按 Tab 會把焦點移到上方選單。再按 WASD 便回到遊戲，不會走不動
  if (['SELECT', 'INPUT'].includes(e.target.tagName)) { if (!/^Key[WASD]$/.test(e.code)) return; e.preventDefault(); canvas.focus(); }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (!flying && !solidView && journey.mode === 'free' && run.key(e.code, e.repeat)) return;
  if (combat.press(e.code, e.repeat)) { if (e.code === 'Tab') e.preventDefault(); return; }
  if (e.code === 'KeyE' && !flying) { if (!e.repeat) play.use(); return; }
  if (quick[e.code]) { if (!e.repeat) $(quick[e.code]).click(); return; }
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; combat.release(e.code); });
addEventListener('blur', () => { keys = {}; combat.release(); run.stop(); });
addEventListener('pointerdown', e => { if (e.target !== riseKey) run.stop(); }, true);
addEventListener('wheel', () => run.stop(), { passive:true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { run.stop(); keys = {}; combat.release(); } });
// 步行時右鍵為閃避，按着不放繼續奔跑
addEventListener('pointerup', e => { if (e.button === 2) combat.release('Mouse2'); }); canvas.addEventListener('contextmenu', e => { if (!flying) e.preventDefault(); });
// 兩隻手指開合可拉近或拉遠
const fingers = new Map(); let span = 0, tap = null;
const apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); };
canvas.onpointerdown = e => { if (e.button === 2 && !flying && !play.panel) { combat.press('Mouse2'); return; } canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); drag = fingers.size > 1 ? null : e; if (fingers.size === 2) span = apart(); tap = fingers.size === 1 && e.button === 0 ? { id:e.pointerId, x:e.clientX, y:e.clientY, t:performance.now() } : null; };
// 拔劍後按一下左鍵出招。按住拖曳仍是轉視角，所以放開時才判斷
canvas.addEventListener('pointerup', e => { if (tap?.id === e.pointerId && e.pointerType === 'mouse' && performance.now() - tap.t < 450 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10 && !flying && !play.panel) combat.strike('slash'); tap = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (!flying && e.deltaY && !play.panel) follow.wheel(Math.sign(e.deltaY)); }, { passive:false });
canvas.onpointermove = e => {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e);
  if (fingers.size === 2 && !flying) { const now = apart(); if (Math.abs(now - span) > 22) { follow.wheel(now > span ? -1 : 1); span = now; } return; }
  if (drag?.pointerId !== e.pointerId) return;
  const k = .0045 * camera.fov / 60;
  yaw -= (e.clientX - drag.clientX) * k;
  pitch = THREE.MathUtils.clamp(pitch - (e.clientY - drag.clientY) * k, -1.55, 1.55);
  drag = e;
};
canvas.onlostpointercapture = e => { fingers.delete(e.pointerId); drag = null; };
for (const b of $('pad').children) {
  b.onpointerdown = e => {
    if (play.panel || dialog.open || journey.mode !== 'free') return;
    if (b === riseKey && !flying) { run.start('run'); return; }
    b.setPointerCapture(e.pointerId); keys[b.dataset.key] = true; };
  b.onlostpointercapture = () => { keys[b.dataset.key] = false; };
}
// 地圖的 SVG 範圍是 -1800..1800、-1960..1910
const dialog = $('plan'), map = $('map');
$('map-open').onclick = () => {
  play.close(); keys = {};
  dialog.showModal();
  Object.assign(map.querySelector('i').style, { left:(eye.x + 1800) / 36 + '%', top:(eye.z + 1960) / 38.7 + '%' });
  // 小螢幕的地圖較畫面大，先捲到玩家所在
  dialog.scrollTo((eye.x + 1800) / 3600 * map.offsetWidth - dialog.clientWidth / 2, (eye.z + 1960) / 3870 * map.offsetHeight - dialog.clientHeight / 2);
};
dialog.querySelector('button').onclick = () => dialog.close();
dialog.onclose = () => canvas.focus();
dialog.addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) { e.preventDefault(); e.stopPropagation(); dialog.close(); } });
map.onclick = e => {
  const r = map.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 3600 - 1800, z = (e.clientY - r.top) / r.height * 3870 - 1960;
  if (Math.hypot(x, z) > plan.radius || !query.has('debug') && !flying) return;   // 步行時只可用傳送石碑；?debug 可按地圖任何一處
  if (camera.fov < 50) lens(60);
  combat.leave();
  if (flying) camera.position.set(x, Math.max(40, Math.min(camera.position.y, 260)), z); else place(x, world.height(x, z), z);
  dialog.close();
};

// ---- 八區。每區的檔案匯出 build(kit)，傳回 { group, update? }。未完成或出錯時保留方塊。
// ?off=houses,gate 保留指定區的方塊；?only=gate 只載入指定區。
const query = new URLSearchParams(location.search), wants = name => (query.get(name) ?? '').split(',').filter(Boolean);
// 飛行、方塊、天花、效能和地點選單是開發工具，只在 ?debug 出現。?start 和 ?shaders 也屬測試網址
const tools = ['debug', 'start', 'shaders'].some(k => query.has(k));
if (!tools) {
  for (const id of ['spot', 'fly', 'blocks', 'ceiling', 'perf', 'stats']) $(id).hidden = true;
  press('perf', false); delete quick.KeyF; delete quick.KeyP;
  $('hint').textContent = $('hint').textContent.replace('F 飛行　', '');
}
const kit = createKit({ plan, renderer, scene, camera, terrain }), areas = {};
const light = createLight(renderer, scene, kit), film = createFilm(renderer, light), { sun, aim } = light;
const play = createPlay(kit), ui = createUi(play);
Object.assign(kit, { sun, aim, play, ui, areas });
play.on('panel', () => { keys = {}; run?.stop(); });
sun.castShadow = true;
sun.shadow.normalBias = .12;
light.dress(scene);
const chosen = AREAS.filter(a => !wants('off').includes(a) && (!query.has('only') || wants('only').includes(a)));
const walk = createWalk(kit, world.height), rooms = createRooms(kit, scene);
kit.walk = walk;   // 供村民和牲口避開牆和欄
// 玩家的身體和跟隨鏡頭。kit.hero 為玩家的腳底和朝向，見 play/hero.js
kit.rooms = rooms;
const hero = createHero(kit, scene), follow = createFollow(kit, rooms);
kit.hero = hero; kit.follow = follow;
combat = kit.combat = createCombat({ kit, play, ui, stats, fall:done => journey.fall(done) });
run = createRun(kit, eye);
play.on('use', t => { if (Number.isFinite(t?.x)) { hero.face(t); clearTimeout(turned); turned = setTimeout(() => { if (!play.panel) hero.face(null); }, 900); } });
play.on('talk', () => follow.talk(hero.facing));
// 開窗前會先關舊窗，所以等這一輪事件完結才判斷對話是否結束
play.on('panel', name => { if (!name) queueMicrotask(() => { if (!play.panel) { hero.face(null); follow.talk(null); } }); });
// 光源數目須在載入各區前定好，否則所有材質會重新編譯一次
kit.lantern = new THREE.PointLight('#ffb066', 0, 17, 1.5);
kit.lantern.name = '提燈'; kit.lantern.position.set(TX, 1.2, TZ); scene.add(kit.lantern);
let solidView = false, distant = 0, turned = 0;
const TOWN = ['gate', 'houses', 'garden', 'plaza', 'palace', 'street', 'parks', 'life', 'shops', 'fine'], WALLED = ['garden', 'street', 'shops', 'fine'];   // 比城牆低，遠處看不到
// 每區顯示與否只在這裡決定：方塊模式、是否已載入、室內要隱藏的區
function swap(all = false) {
  for (const a of AREAS) {
    const done = !!areas[a] && (all || !solidView);
    world.stand[a].visible = !done;
    if (areas[a]) areas[a].group.visible = done && (all || !rooms.hidden.includes(a) && !(distant === 1 && WALLED.includes(a)) && !(distant === 2 && TOWN.includes(a)));
  }
  dirty = true;
}
$('blocks').onclick = () => {
  solidView = !solidView;
  press('blocks', solidView);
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
const versions = { houses:62, gate:64, water:62, cliffs:62, horunka:63, hamlets:63, ruins:63, woods:62, tolbana:63, labyrinth:62, meadow:62 };
const code = new Map(chosen.map(name => [name, import(`./areas/${name}.js?v=${versions[name] ?? 61}`)]));
const fetched = Promise.allSettled(code.values());
kit.pause = () => new Promise(done => setTimeout(done));
// 商店街和房屋同時顯示。先取貨品和材質，再於背景編譯。
kit.film = film;
const market = chosen.includes('houses') && import('./market.js?v=4')
  .then(m => m.buildMarket(kit, light))
  .catch(error => { console.error('[market]', error); });
fetched.then(() => {
  if (['houses', 'fine', 'garden'].some(a => chosen.includes(a))) { const { lit, plain } = rehearse(kit); kit.warm(lit).catch(() => {}); kit.compile(plain).catch(() => {}); }
});
// 先建城內，玩家站在廣場看到的都在這裡。店鋪由背景執行緒建造，所以最先交出。城內各區建好、著色器仍在編譯時，才開始建城外
const TOWNSFOLK = ['fine', ...TOWN, 'folk', 'quests'], first = [...new Set(TOWNSFOLK)].filter(a => chosen.includes(a)), rest = chosen.filter(a => !TOWNSFOLK.includes(a));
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
    if (made.solids) walk.add(name, made.world ? made.solids.map(s => ({ ...s, x:s.x - TX, z:s.z - TZ })) : made.solids);
    if (made.movers) walk.follow(made.movers);
    if (made.rooms) rooms.add(made.world ? made.rooms.map(r => ({ ...r, x:r.x - TX, z:r.z - TZ, lights:r.lights?.map(l => ({ ...l, x:l.x - TX, z:l.z - TZ })) })) : made.rooms);
    if (made.sound) { $('sound').hidden = false; if (loud) made.sound.enable(true); }
    swap();
  } catch (error) { console.error(`[${name}]`, error); } finally { count(); }
}
// 天光遮蔽由上方畫一次全鎮得出，最遠只看 53 公尺，城外後來加入的區不影響廣場
const settle = () => { light.paintLamps(); swap(true); light.survey(areas); swap(); };
// near：起點附近齊備，可以開始走動。ready：全層齊備
const near = Promise.all(first.map(load)).then(() => Promise.all(late)).then(() => { settle(); journey.near(); });
// 先建道路和水域。其餘城外建模等到起點可操作，避免搶佔城內編譯的時間。
const outer = Promise.all(rest.map(async name => {
  await (['wayside', 'water'].includes(name) ? built : near);
  return load(name);
}));
const ready = Promise.all([near, outer]).then(() => {
  // 動物避開路旁的圍欄、營地和遺跡
  if (areas.beasts?.ground) for (const s of areas.wayside?.solids ?? []) if (s.kind !== 'ramp') areas.beasts.ground.block(s.x, s.z, s.r ?? Math.min(6, Math.hypot(s.w, s.d) / 2));
  if (rest.length) settle(); journey.ready(); });

// ---- 畫質。detail 為細節距離的倍數，pixels 為繪圖像素上限，shadow 為陰影圖邊長。
const QUALITY = {
  '流暢':{ detail:.6, pixels:1300000, shadow:1024 }, '標準':{ detail:1, pixels:2600000, shadow:kit.phone ? 1024 : 2048 },
  '高':{ detail:2, pixels:4200000, shadow:4096 }, '極致':{ detail:4, pixels:8300000, shadow:4096 },
};
let quality = '標準';
try { const kept = localStorage.getItem('floor1_1-quality'); if (kept in QUALITY) quality = kept; } catch { /* 瀏覽器封鎖儲存時用預設值 */ }
function setQuality(name) {
  quality = name;
  const { shadow } = QUALITY[name];
  film.quality(name);
  if (sun.shadow.mapSize.x !== shadow) { sun.shadow.mapSize.setScalar(shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  dirty = true;
  try { localStorage.setItem('floor1_1-quality', name); } catch { /* 同上 */ }
  resize();
}
for (const name in QUALITY) $('quality').append(new Option('畫質：' + name, name));
// ---- 時間。選「流動」時，一天為 24 分鐘。
const HOURS = { 清晨:6.9, 上午:9.5, 午後:16.2, 黃昏:17.9, 夜晚:21, 流動:null };
let flow = 0, indoor = 0;
function setHour(h, now) { flow = 0; light.setHour(h, now); }
for (const name in HOURS) $('hour').append(new Option('時間：' + name, name));
$('hour').value = '午後';
$('hour').onchange = e => { const h = HOURS[e.target.value]; if (h === null) flow = 1 / 60; else setHour(h); canvas.focus(); };
light.setHour(HOURS['午後'], true);
$('quality').onchange = e => { setQuality(e.target.value); canvas.focus(); };

// ---- 動態模糊，0 至 100。系統要求減少動態時預設關閉
let motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 30;
try { const kept = localStorage.getItem('floor1_1-blur'); if (kept !== null && kept >= 0 && kept <= 100) motion = +kept; } catch { /* 同上 */ }
function setMotion(v) { motion = v; $('motion').value = v; $('motion-value').textContent = v || '關'; film.motion(v / 25); }
setMotion(motion);
$('motion').oninput = e => setMotion(+e.target.value);
$('motion').onchange = () => { try { localStorage.setItem('floor1_1-blur', motion); } catch { /* 同上 */ } };
$('motion').onpointerup = () => canvas.focus();

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(QUALITY[quality].pixels / (w * h))));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 超寬畫面看到的範圍較大，細節距離相應縮短
  kit.detail.value = QUALITY[quality].detail * Math.min(1, Math.sqrt(2.4 / camera.aspect));
  lens(camera.fov);
}
addEventListener('resize', resize);

// ---- 陰影跟隨鏡頭，移動夠遠才重算
const focus = new THREE.Vector3(1e9, 0, 0), wanted = new THREE.Vector3(), look = new THREE.Vector3();
let reach = 0, elapsed = 0;
function shade() {
  const y = camera.position.y, r = y < 30 ? 120 : y < 120 ? 280 : 620, step = r * .3;
  camera.getWorldDirection(look);
  const l = Math.hypot(look.x, look.z) || 1, ahead = Math.min(r * .6 + y, 900);
  wanted.set(Math.round((camera.position.x + look.x / l * ahead) / step) * step, 0, Math.round((camera.position.z + look.z / l * ahead) / step) * step);
  if (!dirty && r === reach && wanted.equals(focus)) return;
  focus.copy(wanted); reach = r; dirty = false;
  sun.target.position.copy(focus);
  sun.position.copy(aim).multiplyScalar(1150).add(focus);
  const c = sun.shadow.camera;
  c.left = c.bottom = -r; c.right = c.top = r; c.near = 100; c.far = 2600;
  c.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}

// ---- 效能
const gl = renderer.getContext(), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), queries = [];
let frames = [], since = performance.now(), last = since, gpu = [], calls = 0, tris = 0;
function report(now) {
  if (now - since < 700) return;
  const sorted = [...frames].sort((a, b) => a - b), mean = frames.reduce((a, b) => a + b, 0) / frames.length;
  const rows = [['FPS', (1000 / mean).toFixed(0)], ['慢幀 P95', sorted[Math.ceil(sorted.length * .95) - 1].toFixed(1) + ' ms'],
    ['GPU 耗時', gpu.length ? (gpu.reduce((a, b) => a + b, 0) / gpu.length).toFixed(1) + ' ms' : '不支援'], ['繪製次數', calls.toLocaleString()], ['三角形', tris.toLocaleString()],
    ['房屋', world.houses.toLocaleString()], ['樹', world.trees.toLocaleString()], ['高度', camera.position.y.toFixed(0) + ' m'], ['離廣場', Math.hypot(eye.x - TX, eye.z - TZ).toFixed(0) + ' m']];
  $('stats').replaceChildren(...rows.map(([k, v]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = v; d.append(k, b); return d; }));
  frames = []; gpu = []; since = now;
}
// 載入期間每秒最多畫十幅，把時間留給建造。玩家已在操作時照常繪畫
let loading = true; ready.finally(() => { loading = false; });
const busy = () => !!drag || Object.values(keys).some(Boolean);
const move = new THREE.Vector3(), wish = new THREE.Vector3(), going = new THREE.Vector3(), held = (...c) => c.some(k => keys[k]) ? 1 : 0;
let snug = 0;
// 重擊時視角稍為收窄。鏡頭的 fov 不變，所以和其他視角、改變大小都不衝突
function squeeze(deg) { const zoom = Math.abs(deg) > .01 ? Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad((camera.fov - deg) / 2)) : 1; if (Math.abs(camera.zoom - zoom) > 1e-5) { camera.zoom = zoom; camera.updateProjectionMatrix(); } }
function clip(near) { if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); } }
function frame(now) {
  if (loading && now - last < 100 && !busy()) return;
  const ms = now - last, dt = Math.min(ms / 1000, .05);
  last = now;
  const led = journey.update(dt), third = !flying && !led;
  if (combat.falling) pitch += (FALL_VIEW.pitch - pitch) * (1 - Math.exp(-FALL_VIEW.rate * dt));   // 倒下時鏡頭俯視
  // 其他程式直接移動了鏡頭（測試工具、到達鏡頭）：當作移動玩家
  if (!camera.position.equals(seen)) { eye.copy(camera.position); if (third) follow.snap(); }
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  move.set(held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'), 0, held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'));
  if (play.panel || led || dialog.open || solidView || flying) run.stop();
  if (play.panel || led || dialog.open) move.set(0, 0, 0);
  if (run.active) { yaw = run.guide(dt, move, yaw); camera.rotation.y = yaw; }
  // 戰鬥先算：出招和閃避時不接受走路，頓幀時身體停住
  const act = combat.update(dt, third && !solidView, wish.copy(move).applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw), yaw); if (act.turn && !drag) { yaw += act.turn; camera.rotation.y = yaw; } if (!act.free) { move.set(0, 0, 0); going.multiplyScalar(Math.exp(-22 * dt)); }
  const fast = held('ShiftLeft', 'ShiftRight') || !flying && combat.running;
  if (flying) {
    move.applyQuaternion(camera.quaternion);
    move.y += held('KeyE', 'Space') - held('KeyQ');
  } else move.applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
  // 趕路由慢至快，戰鬥仍為 4.6 與 8.4 公尺／秒
  const p = camera.position;
  move.multiplyScalar((flying ? fast ? 360 : 90 : run.pace(dt, fast, move.lengthSq()) * (kit.pace ?? 1) * hero.slow) / Math.max(1, move.length()));
  if (third) {
    // 起步和停步各約 0.15 秒。戰鬥的閃避、擊退由 hero.push 加入，同樣受牆阻擋
    going.lerp(move, 1 - Math.exp(-(run.fighting() ? move.x || move.z ? 14 : 18 : move.lengthSq() ? 17 : 24) * dt)); if (!move.x && !move.z && going.length() < .12) going.set(0, 0, 0);
    const [px, pz] = hero.takePush();
    if (!solidView && act.free && !run.fighting() && !hero.drawn && !hero.doing && !px && !pz && move.lengthSq() > 9) walk.launch(eye, going.x, going.z);
    const wasX = eye.x, wasZ = eye.z, feet = combat.step(walk, eye, going.x * dt + px, going.z * dt + pz, dt);
    eye.y = feet + 1.7;
    p.copy(follow.update(eye, yaw, pitch, dt, !run.fighting() && act.free ? Math.hypot(eye.x - wasX, eye.z - wasZ) / Math.max(.001, dt) : 0));
    const lead = follow.lead; if (lead) { const off = lead.yaw - yaw; camera.rotation.y += Math.atan2(Math.sin(off), Math.cos(off)) * lead.k; }
    const near = p.distanceTo(eye), shown = THREE.MathUtils.smoothstep(near, .55, 1.05);
    hero.floor = walk.feet; hero.update(act.dt, { x:eye.x, y:feet, z:eye.z }, eye.x - wasX, eye.z - wasZ, { yaw, pitch, grounded:walk.grounded, show:!solidView && !follow.first, fade:shown });
    // 鏡頭貼近牆時縮短近裁面，牆才不會被切開。離開一會才還原
    snug = kit.inside || follow.arm < follow.zoom * .9 ? .6 : snug - dt; clip(snug > 0 && !follow.first ? .1 : .3);
  } else {
    going.set(0, 0, 0); move.multiplyScalar(dt); p.add(move); clip(.3);
    const base = world.height(p.x, p.z) + 1.7;
    p.y = THREE.MathUtils.clamp(p.y, base, 2500); eye.copy(p);
    hero.x = p.x; hero.y = p.y - 1.7; hero.z = p.z; hero.yaw = yaw; hero.group.visible = false;
  }
  // 震動加在鏡頭上，不影響玩家的位置
  const jolt = combat.after(dt, camera, third && !solidView); if (third) { p.x += jolt.x; p.y += jolt.y; p.z += jolt.z; camera.rotation.z = jolt.roll; } squeeze(third ? jolt.fov - follow.widen : 0);
  seen.copy(p);
  // 以下看鏡頭而不看玩家：看得見甚麼、精細度和陰影範圍都由鏡頭決定
  // 在城外遠處而又低於城牆時，水池花園完全被城牆擋住
  // 在地壘以北的低處，整個城鎮都被地壘擋住
  const beyond = p.z < plan.horst.z - 90 && p.y < 34 ? 2 : p.y < 24 && Math.hypot(p.x - TX, p.z - TZ) > 750 ? 1 : 0;
  if (rooms.update(camera) || beyond !== distant) { distant = beyond; swap(); }
  elapsed += dt;
  if (light.update(dt, elapsed, camera, flow)) dirty = true;
  indoor += ((kit.inside ? 1 : 0) - indoor) * Math.min(1, dt * 3);
  film.grade.uniforms.indoor.value = indoor;
  if (!solidView) for (const a in areas) areas[a].update?.(dt, elapsed, camera);
  ui.prompt(play.update(camera, !flying && !solidView && !led));
  travel?.update(elapsed, led || solidView ? null : !flying);
  if (kit.takeShadowRequest()) dirty = true;
  shade();
  renderer.info.reset();
  hero.shadow(renderer);
  let q;
  const measuring = !$('stats').hidden;
  if (measuring && timer && queries.length < 5) { q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
  globalThis.streetSample?.tick(camera.position);
  [calls, tris] = film.render(scene, camera, ms / 1000);
  if (names.visible && !kit.inside && !led) { if (third) hush(); else for (const s of names.children) s.visible = true; renderer.autoClear = false; renderer.render(overlay, camera); renderer.autoClear = true; }
  if (q) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(q); }
  while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) { const d = queries.shift(); if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(d, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(d); }
  if (!measuring) { since = now; return; }
  if (ms > 0 && ms < 1000) frames.push(ms);
  if (frames.length) report(now);
}
$('quality').value = quality;
setQuality(quality);
go(Object.keys(spots)[0]);
// 到達和舊位置。?start=fly 由高空的參觀鏡頭開始，不到達也不回到舊位置
const PLAZA = '轉移門廣場（人的視線）';
journey = createJourney({ kit, play, ui, walk, off:query.get('start') === 'fly', plaza:[spots[PLAZA][0], spots[PLAZA][2], spots[PLAZA][3], spots[PLAZA][4]], view:{
  place, look(y, p) { yaw = y; pitch = p; hero.turnTo(y); }, now:() => ({ yaw, pitch, flying, flow:flow > 0 }), lens,
  walk() { lens(60); mode(false); $('spot').selectedIndex = -1; }, spot() { $('spot').value = PLAZA; },
  hour(h, on) { light.setHour(h, true); flow = on ? 1 / 60 : 0; $('hour').value = on ? '流動' : Object.keys(HOURS).find(n => HOURS[n] !== null && Math.abs(HOURS[n] - h) < .2) ?? ''; dirty = true; },
} });
if (tools && innerWidth <= 760) $('perf').click();
canvas.focus();
// 第一幅要用的著色器一次全部送出，同時編譯；逐支等候需時約半秒
film.prepare(); film.compile(scene, scene, camera).catch(() => {});
travel = kit.travel = createTravel(kit, { place,
  look(y, p) { yaw = y; pitch = p; hero.turnTo(y); }, walk() { lens(60); mode(false); $('spot').selectedIndex = -1; },
  free:() => solidView ? '方塊檢視中不能傳送' : journey.mode !== 'free' || combat.falling ? '現在不能傳送' : run.fighting() ? '戰鬥結束後才能傳送' : '' });
renderer.setAnimationLoop(frame);
// 測試用
globalThis.floor1_1 = { travel, run, play, terrain, THREE, scene, areas, near, ready, kit, walk, rooms, hero, follow, combat, eye, place, setQuality, setHour, light, film, camera, setFlying, journey, lens(fov) { journey.stop(); lens(fov); }, aim(heading, tilt) { journey.stop(); yaw = -THREE.MathUtils.degToRad(heading); pitch = THREE.MathUtils.degToRad(tilt); hero.turnTo(yaw); }, go, spots, renderer, world, toggles, get state() { return { flying, calls, tris }; } };
