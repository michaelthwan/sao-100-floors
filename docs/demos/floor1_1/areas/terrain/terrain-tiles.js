// 草原網格以外的整層地面。64 公尺一塊，放進一個 BatchedMesh，只佔一次繪製。
// 粗的兩級載入時全部算好；細的兩級按鏡頭位置在背景計算，放進固定數目的格位循環使用。
import * as THREE from 'three';
import { forestPlan } from '../../shared/plants/forest-plan.js';
import { useGround } from '../../shared/terrain/terrain-colour.js';
import { refineGround } from '../../shared/terrain/terrain-detail.js';
import { CHUNK, buildPair, findRocks } from './terrain-tile.js';

const { hypot, max, min, floor } = Math;
const REACH = [150, 430, 1000], EDGE = 12;
const ROOM = [[7600, 43500], [1250, 6000]];   // 細兩級每格位的頂點和索引上限

// 背景計算。不能使用 worker 時在主執行緒每次算一塊
function office(kit) {
  const waiting = new Map(); let worker = null;
  const done = ({ key, near, made }) => { const k = key + '/' + near, f = waiting.get(k); waiting.delete(k); f?.(made); };
  const local = job => setTimeout(() => done({ ...job, made:buildPair(kit.terrain, job.x, job.z, job.near, job.rocks) }));
  try {
    worker = new Worker(new URL('./terrain-worker.js', import.meta.url), { type:'module' });
    worker.onmessage = e => done(e.data);
    worker.onerror = e => { console.warn('[terrain] 改用主執行緒計算地形', e.message ?? ''); worker = null; for (const f of [...waiting.values()]) f.again(); };
    worker.postMessage({ plan:{ ...kit.plan, town:{ at:kit.plan.town.at, radius:kit.plan.town.radius } } });
  } catch { worker = null; }
  return {
    get busy() { return waiting.size; },
    ask(jobs) { return Promise.all(jobs.map(job => new Promise(finish => { finish.again = () => local(job); waiting.set(job.key + '/' + job.near, finish); if (!worker) local(job); else worker.postMessage({ jobs:[job] }); }))); },
  };
}
function geometryOf(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3)); g.setAttribute('stone', new THREE.BufferAttribute(m.stone, 1));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  return g;
}

// 樹幹旁和小徑上不放露岩
function around(kit) { try { return forestPlan(kit); } catch { return null; } }

export async function buildTiles(kit, material, skip) {
  refineGround(material, useGround(kit), kit);   // 草原和其餘陸地共用同一個材質
  const { plan, TX, TZ, R } = kit, T = kit.terrain, trees = around(kit), rocks = findRocks(T, plan).filter(r => !trees || !trees.nearTree(r.x, r.z, r.a * 1.15 + 1) && trees.trail(r.x, r.z) > r.a + 2.5), by = new Map(), desk = office(kit), tiles = [];
  const X0 = skip.x0, Z0 = skip.z0, half = plan.radius;
  for (const r of rocks) { const k = floor((r.x - X0) / CHUNK) + '/' + floor((r.z - Z0) / CHUNK); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  for (let j = floor((-half - Z0) / CHUNK); Z0 + j * CHUNK < half; j++) for (let i = floor((-half - X0) / CHUNK); X0 + i * CHUNK < half; i++) {
    if (i >= 0 && i < skip.nx && j >= 0 && j < skip.nz) continue;
    const x = X0 + i * CHUNK, z = Z0 + j * CHUNK, cx = x + CHUNK / 2, cz = z + CHUNK / 2;
    if (hypot(cx, cz) > half + 45 || hypot(cx - TX, cz - TZ) < R - 12) continue;
    tiles.push({ key:i + '/' + j, x, z, cx, cz, y:T.height(cx, cz), rocks:by.get(i + '/' + j) ?? [], ids:[-1, -1, -1, -1], level:-1, asked:[false, false] });
  }
  const coarse = await desk.ask(tiles.map(t => ({ key:t.key, x:t.x, z:t.z, near:0, rocks:t.rocks })));

  const most = kit.phone ? 1 : 2, slots = [kit.phone ? 45 : 100, kit.phone ? 190 : 640].map((n, l) => ({ n, l, free:[], used:new Map() }));
  let nv = 0, ni = 0;
  for (const m of coarse.flat()) { nv += m.pos.length / 3; ni += m.index.length; }
  for (const { n, l } of slots) { nv += n * ROOM[l][0]; ni += n * ROOM[l][1]; }
  const mesh = new THREE.BatchedMesh(tiles.length, nv, ni, material), one = new THREE.Matrix4(), triangles = [0, 0];
  tiles.forEach((t, n) => {
    for (const l of [0, 1]) { const g = geometryOf(coarse[n][l]); t.ids[l + 2] = mesh.addGeometry(g); triangles[l] += g.index.count / 3; g.dispose(); }
    t.id = mesh.addInstance(t.ids[3]); mesh.setMatrixAt(t.id, one); t.level = 3;
  });
  const blank = new THREE.BufferGeometry();
  for (const [a, k] of [['position', 3], ['normal', 3], ['stone', 1]]) blank.setAttribute(a, new THREE.BufferAttribute(new Float32Array(k * 3), k));
  blank.setIndex(new THREE.BufferAttribute(new Uint32Array(3), 1));
  for (const s of slots) for (let i = 0; i < s.n; i++) s.free.push(mesh.addGeometry(blank, ...ROOM[s.l]));
  // 初次上傳已包含全部粗地形與預留空位。只保留日後替換的細塊範圍。
  for (const a of [mesh.geometry.index, ...Object.values(mesh.geometry.attributes)]) a.clearUpdateRanges();
  mesh.name = 'floor-ground'; mesh.receiveShadow = true; mesh.sortObjects = false; mesh.renderOrder = -1; mesh.frustumCulled = false;

  const ready = [];
  function wantLevel(t, d, k) { let l = 0; while (l < 3 && d > REACH[l] * k + (t.want > l ? 0 : EDGE)) l++; return l; }
  function fetch(t, l) {
    t.asked[l] = true;
    desk.ask([{ key:t.key, x:t.x, z:t.z, near:l + 1, rocks:t.rocks }]).then(([made]) => ready.push([t, l, made[0]]));
  }
  function place([t, l, m]) {
    t.asked[l] = false;
    const s = slots[l];
    if (t.want > l || m.pos.length / 3 > ROOM[l][0] || m.index.length > ROOM[l][1]) { t.tooBig = t.want <= l; return; }
    if (!s.free.length) {
      let worst = null; for (const q of s.used.keys()) if (q.level !== l && (!worst || q.d > worst.d)) worst = q;
      if (!worst) return;
      s.free.push(worst.ids[l]); worst.ids[l] = -1; s.used.delete(worst);
    }
    const id = s.free.pop(), g = geometryOf(m);
    mesh.setGeometryAt(id, g); g.dispose(); t.ids[l] = id; s.used.set(t, 1);
  }
  let lx = 1e9, ly = 0, lz = 0, lk = 0;
  function update(camera, detail) {
    const { x, y, z } = camera.position, k = min(most, detail), moved = hypot(x - lx, y - ly, z - lz) > 6 || k !== lk;
    if (!moved && !ready.length && !pending) return;
    // 每幀最多放入三塊，避免停頓
    for (let n = 0; n < 3 && ready.length; n++) place(ready.shift());
    if (moved) { lx = x; ly = y; lz = z; lk = k; for (const t of tiles) { t.d = max(0, hypot(t.cx - x, t.cz - z, max(0, y - t.y - 12)) - 45); t.want = wantLevel(t, t.d, k); } }
    pending = false;
    let ask = desk.busy < 4 ? 4 - desk.busy : 0, best;
    for (const t of tiles) {
      let l = t.want; while (t.ids[l] < 0) l++;
      if (l !== t.level) { mesh.setGeometryIdAt(t.id, t.ids[l]); t.level = l; }
      if (l > t.want && !t.tooBig) pending = true;
    }
    if (pending) while (ask-- > 0) {
      best = null; let lev = 0;
      for (const t of tiles) for (let l = 1; l >= t.want; l--) if (t.ids[l] < 0 && !t.asked[l] && !t.tooBig && (!best || t.d < best.d)) { best = t; lev = l; }
      if (!best) break;
      fetch(best, lev);
    }
  }
  let pending = false;
  for (const t of tiles) t.want = 3;
  // 大塊露岩可站立，也擋住人
  const solids = rocks.filter(r => r.a > 1.6).map(r => ({ kind:'box', x:r.x, z:r.z, w:r.a * 1.45, d:r.b * 1.45, turn:r.turn, y0:r.y - r.h, y1:r.y + r.h * .84 }));
  return { mesh, update, triangles, rocks:rocks.length, solids };
}
