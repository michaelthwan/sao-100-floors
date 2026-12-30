// 五段長路上的地標。形狀沿用 wayside-kit.js 的零件工具，收進 ruins.js 的同一個 BatchedMesh，不增加繪製次數。
// 局部 Y 向上；路旁物件的 +Z 朝路，跨路物件的 X 橫過道路。AI 協作，human_reviewed: false。
import * as THREE from 'three';
import { C } from './wayside-kit.js?v=2';

const { sin, cos, PI, max, min, hypot } = Math, TAU = PI * 2;
const SHINGLE = '#7d5a48', LIME = '#efe6d2';
const weeds = (p, x, z, r, n, size = .3, hex) => p.leaves(hex ?? (p.random() < .5 ? C.leaf : C.leafDark), x, .02, z, r, .03, r, n, size, [0, 1, 0], { sway:.02 });

// ---- 風車塔：四腳木架、水箱、石水槽。葉輪另成一件，會轉
export const PUMP = { hub:10.4, front:.95 };
const leg = (s, t, y) => [s * (1.75 - 1.2 * y / 9.6), y, t * (1.75 - 1.2 * y / 9.6)];
export function windpump(p) {
  for (const s of [1, -1]) for (const t of [1, -1]) { p.log(C.woodPale, leg(s, t, -.4), leg(s, t, 9.6), .15, .1); p.stone(C.stone, s * 1.78, .05, t * 1.78, .62, .5, .62, { ry:s * .2 }); }
  for (const [y0, y1] of [[.5, 3.1], [3.1, 5.6], [5.6, 7.9]]) for (const [a, b] of [[[1, 1], [-1, 1]], [[-1, 1], [-1, -1]], [[-1, -1], [1, -1]], [[1, -1], [1, 1]]]) {
    p.log(C.wood, leg(...a, y1), leg(...b, y1), .075); p.log(C.woodDark, leg(...a, y0), leg(...b, y1), .045); if (p.fine) p.log(C.woodDark, leg(...b, y0), leg(...a, y1), .045);
  }
  // 高處的水箱和工作台
  for (let i = -3; i <= 3; i++) p.beam(C.wood, i * .33, 8.02, 0, .3, .08, 2.3);
  p.log(C.iron, [0, 8, 0], [0, 10.9, 0], .09, .07, { surf:4 }); p.log(C.iron, [0, PUMP.hub, -1.1], [0, PUMP.hub, .85], .08, .08, { surf:4 });
  p.turned(C.woodDark, [[.3, PUMP.hub - .26], [.34, PUMP.hub], [.3, PUMP.hub + .26]], 10, 0, 0, 0, { surf:1 });
  // 尾舵
  p.log(C.woodPale, [0, PUMP.hub, -1], [0, PUMP.hub + .1, -3.1], .05); p.quads(C.red, [[[0, PUMP.hub - .5, -2.6], [0, PUMP.hub - .7, -4], [0, PUMP.hub + .95, -4.2], [0, PUMP.hub + .6, -2.6]]], { surf:1 });
  for (let y = 1; y < 7.8; y += .42) p.beam(C.wood, 0, y, 1.78 - 1.2 * y / 9.6, .62, .05, .07);
  // 抽水管和水槽，水面發亮
  p.log(C.iron, [0, -.3, 0], [0, 8, 0], .06, .06, { surf:4 }); p.log(C.iron, [0, .95, 0], [2.3, .95, .2], .05, .05, { surf:4 });
  p.wall({ x0:1.9, x1:4.7, y0:-.3, z:-.45, d:.26, top:() => .62, course:.32, long:[.5, .8] }); p.wall({ x0:1.9, x1:4.7, y0:-.3, z:.95, d:.26, top:() => .62, course:.32, long:[.5, .8] });
  for (const x of [1.95, 4.65]) p.stone(C.stone, x, .16, .25, .28, .92, 1.5); p.add(new THREE.BoxGeometry(2.5, .04, 1.2), '#5d93a0', 3.3, .46, .25, { surf:4 });
  weeds(p, 3.4, 1.4, 1.5, 34, .34, '#7f9a48'); weeds(p, 0, 0, 1.6, 24, .3, '#9a9a52');
}
export function windrotor(p) {
  p.turned(C.iron, [[.01, .12], [.2, .1], [.22, -.1], [.01, -.12]], 10, 0, 0, 0, { rx:PI / 2, surf:4 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = (q, w, z) => [sin(a) * q + cos(a) * w, cos(a) * q - sin(a) * w, z]; p.quads(i % 4 ? C.canvas : C.red, [[r(.75, -.13, .10), r(2.45, -.34, .16), r(2.5, .30, -.12), r(.75, .13, -.06)]], { surf:0, tint:p.spread(.9, 1.06) }); if (p.fine) p.log(C.woodDark, [0, 0, 0], r(2.4, 0, 0), .028); }
  for (const q of [1.45, 2.3]) p.add(new THREE.TorusGeometry(q, .028, 4, p.fine ? 36 : 14), C.iron, 0, 0, 0, { surf:4 });
}
export function farPump(p) { p.add(new THREE.CylinderGeometry(.5, 1.9, 9.6, 4, 1, true), C.woodDark, 0, 4.8, 0, { ry:PI / 4, surf:1 }); p.add(new THREE.CircleGeometry(2.4, 10), C.canvas, 0, PUMP.hub, PUMP.front); }

// ---- 風蝕紅岩：幾根高低不一的岩柱靠在一起，薄岩層隨高度略斜，豎向有雨水沖出的溝
const spire = (p, x, z, w, h, d, lean) => {
  const n = p.fine ? 26 : 12, k = p.random() * 40, ys = [0]; while (ys.at(-1) < 1) ys.push(min(1, ys.at(-1) + (p.fine ? p.spread(.022, .085) : p.spread(.09, .16)) * 7 / (h + 2)));
  if (1 - ys.at(-2) < .02) ys.splice(-2, 1);
  const hard = ys.map(() => p.spread(.93, 1.05)), at = (i, j) => {
    const t = ys[i], a = j / n * TAU, foot = .34 * max(0, 1 - t * 3.4) ** 1.6, crown = t > .86 ? 1 - ((t - .86) / .14) ** 2 * .42 : 1, gully = 1 - .17 * max(0, sin(a * 4 + k + 1.3 * sin(t * 5 + k))) ** 3 - .10 * max(0, sin(a * 7 - k * 2 + t)) ** 4;
    const r = (.74 + foot - .10 * t + .10 * sin(t * 6 + k)) * crown * gully * hard[i] * (1 + .15 * sin(a * 2 + k) + .07 * sin(a * 5 + k * 3 + t * 2));
    const y = -.8 + t * (h + .8) + (t > .05 && t < .97 ? .05 * h * cos(a - k) * .6 : t >= .97 ? .05 * h * cos(a - k) : 0);
    return [x + cos(a) * r * w / 2 + lean * t * t * h, y, z + sin(a) * r * d / 2];
  };
  for (let i = 0; i < ys.length - 1; i++) { const faces = []; for (let j = 0; j < n; j++) faces.push([at(i, j + 1), at(i, j), at(i + 1, j), at(i + 1, j + 1)]); const q = p.random(); p.quads(q < .16 ? '#dcb78f' : q < .5 ? '#c08a66' : q < .82 ? '#b47a5a' : '#9c6550', faces, { surf:2, moss:.04, tint:p.spread(.93, 1.07) }); }
  const top = [], e = ys.length - 1; for (let j = 0; j < n; j++) top.push([at(e, j + 1), at(e, j), [x + lean * h, h + .22, z]]); p.quads('#cfa27c', top, { surf:2, moss:.25 });
};
export const redrock = (w, h, d, twist) => p => {
  spire(p, 0, 0, w * .62, h, d * .66, twist * .05); spire(p, w * .34, d * .12, w * .46, h * .66, d * .6, .03); spire(p, -w * .33, -d * .1, w * .42, h * .44, d * .62, -.03); if (h > 5) spire(p, -w * .12, d * .36, w * .34, h * .30, d * .36, 0);
  for (let i = 0; i < 11; i++) { const a = p.random() * TAU, s = p.spread(.35, 1.2); p.rock(i % 2 ? '#b47a5a' : '#c39470', cos(a) * w * p.spread(.52, .78), s * .16, sin(a) * d * p.spread(.52, .8), s, s * .62, s * .9, { moss:.05 }); }
  for (let i = 0; i < 9; i++) { const a = p.random() * TAU; weeds(p, cos(a) * w * .62, sin(a) * d * .64, .5, 18, .4, i % 2 ? '#a3a052' : '#c1a95c'); }
  p.leaves('#8a9a4c', w * .3, h * .66 + .2, d * .1, w * .13, .1, d * .13, 40, .3, [0, 1, 0]);
};
export const farRock = (w, h, d) => p => { for (const [x, k, q] of [[0, 1, .5], [.34, .66, .4], [-.33, .44, .4]]) p.add(new THREE.CylinderGeometry(w * q * .36, w * q * .56, h * k, 7), '#b98262', x * w, h * k / 2, 0, { surf:2 }); };

// ---- 坡頂石門：路由拱下通過，兩側殘牆沿坡而下，頂上有一座小鐘架
export const GATE = { r:4.7, spring:3.4, half:7.1 };
export function roadgate(p) {
  const { r, spring, half } = GATE, t = .8;
  const hole = y0 => { if (y0 < spring) return [-r, r]; const y = y0 - spring; return y < r + t ? [-Math.sqrt((r + t) ** 2 - y * y), Math.sqrt((r + t) ** 2 - y * y)] : null; };
  p.wall({ x0:-half, x1:half, y0:-1.2, d:2, top:x => x < -5.6 ? 7.6 + .6 * sin(x * 4) : x > 4.4 ? 7.2 - (x - 4.4) * 1.1 : 9.9 + .15 * sin(x * 5), hole, course:.62, long:[.8, 1.5], hex:C.stoneWarm });
  p.ring({ cy:spring, r, t, a0:-PI / 2, a1:PI / 2, count:19, d:2.35, hex:C.stone });
  for (const s of [1, -1]) { p.stone(C.stoneDark, s * (r + 1.1), .1, 0, 2.7, 1.4, 2.8, { moss:.9 }); p.stone(C.stoneWarm, s * (r + 1), spring - .1, 0, 2.3, .34, 2.6); for (const z of [1, -1]) p.turned(C.stoneWarm, [[.42, .8], [.46, .95], [.34, 1.1], [.32, 3], [.46, 3.3]], 12, s * (r + .75), 0, z * 1.25, { surf:2, moss:.4 }); }
  for (let i = 0; i < 6; i++) p.stone(C.stoneWarm, -5 + i * 1.72, 10.05, 0, 1.66, .34, 2.4, { moss:.9 });
  // 鐘架
  for (const s of [1, -1]) p.stone(C.stone, -.4 + s * .95, 11.2, 0, .5, 2.1, .7); p.stone(C.stoneWarm, -.4, 12.4, 0, 2.8, .3, .95, { moss:.6 }); p.quads(SHINGLE, [[[-1.9, 12.55, .55], [1.1, 12.55, .55], [-.4, 13.6, 0]], [[1.1, 12.55, -.55], [-1.9, 12.55, -.55], [-.4, 13.6, 0]], [[1.1, 12.55, .55], [1.1, 12.55, -.55], [-.4, 13.6, 0]], [[-1.9, 12.55, -.55], [-1.9, 12.55, .55], [-.4, 13.6, 0]]], { surf:1 });
  p.turned(C.brass, [[.4, 11.1], [.36, 11.2], [.25, 11.6], [.17, 11.85], [.02, 11.93]], 14, -.4, 0, 0, { surf:4 }); p.log(C.iron, [-.4, 11.35, 0], [-.4, 11, 0], .05, .07, { surf:4 });
  // 沿坡的殘牆、落石、藤
  for (const s of [1, -1]) p.within(new THREE.Matrix4().makeTranslation(s * 10.2, .5, 0), () => p.wall({ x0:-3.2, x1:3.2, y0:-1.4, d:1.1, top:x => 2.7 - s * x * .32 + .4 * sin(x * 2.6), course:.5, long:[.6, 1.1], hex:C.stoneWarm }));
  for (const [x, z, a] of [[6.2, 2.6, .8], [7.6, 3.1, .6], [8.9, 2.2, .9], [6.9, -2.4, .7], [-8.2, 2, .6]]) p.stone(C.stone, x, .3 + a * .2, z, a, a * .7, a * .85, { ry:x * 3, rx:.2, moss:.9 });
  for (const z of [1, -1]) for (const [x, y, w, h, n] of [[-6, 6, .9, 1.6, 90], [-3.4, 8.8, 1.2, .7, 80], [5.6, 5.4, .8, 1.5, 80], [2, 9.1, 1.4, .5, 60], [-10, 2.3, 1.6, .8, 60]]) { p.leaves(C.leafDark, x, y, z * 1.08, w, h, .06, n, .22, [0, .2, z]); p.leaves(C.leaf, x + .3, y - .3, z * 1.12, w * .7, h * .7, .06, n >> 1, .2, [0, .2, z]); }
  for (const x of [-8, -6.4, 6.3, 8, 10]) for (const z of [1.5, -1.5]) weeds(p, x, z, .8, 16, .34);
}
export function farGate(p) { for (const s of [1, -1]) p.add(new THREE.BoxGeometry(2.4, 8, 2), C.stoneWarm, s * 5.9, 3.8, 0, { surf:2 }); p.add(new THREE.BoxGeometry(11.6, 2.2, 2), C.stoneWarm, 0, 8.9, 0, { surf:2 }); p.add(new THREE.BoxGeometry(2, 3, .8), C.stone, -.4, 11.4, 0, { surf:2 }); for (const s of [1, -1]) p.add(new THREE.BoxGeometry(6, 3.4, 1), C.stoneWarm, s * 10.2, 1.4, 0, { surf:2 }); }

// ---- 鴿塔：灰泥圓塔、木瓦錐頂、成排的鴿洞
export function dovecote(p) {
  const R = 2.5, H = 7.2, n = p.fine ? 28 : 12;
  p.turned(LIME, [[R + .12, -.6], [R + .1, 1.1], [R, 1.25], [R - .12, H]], n, 0, 0, 0, { surf:2, moss:.12 }); p.turned(C.stoneDark, [[R + .3, -.6], [R + .3, .5], [R + .18, .62]], n, 0, 0, 0, { surf:2, moss:.7 });
  for (const y of [3.9, 5.9]) p.turned(C.stoneWarm, [[R - .05, y], [R + .26, y + .08], [R + .26, y + .2], [R - .05, y + .3]], n, 0, 0, 0, { surf:2 });
  // 鴿洞兩排，洞口有踏板
  for (const [y, m] of [[4.7, 14], [6.45, 14]]) for (let i = 0; i < m; i++) { const a = (i + .5) / m * TAU, r = R - .02 - y * .013; p.add(new THREE.BoxGeometry(.26, .4, .1), '#3a2f2a', sin(a) * r, y, cos(a) * r, { ry:a, surf:1 }); if (p.fine) p.beam(C.woodPale, sin(a) * (r + .1), y - .26, cos(a) * (r + .1), .4, .05, .26, { ry:a }); }
  // 錐頂：一圈圈木瓦
  const rows = p.fine ? 11 : 5, at = i => { const t = i / rows; return [(R + .75) * (1 - t) ** .92 + .12, H - .35 + 4.3 * t]; };
  for (let i = 0; i < rows; i++) { const [r0, y0] = at(i), [r1, y1] = at(i + 1), m = p.fine ? max(8, Math.round(30 * (1 - i / rows * .75))) : 12; for (let j = 0; j < m; j++) { const a = (j + (i % 2) * .5) / m * TAU, b = a + TAU / m * .97, q = r0 + .06, d = p.fine ? p.spread(-.05, .05) : 0; p.quads(p.random() < .3 ? '#8d6650' : SHINGLE, [[[sin(a) * q, y0 - .06 + d, cos(a) * q], [sin(b) * q, y0 - .06 + d, cos(b) * q], [sin(b) * r1, y1 + .05, cos(b) * r1], [sin(a) * r1, y1 + .05, cos(a) * r1]]], { surf:1, tint:p.spread(.82, 1.12), moss:.12 }); } }
  p.turned(C.woodDark, [[.2, H + 3.85], [.26, H + 4.1], [.06, H + 4.6], [.02, H + 5.3]], 8, 0, 0, 0, { surf:1 }); p.quads(C.brass, [[[-.5, H + 4.95, 0], [.1, H + 4.85, 0], [.62, H + 5.15, 0], [0, H + 5.2, 0]]], { surf:4 });
  // 門、石階、旁邊的飼料桶
  p.beam(C.board, 0, 1.15, R + .05, 1, 2.1, .14); for (const s of [1, -1]) p.stone(C.stoneWarm, s * .66, 1.1, R + .08, .28, 2.3, .36); p.stone(C.stoneWarm, 0, 2.36, R + .08, 1.7, .3, .42); p.stone(C.stone, 0, .02, R + .55, 1.7, .34, .8);
  p.leaves(C.leafDark, -1.75, 2.1, R - .75, .5, 1.8, .2, 130, .22, [-.6, .2, .8]); p.leaves(C.leaf, -1.6, 2.9, R - .6, .5, 1.4, .2, 70, .2, [-.6, .2, .8]); p.leaves('#d66a86', -1.65, 2.7, R - .5, .5, 1.6, .15, 34, .13, [-.6, .2, .8]);
  for (let i = 0; i < 9; i++) weeds(p, sin(i * .7) * 2.9, cos(i * .7) * 2.9, .5, 12, .34);
}
export function farCote(p) { p.add(new THREE.CylinderGeometry(2.4, 2.6, 7.4, 9, 1, true), LIME, 0, 3.6, 0, { surf:2 }); p.add(new THREE.ConeGeometry(3.3, 4.6, 9), SHINGLE, 0, 9.1, 0, { surf:1 }); }

// ---- 草編蜂箱排在長凳上，和稻草人
export function hives(p) {
  p.beam(C.wood, 0, .52, 0, 4.6, .1, .7); for (const x of [-2, 0, 2]) for (const z of [.24, -.24]) p.beam(C.woodDark, x, .22, z, .1, .56, .1);
  for (let i = 0; i < 4; i++) { const x = -1.68 + i * 1.12, s = .92 + .14 * sin(i * 2.4), prof = []; for (let k = 0; k <= 7; k++) { const t = k / 7; prof.push([s * .42 * Math.sqrt(max(.004, 1 - t ** 2.4)) + (k % 2 ? .025 : 0), .57 + t * .72 * s]); } p.turned(i % 2 ? C.straw : C.strawDark, prof, 14, x, 0, 0, { surf:0 }); p.add(new THREE.BoxGeometry(.13, .09, .06), '#2f241c', x, .64, .43 * s, { surf:1 }); }
  p.quads(SHINGLE, [[[-2.6, 1.75, .75], [2.6, 1.75, .75], [2.6, 2.15, -.55], [-2.6, 2.15, -.55]]], { surf:1 }); for (const x of [-2.4, 2.4]) { p.log(C.woodDark, [x, -.2, .6], [x, 1.8, .62], .05); p.log(C.woodDark, [x, -.2, -.45], [x, 2.15, -.45], .05); }
  weeds(p, 0, .7, 2, 36, .32); p.leaves('#e7c84f', 0, .25, .9, 2.2, .15, .3, 26, .13, [0, 1, .3], { sway:.02 });
}
export function scarecrow(p) {
  p.log(C.woodDark, [0, -.3, 0], [0, 2.2, 0], .06, .05); p.log(C.woodDark, [-.95, 1.52, 0], [.95, 1.62, 0], .045);
  p.quads(C.blue, [[[-.8, 1.68, .1], [.8, 1.76, .1], [.42, .75, .17], [-.4, .7, .17]], [[.8, 1.76, -.1], [-.8, 1.68, -.1], [-.4, .72, -.17], [.42, .77, -.17]]], { surf:0, sway:(x, y) => .03 * max(0, 1.6 - y) });
  p.quads(C.canvas, [[[-.95, 1.7, .11], [-.7, 1.72, .12], [-.72, 1.25, .12], [-1, 1.2, .1]], [[.7, 1.78, .12], [.95, 1.8, .11], [1, 1.3, .1], [.72, 1.33, .12]]], { surf:0, sway:.02 });
  p.turned(C.canvas, [[.02, 1.76], [.17, 1.84], [.2, 1.98], [.15, 2.14], [.02, 2.2]], 10, 0, 0, 0, {}); p.turned(C.straw, [[.42, 2.1], [.4, 2.13], [.19, 2.16], [.14, 2.4], [.02, 2.46]], 12, .02, 0, 0, { rz:.08 }); for (const s of [1, -1]) p.leaves(C.straw, s * 1, 1.6, 0, .08, .1, .08, 16, .2, [s, 0, 0]); p.leaves(C.straw, 0, .72, 0, .3, .06, .15, 26, .22, [0, -1, 0]);
}

// ---- 橫跨道路的倒樹：一頭在高坡，根盤朝天；一頭架在石堆上。樹身長滿苔和小蕨
export const TRUNK = [[-19, 4.0], [-11, 5.0], [-3, 5.75], [5, 5.75], [12.5, 5.05]];
export function trunk(p) {
  const pts = TRUNK.map(([x, y], i) => new THREE.Vector3(x, y, [.8, .1, -.2, .1, .7][i])), curve = new THREE.CatmullRomCurve3(pts), N = p.fine ? 40 : 14, K = p.fine ? 18 : 8, k = 3.1, ring = i => { const t = i / N, c = curve.getPoint(t), r = 1.5 - .6 * t + .5 * max(0, .1 - t) * 6; return Array.from({ length:K }, (_, j) => { const a = j / K * TAU, w = r * (1 + .10 * max(0, sin(a * 6 + t * 5 + k)) + .06 * sin(a * 11 - t * 9) + .05 * sin(t * 23)); return [c.x, c.y + cos(a) * w, c.z + sin(a) * w]; }); };
  for (let i = 0, a = ring(0); i < N; i++) { const b = ring(i + 1), bark = [], moss = []; for (let j = 0; j < K; j++) { const q = [a[j], a[(j + 1) % K], b[(j + 1) % K], b[j]], c = cos((j + .5) / K * TAU); (c > .45 + .3 * sin(i * 1.7) ? moss : bark).push(q); } if (bark.length) p.quads('#a58a6c', bark, { surf:1, moss:.35, tint:1 }); if (moss.length) p.quads('#7d9a48', moss, { surf:3, moss:1 }); a = b; }
  // 斷口和根盤
  const end = ring(N), c1 = curve.getPoint(1); p.quads(C.cut, end.map((q, j) => [q, end[(j + 1) % K], [c1.x + .25, c1.y, c1.z]]), { surf:1 });
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, L = p.spread(1.8, 3.3), y = 4 + cos(a) * L, z = .8 + sin(a) * L; p.log(C.woodDark, [-18.4, 4 + cos(a) * .7, .8 + sin(a) * .7], [-19.4 - p.spread(0, .8), max(1.2, y), z], .3, .07); if (p.fine) p.log(C.woodDark, [-19.1, 4 + cos(a) * L * .6, .8 + sin(a) * L * .6], [-20.2, max(1.3, 4 + cos(a + .3) * L), .8 + sin(a + .3) * L], .11, .03); } p.rock('#6b5440', -19.2, 3.9, .8, 1.3, 3.2, 3.2, { surf:2, moss:.5 });
  for (const [x, z, y, L] of [[-7, 1, 1.4, 2.2], [1, -1, 1.8, 2.6], [8, 1, 1.5, 1.8], [4, -.4, 2, 1.7]]) { const h = 5.6; p.log('#94785c', [x, h, z * .5], [x + .9, h + y * .7, z * L * .8], .3, .17); p.log('#94785c', [x + .9, h + y * .7, z * L * .8], [x + 1.1, h + y * 1.5, z * L * 1.5], .17, .05); p.log('#94785c', [x + .9, h + y * .7, z * L * .8], [x + 2.1, h + y, z * L], .1, .03); p.leaves(C.leaf, x + 1.2, h + y * 1.3, z * L * 1.3, .7, .5, .6, 46, .26, [0, 1, 0]); }
  // 架着樹梢的石堆
  for (const [x, y, z, w, h, d] of [[10.4, 1.4, .3, 4, 3.6, 3.8], [12.6, .8, -1.6, 2.8, 2.4, 2.6], [8.8, .5, 1.9, 1.9, 1.5, 1.8], [11.4, 3, .5, 2.8, 1.9, 2.6], [13.2, .6, 1.8, 2, 1.7, 2.1]]) p.rock(C.stone, x, y, z, w, h, d, { moss:.95, ry:x });
  // 垂下的藤、蕨和菇
  for (const [x, n] of [[-13, 60], [-8.4, 80], [-2.5, 44], [2.6, 60], [7, 80]]) { const y = 5; p.leaves(C.leafDark, x, y - .9, .9, .9, 1.1, .2, n, .24, [0, .1, 1]); p.leaves(C.leaf, x + .6, y - .6, -.95, .8, 1, .2, n, .22, [0, .1, -1]); p.leaves('#7fae4a', x, y + 1.05, 0, 1.2, .12, .5, n >> 1, .4, [0, 1, 0]); }
  for (let i = 0; i < 10; i++) { const x = -15 + i * 2.6 + p.random(), s = i % 2 ? 1 : -1, y = 4.6 + p.random() * .5; p.turned('#e0c79a', [[.02, .02], [.22, .02], [.2, .08], [.02, .13]], 8, x, y, s * 1.1, { surf:0 }); }
  for (const x of [8.5, 10, 12, 13.6]) weeds(p, x, 2.4, .8, 20, .4);
}
export function farTrunk(p) { p.log(C.bark, [-19, 4, .8], [12.5, 4.9, .7], 1.3, .8); p.add(new THREE.BoxGeometry(5, 4, 4), C.stone, 11, 1.6, 0, { surf:2 }); p.add(new THREE.CylinderGeometry(3, 3, 1, 8), C.woodDark, -19.2, 4, .8, { rz:PI / 2, surf:1 }); }

// ---- 避雨亭：四柱、陡斜木瓦頂、三面長凳和一盞吊燈；旁邊的柴堆
export function shelter(p) {
  for (const x of [-2.1, 2.1]) for (const z of [-1.4, 1.4]) { p.log(C.wood, [x, -.3, z], [x, 2.75, z], .15, .13); p.stone(C.stone, x, .05, z, .5, .4, .5); p.log(C.woodDark, [x, 1.9, z], [x * .62, 2.7, z], .06); }
  for (const z of [-1.4, 1.4]) p.beam(C.woodDark, 0, 2.8, z, 5.4, .22, .2); for (const x of [-2.1, 0, 2.1]) { p.beam(C.woodDark, x, 2.85, 0, .18, .2, 3.4); p.log(C.woodDark, [x, 2.85, 0], [x, 4.5, 0], .07); }
  p.beam(C.woodDark, 0, 4.62, 0, 5.8, .2, .2);
  const rows = p.fine ? 9 : 4, slope = (s, t) => [2.45 + (4.75 - 2.45) * t, s * 2.3 * (1 - t)]; for (const s of [1, -1]) for (let i = 0; i < rows; i++) { const [y0, z0] = slope(s, i / rows), [y1, z1] = slope(s, (i + 1.25) / rows), m = p.fine ? 13 : 5; for (let j = 0; j < m; j++) { const x0 = -2.95 + j / m * 5.9 + (i % 2) * .1, x1 = x0 + 5.9 / m * .97, d = p.fine ? p.spread(-.04, .04) : 0; p.quads(p.random() < .25 ? '#8d6650' : SHINGLE, [[[x0, y0 + d + .05, z0], [x1, y0 + d + .05, z0], [x1, min(4.78, y1), z1], [x0, min(4.78, y1), z1]]], { surf:1, tint:p.spread(.8, 1.12), moss:.3 }); } }
  for (let i = -3; i <= 3; i++) for (let j = -1; j <= 1; j++) p.stone(C.stone, i * .68, -.02, j * .95, .64, .2, .9, { moss:.6 });
  p.beam(C.wood, 0, .47, -1.15, 3.9, .09, .5); p.beam(C.wood, 0, .95, -1.42, 3.9, .32, .07); for (const s of [1, -1]) { p.beam(C.wood, s * 1.9, .47, -.1, .45, .09, 1.7); p.beam(C.woodDark, s * 1.9, .22, .5, .4, .45, .1); p.beam(C.woodDark, s * 1.5, .22, -1.15, .1, .45, .4); }
  p.log(C.iron, [0, 2.78, .2], [0, 2.4, .2], .015, .015, { surf:4 }); p.add(new THREE.BoxGeometry(.24, .32, .24), C.glow, 0, 2.2, .2, { glow:1 }); for (const y of [2.02, 2.4]) p.beam(C.iron, 0, y, .2, .32, .05, .32, { surf:4 });
  // 掛着的斗篷、放下的背包
  p.quads(C.red, [[[2.24, 2.2, -.9], [2.24, 2.2, -.25], [2.3, 1.1, -.1], [2.3, 1.05, -1.05]]], { surf:0, sway:(x, y) => .03 * max(0, 2 - y) }); p.rock(C.woodPale, -1.75, .68, -.4, .55, .5, .42, { surf:0, moss:0 }); p.log(C.rope, [-1.9, .8, -.4], [-1.55, .82, -.4], .09, .09, { surf:0 });
  p.leaves('#8aa24a', -1.2, 4, 1, 1, .4, .5, 50, .2, [0, .7, .7]); for (const x of [-2.6, 2.6]) weeds(p, x, 1.4, .6, 18, .34);
}
export function farShelter(p) { p.quads(SHINGLE, [[[-2.95, 2.5, 2.3], [2.95, 2.5, 2.3], [2.95, 4.75, 0], [-2.95, 4.75, 0]], [[2.95, 2.5, -2.3], [-2.95, 2.5, -2.3], [-2.95, 4.75, 0], [2.95, 4.75, 0]]], { surf:1 }); for (const x of [-2.1, 2.1]) p.add(new THREE.BoxGeometry(.3, 2.7, 2.8), C.woodDark, x, 1.3, 0, { surf:1 }); }
export function woodpile(p) {
  for (const x of [-1.7, 1.7]) for (const z of [-.45, .45]) p.log(C.woodDark, [x, -.3, z], [x, 1.7, z], .06);
  const n = p.fine ? 7 : 5; for (let i = 0; i < 7; i++) for (let j = 0; j < n; j++) { const x = -1.42 + i * .47 + (j % 2) * .1, y = .2 + j * (p.fine ? .21 : .3), r = p.spread(.1, .14); if (j > n - 2 && p.random() < .4) continue; p.log(C.bark, [x, y, -.6], [x, y, .6], r * (p.fine ? 1 : 1.5)); p.add(new THREE.CircleGeometry(r * .92, p.fine ? 8 : 5), C.cut, x, y, .612, { surf:1 }); }
  p.quads(SHINGLE, [[[-2, 1.62, .85], [2, 1.62, .85], [2, 2, -.8], [-2, 2, -.8]]], { surf:1, moss:.5 }); p.turned(C.bark, [[.42, -.2], [.4, .5], [.01, .52]], 10, 2.9, 0, .4, { surf:1 }); p.log(C.woodPale, [2.9, .55, .4], [3.35, 1.25, .55], .03); p.beam(C.iron, 2.92, .58, .4, .3, .16, .05, { surf:4, rz:.5 });
  weeds(p, 0, .9, 1.7, 26, .32);
}
