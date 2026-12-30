// 霍倫卡村的配置。座標以村中心 (-684, 112) 為原點，地面為 0。turn 等同 rotation.y，0 時正門向南。
const { sin, cos, abs, hypot, min, max } = Math;
export const CENTRE = [-684, 112], GROUND = 3.2, SPAN = 136;
// 大路中線，與 layout.json 的 west 相同
export const ROAD = [[-3.6, -112], [5, -37.2], [1, -1.2], [-5.2, 32.8], [-13.8, 64.8], [-25, 95]];
export const WELL = [-10.5, -4.5];

// 村屋（可進入）：11 × 8，正門在東面山牆
export const HOME = { x:-32, z:0, w:11, d:8, h:2.85, rise:4.1 };
// roof：thatch 或 tile。openings 為 [位置, 寬, 'door' 或 'win']
export const HOUSES = [
  { id:'headman', x:23, z:0, w:12.4, d:8, turn:-1.571, h:5.3, floors:2, rise:3.9, roof:'tile', tile:'#80503f', wall:'#dcb77f', shutter:'#3f6b5c', chimney:-3.6, porch:true, front:[[-4.4, 1.1], [-2, 1.1], [.4, 1.25, 'door'], [2.7, 1.1], [4.8, 1]], seed:1 },
  { id:'b', x:20, z:-21, w:10, d:7, turn:-1.2, h:2.75, rise:3.9, roof:'thatch', wall:'#d9b98c', shutter:'#8a4632', chimney:3.2, front:[[-3.2, 1.1], [-.6, 1.15, 'door'], [2.4, 1.3]], shed:-1, seed:2 },
  { id:'c', x:-15.5, z:-23, w:10, d:7.4, turn:.62, h:2.95, rise:3.3, roof:'tile', tile:'#7d5a47', wall:'#cfa36c', shutter:'#40627c', chimney:-3, front:[[-3.4, 1], [-1.2, 1], [1.2, 1.2, 'door'], [3.5, 1.1]], seed:3 },
  { id:'d', x:-10, z:-45, w:9, d:6.8, turn:1.45, h:2.6, rise:3.8, roof:'thatch', wall:'#e0c79c', shutter:'#5d7043', chimney:2.6, front:[[-2.7, 1.1], [0, 1.1, 'door'], [2.8, 1.1]], seed:4 },
  { id:'e', x:24, z:-42, w:10, d:7, turn:-1.48, h:2.9, rise:3.2, roof:'tile', tile:'#6f6a66', wall:'#d2ad78', shutter:'#8a4632', chimney:3.1, front:[[-3.4, 1.1], [-.8, 1.1], [1.5, 1.2, 'door'], [3.7, .9]], shed:1, seed:5 },
  { id:'f', x:-22, z:22.5, w:10, d:7, turn:1.86, h:2.7, rise:4, roof:'thatch', wall:'#cf9f6b', shutter:'#3f6b5c', chimney:-3.1, front:[[-3.2, 1.2], [-.2, 1.15, 'door'], [2.8, 1.2]], porch:true, seed:6 },
  { id:'g', x:12, z:30, w:9.2, d:7, turn:-1.36, h:2.7, rise:3.9, roof:'thatch', wall:'#dfc08e', shutter:'#40627c', chimney:2.8, front:[[-3, 1.1], [-.9, 1.1], [1.5, 1.15, 'door']], seed:7 },
  { id:'h', x:-28.5, z:45, w:10, d:7.2, turn:1.32, h:5, floors:2, rise:3.5, roof:'tile', tile:'#86503c', wall:'#e2cca2', shutter:'#6b5a34', chimney:3.1, front:[[-3.6, 1], [-1.4, 1], [.9, 1.2, 'door'], [3.4, 1.1]], shed:-1, seed:8 },
  { id:'i', x:9, z:50, w:9, d:6.6, turn:-1.78, h:2.65, rise:3.7, roof:'thatch', wall:'#d6ae78', shutter:'#8a4632', chimney:-2.7, front:[[-2.8, 1.1], [.1, 1.15, 'door'], [2.9, 1.1]], seed:9 },
  { id:'j', x:-45, z:-25, w:8.2, d:6.4, turn:.95, h:2.55, rise:3.6, roof:'thatch', wall:'#cda878', shutter:'#5d7043', chimney:2.3, front:[[-2.4, 1], [0, 1.1, 'door'], [2.5, 1]], seed:10 },
];
export const BARN = { id:'barn', x:49, z:2.5, w:11, d:8, turn:-1.571, h:3.5, rise:4.4, seed:11 };
export const SHED = { x:-41, z:22, w:3.6, d:2.8, turn:2.3 };
export const MILL = { x:42, z:-22, r:3.1, h:8.6, turn:-2.35 };
// 菜田：中心、寬、深
export const FIELDS = [{ x:45, z:29.5, w:16, d:16 }, { x:-51, z:6.5, w:13, d:18 }, { x:-22, z:-44, w:7, d:9 }];
// 泥路：半寬、折線
export const PATHS = [
  [1.5, [[-22, 0], [-26, 0]]], [1.6, [[3, 0], [18.4, 0]]], [1.1, [[-20, -8], [-34, -10], [-48, -15.5], [-66, -16]]],
  [1.1, [[4, -9], [16, -11], [30, -11], [36, -5], [40, 2.5], [45, 2.5]]], [1, [[31, -11], [38, -18]]], [1, [[39, 3], [35.5, 14], [34, 27]]], [.9, [[4, -23], [15.5, -22.5]]],
  [.9, [[-9, -12], [-12.5, -18.5]]], [.9, [[3, -45], [-5.5, -45.3]]], [.9, [[5.5, -41], [19.5, -41.5]]], [1, [[-4, 25], [-17.5, 21.5]]], [.9, [[-5, 31], [7.5, 31]]], [1, [[-11, 48], [-24, 45.5]]], [.9, [[-10, 50], [4.8, 49]]],
  [.8, [[-41.5, -21.5], [-40, -13]]], [.8, [[-27, 30], [-36, 21]]],
];
export const TREES = [[-15.5, 8, 1.75], [32, -34, 1], [35.5, -39.5, .9], [-31, -39, 1.05], [-35, -46, .95], [-40, 34, 1.1], [-46, 27, .9], [24, 43, 1], [29, 38, .85], [-34, 12.5, .8], [37, 13, .8], [-54, -20, 1]];

export function toLine(line, x, z) {
  let best = 1e9, near = 1e18;
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1], q = line[i], ax = p[0], az = p[1], dx = q[0] - ax, dz = q[1] - az, t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), u = x - ax - dx * t, v = z - az - dz * t, far = u * u + v * v;
    // hypot 較慢，平方值明顯較遠時不必計算
    if (far > near) continue;
    best = min(best, hypot(u, v)); near = best * best * (1 + 1e-9);
  }
  return best;
}
// 點到有轉向的長方形的距離，內部為負
const turns = new Map();
export function toRect(r, x, z) {
  const turn = r.turn ?? 0; let way = turns.get(turn); if (!way) turns.set(turn, way = [cos(turn), sin(turn)]);
  const c = way[0], s = way[1], dx = x - r.x, dz = z - r.z, u = abs(dx * c - dz * s) - r.w / 2, v = abs(dx * s + dz * c) - r.d / 2;
  return max(u, v) > 0 ? hypot(max(u, 0), max(v, 0)) : max(u, v);
}
export const plaza = (x, z) => hypot((x + 10) / 15.5, (z + 3) / 12.5);
// 地面遮罩，SPAN 公尺見方
export function paintGround(size) {
  const data = new Uint8Array(size * size * 4), step = SPAN / size, solid = [...HOUSES, HOME, BARN, SHED], fade = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // 先用外框略去碰不到的小路、房屋和樹，結果不變
  const boxed = (list, points, reach) => list.map(o => { const q = points(o), r = reach(o); return { o, a:min(...q.map(p => p[0])) - r, b:max(...q.map(p => p[0])) + r, c:min(...q.map(p => p[1])) - r, d:max(...q.map(p => p[1])) + r }; });
  const ways = boxed(PATHS, p => p[1], p => p[0] * 1.5 + .01), homes = boxed(solid, h => [[h.x, h.z]], h => hypot(h.w, h.d) / 2 + 2.41), plots = boxed(FIELDS, f => [[f.x, f.z]], f => hypot(f.w, f.d) / 2 + .31), shade = boxed(TREES, t => [t], t => 1.9 * t[2] + .01);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i + .5) * step - SPAN / 2, z = (j + .5) * step - SPAN / 2, far = hypot(x, z), edge = 1 - fade(60, 66, far);
    if (far > 67) continue;
    const place = plaza(x, z), road = toLine(ROAD, x, z);
    let earth = max(1 - fade(.88, 1.2, place), (1 - fade(2.6, 4.6, road)) * (1 - fade(50, 60, far))), stone = 1 - fade(.43, 1.11, place), soil = 0, dark = 0;
    for (const q of ways) if (x > q.a && x < q.b && z > q.c && z < q.d) { const [w, line] = q.o; earth = max(earth, 1 - fade(w * .55, w * 1.5, toLine(line, x, z))); }
    for (const q of homes) if (x > q.a && x < q.b && z > q.c && z < q.d) { const d = toRect(q.o, x, z); if (d < 2.4) { earth = max(earth, .62 * (1 - fade(.4, 2.2, d))); dark = max(dark, 1 - fade(-.2, 1.5, d)); } }
    // 井邊的石鋪向村屋與村長家延伸，主路留下兩道斷續的鋪石。
    const lane = 1 - fade(.35, 2.3, abs(z + .38 * sin(x * .8)));
    const track = 1 - fade(.16, 1.16, abs(road - 1.05));
    stone = max(stone, .78 * lane * (1 - fade(13, 23, abs(x + 4))), .67 * track * (1 - fade(12, 52, abs(z))));
    const m = hypot(x - MILL.x, z - MILL.z) - MILL.r; earth = max(earth, .7 * (1 - fade(.4, 2, m))); dark = max(dark, 1 - fade(0, 1.4, m));
    for (const q of shade) if (x > q.a && x < q.b && z > q.c && z < q.d) { const t = q.o; dark = max(dark, .55 * (1 - fade(.2, 1.9 * t[2], hypot(x - t[0], z - t[1])))); }
    const w = hypot(x - WELL[0], z - WELL[1]); dark = max(dark, 1 - fade(1, 2, w));
    for (const q of plots) if (x > q.a && x < q.b && z > q.c && z < q.d) { const d = toRect(q.o, x, z); soil = max(soil, 1 - fade(-.5, .3, d)); }
    data.set([earth * edge * 255, stone * 255, soil * edge * 255, dark * edge * 255], (j * size + i) * 4);
  }
  return data;
}
