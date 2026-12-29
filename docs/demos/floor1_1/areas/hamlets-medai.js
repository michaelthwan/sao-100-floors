// 梅達伊：湖畔平原的牧村。圓形石屋、層疊的茅草尖頂、紅色大穀倉和掛着大牛鈴的鐘塔。
// 座標以村中心 (450, 36) 為原點，地面為 0。turn 為 0 時正門向南。
import * as THREE from 'three';
import { PLASTER, STONE, TILE, THATCH, WOOD, METAL, GLAZE, CLOTH, LEAF, SOIL } from './horunka-tools.js?v=2';
import { DARK, IRON, OAK, PALE, ROCK, circle, fade, flowers, lantern, leaf, ring, yardKit } from './hamlets-parts.js?v=10';
import { toLine, toRect } from './horunka-plan.js?v=3';
import { woodpile } from './horunka-house.js?v=2';

const { sin, cos, PI, hypot, max, min, abs, asin } = Math;
export const AT = [450, 36, 2.6], SPAN = 168;
const ROAD = [[-25, 117], [-13, 79.8], [3, 45.6], [23, 14.6], [47, -13.2], [75, -38], [106, -60]];
const PLAZA = [-13, 5], WELL = [-19, 8], TOWER = { x:3, z:-9, r:2.7 }, BARN = { x:-18, z:-31, w:23, d:11.5, turn:.06, h:4 }, SHED = { x:27, z:-55, w:14, d:5.5, turn:.12 };
const WHITE = '#efe5cd', CREAM = '#e6d2a6', BLUE = '#3d6d8c', GREEN = '#4d7a48', RED = '#a5432e', GOLD = '#c18d2f', STRAW = '#c8a45e';
// r 為半徑，side 為相連小圓屋的方向
export const HOUSES = [
  { x:18, z:-9, r:4, turn:.9, wall:WHITE, trim:BLUE, seed:1 }, { x:31.5, z:-15, r:3.7, turn:.75, trim:RED, seed:2, side:2.4 }, { x:4, z:22, r:3.9, turn:.95, wall:CREAM, trim:GREEN, seed:3 },
  { x:-15, z:25, r:5, turn:PI, wall:WHITE, trim:BLUE, seed:4, home:true, h:2.75 }, { x:-13, z:46.5, r:3.8, turn:1.1, trim:GOLD, seed:5 }, { x:-33, z:13, r:4.2, turn:1.75, wall:WHITE, trim:RED, seed:6, side:2.9 },
  { x:-34, z:-6, r:3.8, turn:1.35, trim:GREEN, seed:7 }, { x:-31, z:33, r:4, turn:2.2, wall:CREAM, trim:BLUE, seed:8, side:-2.2 }, { x:-47, z:20, r:3.6, turn:1.5, wall:WHITE, trim:GOLD, seed:9 },
  { x:22, z:38, r:4, turn:-2.1, wall:WHITE, trim:GREEN, seed:10, side:2.5 }, { x:39.5, z:15, r:3.9, turn:-2.2, trim:BLUE, seed:11 }, { x:50, z:3, r:3.5, turn:-2.2, wall:CREAM, trim:RED, seed:12 },
];
const STORES = [[-39, -19, 1.9], [-42.5, -15.5, 1.7]];
const FIELDS = [{ x:-52, z:2, w:12, d:17 }, { x:-27.5, z:50, w:17, d:10 }, { x:38, z:32, w:12, d:10 }], WHEAT = { x:-47, z:-39, w:19, d:15 };
export const PASTURE = [[9, -27], [36, -24], [50, -36], [47, -58], [12, -62], [5, -45]], FOLD = [[57, 14], [73, 6], [84, 24], [70, 42], [51, 35]];
const ORCHARD = [[-45, 36, .95], [-51, 42, .9], [-42, 44, 1], [-56, 34, .85], [-49, 51, .95], [-58, 48, .9], [-40, 54, .9], [-51, 59, .85]];
const TREES = [[-24, -10, 1.25, null], [3.5, 32, .95, '#d8923a'], [27, -30, 1.3, null], [-36, 24, .9, null], [33, 47, 1, null], [46, 24, .9, null], [-6, -44, 1.1, null], [58, -8, 1.05, null], ...ORCHARD.map(t => [...t, '#cf3f2c'])];
const LANES = [[1.7, [[14, 29], [7, 14], [-4, 8]]], [1.7, [[34, 2], [24, -3], [10, -3], [-4, 2]]], [1.3, [[-14, -4], [-16, -24]]], [1.2, [[-22, 2], [-29, -3]]], [1.2, [[-22, 9], [-28, 12]]], [1.1, [[-20, 13], [-23, 26], [-28, 31]]], [1, [[-28, 12], [-36, 18], [-43, 20]]], [1.2, [[0, 47], [-10, 46.5]]], [1, [[-8, 45], [-20, 41], [-28, 36]]], [1, [[17, 24], [20, 35]]], [1, [[30, 6.5], [37, 13]]], [1, [[41, -6], [47.5, 1]]], [1.3, [[-14, -24], [2, -23], [9, -29]]], [1, [[30, 6], [33, -11]]], [1, [[-30, -8], [-39, -17]]], [1, [[41, 17], [53, 20], [59, 22]]], [1, [[-30, 36], [-44, 40]]], [1, [[-15, 12], [-15, 20]]]];

export function paint(x, z) {
  const far = hypot(x, z); if (far > 82) return null;
  const n = .5 + .5 * sin(x * .31 + 2 * sin(z * .17)) * cos(z * .27), place = hypot((x - PLAZA[0]) / 13, (z - PLAZA[1]) / 10.5), road = toLine(ROAD, x, z), rim = 1 - fade(70, 81, far);
  let earth = max(1 - fade(.9, 1.2, place), (1 - fade(2.4, 4.4, road)) * rim), stone = 1 - fade(.66, .9, place), soil = 0, dark = 0;
  for (const [w, line] of LANES) earth = max(earth, 1 - fade(w * .55, w * 1.5, toLine(line, x, z)));
  for (const h of HOUSES) { const d = hypot(x - h.x, z - h.z) - h.r; earth = max(earth, .66 * (1 - fade(.4, 2.1, d))); dark = max(dark, 1 - fade(-.1, 1.4, d)); }
  for (const [r, k] of [[BARN, 3], [SHED, 2.6]]) { const d = toRect(r, x, z); earth = max(earth, .8 * (1 - fade(.4, k, d))); dark = max(dark, 1 - fade(-.2, 1.5, d)); }
  const t = hypot(x - TOWER.x, z - TOWER.z) - TOWER.r; earth = max(earth, .7 * (1 - fade(.4, 2.2, t))); stone = max(stone, 1 - fade(1, 2, t)); dark = max(dark, 1 - fade(0, 1.5, t));
  dark = max(dark, 1 - fade(1, 2, hypot(x - WELL[0], z - WELL[1])));
  for (const q of TREES) dark = max(dark, .5 * (1 - fade(.2, 1.9 * q[2], hypot(x - q[0], z - q[1]))));
  for (const f of FIELDS) soil = max(soil, 1 - fade(-.5, .3, toRect(f, x, z)));
  // 牧場入口和水槽旁被踩爛的泥地
  earth = max(earth, .75 * (1 - fade(2, 7, hypot(x - 12, z + 33))), .7 * (1 - fade(2, 5, hypot(x - 30, z + 48))), .6 * (1 - fade(1.5, 4, hypot(x - 62, z - 25))));
  return [earth * (.86 + .2 * n), stone, soil, dark * .9];
}

// 層疊的茅草尖頂。bump 為門上隆起的簷
function cone(m, r, y, rise, seed, { hex = STRAW, bump = .55, over = .85, knob = true, cap = GOLD } = {}) {
  const R = r + over, tiers = 3, low = y - .28;
  const at = (u, v) => { const a = u * PI * 2, k = v * tiers, i = min(tiers - 1, Math.floor(k + 1e-6)), t = k - i, lift = i * .10, rr = R * (1 - (i + t) / tiers) + (1 - t) * (i ? .22 : 0), w = 1 + .02 * sin(a * 5 + seed) + .012 * sin(a * 11 + seed * 2), eave = max(0, 1 - v * 3.2), door = Math.exp(-(((a + PI) % (PI * 2) - PI) ** 2) / .13);
    return [sin(a) * rr * w, low + .34 + rise * ((i + t) / tiers) ** .92 + lift - (1 - t) * (i ? .02 : 0) + bump * door * eave + .05 * sin(a * 3 + seed) * eave, cos(a) * rr * w, a * R * .8, v * hypot(R, rise)]; };
  for (let i = 0; i < tiers; i++) {
    m.sheet(28, 4, (u, v) => at(u, (i + min(.998, v)) / tiers), hex, { surf:THATCH });
    // 每層的厚邊
    m.sheet(28, 1, (u, v) => { const p = at(u, i / tiers + .0001), k = i ? .16 : .34; return [p[0] * (1 - (1 - v) * .03), p[1] - (1 - v) * k, p[2] * (1 - (1 - v) * .03), p[3], v * .3]; }, '#97773f', { surf:THATCH });
  }
  m.sheet(28, 1, (u, v) => { const p = at(u, .0001), k = 1 - v * (over - .05) / R; return [p[0] * k, p[1] - .34 + v * .5 * (over / R) * rise / 1.6 * (1 - .5 * v), p[2] * k, p[3], v]; }, '#6f5836', { surf:THATCH, flip:true });
  const top = low + .34 + rise + .2;
  if (knob) { m.lathe(0, top - .28, 0, [[.42, 0], [.3, .2], [.34, .34], [.15, .5], [.2, .62], [.03, .95]], '#a88544', 10, { surf:THATCH }); m.add(new THREE.CylinderGeometry(.35, .37, .09, 10), cap, { surf:CLOTH, y:top - .04 }); }
  return top;
}
function pane(m, z, y, w, h, trim, random, box = true) {
  m.add(new THREE.PlaneGeometry(w, h), '#1c2a30', { surf:GLAZE, glow:random() < .8 ? -.8 - random() * .5 : -.05, y, z:z + .05 });
  for (const s of [1, -1]) m.beam(s * (w / 2 + .06), y, z + .02, .14, h + .12, .24, DARK); m.beam(0, y + h / 2 + .09, z + .05, w + .42, .18, .3, DARK); m.box(0, y - h / 2 - .07, z + .06, w + .4, .12, .36, ROCK, { surf:STONE });
  m.box(0, y, z + .07, .05, h, .05, PALE); m.box(0, y + .06, z + .07, w, .045, .05, PALE);
  for (const s of [1, -1]) m.group(s * (w / 2 + .13), y, z + .1, s * (.22 + random() * .2), () => { m.box(s * w * .24, 0, 0, w * .48, h + .04, .045, trim, { along:1 }); m.fine(() => { for (const k of [-.32, .32]) m.box(s * w * .24, h * k, .035, w * .44, .09, .03, trim, { tone:.3 }); }); });
  if (box) { m.box(0, y - h / 2 - .22, z + .3, w + .1, .2, .28, PALE); m.fine(() => flowers(m, random, w, t => [(t - .5) * w, y - h / 2 - .1, z + .32], 11)); }
}
// 石砌門框和門。open 時不裝門板
function porch(m, z, trim, open, random) {
  const w = 1.25, H = 2.1; if (!open) { m.box(0, H / 2, z + .02, w, H, .1, trim, { along:1 }); m.fine(() => { for (let i = 1; i < 6; i++) m.box(-w / 2 + i * w / 6, H / 2, z + .075, .02, H, .012, '#2c1d13'); for (const y of [.45, 1.65]) m.box(-.05, y, z + .085, w * .84, .07, .025, IRON, { surf:METAL }); m.add(new THREE.TorusGeometry(.055, .013, 5, 10), IRON, { surf:METAL, x:w * .34, y:1.05, z:z + .1 }); }); }
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) m.box(s * (w / 2 + .15 + (i % 2) * .05), .21 + i * .42, z + .02, .32 + (i % 2) * .1, .41, .5, ['#b8ab93', '#a39782', '#c2b69f'][(i + (s > 0)) % 3], { surf:STONE });
  for (let i = 0; i < 7; i++) { const a = (i - 3) / 3 * 1.18; m.box(sin(a) * .98, 1.76 + cos(a) * .62, z + .03, .36, .34, .52, ['#b8ab93', '#a39782', '#c2b69f'][i % 3], { surf:STONE, rz:-a * .8 }); }
  m.box(0, .05, z + .5, 1.9, .16, .9, '#b3a78f', { surf:STONE }); m.rod([w / 2 + .5, 2.02, z], [w / 2 + .5, 2.02, z + .5], .05, .05, IRON, { surf:METAL }); lantern(m, w / 2 + .5, 1.78, z + .46);
}
function cottage(m, h, random) {
  const { r, wall, trim, seed, home } = h, H = h.h ?? 2.45, hole = home ? 1.25 : 0, rise = r * 1.12 + .5, base = [[-.35, .16], [.12, .13], [.55, .08]], up = [[.55, .03], [1.1, 0], [1.7, -.01], [H + .1, -.02]], path = circle(r, 28, hole), more = { surf:STONE, extra:-1, seed, wob:.035 };
  ring(m, path, base, ROCK, more);
  const face = wall ? { surf:PLASTER, extra:H + .1, seed, wob:.035 } : more, hue = wall ?? '#bcae94';
  if (hole) { ring(m, path, [[.55, .03], [1.1, 0], [2.14, -.01]], hue, face); ring(m, circle(r, 28), [[2.14, -.01], [H + .1, -.02]], hue, face); } else ring(m, path, up, hue, face);
  // 灰泥屋露出的石塊
  if (wall) m.fine(() => { for (let i = 0; i < 16; i++) { const a = random() * 6.3, y = .7 + random() ** 2 * 1.3; if (abs(sin(a / 2)) < .35) continue; m.box(sin(a) * r, y, cos(a) * r, .26 + random() * .25, .17 + random() * .1, .09, ROCK, { surf:STONE, ry:a, tone:.3 }); } });
  const top = cone(m, r, H, rise, seed, { cap:trim, hex:['#c8a45e', '#bd9a58', '#d0ad68'][seed % 3] }), smoke = [];
  porch(m, r, trim, home, random);
  const wins = home ? [.95, -.95, 2.1, -2.1] : [1.05 + random() * .2, -1.05 - random() * .2, 2.7]; for (const a of wins) if (!(h.side && abs(a - h.side) < .75)) m.group(0, 0, 0, a, () => pane(m, r, 1.42, .86, .9, trim, random, abs(a) < 1.4));
  // 毛石煙囪貼着外牆
  if (!h.side || seed % 2) { const a = PI + (home ? 0 : .5), x = sin(a) * (r + .1), z = cos(a) * (r + .1), hi = H + rise * .62; m.group(x, 0, z, a, () => { m.box(0, 1.1, 0, 1.5, 2.6, .9, ROCK, { surf:STONE }); m.box(0, 2.7, -.05, 1.1, .8, .8, ROCK, { surf:STONE }); m.box(0, (hi + 2.8) / 2, -.08, .74, hi - 2.8, .7, ROCK, { surf:STONE }); m.box(0, hi + .05, -.08, .96, .16, .92, '#b3a78f', { surf:STONE }); m.drum(0, hi + .1, -.08, .2, .34, '#9a5a3c', 9, .17); }); smoke.push([x, hi + .5, z]); }
  // 相連的小圓屋
  if (h.side) { const R = r * .62, d = r + R * .72; m.group(sin(h.side) * d, 0, cos(h.side) * d, h.side, () => { ring(m, circle(R, 18), base, ROCK, more); ring(m, circle(R, 18), [[.55, .03], [1.2, 0], [2, 0]], hue, { ...face, ...(wall ? { extra:2 } : {}) }); cone(m, R, 1.95, R * 1.15 + .3, seed + 5, { bump:.1, over:.6, cap:trim }); m.group(0, 0, 0, .3, () => pane(m, R, 1.3, .6, .6, trim, random, false)); }); }
  return { smoke, top, rise, H };
}

export function build(m, g, random) {
  const y = yardKit(m, g, random), { solids, lamps, box, drum, pick, spot } = y, tops = [];
  for (const h of HOUSES) {
    let made; m.group(h.x, 0, h.z, h.turn, () => { made = cottage(m, h, random); });
    for (const p of made.smoke) { const [x, z] = spot(h, p[0], p[2]); tops.push([x, p[1], z]); }
    const [lx, lz] = spot(h, 1.12, h.r + .5); lamps.push([lx, 1.8, lz, 5]);
    if (h.home) { // 圓牆分段，門洞留空
      for (let i = 0; i < 20; i++) { const a = (i + .5) / 20 * PI * 2, near = min(a, PI * 2 - a); if (near < .2) continue; const [x, z] = spot(h, sin(a) * (h.r - .12), cos(a) * (h.r - .12)); solids.push({ kind:'box', x, z, w:near < .5 ? 1.25 : 1.6, d:.36, turn:h.turn + a, y0:-.5, y1:made.H }); }
      solids.push({ kind:'drum', x:h.x, z:h.z, r:h.r, y0:made.H, y1:made.H + made.rise * .25 });
    } else drum(h.x, h.z, h.r + .08, made.H + made.rise * .2);
    drum(h.x, h.z, h.r * .72, made.H + made.rise * .5, made.H); drum(h.x, h.z, h.r * .36, made.H + made.rise * .82, made.H);
    if (h.side) { const R = h.r * .62, d = h.r + R * .72, [x, z] = spot(h, sin(h.side) * d, cos(h.side) * d); drum(x, z, R + .1, 3); }
    if (made.smoke.length) { const [x, z] = spot(h, made.smoke[0][0], made.smoke[0][2]); box(x, z, 1.5, 1, 3, h.turn + (h.home ? PI : PI + .5)); }
    for (const s of [1, -1]) { const [x, z] = spot(h, s * 1.9, h.r - .1); y.bed(x, z, h.turn + s * .45, 1.3, 16); }
    if (h.seed % 3 === 0) { const [x, z] = spot(h, 2.7, h.r - .1); y.barrel(x, z, .3, true); } if (h.seed % 3 === 1 && !h.home) { const [x, z] = spot(h, -2.5, h.r - .2); y.bench(x, z, h.turn - .6); }
  }
  // ---- 鐘塔：圓石塔、木鐘樓、大牛鈴
  m.group(TOWER.x, 0, TOWER.z, -.5, () => {
    const r = TOWER.r, H = 14.4, stone = { surf:STONE, extra:-1, wob:.04, seed:3 };
    ring(m, circle(r, 24), [[-.4, .5], [.5, .42], [.55, .22], [3.4, .12]], ROCK, stone); ring(m, circle(r, 24), [[3.4, .12], [3.4, .02], [7, -.12], [10.7, -.2], [H, -.3]], '#bfb198', stone);
    for (const [yy, o] of [[3.45, .2], [7, .02], [10.7, -.06], [H, -.1]]) m.add(new THREE.CylinderGeometry(r + o, r + o - .06, .26, 24), '#cabda4', { surf:STONE, y:yy });
    porch(m, r + .25, RED, false, random);
    for (const [a, yy] of [[0, 5.1], [2.1, 4.6], [-2.1, 4.6], [3.14, 9], [0, 9], [1.5, 7.6], [.7, 12.2], [-1.6, 12.2]]) m.group(0, 0, 0, a, () => pane(m, r + .02 - (yy - 3.4) * .03, yy, .6, .95, BLUE, random, false));
    m.add(new THREE.CylinderGeometry(3.05, 3.05, .16, 8), PALE, { surf:WOOD, y:H + .16 });
    for (let i = 0; i < 8; i++) { const a = i * PI / 4, b = a + PI / 4, R = 2.75, p = [sin(a) * R, 0, cos(a) * R], q = [sin(b) * R, 0, cos(b) * R], up = (v, h) => [v[0], H + h, v[2]]; m.rod(up(p, .1), up(p, 3.9), .24, .24, OAK); m.rod(up(p, 1.15), up(q, 1.15), .1, .14, OAK); m.rod(up(p, 3.75), up(q, 3.75), .22, .26, OAK); m.rod([sin(a) * 3, H + .1, cos(a) * 3], [sin(a) * 2.45, H - 1.1, cos(a) * 2.45], .16, .16, DARK);
      m.fine(() => { for (let k = 1; k < 5; k++) { const t = k / 5, x = p[0] + (q[0] - p[0]) * t, z = p[2] + (q[2] - p[2]) * t; m.box(x, H + .68, z, .06, .9, .06, PALE); } }); m.rod(up(p, 3), [p[0] + (q[0] - p[0]) * .26, H + 3.65, p[2] + (q[2] - p[2]) * .26], .12, .12, OAK); m.rod(up(q, 3), [q[0] + (p[0] - q[0]) * .26, H + 3.65, q[2] + (p[2] - q[2]) * .26], .12, .12, OAK); }
    m.beam(0, H + 3.62, 0, 5.3, .3, .34, DARK);
    // 牛鈴：扁而寬，肩方，下口外張
    m.sheet(24, 9, (u, v) => { const a = u * PI * 2, k = 1.12 - .42 * v ** 1.6 - (v > .9 ? (v - .9) * 5 : 0), c = cos(a), s = sin(a); return [Math.sign(s) * abs(s) ** .75 * k * 1.05, H + 1.1 + v * 2, Math.sign(c) * abs(c) ** .75 * k * .72, u * 6, v * 2]; }, '#d39a3e', { surf:METAL });
    m.add(new THREE.TorusGeometry(1.1, .07, 6, 24).rotateX(PI / 2).scale(1.05, 1, .72), '#e0ac4c', { surf:METAL, y:H + 1.12, smooth:true }); m.add(new THREE.TorusGeometry(.26, .06, 6, 14), IRON, { surf:METAL, y:H + 3.2 }); m.rod([0, H + 2, 0], [.1, H + .85, 0], .09, .09, IRON, { surf:METAL }); m.add(new THREE.SphereGeometry(.19, 8, 6), IRON, { surf:METAL, x:.1, y:H + .85 });
    m.box(0, H + 1.9, .74, .9, .16, .03, '#8a5a22', { surf:METAL });
    m.group(0, H + 3.95, 0, 0, () => cone(m, 2.75, 0, 4.2, 9, { bump:0, over:.75, cap:RED }));
    // 牛形風標
    const top = H + 8.75; m.rod([0, top - .6, 0], [0, top + .9, 0], .06, .06, IRON, { surf:METAL }); const s = new THREE.Shape([[-.75, .1], [-.7, .55], [.35, .6], [.5, .82], [.62, .72], [.95, .55], [.9, .4], [.6, .36], [.5, .1], [.48, -.35], [.34, -.35], [.32, .05], [-.42, .05], [-.46, -.35], [-.6, -.35], [-.62, .1]].map(p => new THREE.Vector2(...p))); m.add(new THREE.ExtrudeGeometry(s, { depth:.05, bevelEnabled:false }), '#2f3438', { surf:METAL, y:top + 1.1, z:-.025 });
  });
  drum(TOWER.x, TOWER.z, TOWER.r + .35, 14.6); drum(TOWER.x, TOWER.z, 2.6, 21, 18.2); { const a = -.5; lamps.push([TOWER.x + 1.1 * cos(a) + 3.4 * sin(a), 1.8, TOWER.z - 1.1 * sin(a) + 3.4 * cos(a), 6]); }

  // ---- 紅色大穀倉，折線屋頂
  m.group(BARN.x, 0, BARN.z, BARN.turn, () => {
    const { w, d, h } = BARN, X = w / 2, Z = d / 2, half = [[Z + .55, h - .45], [Z * .62, h + 3.1], [0, h + 4.9]], RD = '#9c3d2a', TRIM = '#eadfc6', SLATE = '#6d7480', slope = [0, hypot(half[0][0] - half[1][0], half[0][1] - half[1][1])]; slope.push(slope[1] + hypot(half[1][0], half[2][1] - half[1][1]));
    ring(m, [[X, Z], [X, -Z], [-X, -Z], [-X, Z], [X, Z]].map(([a, b], i) => [a, b, [0, d, d + w, d * 2 + w, 2 * (d + w)][i]]), [[-.4, .1], [.9, .06]], ROCK, { surf:STONE, extra:-1, wob:0 });
    m.box(0, (h + .9) / 2, 0, w, h - .9 + .1, d, RD, { along:1, tone:0 });
    const shape = new THREE.Shape([[-Z, 0], [Z, 0], [Z * .62, 3.05], [0, 4.8], [-Z * .62, 3.05]].map(p => new THREE.Vector2(...p)));
    for (const e of [1, -1]) m.add(new THREE.ExtrudeGeometry(shape, { depth:.2, bevelEnabled:false }).rotateY(PI / 2), RD, { surf:WOOD, along:1, x:e > 0 ? X - .2 : -X, y:h - .02 });
    for (const s of [1, -1]) for (let i = 0; i < 2; i++) { const a = half[i], b = half[i + 1]; for (const [dy, flip, hex] of [[.2, s < 0, SLATE], [0, s > 0, PALE]]) m.sheet(14, 3, (u, v) => { const x = (u * 2 - 1) * (X + .6), t = a[0] + (b[0] - a[0]) * v; return [x, a[1] + (b[1] - a[1]) * v + dy - .10 * (1 - (x / X) ** 2) * (i + v) / 2 + (i ? 0 : .0), s * t, x, slope[i] + (slope[i + 1] - slope[i]) * v]; }, hex, { surf:dy ? TILE : WOOD, flip });
      for (const e of [1, -1]) m.rod([e * (X + .6), a[1] + .1, s * a[0]], [e * (X + .6), b[1] + .1, s * b[0]], .08, .3, TRIM, { surf:PLASTER, extra:99 }); if (!i) m.box(0, a[1] + .1, s * a[0], w + 1.2, .22, .07, TRIM); }
    m.rod([-X - .6, h + 5.12, 0], [X + .6, h + 5.12, 0], .3, .16, '#565d68');
    // 板縫、白色邊條
    m.fine(() => { for (const s of [1, -1]) for (let i = 1; i < 48; i++) m.box(-X + i * w / 48, (h + .9) / 2, s * (Z + .008), .03, h - 1, .02, '#5d2419'); for (const e of [1, -1]) for (let i = 1; i < 26; i++) { const z = -Z + i * d / 26, hi = min(h + 4.6, h + (abs(z) > Z * .62 ? (Z - abs(z)) / (Z * .38) * 3 : 3 + (1 - abs(z) / (Z * .62)) * 1.7)); m.box(e * (X + .008), (hi + .9) / 2, z, .02, hi - 1, .03, '#5d2419'); } });
    for (const s of [1, -1]) for (const e of [1, -1]) m.beam(e * (X + .02), (h + .9) / 2, s * (Z + .02), .26, h - .9, .26, TRIM); for (const e of [1, -1]) m.beam(e * (X + .04), h, 0, .12, .24, d + .1, TRIM);
    const door = (z, ry, off, W, H, y0 = 0) => m.group(0, 0, 0, ry, () => { m.box(off, y0 + H / 2, z + .06, W, H, .1, '#873322', { along:1 }); for (const s of [1, -1]) { const c = off + s * W / 4; for (const q of [.07, H - .1]) m.box(c, y0 + q + .06, z + .13, W / 2 - .04, .2, .06, TRIM); for (const e of [1, -1]) m.box(c + e * (W / 4 - .1), y0 + H / 2, z + .13, .18, H, .06, TRIM); m.rod([c - W / 4 + .1, y0 + .2, z + .13], [c + W / 4 - .1, y0 + H - .2, z + .13], .16, .05, TRIM); } });
    door(Z, 0, 3.5, 4.4, 3.4); door(X, PI / 2, 0, 3.6, 3.3); door(X, PI / 2, 0, 1.7, 1.7, h + 1.1);
    m.rod([X, h + 4.1, 0], [X + 1.7, h + 4.1, 0], .2, .24, OAK); m.rod([X + 1.5, h + 4, 0], [X + 1.5, h + 2.1, 0], .035, .035, '#cdb68a'); m.add(new THREE.TorusGeometry(.14, .03, 5, 10), IRON, { surf:METAL, x:X + 1.5, y:h + 2 });
    for (const x of [-9, -5.6, -2.2, 9]) m.group(x, 0, 0, 0, () => pane(m, Z, 2.35, .95, .9, '#e0d3b5', random, false)); for (const x of [-8, -3, 3, 8]) m.group(x, 0, 0, PI, () => pane(m, Z, 2.35, .95, .9, '#e0d3b5', random, false));
    // 屋脊的通風小樓
    for (const x of [-6.5, 6.5]) { m.box(x, h + 5.55, 0, 1.3, 1.2, 1.3, TRIM); m.add(new THREE.ConeGeometry(1.25, 1, 4).rotateY(PI / 4), SLATE, { surf:0, x, y:h + 6.6 }); m.fine(() => { for (let i = 0; i < 4; i++) for (const s of [1, -1]) m.box(x, h + 5.2 + i * .24, s * .67, .95, .07, .04, '#6b4a2e'); }); }
    lantern(m, .7, 2.9, Z + .3); m.box(3.5, .05, Z + 1.4, 5, .14, 2.6, '#a3977f', { surf:STONE });
  });
  box(BARN.x, BARN.z, BARN.w + .1, BARN.d + .1, BARN.h, BARN.turn); box(BARN.x, BARN.z, BARN.w, BARN.d * .62, BARN.h + 3, BARN.turn, BARN.h); box(BARN.x, BARN.z, BARN.w, 2, BARN.h + 5, BARN.turn, BARN.h); { const [x, z] = spot(BARN, .7, BARN.d / 2 + .3); lamps.push([x, 2.9, z, 7]); }

  // ---- 牛舍：正面敞開
  m.group(SHED.x, g(SHED.x, SHED.z), SHED.z, SHED.turn, () => {
    const { w, d } = SHED, X = w / 2, Z = d / 2; m.box(0, .5, -Z, w, 1.6, .35, ROCK, { surf:STONE }); m.box(0, 1.9, -Z, w, 1.4, .1, '#83654a', { along:1 }); for (const s of [1, -1]) { m.box(s * X, .5, 0, .35, 1.6, d, ROCK, { surf:STONE }); m.box(s * X, 1.8, -.4, .1, 1.4, d - .9, '#83654a', { along:1 }); }
    for (let i = 0; i < 5; i++) { const x = -X + i * w / 4; m.beam(x, 1.3, Z, .2, 2.9, .2, OAK); if (i % 4) m.box(x, .7, -.8, .08, 1.1, 3.4, PALE); m.rod([x, 2.1, Z], [x + (i < 4 ? .6 : -.6), 2.72, Z], .12, .12, OAK); } m.beam(0, 2.75, Z, w + .3, .2, .2, OAK);
    for (const [dy, flip, hex] of [[.34, false, STRAW], [0, true, '#6f5836']]) m.sheet(14, 4, (u, v) => { const x = (u - .5) * (w + 1.2); return [x, 2.62 + v * 1.35 + dy + .05 * sin(x * 1.1), Z + .75 - v * (d + 1.4), x, v * 6]; }, hex, { surf:THATCH, flip }); m.sheet(14, 1, (u, v) => { const x = (u - .5) * (w + 1.2); return [x, 2.62 + v * .34 + .05 * sin(x * 1.1), Z + .76, x, v * .3]; }, '#97773f', { surf:THATCH }); for (const s of [1, -1]) m.sheet(1, 1, (u, v) => [s * (w / 2 + .6), 2.62 + u * 1.35 + v * .34, Z + .75 - u * (d + 1.4), u * 6, v * .3], '#97773f', { surf:THATCH });
    m.box(0, .45, -Z + .75, w - .5, .5, .6, PALE); for (let i = 0; i < 26; i++) leaf(m, (random() - .5) * (w - 1), .68, -Z + .75 + (random() - .5) * .4, .5, .06, random() * 6.3, .5, '#d9b566', { extra:0 });
  }); { for (const [x, z, w, d] of [[0, -SHED.d / 2, SHED.w, .4], [SHED.w / 2, 0, .4, SHED.d], [-SHED.w / 2, 0, .4, SHED.d]]) { const p = spot(SHED, x, z); box(...p, w, d, 2.7, SHED.turn); } const p = spot(SHED, 0, 0); box(...p, SHED.w, SHED.d, 3.7, SHED.turn, 2.6); }

  // ---- 架高的糧倉，石菇腳防鼠
  for (const [x, z, r] of STORES) { m.group(x, 0, z, 1.2, () => { for (let i = 0; i < 5; i++) { const a = i * PI * .4, p = [sin(a) * r * .75, cos(a) * r * .75]; m.lathe(p[0], -.1, p[1], [[.2, 0], [.14, .62], [.38, .66], [.3, .84], [.001, .88]], '#b0a48c', 9, { surf:STONE }); } m.drum(0, .75, 0, r + .1, .16, OAK, 16, r + .1, { surf:WOOD }); ring(m, circle(r, 16), [[.9, 0], [2, .08], [3, .02]], '#d8b87a', { surf:THATCH }); for (const yy of [1.4, 2.4]) m.add(new THREE.CylinderGeometry(r + .1, r + .1, .08, 16, 1, true), OAK, { y:yy, surf:WOOD }); m.box(0, 1.6, r + .06, .75, 1.2, .1, '#6a4329', { along:1 }); for (const s of [1, -1]) m.rod([s * .28, 0, r + 1], [s * .28, 1, r + .12], .07, .07, PALE); for (const t of [.25, .5, .75]) m.rod([-.3, t, r + 1 - t * .88], [.3, t, r + 1 - t * .88], .05, .05, PALE); cone(m, r, 3, r * 1.3, x, { bump:0, over:.55, cap:GOLD }); }); drum(x, z, r + .1, 4); }

  // ---- 井：石圈和長桿吊桶
  { const [x, z] = WELL; m.group(x, 0, z, .4, () => { ring(m, circle(1.15, 16), [[-.2, .06], [.8, 0]], ROCK, { surf:STONE, extra:-1, wob:.02 }); m.add(new THREE.CylinderGeometry(.82, .82, .8, 16, 1, true), '#5c564c', { surf:STONE, y:.45 }); m.add(new THREE.CircleGeometry(.82, 16).rotateX(-PI / 2), '#20404a', { surf:GLAZE, y:.35 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; m.box(sin(a) * .99, .87, cos(a) * .99, .5, .17, .38, pick(['#b9ac94', '#a89b84', '#c6baa2']), { surf:STONE, ry:a }); } m.add(new THREE.CylinderGeometry(2, 2.1, .1, 16), '#ab9f88', { surf:STONE, y:.03 });
    m.rod([-3, 0, 0], [-3, 3.1, 0], .26, .2, OAK, { round:7 }); for (const s of [1, -1]) m.rod([-3, 2.9, 0], [-3, 3.7, s * .3], .12, .12, OAK); m.rod([-5.6, 2.1, 0], [.1, 4.4, 0], .16, .14, PALE, { round:6 }); m.box(-5.4, 2, 0, .7, .6, .5, ROCK, { surf:STONE }); m.rod([0, 4.35, 0], [0, 1.5, 0], .035, .035, '#cdb68a'); m.lathe(0, 1.1, 0, [[.001, .01], [.17, .01], [.22, .38], [.2, .38], [.16, .06]], PALE, 9, { surf:WOOD }); });
    drum(x, z, 1.25, .95); drum(x - 3 * cos(.4), z + 3 * sin(.4), .16, 3.2); y.trough(x + 3.2, z + 1.4, .9, 2.8); }

  // ---- 市集車、乳酪架、牛奶罐
  const churn = (x, z) => { m.lathe(x, g(x, z), z, [[.001, 0], [.2, .01], [.22, .1], [.21, .5], [.12, .62], [.12, .7], [.17, .74], [.001, .78]], '#b9c0c2', 10, { surf:METAL }); drum(x, z, .22, .75); };
  for (const [x, z] of [[-9.2, -24.6], [-8.6, -24.4], [-8.9, -23.9], [-8, 17.6], [35, -51]]) churn(x, z);
  m.group(-5, 0, -2.2, .5, () => { for (const s of [1, -1]) for (const e of [1, -1]) m.beam(s * 1.5, 1.2, e * .7, .12, 2.4, .12, OAK); m.box(0, .85, 0, 3.2, .08, 1.5, PALE); m.box(0, .35, 0, 3, .06, 1.3, PALE); for (let i = 0; i < 6; i++) m.sheet(1, 5, (u, v) => { const x = -1.8 + (i + u) * .6; return [x, 2.35 + .55 * sin(v * PI) - .06 * (v === 0 || v === 1), 1.1 - v * 2.2, u, v * 2]; }, i % 2 ? '#efe4cc' : '#b8452f', { surf:CLOTH, extra:.004 }); for (let i = 0; i < 9; i++) m.add(new THREE.CylinderGeometry(.2, .2, .15, 12), pick(['#e3b448', '#d99a35', '#eccd74']), { surf:0, x:-1.2 + i % 5 * .55, y:.97 + Math.floor(i / 5) * .0, z:-.35 + Math.floor(i / 5) * .6 }); for (let i = 0; i < 4; i++) m.add(new THREE.CylinderGeometry(.26, .26, .2, 12), '#d8a03c', { surf:0, x:-1 + i * .65, y:.49 }); }); box(-5, -2.2, 3.3, 1.6, 1, .5);
  m.group(-8.4, 0, -17.6, 1.9, () => { m.box(0, .9, 0, 3, .1, 1.5, PALE); for (const s of [1, -1]) { m.box(0, 1.15, s * .74, 3, .4, .06, OAK); m.rod([1.4, .85, s * .4], [3, .3, s * .35], .1, .1, OAK); for (const x of [-.8]) { m.add(new THREE.TorusGeometry(.62, .06, 5, 18), DARK, { surf:WOOD, x, y:.66, z:s * .92 }); for (let i = 0; i < 4; i++) m.rod([x + cos(i * PI / 4) * .6, .66 + sin(i * PI / 4) * .6, s * .92], [x - cos(i * PI / 4) * .6, .66 - sin(i * PI / 4) * .6, s * .92], .05, .05, OAK); } } m.sheet(10, 6, (u, v) => { const x = (u - .5) * 2.9, z = (v - .5) * -1.5; return [x, 1.05 + .95 * (1 - abs(u * 2 - 1) ** 3) * (1 - abs(v * 2 - 1) ** 3) + .05 * sin(x * 7 + z * 5), z, x, z]; }, '#d6b264', { surf:THATCH }); }); box(-8.4, -17.6, 3.1, 1.9, 1.7, 1.9);
  for (const [x, z, ry, f] of [[-7.4, -3.6, .5, 0], [-6.6, -4.2, .8, 1], [-11.4, 18.6, .2, 0], [-2.4, .8, .4, 1], [41, 9.8, .6, 0]]) y.crate(x, z, ry, f ? ['#c9743a', '#b98f5e'] : ['#c23b2c', '#d8923a', '#a9b84a']);
  for (const [x, z] of [[-8.2, 16.8], [-24.5, -23.2], [-25.2, -23.8], [8.4, 18.2], [34.8, -10.4]]) y.barrel(x, z, .32, random() < .4);
  y.pail(-17, 9.8); y.pail(-20.6, 6); y.pail(31, -50.5);
  for (const [x, z, a] of [[-6.5, 12.6, -1], [-23.5, -1.6, 1.2], [9.4, 7.2, 2], [15.6, 18.4, .9], [-1.6, 40.2, .9], [38.5, -9.6, 2.2], [-9.6, 86, -1.4], [-22, 19.6, 1], [-3, -20.6, -2.2]]) y.post(x, z, a);
  y.bench(-9.2, -5.6, .1); y.bench(-3.4, 11.6, -1.2);

  // ---- 牧場、羊欄、菜田圍欄
  const gate = (list, i, a, b) => { const [p, q] = [list[i], list[(i + 1) % list.length]], at = t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; y.fence([at(b), ...list.slice(i + 1), ...list.slice(0, i + 1), at(a)], 1.2); };
  gate(PASTURE, 5, .3, .52); gate(FOLD, 4, .45, .62); y.trough(30, -46, .2, 3.4); y.trough(63, 26, .5, 2.6);
  for (const f of FIELDS) { const a = f.x - f.w / 2 - .6, b = f.x + f.w / 2 + .6, c = f.z - f.d / 2 - .6, d = f.z + f.d / 2 + .6; if (f.x < -40) y.fence([[b, f.z - 1], [b, c], [a, c], [a, d], [b, d], [b, f.z + 1]], .85); else if (f.x < 0) y.fence([[f.x + 1, c], [b, c], [b, d], [a, d], [a, c], [f.x - 1, c]], .85); else y.fence([[a, f.z - 1], [a, c], [b, c], [b, d], [a, d], [a, f.z + 1]], .85); }
  y.rows(FIELDS[0], 1.25, (x, z, i) => i % 3 === 0 ? y.pumpkin(x, z) : y.cabbage(x, z, i % 3 === 1 ? '#6c9c4b' : '#7d4f72'));
  y.rows(FIELDS[1], 1.2, (x, z, i) => i % 4 < 2 ? y.cabbage(x, z, '#7fae5a') : (y.tuft(x, z, i % 4 === 2 ? '#5f9a37' : '#8bb250', .42, 6, .1), .5)); y.rows(FIELDS[2], 1.2, (x, z, i) => i % 2 ? y.cabbage(x, z, '#5d8f56') : (y.tuft(x, z, '#72a83f', .4, 6, .1), .5));
  // 麥田
  { const { x:X, z:Z, w, d } = WHEAT; m.sheet(8, 6, (u, v) => { const x = X + (u - .5) * w, z = Z - (v - .5) * d; return [x, g(x, z) + .05, z, x, z]; }, '#a5813f', { surf:SOIL });
    // 密生的麥穗面，近看再加穗
    for (let i = 0; i < 24; i++) m.sheet(12, 1, (u, v) => { const x = X + (u - .5) * w, z = Z - d / 2 + (i + .5) * d / 24 + .12 * sin(x * 2 + i) + (v - .5) * -.25; return [x, g(x, z) + v * (.72 + .14 * sin(x * .9 + z * .5) + .08 * sin(x * 5 + i * 2)), z, x * 3, v]; }, pick(['#c39c40', '#b8933a', '#cda84a']), { surf:THATCH });
    for (let i = 0; i < 1700; i++) { const x = X + (random() - .5) * w, z = Z + (random() - .5) * d, a = random() * 6.3; leaf(m, x, g(x, z) + .5, z, .5, .06, a, 1.2, pick(['#e2bd62', '#d8b356', '#c9a240']), { extra:.06 }); } }
  for (const [x, z, s] of [[-33.5, -33, 1.1], [-34.5, -26.8, .9], [-33, -44, 1.15], [-29.5, -40.8, .85], [41, -50, 1], [64, 33, .8]]) y.haystack(x, z, s);
  for (const [x, z, s, fruit] of TREES) y.tree(x, z, s, fruit);
  // 蜂箱：草編圓頂
  for (const [x, z, a] of [[-37, 47.5, 1.9], [-45.5, 56, 2.6]]) { m.group(x, g(x, z), z, a, () => { m.beam(0, .5, 0, 3.4, .08, .6, PALE); for (const s of [1, -1]) m.beam(s * 1.4, .24, 0, .1, .48, .5, OAK); for (const q of [-1.2, -.4, .4, 1.2]) { m.lathe(q, .54, 0, [[.3, 0], [.32, .12], [.3, .26], [.22, .42], [.1, .52], [.001, .55]], '#d9b062', 12, { surf:THATCH }); m.box(q, .6, .31, .14, .07, .03, '#2a1c12'); } }); box(x, z, 3.4, .7, 1.1, a); }
  y.washing([-38, 6.5], [-42, 12], ['#efe9dc', '#c9d8dd', '#d9a08a', '#e9d39a']); y.washing([27, 28.5], [31, 23.5], ['#efe9dc', '#8fa9b8', '#b9626a']); y.washing([12, -17], [20, -18.5], ['#efe9dc', '#e9d39a', '#7fa37c']);
  m.group(-8.6, 0, 27, -1.2, () => { m.box(0, .4, 0, 2.2, .78, .4, '#5d4229'); m.fine(() => woodpile(m, random, 0, 0, 0, 2.3, 5)); }); box(-8.6, 27, 2.3, .6, .9, -1.2);
  // 路口木牌：牛頭
  m.group(-19.5, g(-19.5, 74), 74, .5, () => { for (const s of [1, -1]) m.beam(s * 1.2, 1.4, 0, .22, 3, .22, OAK); m.beam(0, 2.45, 0, 3.2, .2, .24, OAK); m.beam(0, 1.7, 0, 2, .95, .1, PALE); m.add(new THREE.SphereGeometry(.26, 10, 8).scale(.8, 1.15, .4), '#6b3d24', { y:1.66, z:.08 }); for (const s of [1, -1]) { m.rod([s * .16, 1.86, .1], [s * .46, 1.96, .1], .09, .07, '#efe2c0', { end:.7, round:6 }); m.rod([s * .46, 1.96, .1], [s * .52, 2.18, .1], .07, .05, '#efe2c0', { end:.3, round:6 }); } m.add(new THREE.SphereGeometry(.15, 8, 6).scale(1, .7, .5), '#d8a58c', { y:1.45, z:.14 }); }); box(-19.5, 74, 2.8, .3, 2.6, .5);
  y.bed(-19.5, 74.4, .5, 2.4); y.bed(TOWER.x - 3.2, TOWER.z + 1.2, 1.2, 2); y.bed(TOWER.x + 3, TOWER.z + 1.8, -1, 2); y.bed(-17, -4.8, .1, 2);
  // 野花散在屋後和草地
  for (let i = 0; i < 260; i++) { const a = random() * 6.3, r = 24 + random() * 44, x = sin(a) * r, z = cos(a) * r, k = paint(x, z); if (k && (k[0] > .25 || k[2] > .1 || k[3] > .4) || toRect(WHEAT, x, z) < .5) continue; y.tuft(x, z, pick(['#6ea23f', '#7fb04a', '#5a8f36']), .34, 5, .07); if (i % 3 === 0) flowers(m, random, 1, t => [x + (t - .5) * .9, g(x, z) + .12, z + (random() - .5) * .7], 4); }
  // 牛舍通往石塔的小道旁，擱著待運的奶罐。
  const rack = { x:10, z:-7, turn:-.26 };
  m.group(rack.x, g(rack.x, rack.z), rack.z, rack.turn, () => {
    for (const s of [-1, 1]) {
      m.beam(s * 1.05, .2, 0, .16, .58, .7, OAK);
      m.beam(0, .5, s * .2, 2.7, .09, .38, PALE);
      m.beam(0, .32, s * .27, 2.34, .15, .08, DARK);
    }
    for (const [x, h] of [[-.83, .7], [-.21, .83], [.48, .78]]) {
      m.lathe(x, .545, 0, [[.2, 0], [.24, .05], [.24, h - .19], [.15, h - .1], [.15, h], [.19, h], [.19, h + .04], [.001, h + .05]], '#a8b5b5', 12, { surf:METAL });
      m.beam(x, .62 + h, 0, .16, .07, .06, DARK);
      for (const s of [-1, 1]) m.add(new THREE.TorusGeometry(.07, .016, 4, 10), IRON, { x:x + s * .22, y:.37 + h, z:0, surf:METAL });
    }
  });
  box(rack.x, rack.z, 2.7, .8, 1.45, rack.turn);
  y.bed(10, -7.65, rack.turn, 2.8);
  return { ...y, tops };
}

// ---- 可進入的圓屋。座標以屋中心為準，門在 +Z
export const HOME = HOUSES.find(h => h.home), ROOM = { r:HOME.r - .32, h:2.7, lights:[[0, .7, -3.6, '#ff8a3c', 15, 9], [-.6, 2, .1, '#ffb060', 7, 8]] };
// 牲口：[x, z, 朝向, 大小]
export const COWS = [[18, -36, .8], [25, -33, 2.4, 1.05], [34, -34, -1.2, .95], [40, -44, .3], [20, -44, -2.2], [31, -42, 1.9, .62], [22, -53.6, 0, .98], [30.5, -54.4, .1]];
export const SHEEP = [[60, 18, .6], [63, 15, 2.2, 1.05], [69, 13, -1], [74, 20, 1.4, .95], [71, 27, -2.4], [66, 34, .4, .7], [60, 31, 2.9], [76, 14, 3, .9], [57, 26, -.6, 1.02], [68, 21, .1, .66]];
export function inside(m, random, fire) {
  const r = ROOM.r, H = ROOM.h, solids = [], block = (x, z, w, d, h, turn = 0) => solids.push({ x, z, w, d, turn, y1:h });
  m.add(new THREE.CircleGeometry(r + .3, 32).rotateX(-PI / 2), '#a89a80', { surf:STONE, y:.045 }); 
  ring(m, circle(r, 32, 1.25), [[0, 0], [1.1, 0], [2.12, 0]], '#eadcb9', { surf:PLASTER, wob:.02, flip:true }); ring(m, circle(r, 32), [[2.12, 0], [H + .3, 0]], '#eadcb9', { surf:PLASTER, wob:.02, flip:true });
  // 傘狀的椽和茅草底
  m.sheet(24, 3, (u, v) => { const a = u * PI * 2, k = r * (1 - v) + .02; return [sin(a) * k, H + .1 + v * 3.4, cos(a) * k, a * 4, v * 5]; }, '#a5854b', { surf:THATCH, flip:true });
  for (let i = 0; i < 12; i++) { const a = (i + .5) * PI / 6; m.rod([sin(a) * (r - .02), H, cos(a) * (r - .02)], [sin(a) * .25, H + 3.2, cos(a) * .25], .13, .16, DARK); } for (const [k, y] of [[.98, 0], [.5, 1.65]]) m.add(new THREE.TorusGeometry(r * k, .08, 5, 28).rotateX(PI / 2), OAK, { surf:WOOD, y:H + y }); m.beam(0, H, 0, r * 2, .18, .2, DARK); m.beam(0, H - .02, 0, .2, .18, r * 2, DARK);
  for (const s of [1, -1]) m.box(s * .68, 1.06, r + .18, .1, 2.14, .5, OAK, { along:1 }); m.box(0, 2.14, r + .18, 1.4, .08, .5, OAK);
  m.group(.64, 0, r - .05, -1.75, () => { m.box(-.6, 1.06, 0, 1.18, 2.06, .06, '#3d6d8c', { along:1 }); for (const y of [.4, 1.7]) m.box(-.6, y, .04, 1, .07, .02, IRON, { surf:METAL }); }); block(.76, r - .64, 1.15, .1, 2, -1.75);
  for (const a of [.95, -.95, 2.1, -2.1]) m.group(sin(a) * r, 1.42, cos(a) * r, a + PI, () => { m.add(new THREE.PlaneGeometry(.86, .9), '#5e7078', { surf:GLAZE, glow:-.06, z:.03 }); for (const s of [1, -1]) { m.beam(s * .48, 0, .04, .11, 1.05, .14, OAK); m.sheet(4, 1, (u, v) => [s * (.6 - (u - .5) * .32), -.6 + v * 1.2, .13 + .03 * cos(u * 16), u, v], '#c5a24a', { surf:CLOTH, flip:s > 0 }); } m.beam(0, .5, .04, 1.2, .12, .14, OAK); m.beam(0, -.5, .1, 1.2, .07, .26, PALE); m.box(0, 0, .05, .04, .9, .04, OAK); });
  // 爐灶在門的對面
  const z = -r + .35; for (const s of [1, -1]) for (let i = 0; i < 5; i++) m.box(s * .85, .19 + i * .28, z, .42 + i % 2 * .06, .275, .8, pick3(i + (s > 0)), { surf:STONE }); m.box(0, .8, z - .32, 1.4, 1.6, .1, '#3a302a', { surf:STONE }); m.beam(0, 1.58, z + .05, 2.5, .24, .95, '#5a3d24'); m.add(new THREE.CylinderGeometry(.35, .8, 1.5, 4, 1).rotateY(PI / 4).scale(1.6, 1, .8), '#dcc79c', { surf:PLASTER, y:2.4, z }); m.box(0, .07, z + .35, 2.3, .08, 1.3, '#8e826d', { surf:STONE }); block(0, z, 2.2, .9, 2.6);
  for (let i = 0; i < 12; i++) m.add(new THREE.IcosahedronGeometry(.05, 0), i % 3 ? '#ff5a1c' : '#3b2a22', { glow:i % 3 ? 2.6 : 0, x:-.35 + i * .06, y:.14, z:z + (i * .37 % 1 - .5) * .4 }); for (const a of [-.3, .25]) m.rod([-.4, .2, z + a], [.4, .24, z - a], .13, .13, '#2f1e14', { round:7 }); fire(0, .16, z);
  m.rod([0, 1.45, z], [0, 1, z], .02, .02, IRON, { surf:METAL }); m.lathe(0, .62, z, [[.001, 0], [.17, .03], [.27, .15], [.27, .26], [.22, .34], [.25, .37]], '#2b2f33', 14, { surf:METAL });
  // 圓桌、三腳凳、乳酪
  const candle = (x, y, z) => { m.drum(x, y, z, .055, .02, '#a27a3a', 9, .07, { surf:METAL }); m.drum(x, y + .02, z, .02, .14, '#f3e6c6', 7); m.lathe(x, y + .16, z, [[.003, 0], [.013, .02], [.001, .07]], '#ffb050', 6, { glow:5 }); };
  const wheel = (x, y, z, k = .19) => m.drum(x, y, z, k, k * .7, ['#e3b448', '#d99a35', '#eccd74'][Math.floor(random() * 3)], 14);
  m.drum(1.3, .74, -.3, .8, .08, PALE, 18, .8, { surf:WOOD }); m.drum(1.3, .05, -.3, .3, .7, OAK, 8, .12, { surf:WOOD }); block(1.3, -.3, 1.35, 1.35, .82); for (const a of [.6, 2.6, 4.6]) { const x = 1.3 + sin(a) * 1.15, q = -.3 + cos(a) * 1.15; m.drum(x, .44, q, .2, .06, OAK, 12, .2, { surf:WOOD }); for (let k = 0; k < 3; k++) m.rod([x + cos(k * 2.1) * .1, .45, q + sin(k * 2.1) * .1], [x + cos(k * 2.1) * .19, .05, q + sin(k * 2.1) * .19], .045, .045, DARK); block(x, q, .3, .3, .5); }
  wheel(1.1, .82, -.45, .2); candle(1.55, .82, -.1); for (const [x, q] of [[1.5, -.7], [.95, 0]]) m.lathe(x, .82, q, [[.05, 0], [.11, .04], [.125, .07], [.11, .065], [.04, .02]], '#9a6b43', 11, { surf:WOOD });
  // 沿弧牆的床和乳酪架
  m.group(sin(-1.45) * (r - .75), 0, cos(-1.45) * (r - .75), -1.45 + PI / 2, () => { m.box(0, .28, 0, 1.15, .26, 2.05, OAK, { along:2 }); m.box(0, .55, -1.02, 1.2, .9, .09, OAK); m.add(new THREE.SphereGeometry(.5, 16, 8).scale(1.05, .3, 1.95), '#efe6d2', { surf:CLOTH, smooth:true, y:.42 }); m.sheet(8, 8, (u, v) => { const k = u * 2 - 1; return [k * .57, .6 - .28 * abs(k) ** 5, .98 - v * 1.35, k, v]; }, '#6f8f6a', { surf:CLOTH }); m.add(new THREE.SphereGeometry(.28, 12, 8).scale(1.2, .36, .75), '#f7f1e4', { surf:CLOTH, smooth:true, y:.62, z:-.72 }); }); { const a = -1.45; block(sin(a) * (r - .75), cos(a) * (r - .75), 1.2, 2.1, .7, a + PI / 2); }
  m.group(sin(1.5) * (r - .3), 0, cos(1.5) * (r - .3), 1.5 + PI, () => { for (const y of [.45, 1, 1.55]) { m.beam(0, y, 0, 1.9, .06, .42, PALE); for (let i = 0; i < 4; i++) wheel(-.68 + i * .45, y + .03, 0, .16 + random() * .04); } for (const s of [1, -1]) m.beam(s * .93, .85, 0, .07, 1.7, .42, OAK); }); block(r - .3, .3, .5, 1.95, 1.7);
  { const x = 2.4, q = -2.7; m.lathe(x, .05, q, [[.3, 0], [.24, .75], [.27, .78], [.27, .84], [.05, .86]], '#94704a', 12, { surf:WOOD }); m.rod([x, .85, q], [x + .04, 1.5, q], .045, .045, PALE); block(x, q, .55, .55, 1); } for (const [x, q] of [[-2.2, -2.9], [-2.7, -2.5]]) { m.lathe(x, .05, q, [[.001, 0], [.2, .01], [.22, .1], [.21, .5], [.12, .62], [.17, .74], [.001, .78]], '#b9c0c2', 10, { surf:METAL }); block(x, q, .4, .4, .8); }
  for (const [k, hex, y] of [[1.15, '#a5432e', .004], [.95, '#e0c98c', .008], [.72, '#3d6d8c', .012], [.4, '#e0c98c', .016]]) m.add(new THREE.CylinderGeometry(k, k, .008, 26), hex, { surf:CLOTH, x:-.6, y:.05 + y, z:1.4 });
  for (let i = 0; i < 8; i++) { const x = -2.6 + i * .7, y = H - .22; m.rod([x, y + .14, .02], [x, y - .1, .02], .012, .012, '#cdb68a'); for (let k = 0; k < 7; k++) m.rod([x, y - .08, .02], [x + sin(k * .9) * .12, y - .4, cos(k * .9) * .12], .035, .012, ['#9a7fa8', '#c9b45e', '#6f8a4c'][i % 3], { surf:LEAF }); }
  m.lathe(-.6, 1.95, .02, [[.02, .3], [.16, .2], [.14, 0], [.02, -.02]], '#ffd9a0', 10, { glow:3 }); m.rod([-.6, 2.2, .02], [-.6, H, .02], .02, .02, IRON, { surf:METAL });
  return solids;
}
const pick3 = i => ['#a89a81', '#978a73', '#b5a88f'][i % 3];

// ---- 遠景：全村剪影
export function distant(m, g) {
  for (const h of HOUSES) for (const [r, H, dx, dz] of h.side ? [[h.r, 2.45, 0, 0], [h.r * .62, 1.95, sin(h.turn + h.side) * h.r * 1.44, cos(h.turn + h.side) * h.r * 1.44]] : [[h.r, 2.45, 0, 0]]) {
    m.add(new THREE.CylinderGeometry(r, r, H + .5, 9, 1, true), h.wall ?? '#b0a38a', { surf:PLASTER, extra:H, x:h.x + dx, y:H / 2 - .25, z:h.z + dz, smooth:true }); m.add(new THREE.ConeGeometry(r + .85, r * 1.12 + .9, 9, 1, true), STRAW, { surf:THATCH, x:h.x + dx, y:H + r * .56 + .2, z:h.z + dz, smooth:true });
    for (const a of [0, 1.1, -1.1, 2.7]) if (!dx) m.add(new THREE.PlaneGeometry(.9, 1), '#1c2a30', { surf:GLAZE, glow:-1.1, x:h.x + sin(h.turn + a) * (r + .06), y:1.45, z:h.z + cos(h.turn + a) * (r + .06), ry:h.turn + a }); }
  const T = TOWER; m.add(new THREE.CylinderGeometry(2.4, 3, 14.8, 10, 1, true), '#bfb198', { surf:STONE, x:T.x, y:7, z:T.z, smooth:true }); m.add(new THREE.CylinderGeometry(3, 3, .3, 8), PALE, { x:T.x, y:14.5, z:T.z }); for (let i = 0; i < 8; i++) { const a = i * PI / 4; m.box(T.x + sin(a) * 2.75, 16.4, T.z + cos(a) * 2.75, .28, 3.9, .28, OAK); } m.add(new THREE.CylinderGeometry(.7, 1.1, 2, 8), '#d39a3e', { surf:METAL, x:T.x, y:16.5, z:T.z }); m.add(new THREE.ConeGeometry(3.5, 4.8, 10), STRAW, { surf:THATCH, x:T.x, y:20.5, z:T.z, smooth:true });
  m.group(BARN.x, 0, BARN.z, BARN.turn, () => { const { w, d, h } = BARN, Z = d / 2; m.box(0, h / 2 - .2, 0, w, h + .4, d, '#9c3d2a', { along:1, tone:0 }); const s = new THREE.Shape([[-Z, 0], [Z, 0], [Z * .62, 3.05], [0, 4.8], [-Z * .62, 3.05]].map(p => new THREE.Vector2(...p))); m.add(new THREE.ExtrudeGeometry(s, { depth:w, bevelEnabled:false }).rotateY(PI / 2), '#9c3d2a', { surf:WOOD, along:1, x:-w / 2, y:h }); for (const k of [1, -1]) for (const [a, b] of [[[Z + .55, h - .3], [Z * .62, h + 3.25]], [[Z * .62, h + 3.25], [0, h + 5.05]]]) m.sheet(1, 1, (u, v) => [(u * 2 - 1) * (w / 2 + .6), a[1] + (b[1] - a[1]) * v, k * (a[0] + (b[0] - a[0]) * v), u * w, v * 4], '#6d7480', { surf:TILE, flip:k < 0 }); });
  m.box(SHED.x, g(SHED.x, SHED.z) + 1.2, SHED.z, SHED.w, 2.8, SHED.d, '#83654a'); m.box(SHED.x, g(SHED.x, SHED.z) + 3.1, SHED.z, SHED.w + 1.2, .6, SHED.d + 1.4, STRAW, { surf:THATCH, rx:.2 }); for (const [x, z, r] of STORES) { m.drum(x, .8, z, r, 2.3, '#d8b87a', 8, r, { surf:THATCH }); m.add(new THREE.ConeGeometry(r + .5, r * 1.3 + .4, 8), STRAW, { surf:THATCH, x, y:3 + r * .7, z }); }
  for (const [x, z, s] of TREES) { m.rod([x, g(x, z), z], [x, g(x, z) + 2.4 * s, z], .4 * s, 0, '#6a5138', { round:4 }); m.add(new THREE.IcosahedronGeometry(1.75 * s, 0).scale(1.15, .95, 1.1), '#4d8a35', { surf:LEAF, smooth:true, x, y:g(x, z) + 3.2 * s, z }); }
  m.sheet(4, 4, (u, v) => { const x = WHEAT.x + (u - .5) * WHEAT.w, z = WHEAT.z - (v - .5) * WHEAT.d; return [x, g(x, z) + .7, z, x, z]; }, '#c7a245', { surf:THATCH }); for (const f of FIELDS) m.sheet(3, 3, (u, v) => { const x = f.x + (u - .5) * f.w, z = f.z - (v - .5) * f.d; return [x, g(x, z) + .22, z, x, z]; }, '#5b6e35', { surf:SOIL });
}
