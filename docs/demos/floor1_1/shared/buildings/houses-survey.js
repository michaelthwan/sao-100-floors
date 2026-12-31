// 房屋地面的距離圖。純計算，沒有 three，可在背景執行緒執行
export const SIDE = 2048, SPAN = 1000;
// R：到房屋的距離 0..6 公尺。G：到街道邊緣 -8..8 公尺。B：街道方向。A：到綠地邊緣 -8..8 公尺。
export function survey({ volumes, streets, patches }) {
  const data = new Uint8Array(SIDE * SIDE * 4), k = SPAN / SIDE, { abs, max, min, hypot, sqrt, PI } = Math;
  const near = new Float32Array(SIDE * SIDE).fill(6), way = new Float32Array(SIDE * SIDE).fill(8);
  const each = (x0, x1, z0, z1, run) => {
    const cell = v => Math.floor((v + SPAN / 2) / k), clip = v => max(0, min(SIDE - 1, v));
    for (let j = clip(cell(z0)); j <= clip(cell(z1)); j++) for (let i = clip(cell(x0)); i <= clip(cell(x1)); i++) run(j * SIDE + i, (i + .5) * k - SPAN / 2, (j + .5) * k - SPAN / 2);
  };
  for (let i = 3; i < data.length; i += 4) { data[i] = 255; data[i - 1] = 0; }
  for (const v of volumes) {
    if (v.shed || v.y0) continue;
    const e = hypot(v.w, v.d) / 2 + 6;
    each(v.x - e, v.x + e, v.z - e, v.z + e, (n, x, z) => {
      const a = x - v.x, b = z - v.z, p = max(0, abs(a * v.c + b * v.s) - v.w / 2), q = max(0, abs(b * v.c - a * v.s) - v.d / 2), d = sqrt(p * p + q * q);
      if (d < near[n]) near[n] = d;
    });
  }
  for (const s of streets) {
    const x1 = s.x0 + s.dx * s.l, z1 = s.z0 + s.dz * s.l, e = s.half + 8, turn = (Math.atan2(s.dz, s.dx) + PI) % PI / PI * 255;
    each(min(s.x0, x1) - e, max(s.x0, x1) + e, min(s.z0, z1) - e, max(s.z0, z1) + e, (n, x, z) => {
      const u = (x - s.x0) * s.dx + (z - s.z0) * s.dz, v = abs((x - s.x0) * s.dz - (z - s.z0) * s.dx), d = sqrt(max(0, -u, u - s.l) ** 2 + v * v) - s.half;
      if (d < way[n]) { way[n] = d; data[n * 4 + 2] = turn; }
    });
  }
  for (const [x, z, a, b] of patches) each(x - a - 9, x + a + 9, z - b - 9, z + b + 9, (n, p, q) => {
    const d = (hypot((p - x) / a, (q - z) / b) - 1) * min(a, b);
    data[n * 4 + 3] = min(data[n * 4 + 3], max(0, min(255, (d + 8) / 16 * 255)));
  });
  for (let n = 0; n < near.length; n++) { data[n * 4] = near[n] / 6 * 255; data[n * 4 + 1] = max(0, min(255, (way[n] + 8) / 16 * 255)); }
  return data;
}
