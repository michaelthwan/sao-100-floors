// 樹林的位置。只有計算，不含模型。其他區可引用 trail(x, z) 避開林中小徑。座標為世界座標。
import { NEPENTS, HERBS, CAST, STANDS } from '../play/cast.js?v=4';
import { woodsFloor } from './woods-floor.js?v=1';
import { along } from '../terrain.js?v=5';
import { ROCK_TOP } from './woods-rocks.js?v=2';

const { hypot, sin, cos, floor, max, min, PI } = Math;
// 林中小徑：由霍倫卡西面入林，繞過每個採集點，最深處是老樹
export const TRAILS = [
  [[-738, 112], [-755, 104], [-774, 98], [-792, 106], [-808, 110], [-823, 114], [-838, 110], [-850, 97], [-864, 91], [-884, 82], [-902, 62]],
  [[-774, 98], [-784, 88], [-799, 85], [-811, 94], [-819, 104], [-823, 114]],
  [[-808, 110], [-799, 123], [-804, 140], [-815, 149], [-829, 157], [-844, 158], [-858, 151], [-865, 136], [-854, 122], [-838, 110]],
  [[-804, 140], [-802, 154], [-807, 166]],
];
export const trail = (x, z) => min(...TRAILS.map(t => along(t, x, z)));
export const ELDER = { x:-920, z:46 };
// 空地：中心和半徑（量到樹幹）
export const GLADES = [...NEPENTS.map(n => [...n.at, n.bloom ? 11.5 : 8]), ...HERBS.map(h => [...h, 5.5]), [ELDER.x, ELDER.z, 21], [-790, 108, 7]];
export const glade = (x, z) => { let d = 1e9; for (const [a, b, r] of GLADES) d = min(d, hypot(x - a, z - b) - r); return d; };

// 沿路的大樹，供玩家遠遠認路
const LONE = [[-535, 474], [-655, 482], [-634, 408], [-752, 392], [-690, 278], [-762, 256], [-664, 218], [-752, 186], [-528, 292], [-392, 256], [-430, 160], [-610, 206],
  [-626, 158], [-624, 60], [-560, 92], [-640, -30], [-722, -34], [-170, 330], [-34, 262], [-112, 160], [14, 172], [-262, 214], [-300, 90], [-150, 40], [-20, 0], [-330, 372], [-480, 400], [90, 232], [-880, 300], [-860, 420]];

const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const s = sin(i * 91.7 + j * 263.3) * 24634.6345; return s - floor(s); };
function noise(x, z) {
  const i = floor(x), j = floor(z), a = smooth(0, 1, x - i), b = smooth(0, 1, z - j);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}

// keep：其他區要留空的圓 [x, z, 半徑]
export function planWoods(kit, keep = []) {
  const { height, terrain, TX, TZ, randomizer } = kit, random = randomizer(1187), spread = (a, b) => a + (b - a) * random();
  const V = terrain.VILLAGE, P = terrain.POND, spots = [...Object.values(CAST).filter(c => c.at).map(c => c.at), ...Object.values(STANDS).map(s => s.at)];
  // 已放的物件，用格網找鄰近
  const CELL = 12, grid = new Map(), key = (i, j) => i * 4096 + j;
  const crowded = (x, z, r) => {
    const i = floor(x / CELL), j = floor(z / CELL), n = Math.ceil((r + 9) / CELL);
    for (let u = i - n; u <= i + n; u++) for (let v = j - n; v <= j + n; v++) for (const o of grid.get(key(u, v)) ?? []) if (hypot(o.x - x, o.z - z) < r + o.room) return true;
    return false;
  };
  const items = [], solids = [];
  function put(kind, form, x, z, scale, room, more = {}) {
    const o = { kind, form, x, z, y:height(x, z), scale, room, turn:random() * PI * 2, tone:random(), ...more };
    const k = key(floor(x / CELL), floor(z / CELL));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(o); items.push(o);
    return o;
  }
  // 可以放東西的地方。gap 為離路中心的距離
  const free = (x, z, gap, wet = 6.5) => terrain.wild(x, z) && hypot(x - TX, z - TZ) > 566 && hypot(x - V.x, z - V.z) > V.r + 6
    && terrain.road(x, z) > gap && terrain.brook(x, z) > wet && ((x - P.x) / (P.a + wet)) ** 2 + ((z - P.z) / (P.b + wet)) ** 2 > 1
    && !keep.some(k => hypot(x - k[0], z - k[1]) < k[2] + 2.2) && !spots.some(s => hypot(x - s[0], z - s[1]) < 4);
  // 樹林的深淺，1 為林中，0 為草原
  const deep = (x, z) => {
    const wob = 26 * (noise(x / 46, z / 46) - .5) + 12 * (noise(x / 17 + 7, z / 17) - .5), a = (x + 893) / 134, b = (z - 92) / 142;
    return smooth(1.09, .86, hypot(a, b) + wob / 135);
  };

  // ---- 大樹
  put('elder', 0, ELDER.x, ELDER.z, 1.25, 12);
  LONE.forEach(([x, z], i) => { if (free(x, z, 9) && deep(x, z) < .3) put('lone', i % 2, x, z, spread(.82, 1.12), 11); });
  for (let i = 0; i < 90000; i++) {
    const x = spread(-1080, 318), z = spread(-188, 648), d = deep(x, z);
    if (d < .02 && random() > .16) continue;
    if (!free(x, z, 10)) continue;
    const grove = noise(x / 74 + 3.1, z / 74 + 8.8), west = smooth(-520, -900, x), species = noise(x / 52 + 20, z / 52 + 4) + .22 * (random() - .5);
    let gap;
    if (d > .02) gap = 2.7 + 5 * (1 - d) + 1.5 * noise(x / 21, z / 21 + 5);
    else { if (grove < .70 - .30 * west) continue; gap = 7.5 + 13 * (1 - smooth(.5, .85, grove)) - 1.5 * west; }
    if (glade(x, z) < 0 || trail(x, z) < 2.3) continue;
    const wet = terrain.brook(x, z) < 26, pine = species > .60 && d > .2 || species > .76, birch = !pine && (wet || species < .30 || d > .02 && d < .5 && random() < .4);
    const kind = pine ? 'spruce' : birch ? 'birch' : 'broad';
    const size = (d > .5 ? spread(.82, 1.22) : spread(.62, 1)) * (random() < .16 ? .62 : 1), room = (kind === 'broad' ? 1.5 : .4) * size;
    if (crowded(x, z, gap * .5 + room * .6)) continue;
    put(kind, floor(random() * (kind === 'broad' ? 3 : 2)), x, z, size, room + gap * .45);
  }
  for (const t of items) {
    const r = { broad:.42, spruce:.34, birch:.2, lone:.92, elder:1.55 }[t.kind] * t.scale;
    solids.push({ kind:'drum', x:t.x, z:t.z, r, y0:t.y - 1, y1:t.y + 7 });
  }
  const trees = items.length;

  // ---- 石
  const near = [];
  function boulder(x, z, scale, form = floor(random() * 3)) {
    const o = put('rock', form, x, z, scale, scale * .9, { sink:.24 * scale });
    if (scale > .42) solids.push({ kind:'drum', x, z, r:scale * .86, y0:o.y - 1, y1:o.y + scale * ROCK_TOP[form] - o.sink });
    if (scale > 1) near.push(o);
  }
  for (let i = 0; i < 9000 && near.length < 74; i++) {
    const x = spread(-1050, 280), z = spread(-170, 620), d = deep(x, z);
    if (random() > .10 + d + (terrain.brook(x, z) < 18 ? .5 : 0) || !free(x, z, 7, 4.5)) continue;
    const big = spread(1.02, d > .5 ? 2.1 : 1.7);
    if (glade(x, z) < big - 3 || trail(x, z) < big + 1.3 || crowded(x, z, big)) continue;
    boulder(x, z, big);
    // 大石旁邊總有幾塊小石
    for (let k = 0, n = 2 + floor(random() * 3); k < n; k++) { const a = random() * 6.3, s = spread(.25, .8), q = big + s * spread(.8, 1.5), u = x + q * cos(a), v = z + q * sin(a); if (free(u, v, 5, 4) && trail(u, v) > s + 1) boulder(u, v, s); }
  }
  // ---- 倒木和樹樁
  let logs = 0, stumps = 0;
  for (let i = 0; i < 9000 && (logs < 34 || stumps < 40); i++) {
    const x = spread(-1010, -740), z = spread(-50, 235), kind = random() < .5 ? 'log' : 'stump';
    if (deep(x, z) < .12 || kind === 'log' && logs > 33 || kind === 'stump' && stumps > 39 || !free(x, z, 9)) continue;
    const s = spread(.8, 1.2), half = kind === 'log' ? 3.3 * s : .6;
    if (crowded(x, z, half * .8) || trail(x, z) < half + 1.1 || glade(x, z) < half - 4) continue;
    const o = put(kind, floor(random() * 2), x, z, s, half * .7);
    if (kind === 'log') {
      logs++;
      // 依兩端的地面高度傾斜。模型沿局部 X 軸
      const dx = cos(o.turn), dz = -sin(o.turn), a = height(x - dx * 2.6 * s, z - dz * 2.6 * s), b = height(x + dx * 2.6 * s, z + dz * 2.6 * s);
      o.tilt = Math.atan2(b - a, 5.2 * s); o.y = (a + b) / 2;
      solids.push({ kind:'box', x, z, w:6 * s, d:.66 * s, turn:o.turn, y0:o.y - .6, y1:o.y + .62 * s });
    } else { stumps++; solids.push({ kind:'drum', x, z, r:.44 * s, y0:o.y - 1, y1:o.y + .55 * s }); }
    for (let k = 0; k < 2; k++) { const a = random() * 6.3, q = kind === 'log' ? 1.1 : .95; if (trail(x + q * cos(a), z + q * sin(a)) > .9) put('cap', floor(random() * 2), x + q * cos(a), z + q * sin(a), spread(.8, 1.3), 0); }
  }
  // ---- 灌木和蕨
  for (let i = 0, n = 0; i < 24000 && n < 520; i++) {
    const x = spread(-1060, 300), z = spread(-180, 640), d = deep(x, z);
    if (!free(x, z, 6.5, 4.2) || trail(x, z) < 1.9 || glade(x, z) < -1.5) continue;
    // 林邊最多，草原只在樹叢旁
    const edge = d * (1 - d) * 4, patch = noise(x / 30, z / 30 + 40);
    if (random() > (d > .02 ? .16 + .8 * edge : patch > .66 ? .22 : .02) || crowded(x, z, .5)) continue;
    put('bush', floor(random() * 2), x, z, spread(.7, 1.35), .5); n++;
  }
  for (let i = 0, n = 0; i < 60000 && n < 3000; i++) {
    const x = spread(-1030, -740), z = spread(-60, 240), d = deep(x, z);
    if (d < .25 || !free(x, z, 9) || trail(x, z) < 1.25 || noise(x / 13, z / 13) < .38 + .25 * random()) continue;
    if (HERBS.some(h => hypot(x - h[0], z - h[1]) < 1.8) || NEPENTS.some(h => hypot(x - h.at[0], z - h.at[1]) < 3) || crowded(x, z, -.25)) continue;
    put('fern', floor(random() * 2), x, z, spread(.7, 1.3), .25); n++;
  }
  // 動物只取碰撞資料。第一次取繪製清單時才補上地被，避免啟動時重算。
  let planted = false;
  return { solids, trees, deep, get items() {
    if (!planted) { woodsFloor(kit, items, deep, free, trail, glade, noise, ELDER); planted = true; }
    return items;
  } };
}
