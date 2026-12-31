// 精細店鋪的零件箱與光照預算：把店鋪放進 8 公分的格子，每個頂點往四周探路，算出遮蔽、燈光、爐火和窗光。
// 這個檔也在背景執行緒裡跑，不可碰 DOM。一般不必直接呼叫，fine-work.js 會做。
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = new THREE.Color(), v = new THREE.Vector3(), nm = new THREE.Matrix3();
export class Bin {
  constructor(name, least = 0) { this.name = name; this.least = least; this.pos = []; this.nor = []; this.uv = []; this.col = []; this.dat = []; this.ex = []; this.idx = []; this.safe = new Set(); this.rel = []; this.calls = 0; }
  // p 零件，m 矩陣。tint 為 '#hex' 或 [r,g,b]，vary 為明暗變化
  add(p, m, tint = '#ffffff', { vary = 0, seed = this.calls * 7 % 9973, world, ex, keep } = {}) {
    this.calls++; if (p.make) p = p.make(this.name, m, world);   // 方塊到這裡才知道是石還是木
    if (!p) return this;
    if (this.least && extent(p) < this.least) return this;
    const R = rng(seed + 11), base = this.pos.length / 3, k = 1 + (R() - .5) * 2 * vary, w = (R() - .5) * vary * .35, sd = R(); col.set(tint);
    const r = col.r * k * (1 + w), g = col.g * k, b = col.b * k * (1 - w); if (m) nm.getNormalMatrix(m);
    const flip = m && m.determinant() < 0;
    for (let i = 0; i < p.edge.length; i++) {
      v.set(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]); if (m) v.applyMatrix4(m); if (world) world(v); this.pos.push(v.x, v.y, v.z);
      v.set(p.nor[i * 3], p.nor[i * 3 + 1], p.nor[i * 3 + 2]); if (m) v.applyMatrix3(nm).normalize(); this.nor.push(v.x, v.y, v.z);
      this.uv.push(p.uv[i * 2], p.uv[i * 2 + 1]); if (p.col) this.col.push(p.col[i * 3], p.col[i * 3 + 1], p.col[i * 3 + 2]); else this.col.push(r, g, b);
      this.dat.push(1, 0, p.edge[i], sd); this.ex.push(0, 0, p.mask ? p.mask[i] : ex ?? 1);
    }
    if (p.rel) for (const v of p.rel) this.rel.push(v); else for (let i = 0; i < p.edge.length * 4; i++) this.rel.push(0);
    if (keep) for (let i = 0; i < p.edge.length; i++) this.safe.add(base + i);   // 不可當作看不見的面刪去
    if (flip) for (let i = 0; i < p.idx.length; i += 3) this.idx.push(base + p.idx[i], base + p.idx[i + 2], base + p.idx[i + 1]); else for (const i of p.idx) this.idx.push(base + i);
    return this;
  }
  // 去掉沒有面用到的頂點
  trim() {
    const n = this.pos.length / 3, map = new Int32Array(n).fill(-1); let m = 0;
    for (const i of this.idx) if (map[i] < 0) map[i] = 0;
    for (let i = 0; i < n; i++) if (!map[i]) { map[i] = m; for (const [k, s] of [['pos', 3], ['nor', 3], ['uv', 2], ['col', 3], ['dat', 4], ['ex', 3], ['rel', 4]]) for (let j = 0; j < s; j++) this[k][m * s + j] = this[k][i * s + j]; m++; }
    for (const [k, s] of [['pos', 3], ['nor', 3], ['uv', 2], ['col', 3], ['dat', 4], ['ex', 3], ['rel', 4]]) this[k].length = m * s;
    this.idx = this.idx.map(i => map[i]);
  }
  // 可轉移的陣列，由背景執行緒交回
  pack() { return { name:this.name, position:new Float32Array(this.pos), normal:new Float32Array(this.nor), uv:new Float32Array(this.uv), color:new Float32Array(this.col), dat:new Float32Array(this.dat), ex:new Float32Array(this.ex), rel:new Float32Array(this.rel), index:new Uint32Array(this.idx) }; }
}
const extent = p => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9, e = 1e9, f = -1e9; for (let i = 0; i < p.pos.length; i += 3) { a = Math.min(a, p.pos[i]); b = Math.max(b, p.pos[i]); c = Math.min(c, p.pos[i + 1]); d = Math.max(d, p.pos[i + 1]); e = Math.min(e, p.pos[i + 2]); f = Math.max(f, p.pos[i + 2]); } return Math.max(b - a, d - c, f - e); };

// ---- 體素遮蔽與燈光 ----
// bins 為 Bin 陣列；lamps、fires、days 為 [x, y, z, 強度, 半徑 3.2, 朝向 null, 燈身半徑 .24]。
// 結果寫入 dat.x 遮蔽、dat.y 燈光；室內的 ex.x 日光、ex.y 爐火。cull 會丟掉完全封在牆裡的面。
export async function bake(bins, { lamps = [], fires = [], days = [] }, { cull = true, threads = 4 } = {}) {
  bins = bins.filter(b => b.idx.length);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const b of bins) for (let i = 0; i < b.pos.length; i++) { const v = b.pos[i], k = i % 3; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  let C = .08; const O = lo.map((v, k) => k === 1 ? -.4 : v - .2), size = () => hi.map((v, k) => Math.ceil((v + .2 - O[k]) / C)); while (size().reduce((a, b) => a * b) > 9e6) C *= 1.15;
  const D = size(), occ = new Uint8Array(D[0] * D[1] * D[2]);
  const set = (x, y, z) => { const i = (x - O[0]) / C | 0, j = (y - O[1]) / C | 0, k = (z - O[2]) / C | 0; if (i >= 0 && j >= 0 && k >= 0 && i < D[0] && j < D[1] && k < D[2]) occ[(k * D[1] + j) * D[0] + i] = 1; };
  for (const b of bins) { if (b.thin) continue; const p = b.pos;
    for (let t = 0; t < b.idx.length; t += 3) {
      const a = b.idx[t] * 3, c = b.idx[t + 1] * 3, e = b.idx[t + 2] * 3, L = Math.max(Math.hypot(p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]), Math.hypot(p[a] - p[e], p[a + 1] - p[e + 1], p[a + 2] - p[e + 2]), Math.hypot(p[c] - p[e], p[c + 1] - p[e + 1], p[c + 2] - p[e + 2])), n = Math.ceil(L / .06);
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, w = j / n, q = 1 - u - w; set(p[a] * q + p[c] * u + p[e] * w, p[a + 1] * q + p[c + 1] * u + p[e + 1] * w, p[a + 2] * q + p[c + 2] * u + p[e + 2] * w); }
    } }
  const jobs = [], setup = { C, O, D, occ, lamps, fires, days };
  for (const b of bins) { b.shut = new Uint8Array(b.pos.length / 3); const n = b.pos.length / 3; for (let s = 0; s < n; s += 20000) { const e = Math.min(n, s + 20000); jobs.push({ b, s, pos:new Float32Array(b.pos.slice(s * 3, e * 3)), nor:new Float32Array(b.nor.slice(s * 3, e * 3)), deep:!!(b.inside || b.both) }); } }
  const take = ({ b, s, deep }, data) => { for (let i = 0; i < data.length / 5; i++) { const k = s + i; b.dat[k * 4] = data[i * 5]; b.dat[k * 4 + 1] = data[i * 5 + 1]; if (deep) { b.ex[k * 3] = data[i * 5 + 2]; b.ex[k * 3 + 1] = data[i * 5 + 3]; } b.shut[k] = data[i * 5 + 4]; } };
  if (typeof Worker === 'undefined') { const run = tracer(setup); for (const j of jobs) take(j, run(j)); } else {
    const url = URL.createObjectURL(new Blob([`const tracer=${tracer};let run;onmessage=({data})=>{if(data.occ){run=tracer(data);return;}const out=run(data);postMessage(out,[out.buffer]);}`], { type:'text/javascript' }));
    await Promise.all([...Array(Math.min(threads, jobs.length))].map(() => new Promise((ok, bad) => {
      const w = new Worker(url); let job; w.onerror = bad;
      const next = () => { job = jobs.pop(); if (!job) { w.terminate(); return ok(); } w.postMessage({ pos:job.pos, nor:job.nor, deep:job.deep }); };
      w.onmessage = ({ data }) => { take(job, data); next(); }; w.postMessage(setup); next();
    })));
    URL.revokeObjectURL(url);
  }
  if (!cull) return;
  // 三個角都看不到外面，三邊和中心也看不到，才丟掉
  const run = tracer(setup), P = [0, 0, 0], N = [0, 0, 0], W = [[.34, .33, .33], [.5, .5, 0], [0, .5, .5], [.5, 0, .5]];
  for (const b of bins) { if (b.thin) continue; const keep = [];
    for (let t = 0; t < b.idx.length; t += 3) { const q = [b.idx[t], b.idx[t + 1], b.idx[t + 2]];
      if (!b.safe.has(q[0]) && q.every(i => b.shut[i]) && W.every(w => { for (let k = 0; k < 3; k++) { P[k] = w[0] * b.pos[q[0] * 3 + k] + w[1] * b.pos[q[1] * 3 + k] + w[2] * b.pos[q[2] * 3 + k]; N[k] = b.nor[q[0] * 3 + k]; } return run.shut(P, N); })) continue;
      keep.push(q[0], q[1], q[2]); }
    b.idx = keep; b.trim(); }
}
function tracer({ C, O, D, occ, lamps, fires, days }) {
  const at = (x, y, z) => { if (y < 0) return 1; const i = (x - O[0]) / C | 0, j = (y - O[1]) / C | 0, k = (z - O[2]) / C | 0; return i < 0 || j < 0 || k < 0 || i >= D[0] || j >= D[1] || k >= D[2] ? 0 : occ[(k * D[1] + j) * D[0] + i]; };
  const dirs = [], M = 56; for (let i = 0; i < M; i++) { const y = 1 - 2 * (i + .5) / M, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
  const steps = [.05, .12, .2, .3, .42, .58, .78, 1.05, 1.4], S = .11;
  const vis = (x, y, z, l, stop) => { const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d = Math.hypot(dx, dy, dz), n = d - stop; for (let t = .06; t < n; t += .1) if (at(x + dx / d * t, y + dy / d * t, z + dz / d * t)) return 0; return 1; };
  const jit = [[0, 0, 0], [.13, .09, 0], [-.13, 0, .1], [0, -.1, -.13]];
  const light = (list, x, y, z, nx, ny, nz, X, Y, Z) => { let s = 0; for (const l of list) {
    const dx = l[0] - X, dy = l[1] - Y, dz = l[2] - Z, d2 = dx * dx + dy * dy + dz * dz, R = l[4] ?? 3.2; if (d2 > R * R) continue; const d = Math.sqrt(d2) + 1e-4, c = (dx * nx + dy * ny + dz * nz) / d, face = l[5] ? Math.max(0, -(dx * l[5][0] + dy * l[5][1] + dz * l[5][2]) / d) : 1, w = Math.max(0, c * .8 + .2) * face; if (w <= 0) continue;
    let k = 0; for (const j of jit) k += vis(x, y, z, [l[0] + j[0], l[1] + j[1], l[2] + j[2]], l[6] ?? .24); s += l[3] * w * k / 4 / (.12 + d2) * (1 - d2 / R / R) ** 2; } return s; };
  const open = (x, y, z, nx, ny, nz) => { for (const q of dirs) { if (q[0] * nx + q[1] * ny + q[2] * nz < .12) continue; let hit = false; for (const t of steps) if (at(x + q[0] * t, y + q[1] * t, z + q[2] * t)) { hit = true; break; } if (!hit) return true; } return false; };
  const run = ({ pos, nor, deep }) => {
    const out = new Float32Array(pos.length / 3 * 5);
    for (let i = 0, n = pos.length / 3; i < n; i++) {
      const X = pos[i * 3], Y = pos[i * 3 + 1], Z = pos[i * 3 + 2], nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2], x = X + nx * S, y = Y + ny * S, z = Z + nz * S; let sum = 0, hit = 0, shut = 1;
      for (const q of dirs) { const c = q[0] * nx + q[1] * ny + q[2] * nz; if (!(c >= .12)) continue; sum += c; let block = false; for (const t of steps) if (at(x + q[0] * t, y + q[1] * t, z + q[2] * t)) { hit += c * (1 - .6 * t / 1.5); block = true; break; } if (!block) shut = 0; }
      out[i * 5] = sum > 0 ? 1 - hit / sum : 1; out[i * 5 + 1] = light(lamps, x, y, z, nx, ny, nz, X, Y, Z);
      if (deep) { out[i * 5 + 2] = light(days, x, y, z, nx, ny, nz, X, Y, Z); out[i * 5 + 3] = light(fires, x, y, z, nx, ny, nz, X, Y, Z); }
      out[i * 5 + 4] = sum > 0 ? shut : 0;
    }
    return out;
  };
  run.shut = (p, n) => !open(p[0] + n[0] * S, p[1] + n[1] * S, p[2] + n[2] * S, n[0], n[1], n[2]);
  return run;
}
