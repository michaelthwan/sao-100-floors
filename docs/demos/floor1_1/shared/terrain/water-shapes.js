// 水邊景物的造型。原點在岸上，+Z 朝水；標明「世界高度」的以 y 0 為樓層基準。
import * as THREE from 'three';
import { C } from '../routes/wayside-kit.js';

const { sin, cos, PI, min, max, abs, sqrt } = Math, TAU = PI * 2;
const place = (x, y, z, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);

export function lamp(p, x, y, z, k = 1) {
  p.turned(C.iron, [[.15 * k, 0], [.15 * k, .03], [.1 * k, .06]], 6, x, y, z);
  p.turned(C.glow, [[.09 * k, .05], [.12 * k, .28 * k]], 6, x, y, z, { glow:1 });
  if (p.fine) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.beam(C.iron, x + .11 * k * sin(a), y + .17 * k, z + .11 * k * cos(a), .016, .25 * k, .016); }
  p.turned(C.iron, [[.19 * k, .28 * k], [.07 * k, .42 * k], [0, .5 * k]], 6, x, y, z);
}
// 彎曲的長葉，合成一個幾何
function blades(p, list, hex, more = {}) {
  const v = [], n = [];
  for (const [x, z, h, a, bow, w] of list) {
    const dx = sin(a), dz = cos(a), sx = dz * w, sz = -dx * w, seg = p.fine ? 3 : 1;
    const at = t => [x + dx * bow * t * t, h * t * (1 - .12 * bow * t), z + dz * bow * t * t];
    for (let i = 0; i < seg; i++) {
      const a0 = at(i / seg), a1 = at((i + 1) / seg), w0 = 1 - (i / seg) ** 2 * .7, w1 = i === seg - 1 ? 0 : 1 - ((i + 1) / seg) ** 2 * .7;
      const A = [a0[0] - sx * w0, a0[1], a0[2] - sz * w0], B = [a0[0] + sx * w0, a0[1], a0[2] + sz * w0], D = [a1[0] + sx * w1, a1[1], a1[2] + sz * w1], E = [a1[0] - sx * w1, a1[1], a1[2] - sz * w1];
      v.push(...A, ...B, ...D); if (w1) v.push(...A, ...D, ...E);
    }
  }
  for (let i = 0; i < v.length / 3; i++) n.push(0, 1, .25);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  p.add(g, hex, 0, 0, 0, { surf:3, sway:(x, y) => max(0, y) ** 1.5 * .035, ...more });
}
// 蘆葦叢。長約 5 公尺，根在水下
export const reeds = style => p => {
  const { random, spread, fine } = p, groups = [[], [], []];
  const n = fine ? 74 : 26, lobes = Array.from({ length:4 }, () => [spread(-2.1, 2.1), spread(-.8, .8), spread(.6, 1)]);
  for (let i = 0; i < n; i++) { const [cx, cz, k] = lobes[i % 4], a = random() * TAU, r = sqrt(random()) * .85; groups[i % 3].push([cx + r * cos(a) * 1.3, cz + r * sin(a), k * spread(1.3, style === 1 ? 2.7 : 2.1), random() * TAU, spread(.12, .75), fine ? spread(.02, .038) : .075]); }
  ['#6f9a3f', '#8fae4e', '#4f7f38'].forEach((hex, i) => blades(p, groups[i], hex));
  for (let i = 0; i < (style === 2 ? 0 : fine ? 11 : 4); i++) {
    const [cx, cz, k] = lobes[i % 4], x = cx + spread(-.8, .8), z = cz + spread(-.6, .6), h = k * spread(1.9, 2.6), dx = spread(-.16, .16);
    if (style) { p.log('#7f9a4a', [x, 0, z], [x + dx, h, z], .012, .009, { sway:.05 }); p.turned('#6b4526', [[0, 0], [.035, .02], [.038, .22], [0, .25]], 6, x + dx, h - .2, z, { sway:.05 }); }
    else { p.log('#a59a5c', [x, 0, z], [x + dx, h, z], .012, .008, { sway:.05 }); p.leaves('#d6c48c', x + dx, h, z, .05, .14, .05, 9, .17, [.2, 1, .1], { sway:.06 }); }
  }
  // 靠岸一側較矮的莎草，根在岸土裡
  blades(p, Array.from({ length:fine ? 46 : 16 }, () => [spread(-2.4, 2.4), spread(-1.9, -.7), spread(1, 1.55), random() * TAU, spread(.25, .8), fine ? spread(.014, .026) : .06]), '#7fa544');
};
// 睡蓮。原點在水面
export const lilies = style => p => {
  const { random, spread, fine } = p, v = [], hub = Array.from({ length:3 }, () => [spread(-2, 2), spread(-1.8, 1.8)]), hexes = ['#4f8f3e', '#6fa548', '#3d7a3c'], sets = [[], [], []];
  for (let i = 0; i < 34; i++) {
    const h = hub[i % 3], a = random() * TAU, d = sqrt(random()) * 1.7, x = h[0] + d * cos(a), z = h[1] + d * sin(a), r = spread(.16, .44), t0 = random() * TAU, n = fine ? 9 : 5, y = .018 + .012 * random();
    if (!fine && i % 2) continue;
    for (let k = 0; k < n; k++) { const b = t0 + .25 + (TAU - .5) * k / n, c = t0 + .25 + (TAU - .5) * (k + 1) / n, e = (s, u) => [x + r * cos(u) * s, y + (fine ? .02 * sin(u * 3 + i) : 0), z + r * sin(u) * s]; sets[i % 3].push(...[x, y - .004, z], ...e(1, c), ...e(1, b)); }
  }
  sets.forEach((s, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); g.computeVertexNormals(); p.add(g, hexes[i], 0, 0, 0, { surf:3, up:.7 }); });
  for (let i = 0; i < (style ? 6 : 4); i++) {
    const h = hub[i % 3], x = h[0] + spread(-1.1, 1.1), z = h[1] + spread(-1.1, 1.1), hex = style ? '#f0b7cb' : '#f7f1e6';
    p.leaves(hex, x, .06, z, .02, .01, .02, 13, .17, [0, 1, 0], { up:.7, sway:0 }); p.turned('#f0c24a', [[.035, .05], [.045, .1], [0, .12]], 6, x, 0, z);
  }
};
// 岸石：一塊大石和幾塊小石
export const stones = style => p => {
  const { spread, fine } = p, hex = ['#cfc6b2', '#a9a395', '#bdb4a2'];
  const big = spread(.8, 1.5);
  p.rock(hex[style], 0, big * .12, 0, big * 1.5, big * .85, big * 1.15); p.rock(hex[(style + 1) % 3], big * .95, .1, .35, big * .8, big * .5, big * .7);
  for (let i = 0; i < (fine ? 9 : 4); i++) p.rock(hex[i % 3], spread(-2.4, 2.4), .02, spread(-1.2, 1.2), spread(.2, .55), spread(.16, .34), spread(.2, .5));
  if (style) p.leaves(C.leaf, -.9, .05, -.7, .7, .05, .4, 34, .26, [0, 1, 0], { sway:.02 });
};
// 小艇。原點在水面，船頭朝 +Z
export function boat(p) {
  const L = 4.3, W = .74, n = p.fine ? 12 : 6, m = 5, shell = t => { const e = abs(t * 2 - 1), f = t > .5 ? (1 - e ** 2.6) : 1 - .42 * e ** 2.2; return { z:(t - .5) * L, w:max(.03, W * f), top:.34 + .2 * e ** 2, keel:-.2 + .22 * e ** 3 }; };
  for (const inner of [0, 1]) {
    const strakes = Array.from({ length:m }, () => []);
    for (let i = 0; i < n; i++) for (const s of [1, -1]) for (let k = 0; k < m; k++) {
      const at = (q, j) => { const u = j / m, c = sin(u * PI / 2), h = 1 - cos(u * PI / 2), k2 = inner ? .92 : 1; return [s * q.w * c * k2, q.keel + (q.top - q.keel) * (h * .8 + u * .2) + (inner ? .05 * (1 - u) : 0), q.z * (inner ? .985 : 1)]; };
      const a = shell(i / n), b = shell((i + 1) / n), f = [at(a, k), at(b, k), at(b, k + 1), at(a, k + 1)]; strakes[k].push((s > 0) !== !!inner ? f : f.reverse());
    }
    strakes.forEach((f, k) => p.quads(inner ? C.wood : k === m - 1 ? '#3f7f8c' : k % 2 ? C.woodPale : '#c4a273', f, { surf:1, tint:.92 + .1 * (k % 2) }));
  }
  for (let i = 0; i < n; i++) for (const s of [1, -1]) { const a = shell(i / n), b = shell((i + 1) / n); p.log(C.woodDark, [s * a.w, a.top + .01, a.z], [s * b.w, b.top + .01, b.z], .035); }
  for (const z of [-1.25, 0, 1.05]) p.beam(C.woodPale, 0, .2, z, W * 1.75, .05, .26);
  p.beam(C.woodDark, 0, .2, -L / 2, .8, .42, .07);
  for (const s of [1, -1]) { p.log(C.woodPale, [s * .28, .3, -1.7], [s * .4, .36, 1.1], .025); p.beam(C.woodPale, s * .43, .37, 1.4, .16, .03, .62); }
  p.turned(C.rope, [[.16, 0], [.2, .04], [.16, .1], [.1, .1]], 9, .1, .0, 1.5);
}
// 棧橋。世界高度，由岸邊伸向水面，L 為長度
export const DECK = 1.56;
export const jetty = L => p => {
  const W = 2, y = DECK;
  if (p.fine) for (let z = -1.6; z < L; ) { const w = p.spread(.22, .32); p.beam([C.wood, C.woodPale, '#a88a66'][p.random() * 3 | 0], p.spread(-.04, .04), y - .035 + p.spread(-.008, .008), z + w / 2, W + p.spread(-.08, .12), .07, w - .02, { rx:0, ry:p.spread(-.012, .012), moss:.15 }); z += w; }
  else p.beam(C.wood, 0, y - .035, L / 2 - .8, W, .07, L + 1.6);
  for (const s of [1, -1]) {
    p.beam(C.woodDark, s * .8, y - .17, L / 2 - .8, .14, .2, L + 1.5);
    const n = Math.round(L / 2.6);
    for (let i = 0; i <= n; i++) { const z = .5 + (L - .7) * i / n; p.log(C.bark, [s * 1.04, -.6, z], [s * 1.04 + p.spread(-.03, .03), y + (i === n ? 1.35 : 1.02), z], .1, .085, { moss:.5 }); }
    p.log(C.woodPale, [s * 1.04, y + .92, .5], [s * 1.04, y + .92, L - .2], .042); p.log(C.rope, [s * 1.04, y + .5, .5], [s * 1.04, y + .5, L - .2], .022);
    p.log(C.woodDark, [-.9, .3 * s + .55, .5 + (L - .7)], [.9, .55 - .3 * s, .5 + (L - .7)], .05);
  }
  p.log(C.woodPale, [-1.04, y + .92, L - .2], [1.04, y + .92, L - .2], .042);
  p.beam(C.woodDark, 1.04, y + 1.62, L - .2, .07, .8, .07); p.beam(C.woodDark, .86, y + 1.95, L - .2, .42, .06, .06); lamp(p, .7, y + 1.44, L - .2);
  // 纜繩、水桶和釣竿
  p.turned(C.rope, [[.17, 0], [.24, .03], [.22, .12], [.12, .13]], 10, -.62, y, L - .9); p.turned(C.wood, [[.14, 0], [.17, .3], [.15, .3], [.13, .06], [0, .06]], 9, -.6, y, L - 3, { surf:1 });
  p.log(C.woodPale, [.9, y + .5, L - 2.6], [1.7, y + 2.5, L + .6], .02, .008);
  for (const s of [1, -1]) p.rock(C.stoneDark, s * 1.25, 1.35, -.4, .9, .8, .8);
};
// 漁屋。世界高度，地板 2.35，門廊朝 +Z
export const HUT = { w:5.4, d:4.4, floor:2.35, porch:1.9 };
export const hut = style => p => {
  const { w, d, floor:f, porch } = HUT, h = 2.35, ridge = f + h + (style ? 2.5 : 2.9), eave = f + h - .12, tile = style ? ['#5f7f8c', '#6c8d99', '#54727f'] : ['#c2a25c', '#b18f4b', '#cfb26f'];
  for (const x of [-w / 2 + .3, 0, w / 2 - .3]) for (const z of [-d / 2 + .3, d / 2 - .2, d / 2 + porch - .2]) { p.log(C.bark, [x, .2, z], [x, f, z], .15, .14, { moss:.6 }); p.stone(C.stoneDark, x, 1.72, z, .56, .44, .56, { moss:.8 }); }
  const Z = d / 2 + porch;
  if (p.fine) for (let z = -d / 2; z < Z - .1;) { const k = p.spread(.24, .34); p.beam(p.random() < .5 ? C.wood : C.woodPale, 0, f - .035, z + k / 2, w + .1, .07, k - .02); z += k; } else p.beam(C.wood, 0, f - .035, porch / 2, w, .07, d + porch);
  p.beam(C.woodDark, 0, f - .18, Z - .08, w + .1, .22, .12);
  // 直板牆，木板深淺不一
  const face = (n, W, put) => { for (let i = 0; i < n; i++) put((i + .5) / n * W - W / 2, W / n); };
  const tones = style ? ['#d8cdb4', '#cbbd9f', '#e2d8c0'] : ['#a77f55', '#b58c62', '#96704a'], pick = () => tones[p.random() * 3 | 0], nx = p.fine ? 18 : 3, nz = p.fine ? 14 : 3;
  for (const s of [1, -1]) {
    face(nx, w - .2, (x, k) => p.beam(pick(), x, f + h / 2, s * (d / 2 - .06), k - .012, h, .08)); face(nz, d - .2, (z, k) => p.beam(pick(), s * (w / 2 - .06), f + h / 2, z, .08, h, k - .012));
    for (const z of [1, -1]) p.beam(C.woodDark, s * (w / 2 - .05), f + h / 2, z * (d / 2 - .05), .2, h + .1, .2);
    // 山牆
    for (let i = 0; i < (p.fine ? 14 : 4); i++) { const n = p.fine ? 14 : 4, k = (d - .2) / n, z = -d / 2 + .1 + k * (i + .5), t = (1 - abs(z) / (d / 2)) * (ridge - f - h) * .93; p.beam(pick(), s * (w / 2 - .1), f + h + t / 2, z, .08, max(.05, t), k - .012); }
    p.beam(C.woodDark, 0, f + h, s * (d / 2 - .02), w + .5, .16, .16);
  }
  // 屋頂逐排疊上，前坡蓋過門廊
  for (const s of [1, -1]) {
    const run = s > 0 ? d / 2 + porch + .25 : d / 2 + .55, low = s > 0 ? eave - .28 : eave - .35, rows = p.fine ? 9 : 4, len = Math.hypot(run, ridge - low), a = Math.atan2(ridge - low, run);
    for (let i = 0; i < rows; i++) { const t = (i + .5) / rows, cols = p.fine ? 11 : 2, W = w + 1.1; for (let j = 0; j < cols; j++) p.beam(tile[(i * 7 + j * 5) % 3], -W / 2 + W * (j + .5) / cols, low + (ridge - low) * t + .06 + p.spread(0, .025), s * run * (1 - t), W / cols + .01, .1, len / rows * 1.28, { rx:s * (a - .04), surf:style ? 2 : 0, moss:.45, tint:p.spread(.86, 1.12) }); }
  }
  p.log(style ? C.woodDark : C.strawDark, [-w / 2 - .6, ridge + .1, 0], [w / 2 + .6, ridge + .1, 0], .16);
  for (const s of [1, -1]) { p.log(C.woodDark, [s * (w / 2 + .5), ridge - .3, -.5], [s * (w / 2 + .5), ridge + .75, .5], .06); p.log(C.woodDark, [s * (w / 2 + .5), ridge - .3, .5], [s * (w / 2 + .5), ridge + .75, -.5], .06); }
  // 門和窗
  const F = d / 2 - .01;
  p.beam(C.board, .9, f + .98, F + .02, .98, 1.96, .08); for (const x of [.37, 1.43]) p.beam(C.woodDark, x, f + 1.02, F + .05, .1, 2.04, .1); p.beam(C.woodDark, .9, f + 2.03, F + .05, 1.2, .12, .12); p.turned(C.brass, [[.05, 0], [0, .06]], 7, 1.24, f + 1, F + .08);
  const pane = (x, y, z, ry) => p.within(place(x, y, z, ry), () => { p.beam('#5c4a2c', 0, 0, 0, .86, .74, .05, { glow:.55, surf:0 }); for (const s of [1, -1]) { p.beam(C.woodDark, s * .45, 0, .03, .08, .86, .08); p.beam(C.woodDark, 0, s * .39, .03, .96, .08, .08); p.beam('#3f7f8c', s * .7, 0, .04, .38, .8, .05); } p.beam(C.woodDark, 0, 0, .04, .05, .74, .05); p.beam(C.woodDark, 0, 0, .04, .86, .05, .05); });
  pane(-1.2, f + 1.3, F, 0); pane(w / 2, f + 1.3, 0, PI / 2); pane(-w / 2, f + 1.3, .2, -PI / 2);
  for (const x of [-w / 2 + .2, w / 2 - .2]) p.beam(C.woodDark, x, f + h / 2 - .2, Z - .25, .15, h - .3, .15);
  p.beam(C.woodDark, 0, f + h - .38, Z - .25, w, .15, .15);
  for (const s of [1, -1]) { p.beam(C.wood, s * (w / 2 - .12), f + .82, d / 2 + porch / 2 - .1, .08, .1, porch - .3); }
  p.beam(C.wood, -1.55, f + .82, Z - .25, 2, .1, .08); for (let i = 0; i < 5; i++) p.beam(C.woodPale, -2.35 + i * .4, f + .42, Z - .25, .06, .76, .05);
  lamp(p, 1.95, f + 1.42, Z - .32, .95); p.log(C.iron, [1.95, f + 1.85, Z - .32], [1.95, f + 2.05, Z - .28], .012);
  // 踏板
  for (let i = 0; i < 2; i++) p.beam(C.woodPale, 1.1, f - .24 - i * .22, Z + .18 + i * .3, 1.7, .07, .34);
  // 曬魚架和漁網
  p.within(place(-w / 2 - 2.4, 1.8, .6, .25), () => {
    for (const s of [1, -1]) { p.log(C.bark, [s * 1.2, -.3, -.4], [s * 1.2, 1.95, .05], .05); p.log(C.bark, [s * 1.2, -.3, .5], [s * 1.2, 1.95, .05], .05); }
    for (const y of [1.25, 1.8]) p.log(C.woodPale, [-1.45, y, .05], [1.45, y, .05], .028);
    for (let i = 0; i < 9; i++) for (const y of [1.25, 1.8]) p.quads(i % 2 ? '#c8a27a' : '#b8c0bc', [[[-1.15 + i * .28, y, .05], [-1.08 + i * .28, y - .13, .06], [-1.15 + i * .28, y - .36, .05], [-1.22 + i * .28, y - .13, .04]], [[-1.15 + i * .28, y - .34, .05], [-1.09 + i * .28, y - .44, .05], [-1.21 + i * .28, y - .44, .05]]], { sway:.012 });
  });
  p.within(place(w / 2 + .06, f, -.2, 0), () => { for (let i = 0; i < (p.fine ? 9 : 4); i++) { const z = -1.6 + i * (p.fine ? .2 : .45); p.log('#7d9a94', [.05, 2, z], [.32, .1, z + .25], .012, .012, { sway:.006 }); p.log('#7d9a94', [.07 + i * .02, 1.9 - i * .19, -1.6], [.09 + i * .02, 1.85 - i * .19, .2], .012); } for (let i = 0; i < 6; i++) p.turned('#d98a4a', [[0, -.07], [.07, 0], [0, .07]], 7, .3, .12 + .03 * (i % 2), -1.4 + i * .32); });
  // 木桶、籮、繩
  p.turned(C.wood, [[.26, 0], [.33, .4], [.27, .82], [0, .8]], 11, 2.2, f, d / 2 + .5, { surf:1 }); for (const y of [.18, .62]) p.turned(C.iron, [[.315, y], [.33, y + .06]], 11, 2.2, f, d / 2 + .5);
  p.turned(C.straw, [[.2, 0], [.29, .32], [.25, .32], [.17, .05], [0, .05]], 10, -2.2, f, d / 2 + .5, { surf:1 });
  if (style) for (let i = 0; i < 3; i++) p.log(C.bark, [-1.9 - i * .01, f + .12 + i * .2, -d / 2 - .5], [1 , f + .12 + i * .2, -d / 2 - .5], .11);
  p.leaves(C.leaf, 0, 1.95, -d / 2 - .3, w / 2, .08, .3, 90, .26, [0, 1, 0], { sway:.02 }); p.leaves(C.leafDark, w / 2 + .4, 1.95, 0, .3, .08, d / 2, 60, .24, [0, 1, 0], { sway:.02 });
};
// 木拱橋。沿 X，世界高度
export const arch = (x, L) => 1.98 + 2.05 * cos(min(1, abs(x) / (L / 2)) * PI / 2) ** 1.4;
export const bridge = ({ L, W }) => p => {
  const deck = x => arch(x, L), slope = x => Math.atan((deck(x + .1) - deck(x - .1)) / .2), S = W / 2;
  if (p.fine) for (let x = -L / 2 - .3; x < L / 2 + .3;) { const k = p.spread(.24, .34), m = x + k / 2; p.beam([C.wood, C.woodPale, '#a88a66'][p.random() * 3 | 0], m, deck(m) - .04, p.spread(-.03, .03), k - .02, .08, W + p.spread(-.05, .1), { rz:slope(m), moss:.12 }); x += k; }
  else for (let i = 0; i < 18; i++) { const x = -L / 2 + L * (i + .5) / 18; p.beam(C.wood, x, deck(x) - .04, 0, L / 18 + .03, .08, W, { rz:slope(x) }); }
  const N = 15, X = i => -L / 2 + L * i / N;
  for (const s of [1, -1]) {
    const z = s * (S - .12);
    for (let i = 0; i < N; i++) {
      const a = X(i), b = X(i + 1), ya = deck(a), yb = deck(b);
      p.log(C.woodDark, [a, ya - .24, s * (S - .45)], [b, yb - .24, s * (S - .45)], .15);
      p.log('#a5503c', [a, ya + 1.02, z], [b, yb + 1.02, z], .065); p.log(C.wood, [a, ya + .55, z], [b, yb + .55, z], .04);
      p.log(C.wood, [a, ya + .08, z], [b, yb + .98, z], .03); p.log(C.wood, [a, ya + .98, z], [b, yb + .08, z], .03);
    }
    for (let i = 0; i <= N; i++) { const x = X(i), y = deck(x), end = i === 0 || i === N; p.beam('#a5503c', x, y + (end ? .7 : .52), z, end ? .26 : .15, end ? 1.75 : 1.2, end ? .26 : .15); p.turned(C.brass, [[end ? .17 : .1, 0], [end ? .17 : .1, .04], [end ? .1 : .05, .12], [0, end ? .2 : .15]], 8, x, y + (end ? 1.56 : 1.12), z); }
  }
  // 橋墩：每組四柱斜撐，柱腳堆石
  for (const x of [-13.5, -4.6, 4.6, 13.5]) {
    const y = deck(x) - .3;
    for (const s of [1, -1]) { p.log(C.bark, [x, -.5, s * (S + .5)], [x, y, s * (S - .45)], .2, .17, { moss:.6 }); p.log(C.bark, [x - 1.7, 1.2, s * (S + .2)], [x + .05, y - .1, s * (S - .45)], .1); p.log(C.bark, [x + 1.7, 1.2, s * (S + .2)], [x - .05, y - .1, s * (S - .45)], .1); p.rock(C.stoneDark, x, .75, s * (S + .75), 1.9, 1.1, 1.5, { moss:.9 }); p.rock(C.stone, x + .9, .7, s * (S + .3), 1, .8, 1, { moss:.8 }); }
    p.beam(C.woodDark, x, y, 0, .28, .3, W + .3); p.log(C.woodDark, [x, 1.4, S + .2], [x, y - .2, -S + .5], .08); p.log(C.woodDark, [x, 1.4, -S - .2], [x, y - .2, S - .5], .08);
  }
  // 兩端的石座和燈
  for (const e of [1, -1]) {
    for (const s of [1, -1]) { p.stone(C.stone, e * (L / 2 - .3), 1.5, s * (S - .1), 1.6, 1.1, 1, { moss:.7 }); p.stone(C.stoneWarm, e * (L / 2 + .7), 1.55, s * (S + .2), .9, .9, .8, { moss:.7 }); }
    p.stone(C.stoneDark, e * (L / 2 - .2), 1.35, 0, 1.4, 1, W - .6);
    const z = e * (S - .12), x = e * L / 2; p.beam(C.woodDark, x, 4.05, z, .12, 1.7, .12); p.beam(C.woodDark, x - e * .25, 4.75, z, .7, .08, .08); lamp(p, x - e * .5, 4.2, z, 1.1);
  }
};
