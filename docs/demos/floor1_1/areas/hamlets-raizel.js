// 雷傑爾：西南沙地的小村。平頂土坯屋、彩色遮陽布、石砌蓄水池和高聳的風塔。
// 座標以村中心 (-980, 800) 為原點，地面為 0。turn 為 0 時正門向南。
import * as THREE from 'three';
import { maker, PLASTER, STONE, TILE, THATCH, WOOD, METAL, GLAZE, CLOTH, LEAF, SOIL } from './horunka-tools.js?v=2';
import { route, toRoad } from './wayside-spots.js?v=1';
import { shadowSkin, DARK, IRON, OAK, PALE, circle, fade, lantern, leaf, ring, rounded, yardKit } from './hamlets-parts.js?v=10';
import { toLine, toRect } from './horunka-plan.js?v=3';

const { sin, cos, PI, hypot, max, min, abs, atan2 } = Math;
export const AT = [-980, 800, 2.4], SPAN = 180;
export const STOP = [26, -16];
const ROAD = [[84, -77.2], [30, -20], [12, -4]], PLAZA = [3, 3], WELL = [3, 4], POOL = { x:-35, z:-12, a:8, b:5.2 }, GATE = { x:40, z:-30.6, turn:atan2(54, -57.2) }, TOWER = { x:-13, z:19, w:5.4, turn:.35 };
const TEAL = '#2b8a86', INDIGO = '#37528a', RUST = '#c1502e', SUN = '#dfa43a', WHITE = '#f0e4cc', CLAY = ['#d8a873', '#e2ba89', '#cf9a69', '#e9cc9d'], ROCK = '#b9a27c';
// top 為二樓 [x, z, 寬, 深, 高]，dome 為圓頂 [x, z, 半徑]，awn 為遮陽布
export const HOUSES = [
  { x:25, z:8, w:9.5, d:8, turn:-PI / 2, h:3.4, clay:1, trim:TEAL, awn:RUST, top:[-1.8, -1, 5, 5, 2.8], seed:1 }, { x:10, z:-19, w:8.4, d:7, turn:-.1, h:3.2, clay:0, trim:INDIGO, awn:SUN, seed:2 },
  { x:-9, z:-19, w:7.6, d:7.6, turn:.25, h:3.1, clay:3, trim:RUST, dome:[0, 0, 2.7], seed:3 }, { x:-20, z:1, w:9, d:7.6, turn:PI / 2, h:3.3, clay:2, trim:TEAL, awn:TEAL, top:[1.6, -.9, 4.4, 5, 2.7], seed:4 },
  { x:4, z:26, w:11.6, d:8.4, turn:PI, h:3.3, clay:1, trim:INDIGO, awn:RUST, home:true, top:[2.9, 1, 5, 5.6, 2.7], seed:5 }, { x:23, z:28, w:8.4, d:7.2, turn:-2.45, h:3.1, clay:3, trim:RUST, awn:SUN, dome:[1.7, 0, 2.1], seed:6 },
  { x:-30, z:31, w:8.6, d:7.6, turn:2.25, h:3.3, clay:0, trim:TEAL, awn:INDIGO, seed:7 }, { x:41, z:-7, w:8, d:7, turn:-1.75, h:3.1, clay:2, trim:SUN, seed:8, awn:TEAL }, { x:-32, z:-33, w:8.6, d:7.2, turn:.55, h:3.2, clay:1, trim:INDIGO, awn:RUST, top:[-1.5, 0, 4.4, 5, 2.6], seed:9 },
  { x:-7, z:44, w:8.6, d:7.2, turn:2.85, h:3.2, clay:3, trim:TEAL, awn:SUN, seed:10 }, { x:-51, z:8, w:8, d:7.4, turn:1.75, h:3.1, clay:0, trim:RUST, dome:[-1.2, 0, 2.3], seed:11 },
];
const GUARD = { x:27, z:-34, w:5, d:5, turn:.75, h:3.1 };
export const YARDS = [[[31, 14.6], [38, 14.6], [38, 1.5], [30.6, 1.5]], [[27.5, 33.6], [34, 38], [40, 30], [33.4, 24.6]], [[-35, 36.5], [-43, 30], [-37, 22], [-34, 24.6]], [[-38, -36.8], [-45, -30], [-41, -23.5]], [[-1.6, 47.4], [4, 50], [2, 57], [-13, 54.6], [-12.4, 48]]];
const PALMS = [[-45, -13, 1.1], [-42.6, -19, .95], [-36, -20.5, 1.2], [-28.4, -18.6, 1], [-25.6, -10, 1.15], [-30, -4.6, .9], [-40.5, -4.4, 1.05], [-47, -6, .85], [19.5, -12.5, 1], [15.5, 14.6, 1.1], [-8.4, -8.4, .95], [35, 8, .85], [-21.5, 13, .9], [35.5, 32, .95], [47, -24, 1.05], [33, -45, .9], [-39, 27, .8], [13, 41, 1]];
const PLOTS = [{ x:-52, z:-20, w:9, d:9 }, { x:-20, z:-41, w:9, d:7 }];
const LANES = [[2, [[12, -4], [3, 3]]], [1.6, [[-8, 1], [-15, 1]]], [1.4, [[-10, -4], [-24, -10]]], [1.4, [[14, 7], [20, 8]]], [1.2, [[9, -8], [10, -15]]], [1.2, [[-2, -7], [-8, -14.6]]], [1.3, [[4, 14], [4, 22]]], [1.2, [[12, 12], [19.6, 24]]], [1.2, [[-8, 10], [-22, 24], [-26, 28]]], [1.1, [[14, 0], [28, -3], [36.6, -6]]], [1.1, [[-24, -18], [-29, -28]]], [1.1, [[11, 20], [11.5, 36], [-3, 39.6]]], [1.1, [[-26, 6], [-46, 8]]], [1.2, [[-7, 28], [-4, 38]]]];
export const GOATS = [[-41, -27.6, .4], [-42.4, -29.4, 2.2, .9], [35, 4, -.8], [34.6, 11.6, 1.6, .95], [-7, 51.6, .8], [-3.4, 53.4, -1.6, .62], [-20.4, -8, 2, 1]];

export function paint(x, z) {
  const far = hypot(x, z); if (far > 88) return null;
  const n = .5 + .5 * sin(x * .27 + 2 * sin(z * .19)) * cos(z * .23), place = hypot((x - PLAZA[0]) / 14, (z - PLAZA[1]) / 11.5), road = toLine(ROAD, x, z), pool = hypot((x - POOL.x) / POOL.a, (z - POOL.z) / POOL.b);
  let earth = max(1 - fade(.95, 1.3, place), (1 - fade(2.6, 4.8, road)) * (1 - fade(72, 88, far))), stone = 1 - fade(.60, .84, place), soil = 0, dark = 0;
  for (const [w, line] of LANES) earth = max(earth, 1 - fade(w * .55, w * 1.7, toLine(line, x, z)));
  for (const h of [...HOUSES, GUARD, { ...TOWER, d:TOWER.w }]) { const d = toRect(h, x, z); if (d < 3) { earth = max(earth, .74 * (1 - fade(.4, 2.8, d))); dark = max(dark, 1 - fade(-.2, 1.5, d)); } }
  stone = max(stone, 1 - fade(1.28, 1.42, pool)); dark = max(dark, 1 - fade(1, 2, hypot(x - WELL[0], z - WELL[1])), .6 * (1 - fade(1.05, 1.4, pool)));
  for (const p of PALMS) dark = max(dark, .4 * (1 - fade(.2, 1.7, hypot(x - p[0], z - p[1])))); for (const f of PLOTS) soil = max(soil, 1 - fade(-.5, .3, toRect(f, x, z)));
  // 井邊陶磚順著商隊進村的方向鋪，兩側逐漸埋入細沙。
  const track = toLine([[45, -36], [30, -20], [18, -12], [6, -8], [1, -3], WELL], x, z);
  stone = max(stone, (1 - fade(.85, 2.45, track + n * .7)) * (.74 + .26 * n) * (1 - fade(47, 58, far)));
  dark = max(dark, .32 * (1 - fade(.08, .7, abs(track - .86))) * (.4 + .6 * n));
  return [earth * (.8 + .25 * n), stone, soil, dark * .85];
}

const clayWall = (m, w, d, h, hex, seed, hole = null, lip = .5) => {
  const more = { surf:PLASTER, extra:99, seed, wob:.05 }, path = rounded(w, d, .42, hole), top = [[h * .6, .05], [h, .01], [h + lip * .8, .02], [h + lip, -.07], [h + lip, -.24], [h + lip - .1, -.34], [h - .05, -.34]];
  if (hole) { ring(m, path, [[-.35, .2], [.5, .12], [1.2, .08], [2.14, .05]], hex, more); ring(m, rounded(w, d, .42), [[2.14, .05], ...top.slice(1)], hex, more); } else ring(m, path, [[-.35, .2], [.5, .12], [1.2, .08], ...top], hex, more);
  m.add(new THREE.PlaneGeometry(w - .5, d - .5).rotateX(-PI / 2), hex, { surf:PLASTER, extra:99, y:h, tone:.1 });
};
function pane(m, x, y, z, w, h, trim, random, shut = true) {
  m.group(x, y, z, 0, () => {
    m.add(new THREE.PlaneGeometry(w, h), '#1c2a30', { surf:GLAZE, glow:random() < .8 ? -.9 - random() * .4 : -.05, z:.05 });
    for (const s of [1, -1]) m.box(s * (w / 2 + .09), 0, .03, .18, h + .3, .16, WHITE, { surf:PLASTER, extra:99 }); m.box(0, -h / 2 - .1, .06, w + .5, .14, .28, WHITE, { surf:PLASTER, extra:99 }); m.beam(0, h / 2 + .12, .05, w + .6, .18, .22, DARK);
    m.fine(() => { for (let i = 1; i < 5; i++) m.box(-w / 2 + i * w / 5, 0, .075, .035, h, .035, OAK); for (let i = 1; i < 5; i++) m.box(0, -h / 2 + i * h / 5, .08, w, .03, .035, OAK); });
    if (shut) for (const s of [1, -1]) m.group(s * (w / 2 + .18), 0, .12, s * .2, () => { m.box(s * w * .24, 0, 0, w * .48, h, .05, trim, { along:1 }); m.fine(() => { for (const k of [-.25, .25]) m.box(s * w * .24, h * k, .035, w * .32, h * .36, .02, trim, { tone:.35 }); }); });
  });
}
function awning(m, x, z, w, out, y, hex) {
  for (const s of [1, -1]) { m.rod([x + s * w / 2, 0, z + out], [x + s * w / 2, y - .5, z + out], .09, .09, PALE, { round:6 }); m.rod([x + s * w / 2, y - .5, z + out], [x + s * w / 2, y, z - .02], .05, .05, PALE); }
  const n = Math.max(4, Math.round(w / .55)); for (let i = 0; i < n; i++) m.sheet(2, 5, (u, v) => { const t = (i + u) / n; return [x - w / 2 - .12 + t * (w + .24), y - .5 * (1 - v) - .22 * sin(v * PI) - .05 * sin(t * PI) + (v === 0 ? -.02 : 0), z + out + .1 - v * (out + .1), t * w, v * out]; }, i % 2 ? WHITE : hex, { surf:CLOTH, extra:.012 });
  for (let i = 0; i < n; i++) m.sheet(2, 1, (u, v) => { const t = (i + u) / n; return [x - w / 2 - .12 + t * (w + .24), y - .52 - .05 * sin(t * PI) - (1 - v) * (.16 + .10 * sin(u * PI)), z + out + .11, t * w, v]; }, i % 2 ? WHITE : hex, { surf:CLOTH, extra:.02 });
}
function dome(m, x, z, r, y, hex, trim) { m.group(x, y, z, 0, () => { ring(m, circle(r, 24), [[-.1, .12], [.5, .08], [.55, 0]], hex, { surf:PLASTER, extra:99, wob:.02 }); m.sheet(24, 9, (u, v) => { const a = u * PI * 2, t = v * PI / 2, k = r * cos(t) ** .92; return [sin(a) * k, .5 + sin(t) * r * .98 + .22 * v ** 6, cos(a) * k, a * r, v * r]; }, WHITE, { surf:PLASTER, extra:99 }); m.add(new THREE.CylinderGeometry(r + .10, r + .12, .16, 24, 1, true), trim, { surf:PLASTER, extra:99, y:.45 }); m.lathe(0, .62 + r, 0, [[.16, 0], [.08, .18], [.17, .34], [.05, .52], [.09, .62], [.01, .95]], '#d3a045', 8, { surf:METAL }); }); }

function dwelling(m, h, random) {
  const { w, d, trim, seed } = h, H = h.h, Z = d / 2, X = w / 2, hex = CLAY[h.clay], at = w * (seed % 2 ? .16 : -.16), door = h.home ? 0 : at, W = 1.3;
  clayWall(m, w, d, H, hex, seed, h.home ? [0, W] : null);
  // 門：拱形彩框、木板門
  m.group(door, 0, Z + .15, 0, () => { if (!h.home) { m.box(0, 1.05, .0, W, 2.1, .1, trim, { along:1 }); m.fine(() => { for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) m.box((i - .5) * W * .46, .32 + j * .48, .07, W * .36, .36, .04, trim, { tone:.4 }); for (let j = 0; j < 5; j++) for (const s of [1, -1]) m.add(new THREE.SphereGeometry(.03, 6, 4), '#d3a045', { surf:METAL, x:s * .06, y:.3 + j * .4, z:.09 }); }); }
    for (const s of [1, -1]) m.box(s * (W / 2 + .13), 1.08, .02, .26, 2.3, .26, WHITE, { surf:PLASTER, extra:99 }); for (let i = 0; i < 7; i++) { const a = (i - 3) / 3 * 1.35; m.box(sin(a) * .8, 2.18 + cos(a) * .42, .02, .34, .28, .26, i % 2 ? trim : WHITE, { surf:PLASTER, extra:99, rz:-a * .75 }); } if (!h.home) m.add(new THREE.CircleGeometry(.62, 12, 0, PI).scale(1, .55, 1), '#4b3424', { surf:WOOD, y:2.1, z:.03 }); else m.box(0, 2.2, -.12, W, .16, .4, WHITE, { surf:PLASTER, extra:99 });
    m.box(0, .04, .55, 2, .14, 1, ROCK, { surf:STONE }); m.rod([W / 2 + .55, 2.1, -.1], [W / 2 + .55, 2.1, .42], .05, .05, IRON, { surf:METAL }); lantern(m, W / 2 + .55, 1.86, .4); });
  const free = [-w * .33, w * .33].filter(x => abs(x - door) > 1.75); for (const x of free) pane(m, x, 1.6, Z + .15, .95, 1.05, trim, random); for (const [ry, off, len] of [[PI / 2, X, d], [-PI / 2, X, d], [PI, Z, w]]) m.group(0, 0, 0, ry, () => { for (const x of [-len * .22, len * .24]) if (random() < .8) pane(m, x, 1.75, off + .14, .7, .8, trim, random, false); });
  // 樑頭穿出牆面
  for (const s of [1, -1]) for (let i = 0, n = Math.round(w / .95); i < n; i++) { const x = -X + .6 + i * (w - 1.2) / (n - 1); m.rod([x, H - .32, s * (Z - .1)], [x, H - .34, s * (Z + .42 + random() * .14)], .15, 0, '#7a5634', { round:6 }); }
  // 露出的土磚和牆腳石
  m.fine(() => { for (const s of [1, -1]) { const x = s * X * .62; if (s > 0 === seed % 2 > 0) for (let j = 0; j < 3; j++) for (let i = 0; i < 3 - j % 2; i++) m.box(x + i * .3 - .3 + j % 2 * .15, 2.52 + j * .14 - .1, -Z - .05, .27, .115, .08, '#b98352', { surf:SOIL }); } for (let i = 0; i < 10; i++) { const x = (random() - .5) * w; m.add(new THREE.IcosahedronGeometry(.12 + random() * .13, 0).scale(1.3, .7, 1), ROCK, { surf:STONE, tone:.3, x, y:.05, z:(i % 2 ? 1 : -1) * (Z + .22) }); } });
  if (h.top) { const [x, z, a, b, t] = h.top; m.group(x, H, z, 0, () => { clayWall(m, a, b, t, CLAY[(h.clay + 1) % 4], seed + 7, null, .4); m.box(-a * .18, 1, b / 2 + .12, .95, 1.95, .1, trim, { along:1 }); m.beam(-a * .18, 2.05, b / 2 + .14, 1.4, .18, .2, DARK); pane(m, a * .24, 1.45, b / 2 + .11, .7, .8, trim, random, false); for (const s of [1, -1]) m.group(0, 0, 0, s * PI / 2, () => pane(m, 0, 1.45, a / 2 + .11, .7, .8, trim, random, false)); for (let i = 0; i < 5; i++) for (const s of [1, -1]) m.rod([-a / 2 + .5 + i * (a - 1) / 4, t - .3, s * (b / 2 - .1)], [-a / 2 + .5 + i * (a - 1) / 4, t - .3, s * (b / 2 + .4)], .13, 0, '#7a5634', { round:5 }); });
    // 屋頂上的地毯、罐和木梯
    const u = x > 0 ? -1 : 1; m.box(u * w * .28, H + .03, .6, 1.5, .03, 2.2, RUST, { surf:CLOTH }); m.box(u * w * .28, H + .05, .6, 1.1, .02, 1.8, SUN, { surf:CLOTH }); jar(m, u * (X - .7), H, -Z + .8, 1, '#b5683f'); jar(m, u * (X - 1.3), H, -Z + .7, .75, '#c98a55');
  }
  if (h.dome) dome(m, h.dome[0], h.dome[1], h.dome[2], H, hex, trim);
  m.group(X + .75, 0, -Z * .3, 0, () => { for (const s of [1, -1]) m.rod([.35, 0, s * .28], [-.62, H + 1.1, s * .24], .08, .08, PALE, { round:6 }); m.fine(() => { for (let i = 1; i < 10; i++) { const t = i / 10; m.rod([.35 - .97 * t, (H + 1.1) * t, -.27], [.35 - .97 * t, (H + 1.1) * t, .27], .05, .05, PALE); } }); });
  if (h.awn) awning(m, door + (seed % 2 ? -.6 : .6) * (h.home ? 0 : 1), Z + .1, h.home ? 5.4 : 4.2, 2.3, 2.95, h.awn);
  return door;
}
function jar(m, x, y, z, k, hex) { m.lathe(x, y, z, [[.001, 0], [.16 * k, .01], [.3 * k, .3 * k], [.32 * k, .5 * k], [.2 * k, .78 * k], [.13 * k, .86 * k], [.19 * k, .98 * k], [.15 * k, .97 * k], [.1 * k, .84 * k]], hex, 11, { surf:PLASTER, extra:99, tone:.2 }); }

function palm(m, g, random, x, z, s, pick, simple = false) {
  const y = g(x, z), lean = [(random() - .5) * 2.2, (random() - .5) * 2.2], H = (5.4 + random() * 1.4) * s, at = t => [x + lean[0] * t * t, y + H * t, z + lean[1] * t * t]; let last = at(-.03);
  for (let i = 1; i <= 8; i++) { const p = at(i / 8); m.rod(last, p, .46 * s * (1.12 - i * .055), 0, i % 2 ? '#8a6742' : '#79583a', { round:8, end:1.12 }); last = p; }
  const [tx, ty, tz] = at(1); m.add(new THREE.IcosahedronGeometry(.34 * s, 0), '#7a5a35', { x:tx, y:ty, z:tz }); m.fine(() => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .28 + (i % 3) * .12; m.add(new THREE.OctahedronGeometry(.085, 0), i % 2 ? '#b5642a' : '#d08a34', { x:tx + sin(a) * r, y:ty - .25 - (i % 5) * .13, z:tz + cos(a) * r }); } });
  const n = 15; for (let i = 0; i < n; i++) {
    const a = i * 2.4 + random() * .3, up = .95 - i / n * 1.15, L = (2.7 + random() * .6) * s, c = cos(a), e = sin(a), hue = pick(['#5f8f35', '#6fa03c', '#4c7c30', '#7fa845']);
    const P = t => { const r = L * (t * (.96 - .18 * t)), h = L * (up * t * .85 - 1.05 * t * t * (.62 + .2 * (1 - up))); return [tx + e * r, ty + .2 + h, tz + c * r]; };
    // 羽狀葉：中肋兩側向下折
    for (const q of [1, -1]) m.sheet(7, 1, (u, v) => { const p = P(.06 + u * .94), k = .52 * s * sin(min(1, u * 1.15 + .12) * PI * .94) ** .7 * v; return [p[0] + c * q * k * .86, p[1] - k * .62, p[2] - e * q * k * .86, u * 3, v]; }, hue, { surf:LEAF, extra:.03, smooth:true, tone:.2 });
    if (!simple) m.fine(() => { for (let j = 2; j < 13; j++) { const u = j / 13, p = P(u), k = .74 * s * sin(min(1, u * 1.1 + .1) * PI * .95) ** .7; for (const q of [1, -1]) leaf(m, p[0], p[1], p[2], k, .11, a + q * 1.15, -.55, hue, { extra:.035 }); } });
  }
}

export function build(m, g, random) {
  const y = yardKit(m, g, random), { solids, lamps, box, drum, pick, spot } = y, pot = (x, z, k = 1, hex = pick(['#b5683f', '#c98a55', '#a4532f', '#d9b27c', TEAL])) => { jar(m, x, g(x, z), z, k, hex); drum(x, z, .32 * k, .9 * k); };
  const dry = ['#8a9a4c', '#a3a655', '#75873f'];
  for (const h of HOUSES) {
    let door; m.group(h.x, 0, h.z, h.turn, () => { door = dwelling(m, h, random); });
    const Z = h.d / 2, X = h.w / 2; { const [x, z] = spot(h, door + 1.2, Z + .5); lamps.push([x, 1.86, z, 5.5]); }
    const wall = (x, z, w, d, y0, y1) => { const p = spot(h, x, z); solids.push({ kind:'box', x:p[0], z:p[1], w, d, turn:h.turn, y0, y1 }); };
    if (h.home) { for (const s of [1, -1]) { wall(s * (.65 + X) / 2, Z - .1, X - .65, .5, -.5, h.h); wall(s * (X - .1), 0, .5, h.d, -.5, h.h); } wall(0, -Z + .1, h.w, .5, -.5, h.h); wall(0, Z - .1, 1.3, .5, 2.14, h.h); wall(0, 0, h.w, h.d, 3, h.h); } else wall(0, 0, h.w + .2, h.d + .2, -.5, h.h);
    for (const s of [1, -1]) { wall(0, s * (Z - .12), h.w, .24, h.h, h.h + .5); wall(s * (X - .12), 0, .24, h.d, h.h, h.h + .5); }
    if (h.top) wall(h.top[0], h.top[1], h.top[2] + .1, h.top[3] + .1, h.h, h.h + h.top[4] + .3); if (h.dome) { const [x, z] = spot(h, ...h.dome); drum(x, z, h.dome[2], h.h + h.dome[2] * .8, h.h); }
    if (h.awn) { const c = door + (h.home ? 0 : h.seed % 2 ? -.6 : .6), w = h.home ? 5.4 : 4.2; for (const s of [1, -1]) { const p = spot(h, c + s * w / 2, Z + 2.4); drum(...p, .07, 2.4); } }
    { const p = spot(h, X + .8, -Z * .3); box(...p, .9, .7, 2, h.turn); }
    for (const [dx, k] of [[X - .3, 1.05], [X - .95, .7]]) { const p = spot(h, dx * (h.seed % 2 ? -1 : 1), Z + .55); pot(...p, k); }
    if (h.seed % 2) { const p = spot(h, X - .5, Z + .7); y.bed(p[0], p[1], h.turn, 1.2, 12, dry); }
  }
  // ---- 風塔：四面直縫的高塔，頂部迎風
  m.group(TOWER.x, 0, TOWER.z, TOWER.turn, () => {
    const w = TOWER.w, H = 17; clayWall(m, w + 1.6, w + 1.6, 3.4, CLAY[2], 31, null, .4);
    ring(m, rounded(w, w, .3), [[3, .2], [6, .08], [H, -.18]], CLAY[1], { surf:PLASTER, extra:99, wob:.05, seed:4 }); for (const [yy, o, hex] of [[H, .16, WHITE], [H + .22, .16, TEAL], [H + 4.6, .2, WHITE]]) m.box(0, yy, 0, w + o, .24, w + o, hex, { surf:PLASTER, extra:99 });
    m.box(0, H + 2.4, 0, w - .9, 4.6, w - .9, '#3b2a20', { surf:PLASTER, extra:99 }); for (let q = 0; q < 4; q++) m.group(0, 0, 0, q * PI / 2, () => { for (let i = 0; i < 6; i++) { const x = -w / 2 + .3 + i * (w - .6) / 5; m.box(x, H + 2.45, w / 2 - .3, i % 5 ? .26 : .5, 4.6, .55, CLAY[1], { surf:PLASTER, extra:99, tone:.05 }); } for (let i = 0; i < 5; i++) { const x = -w / 2 + .3 + (i + .5) * (w - .6) / 5; m.add(new THREE.CircleGeometry(.4, 8, 0, PI), CLAY[1], { surf:PLASTER, extra:99, x, y:H + 4.36, z:w / 2 - .06 }); }
      m.box(0, H + 1.25, w / 2 - .22, w - .5, .16, .4, TEAL, { surf:PLASTER, extra:99 });
      // 塔身的菱形彩磚
      for (const [x, yy, k] of [[0, 13.6, 1.4], [0, 11.7, .85], [-1.5, 13.6, .6], [1.5, 13.6, .6]]) { m.box(x, yy, w / 2 - .08, .95 * k, .95 * k, .16, WHITE, { surf:PLASTER, extra:99, rz:PI / 4 }); m.box(x, yy, w / 2, .62 * k, .62 * k, .08, k > .6 ? TEAL : RUST, { surf:PLASTER, extra:99, rz:PI / 4 }); }
      pane(m, 0, 5.2, w / 2 + .16, .7, 1.1, TEAL, random, false); for (const yy of [6.1, 10.2, 16.2, 20.6]) for (const s of [1, -1]) m.rod([s * 1.7, yy, w / 2 - .3], [s * 1.7, yy, w / 2 + .85], .15, 0, '#7a5634', { round:6 }); });
    for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) m.lathe(a * (w / 2 - .25), H + 4.7, b * (w / 2 - .25), [[.3, 0], [.34, .3], [.2, .7], [.02, 1.15]], WHITE, 8, { surf:PLASTER, extra:99 }); dome(m, 0, 0, 1.55, H + 4.7, CLAY[1], TEAL);
    streamer(m); m.box(0, 1.05, w / 2 + .9, 1.2, 2.1, .1, TEAL, { along:1 }); m.beam(0, 2.2, w / 2 + .92, 1.7, .22, .24, DARK); lantern(m, 1.1, 1.9, w / 2 + 1.15);
  }); box(TOWER.x, TOWER.z, TOWER.w + 1.8, TOWER.w + 1.8, 3.4, TOWER.turn); box(TOWER.x, TOWER.z, TOWER.w, TOWER.w, 22, TOWER.turn, 3); { const p = spot(TOWER, 1.1, TOWER.w / 2 + 1.2); lamps.push([p[0], 1.9, p[1], 6]); }

  // ---- 廣場水井和三面遮陽帆
  { const [x, z] = WELL; m.group(x, 0, z, .3, () => { ring(m, circle(1.5, 8), [[-.2, .1], [.75, 0]], CLAY[3], { surf:PLASTER, extra:99, wob:0 }); m.add(new THREE.CylinderGeometry(1.62, 1.62, .16, 8), WHITE, { surf:PLASTER, extra:99, y:.8 }); m.add(new THREE.CylinderGeometry(1.63, 1.63, .22, 8, 1, true), TEAL, { surf:PLASTER, extra:99, y:.5 }); m.add(new THREE.CircleGeometry(1.15, 16).rotateX(-PI / 2), '#2a6a72', { surf:GLAZE, y:.89 }); m.add(new THREE.CylinderGeometry(2.7, 2.8, .12, 8), ROCK, { surf:STONE, y:.03 }); for (const s of [1, -1]) m.rod([s * 1.35, .8, 0], [s * 1.05, 2.7, 0], .15, .15, OAK, { round:7 }); m.rod([-1.3, 2.62, 0], [1.3, 2.62, 0], .14, .14, OAK, { round:7 }); m.rod([0, 2.6, 0], [0, 1.4, 0], .035, .035, '#cdb68a'); m.lathe(0, 1.05, 0, [[.001, .01], [.17, .01], [.22, .38], [.2, .38]], PALE, 9, { surf:WOOD }); }); drum(x, z, 1.66, .95);
    const mast = [[-4.8, -3.4, 4.3], [3.8, -6.4, 3.4], [9.6, 1.2, 4.5], [6, 10.6, 3.5], [-4, 9.4, 4.4]].map(([a, b, h]) => [x + a - 1, h, z + b - 1]); for (const [a, h, b] of mast) { m.rod([a, -.2, b], [a + (a - x) * .06, h, b + (b - z) * .06], .2, 0, PALE, { round:7, end:.75 }); m.lathe(a + (a - x) * .06, h, b + (b - z) * .06, [[.09, 0], [.13, .1], [.01, .3]], '#d3a045', 7, { surf:METAL }); drum(a, b, .14, h); }
    const tip = i => { const [a, h, b] = mast[i % 5]; return [a + (a - x) * .06, h - .12, b + (b - z) * .06]; }, C = [x + 1, 3.55, z + 1]; [[0, 1, SUN], [2, 3, RUST], [3, 4, TEAL]].forEach(([i, j, hex], n) => { const a = tip(i), b = tip(j), c = [C[0], C[1] + n * .22, C[2]]; m.sheet(8, 8, (u, v) => { const p = [0, 1, 2].map(q => (a[q] * (1 - u) + b[q] * u) * (1 - v) + c[q] * v); p[1] -= .55 * sin(u * PI) * (1 - v) * .8 + .28 * sin(v * PI); const inn = .35 * sin(u * PI) * (1 - v); p[0] += (c[0] - p[0]) * inn * .35; p[2] += (c[2] - p[2]) * inn * .35; return [...p, u * 4, v * 4]; }, hex, { surf:CLOTH, extra:.025 }); m.rod(a, [a[0] + (a[0] - x) * .5, .05, a[2] + (a[2] - z) * .5], .025, .025, '#cdb68a'); m.rod(c, tip(i + 2), .025, .025, '#cdb68a'); }); }

  // ---- 石砌蓄水池，周圍是棕櫚和水草
  { const { x, z, a, b } = POOL, el = k => Array.from({ length:41 }, (_, i) => { const t = i / 40 * PI * 2; return [x + sin(t) * a * k, z + cos(t) * b * k, i * .95]; }); const e = el(1); m.group(0, 0, 0, 0, () => { ring(m, el(1.05), [[-.4, .22], [.36, .12], [.42, .02], [.42, -.42], [.3, -.48], [-.2, -.5]], ROCK, { surf:STONE, extra:-1, wob:.05 }); m.sheet(32, 3, (u, v) => { const t = u * PI * 2, k = 1.0 * (1 - v); return [x + sin(t) * a * k, .24, z + cos(t) * b * k, u, v]; }, '#2f8d92', { surf:GLAZE }); for (let i = 0; i < 26; i++) { const t = random() * 6.3; m.add(new THREE.CylinderGeometry(.2 + random() * .14, .2, .015, 8), pick(['#6fa04a', '#5a8f3d']), { surf:LEAF, x:x + sin(t) * a * .74, y:.255, z:z + cos(t) * b * .72 }); } });
    for (let i = 0; i < 16; i++) { const [px, pz] = e[(i * 2.5) | 0]; box(px, pz, 2.5, .7, .42, atan2(-(e[((i * 2.5) | 0) + 1][1] - pz), e[((i * 2.5) | 0) + 1][0] - px)); } box(x, z, a * 1.5, b * 1.1, .2);
    for (let i = 0; i < 90; i++) { const t = random() * 6.3, k = 1.16 + random() * .5; if (abs(sin(t) - .95) < .1) continue; y.tuft(x + sin(t) * a * k, z + cos(t) * b * k, pick(['#6f9a3c', '#86a94a', '#5d8a38']), .5 + random() * .5, 7, .07, 1); } for (const t of [.6, 2.2, 3.6, 5.2]) y.bed(x + sin(t) * a * 1.26, z + cos(t) * b * 1.3, t, 2); }
  for (const [x, z, s] of PALMS) { palm(m, g, random, x, z, s, pick); drum(x, z, .28 * s, 5); }

  // ---- 村門：兩座土塔、木樑、彩旗；兩邊短牆
  const T = GATE, half = 6.1; m.group(T.x, g(T.x, T.z), T.z, T.turn, () => {
    for (const s of [1, -1]) m.group(s * half, 0, 0, 0, () => { ring(m, rounded(3, 3, .4), [[-.6, .42], [1, .3], [3.4, .08], [5.2, -.05], [5.7, -.05], [5.8, -.2], [5.7, -.4], [5.1, -.4]], CLAY[1], { surf:PLASTER, extra:99, wob:.06, seed:s }); m.add(new THREE.PlaneGeometry(2.6, 2.6).rotateX(-PI / 2), CLAY[1], { surf:PLASTER, extra:99, y:5.15 }); for (const a of [1, -1]) for (const b of [1, -1]) m.box(a * 1.15, 5.95, b * 1.15, .6, .6, .6, CLAY[1], { surf:PLASTER, extra:99 }); for (const e of [1, -1]) m.sheet(3, 5, (u, v) => [(u - .5) * 1.1, 1.9 + v * 2.5 - (v === 0 ? .25 * (1 - abs(u * 2 - 1)) : 0), e * (1.68 - .05 * v) + .02 * sin(u * 9), u, v * 2], e * s > 0 ? RUST : TEAL, { surf:CLOTH, extra:.01, flip:e < 0 }); for (const e of [1, -1]) m.box(0, 3.2, e * 1.73, .5, .5, .03, SUN, { surf:CLOTH, rz:PI / 4 }); m.rod([-s * 1.5, 3.2, 1.2], [-s * 2.1, 3.2, 1.2], .06, .06, IRON, { surf:METAL }); lantern(m, -s * 2, 2.92, 1.2); });
    for (const yy of [4.55, 5]) m.rod([-half, yy, 0], [half, yy, 0], .34, 0, '#7a5634', { round:8 }); for (let i = 0; i < 9; i++) m.rod([-4.2 + i * 1.05, 5.12, -.75], [-4.2 + i * 1.05, 5.12, .75], .13, 0, PALE, { round:5 }); for (let i = 0; i < 10; i++) { const x = -4.05 + i * .9; m.sheet(1, 2, (u, v) => [x + (u - .5) * .6 * v, 3.75 + v * .72, .02 + .06 * sin(u * 3), u, v], [RUST, SUN, TEAL, WHITE, INDIGO][i % 5], { surf:CLOTH, extra:q => .05 * (1 - q) }); }
  });
  for (const s of [1, -1]) { const p = spot(T, s * half, 0); box(...p, 3.5, 3.5, 5.2, T.turn); const q = spot(T, s * (half - 2), 1.2); lamps.push([q[0], 2.92, q[1], 7]); }
  const low = (points, h = 1.5, hex = CLAY[0]) => { for (let i = 1; i < points.length; i++) { const [ax, az] = points[i - 1], [bx, bz] = points[i], l = hypot(bx - ax, bz - az), n = max(1, Math.ceil(l / 2)), nx = -(bz - az) / l, nz = (bx - ax) / l, turn = atan2(-(bz - az), bx - ax); m.sheet(n, 6, (u, v) => { const [o, k] = [[.3, -.4], [.24, h * .5], [.2, h - .1], [0, h + .06], [-.2, h - .1], [-.24, h * .5], [-.3, -.4]][Math.round(v * 6)], x = ax + (bx - ax) * u, z = az + (bz - az) * u; return [x + nx * o, g(x, z) + k + (k > 1 ? .07 * sin(u * l * 1.3 + ax) : 0), z + nz * o, u * l, v * 3]; }, hex, { surf:PLASTER, extra:99 }); for (const [x, z] of i === 1 ? [[ax, az], [bx, bz]] : [[bx, bz]]) m.group(x, g(x, z), z, turn, () => ring(m, rounded(.75, .75, .2), [[-.4, .05], [h + .1, 0], [h + .28, -.1], [h + .32, -.34]], hex, { surf:PLASTER, extra:99, wob:.02 })); const parts = Math.ceil(l / 8); for (let k = 0; k < parts; k++) { const t = (k + .5) / parts; box(ax + (bx - ax) * t, az + (bz - az) * t, l / parts + .1, .5, h, turn); } } };
  for (const s of [1, -1]) low([spot(T, s * (half + 1.7), 0), spot(T, s * (half + 9), 1.4), spot(T, s * (half + 17), 5)], 2.1, CLAY[1]);
  for (const line of YARDS) low(line, 1.45, pick(CLAY));

  // ---- 守衛屋、崗位、武器架
  m.group(GUARD.x, 0, GUARD.z, GUARD.turn, () => { const { w, d, h } = GUARD; clayWall(m, w, d, h, CLAY[2], 44); m.box(.6, 1.05, d / 2 + .15, 1.2, 2.1, .1, INDIGO, { along:1 }); m.beam(.6, 2.2, d / 2 + .16, 1.7, .2, .24, DARK); pane(m, -1.2, 1.7, d / 2 + .14, .7, .8, INDIGO, random, false); for (const a of [1, -1]) for (const b of [1, -1]) m.rod([a * 1.9, h, b * 1.9], [a * 1.7, h + 2.7, b * 1.7], .14, .14, PALE); for (const s of [1, -1]) m.sheet(6, 4, (u, v) => { const x = (u - .5) * 4.6; return [x, h + 2.55 + v * .9 - .15 * sin(v * PI), s * 2.3 * (1 - v), x, v * 2]; }, INDIGO, { surf:CLOTH, extra:.012, flip:s < 0 }); m.lathe(1.2, h, .8, [[.35, 0], [.2, .1], [.12, .7], [.4, .95], [.34, .97], [.1, .8]], IRON, 9, { surf:METAL }); m.add(new THREE.IcosahedronGeometry(.26, 0), '#ff7a2c', { x:1.2, y:h + 1.02, z:.8, glow:-4 }); });
  box(GUARD.x, GUARD.z, GUARD.w + .2, GUARD.d + .2, GUARD.h, GUARD.turn); { const p = spot(GUARD, 1.2, .8); lamps.push([p[0], 4.1, p[1], 7]); const r = spot(GUARD, 3.6, 3.2); m.group(r[0], g(...r), r[1], GUARD.turn, () => { for (const s of [1, -1]) m.beam(s * .8, .6, 0, .1, 1.2, .1, OAK); m.beam(0, 1.15, 0, 1.8, .1, .12, OAK); m.beam(0, .3, .15, 1.8, .08, .12, OAK); for (let i = 0; i < 4; i++) { const x = -.6 + i * .4; m.rod([x, .05, .3], [x, 2.35, -.12], .045, .045, PALE, { round:5 }); m.add(new THREE.ConeGeometry(.06, .32, 4), '#c3ccd2', { surf:METAL, x, y:2.5, z:-.15 }); } m.add(new THREE.CylinderGeometry(.42, .42, .06, 16).rotateX(PI / 2 - .2), INDIGO, { surf:PLASTER, extra:99, x:1.35, y:.45, z:.1 }); m.add(new THREE.SphereGeometry(.12, 8, 6), '#d3a045', { surf:METAL, x:1.35, y:.45, z:.15 }); }); box(...r, 1.9, .5, 1.3, GUARD.turn); }

  // ---- 廣場市集：地毯攤、陶器、染布
  m.group(-7.5, 0, 8.4, 1, () => { m.box(0, .05, 0, 2.6, .05, 1.8, INDIGO, { surf:CLOTH }); m.box(0, .08, 0, 2.2, .02, 1.4, SUN, { surf:CLOTH }); for (let i = 0; i < 8; i++) jar(m, -.9 + i % 4 * .6, .09, -.4 + (i >> 2) * .75, .42 + random() * .25, pick(['#b5683f', '#c98a55', TEAL, '#d9b27c'])); });
  m.group(12.6, 0, 1.6, -1.2, () => { m.box(0, .8, 0, 2.6, .08, 1, PALE); for (const s of [1, -1]) for (const e of [1, -1]) m.beam(s * 1.2, .4, e * .4, .09, .8, .09, OAK); for (let i = 0; i < 5; i++) { m.lathe(-1 + i * .5, .84, 0, [[.001, 0], [.2, .01], [.23, .12], [.2, .13]], '#c9a468', 9, { surf:THATCH }); m.add(new THREE.ConeGeometry(.18, .2, 9), ['#c1502e', '#dfa43a', '#7d4a2c', '#8f9b3f', '#e8d9b0'][i], { surf:SOIL, x:-1 + i * .5, y:1.05 }); } }); box(12.6, 1.6, 2.6, 1, .9, -1.2);
  for (const [x, z] of [[-5.4, -4.6], [9.4, -7.2], [10.4, -7], [14.2, 11.6], [-10.6, 9.6], [-18, -6], [0, 20.4], [-12.6, -13.6], [20, 2.4], [32.8, -30], [18.6, 21.8]]) pot(x, z, .8 + random() * .45);
  for (const [x, z, a] of [[8, -2.2, 2.4], [-7.4, -3.4, .8], [-5.6, 12.6, 1], [15.4, 5, -2], [-24, -13, 1.4], [-19.6, 21, 1], [12.8, 33, -1.6], [30, -9, 2]]) y.post(x, z, a, PALE); y.trough(-24.4, -8.4, 1.7, 2.6); y.bench(-3.4, 12.8, 2.8); y.bench(9.6, 9, -2.2);
  y.washing([33, 27.6], [36.6, 31.6], [RUST, TEAL, SUN, INDIGO]); y.washing([-11.4, 52.6], [-5, 54.6], [INDIGO, SUN, WHITE, RUST]); y.washing([-42, -25.4], [-39, -30], [TEAL, WHITE, RUST]);
  // 棗椰樹蔭下的菜田，有水溝
  for (const f of PLOTS) { y.rows(f, 1.3, (x, z, i) => i % 2 ? y.pumpkin(x, z) : (y.tuft(x, z, '#7f9e45', .5, 7, .09), .6)); const a = f.w / 2 + .5, b = f.d / 2 + .5; y.fence([[f.x + a, f.z - 1], [f.x + a, f.z - b], [f.x - a, f.z - b], [f.x - a, f.z + b], [f.x + a, f.z + b], [f.x + a, f.z + 1]], .8); }
  // 龍舌蘭、乾草和石塊，向外漸疏
  for (let i = 0; i < 210; i++) { const a = random() * 6.3, r = 20 + random() * 64, x = sin(a) * r, z = cos(a) * r, k = paint(x, z); if (k && (k[0] > .2 || k[1] > .1 || k[2] > .1)) continue; const q = i % 7; if (q === 0) { for (let j = 0; j < 13; j++) leaf(m, x, g(x, z), z, .62, .15, j * 2.4, .35 + (j % 4) * .28, pick(['#7f9c78', '#8fae86']), { extra:0 }); } else if (q < 5) y.tuft(x, z, pick(dry), .42, 8, .05, .8); else for (let j = 0; j < 3; j++) { const s = .16 + random() * .3; m.add(new THREE.IcosahedronGeometry(s, 0).scale(1.3, .7, 1), pick(['#c2a071', '#ad8b60', '#d0b083']), { surf:STONE, tone:.2, x:x + (random() - .5) * 1.4, y:g(x, z) + s * .2, z:z + (random() - .5) * 1.4, ry:random() * 3 }); } }
  // 城外汲水棚面向商道，陶壺放在棚後，前面留給牲口喝水。
  const shade = { x:55, z:-37, turn:T.turn + PI / 2 };
  m.group(shade.x, g(shade.x, shade.z), shade.z, shade.turn, () => {
    awning(m, 0, -1, 4, 2, 2.85, TEAL);
    for (const s of [-1, 1]) {
      m.rod([s * 2, -.22, -1], [s * 2, 2.92, -1], .12, .10, OAK, { round:6 });
      m.rod([s * 2, 1.9, -1], [s * 2, 2.55, .16], .07, .07, OAK);
      m.rod([s * 2, -.24, 1], [s * 2, .24, 1], .17, .14, ROCK, { surf:STONE, round:6 });
    }
    m.beam(0, 2.82, -1, 4.3, .11, .13, OAK);
    m.beam(0, 2.34, 1, 4.25, .09, .11, PALE);
    lantern(m, 1.63, 2.04, 1);
  });
  for (const s of [-1, 1]) for (const t of [-1, 1]) drum(...spot(shade, s * 2, t), .14, t < 0 ? 2.9 : 2.36);
  const [lx, lz] = spot(shade, 1.63, 1); lamps.push([lx, 2.04, lz, 6]);
  y.trough(...spot(shade, 0, .72), shade.turn, 2.65);
  for (const [u, k, dye] of [[-1.4, 1.15, RUST], [-.5, 1.42, TEAL], [.36, .85, CLAY[2]]]) pot(...spot(shade, u, -.52), k, dye);
  // 地毯攤的陶罐不可穿過。
  box(-7.5, 8.4, 2.35, 1.45, .68, 1);
  return { ...y, tops:[] };
}

// ---- 可進入的土屋。座標以屋中心為準，門在 +Z
export const HOME = HOUSES.find(h => h.home), ROOM = { w:HOME.w - .7, d:HOME.d - .7, h:3, lights:[[-3.9, .9, -2.6, '#ff8a3c', 12, 9], [0, 2, 0, '#ffb060', 8, 9], [3.4, 1.6, -1.6, '#ffb466', 4, 6]] };
export const OPEN = [[0, 1.2, 4], [3.8, 1.6, 4], [-3.8, 1.6, 4], [5.4, 1.6, 0], [-5.4, 1.6, 0]];
export function inside(m, random, fire) {
  const X = ROOM.w / 2, Z = ROOM.d / 2, H = 2.98, solids = [], block = (x, z, w, d, h, turn = 0) => solids.push({ x, z, w, d, turn, y1:h }), wall = { surf:PLASTER, tone:0 }, CL = '#ecd0a2', pick = l => l[Math.floor(random() * l.length)];
  m.box(0, .02, 0, X * 2 + .5, .05, Z * 2 + .5, '#c08a5c', { surf:0 }); for (let i = 0; i < 18; i++) for (let j = 0; j < 13; j++) m.box(-X + (i + .5) * X / 9, .048, -Z + (j + .5) * Z * 2 / 13, X / 9 - .025, .012, Z * 2 / 13 - .025, '#b9774c', { surf:0, tone:.3 });
  for (const s of [1, -1]) m.box(s * (X + .03), H / 2, 0, .06, H, Z * 2, CL, wall); m.box(0, H / 2, -Z - .03, X * 2, H, .06, CL, wall); for (const s of [1, -1]) m.box(s * (.65 + X) / 2, H / 2, Z + .03, X - .65, H, .06, CL, wall); m.box(0, 2.56, Z + .03, 1.3, .84, .06, CL, wall); for (const s of [1, -1]) m.box(s * .67, 1.07, Z + .25, .05, 2.14, .5, WHITE, wall); m.box(0, 2.13, Z + .25, 1.36, .05, .5, WHITE, wall);
  for (const s of [1, -1]) m.box(s * (X - .005), .5, 0, .02, 1, Z * 2, TEAL, wall); m.box(0, .5, -Z + .005, X * 2, 1, .02, TEAL, wall); m.box(0, H + .03, 0, X * 2 + .2, .05, Z * 2 + .2, '#a5854b', { surf:THATCH }); for (let i = 0; i < 11; i++) m.rod([-X + .4 + i * (X * 2 - .8) / 10, H - .1, -Z], [-X + .4 + i * (X * 2 - .8) / 10, H - .1, Z], .17, 0, '#6d4a2c', { round:7 });
  m.group(.66, 0, Z - .02, -1.5, () => { m.box(-.62, 1.06, 0, 1.2, 2.06, .06, INDIGO, { along:1 }); for (let j = 0; j < 4; j++) m.box(-.62, .35 + j * .47, .04, .9, .34, .02, INDIGO, { tone:.4 }); }); block(.62, Z - .64, .12, 1.25, 2.1);
  const win = (x, z, ry) => m.group(x, 1.65, z, ry, () => { m.add(new THREE.PlaneGeometry(.9, 1), '#5e7078', { surf:GLAZE, glow:-.06, z:.02 }); for (let i = 0; i < 6; i++) { m.box(-.45 + i * .18, 0, .04, .03, 1, .03, OAK); m.box(0, -.5 + i * .2, .045, .9, .03, .03, OAK); } for (const s of [1, -1]) m.box(s * .53, 0, .03, .16, 1.3, .1, WHITE, wall); for (const s of [1, -1]) m.box(0, s * .58, .04, 1.2, .16, .14, WHITE, wall); }); win(-3.7, Z, PI); win(3.7, Z, PI); win(X, 1, -PI / 2); win(-X, 1, PI / 2);
  // 土灶在西北角
  { const x = -3.9, z = -Z + .62; m.sheet(14, 7, (u, v) => { const a = (u - .5) * PI * 1.02, t = v * PI / 2, k = cos(t); return [x + sin(a) * k * 1.05, .06 + sin(t) * 1.35, z - .6 + cos(a) * k * 1.2, u * 3, v]; }, '#dcb583', { surf:PLASTER }); m.add(new THREE.CircleGeometry(.42, 14), '#2a1a12', { x, y:.52, z:z + .55, rx:-.2 }); m.add(new THREE.TorusGeometry(.45, .07, 6, 16), WHITE, { surf:PLASTER, x, y:.52, z:z + .55, rx:-.2 }); m.add(new THREE.CylinderGeometry(.2, .32, 1.7, 10), '#dcb583', { surf:PLASTER, x, y:2.1, z:z - .35 }); for (let i = 0; i < 8; i++) m.add(new THREE.IcosahedronGeometry(.05, 0), '#ff5a1c', { glow:2.4, x:x - .25 + i * .07, y:.24, z:z + .62 }); fire(x, .22, z + .64); m.box(x, .08, z + .95, 1.6, .06, .7, ROCK, { surf:STONE }); block(x, z - .05, 2.1, 1.4, 1.5); }
  // 矮桌、坐墊、地毯
  for (const [w, d, hex, y] of [[4.4, 3.4, RUST, .06], [4, 3, WHITE, .066], [3.8, 2.8, INDIGO, .072], [2.8, 1.9, SUN, .078], [2.5, 1.6, RUST, .084]]) m.box(.3, y, .2, w, .01, d, hex, { surf:CLOTH }); for (let i = 0; i < 9; i++) for (const s of [1, -1]) m.box(-1.3 + i * .4, .09, .2 + s * 1.15, .2, .008, .2, i % 2 ? SUN : WHITE, { surf:CLOTH, ry:PI / 4 });
  m.drum(.3, .40, .2, .78, .07, OAK, 8, .78, { surf:WOOD }); for (let i = 0; i < 4; i++) m.beam(.3 + sin(i * PI / 2 + .8) * .55, .24, .2 + cos(i * PI / 2 + .8) * .55, .09, .36, .09, DARK); block(.3, .2, 1.35, 1.35, .47); for (let i = 0; i < 5; i++) { const a = i * 1.257 + .4; m.add(new THREE.SphereGeometry(.34, 12, 7).scale(1, .32, 1), [TEAL, SUN, RUST, INDIGO, '#8f9b3f'][i], { surf:CLOTH, smooth:true, x:.3 + sin(a) * 1.35, y:.17, z:.2 + cos(a) * 1.25 }); }
  m.lathe(.3, .47, .2, [[.16, 0], [.2, .08], [.13, .2], [.05, .27], [.07, .33], [.01, .38]], '#d3a045', 12, { surf:METAL }); m.rod([.48, .56, .2], [.66, .7, .2], .04, .03, '#d3a045', { surf:METAL }); for (const [x, z] of [[-.1, 0], [.65, .5], [.1, .62]]) m.lathe(x, .47, z, [[.03, 0], [.05, .07], [.045, .07]], TEAL, 9, { surf:GLAZE }); m.lathe(.62, .47, -.22, [[.08, 0], [.2, .05], [.19, .06]], '#b5683f', 12); for (let i = 0; i < 9; i++) m.add(new THREE.IcosahedronGeometry(.04, 0), '#7a3f1f', { x:.62 + sin(i * 2.4) * .09, y:.54 + (i % 3) * .02, z:-.22 + cos(i * 2.4) * .09 });
  // 東牆的長榻和靠枕
  m.box(X - .55, .26, -.7, 1.1, .5, 4, CL, wall); m.box(X - .55, .55, -.7, 1.05, .12, 3.9, INDIGO, { surf:CLOTH }); for (let i = 0; i < 6; i++) m.add(new THREE.SphereGeometry(.3, 10, 7).scale(.5, .85, 1), [RUST, SUN, TEAL][i % 3], { surf:CLOTH, smooth:true, x:X - .2, y:.86, z:-2.4 + i * .66, rz:.2 }); block(X - .55, -.7, 1.1, 4, .62);
  // 北牆的壁龕和陶器
  for (let i = 0; i < 4; i++) { const x = -1.6 + i * 1.25; m.box(x, 1.55, -Z + .02, .86, 1.0, .03, '#a9713f', wall); m.add(new THREE.CircleGeometry(.43, 12, 0, PI), '#a9713f', { surf:PLASTER, x, y:2.05, z:-Z + .036 }); m.box(x, 1.02, -Z + .14, 1, .08, .3, WHITE, wall); jar(m, x - .18, 1.06, -Z + .16, .5 + random() * .2, pick(['#b5683f', TEAL, '#d9b27c'])); m.lathe(x + .2, 1.06, -Z + .16, [[.05, 0], [.1, .08], [.05, .2], [.065, .26]], pick([SUN, INDIGO, RUST]), 10); }
  for (const [x, z, k] of [[-X + .45, .1, 1.2], [-X + .5, -.7, .95], [-X + 1.05, -.2, .8], [2.9, -Z + .5, 1.1]]) { jar(m, x, .06, z, k, pick(['#b5683f', '#c98a55', '#a4532f'])); block(x, z, .55 * k, .55 * k, k); }
  // 織布機
  m.group(-X + .45, 0, 2.6, PI / 2, () => { for (const s of [1, -1]) m.beam(s * .75, 1, 0, .1, 2, .1, OAK); for (const y of [.35, 1.9]) m.rod([-.85, y, 0], [.85, y, 0], .1, 0, PALE, { round:7 }); for (let i = 0; i < 5; i++) m.box(0, .5 + i * .16, .02, 1.25, .15, .03, [RUST, SUN, TEAL, WHITE, INDIGO][i], { surf:CLOTH }); for (let i = 0; i < 20; i++) m.box(-.6 + i * .063, 1.55, .02, .012, .65, .012, WHITE, { surf:CLOTH }); }); block(-X + .45, 2.6, .35, 1.8, 2);
  // 吊燈：彩色玻璃
  for (const [x, z, y, hex] of [[0, 0, 2.05, '#ffcf80'], [1.1, .5, 2.3, '#7fe0d0'], [-.9, .5, 2.35, '#ff9a6a'], [3.4, -1.6, 2.1, '#ffcf80']]) { m.lathe(x, y - .17, z, [[.02, 0], [.12, .06], [.16, .17], [.1, .3], [.04, .34]], hex, 10, { glow:2.4 }); for (const k of [.05, .3]) m.add(new THREE.TorusGeometry(k < .1 ? .11 : .1, .014, 5, 12).rotateX(PI / 2), '#d3a045', { surf:METAL, x, y:y - .17 + k, z }); m.rod([x, y + .17, z], [x, H - .1, z], .015, .015, IRON, { surf:METAL }); }
  m.box(X - .03, 2.1, -2.6, .02, 1.3, 1.6, RUST, { surf:CLOTH }); for (let i = 0; i < 4; i++) m.box(X - .045, 2.1, -3.1 + i * .34, .02, .24, .24, i % 2 ? SUN : TEAL, { surf:CLOTH, rx:PI / 4 });
  return solids;
}

export function distant(m, g) {
  const P = { surf:PLASTER, extra:99, tone:0 };
  for (const h of [...HOUSES, { ...GUARD, clay:2, trim:INDIGO }]) m.group(h.x, 0, h.z, h.turn, () => { m.box(0, h.h / 2, 0, h.w + .1, h.h + .8, h.d + .1, CLAY[h.clay], P); if (h.top) { const [x, z, a, b, t] = h.top; m.box(x, h.h + t / 2 + .2, z, a, t + .4, b, CLAY[(h.clay + 1) % 4], P); } if (h.dome) m.add(new THREE.SphereGeometry(h.dome[2], 10, 4, 0, PI * 2, 0, PI / 2), WHITE, { ...P, smooth:true, x:h.dome[0], y:h.h + .4, z:h.dome[1] }); m.box(0, 1.05, h.d / 2 + .08, 1.3, 2.1, .1, h.trim); for (const s of [1, -1]) m.add(new THREE.PlaneGeometry(1, 1.1), '#1c2a30', { surf:GLAZE, glow:-1.1, x:s * h.w * .34, y:1.6, z:h.d / 2 + .12 }); if (h.awn) m.add(new THREE.PlaneGeometry(4.4, 2.5).rotateX(-1.35), h.awn, { surf:CLOTH, x:0, y:2.7, z:h.d / 2 + 1.3 }); });
  m.group(TOWER.x, 0, TOWER.z, TOWER.turn, () => { const w = TOWER.w; m.box(0, 1.7, 0, w + 1.7, 4.2, w + 1.7, CLAY[2], P); m.box(0, 10, 0, w, 14.2, w, CLAY[1], P); m.box(0, 17.1, 0, w + .2, .45, w + .2, TEAL, P); m.box(0, 19.4, 0, w - .8, 4.6, w - .8, '#3b2a20', P); for (let q = 0; q < 4; q++) m.group(0, 0, 0, q * PI / 2, () => { for (let i = 0; i < 6; i++) m.box(-w / 2 + .3 + i * (w - .6) / 5, 19.4, w / 2 - .3, i % 5 ? .28 : .5, 4.6, .5, CLAY[1], P); m.box(0, 13.6, w / 2, .9, .9, .1, TEAL, { ...P, rz:PI / 4 }); }); m.box(0, 21.6, 0, w + .2, .3, w + .2, WHITE, P); m.add(new THREE.SphereGeometry(1.6, 9, 4, 0, PI * 2, 0, PI / 2), WHITE, { ...P, smooth:true, y:21.8 }); });
  m.group(GATE.x, g(GATE.x, GATE.z), GATE.z, GATE.turn, () => { for (const s of [1, -1]) m.box(s * 6.1, 2.7, 0, 3.2, 6.2, 3.2, CLAY[1], P); m.box(0, 4.8, 0, 12, .8, .4, '#7a5634'); });
  m.sheet(16, 1, (u, v) => { const t = u * PI * 2, k = 1.1 * (1 - v); return [POOL.x + sin(t) * POOL.a * k, .3, POOL.z + cos(t) * POOL.b * k, u, v]; }, '#2f8d92', { surf:GLAZE });
  for (const [x, z, s] of PALMS) { const y = g(x, z), H = 6 * s; m.rod([x, y, z], [x, y + H, z], .36 * s, 0, '#79583a', { round:4 }); for (let i = 0; i < 7; i++) { const a = i * .9, c = cos(a), e = sin(a), L = 2.4 * s; m.sheet(2, 1, (u, v) => [x + e * L * u + c * (v - .5) * .9 * (1 - u * .7), y + H + .5 * s * sin(u * 2.6) - 1.5 * s * u * u, z + c * L * u - e * (v - .5) * .9 * (1 - u * .7), u, v], '#5f8f35', { surf:LEAF, smooth:true }); } }
  m.group(WELL[0], 0, WELL[1], .3, () => { m.drum(0, 0, 0, 1.6, .9, CLAY[3], 8, 1.6, P); for (const [x, z, hex] of [[-3, -3, SUN], [4, 4, RUST], [0, 5, TEAL]]) m.add(new THREE.PlaneGeometry(5.4, 4).rotateX(-PI / 2), hex, { surf:CLOTH, x, y:3.5, z, rx:.12 }); });
}
function streamer(m) {
  m.rod([0, 24, 0], [0, 27.7, 0], .11, .11, PALE);
  m.sheet(9, 2, (u, v) => [u * 5.3, 26.4 + (v - .5) * 1.8 * (1 - u * .72) - .5 * sin(u * 3), .46 * sin(u * 7), v, u], RUST, { surf:CLOTH, extra:u => .24 * u });
}

// 商道的染場和陶窯。里程從岔路起算，正值在道路右側。只在路旁載入細節。
export function approach(kit, mat, g) {
  const road = route(kit.plan.roads.raizel), meshes = [], solids = [], depth = shadowSkin();
  const at = (s, d) => {
    const p = road.at(s, Math.sign(d), abs(d));
    return { x:p.x - AT[0], z:p.z - AT[1], turn:toRoad(p) };
  };
  for (let i = 0; i < 4; i++) {
    const random = kit.randomizer(3718 + i), m = maker(random), yard = yardKit(m, g, random);
    const inBand = s => Math.floor(s / 110) === i;
    if (!i) dyer(m, g, yard, at(73, -9.3));
    if (i === 2) kiln(m, g, yard, at(246, 10.7));
    // 風泵下的椰棗園，向村門漸密。留出灌溉道和路牌。
    for (const [s, d, k] of [[170, 16, .9], [172, 19, 1.15], [178, 21, .72], [193, 13, .83], [195, 17, 1.3], [198, 20, 1.08], [282, -13, .85], [287, -16, 1.19], [290, -13, .92], [302, -18, .7], [357, -10, 1.22], [359, -14, .89], [364, -12, .69], [384, 8, 1.27], [389, 11, .88], [396, 6.8, 1.05], [406, -9, 1.18], [409, -13, .84]]) {
      if (!inBand(s)) continue;
      const { x, z } = at(s, d);
      palm(m, g, random, x, z, k, yard.pick, true); yard.drum(x, z, .26 * k, 5 * k);
    }
    // 風泵的下游種瓜菜。壟頂跟隨坡度，讓壟溝留在沙地裡。
    for (const [s, d, length, count] of [[181, -9.2, 13, 5], [315, 9.4, 14, 6], [330, -9.1, 17, 7], [354, 9.5, 13, 5]]) {
      if (!inBand(s)) continue;
      for (let row = 0; row < count; row++) {
        const off = d + Math.sign(d) * row * 1.24;
        m.sheet(4, length, (u, v) => {
          const { x, z } = at(s + v * length, off + (u - .5) * 1.2);
          return [x, g(x, z) - .04 + .25 * sin(u * PI) * min(1, min(v, 1 - v) * length), z, x, z];
        }, '#97653a', { surf:SOIL });
        for (let j = .75; j < length - .4; j += .86 + .26 * random()) {
          const { x, z } = at(s + j, off + .14 * (random() - .5));
          if (row % 3 === 0) yard.pumpkin(x, z);
          else yard.tuft(x, z, yard.pick(['#63802c', '#729b39', '#839634']), .72 + .39 * random(), 13, .19, .55);
        }
      }
    }
    // 田埂以扁石壓邊，端點往田裡收。小塊碎石留在靠車道的一面。
    for (const [s, d, n, bend] of [[45, 6, 30, .72], [83, -5.8, 18, .33], [104, 7, 22, .51], [151, -6, 27, .14], [174, 6.5, 24, .1], [196, -8, 23, .22], [238, 6, 16, .46], [265, -7.5, 23, .44], [369, -6, 24, .32], [390, 5.4, 24, .16]]) {
      if (!inBand(s)) continue;
      for (let j = 0; j < n; j++) {
        const { x, z, turn } = at(s + j * .72, d + Math.sign(d) * (bend * max(0, j - n + 7) + .3 * sin(j * .4)));
        const h = .19 + .18 * random();
        m.add(ledge, yard.pick(['#bf8860', '#bc986f', '#a77953', '#d7ad7e']), { x, z, y:g(x, z) + h - .34, ry:turn + random() * .77, rz:random() * .42, tone:.12 });
        if (j % 3 !== 0) continue;
        const p = at(s + j * .72, d - Math.sign(d) * (.52 + random()));
        m.fine(() => m.add(chip, ROCK, { ...p, y:g(p.x, p.z), ry:random() * PI }));
      }
    }
    // 只讓少數植叢抽穗。高穗在根叢中央，兩旁矮株錯落，叢與叢之間保留空段。
    const blooms = new Map([[56, 5], [117, 4], [138, 3], [202, 6], [277, 4], [353, 3], [383, 5]]);
    for (const [s, d, h] of [
      [43, -5, .68], [48, 5.2, .9], [56, 7.8, 1.38], [61, -5.6, 1], [77, -5, .78], [88, 5.3, 1.4], [99, -6, .85],
      [107, 5.4, 1.12], [117, -6.1, 1.45], [128, 6, .86], [138, -6, .94], [153, -5, 1.3], [162, 5.4, .92], [170, -6.7, .75], [179, 5.6, 1.2], [188, -5, 1.1], [202, -7, 1.46],
      [214, 6.2, .85], [226, -6.4, 1.1], [233, 5, .94], [249, -6, 1.26], [256, 5, 1.13], [263, -5.7, .85], [277, 6.1, 1.33], [287, -5.1, .92], [299, 5.5, 1], [312, -5, 1.2], [324, 6, .85],
      [334, -5.8, 1.31], [341, 5.2, .91], [353, -5.1, 1.18], [365, 6, 1.38], [370, -5, .78], [383, -6.4, 1.26], [391, 4.9, 1.1], [399, -5, .69], [408, 5.4, .97], [412, -5.2, 1.24], [418, 4.6, .7], [437, -5, .82],
    ]) {
      if (!inBand(s)) continue;
      const count = blooms.get(s) ?? 0;
      for (let j = 0; j < 12; j++) {
        const spike = j < count, a = j * 2.4 + s, r = Math.sqrt(j) * (spike ? .37 + random() * .27 : .65 + random() * .52);
        const p = at(s + cos(a) * r * 1.75, Math.sign(d) * max(3.65, abs(d) + sin(a) * r));
        const k = h * (!j ? 1 : spike ? .54 + random() * .37 : .26 + random() * .54);
        if (!spike && j && j % 3 === 0) yard.tuft(p.x, p.z, s > 270 ? '#cba357' : '#949536', .78 * k, 16, .07, .68);
        else rosette(m, p.x, g(p.x, p.z), p.z, random, k, s < 165, spike, s % 3);
      }
    }
    solids.push(...yard.solids);
    const mesh = new THREE.Mesh(m.finish(), mat);
    mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = depth; mesh.name = 'raizel-road-' + i;
    mesh.geometry.computeBoundingSphere(); meshes.push(mesh);
  }
  function update(x, z, y, town) {
    for (const mesh of meshes) {
      const geo = mesh.geometry, { center:c, radius } = geo.boundingSphere, d = hypot(x - c.x, z - c.z, y - c.y) - radius;
      const show = !town && d < 216, count = geo.userData.steps[d < 50 ? 2 : 1];
      if (mesh.visible !== show || geo.drawRange.count !== count) { mesh.visible = show; geo.setDrawRange(0, count); kit.refreshShadow(); }
    }
  }
  return { meshes, solids, update };
}
const ledge = new THREE.DodecahedronGeometry(1).scale(.53, .34, .37);
const chip = new THREE.IcosahedronGeometry(1).scale(.16, .108, .22);
const bud = new THREE.OctahedronGeometry(1).scale(.074, .145, .075);
function rosette(m, x, y, z, random, k, green, bloom, tone) {
  const hue = green ? ['#56792a', '#839838', '#9baf42'] : ['#34684e', '#60824b', '#90a352'];
  for (let j = 0; j < 17; j++) {
    const a = j * 2.4 + random() * .3;
    leaf(m, x, y - .025, z, k * (.79 + random() * .47), k * (.20 + random() * .14), a, .22 + j * .069, hue[j % 3], { extra:.018 });
  }
  if (!bloom) return;
  const h = k * (1.18 + random() * .63);
  m.rod([x, y, z], [x + .16, y + h, z], .046, .045, '#818031', { surf:LEAF });
  for (let j = 0; j < 13; j++) {
    const a = j * 2.4, r = .13 - .009 * j;
    m.add(bud, j > 8 ? ['#ffdc73', WHITE, SUN][tone] : ['#e59426', '#ebba50', '#d6411e'][tone], { x:x + .16 + sin(a) * r, y:y + h - .43 + .042 * j, z:z + cos(a) * r, ry:a, rx:.64, surf:LEAF });
  }
}

// 長布掛在雙柱間，下襬保留原布色。染缸獨立碰撞，布下可通過。
function dyer(m, g, yard, p) {
  p.turn -= .48;
  const y = g(p.x, p.z);
  m.group(p.x, y, p.z, p.turn, () => {
    for (const x of [-5, 0, 5]) {
      const [a, b] = yard.spot(p, x, 0);
      m.beam(x, 2.1, 0, .21, 5.4, .21, DARK);
      m.drum(x, -.45, 0, .45, .95, ROCK, 8, .31, { surf:STONE });
      for (const q of [-1, 1]) m.rod([x, 3.3, 0], [x + q * .78, 4.4, 0], .12, .14, OAK);
      yard.drum(a, b, .32, 4.8);
    }
    m.beam(0, 4.4, 0, 12, .19, .2, PALE);
    for (let i = 0; i < 6; i++) {
      const x = (i % 3 - 1) * 1.42 + (i < 3 ? -2.5 : 2.5), h = 2.12 + .21 * sin(i * 4);
      for (const [a, b, c] of [[0, .81, [INDIGO, TEAL, TEAL, RUST, SUN, RUST][i]], [.81, .86, WHITE], [.86, .93, INDIGO], [.93, 1, WHITE]]) {
        m.sheet(9, 4, (u, v) => {
          const t = b - v * (b - a);
          return [x + (u - .5) * 1.26 + t * t * .28, 4.49 - h * t - .1 * t * sin(PI * u), .12 + .13 * sin(u * 10 + t + i) * t + t * t * .78, u, t];
        }, c, { surf:CLOTH, extra:t => .16 * t });
      }
    }
  });
  for (const [u, v, c] of [[-3.7, 1.45, INDIGO], [-2.2, 1.8, TEAL], [3.7, 1.45, RUST]]) {
    const [x, z] = yard.spot(p, u, v), b = g(x, z);
    m.lathe(x, b, z, [[.48, -.2], [.57, .34], [.64, .84], [.68, .9], [.55, .95], [.51, .66]], '#ae6842', 14, { surf:PLASTER, extra:99 });
    m.drum(x, b + .79, z, .55, .02, c, 14, .55, { surf:GLAZE }); yard.drum(x, z, .62, .95);
    m.rod([x, b + .78, z], [x + .45, b + 1.47, z + .23], .064, .064, PALE);
    m.drum(x, b + .45, z, .608, .075, DARK, 14, .617, { surf:WOOD });
  }
}

// 西南風乾燥。陶窯建在聚落外，窯門旁擺放剛出窯的水罐。
function kiln(m, g, yard, p) {
  p.turn += .55;
  const y = g(p.x, p.z), clay = { surf:PLASTER, extra:99 };
  m.group(p.x, y, p.z, p.turn, () => {
    m.lathe(0, 0, 0, [[2.6, -.5], [2.55, .62], [2.33, 2.1], [1.95, 3.06], [1.32, 3.8], [.73, 4.14], [.62, 5.5], [.74, 5.64], [.73, 5.84], [.48, 5.84], [.44, 5.3]], '#be6940', 22, clay);
    m.drum(0, -.45, 0, 2.79, 1.16, '#9f7754', 18, 2.62, { surf:STONE });
    m.drum(0, 2.14, 0, 2.37, .18, WHITE, 22, 2.3, clay);
    m.drum(0, 4.22, 0, .82, .15, DARK, 18, .82, clay);
    m.box(0, .42, 2.74, 1.62, 1.41, .78, CLAY[2], clay);
    m.box(0, .44, 3.14, 1.12, 1.14, .04, '#2c1914');
    m.add(new THREE.CircleGeometry(.56, 14, 0, PI), '#2c1914', { y:1, z:3.16 });
    // 封窯鐵門，避免看成可進入的屋門。
    for (let j = -3; j <= 3; j++) {
      const x = j * .145, h = 1 + Math.sqrt(.275 - x * x);
      m.box(x, h / 2, 3.17, .134, h, .04, j % 2 ? '#43383a' : '#534442', { surf:METAL });
    }
    for (const y of [.32, .98]) {
      m.box(0, y, 3.21, 1.18, .096, .06, IRON, { surf:METAL });
      for (const x of [-.45, .45]) m.box(x, y, 3.26, .075, .075, .05, ROCK, { surf:METAL });
    }
    m.box(.21, .65, 3.24, .44, .075, .12, '#b98449', { surf:METAL, rz:.15 });
    for (let j = 0; j < 11; j++) {
      const a = (j + .5) * PI / 11;
      m.box(.72 * cos(a), 1 + .72 * sin(a), 2.69, .35, .207, 1.03, j % 3 ? CLAY[0] : ROCK, { ...clay, rz:a });
    }
    for (let j = 0; j < 10; j++) {
      const a = j * PI / 5;
      m.box(2.11 * sin(a), 2.67, 2.11 * cos(a), .23, .4, .08, '#4b291d', { ry:a, rx:-.38 });
    }
  });
  yard.drum(p.x, p.z, 2.61, 3.35); yard.drum(p.x, p.z, .75, 5.84, 3.35);
  yard.box(...yard.spot(p, 0, 2.73), 1.7, .95, 1.79, p.turn);
  for (const [u, v, k] of [[3.1, 1.8, 1.65], [3.7, .92, 1.1], [3.9, 2.3, .86], [-2.2, 2.5, 1.3], [-3, 2.3, 1], [-2.9, 3.1, .7]]) {
    const [x, z] = yard.spot(p, u, v);
    jar(m, x, g(x, z), z, k, k > 1 ? RUST : CLAY[0]); yard.drum(x, z, .32 * k, k);
  }
}
