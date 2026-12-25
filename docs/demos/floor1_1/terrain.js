// 城外地形。所有模型、碰撞和動物都用同一個 height，座標為世界座標，單位公尺。
// WILD 橢圓是城鎮西北的草原，其餘陸地由 far() 決定。城牆附近和樓層外緣為 0，高度不小於 0。
const { hypot, sqrt, sin, cos, abs, atan2, min, max, floor, PI } = Math;
export const WILD = { x:-380, z:230, a:700, b:420 };
export const VILLAGE = { x:-684, z:112, r:62, y:3.2 };
// 小溪由西面流向池塘。橋在西路上
export const BROOK = [[-905, 372], [-850, 350], [-790, 334], [-726, 322], [-668, 300], [-610, 268], [-552, 246], [-498, 232]];
export const POND = { x:-455, z:222, a:48, b:34 };
export const BRIDGE = { x:-726, z:322, turn:0, length:11, width:6 };

// ---- 整層的地標。平台內地面平坦：[x, z, 半徑, 高度]
export const PADS = { medai:[450, 36, 62, 2.6], raizel:[-980, 800, 78, 2.4], labyrinth:[420, -1130, 186, 3], ruins:[935, -205, 70, 2.8] };
// 托爾巴納：兩座高台，之間是深谷，以吊橋相連。a、b 為東西和南北半徑
export const DECKS = [{ x:467, z:-579, a:58, b:100, y:12 }, { x:579, z:-579, a:34, b:92, y:12 }];
export const FAR_WATER = 1;       // 湖和河的水面高度
export const RIDGE = { z:-300, half:80, cave:[-690, 13], gap:[90, 45], ruins:[930, 60] };   // 地壘只做成模型，地面在它下面仍然平坦

const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const s = sin(i * 127.1 + j * 311.7) * 43758.5453; return s - floor(s); };
function noise(x, z) {
  const i = floor(x), j = floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}
// 點到一組折線的最短距離。每格只記住可能最近的線段，首次用到該格時才計算
function nearest(lines) {
  const seg = [], CELL = 32, SIDE = 100, MID = SIDE / 2, cells = new Array(SIDE * SIDE);
  for (const l of lines) for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], dx = l[i][0] - ax, dz = l[i][1] - az; seg.push([ax, az, dx, dz, dx * dx + dz * dz]); }
  const all = new Float64Array(seg.flat());
  const scan = (d, x, z) => {
    let best = 1e18;
    for (let o = 0; o < d.length; o += 5) {
      const px = x - d[o], pz = z - d[o + 1], dx = d[o + 2], dz = d[o + 3]; let t = (px * dx + pz * dz) / d[o + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const u = px - dx * t, v = pz - dz * t, q = u * u + v * v;
      if (q < best) best = q;
    }
    return sqrt(best);
  };
  if (seg.length < 5) return (x, z) => scan(all, x, z);
  return (x, z) => {
    const i = floor(x / CELL) + MID, j = floor(z / CELL) + MID;
    if (!(i >= 0 && j >= 0 && i < SIDE && j < SIDE)) return scan(all, x, z);
    let c = cells[j * SIDE + i];
    if (!c) {
      const u = (i - MID + .5) * CELL, v = (j - MID + .5) * CELL, reach = scan(all, u, v) + CELL * 1.4143;
      c = cells[j * SIDE + i] = new Float64Array(seg.filter(s => scan(s, u, v) <= reach).flat());
    }
    return scan(c, x, z);
  };
}
// 點到折線的距離。line 的內容不可在使用後改變
const known = new WeakMap();
export function along(line, x, z) {
  let f = known.get(line);
  if (!f) known.set(line, f = nearest([line]));
  return f(x, z);
}

export function createTerrain(plan) {
  const [TX, TZ] = plan.town.at, R = plan.town.radius, roads = [plan.roads.main, plan.roads.west, plan.roads.raizel];
  const inside = (x, z) => 1 - smooth(.74, 1, sqrt(((x - WILD.x) / WILD.a) ** 2 + ((z - WILD.z) / WILD.b) ** 2));
  const outside = (x, z) => smooth(R + 48, R + 150, hypot(x - TX, z - TZ));
  const road = nearest(roads);
  const brook = (x, z) => along(BROOK, x, z);
  const pond = (x, z) => sqrt(((x - POND.x) / POND.a) ** 2 + ((z - POND.z) / POND.b) ** 2);
  const roadAll = nearest(Object.values(plan.roads));
  // 到湖和河岸的大約距離，水中為負
  const wetland = (x, z) => {
    let d = along(plan.river, x, z) - 13;
    for (const [u, v, a, b] of plan.lakes) d = min(d, (sqrt(((x - u) / a) ** 2 + ((z - v) / b) ** 2) - 1) * min(a, b));
    return d;
  };
  // 山：主峰和兩個側峰，有山脊和階崖。最高 92，低於第 2 層
  const peaks = plan.mountains.flatMap(([x, z, a, b], n) => {
    const top = min(88, (a + b) * .27), t = n * 2.4;
    return [[x, z, a, b, top, n], [x + cos(t) * a * .42, z + sin(t) * b * .42, a * .6, b * .6, top * .66, n + .3], [x - cos(t + .7) * a * .45, z - sin(t + .7) * b * .45, a * .55, b * .55, top * .55, n + .6]];
  });
  // 每格 64 公尺，只記住可能到達該格的山峰。大部分地方一座也沒有
  const GRID = 64, WIDE = 64, near = new Array(WIDE * WIDE), every = new Float64Array(peaks.flat());
  function around(x, z) {
    const i = floor(x / GRID) + WIDE / 2, j = floor(z / GRID) + WIDE / 2;
    if (!(i >= 0 && j >= 0 && i < WIDE && j < WIDE)) return every;
    return near[j * WIDE + i] ??= new Float64Array(peaks.filter(([u, v, a, b]) => {
      const cx = (i - WIDE / 2 + .5) * GRID, cz = (j - WIDE / 2 + .5) * GRID, gap = GRID / 2 + .01;
      return hypot(max(0, abs(cx - u) - gap) / a, max(0, abs(cz - v) - gap) / b) <= 1.33;
    }).flat());
  }
  function mountain(x, z) {
    let h = 0;
    const list = around(x, z);
    for (let o = 0; o < list.length; o += 6) {
      const a = list[o + 2], b = list[o + 3], top = list[o + 4], n = list[o + 5], p = (x - list[o]) / a; if (p > 1.35 || p < -1.35) continue;
      const q = (z - list[o + 1]) / b, r = sqrt(p * p + q * q);
      // k 不小於 r / 1.32，用上限先略去不會更高的峰
      if (r > 1.3201 || top * (1 - r / 1.32) < h - 1e-9) continue;
      const on = r > 1e-3, spur = 1 - abs(2 * noise((on ? p / r : 1) * 2.4 + n * 9.1 + 40, (on ? q / r : 0) * 2.4 + 40) - 1), k = r / (1.02 + .3 * spur);
      if (k < 1) h = max(h, top * (1 - k) * (1 - .35 * k * (1 - k) * 4 * (1 - spur)));
    }
    if (h > 5) { const step = 14, s = h / step + noise(x / 90, z / 90), f = s - floor(s), w = smooth(5, 16, h); h += w * ((smooth(.3, .95, f) - f) * step * .5 + 5 * (noise(x / 31, z / 31) - .5)); }
    return h;
  }
  function deck(x, z) {
    let h = 0;
    for (const d of DECKS) { const r = sqrt(((x - d.x) / d.a) ** 2 + ((z - d.z) / d.b) ** 2); h = max(h, d.y * (1 - smooth(1, 1 + 9 / d.a, r))); }
    // 三條路以緩坡上台
    for (const [line, end] of [[plan.roads.main, 1], [plan.roads.last, 0], [plan.roads.east, 1]]) {
      const [u, v] = line[end ? line.length - 1 : 0], far = hypot(x - u, z - v);
      if (far < 115) h = max(h, 12 * (1 - smooth(-6, 108, far)) * (1 - smooth(6, 20, along(line, x, z))));
    }
    return h;
  }
  // 草原橢圓以外的陸地
  function far(x, z) {
    const r = hypot(x, z), k = outside(x, z) * (1 - smooth(plan.radius - 70, plan.radius - 12, r));
    if (k <= 0) return 0;
    const wide = noise(x / 230 + 31.3, z / 230 + 17.7), mid = noise(x / 88 + 3.1, z / 88 + 8.4), fine = noise(x / 27 + 5, z / 27);
    const path = roadAll(x, z), off = smooth(5, 34, path), ridge = 1 - smooth(RIDGE.half + 6, RIDGE.half + 70, abs(z - RIDGE.z));
    let h = 2.2 + (1 - ridge) * (8 * wide * wide * (.4 + .6 * off) + off * (2.8 * mid * mid + .5 * fine));
    for (const [u, v, R0, y] of Object.values(PADS)) h += (y - h) * (1 - smooth(R0, R0 + 60, hypot(x - u, z - v)));
    const wet = wetland(x, z);
    h += (1.9 - h) * (1 - smooth(4, 70, wet));
    h -= 1.9 * (1 - smooth(-9, 3, wet));
    const top = deck(x, z);
    // 道路穿過山腳時保留緩坡
    const clear = smooth(8, 90, path), dry = smooth(-2, 40, wet), away = smooth(190, 260, hypot(x - 420, z + 1130)), m = clear > 0 && dry > 0 && away > 0 ? mountain(x, z) * clear * dry * away : 0;
    return max(max(h, top > 0 ? top + h * (1 - top / 12) : 0) + m, 0) * k;
  }
  // 未挖溪流的地面
  const bank = (x, z) => { const out = 1 - inside(x, z); return meadow(x, z) + (out > 0 ? out * far(x, z) : 0); };
  function meadow(x, z) {
    const m = inside(x, z) * outside(x, z);
    if (m <= 0) return 0;
    const wide = noise(x / 210 + 5.3, z / 210 + 1.7), mid = noise(x / 82 + 9.1, z / 82 + 4.4), fine = noise(x / 27, z / 27);
    const off = smooth(5, 34, road(x, z));
    let h = 1.8 + 7.5 * wide * wide * (.45 + .55 * off) + off * (2.6 * mid * mid + .5 * fine);
    h += (VILLAGE.y - h) * (1 - smooth(VILLAGE.r, VILLAGE.r + 70, hypot(x - VILLAGE.x, z - VILLAGE.z)));
    const low = min(brook(x, z), max(0, pond(x, z) - 1) * 38);
    h += (2.4 - h) * (1 - smooth(8, 70, low));
    return h * m;
  }
  function height(x, z) {
    const h = bank(x, z);
    if (h <= 0) return 0;
    const cut = max(1.25 * (1 - smooth(1.5, 5.2, brook(x, z))), 1.7 * (1 - smooth(.62, 1.04, pond(x, z))));
    return max(0, h - cut);
  }
  return {
    WILD, VILLAGE, BROOK, POND, BRIDGE, PADS, DECKS, RIDGE, FAR_WATER, height, bank, road, brook, pond, inside,
    // 整層適用：所有道路的距離；湖河岸的距離（水中為負）；山的高度；是否為城外陸地
    roadAll, wetland, mountain, land:(x, z) => outside(x, z) > 0 && hypot(x, z) < plan.radius - 12,
    // 水面。只在 brook < 5 或 pond < 1 時有意義
    water:(x, z) => max(0, bank(x, z) - .55),
    // 是否在起伏範圍內
    wild:(x, z) => inside(x, z) * outside(x, z) > 0,
    normal(x, z, into) { const e = .6; return into.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); },
  };
}
