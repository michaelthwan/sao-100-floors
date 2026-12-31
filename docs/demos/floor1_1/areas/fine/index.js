// 精細店鋪。每間按距離換三個級數：近（26 公尺內）、中（85 公尺內）、遠。換級時以細點交替淡入，看不到跳動。
// 三間店的同一種材料合成一件，見 fine-batch.js：換級、多店並列都不會增加繪製次數。
// 遠級在載入時建好；中、近級和室內在走近時由背景執行緒建造，畫面不會停頓。
// 加一間店：照 fine-bakery.js 寫一個檔，匯出 info 和 model(level, withRoom)，再在 fine-plots.js 打開該地塊。
import * as THREE from 'three';
import { skins } from '../../shared/buildings/fine-skin.js';
import { SHOPS } from '../../shared/buildings/fine-plots.js';
import { Batch, Liner } from './fine-batch.js';

const { sin, cos, hypot, max, abs, min, PI } = Math;
const START = [8, 1.7, -74];   // 玩家到達的位置，鎮座標
const NEAR = 26, MIDDLE = 85, FETCH = 150, ROOM = 18, FADE = .5, HIDDEN = ['tile', 'leaf', 'plaster'];
const SOLID = ['stone', 'plaster', 'wood', 'paint', 'tile', 'iron', 'plain', 'leaf'];
const PARTS = { far:[...SOLID, 'glass', 'glow'], middle:[...SOLID, 'glass', 'glow', 'flame'], near:[...SOLID, 'glass', 'glow', 'flame'], inside:[...SOLID, 'pane', 'flame', 'fire'] };
const LEVEL = { near:1, middle:2, far:3 };
// 各種材料預留的頂點和索引數：三間店所有級數的總和，另加少許。加店或改大店檔後照 facts 調整；不夠時會自動加大
const ROOM_FOR = { stone:[178000, 366000], plaster:[45000, 193500], wood:[189500, 395000], paint:[12500, 18500], tile:[144500, 309000], iron:[56500, 123500], plain:[61000, 212000], leaf:[91500, 195500], glass:[1000, 1000], glow:[500, 1500], flame:[3500, 13000], pane:[500, 500], fire:[3500, 12500], cast:[274000, 528500] };

// 三條背景執行緒，按次序派件。工作即時交出，不必等主執行緒有空才交下一件。開不到執行緒時改在主執行緒做
function bench() {
  let staff, count = 0, tail = Promise.resolve();
  const waiting = new Map(), here = job => tail = tail.catch(() => {}).then(async () => (await import('../../shared/buildings/fine-work.js')).make(job));
  const fail = () => { for (const w of staff ?? []) w.terminate(); staff = null; const left = [...waiting.values()]; waiting.clear(); for (const w of left) here(w.job).then(w.ok, w.bad); };
  const hire = () => {
    const worker = new Worker(new URL('../../shared/buildings/fine-work.js', import.meta.url), { type:'module' });
    worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.error) w?.bad(new Error(data.error)); else w?.ok(data); };
    worker.onerror = fail;
    return worker;
  };
  return job => {
    if (staff === undefined) try { staff = Array.from({ length:(navigator.hardwareConcurrency ?? 4) > 4 ? 3 : 1 }, hire); } catch { staff = null; }
    if (!staff) return here(job);
    return new Promise((ok, bad) => { const id = count++; waiting.set(id, { job, ok, bad }); staff[id % staff.length].postMessage({ ...job, id }); });
  };
}

// 網格逐件送上顯示卡，每幀一件，換級時才不會停頓。畫在 1 像素的暗處，不出現在畫面
function porter(renderer) {
  const queue = [], target = new THREE.WebGLRenderTarget(1, 1), scene = new THREE.Scene(), eye = new THREE.Camera(), box = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial());
  box.frustumCulled = false; scene.add(box);
  return {
    // 每件工作先把一件零件抄進合批，傳回要送的網格；顯示卡只收新加的一段
    send:jobs => new Promise(ok => { jobs.forEach((run, i) => queue.push({ run, done:i === jobs.length - 1 ? ok : null })); if (!jobs.length) ok(); }),
    get length() { return queue.length; },
    step() {
      const job = queue.shift(); if (!job) return;
      const was = renderer.getRenderTarget(), g = job.run().geometry, { start, count } = g.drawRange;
      box.geometry = g; g.setDrawRange(0, 3);
      renderer.setRenderTarget(target); renderer.render(scene, eye); renderer.setRenderTarget(was);
      g.setDrawRange(start, count); job.done?.();
    },
  };
}

async function shop(kit, spot, ask, freight, batches, liner) {
  const file = spot.file, url = new URL(file, import.meta.url).href, { info } = await import(file);
  const group = new THREE.Group(), c = cos(spot.turn), s = sin(spot.turn), sets = {}, place = [spot.x, spot.y ?? 0, spot.z, spot.turn];
  group.name = info.name; group.position.set(spot.x, spot.y ?? 0, spot.z); group.rotation.y = spot.turn; group.updateMatrix();
  const town = (x, z) => [spot.x + x * c + z * s, spot.z - x * s + z * c];
  // items：材料名 → 該零件在合批內的編號
  for (const [name, kinds] of Object.entries(PARTS)) sets[name] = { kinds, items:{}, ready:false, amount:0 };
  // 內襯可由店檔的 info.liner 指定，二樓有露台的店不可高過樓板
  const { w, d } = info.room, box = info.liner ?? { x:info.room.x, y:2.8, z:info.room.z, w:w - 1, h:5.2, d:d - 1 };
  const CAST = ['stone', 'plaster', 'wood', 'tile', 'paint', 'leaf'], shell = {};
  // info.tower 為主屋以外的圓塔。室內未載入時，塔內也要有東西擋住視線
  const tower = info.tower, cubes = [new THREE.BoxGeometry(box.w, box.h, box.d).translate(box.x, box.y, box.z), ...tower ? [new THREE.CylinderGeometry(tower.r, tower.r, tower.h, 24).translate(tower.x, tower.y, tower.z)] : []];
  const hull = liner.put(...solid(cubes.map(g => ({ position:g.attributes.position.array, index:g.index.array }))), group.matrix);
  // 全店唯一的投影體。重畫陰影時不隨換級加倍
  function shadowHull(packs) {
    return solid(packs.filter(p => CAST.includes(p.name)));
  }
  function solid(from) {
    const position = new Float32Array(from.reduce((n, p) => n + p.position.length, 0)), index = new Uint32Array(from.reduce((n, p) => n + p.index.length, 0));
    let a = 0, b = 0;
    for (const p of from) { position.set(p.position, a); for (let k = 0; k < p.index.length; k++) index[b + k] = p.index[k] + a / 3; a += p.position.length; b += p.index.length; }
    return [position, index];
  }
  const addShell = (name, cast) => { shell[name] = liner.put(...cast, group.matrix, true); return liner; };

  function fill(set, packs) {
    const jobs = packs.filter(p => set.kinds.includes(p.name)).map(p => () => { const batch = batches[p.name]; set.items[p.name] = batch.put(p, place, set === sets.inside); return batch; });
    if (set === sets.far) { for (const run of jobs) run(); set.ready = true; } else return freight.send(jobs).then(() => { set.ready = true; });
  }
  const facts = {}, asked = {};
  const request = name => asked[name] ??= ask({ url, level:LEVEL[name], room:name !== 'middle' }).then(async out => {
    const cast = name === 'near' ? null : shadowHull(out.outside);
    await fill(sets[name], out.outside); if (name === 'middle') await freight.send([() => addShell(name, cast)]); else if (cast) addShell(name, cast);
    if (name === 'near') await fill(sets.inside, out.inside);
    facts[name] = { ms:out.ms, triangles:[out.outside, out.inside].map(l => l.reduce((n, p) => n + p.index.length / 3, 0)), kinds:out.outside.map(p => p.name + ' ' + p.index.length / 3).join(', ') };
    if (name === 'far') { liner.boxes.set(hull, true); liner.shells.set(shell.far, true); kit.refreshShadow(); }
    return out;
  });
  // 遠級連同碰撞和提燈位置，載入時就要齊備
  const far = request('far');
  // 由到達位置看得見的店鋪，中級緊接遠級交給背景執行緒
  if (hypot(spot.x - START[0], spot.z - START[2]) < FETCH) setTimeout(() => request('middle').catch(() => {}));
  const first = await far;
  sets.far.amount = 1;
  const solids = first.solids.map(o => { const [x, z] = town(o.x, o.z), lift = spot.y ?? 0; return { ...o, x, z, turn:(o.turn ?? 0) + spot.turn, y0:o.y0 + lift, y1:o.y1 + lift }; });
  for (const [x, y, z, power] of first.lanterns) kit.addLamp(...town(x, z), { y, radius:7, power:power * .6, color:'#ffa552' });
  const [rx, rz] = town(info.room.x, info.room.z);
  const room = { name:info.name, x:rx, z:rz, w:info.room.w, d:info.room.d, turn:spot.turn, y0:info.room.y0, y1:info.room.y1, hide:info.hide ?? [], lights:info.lights.map(l => { const [x, z] = town(l.x, l.z); return { ...l, x, z }; }) };

  let level = 'far', inner = false;
  const away = (x, y, z) => { const dx = x - spot.x, dz = z - spot.z, u = dx * c - dz * s, v = dx * s + dz * c; return { u, v, gap:hypot(max(0, abs(u) - w / 2 - 1), max(0, y - 8), max(0, abs(v) - d / 2 - 1)) }; };
  function update(dt, elapsed, x, y, z, first) {
    const { u, v, gap } = away(x, y, z), k = kit.detail.value * (kit.phone ? .65 : 1), near = (spot.near ?? NEAR) * k, middle = (spot.middle ?? MIDDLE) * k;
    if (gap < max(FETCH, middle * 1.4)) { request('middle').catch(report); if (gap < max(FETCH * .7, near * 2.5)) request('near').catch(report); }
    const edge = a => a + (a === near ? level === 'near' : level !== 'far') * 2;
    let want = first && gap < edge(near) ? 'near' : gap < edge(middle) ? 'middle' : 'far';
    if (want === 'near' && !sets.near.ready) want = 'middle';
    if (want === 'middle' && !sets.middle.ready) want = sets.near.ready ? 'near' : 'far';
    level = want;
    const within = kit.inside === info.name;
    inner = sets.inside.ready && (within || gap < ROOM && v > d / 2 - 1.5);
    // 逐種材料換級，同一刻最多只有一種材料重疊。新舊兩件的細點剛好互補
    const step = dt > 0 ? min(1, dt / FADE) : 1, to = sets[level];
    to.amount = min(1, to.amount + step);
    const turn = kind => min(1, max(0, to.amount * SOLID.length - max(0, SOLID.indexOf(kind))));
    for (const name of ['far', 'middle', 'near']) {
      const set = sets[name];
      if (set !== to && to.amount >= 1) set.amount = 0;
      for (const kind in set.items) {
        const k = turn(kind), on = set.ready && set.amount > 0 && (set === to ? k > 0 : k < 1);
        // 人在室內時，看不到的屋頂和花葉不畫
        batches[kind].show(set.items[kind], on && group.visible && !(within && name === 'near' && HIDDEN.includes(kind)), set === to ? k : -max(1e-4, k));
      }
    }
    const n = sets.inside; n.amount = inner ? min(1, n.amount + step) : max(0, n.amount - step);
    for (const kind in n.items) batches[kind].show(n.items[kind], group.visible && n.amount > 0, n.amount);
    liner.boxes.set(hull, group.visible && n.amount < 1);
    // 投影體等近級完全換好才用較細的一件，免得與換級的重疊同時出現。不另外要求重畫，留待下一次自然重畫時才用上
    const hold = shell.middle !== undefined && level === 'near' && sets.near.amount >= 1 ? 'middle' : 'far'; for (const name in shell) liner.shells.set(shell[name], group.visible && name === hold);
  }
  const report = error => { console.warn(`[fine] ${info.name}`, error); };
  const gapTo = (x, y, z) => kit.inside === info.name ? -1 : away(x, y, z).gap;
  return { group, solids, room, update, gapTo, facts, request, get state() { return { level, inner, amount:sets[level].amount }; } };
}

export async function build(kit) {
  const group = kit.townGroup(), ask = bench(), freight = porter(kit.renderer), skin = skins(kit), view = new THREE.Frustum(), lens = new THREE.Matrix4();
  // 透明物件按最近一間店的位置排先後，所以各件共用一個隨之移動的中心
  const batches = {}, liner = new Liner(SHOPS.length * 3, ROOM_FOR.cast), centre = new THREE.Sphere();
  for (const kind of new Set(Object.values(PARTS).flat())) { const b = batches[kind] = new Batch(kind, ROOM_FOR[kind], table => skin.make(kind, false, undefined, table), centre); b.receiveShadow = SOLID.includes(kind); }
  liner.boundingSphere = centre; group.add(liner, ...Object.values(batches));
  // 灰泥的著色器要編譯三秒以上，趁背景執行緒建模時先開始
  kit.warm?.(group).catch(() => {});
  // 著色器分四幀預備，每幀四分之一，避免載入時繪製次數超標
  let warm = 5, tick = 0;
  const shops = (await Promise.all(SHOPS.map(spot => shop(kit, spot, ask, freight, batches, liner).catch(error => { console.error(`[fine] ${spot.file}`, error); return null; })))).filter(Boolean);
  group.add(...shops.map(o => o.group));
  // 到達的一刻，廣場看得見的店鋪已是中級，浮雕圖集也已建好，玩家不會看到它們變樣
  let early = true, was = [1e6, 0, 0];
  kit.wait?.(Promise.all([skins(kit).carve(), ...shops.filter(o => o.gapTo(...START) < FETCH).map(o => o.request('middle'))]).catch(error => console.warn('[fine]', error)).finally(() => { early = false; }));
  return {
    group, shops, solids:shops.flatMap(o => o.solids), rooms:shops.map(o => o.room),
    // 只有最近的一間用近級，其餘最多中級，幾間店相鄰時也守住預算
    update(dt, elapsed, camera) {
      // 平時每幀送一件。載入時每秒只畫十幅，所以一幀多送幾件
      const began = performance.now(); do freight.step(); while (early && freight.length && performance.now() - began < 30);
      const at = [camera.position.x - group.position.x, camera.position.y, camera.position.z - group.position.z];
      // 瞬移之後直接用合適的級數，不淡入，玩家到達時不會看到店鋪變樣
      if (hypot(at[0] - was[0], at[2] - was[2]) > 20) dt = 0;
      was = at;
      let first = null, least = Infinity;
      for (const o of shops) { const gap = o.gapTo(...at); if (gap < least) { least = gap; first = o; } }
      if (first) centre.center.set(first.group.position.x, 3, first.group.position.z);
      skin.time.value = elapsed; if (dt > 0) skin.carve();
      // 頭幾幀用空零件把每種材質畫一次。顯示卡到第一次繪製才編譯，留到入店時會停頓
      if (warm > 0) warm--;
      for (const o of shops) o.update(dt, elapsed, ...at, o === first);
      view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(group.matrixWorld));
      const kinds = Object.keys(batches); tick = (tick + 1) % kinds.length;
      kinds.forEach((kind, i) => batches[kind].settle(view, warm > 0 && i % 4 === warm - 1, at, i === tick));
      batches.pane.material.color.copy(kit.daylight.value).multiplyScalar(.12 + 2 * (1 - kit.lamp.value));
    },
    // 測試用：等所有級數建好
    settled:() => Promise.all(shops.flatMap(o => ['middle', 'near'].map(o.request))),
  };
}

export default { name:'fine', group:'town', priority:0, visible:distance => distance < 1, space:'town', build };
