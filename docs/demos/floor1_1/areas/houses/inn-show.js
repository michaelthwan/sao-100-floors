// 把 inn-out.js 的外觀放進場景：三個級數由背景執行緒建造，按距離以細點交替換級，做法與 fine.js 相同。
// 材質取自 fine-skin.js，每個 kit 只有一份，因此與精細店鋪共用浮雕圖集。
import * as THREE from 'three';
import { skins } from '../../shared/buildings/fine-skin.js';

const SOLID = ['stone', 'plaster', 'wood', 'paint', 'tile', 'iron', 'plain', 'leaf'], KINDS = [...SOLID, 'glass', 'glow', 'flame'], CAST = ['stone', 'plaster', 'wood', 'tile'];
const LEVEL = { near:1, middle:2, far:3 }, SIZES = { position:3, normal:3, uv:2, color:3, dat:4, ex:3, rel:4 }, NEAR = 24, MIDDLE = 80, FADE = .5;

export function showInn(kit, { x, z, w, d, c, s }) {
  const skin = skins(kit), group = new THREE.Group(), sets = {}, facts = {}, asked = {}, freight = [];
  group.name = 'inn-outside';
  let worker, tail = Promise.resolve(), level = 'far', last = -1;
  const run = async job => {
    if (worker === undefined) try { worker = new Worker(new URL('../../shared/buildings/fine-work.js', import.meta.url), { type:'module' }); } catch { worker = null; }
    if (!worker) return (await import('../../shared/buildings/fine-work.js')).make(job);
    return new Promise((ok, bad) => { worker.onmessage = ({ data }) => data.error ? bad(new Error(data.error)) : ok(data); worker.onerror = e => { worker = null; bad(new Error(e.message || '背景執行緒停止')); }; worker.postMessage(job); })
      .catch(async error => { if (worker) throw error; return (await import('../../shared/buildings/fine-work.js')).make(job); });
  };
  for (const name in LEVEL) { const set = sets[name] = { group:new THREE.Group(), fade:{ value:0 }, meshes:[], ready:false, amount:0 }; set.group.name = 'inn-' + name; set.group.visible = false; group.add(set.group); }
  const request = name => asked[name] ??= (tail = tail.catch(() => {}).then(() => run({ url:new URL('./inn-out.js', import.meta.url).href, level:LEVEL[name], room:false }))).then(async out => {
    const set = sets[name], fresh = new THREE.Group();
    for (const pack of out.outside) {
      if (!KINDS.includes(pack.name)) continue;
      const g = new THREE.BufferGeometry(); for (const key in SIZES) g.setAttribute(key, new THREE.BufferAttribute(pack[key], SIZES[key])); g.setIndex(new THREE.BufferAttribute(pack.index, 1)); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, skin.make(pack.name, false, set.fade)); mesh.name = pack.name; mesh.receiveShadow = SOLID.includes(pack.name); mesh.castShadow = CAST.includes(pack.name);
      fresh.add(mesh); set.meshes.push(mesh);
    }
    // 這時旅館多半已在場景裡。先在背景編譯著色器，直接加入會令主執行緒停住六秒
    await kit.compile?.(fresh);
    // 逐幀送上顯示卡：先各畫一個三角形，換級時才不會停頓
    if (name !== 'far') for (const mesh of set.meshes) { mesh.visible = false; mesh.geometry.setDrawRange(0, 3); freight.push({ set, mesh }); }
    set.group.add(...set.meshes);
    if (name === 'far') set.ready = true; else freight.push({ set, done:true });
    facts[name] = { ms:out.ms, triangles:out.outside.reduce((n, p) => n + p.index.length / 3, 0), kinds:out.outside.map(p => p.name + ' ' + p.index.length / 3).join(', ') };
    kit.refreshShadow?.();
  }).catch(error => console.warn('[inn]', error));
  const first = request('far'); kit.wait?.(first);

  function carry() {
    const job = freight.shift(); if (!job) return;
    if (job.done) { for (const m of job.set.meshes) { m.visible = true; m.frustumCulled = true; m.geometry.setDrawRange(0, Infinity); } job.set.ready = true; job.set.group.visible = false; kit.refreshShadow?.(); return; }
    job.mesh.visible = true; job.mesh.frustumCulled = false; job.set.group.visible = true; job.set.fade.value = 1e-4;
  }
  // eye 為鎮座標
  function update(elapsed, eye, within) {
    const dt = last < 0 ? 0 : Math.max(0, elapsed - last); last = elapsed;
    skin.time.value = elapsed; if (dt > 0) skin.carve();
    const dx = eye.x - x, dz = eye.z - z, gap = Math.hypot(Math.max(0, Math.abs(dx * c + dz * s) - w / 2), Math.max(0, Math.abs(dz * c - dx * s) - d / 2), Math.max(0, eye.y - 9));
    const k = kit.detail.value * (kit.phone ? .65 : 1), near = NEAR * k, middle = MIDDLE * k;
    if (gap < middle * 1.6) request('middle'); if (gap < near * 2.5) request('near');
    let want = gap < near + (level === 'near' ? 2 : 0) ? 'near' : gap < middle + (level !== 'far' ? 2 : 0) ? 'middle' : 'far';
    if (want === 'near' && !sets.near.ready) want = 'middle';
    if (want === 'middle' && !sets.middle.ready) want = sets.near.ready ? 'near' : 'far';
    if (!sets[want].ready) want = level;
    level = facts.level = want; const to = sets[level]; to.amount = Math.min(1, to.amount + (dt > 0 ? Math.min(1, dt / FADE) : 1));
    for (const name in sets) {
      const set = sets[name]; if (!set.ready) continue;
      if (set !== to) { if (set.amount > 0 && to.amount < 1) set.fade.value = -Math.max(1e-4, to.amount); else set.amount = 0; } else set.fade.value = to.amount;
      set.group.visible = set.amount > 0;
      for (const m of set.meshes) m.castShadow = set === to && CAST.includes(m.name);   // 換級時兩級同時投影會多出一倍三角形
    }
    // 人在室內看不到屋頂
    for (const m of sets.near.meshes) if (sets.near.ready && m.name === 'tile') m.visible = !within;
    carry();
  }
  return { group, update, facts, get state() { return { level, amount:sets[level].amount }; } };
}
