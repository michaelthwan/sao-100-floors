// 水池別墅。外形寫在 garden-villa.js，這裡負責三個級數的建造和換級。
// 遠級併入花園的大網格，不加繪製次數，並供倒影和陰影使用。走近才換上中、近級的精細網格。
import * as THREE from 'three';
import { skins } from './fine-skin.js?v=2';

const { PI, min, max, abs, hypot, pow } = Math;
const W = 6.45, D = 4, F = .45, NEAR = 24, MIDDLE = 105, FETCH = 150, FADE = .6;
const SOLID = ['stone', 'plaster', 'wood', 'paint', 'tile', 'iron', 'plain', 'leaf'], KINDS = [...SOLID, 'glass', 'glow', 'flame'];
const ATTRIBUTES = { position:3, normal:3, uv:2, color:3, dat:4, ex:3, rel:4 };
const url = new URL('./garden-villa.js', import.meta.url).href;

// 一條背景執行緒，逐級建造。開不到執行緒時改在主執行緒做
let worker, tail = Promise.resolve();
const make = job => new Promise((ok, bad) => {
  worker ??= new Worker(new URL('./fine-work.js?v=1', import.meta.url), { type:'module' });
  worker.onmessage = ({ data }) => data.error ? bad(new Error(data.error)) : ok(data);
  worker.onerror = e => bad(new Error(e.message || '背景執行緒停止'));
  worker.postMessage(job);
}).catch(async () => { worker = null; return (await import('./fine-work.js?v=1')).make(job); });
const ask = level => tail = tail.catch(() => {}).then(() => make({ url, level, room:false })).then(o => o.outside);
// 載入花園時先叫，和其他工作同時進行
export const draft = () => ask(3);

// 三處台階。石件沿用花園的切石，取數次序不可改，否則後面的花木會移位
export function buildSteps(cut, dressed, x0, y0, z0) {
  const flight = (yaw, reach, half) => {
    for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) {
      const w = (half + (1 - k) * .3) * 2 / 3;
      dressed(cut(w - .012, .42, .32), (i - 1) * w, .15 + k * .15, reach + .54 - k * .36, yaw, x0, y0, z0);
    }
  };
  flight(0, D + .24, 2.55); flight(PI, D + .24, 2.55); flight(-PI / 2, W + .24, 1.1);
}

// 遠級：把各種石、瓦、木的顏色和遮蔽寫在頂點上，合成一件。TONE 令遠看的亮度和精細級一致
const TONE = { stone:[1.2, 1.15, 1.06], plaster:[1.2, 1.15, 1.06], wood:[.8, .78, .75], tile:[.8, .76, .74], iron:[1, 1, 1], leaf:[.9, .9, .9], plain:[1, 1, 1] };
export function farShape(packs) {
  const list = packs.filter(p => TONE[p.name] || p.name === 'glass'), n = list.reduce((a, p) => a + p.index.length, 0);
  const data = Object.fromEntries(['position', 'normal', 'color', 'finish', 'glow'].map(k => [k, new Float32Array(n * 3)]));
  let i = 0;
  for (const p of list) for (const v of p.index) {
    const glass = p.name === 'glass', shade = pow(max(0, p.dat[v * 4]), .7), lamp = max(0, p.dat[v * 4 + 1]), l = lamp / (1 + 1.15 * lamp), pane = .5 + .5 * abs(Math.sin(p.dat[v * 4 + 3] * 91));
    for (let k = 0; k < 3; k++) {
      const c = glass ? [.46, .36, .25][k] : p.color[v * 3 + k] * TONE[p.name][k] * (.28 + .72 * shade);
      data.position[i * 3 + k] = p.position[v * 3 + k]; data.normal[i * 3 + k] = p.normal[v * 3 + k]; data.color[i * 3 + k] = c;
      data.glow[i * 3 + k] = glass ? [1, .40, .09][k] * pane : c * [1, .54, .21][k] * l * .95;
    }
    data.finish.set(glass ? [.22, 0, 0] : [p.name === 'tile' ? .85 : .92, 0, 0], i++ * 3);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(data)) g.setAttribute(name, new THREE.BufferAttribute(a, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}

function geometry(pack) {
  const g = new THREE.BufferGeometry();
  for (const [name, n] of Object.entries(ATTRIBUTES)) g.setAttribute(name, new THREE.BufferAttribute(pack?.[name] ?? new Float32Array(n * 3), n));
  g.setIndex(new THREE.BufferAttribute(pack?.index ?? new Uint32Array([0, 1, 2]), 1));
  if (pack) g.computeBoundingSphere();
  return g;
}

// 精細級。far 為併入花園的網格，最後 tail 個頂點是遠級別墅
export function fineMansion(kit, far, count, x0, y0, z0) {
  const skin = skins(kit), group = new THREE.Group(), all = far.geometry.attributes.position.count, sets = {}, queue = [];
  group.name = '水池別墅'; group.position.set(x0, y0, z0);
  // 先放好材質，讓光照設定在載入時一併接上
  for (const [name, level] of [['middle', 2], ['near', 1]]) {
    const set = sets[name] = { level, group:new THREE.Group(), meshes:{}, ready:false, amount:0 };
    set.group.name = name; set.group.visible = false; group.add(set.group);
    for (const kind of KINDS) {
      const fade = { value:0 }, mesh = new THREE.Mesh(geometry(), skin.make(kind, false, fade));
      mesh.name = kind; mesh.receiveShadow = SOLID.includes(kind); mesh.userData.fade = fade; set.meshes[kind] = mesh; set.group.add(mesh);
    }
  }
  // 遠級一直負責投影。精細級完整顯示後，畫面不再畫遠級
  let hidden = false;
  far.onBeforeShadow = () => far.geometry.setDrawRange(0, Infinity);
  far.onAfterShadow = far.onBeforeRender = () => far.geometry.setDrawRange(0, hidden ? all - count : Infinity);
  // 網格逐件送上顯示卡，每幀一件，換級時才不會停頓
  const target = new THREE.WebGLRenderTarget(1, 1), scene = new THREE.Scene(), eye = new THREE.Camera(), box = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial());
  box.frustumCulled = false; scene.add(box);
  function freight() {
    const job = queue.shift(); if (!job) return;
    const { renderer } = kit, was = renderer.getRenderTarget();
    if (job.g) { box.geometry = job.g; job.g.setDrawRange(0, 3); renderer.setRenderTarget(target); renderer.render(scene, eye); renderer.setRenderTarget(was); job.g.setDrawRange(0, Infinity); }
    job.done?.();
  }
  const request = set => set.asked ??= ask(set.level).then(packs => new Promise(ok => {
    for (const mesh of Object.values(set.meshes)) {
      const pack = packs.find(p => p.name === mesh.name);
      if (!pack) { mesh.removeFromParent(); delete set.meshes[mesh.name]; continue; }
      const g = geometry(pack); queue.push({ g, done() { mesh.geometry.dispose(); mesh.geometry = g; } });
    }
    queue.push({ done() { set.ready = true; ok(); } });
  })).catch(error => console.warn('[garden] 別墅', error));

  let level = 'far', force = null;
  function update(dt, elapsed, x, y, z) {
    skin.time.value = elapsed; freight();
    const k = kit.detail.value * (kit.phone ? .65 : 1), gap = hypot(max(0, abs(x - x0) - W), max(0, y - y0 - 9), max(0, abs(z - z0) - D)), edge = (a, on) => a * k + (on ? 3 : 0);
    if (gap < max(FETCH * k, 40)) request(sets.middle);
    if (gap < 60) request(sets.near);
    let want = force ?? (gap < edge(NEAR, level === 'near') ? 'near' : gap < edge(MIDDLE, level !== 'far') ? 'middle' : 'far');
    if (want === 'near' && !sets.near.ready) want = 'middle';
    if (want === 'middle' && !sets.middle.ready) want = sets.near.ready ? 'near' : 'far';
    level = want;
    if (level !== 'far') skin.carve();
    const step = dt > 0 ? min(1, dt / FADE) : 1, to = sets[level], others = Object.values(sets).filter(s => s !== to);
    // 新一級逐種材料疊上，新一級完整後舊一級即時收起，中間不會看穿
    if (to) { to.amount = min(1, to.amount + step); if (to.amount >= 1) for (const s of others) s.amount = 0; }
    else for (const s of others) s.amount = max(0, s.amount - step);
    hidden = !!to && to.amount >= 1;
    for (const set of Object.values(sets)) {
      set.group.visible = set.ready && set.amount > 0;
      for (const mesh of Object.values(set.meshes)) mesh.userData.fade.value = set.amount;
    }
  }
  return { group, update, settled:() => Promise.all(Object.values(sets).map(request)), force(name) { force = name; }, get state() { return { level, hidden, queue:queue.length, middle:sets.middle.amount, near:sets.near.amount }; } };
}
