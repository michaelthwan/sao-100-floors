// 路旁景物的造型。每個函式把零件加進 p（見 wayside-kit.js），原點在地面，正面向 +Z，單位公尺。
// 基座都伸入地下，斜坡上不會懸空。
import * as THREE from 'three';
import { C } from './wayside-kit.js?v=2';

const { sin, cos, PI, min, max, sqrt, hypot, asin } = Math, TAU = PI * 2;
const place = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
const weeds = (p, x, z, r, n, size = .22) => p.leaves(p.random() < .5 ? C.leaf : C.leafDark, x, .02, z, r, .03, r, n, size, [0, 1, 0], { sway:.02 });

// ---- 石橋。沿 X，y 為世界高度。deck(x) 為橋面高度
export const ARCH = { half:3.35, crown:2.5, rise:1.05, thick:.42 };
export function bridge(p, { deck, L, W }) {
  const { half, crown, rise, thick } = ARCH, R = (half * half + rise * rise) / (2 * rise), cy = crown - R, a = asin(half / R), out = R + thick, side = W / 2;
  const hole = (y0, y1) => { const y = y0 + .02 - cy; if (y > out) return null; const x = sqrt(max(0, out * out - max(0, y) ** 2)); return [-min(x, half + .5), min(x, half + .5)]; };
  const faces = [[side - .28, .56], [-side + .28, .56]];
  p.wall({ x0:-L / 2, x1:L / 2, y0:.75, d:W - .3, top:x => deck(x) - .02, hole, course:.36, long:[.5, .95], faces });
  // 橋面下的填石，免得石面之間透光
  const n = 26, strip = [], under = [];
  for (let i = 0; i < n; i++) { const x0 = -L / 2 + L * i / n, x1 = x0 + L / n; strip.push([[x0, deck(x0) - .05, side - .1], [x1, deck(x1) - .05, side - .1], [x1, deck(x1) - .05, -side + .1], [x0, deck(x0) - .05, -side + .1]]); }
  p.quads(C.core, strip, { surf:2 });
  for (let i = 0; i < 12; i++) { const f = t => [(R + .05) * sin(t), cy + (R + .05) * cos(t)], [x0, y0] = f(-a + 2 * a * i / 12), [x1, y1] = f(-a + 2 * a * (i + 1) / 12); under.push([[x0, y0, -side + .3], [x1, y1, -side + .3], [x1, y1, side - .3], [x0, y0, side - .3]]); }
  p.quads(C.stoneDark, under, { surf:2, moss:.8 });
  // 拱石和橋面之間的填面，再壓一道腰線石
  for (const s of [1, -1]) {
    const fill = [], z = s * (side - .1), low = x => cy + sqrt(max(0, (out - .06) ** 2 - x * x));
    for (let i = 0; i < 12; i++) { const x0 = -half + half * i / 6, x1 = x0 + half / 6; fill.push([[x0, low(x0), z], [x1, low(x1), z], [x1, deck(x1), z], [x0, deck(x0), z]]); }
    p.quads(C.stone, fill, { surf:2, tint:.8, moss:.5 });
    for (let x = -L / 2 + .5; x < L / 2 - .5;) { const w = min(p.spread(.7, 1.1), L / 2 - .4 - x), m = x + w / 2; p.stone(C.stoneWarm, m, deck(m) - .13, s * (side - .2), w - .012, .24, .56, { rz:Math.atan((deck(m + .2) - deck(m - .2)) / .4), moss:.8 }); x += w; }
  }
  for (const s of [1, -1]) {
    p.ring({ cy, r:R, t:thick, a0:-a, a1:a, count:15, z:s * (side - .24), d:.62 });
    // 拱腳的分水石
    for (const e of [1, -1]) { p.stone(C.stoneDark, e * (half + .25), .95, s * (side + .1), .9, 1, .8, { moss:.95 }); p.rock(C.stoneDark, e * (half - .3), 1.35, s * (side + .75), .9, .6, .8, { moss:1 }); }
    // 欄牆：下層、上層、壓頂，順著橋面的斜度
    let x = -L / 2 + .55;
    while (x < L / 2 - .6) {
      const w = min(p.spread(.7, 1.05), L / 2 - .55 - x), m = x + w / 2, tilt = Math.atan((deck(m + .2) - deck(m - .2)) / .4), y = deck(m);
      if (w > .2) {
        p.stone(C.stone, m, y + .12, s * (side - .2), w - .015, .34, .42, { rz:tilt });
        p.stone(C.stone, m, y + .43, s * (side - .2), w - .015, .3, .36, { rz:tilt, moss:.7 });
        p.stone(C.stoneWarm, m + .02, y + .645, s * (side - .2), w - .008, .14, .52, { rz:tilt, moss:1 });
      }
      x += w;
    }
    // 兩端的石柱
    for (const e of [1, -1]) {
      const px = e * (L / 2 - .1), y = deck(px), z = s * (side - .16);
      p.stone(C.stoneDark, px, y + .05, z, .86, .5, .86, { moss:.9 }); p.stone(C.stone, px, y + .52, z, .66, .5, .66); p.stone(C.stone, px, y + .96, z, .62, .42, .62);
      p.stone(C.stoneWarm, px, y + 1.23, z, .82, .16, .82, { moss:1 });
      if (s === e) lanternHead(p, px, y + 1.31, z); else p.turned(C.stoneWarm, [[.24, 0], [.3, .1], [.27, .26], [.14, .38], [0, .42]], 10, px, y + 1.3, z, { surf:2, moss:.8 });
      weeds(p, px + e * .3, z + s * .3, .4, 0);
    }
    p.leaves(C.leafDark, -s * 2.6, 2.5, s * (side + .06), .9, .35, .03, 46, .17, [0, .15, s]);
    p.leaves(C.leaf, s * 3.9, 2.2, s * (side + .06), .5, .5, .03, 34, .16, [0, .1, s]);
  }
  // 橋面：橫排石板，中間兩道車轍磨得較亮
  for (let x = -L / 2 - .35; x < L / 2 + .35;) {
    const w = p.spread(.44, .62), m = x + w / 2, tilt = Math.atan((deck(m + .2) - deck(m - .2)) / .4);
    for (let z = -side + .42; z < side - .5;) { const d = min(p.spread(.55, 1.05), side - .42 - z), c = z + d / 2; if (Math.abs(m) < L / 2 || p.random() < .6) p.paver(Math.abs(Math.abs(c) - .85) < .35 ? C.stoneWarm : C.stone, m, deck(m) + .012, c, w - .03, d - .03, { rz:tilt, moss:Math.abs(c) > 1.7 ? .6 : .12 }); z += d; }
    x += w;
  }
}
function lanternHead(p, x, y, z, k = 1) {
  p.turned(C.iron, [[.17 * k, 0], [.17 * k, .03], [.12 * k, .06]], 6, x, y, z);
  p.turned(C.glow, [[.1 * k, .06], [.14 * k, .34 * k]], 6, x, y, z, { glow:1 });
  if (p.fine) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.beam(C.iron, x + .13 * k * sin(a), y + .2 * k, z + .13 * k * cos(a), .018, .3 * k, .018, { surf:0 }); }
  p.turned(C.iron, [[.21 * k, .33 * k], [.18 * k, .38 * k], [.07 * k, .5 * k], [.03 * k, .56 * k], [0, .6 * k]], 6, x, y, z);
}

// ---- 路牌。arms：[{ turn, y }]，局部 +X 為尖端
export const SIGN = { length:1.9, height:.42 };
export function signpost(p, { arms }) {
  p.rock(C.stoneDark, .16, .04, .1, .55, .4, .5); p.rock(C.stoneDark, -.2, .02, -.06, .46, .34, .5); p.rock(C.stone, .02, .02, -.24, .4, .3, .34);
  p.beam(C.wood, 0, 1.15, 0, .15, 3, .15); p.beam(C.woodDark, 0, 2.68, 0, .21, .07, .21);
  p.turned(C.woodDark, [[.1, 2.7], [.085, 2.78], [0, 2.93]], 4, 0, 0, 0, { surf:1 });
  // 支架上的小燈
  p.beam(C.iron, 0, 2.66, -.24, .03, .03, .46, { surf:0 }); p.beam(C.iron, 0, 2.53, -.16, .02, .02, .34, { rx:.7, surf:0 });
  p.beam(C.iron, 0, 2.6, -.43, .012, .12, .012, { surf:0 });
  p.turned(C.glow, [[.05, 2.2], [.075, 2.4]], 6, 0, .06, -.43, { glow:1 }); p.turned(C.iron, [[.1, 2.4], [.04, 2.47], [0, 2.52]], 6, 0, .06, -.43); p.turned(C.iron, [[.075, 2.17], [.075, 2.2], [.04, 2.2]], 6, 0, .06, -.43);
  for (const arm of arms) p.within(place(0, arm.y, 0, arm.turn), () => board(p));
  weeds(p, 0, 0, .4, 18);
}
function board(p) {
  const { length:L, height:H } = SIGN, h = H / 2, t = .028, x0 = -.24, pts = [[x0, -h + .015], [L - .24, -h], [L, .01], [L - .25, h], [x0 + .02, h - .02], [x0 + .05, .04]];
  const s = new THREE.Shape(pts.map(q => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(s, { depth:t * 2, bevelEnabled:false }).translate(0, 0, .075), uv = g.attributes.uv, o = p.random() * 9;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, o + g.attributes.position.getY(i), o + g.attributes.position.getX(i));
  p.add(g, C.board, 0, 0, 0, { surf:1 });
  for (const y of [.1, -.1]) p.turned(C.iron, [[.022, 0], [.012, .014], [0, .016]], 6, 0, y, .131, { rx:PI / 2 });
}
// 文字所在的面：板的正面和背面
export const SIGN_FACE = { x:.92, front:.1335, back:.0725 };

// ---- 木欄，長 2.6 公尺，柱在 -X 端
export const FENCE = 2.6;
export const fence = style => p => {
  p.beam(C.woodDark, -FENCE / 2, .36, 0, .14, 1.72, .13, { rz:p.spread(-.05, .05), moss:.4 });
  const rail = (y, more = {}) => p.beam(p.random() < .5 ? C.wood : C.woodPale, 0, y, .02, FENCE + .16, .12, .07, { rz:p.spread(-.025, .025), moss:.25, ...more });
  if (style === 0) { rail(.98); rail(.55); }
  if (style === 1) { rail(1, { rz:-.05 }); rail(.56); p.beam(C.wood, .1, .5, .07, .1, 1.35, .05, { rz:.05 }); }
  if (style === 2) { rail(.95); p.beam(C.wood, .12, .3, .1, FENCE, .11, .07, { rz:.24, ry:.05, moss:.6 }); p.leaves(C.leaf, -FENCE / 2, .55, .05, .16, .45, .1, 26, .15, [0, .3, 1]); }
  if (style === 3) p.leaves('#d9d3ea', -FENCE / 2, .2, .04, .3, .16, .2, 9, .09, [0, .8, .4]);
  weeds(p, -FENCE / 2, 0, .22, 9, .24);
};

// ---- 手推貨車。車身沿 X，車杠向 +X
function wheel(p, x, y, z, r, turn = [0, 0, 0]) {
  p.within(place(x, y, z, turn[1], turn[0], turn[2]), () => {
    const n = p.fine ? 14 : 8;
    for (let i = 0; i < n; i++) { const a = i / n * TAU, w = TAU * r / n * 1.02; p.beam(C.woodDark, r * sin(a), r * cos(a), 0, w, .1, .09, { rz:-a }); p.beam(C.iron, (r + .056) * sin(a), (r + .056) * cos(a), 0, w * 1.04, .02, .095, { rz:-a, surf:0 }); }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; p.beam(C.wood, r * .5 * sin(a), r * .5 * cos(a), 0, .05, r * .95, .045, { rz:-a }); }
    p.turned(C.woodDark, [[.02, -.13], [.09, -.12], [.12, 0], [.09, .12], [.02, .13]], 8, 0, 0, 0, { rx:PI / 2, surf:1 });
  });
}
function cartBody(p) {
  for (let i = 0; i < 5; i++) p.beam(i % 2 ? C.wood : C.woodPale, 0, 0, -.5 + i * .25, 2.5, .05, .235);
  for (const s of [1, -1]) {
    p.beam(C.woodDark, .55, -.09, s * .5, 4, .1, .09);
    for (let i = 0; i < 4; i++) p.beam(C.woodDark, -1.15 + i * .77, .32, s * .63, .06, .72, .06, { rx:s * .1 });
    for (const y of [.2, .42, .62]) p.beam(C.wood, 0, y, s * (.625 + y * .1), 2.5, .13, .035);
  }
  for (const y of [.18, .4, .6]) p.beam(C.wood, -1.23, y, 0, .035, .15, 1.24);
  p.beam(C.woodDark, -.05, -.18, 0, .11, .11, 1.62);
}
function hay(p, x, y, z, rx, ry, rz) {
  const g = new THREE.IcosahedronGeometry(1, p.fine ? 3 : 1), q = g.attributes.position, k = p.random() * 9;
  for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i), c = q.getZ(i), f = 1 + .06 * sin(a * 9 + k) * sin(c * 8) + .05 * sin(b * 11 + a * 5 + k); q.setXYZ(i, a * f * rx, max(-.25, b * f) * ry, c * f * rz); }
  g.computeVertexNormals();
  p.add(g, C.straw, x, y, z, { surf:0, up:.25 });
  // 露出的草稈
  const n = p.fine ? 90 : 0;
  for (let i = 0; i < n; i++) { const a = p.random() * TAU, e = p.random() ** .7, s = sqrt(1 - e * e); p.leaves(i % 3 ? C.straw : C.strawDark, x + rx * cos(a) * s, y + ry * e, z + rz * sin(a) * s, .04, .04, .04, 1, .2, [cos(a) * s, e, sin(a) * s], { sway:.004 }); }
}
export function haycart(p) {
  p.within(place(0, .74, 0, 0, 0, -.075), () => { cartBody(p); hay(p, -.02, .42, 0, 1.18, .82, .62); });
  for (const s of [1, -1]) wheel(p, -.05, .6, s * .87, .54);
  // 靠在車尾的草叉和一綑草
  p.log(C.woodPale, [-1.7, -.05, .3], [-1.28, 1.72, .22], .022); for (const s of [-1, 0, 1]) p.beam(C.iron, -1.27, 1.86, .22 + s * .07, .015, .3, .015, { surf:0, rz:-.23 });
  p.log(C.straw, [-2.2, .24, -.75], [-1.45, .26, -.55], .27, .27, { surf:0 }); p.log(C.rope, [-1.86, .25, -.66], [-1.79, .255, -.64], .285, .285, { surf:0 });
  p.stone(C.stoneDark, .42, .08, .87, .24, .24, .26); weeds(p, -.6, .8, .5, 14);
}
// 壞了的車：一邊的輪脫落，貨物散在路旁
export function brokencart(p) {
  p.within(place(0, .52, 0, 0, .33, -.06), () => { cartBody(p); crate(p, -.6, .28, .18, .3, .52); barrel(p, .35, .03, -.1, .1); });
  wheel(p, -.05, .58, -.94, .54, [.1, 0, 0]); wheel(p, .35, .2, 1.62, .54, [-1.22, .5, 0]);
  p.log(C.woodDark, [-.05, .02, .6], [-.05, .3, .75], .11);
  crate(p, 1.35, .24, 1.35, .7, .5); crate(p, -1.1, .2, 1.55, -.3, .42);
  p.within(place(1.95, .27, .45, .8, 0, PI / 2), () => barrel(p, 0, -.4, 0, 0));
  for (let i = 0; i < 9; i++) p.rock(i % 3 ? '#b5432f' : '#c8713a', -.2 + p.spread(-.6, .8), .05, 1.7 + p.spread(-.35, .5), .13, .13, .13, { surf:0, moss:0 });
  sack(p, .55, 0, 1.15, .3); weeds(p, .4, 1, .9, 20);
}
export function crate(p, x, y, z, ry, s) {
  p.within(place(x, y, z, ry), () => {
    p.add(new THREE.BoxGeometry(s * .92, s * .92, s * .92), C.woodDark, 0, 0, 0, { surf:1 });
    const n = 4, w = s / n; for (let i = 0; i < n; i++) for (const e of [1, -1]) { p.beam(C.woodPale, 0, -s / 2 + w * (i + .5), e * s * .48, s, w * .92, .03); p.beam(C.wood, e * s * .48, -s / 2 + w * (i + .5), 0, .03, w * .92, s * .94); }
    for (let i = 0; i < n; i++) p.beam(C.woodPale, -s / 2 + w * (i + .5), s * .49, 0, w * .92, .03, s);
    for (const a of [1, -1]) for (const b of [1, -1]) p.beam(C.wood, a * s * .49, 0, b * s * .49, .06, s * 1.02, .06);
  });
}
export function barrel(p, x, y, z, ry) {
  p.turned(C.wood, [[.25, 0], [.3, .2], [.325, .42], [.3, .64], [.25, .84]], 12, x, y, z, { surf:1, ry }); p.turned(C.woodPale, [[0, .8], [.25, .8]], 12, x, y, z, { surf:1 });
  for (const h of [.13, .3, .54, .71]) { const r = .325 - 1.65 * (h - .42) ** 2 * .4 - .012; p.turned(C.iron, [[r + .008, h - .025], [r + .014, h + .025]], 12, x, y, z); }
}
function sack(p, x, y, z, s) { p.turned(C.canvas, [[s * .7, 0], [s * 1.02, s * .25], [s * .98, s * .8], [s * .62, s * 1.35], [s * .22, s * 1.55], [s * .34, s * 1.8], [0, s * 1.72]], 9, x, y, z, { tint:.82 }); p.turned(C.rope, [[s * .27, s * 1.5], [s * .27, s * 1.6]], 9, x, y, z); }

// ---- 路旁的小石龕
export function shrine(p) {
  p.stone(C.stoneDark, 0, .02, .1, 2.5, .5, 2.2, { moss:.9 }); p.stone(C.stone, 0, .35, 0, 1.86, .24, 1.6, { moss:.8 }); p.stone(C.stoneWarm, 0, .6, -.06, 1.46, .3, 1.14);
  p.stone(C.stone, 0, 1.36, -.48, 1.2, 1.26, .26); for (const s of [1, -1]) { p.stone(C.stoneWarm, s * .54, 1.32, .02, .22, 1.16, .24, { moss:.25 }); p.stone(C.stone, s * .54, 1.96, -.16, .34, .16, 1, { moss:.3 }); p.stone(C.stone, s * .56, 1.32, -.3, .18, 1.16, .3); }
  p.within(place(0, 0, .02), () => p.ring({ cy:1.72, r:.34, t:.17, a0:-PI / 2, a1:PI / 2, count:7, d:.3 }));
  // 屋頂：兩面厚石片，簷口外伸
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) p.stone(i % 2 ? C.stoneDark : '#7f8186', s * (.78 - i * .27), 2.13 + i * .185, -.72 + j * .48 + (i % 2) * .05, .42, .085, .5, { rz:-s * .6, moss:1.05 });
  p.stone(C.stoneWarm, 0, 2.68, -.22, .2, .16, 1.62, { moss:.9 }); p.stone(C.stone, 0, 2.2, -.35, .84, .44, .2);
  // 垂手的守護者，提著一盞燈
  p.turned('#ddd3bd', [[.2, 0], [.19, .06], [.15, .3], [.125, .52], [.14, .6], [.1, .69], [.05, .72]], 10, 0, .75, -.2, { surf:2 }); p.turned('#ddd3bd', [[0, 0], [.07, .03], [.085, .1], [.07, .18], [0, .22]], 9, 0, 1.44, -.2, { surf:2 }); p.turned('#cbbfa6', [[.13, 0], [.115, .12], [.08, .22], [0, .27]], 9, 0, 1.43, -.225, { surf:2 });
  p.turned(C.glow, [[.035, 0], [.05, .1], [0, .14]], 6, 0, 1.12, -.02, { glow:1.35 });
  // 供品：碗、燭、花
  p.turned(C.stoneDark, [[.05, 0], [.14, .08], [.13, .09], [0, .05]], 10, .3, .75, .3, { surf:2 }); for (let i = 0; i < 3; i++) p.rock('#c0502f', .27 + i * .05, .85, .3 - (i % 2) * .05, .09, .09, .09, { surf:0, moss:0 });
  for (const [x, h] of [[-.42, .16], [-.32, .1], [.46, .13]]) { p.turned(C.cream, [[.032, 0], [.03, h], [0, h]], 6, x, .75, .36); p.turned(C.glow, [[.012, 0], [.018, .025], [0, .07]], 5, x, .755 + h, .36, { glow:1.5 }); }
  for (const s of [1, -1]) { p.turned('#a56a48', [[.09, 0], [.13, .14], [.1, .22], [.12, .25]], 9, s * .78, .47, .52); p.leaves(C.leaf, s * .78, .76, .52, .1, .06, .1, 26, .15); p.leaves(s > 0 ? '#f0d35a' : '#e9a6bf', s * .78, .87, .52, .12, .06, .12, 26, .07, [0, 1, 0], { up:.8 }); }
  p.leaves(C.leafDark, -.72, 1.5, -.5, .1, .8, .3, 60, .14, [-1, .2, .1]); weeds(p, -1.1, .7, .4, 16); weeds(p, 1.2, .2, .4, 16);
  // 門前的三塊踏石
  for (let i = 0; i < 3; i++) p.stone(C.stone, p.spread(-.12, .12), -.02, 1.75 + i * .75, .95 - i * .1, .2, .56, { ry:p.spread(-.2, .2), moss:.7 });
}

// ---- 遺跡：斷拱。拱心在原點，沿 X
export function ruinarch(p) {
  const spring = 3.3, r = 1.95, t = .62;
  const hole = (y0, y1) => { if (y0 < spring - .1) return [-r, r]; const y = y0 - spring; return y < r + t ? [-sqrt((r + t) ** 2 - y * y), 3.4] : null; };
  const top = x => x < -4.6 ? 1.6 + (x + 6.4) * .7 : x < -3.9 ? 4.1 : x < -3.1 ? 5.4 : x < -1.8 ? 6.6 : x < -.9 ? 6.15 : x < .1 ? 5.95 : x < 1.95 ? 0 : x < 3.2 ? 3.25 : x < 4.1 ? 2.1 : 1.1;
  p.wall({ x0:-6.2, x1:5, y0:-.6, d:1.25, top, hole, course:.46, long:[.6, 1.2] });
  p.ring({ cy:spring, r, t, a0:-PI / 2, a1:PI / 2, count:13, d:1.4, keepIt:i => i < 8 || i === 12 });
  for (const s of [1, -1]) { p.stone(C.stoneWarm, s * (r + .42), spring - .12, 0, 1.15, .24, 1.62); p.stone(C.stoneDark, s * (r + .55), .1, 0, 1.5, .9, 1.7, { moss:.95 }); p.turned(C.stoneWarm, [[.2, .5], [.24, .6], [.17, .68], [.17, 2.9], [.25, 3.08]], 10, s * (r + .16), 0, .72, { surf:2, moss:.3 }); }
  p.stone(C.stoneWarm, -2.7, 6.62, 0, 1.5, .2, 1.55, { moss:1 });
  // 落下的拱石和牆石
  for (const [x, z, s] of [[.9, 1.6, .8], [1.7, 2.5, .7], [-.1, 2.9, .6], [2.9, 1.7, .85], [3.7, 2.4, .6], [1.1, -1.9, .75], [4.8, -1.2, .7], [2.2, 3.9, .5]]) p.stone(p.random() < .5 ? C.stoneWarm : C.stone, x, s * .2, z, s, s * .72, s * .85, { ry:p.random() * 3, rx:p.spread(-.3, .3), rz:p.spread(-.35, .35), moss:.9 });
  // 藤蔓由斷口垂下
  for (const [x, y, w, h, n] of [[-3.3, 4.6, .5, .8, 90], [-3.6, 3, .35, 1, 80], [-1.5, 5.8, .5, .3, 50], [-.25, 5.2, .25, .45, 46], [3, 2.5, .35, .7, 60], [-5.3, 1.7, .6, .5, 50]]) { p.leaves(C.leafDark, x, y, .72, w, h, .05, n, .2, [0, .2, 1]); p.leaves(C.leaf, x + .2, y - .1, -.72, w, h, .05, n >> 1, .2, [0, .2, -1]); }
  for (const x of [-5.5, -3, 2.6, 4.6]) weeds(p, x, .95, .5, 16, .3);
}
// 殘牆，帶一個窗洞
export function ruinwall(p) {
  const top = x => 1 + 1.9 * max(0, sin((x + 3.6) * .62)) + .35 * sin(x * 2.3);
  p.wall({ x0:-3.4, x1:3.2, y0:-.7, d:.86, top, course:.4, hole:(a, b) => a > .8 && a < 2 ? [-1.55, -.75] : null });
  p.stone(C.stoneWarm, -1.15, 2.14, 0, 1.3, .24, .96); p.stone(C.stoneWarm, -1.15, .82, 0, 1.1, .14, 1.02);
  for (let i = 0; i < 6; i++) { const s = p.spread(.35, .7); p.stone(C.stone, p.spread(-3, 4), s * .15, p.spread(.8, 2), s, s * .6, s * .8, { ry:p.random() * 3, rx:p.spread(-.3, .3), moss:1 }); }
  p.leaves(C.leafDark, 1.6, 1.5, .5, .7, .6, .05, 90, .2, [0, .2, 1]); p.leaves(C.leaf, -2.4, .9, .5, .4, .5, .05, 50, .18, [0, .2, 1]); weeds(p, 0, .7, 1.4, 26, .3);
}
// 石柱，h 為殘高；倒下的柱身另作一件
export const column = h => p => {
  p.stone(C.stoneDark, 0, -.1, 0, 1.3, .8, 1.3, { moss:.9 }); p.turned(C.stoneWarm, [[.56, .3], [.58, .4], [.5, .48], [.52, .56], [.43, .62]], 14, 0, 0, 0, { surf:2, moss:.5 });
  const flute = (y0, y1) => { const sides = p.fine ? 24 : 8, g = new THREE.CylinderGeometry(.4 - y1 * .008, .41 - y0 * .008, y1 - y0, sides, 1), q = g.attributes.position, uv = g.attributes.uv; if (p.fine) for (let i = 0; i < q.count; i++) { const a = Math.round((Math.atan2(q.getZ(i), q.getX(i)) / TAU + 1) * sides) % 2, k = a ? .92 : 1; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .8, y0 * .3 + uv.getY(i) * (y1 - y0) * .3); g.computeVertexNormals(); return g; };
  let y = .6, i = 0;
  while (y < h - .1) { const e = min(h, y + p.spread(.8, 1.1)); p.add(flute(y + .008, e - .008), C.stoneWarm, p.spread(-.018, .018), (y + e) / 2, p.spread(-.018, .018), { surf:2, moss:.35 + .1 * i++, tint:p.spread(.88, 1.08) }); y = e; }
  if (h > 4) { p.turned(C.stoneWarm, [[.39, h], [.44, h + .08], [.42, h + .14], [.6, h + .34]], 14, 0, 0, 0, { surf:2 }); p.stone(C.stoneWarm, 0, h + .46, 0, 1.3, .24, 1.3, { moss:1 }); } else p.rock(C.stone, .03, h + .02, 0, .74, .3, .74, { moss:1 });
  p.leaves(C.leafDark, .1, h * .4, .38, .24, h * .28, .08, 50, .17, [.1, .2, 1]); weeds(p, 0, .6, .5, 14, .28);
};
export function drums(p) {
  for (const [x, z, a, l] of [[0, 0, .1, 1.3], [1.45, .22, .32, 1], [2.75, -.1, -.35, .9]]) p.within(place(x, .3, z, a, 0, PI / 2), () => p.turned(C.stoneWarm, [[0, -l / 2], [.41, -l / 2], [.42, 0], [.41, l / 2], [0, l / 2]], 16, 0, 0, 0, { surf:2, moss:1 }));
  p.stone(C.stoneWarm, 4, .22, .3, 1.2, .5, 1.1, { rz:.3, ry:.6, moss:1 }); weeds(p, 1.3, .5, 1, 24, .3);
}
// 遺跡的舊地面，石板半埋在草中
export function floor(p) {
  for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) { const keep = 1 - hypot(i / 4.2, j / 3.2); if (p.random() > keep * 1.6) continue; p.stone(C.stone, i * 1.02 + p.spread(-.08, .08), -.05, j * 1.02 + p.spread(-.08, .08), .97, .2, .97, { ry:p.spread(-.06, .06), rx:p.spread(-.04, .04), rz:p.spread(-.04, .04), moss:.8 }); }
}

// ---- 營地
export function tent(p) {
  const L = 2.9, W = 1.5, H = 1.95, nx = p.fine ? 7 : 2, ny = p.fine ? 6 : 2;
  for (const s of [1, -1]) {
    const at = (i, j) => { const u = i / nx, v = j / ny, sag = sin(v * PI) * .16 + sin(u * PI) * (1 - v) * .07; return [-W * v * s * (1 - .1 * sag) + s * sag * .35, H * (1 - v) - sag * .55 + .02 * sin(u * 9 + v * 7), L / 2 - L * u]; }, f = [], trim = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) (j === ny - 1 ? trim : f).push([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
    p.quads(C.canvas, f); p.quads(p.fine ? C.red : C.canvas, trim);
    // 後幅、捲起的門簾
    p.quads('#d8c8a4', [[[0, H, -L / 2], [-s * W, 0, -L / 2], [0, 0, -L / 2 - .12]]]); p.quads('#d8c8a4', [[[0, H - .06, L / 2 + .02], [-s * .55, H - .72, L / 2 + .12], [-s * W * .98, .05, L / 2 + .02], [-s * W * .66, H * .42, L / 2 - .05]]]);
    for (const e of [1, -1]) { p.log(C.rope, [-s * W * .55, H * .45, e * L / 2], [-s * 2.25, .04, e * (L / 2 + .45)], .012); p.log(C.woodPale, [-s * 2.3, -.1, e * (L / 2 + .5)], [-s * 2.2, .16, e * (L / 2 + .42)], .025); }
  }
  for (const e of [1, -1]) p.log(C.woodDark, [0, -.2, e * (L / 2 - .05)], [0, H + .16, e * (L / 2 - .02)], .042); p.log(C.woodDark, [0, H - .02, -L / 2 - .12], [0, H - .02, L / 2 + .2], .036);
  p.log(C.rope, [0, H, L / 2], [0, .02, L / 2 + 1.5], .012);
  // 地布和被鋪
  p.beam('#8a7a5a', 0, .015, 0, 2.4, .05, 2.7, { surf:0 }); p.beam(C.blue, -.45, .12, -.1, .8, .15, 1.9, { surf:0 }); p.beam(C.cream, -.45, .22, -.86, .56, .13, .32, { surf:0 });
}
export function firepit(p) {
  const n = 10; for (let i = 0; i < n; i++) { const a = i / n * TAU; p.rock(i % 3 ? C.stoneDark : '#6d675d', .62 * sin(a), .09, .62 * cos(a), p.spread(.28, .4), p.spread(.24, .34), .3, { moss:.1 }); }
  p.turned(C.ash, [[.58, .02], [.3, .07], [0, .09]], 10); p.turned('#7a2a10', [[.26, .08], [.14, .12], [0, .14]], 8, 0, 0, 0, { glow:1.7 });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; p.log(i % 2 ? '#3a2c22' : C.bark, [.42 * sin(a), .06, .42 * cos(a)], [-.05 * sin(a), .52, -.05 * cos(a)], .055, .042); }
}
export function tripod(p) {
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; p.log(C.woodDark, [.95 * sin(a), -.08, .95 * cos(a)], [-.05 * sin(a), 1.75, -.05 * cos(a)], .035, .028); }
  p.log(C.iron, [0, 1.68, 0], [0, 1.02, 0], .01, .01, { surf:0 }); p.turned(C.iron, [[0, .62], [.15, .64], [.21, .74], [.2, .88], [.16, .95], [.19, .98]], 12); p.turned('#8a5a2c', [[0, .9], [.17, .9]], 12);
}
export function logseat(p) {
  p.log(C.bark, [-.95, .2, 0], [.95, .22, 0], .24, .22, { moss:.5 }); for (const s of [1, -1]) { p.turned(C.cut, [[0, 0], [.2, 0]], 9, s * .957, .21, 0, { rz:-s * PI / 2, surf:1 }); p.beam(C.bark, s * .55, .02, .02, .16, .2, .5); }
  weeds(p, .6, .25, .3, 10);
}
export function stores(p) {
  crate(p, 0, .27, 0, .15, .56); crate(p, .72, .23, .1, -.3, .46); crate(p, .1, .75, -.02, .5, .4); barrel(p, -.75, 0, .05, 0); sack(p, .35, 0, .62, .28); sack(p, .9, 0, .6, .22);
  // 捲起的被鋪、水壺、一把靠著的木弓
  p.log(C.red, [-.95, .16, .7], [-.3, .16, .78], .15, .15, { surf:0 }); for (const x of [-.8, -.45]) p.log(C.rope, [x, .16, .72], [x + .05, .16, .725], .157, .157, { surf:0 });
}
// 晾衣繩和小旗，讓營地在遠處也看得見
export function pennon(p) {
  p.log(C.woodDark, [0, -.4, 0], [0, 5.4, 0], .06, .035); p.turned(C.brass, [[0, 5.4], [.05, 5.45], [0, 5.55]], 8);
  const n = p.fine ? 8 : 3, f = [], g = [], at = (i, j) => { const u = i / n, h = .62 * (1 - u * .72), x = .05 + u * 1.7; return [x, 4.98 - u * .22 + (j - .5) * h, .1 * sin(u * 6) * u]; };
  for (let i = 0; i < n; i++) { f.push([at(i, 0), at(i + 1, 0), at(i + 1, .72), at(i, .72)]); g.push([at(i, .72), at(i + 1, .72), at(i + 1, 1), at(i, 1)]); }
  const sway = x => max(0, x - .05) * .16; p.quads(C.blue, f, { sway }); p.quads(C.cream, g, { sway }); p.rock(C.stoneDark, .12, .02, .1, .5, .4, .4); p.rock(C.stone, -.16, .02, -.06, .4, .34, .4);
}

// ---- 觀景台：半圓石台，矮牆在 +Z 一側。y 為 0 的台面由放置時決定
export const LOOKOUT = { r:3.3, back:-1.7 };
export function lookout(p) {
  const { r, back } = LOOKOUT, a1 = Math.acos(back / r), n = 13;
  for (let i = 0; i < n; i++) {
    const a = -a1 + 2 * a1 * (i + .5) / n, w = 2 * a1 * r / n + .08, x = r * sin(a), z = r * cos(a);
    for (let k = 0; k < 4; k++) p.stone(k % 2 ? C.stone : C.stoneDark, x, -.22 - k * .42, z, w + .06, .42, .62, { ry:a, moss:.9 });
    if (Math.abs(a) > a1 * .9) continue;
    p.stone(C.stone, x, .2, z, w, .42, .46, { ry:a }); if (i !== 9) { p.stone(C.stone, x, .56, z, w * .98, .32, .42, { ry:a, moss:.7 }); p.stone(C.stoneWarm, x, .79, z, w, .14, .58, { ry:a, moss:1 }); }
  }
  const plan = new THREE.Shape(Array.from({ length:21 }, (_, i) => { const a = -a1 + 2 * a1 * i / 20; return new THREE.Vector2(r * sin(a), -r * cos(a)); }));
  p.add(new THREE.ExtrudeGeometry(plan, { depth:1.4, bevelEnabled:false }).rotateX(-PI / 2).translate(0, -1.44, 0), C.stoneDark, 0, 0, 0, { surf:2 });
  const chord = r * sin(a1); for (let i = 0; i < 6; i++) p.stone(C.stoneWarm, (i - 2.5) * chord / 3, -.16, back - .02, chord / 3 - .02, .36, .5, { moss:.6 });
  for (let x = -r + .3; x < r - .2; x += .78) for (let z = back; z < r - .3; z += .78) if (hypot(x + .3, z + .3) < r - .3) p.paver(C.stone, x + .3, .012, z + .3, .75, .75, { ry:p.spread(-.03, .03), moss:.4 });
  for (let i = 0; i < 3; i++) p.stone(C.stoneWarm, -1 + i, -.3, back - .56, .98, .34, .6, { moss:.5 });
  p.within(place(0, 0, .1), () => bench(p));
  // 方位石桌
  p.turned(C.stone, [[.28, 0], [.2, .1], [.16, .5], [.17, .72], [.42, .8]], 12, 1.9, 0, .95, { surf:2 }); p.turned(C.stoneWarm, [[.46, .8], [.47, .9], [0, .92]], 16, 1.9, 0, .95, { surf:2 }); p.turned(C.brass, [[.2, .922], [.2, .932], [0, .936]], 8, 1.9, 0, .95); p.beam(C.iron, 1.9, .95, .95, .05, .012, .52, { surf:0, ry:.4 });
  p.leaves(C.leafDark, -2.6, .1, 2.1, .5, .4, .4, 70, .18, [-.6, .3, .7]); p.leaves('#e6b23f', -1.4, .84, 2.95, .25, .03, .12, 16, .07, [0, 1, 0]);
}
export function bench(p) {
  for (const s of [1, -1]) { p.stone(C.stoneDark, s * .7, .16, 0, .24, .5, .44); p.beam(C.woodDark, s * .72, .7, -.26, .09, .72, .07, { rx:-.18 }); }
  for (let i = 0; i < 3; i++) p.beam(i % 2 ? C.woodPale : C.wood, 0, .44, -.15 + i * .16, 1.95, .06, .15); for (const y of [.68, .9]) p.beam(C.wood, 0, y, -.27 - (y - .68) * .18, 1.95, .15, .045, { rx:-.18 });
}
// 歇腳處：長椅、樹樁桌和水甕
export function rest(p) {
  bench(p); p.log(C.bark, [1.6, -.1, .35], [1.6, .46, .35], .3, .27, { moss:.4 }); p.turned(C.cut, [[0, .465], [.265, .465]], 10, 1.6, 0, .35, { surf:1 });
  p.turned('#a86a45', [[.08, .47], [.13, .56], [.12, .68], [.05, .74], [.07, .79]], 10, 1.55, 0, .3); p.turned(C.cream, [[.03, .47], [.045, .55], [.04, .55], [0, .5]], 8, 1.74, 0, .42);
  p.rock(C.stoneDark, -1.5, .1, -.1, .8, .7, .7); p.rock(C.stone, -1.95, .06, .3, .5, .4, .5); weeds(p, -1.4, .3, .4, 16); weeds(p, .2, -.4, .8, 18);
}
// 石燈柱，兼作里程石
export function lantern(p) {
  p.stone(C.stoneDark, 0, .02, 0, .74, .44, .7, { moss:.9 }); p.stone(C.stone, 0, .62, 0, .4, .84, .36, { moss:.5 }); p.stone(C.stoneWarm, 0, 1.1, 0, .56, .14, .52, { moss:.6 });
  for (const x of [1, -1]) for (const z of [1, -1]) p.stone(C.stone, x * .18, 1.36, z * .16, .1, .4, .1, { moss:.2 });
  p.turned(C.glow, [[.07, 0], [.1, .12], [.06, .26], [0, .3]], 7, 0, 1.18, 0, { glow:1.12 }); p.stone(C.stoneWarm, 0, 1.6, 0, .7, .15, .66, { moss:1 }); p.stone(C.stone, 0, 1.73, 0, .44, .14, .42, { moss:1 }); weeds(p, 0, .2, .42, 14);
}
