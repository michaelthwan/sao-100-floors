// 把三角形按朝向（和位置）分組，整組看不見時便不用送出。背向鏡頭的面、陰影圖裡向著太陽的面，顯示卡本來就不畫，
// 所以畫面不變。背景執行緒也會用，不可載入其他檔案。
// 傳回重新排好的索引，和每組十個數：球心 x、y、z、半徑，朝向 x、y、z，朝向偏差的正弦，起點，數目。
// cell 為位置分格的邊長（0 為不分），fine 為立方體每面每邊再分幾格。
export const GROUP = 10;
export function sort(position, index, cell = 3, fine = 4) {
  const bins = new Map(), n = index.length / 3, normal = new Float32Array(n * 3);
  for (let t = 0; t < n; t++) {
    const a = index[t * 3] * 3, b = index[t * 3 + 1] * 3, c = index[t * 3 + 2] * 3, ax = position[a], ay = position[a + 1], az = position[a + 2];
    const ux = position[b] - ax, uy = position[b + 1] - ay, uz = position[b + 2] - az, vx = position[c] - ax, vy = position[c + 1] - ay, vz = position[c + 2] - az;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z);
    let key = -1;   // 太細小、方向不可靠的面放在一組，永遠送出
    if (l > 1e-9) {
      const N = [x / l, y / l, z / l], [p, q, r] = N.map(Math.abs), k = p >= q && p >= r ? 0 : q >= r ? 1 : 2, m = Math.abs(N[k]), at = v => Math.min(fine - 1, Math.floor((v / m + 1) / 2 * fine));
      normal.set(N, t * 3); key = ((k * 2 + (N[k] < 0 ? 1 : 0)) * fine + at(N[(k + 1) % 3])) * fine + at(N[(k + 2) % 3]);
      if (cell) { const g = v => Math.floor(v / cell) + 256; key += 1000 * (g(ax) + 512 * (g(ay) + 512 * g(az))); }
    }
    let list = bins.get(key); if (!list) bins.set(key, list = []); list.push(t);
  }
  const out = new Uint32Array(index.length), groups = new Float32Array(bins.size * GROUP); let at = 0, g = 0;
  for (const key of [...bins.keys()].sort((a, b) => a - b)) {
    const list = bins.get(key), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], axis = [0, 0, 0], start = at;
    for (const t of list) for (let i = 0; i < 3; i++) { const v = out[at++] = index[t * 3 + i]; axis[i] += normal[t * 3 + i]; for (let j = 0; j < 3; j++) { const s = position[v * 3 + j]; if (s < lo[j]) lo[j] = s; if (s > hi[j]) hi[j] = s; } }
    const l = Math.hypot(...axis) || 1; let least = key < 0 ? -1 : 1;
    if (key >= 0) for (const t of list) least = Math.min(least, (normal[t * 3] * axis[0] + normal[t * 3 + 1] * axis[1] + normal[t * 3 + 2] * axis[2]) / l);
    groups.set([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + .01, axis[0] / l, axis[1] / l, axis[2] / l, least <= 0 ? 2 : Math.sqrt(1 - Math.min(1, least) ** 2) + .002, start, at - start], g++ * GROUP);
  }
  return { index:out, groups };
}
// 由 (x, y, z) 看去，整組都背向嗎？pad 容許看的位置再移動這麼遠
export function away(G, i, x, y, z, pad) {
  const dx = G[i] - x, dy = G[i + 1] - y, dz = G[i + 2] - z;
  return dx * G[i + 4] + dy * G[i + 5] + dz * G[i + 6] > Math.hypot(dx, dy, dz) * G[i + 7] + (G[i + 3] + pad) * (1 + G[i + 7]);
}
