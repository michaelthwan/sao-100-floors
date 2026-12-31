// 把三角形按位置和朝向分組，供 lean.js 挑選。約需 0.2 秒，所以在背景執行緒做。
// tag 和 lot 每個三角形一個數，可為 null。
const { abs, floor, hypot, max, min, sqrt } = Math;
export function split(position, index, cell, fine, tag, lot) {
  const n = index.length / 3, bin = new Uint32Array(n), N = new Float32Array(n * 3), size = [], keys = [];
  // 開放定址的雜湊表，比 Map 快：slot 存組號加一
  let room = 1; while (room < n * 2) room *= 2; const slot = new Uint32Array(room), mask = room - 1;
  let last = -1, held = 0;   // 相鄰的三角形多在同一組，省去查表
  for (let t = 0; t < n; t++) {
    const a = index[t * 3] * 3, b = index[t * 3 + 1] * 3, c = index[t * 3 + 2] * 3, ax = position[a], ay = position[a + 1], az = position[a + 2];
    const ux = position[b] - ax, uy = position[b + 1] - ay, uz = position[b + 2] - az, vx = position[c] - ax, vy = position[c + 1] - ay, vz = position[c + 2] - az;
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = sqrt(x * x + y * y + z * z);
    let way = 0;   // 0 為方向不可靠的細面，永遠當作看得見
    if (l > 1e-9) {
      N[t * 3] = x /= l; N[t * 3 + 1] = y /= l; N[t * 3 + 2] = z /= l;
      const p = abs(x), q = abs(y), r = abs(z), k = p >= q && p >= r ? 0 : q >= r ? 1 : 2, m = k ? k > 1 ? z : y : x, u = k ? k > 1 ? x : z : y, v = k ? k > 1 ? y : x : z;
      way = 1 + ((k * 2 + (m < 0 ? 1 : 0)) * fine + min(fine - 1, floor((u / abs(m) + 1) / 2 * fine))) * fine + min(fine - 1, floor((v / abs(m) + 1) / 2 * fine));
    }
    const key = ((((floor(ax / cell) + 1024) * 2048 + floor(az / cell) + 1024) * 64 + min(63, max(0, floor(ay / cell) + 8))) * 128 + (lot ? lot[t] : 0)) * 1024 + way * 4 + (tag ? tag[t] : 0);
    let g = held; if (key !== last) { let h = (Math.imul(key / 1024 | 0, 0x9e3779b1) ^ Math.imul(key % 1024, 0x85ebca6b)) >>> 7 & mask; while (slot[h] && keys[slot[h] - 1] !== key) h = h + 1 & mask; if (!slot[h]) { keys.push(key); size.push(0); slot[h] = size.length; } g = slot[h] - 1; last = key; held = g; }
    bin[t] = g; size[g]++;
  }
  const total = size.length, start = new Uint32Array(total + 1), fill = new Uint32Array(total), G = new Float32Array(total * 8), tags = new Uint8Array(total), lots = new Uint8Array(total), lo = new Float32Array(total * 3).fill(1e9), hi = new Float32Array(total * 3).fill(-1e9), out = new Uint32Array(n * 3), least = new Float32Array(total).fill(1);
  // 同一格的組排在一起，挑選後可成段複製
  const order = Uint32Array.from(keys, (_, g) => g).sort((a, b) => keys[a] - keys[b]), rank = new Uint32Array(total); let at = 0;
  order.forEach((g, i) => { const key = keys[g]; rank[g] = i; tags[i] = key % 4; lots[i] = floor(key / 1024) % 128; if (!(floor(key / 4) % 256)) least[i] = -1; start[i] = at; at += size[g]; }); start[total] = at;
  for (let t = 0; t < n; t++) {
    const g = rank[bin[t]], to = (start[g] + fill[g]++) * 3;
    const L = g * 3;
    for (let i = 0; i < 3; i++) {
      const v = out[to + i] = index[t * 3 + i], x = position[v * 3], y = position[v * 3 + 1], z = position[v * 3 + 2]; G[g * 8 + 4 + i] += N[t * 3 + i];
      if (x < lo[L]) lo[L] = x; if (x > hi[L]) hi[L] = x; if (y < lo[L + 1]) lo[L + 1] = y; if (y > hi[L + 1]) hi[L + 1] = y; if (z < lo[L + 2]) lo[L + 2] = z; if (z > hi[L + 2]) hi[L + 2] = z;
    }
    bin[t] = g;
  }
  for (let g = 0; g < total; g++) {
    const k = g * 8, l = hypot(G[k + 4], G[k + 5], G[k + 6]) || 1; for (let i = 4; i < 7; i++) G[k + i] /= l;
    let r = 0; for (let j = 0; j < 3; j++) { G[k + j] = (lo[g * 3 + j] + hi[g * 3 + j]) / 2; r += (hi[g * 3 + j] - lo[g * 3 + j]) ** 2; } G[k + 3] = sqrt(r) / 2;
  }
  for (let t = 0; t < n; t++) { const g = bin[t], k = g * 8, d = N[t * 3] * G[k + 4] + N[t * 3 + 1] * G[k + 5] + N[t * 3 + 2] * G[k + 6]; if (d < least[g]) least[g] = d; }
  for (let g = 0; g < total; g++) G[g * 8 + 7] = least[g] <= .05 ? 2 : sqrt(max(0, 1 - least[g] ** 2)) + .003;   // 2：不按朝向略去
  return { index:out, start, G, tags, lots, total };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) onmessage = ({ data:{ id, job } }) => {
  try { const out = split(...job); postMessage({ id, out }, [out.index, out.start, out.G, out.tags, out.lots].map(a => a.buffer)); }
  catch (error) { postMessage({ id, error:String(error?.stack ?? error) }); }
};
