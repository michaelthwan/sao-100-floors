// 精細店鋪。每間按距離換三個級數：近（26 公尺內）、中（85 公尺內）、遠。換級時以細點交替淡入，看不到跳動。
// 遠級在載入時建好；中、近級和室內在走近時由背景執行緒建造，畫面不會停頓。
// 加一間店：照 fine-bakery.js 寫一個檔，匯出 info 和 model(level, withRoom)，再在 fine-plots.js 打開該地塊。
import * as THREE from 'three';
import { skins } from './fine-skin.js?v=2';
import { SHOPS } from './fine-plots.js';

const { sin, cos, hypot, max, abs, min, PI } = Math;
const START = [8, 1.7, -74];   // 玩家到達的位置，鎮座標
const NEAR = 26, MIDDLE = 85, FETCH = 150, ROOM = 18, FADE = .5;
const SOLID = ['stone', 'plaster', 'wood', 'paint', 'tile', 'iron', 'plain', 'leaf'];
const PARTS = { far:[...SOLID, 'glass', 'glow'], middle:[...SOLID, 'glass', 'glow', 'flame'], near:[...SOLID, 'glass', 'glow', 'flame'], inside:[...SOLID, 'pane', 'flame', 'fire'] };
const LEVEL = { near:1, middle:2, far:3 }, ATTRIBUTES = { position:3, normal:3, uv:2, color:3, dat:4, ex:3, rel:4 };

function geometry(pack) {
  const g = new THREE.BufferGeometry();
  for (const [name, n] of Object.entries(ATTRIBUTES)) g.setAttribute(name, new THREE.BufferAttribute(pack?.[name] ?? new Float32Array(n * 3), n));
  g.setIndex(new THREE.BufferAttribute(pack?.index ?? new Uint32Array([0, 1, 2]), 1));
  if (pack) g.computeBoundingSphere();
  return g;
}

// 三條背景執行緒，按次序派件。工作即時交出，不必等主執行緒有空才交下一件。開不到執行緒時改在主執行緒做
function bench() {
  let staff, count = 0, tail = Promise.resolve();
  const waiting = new Map(), here = job => tail = tail.catch(() => {}).then(async () => (await import('./fine-work.js?v=1')).make(job));
  const fail = () => { for (const w of staff ?? []) w.terminate(); staff = null; const left = [...waiting.values()]; waiting.clear(); for (const w of left) here(w.job).then(w.ok, w.bad); };
  const hire = () => {
    const worker = new Worker(new URL('./fine-work.js?v=1', import.meta.url), { type:'module' });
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
    send:list => new Promise(ok => { list.forEach((geometry, i) => queue.push({ geometry, done:i === list.length - 1 ? ok : null })); if (!list.length) ok(); }),
    get length() { return queue.length; },
    step() {
      const job = queue.shift(); if (!job) return;
      const was = renderer.getRenderTarget(), { start, count } = job.geometry.drawRange;
      box.geometry = job.geometry; job.geometry.setDrawRange(0, 3);
      renderer.setRenderTarget(target); renderer.render(scene, eye); renderer.setRenderTarget(was);
      job.geometry.setDrawRange(start, count); job.done?.();
    },
  };
}

async function shop(kit, spot, ask, freight) {
  const url = new URL(spot.file, import.meta.url).href, { info } = await import(spot.file), skin = skins(kit);
  const group = new THREE.Group(), c = cos(spot.turn), s = sin(spot.turn), sets = {};
  group.name = info.name; group.position.set(spot.x, spot.y ?? 0, spot.z); group.rotation.y = spot.turn;
  const town = (x, z) => [spot.x + x * c + z * s, spot.z - x * s + z * c];
  // 先放好所有材質，讓著色器在載入時編譯；真正的網格稍後換入
  for (const [name, kinds] of Object.entries(PARTS)) {
    const set = sets[name] = { group:new THREE.Group(), fades:kinds.map(() => ({ value:0 })), meshes:{}, ready:false, amount:0 };
    set.group.name = name; set.group.visible = false; group.add(set.group);
    for (const [i, kind] of kinds.entries()) {
      const mesh = new THREE.Mesh(geometry(), skin.make(kind, name === 'inside', set.fades[i]));
      mesh.name = kind; mesh.receiveShadow = SOLID.includes(kind); mesh.userData.fade = set.fades[i];
      set.meshes[kind] = mesh; set.group.add(mesh);
    }
  }
  // 內襯可由店檔的 info.liner 指定，二樓有露台的店不可高過樓板
  const { w, d } = info.room, box = info.liner ?? { x:info.room.x, y:2.8, z:info.room.z, w:w - 1, h:5.2, d:d - 1 };
  // 暗色內襯兼任全店唯一的投影體：畫面只畫內襯的盒，陰影只畫外殼。重畫陰影時每店一次，不隨換級加倍
  const hull = new THREE.BoxGeometry(box.w, box.h, box.d).translate(box.x, box.y, box.z), CAST = ['stone', 'plaster', 'wood', 'tile', 'paint', 'leaf'];
  const liner = new THREE.Mesh(hull, new THREE.MeshBasicMaterial({ color:'#130d08', side:THREE.BackSide, shadowSide:THREE.BackSide })), shell = {};
  let hollow = true;
  liner.name = '內襯'; liner.castShadow = true; group.add(liner);
  liner.onBeforeShadow = (r, o, c, s, g) => g.setDrawRange(36, Infinity);
  liner.onAfterShadow = liner.onBeforeRender = (r, o, c, g) => liner.geometry.setDrawRange(0, hollow ? 36 : 0);
  function shadowHull(packs) {
    const use = packs.filter(p => CAST.includes(p.name)), from = [{ position:hull.attributes.position.array, index:hull.index.array }, ...use];
    const position = new Float32Array(from.reduce((n, p) => n + p.position.length, 0)), index = new Uint32Array(from.reduce((n, p) => n + p.index.length, 0));
    let a = 0, b = 0;
    for (const p of from) { position.set(p.position, a); for (let k = 0; k < p.index.length; k++) index[b + k] = p.index[k] + a / 3; a += p.position.length; b += p.index.length; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeBoundingSphere();
    return g;
  }

  function fill(set, packs) {
    const put = [];
    for (const mesh of Object.values(set.meshes)) {
      const pack = packs.find(p => p.name === mesh.name);
      if (!pack) mesh.removeFromParent(); else put.push([mesh, geometry(pack)]);
    }
    const swap = () => { for (const [mesh, g] of put) { mesh.geometry.dispose(); mesh.geometry = g; } set.ready = true; };
    if (set === sets.far) swap(); else return freight.send(put.map(p => p[1])).then(swap);
  }
  const facts = {}, asked = {};
  const request = name => asked[name] ??= ask({ url, level:LEVEL[name], room:name !== 'middle' }).then(async out => {
    const cast = name === 'near' ? null : shadowHull(out.outside);
    await fill(sets[name], out.outside); if (name === 'middle') await freight.send([cast]);
    if (cast) shell[name] = cast;
    if (name === 'near') await fill(sets.inside, out.inside);
    facts[name] = { ms:out.ms, triangles:[out.outside, out.inside].map(l => l.reduce((n, p) => n + p.index.length / 3, 0)), kinds:out.outside.map(p => p.name + ' ' + p.index.length / 3).join(', ') };
    if (name === 'far') { liner.geometry = cast; kit.refreshShadow(); }
    return out;
  });
  // 灰泥的著色器要編譯三秒以上，趁背景執行緒建模時先開始
  kit.warm?.(group).catch(() => {});
  // 遠級連同碰撞和提燈位置，載入時就要齊備
  const far = request('far');
  // 由到達位置看得見的店鋪，中級緊接遠級交給背景執行緒
  if (hypot(spot.x - START[0], spot.z - START[2]) < FETCH) setTimeout(() => request('middle').catch(() => {}));
  const first = await far;
  Object.assign(sets.far, { amount:1 }); sets.far.group.visible = true; for (const f of sets.far.fades) f.value = 1;
  const solids = first.solids.map(o => { const [x, z] = town(o.x, o.z), lift = spot.y ?? 0; return { ...o, x, z, turn:(o.turn ?? 0) + spot.turn, y0:o.y0 + lift, y1:o.y1 + lift }; });
  for (const [x, y, z, power] of first.lanterns) kit.addLamp(...town(x, z), { y, radius:7, power:power * .6, color:'#ffa552' });
  const [rx, rz] = town(info.room.x, info.room.z);
  const room = { name:info.name, x:rx, z:rz, w:info.room.w, d:info.room.d, turn:spot.turn, y0:info.room.y0, y1:info.room.y1, hide:info.hide ?? [], lights:info.lights.map(l => { const [x, z] = town(l.x, l.z); return { ...l, x, z }; }) };

  let level = 'far', inner = false, warm = 4;
  const away = (x, y, z) => { const dx = x - spot.x, dz = z - spot.z, u = dx * c - dz * s, v = dx * s + dz * c; return { u, v, gap:hypot(max(0, abs(u) - w / 2 - 1), max(0, y - 8), max(0, abs(v) - d / 2 - 1)) }; };
  function update(dt, elapsed, x, y, z, first) {
    skin.time.value = elapsed; if (dt > 0) skin.carve();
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
      set.group.visible = set.ready && set.amount > 0;
      for (const [kind, mesh] of Object.entries(set.meshes)) { const k = turn(kind); mesh.userData.fade.value = set === to ? k : -max(1e-4, k); mesh.visible = set === to ? k > 0 : k < 1; }
    }
    // 投影體不另外要求重畫，留待下一次自然重畫時才用上
    const hold = level === 'near' && shell.middle || shell.far; if (hold && liner.geometry !== hold) { hold.setDrawRange(0, 36); liner.geometry = hold; }
    const n = sets.inside; n.amount = inner ? min(1, n.amount + step) : max(0, n.amount - step);
    for (const f of n.fades) f.value = n.amount; n.group.visible = n.amount > 0; hollow = n.amount < 1;
    // 人在室內時，看不到的屋頂和花葉不畫
    if (within) for (const kind of ['tile', 'leaf', 'plaster']) sets.near.meshes[kind].visible = false;
    // 頭幾幀用空網格把每種材質畫一次。顯示卡到第一次繪製才編譯，留到入店時會停頓
    if (warm > 0) { warm--; for (const set of Object.values(sets)) { if (!set.ready) { set.group.visible = warm > 0; for (const mesh of Object.values(set.meshes)) mesh.visible = true; } for (const mesh of Object.values(set.meshes)) mesh.frustumCulled = warm < 1 || set.ready; } }
    const pane = sets.inside.meshes.pane; pane?.material.color.copy(kit.daylight.value).multiplyScalar(.12 + 2 * (1 - kit.lamp.value));
  }
  const report = error => { console.warn(`[fine] ${info.name}`, error); };
  // 測試用：各級全部不淡化
  const plain = () => { for (const set of Object.values(sets)) for (const mesh of Object.values(set.meshes)) { mesh.userData.fade.value = 1; mesh.visible = true; } };
  const gapTo = (x, y, z) => kit.inside === info.name ? -1 : away(x, y, z).gap;
  return { group, solids, room, update, gapTo, facts, request, plain, get state() { return { level, inner, amount:sets[level].amount }; } };
}

export async function build(kit) {
  const group = kit.townGroup(), ask = bench(), freight = porter(kit.renderer);
  const shops = (await Promise.all(SHOPS.map(spot => shop(kit, spot, ask, freight).catch(error => { console.error(`[fine] ${spot.file}`, error); return null; })))).filter(Boolean);
  group.add(...shops.map(o => o.group));
  // 到達的一刻，廣場看得見的店鋪已是中級，浮雕圖集也已建好，玩家不會看到它們變樣
  let early = true, was = [1e6, 0, 0];
  kit.wait?.(Promise.all([skins(kit).carve(), ...shops.filter(o => o.gapTo(...START) < FETCH).map(o => o.request('middle'))]).catch(error => console.warn('[fine]', error)).finally(() => { early = false; }));
  return {
    group, shops, solids:shops.flatMap(o => o.solids), rooms:shops.map(o => o.room),
    // 只有最近的一間用近級，其餘最多中級，幾間店相鄰時也守住預算
    update(dt, elapsed, camera) {
      // 平時每幀送一件。載入時每秒只畫十幅，所以一幀多送幾件
      const began = performance.now(); do freight.step(); while (early && freight.length && performance.now() - began < 8);
      const at = [camera.position.x - group.position.x, camera.position.y, camera.position.z - group.position.z];
      // 瞬移之後直接用合適的級數，不淡入，玩家到達時不會看到店鋪變樣
      if (hypot(at[0] - was[0], at[2] - was[2]) > 20) dt = 0;
      was = at;
      let first = null, least = Infinity;
      for (const o of shops) { const gap = o.gapTo(...at); if (gap < least) { least = gap; first = o; } }
      for (const o of shops) o.update(dt, elapsed, ...at, o === first);
    },
    // 測試用：等所有級數建好
    settled:() => Promise.all(shops.flatMap(o => ['middle', 'near'].map(o.request))),
  };
}
