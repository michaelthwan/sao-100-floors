// 橢圓草原以外的樹林位置。只有計算，不含模型。座標為世界座標，單位公尺。
// 其他區可用 forestPlan(kit)：trees 為每棵樹 { x, z, y, r（樹幹半徑）, kind }；nearTree(x, z, 半徑) 查附近有沒有樹；trail(x, z) 為到林中小徑的距離。
import { floorBeds } from './forest-floor.js';
import { along } from '../../terrain.js';
import { KEEP as SHORE, TRAILS as SHORE_WAYS } from '../terrain/water-plan.js';
import { KEEP } from '../routes/ruins-plan.js';
import { TOWER_KEEP } from '../routes/towers-plan.js';
const RUINS = KEEP.filter(k => !TOWER_KEEP.includes(k));
import { ROCK_TOP } from './woods-rocks.js';

const { hypot, sin, cos, floor, max, min, abs, PI, atan2 } = Math, TAU = PI * 2;
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { const s = sin(i * 73.3 + j * 191.9) * 31871.317; return s - floor(s); };
export function noise(x, z) {
  const i = floor(x), j = floor(z), a = smooth(0, 1, x - i), b = smooth(0, 1, z - j);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}

// 倒下的巨木：中空的樹身可以穿過。中心、方向（局部 X 軸，等同 rotation.y）、長度
export const GIANT = { x:-600, z:-628, turn:.42, long:34, r:2.75, inner:2.05 };
// 林中小徑：由西路彎角通往巨木，再穿到深處的空地
export const TRAILS = [
  [[-590, -491], [-602, -512], [-598, -536], [-612, -560], [-634, -580], [-638, -602], [-626, -616], [-600, -628], [-574, -640], [-556, -662], [-562, -690], [-588, -712], [-622, -724], [-654, -742], [-690, -760]],
  [[126, -428], [116, -452], [96, -486], [88, -520], [98, -556], [84, -590], [58, -616], [50, -648], [66, -682], [92, -704]],
];
export const trail = (x, z) => { let d = 1e9; for (const t of TRAILS) { const m = t[0][0] < 0 ? x < -480 && x > -780 : x > -40 && x < 220; if (m && z < -400 && z > -850) d = min(d, along(t, x, z)); } return d; };
// 大空地：x, z, 半徑
export const GLADES = [[-600, -628, 27], [-690, -760, 17], [92, -704, 16], [-612, -560, 8], [58, -616, 9], [-765, -651, 24], [-210, -640, 20], [-330, -760, 15], [-120, -760, 17], [240, -760, 15], [-960, -690, 18], [-640, -900, 16], [230, -620, 13], [-420, -690, 12], [-30, -880, 14], [640, -800, 17], [760, -700, 19], [-860, -540, 14], [-1120, -520, 15], [690, -960, 14], [130, -860, 11], [-240, -900, 13]];
const glade = (x, z) => { let d = 1e9; for (const [a, b, r] of GLADES) d = min(d, hypot(x - a, z - b) - r); return d; };

// 南半的樹叢：x, z, 東西半徑, 南北半徑, 種類, 樹距
const GROVES = [
  // 梅達伊四周的雜木林，留出東北面的湖景和北面的遺跡
  [318, 38, 44, 62, 'mixed', 7.5], [352, -92, 60, 34, 'mixed', 7.5], [545, 118, 24, 30, 'birch', 7], [300, 190, 52, 40, 'broad', 8], [212, -110, 38, 50, 'pine', 7],
  [610, -150, 70, 34, 'mixed', 8], [768, -30, 44, 26, 'birch', 7.5], [1090, -120, 90, 44, 'mixed', 8], [1230, -60, 60, 52, 'pine', 7.5], [1360, -90, 60, 70, 'mixed', 8.5],
  // 湖區和東南
  [900, 120, 40, 34, 'birch', 7.5], [905, 330, 44, 60, 'mixed', 8], [1000, 560, 90, 60, 'mixed', 8.5], [700, 420, 46, 52, 'mixed', 8], [620, 520, 34, 60, 'broad', 8], [1240, 560, 80, 90, 'broad', 8.5],
  [840, 740, 50, 66, 'pine', 7.5], [1060, 800, 110, 76, 'mixed', 8.5], [700, 960, 72, 60, 'broad', 8.5], [560, 860, 40, 56, 'birch', 7.5], [780, 1120, 80, 84, 'mixed', 8.5], [500, 1080, 60, 76, 'mixed', 8.5], [1020, 1000, 70, 60, 'broad', 9], [560, 1260, 90, 66, 'pine', 7.5],
  // 鎮南
  [300, 1330, 90, 60, 'mixed', 8.5], [40, 1482, 130, 24, 'mixed', 8.5], [-430, 1370, 100, 60, 'broad', 8.5], [-690, 1250, 80, 84, 'mixed', 8.5], [-260, 1480, 90, 22, 'pine', 7.5],
  // 西面，往雷傑爾漸漸乾燥
  [-1190, 330, 70, 90, 'mixed', 8], [-1290, 90, 80, 110, 'pine', 7.5], [-1350, 420, 60, 80, 'broad', 8.5], [-1230, -120, 90, 50, 'mixed', 8], [-860, 560, 44, 30, 'dry', 11], [-740, 730, 36, 44, 'dry', 11],
];
const DRY = [-980, 800];

let made = null;
export function forestPlan(kit) { return made ??= plan(kit); }

function plan(kit) {
  const T = kit.terrain, { height, TX, TZ, randomizer } = kit, random = randomizer(4099), spread = (a, b) => a + (b - a) * random();
  const P = T.PADS, L = P.labyrinth, items = [], solids = [], CELL = 12, grid = new Map(), key = (i, j) => (i + 512) * 1024 + j + 512;
  const near = (x, z, r, test) => { const n = Math.ceil(r / CELL), i = floor(x / CELL), j = floor(z / CELL); for (let u = i - n; u <= i + n; u++) for (let v = j - n; v <= j + n; v++) { const c = grid.get(key(u, v)); if (c) for (const o of c) if (test(o, hypot(o.x - x, o.z - z))) return true; } return false; };
  // 固定要留空的地方
  const free = (x, z, gap = 9, wet = 5) => {
    const r = hypot(x, z);
    if (r > 1452 || hypot(x - TX, z - TZ) < 566 || abs(z + 300) < 92 || T.wild(x, z)) return false;
    if (hypot(x - L[0], z - L[1]) < 183 || hypot(x - P.ruins[0], z - P.ruins[1]) < 84 || hypot(x - P.medai[0], z - P.medai[1]) < 84 || hypot(x - DRY[0], z - DRY[1]) < 90 || hypot(x - 840, z - 639) < 18 || z < -850 && z > -985 && abs(x - 424) < 50 || hypot(x - 141, z + 407) < 8) return false;
    for (const d of T.DECKS) if (((x - d.x) / (d.a + 27)) ** 2 + ((z - d.z) / (d.b + 27)) ** 2 < 1) return false;
    if (hypot(x - GIANT.x, z - GIANT.z) < 34) { const c = cos(GIANT.turn), s = sin(GIANT.turn), u = (x - GIANT.x) * c - (z - GIANT.z) * s, v = (x - GIANT.x) * s + (z - GIANT.z) * c; if (abs(u) < GIANT.long / 2 + 5 && abs(v) < 5.5) return false; }
    for (const [u, v, r] of SHORE) if (hypot(x - u, z - v) < r) return false;
    for (const [u, v, r] of RUINS) if (hypot(x - u, z - v) < r) return false;
    if (x > 380 && x < 980 && z > 290 && z < 455) for (const w of SHORE_WAYS) if (along(w, x, z) < 4) return false;
    return T.roadAll(x, z) > gap && T.wetland(x, z) > wet;
  };
  const steep = (x, z) => hypot(height(x + 2.5, z) - height(x - 2.5, z), height(x, z + 2.5) - height(x, z - 2.5)) / 5;
  // 北半的林木疏密，0 至 1。東面較開闊，塔前和西面最密
  const dense = (x, z) => {
    if (z > -391) return 0;
    const open = noise(x / 120 + 7.7, z / 120 + 2.1) * .7 + noise(x / 44 + 1.3, z / 44 + 9.2) * .3, east = smooth(560, 1050, x) * .13;
    return smooth(.27 + east, .40 + east, open);
  };
  // 深林：離路遠的北面，針葉為主，樹更高大
  const old = (x, z) => smooth(-520, -760, z + 90 * (noise(x / 150, 4.4) - .5)) * (1 - .6 * smooth(500, 900, x));
  function put(kind, form, x, z, scale, more) {
    const o = { kind, form, x, z, y:height(x, z), scale, turn:random() * TAU, tone:random(), wide:1, tall:.92 + .2 * random(), far:true, ...more }, k = key(floor(x / CELL), floor(z / CELL));
    let c = grid.get(k); if (!c) grid.set(k, c = []);
    c.push(o); items.push(o); return o;
  }
  const FORMS = { broad:3, birch:2, spruce:2, lone:2, willow:2, palm:2, acacia:2 };
  const grow = (kind, x, z, scale, more) => put(kind, floor(random() * FORMS[kind]), x, z, scale, more);

  // ---- 北面大森林：格點加偏移，間距隨疏密改變
  const S = 6.4;
  for (let j = floor(-1452 / S); j * S < -391; j++) for (let i = floor(-1452 / S); i * S < 1452; i++) {
    const x = (i + (j & 1) * .5 + .92 * random()) * S, z = (j + .92 * random()) * S, dice = random();
    let d = dense(x, z);
    if (d <= .02 && dice > .012) continue;
    const m = T.mountain(x, z);
    if (m > 50) continue;
    // 山坡漸疏，只餘針葉
    const slope = smooth(9, 42, m), path = T.roadAll(x, z);
    d *= (1 - .86 * slope) * (.62 + .38 * smooth(11, 30, path));
    if (dice > .05 + .93 * d || !free(x, z, 9.5)) continue;
    const g = glade(x, z); if (g < 0 || trail(x, z) < 3.7 || m > 6 && steep(x, z) > .8) continue;
    const deep = old(x, z), species = noise(x / 66 + 20, z / 66 + 4) + .24 * (random() - .5), kind = m > 16 || species > .62 - .24 * deep ? 'spruce' : species < .27 || (path < 26 || g < 6) && random() < .3 ? 'birch' : 'broad';
    if (kind === 'spruce' && (trail(x, z) < 5.4 || g < 2.5)) continue;
    const size = spread(.8, 1.2) * (random() < .14 ? .6 : 1) * (1 - .3 * slope) * (kind === 'spruce' ? 1 + .42 * deep : 1 + .16 * deep);
    if (near(x, z, 9, (o, q) => q < (kind === 'broad' ? 2.5 : 1.8) * size + (o.kind === 'broad' ? 2.5 : 1.8) * o.scale)) continue;
    grow(kind, x, z, size, { deep });
  }
  // ---- 南面的樹叢。邊緣較疏、較矮
  for (const [cx, cz, a, b, type, gap] of GROVES) {
    for (let k = 0, n = Math.round(PI * a * b / gap / gap * 3); k < n; k++) {
      const t = random() * TAU, q = Math.sqrt(random()), x = cx + a * q * cos(t), z = cz + b * q * sin(t), rim = q + .5 * (noise(x / 24, z / 24) - .5) + .9 * (noise(x / 58 + 9, z / 58) - .5);
      if (rim > .95 || !free(x, z, 9) || T.mountain(x, z) > 40) continue;
      const roll = random(), kind = type === 'dry' ? 'acacia' : type === 'pine' ? roll < .72 ? 'spruce' : 'birch' : type === 'birch' ? roll < .75 ? 'birch' : 'broad' : type === 'broad' ? roll < .85 ? 'broad' : 'birch' : roll < .5 ? 'broad' : roll < .75 ? 'birch' : 'spruce';
      const size = spread(.75, 1.15) * (1.12 - .35 * smooth(.5, .95, rim));
      if (!near(x, z, gap, (o, d) => d < gap * .74)) grow(kind, x, z, size);
    }
  }
  // ---- 水邊的垂柳和白樺，成組而不連成一圈
  for (let i = 0; i < 26000; i++) {
    const x = spread(480, 1440), z = spread(-40, 1300), wet = T.wetland(x, z);
    if (wet < 3.5 || wet > 24 || noise(x / 62 + 5, z / 62 + 1) < .53 || !free(x, z, 9, 3.4)) continue;
    const willow = wet < 11;
    if (near(x, z, 14, (o, d) => d < (willow ? 11 : 6.5))) continue;
    grow(willow ? 'willow' : random() < .8 ? 'birch' : 'broad', x, z, spread(.8, 1.15));
  }
  // ---- 梅達伊的樹籬和白楊。留出入口
  const M = P.medai, hedges = [[[352, 118], [338, 150], [330, 222]], [[352, -28], [330, -44], [268, -48]], [[546, 65], [560, 66], [612, 48]], [[462, 176], [506, 168], [560, 190]], [[384, 118], [350, 112], [258, 128]], [[560, -96], [590, -108], [672, -120]]];
  for (const line of hedges) for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, l = hypot(dx, dz);
    for (let s = 0; s < l; s += 1.7) {
      const x = ax + dx * s / l + spread(-.4, .4), z = az + dz * s / l + spread(-.4, .4);
      if (free(x, z, 7) && random() < .93) put('bush', floor(random() * 2), x, z, spread(.95, 1.4), { far:false });
      if (floor(s / 13) !== floor((s + 1.7) / 13) && free(x, z, 9)) put('birch', floor(random() * 2), x, z, spread(1, 1.2), { wide:.62, tall:1.3 });
    }
  }
  // ---- 雷傑爾：棕櫚、傘形樹、乾灌木
  for (const [x, z, n] of [[-905, 862, 7], [-1058, 742, 6], [-1072, 858, 8], [-968, 910, 5], [-918, 716, 4]]) for (let i = 0; i < n * 5 && n; i++) {
    const a = random() * TAU, q = 13 * Math.sqrt(random()), u = x + q * cos(a), v = z + q * sin(a);
    if (free(u, v, 8) && !near(u, v, 4, (o, d) => d < 3.4)) grow('palm', u, v, spread(.8, 1.2));
  }
  for (let i = 0; i < 5200; i++) {
    const a = random() * TAU, q = 92 + 290 * random(), x = DRY[0] + q * cos(a) * 1.2, z = DRY[1] + q * sin(a), n = noise(x / 58 + 2, z / 58 + 6);
    if (!free(x, z, 8)) continue;
    if (n > .57 && random() < .2 && !near(x, z, 16, (o, d) => d < 15)) grow('acacia', x, z, spread(.75, 1.2));
    else if (noise(x / 21, z / 21 + 8) > .60 && random() < .5 && !near(x, z, 3, (o, d) => d < 2)) put('dry', floor(random() * 2), x, z, spread(.7, 1.5), { far:false });
  }
  // ---- 草地上的大樹，隔得很開，多在路旁
  for (let i = 0; i < 9000; i++) {
    const x = spread(-1440, 1440), z = spread(-205, 1450);
    if (hypot(x - DRY[0], z - DRY[1]) < 380 || noise(x / 170 + 11, z / 170) < .42 || !free(x, z, 11, 9) || T.mountain(x, z) > 20) continue;
    const by = T.roadAll(x, z) < 34;
    if (random() < (by ? .7 : .1) && !near(x, z, 60, (o, d) => d < (o.kind === 'lone' ? by ? 58 : 60 : 17))) grow('lone', x, z, spread(.7, 1.05));
  }
  const trunk = { broad:.42, spruce:.34, birch:.2, lone:.92, willow:.55, palm:.24, acacia:.34 }, trees = items.filter(o => trunk[o.kind]);
  for (const t of trees) { t.r = trunk[t.kind] * t.scale; solids.push({ kind:'drum', x:t.x, z:t.z, r:t.r, y0:t.y - 1, y1:t.y + 7 }); }

  // ---- 石、倒木、樹樁和蘑菇。多在路和小徑旁
  const props = [];
  const lay = (kind, x, z, scale, more) => { const o = { kind, form:floor(random() * (kind === 'rock' ? 3 : 2)), x, z, y:height(x, z), scale, turn:random() * TAU, tone:random(), wide:1, tall:1, far:false, ...more }; props.push(o); return o; };
  const caps = (x, z, q, n) => { for (let k = 0; k < n; k++) { const a = random() * TAU; lay('cap', x + q * cos(a), z + q * sin(a), spread(.9, 1.7)); } };
  let count = 0;
  const spot = (x, z, gap, room) => free(x, z, gap) && hypot(x + 765, z + 651) > 18 && trail(x, z) > room + 1.2 && !near(x, z, 8, (o, d) => d < room + (o.r ?? .5) + .3) && !props.some(o => abs(o.x - x) < 4 && abs(o.z - z) < 4 && o.kind !== 'cap');
  for (let i = 0; i < 60000 && count < 620; i++) {
    let x, z;
    // 一半沿小徑和路，一半在林中
    if (i % 3 === 0) { const t = TRAILS[floor(random() * TRAILS.length)], p = t[floor(random() * t.length)]; x = p[0] + spread(-26, 26); z = p[1] + spread(-26, 26); }
    else { x = spread(-1300, 1300); z = spread(-1300, -392); if (T.roadAll(x, z) > 45 && random() > .25) continue; }
    if (dense(x, z) < .15 || T.mountain(x, z) > 24) continue;
    const roll = random(), s = spread(.8, 1.35);
    if (roll < .3) {
      if (!spot(x, z, 9.5, 3.2 * s)) continue;
      const o = lay('log', x, z, s), dx = cos(o.turn), dz = -sin(o.turn), a = height(x - dx * 2.6 * s, z - dz * 2.6 * s), b = height(x + dx * 2.6 * s, z + dz * 2.6 * s);
      o.tilt = atan2(b - a, 5.2 * s); o.y = (a + b) / 2; solids.push({ kind:'box', x, z, w:6 * s, d:.66 * s, turn:o.turn, y0:o.y - .6, y1:o.y + .62 * s }); caps(x, z, 1.05 * s, 2);
    } else if (roll < .55) { if (!spot(x, z, 8.5, .9)) continue; const o = lay('stump', x, z, s * 1.15); solids.push({ kind:'drum', x, z, r:.5 * s, y0:o.y - 1, y1:o.y + .62 * s }); caps(x, z, 1.0 * s, 2); }
    else { const big = spread(.9, 2.2); if (!spot(x, z, 8, big)) continue; const o = lay('rock', x, z, big, { sink:.24 * big }); solids.push({ kind:'drum', x, z, r:big * .86, y0:o.y - 1, y1:o.y + big * (ROCK_TOP[o.form] - .24) }); }
    count++;
  }
  // ---- 灌木和蕨，按格即時算出，不必預先存放
  const beds = floorBeds(kit, props, GLADES, GIANT, trail, free, near, dense, noise);
  function under(ix, iz, size) {
    const list = [], rnd = randomizer(ix * 7919 + iz * 104729 + 13), x0 = ix * size, z0 = iz * size, wood = !(z0 > -391);
    if (!wood && !near(x0 + size / 2, z0 + size / 2, size, o => o.kind !== 'dry')) return list;
    const n = wood ? 270 : 34;
    for (let k = 0; k < n; k++) {
      const x = x0 + rnd() * size, z = z0 + rnd() * size, roll = rnd(), scale = .75 + .6 * rnd(), turn = rnd() * TAU, tone = rnd(), form = rnd() < .5 ? 0 : 1;
      const d = wood ? dense(x, z) : 0;
      if (wood && d < .05) continue;
      const patch = noise(x / 13, z / 13);
      let kind;
      if (wood) { const edge = 4 * d * (1 - d); if (roll < .06 + .2 * edge) kind = 'bush'; else if (patch > .30 + .2 * roll) kind = 'fern'; else continue; }
      else { if (!near(x, z, 7, (o, q) => q < 6.5 && o.kind !== 'dry' && o.kind !== 'palm' && o.kind !== 'acacia')) continue; kind = roll < .45 ? 'bush' : 'fern'; }
      const m = T.mountain(x, z);
      if (m > 34 || !free(x, z, kind === 'bush' ? 7 : 6, 3) || trail(x, z) < (kind === 'bush' ? 2.4 : 1.5) || glade(x, z) < (kind === 'bush' ? -2 : -5) && roll > .06) continue;
      if (near(x, z, 3, (o, q) => q < (o.r ?? .5) + .35)) continue;
      const deep = wood ? old(x, z) : 0;
      const cool = wood && kind === 'fern' && form === 1 && noise(x / 16, z / 16 + 8) > .43;
      list.push({ kind, form:cool ? 2 : form, x, z, y:height(x, z), scale:kind === 'fern' ? scale * (1.05 + .5 * deep) : scale, turn, tone, wide:1, tall:1, far:false });
    }
    if (wood) beds(ix, iz, size, list);
    return list;
  }
  const nearTree = (x, z, r = 3) => near(x, z, r, (o, d) => d < r);
  // clear the feet of the watchtowers last, so that every other plant keeps its place
  for (const list of [trees, items, props, solids, ...grid.values()]) for (let i = list.length; i--;) if (TOWER_KEEP.some(k => hypot(list[i].x - k[0], list[i].z - k[1]) < k[2])) list.splice(i, 1);
  return { trees, items, props, solids, under, near, nearTree, trail, dense, old, free, glades:GLADES };
}
