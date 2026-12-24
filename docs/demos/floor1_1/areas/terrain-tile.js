// 一塊地形的網格計算。只用數學，不用 Three，主執行緒和 worker 共用。
// 平緩處併成大格，陡處留小格。邊上有裙邊，遮住不同精細度之間的縫。
const { min, max, abs, hypot, sqrt, sin, cos, floor, PI } = Math;
export const CHUNK = 64;
//                 格寬、容許誤差、最大格寬、裙邊深
export const LEVELS = [[2, .04, 16, 1], [4, .16, 32, 1.8], [8, .55, 64, 3], [16, 2, 64, 6]];
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let h = Math.imul(i + 911, 374761393) ^ Math.imul(j + 353, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };

// ---- 露岩的外形：切成塊狀的多面體。三級為 162、42、12 點
const icosa = (() => {
  const t = (1 + sqrt(5)) / 2, p = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(v => v.map(e => e / hypot(1, t)));
  const f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const finer = ({ p, f }) => {
    const q = p.map(v => [...v]), g = [], seen = new Map();
    const mid = (a, b) => { const k = min(a, b) * 1000 + max(a, b); if (!seen.has(k)) { const v = [0, 1, 2].map(i => p[a][i] + p[b][i]), l = hypot(...v); seen.set(k, q.push(v.map(e => e / l)) - 1); } return seen.get(k); };
    for (const [a, b, c] of f) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); g.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]); }
    return { p:q, f:g };
  };
  const low = { p, f }, mid = finer(low);
  return [finer(mid), mid, low];
})();
// 前 12 點和前 42 點在三級中相同，換級時輪廓不變
function rockAt(r, detail, out) {
  const { p, f } = icosa[detail], base = out.pos.length / 3, c = cos(r.turn), s = sin(r.turn);
  p.forEach((v, n) => {
    // 往方塊推，再加不規則的缺角。頂部略為內收
    const l = max(abs(v[0]), abs(v[1]), abs(v[2])), k = (.55 + .45 / l * .82) * (.84 + .32 * hash(n * 7 + r.id, r.id * 3)), y = v[1] * k, layer = floor((y + 1) * 3.2 + hash(r.id, 77)), ledge = detail ? 0 : .20 * (hash(layer, r.id) - .5), w = k * (1 - .22 * max(0, y) + .22 * max(0, -y) + ledge);
    const x = v[0] * w * r.a, z = v[2] * w * r.b, u = x + y * r.lean * r.h;
    out.pos.push(r.x + u * c + z * s, r.y + y * r.h, r.z - u * s + z * c);
    const m = hypot(...v); out.nor.push((v[0] * c + v[2] * s) / m, v[1] / m, (v[2] * c - v[0] * s) / m); out.stone.push(1);
  });
  for (const t of f) out.index.push(base + t[0], base + t[1], base + t[2]);
}

// ---- 露岩的位置。山脊、崖沿和陡坡上成群出現，山腳有碎石
export function findRocks(T, plan) {
  const list = [], S = 19; let id = 1;
  const lift = (x, z) => T.mountain(x, z);
  for (const [cx, cz, a, b] of plan.mountains) for (let j = floor((cz - b * 1.25) / S); j <= (cz + b * 1.25) / S; j++) for (let i = floor((cx - a * 1.25) / S); i <= (cx + a * 1.25) / S; i++) {
    const p = hash(i, j), x = (i + .15 + .7 * hash(i + 71, j)) * S, z = (j + .15 + .7 * hash(i, j + 53)) * S;
    if (p > .62 || hypot(x, z) > plan.radius - 40 || list.some(r => r.cell === i * 4096 + j)) continue;
    const m = lift(x, z);
    if (m < 2 || T.roadAll(x, z) < 26 || T.wetland(x, z) < 12) continue;
    const e = 7, gx = (lift(x + e, z) - lift(x - e, z)) / 2 / e, gz = (lift(x, z + e) - lift(x, z - e)) / 2 / e, slope = hypot(gx, gz), bulge = m - (lift(x + e, z) + lift(x - e, z) + lift(x, z + e) + lift(x, z - e)) / 4;
    const crest = smooth(.5, 2.2, bulge), steep = smooth(.45, .9, slope), foot = m < 12 ? .35 : 0;
    if (p > .10 + .5 * max(crest, steep, foot)) continue;
    const size = foot && !steep ? 1 + 2.2 * hash(i + 5, j + 5) ** 2 : 2.6 + 5.2 * hash(i + 5, j + 5) ** 1.6 + 2.2 * crest, turn = Math.atan2(-gz, gx) + PI / 2 + (hash(i + 9, j) - .5) * .9;
    for (let n = 0, k = 1 + floor(hash(i, j + 17) * 3.2); n < k; n++) {
      const q = n ? size * (.3 + .4 * hash(id, n)) : size, t = hash(id, n + 40) * PI * 2, d = n ? size * (.8 + .5 * hash(id, n + 9)) : 0, u = x + cos(t) * d, v = z + sin(t) * d, h = q * (.62 + .5 * hash(id, 3));
      list.push({ id, cell:n ? -1 : i * 4096 + j, x:u, z:v, y:T.height(u, v) + h * .10, a:q * (1 + .6 * hash(id, 1)), b:q * (.62 + .3 * hash(id, 2)), h, turn, lean:(hash(id, 4) - .5) * .5 });
      id++;
    }
  }
  return list;
}

// ---- 一塊的高度格，外圍多一格供法線使用
export function sampleGrid(T, x0, z0, g) {
  const n = CHUNK / g + 3, h = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = T.height(x0 + (i - 1) * g, z0 + (j - 1) * g);
  return { h, n, g };
}
export function buildTile(grid, x0, z0, level, rocks) {
  const [, slack, wide, skirt] = LEVELS[level], g = max(grid.g, level ? LEVELS[level][0] : 0), step = g / grid.g, N = CHUNK / g, W = N + 1;
  const H = (i, j) => grid.h[(j * step + 1) * grid.n + i * step + 1];
  const used = new Uint8Array(W * W), leaves = [], out = { pos:[], nor:[], stone:[], index:[] }, { pos, nor, stone, index } = out;
  const flat = (i, j, s) => {
    const a = H(i, j), b = H(i + s, j), c = H(i, j + s), d = H(i + s, j + s);
    // 整格逐點比較，不漏掉格內的小崖
    for (let v = 0; v <= s; v++) for (let u = 0; u <= s; u++) { const p = u / s, q = v / s; if (abs(H(i + u, j + v) - (a + (b - a) * p) * (1 - q) - (c + (d - c) * p) * q) > slack) return false; }
    return true;
  };
  const visit = (i, j, s) => {
    if (s > 1 && (s * g > wide || !flat(i, j, s))) { const h = s / 2; visit(i, j, h); visit(i + h, j, h); visit(i, j + h, h); visit(i + h, j + h, h); return; }
    leaves.push([i, j, s]); used[j * W + i] = used[j * W + i + s] = used[(j + s) * W + i] = used[(j + s) * W + i + s] = 1;
  };
  visit(0, 0, N);
  const ids = new Int32Array(W * W).fill(-1), at = grid.n;
  const put = (i, j) => {
    const k = j * W + i; if (ids[k] >= 0) return ids[k];
    const q = (j * step + 1) * at + i * step + 1, h = grid.h, nx = h[q - 1] - h[q + 1], nz = h[q - at] - h[q + at], ny = 2 * grid.g, l = hypot(nx, ny, nz);
    pos.push(x0 + i * g, h[q], z0 + j * g); nor.push(nx / l, ny / l, nz / l); stone.push(0);
    return ids[k] = pos.length / 3 - 1;
  };
  for (const [i, j, s] of leaves) {
    const ring = [];
    for (const [a, b, u, v] of [[0, 0, 0, 1], [0, s, 1, 0], [s, s, 0, -1], [s, 0, -1, 0]]) for (let t = 0; t < s; t++) if (!t || used[(j + b + v * t) * W + i + a + u * t]) ring.push([i + a + u * t, j + b + v * t]);
    if (ring.length === 4) { const [a, b, c, d] = ring.map(p => put(...p)); abs(pos[a * 3 + 1] - pos[c * 3 + 1]) < abs(pos[b * 3 + 1] - pos[d * 3 + 1]) ? index.push(a, b, c, a, c, d) : index.push(b, c, d, b, d, a); }
    else { const m = put(i + s / 2, j + s / 2); ring.forEach((p, n) => index.push(m, put(...p), put(...ring[(n + 1) % ring.length]))); }
    ring.forEach((p, n) => {
      const q = ring[(n + 1) % ring.length];
      if (!(p[0] === q[0] && (p[0] === 0 || p[0] === N) || p[1] === q[1] && (p[1] === 0 || p[1] === N))) return;
      const a = put(...p), b = put(...q), k = pos.length / 3;
      for (const e of [a, b]) { pos.push(pos[e * 3], pos[e * 3 + 1] - skirt, pos[e * 3 + 2]); nor.push(nor[e * 3], nor[e * 3 + 1], nor[e * 3 + 2]); stone.push(0); }
      index.push(a, k, b, b, k, k + 1);
    });
  }
  // 遠處只留大塊
  for (const r of rocks) if (r.a > [0, 1.2, 2.6, 4.2][level]) rockAt(r, level > 1 ? 2 : level || r.a < 2.4 ? 1 : 0, out);
  return { pos:new Float32Array(pos), nor:new Float32Array(nor), stone:new Float32Array(stone), index:new Uint32Array(index) };
}
// near：0、1 級一起算；否則算 2、3 級
export function buildPair(T, x0, z0, near, rocks) {
  if (!near) { const grid = sampleGrid(T, x0, z0, 8); return [buildTile(grid, x0, z0, 2, rocks), buildTile(grid, x0, z0, 3, rocks)]; }
  // 山坡崎嶇，最細一級改用 1 公尺格，腳下才不會浮空或陷入
  const steep = near === 1 && [0, 1, 2].some(i => [0, 1, 2].some(j => T.mountain(x0 + i * CHUNK / 2, z0 + j * CHUNK / 2) > 3));
  const grid = sampleGrid(T, x0, z0, near === 1 ? steep ? 1 : 2 : 4);
  return near === 1 ? [buildTile(grid, x0, z0, 0, rocks)] : [buildTile(grid, x0, z0, 1, rocks)];
}
