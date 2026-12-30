// 近景的細節分級。每間房和每格 14 公尺各成一組，各自按距離換細節、各自剔除，合成一次繪製。
import * as THREE from 'three';

const { max, hypot, floor } = Math, CELL = 14, FINE = 9, MID = 34;

// 取出 [from, to) 的頂點；split 為真時按三角形中心分格
function carve(geometry, from, to, split) {
  const names = Object.keys(geometry.attributes), p = geometry.attributes.position.array, cells = new Map();
  // 每格記下連續的頂點段 [起, 迄, …]，整段複製
  if (!split) { if (to > from) cells.set('one', [from, to]); }
  else for (let i = from, last = NaN, runs; i < to; i += 3) {
    const o = i * 3, key = floor((p[o] + p[o + 3] + p[o + 6]) / 3 / CELL) * 65536 + floor((p[o + 2] + p[o + 5] + p[o + 8]) / 3 / CELL);
    if (key === last) { runs[runs.length - 1] = i + 3; continue; }
    last = key; runs = cells.get(key); runs ? runs.push(i, i + 3) : cells.set(key, runs = [i, i + 3]);
  }
  return new Map([...cells].map(([key, runs]) => {
    const g = new THREE.BufferGeometry(); let count = 0; for (let i = 0; i < runs.length; i += 2) count += runs[i + 1] - runs[i];
    for (const name of names) { const a = geometry.attributes[name], n = a.itemSize, out = new a.array.constructor(count * n); for (let i = 0, k = 0; i < runs.length; i += 2) { out.set(a.array.subarray(runs[i] * n, runs[i + 1] * n), k); k += (runs[i + 1] - runs[i]) * n; } g.setAttribute(name, new THREE.BufferAttribute(out, n, a.normalized)); }
    return [key, g];
  }));
}

// list：[maker, 是否分格]
export function stepped(list, material) {
  const cells = [];
  for (const [m, split] of list) {
    const whole = m.finish(), steps = whole.userData.steps, own = new Map();
    steps.forEach((end, tier) => { for (const [key, g] of carve(whole, tier ? steps[tier - 1] : 0, end, split)) { const c = own.get(key) ?? { parts:[], box:new THREE.Box3() }; own.set(key, c); g.computeBoundingBox(); c.box.union(g.boundingBox); c.parts[tier] = g; } });
    cells.push(...own.values()); whole.dispose();
  }
  const parts = cells.flatMap(c => c.parts.filter(Boolean)), mesh = new THREE.BatchedMesh(parts.length, parts.reduce((n, g) => n + g.attributes.position.count, 0), 0, material);
  mesh.sortObjects = false; mesh.frustumCulled = false; const still = new THREE.Matrix4();
  for (const c of cells) { c.level = 2; c.ids = [0, 1, 2].map(i => { const g = c.parts[i]; if (!g) return -1; const id = mesh.addInstance(mesh.addGeometry(g)); mesh.setMatrixAt(id, still); g.dispose(); return id; }); delete c.parts; }
  return { mesh, cells:cells.length, tris:parts.reduce((n, g) => n + g.attributes.position.count / 3, 0),
    update(x, y, z, k) {
      for (const c of cells) {
        const { min:a, max:b } = c.box, gap = hypot(max(0, a.x - x, x - b.x), max(0, y - b.y), max(0, a.z - z, z - b.z)), slack = i => c.level >= i ? 1.5 : 0, v = gap < FINE * k + slack(2) ? 2 : gap < MID * k + slack(1) ? 1 : 0;
        if (v === c.level) continue; c.level = v; for (const i of [1, 2]) if (c.ids[i] >= 0) mesh.setVisibleAt(c.ids[i], v >= i);
      }
    } };
}
