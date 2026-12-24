// 水邊的位置表。其他區可用 KEEP 避開：[x, z, 半徑]。
const { hypot, sqrt, atan2, min, max, sin, cos, PI, floor } = Math;
export const LEVEL = 1;
export const WALL = -5.5;           // 涉水的界線：離岸 5.5 公尺，水深約 0.65
export const BRIDGE = { x:513.4, z:441, L:42, W:3.6 };
// 橋東的小徑，由東路接到兩間漁屋
export const TRAILS = [
  [[394, 414], [420, 423], [452, 436], [476, 438], [492.4, 438.6]],
  [[534.4, 443.4], [560, 436], [598, 410], [640, 384], [688, 360], [728, 334], [764, 319], [791, 304]],
  [[728, 334], [778, 346], [838, 352], [900, 356], [946, 361], [966, 352]],
];
export const JETTIES = [   // 在哪個湖、方位（0 為東，90 為南）、長
  { lake:0, a:-122, L:15, lamp:1 },     // 梅達伊一側
  { lake:0, a:68, L:13, lamp:1 },       // 南岸漁屋
  { lake:2, a:171, L:16, lamp:1 },      // 東湖漁屋
  { lake:3, a:-108, L:10, lamp:0 },
];
export const HUTS = [{ jetty:1, dx:-8.5 }, { jetty:2, dx:9 }];
export const KEEP = [[800, 298, 17], [974, 349, 18], [491, 438.6, 9], [536, 443.4, 9], [616, 137, 10], [830, 401, 8], [868, 1184, 34], [906, 1190, 24]];

export function planWater(kit) {
  const { lakes, river } = kit.plan;
  const shore = ([u, v, a, b], t, wet) => { const k = 1 + wet / min(a, b); return [u + a * k * cos(t), v + b * k * sin(t)]; };
  // 河道取樣。每點有位置、側向和里程
  const mile = [0];
  for (let i = 1; i < river.length; i++) mile.push(mile[i - 1] + hypot(river[i][0] - river[i - 1][0], river[i][1] - river[i - 1][1]));
  const dirs = river.slice(1).map((p, i) => { const l = mile[i + 1] - mile[i]; return [(p[0] - river[i][0]) / l, (p[1] - river[i][1]) / l]; });
  const bend = river.map((_, i) => { const a = dirs[max(0, i - 1)], b = dirs[min(dirs.length - 1, i)], l = hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; });
  const at = s => {
    let i = 1; while (i < river.length - 1 && mile[i] < s) i++;
    const t = (s - mile[i - 1]) / (mile[i] - mile[i - 1]), a = bend[i - 1], b = bend[i], fx = a[0] + (b[0] - a[0]) * t, fz = a[1] + (b[1] - a[1]) * t, l = hypot(fx, fz);
    return { x:river[i - 1][0] + (river[i][0] - river[i - 1][0]) * t, z:river[i - 1][1] + (river[i][1] - river[i - 1][1]) * t, fx:fx / l, fz:fz / l, s };
  };
  // 河離開大湖和流出樓層的里程
  const [u, v, a, b] = lakes[0]; let from = 0, to = 0;
  for (let s = 0; s < mile.at(-1); s += .5) { const p = at(s); if (!from && hypot((p.x - u) / a, (p.z - v) / b) > .93) from = s; if (!to && hypot(p.x, p.z) > 1503) { to = s; break; } }
  // 河面在樓層邊緣前逐級下降
  const fall = (x, z) => { const t = min(1, max(0, (hypot(x, z) - 1445) / 40)); return LEVEL - .5 * t * t * (3 - 2 * t); };
  return { lakes, shore, at, from, to, fall };
}
