// 外緣欄杆和雲瀑台的造型。岩石和樹在 rim-wild.js。+Z 朝樓層外，單位公尺。
import * as THREE from 'three';
import { C } from '../../shared/routes/wayside-kit.js';
import { lamp } from '../../shared/terrain/water-shapes.js';

const { sin, cos, PI, max, min } = Math, TAU = PI * 2;
export const SPAN = 1500 * 0 + 1487 * TAU / 1080;    // 每段欄杆長約 8.65 公尺
const STEEL = '#6b7780';

// 石柱和雙層鐵欄。style 1 有燈，2 有缺損
export const rail = style => p => {
  const L = SPAN, post = (x, h, w) => {
    p.stone(C.stoneDark, x, .05, 0, w * 1.5, .6, w * 1.5, { moss:.8 }); p.stone(C.stone, x, .32 + h / 2, 0, w, h, w); p.stone(C.stoneWarm, x, .36 + h, 0, w * 1.35, .16, w * 1.35, { moss:.7 });
  };
  post(-L / 2, 1.05, .52); post(0, .82, .4);
  if (style === 1) { p.beam(C.iron, -L / 2, 1.95, 0, .09, 1.05, .09); p.beam(C.iron, -L / 2, 2.46, -.2, .06, .06, .5); lamp(p, -L / 2, 1.96, -.4, 1.15); }
  for (const [a, b] of [[-L / 2 + .25, -.18], [.18, L / 2 - .25]]) {
    // 弧線與相鄰兩段銜接
    const broken = style === 2 && a > 0;
    p.log(STEEL, [a, 1.06, 0], [broken ? b - 1.5 : b, broken ? .7 : 1.06, broken ? .25 : 0], .05, .05, { surf:0 }); p.log(STEEL, [a, .62, 0], [b, .62, 0], .035, .035, { surf:0 });
    const n = p.fine ? 9 : 0; for (let i = 1; i < n; i++) if (!broken || i < 6) p.beam(STEEL, a + (b - a) * i / n, .62, 0, .03, .86, .03, { surf:0 });
    p.stone(C.stone, (a + b) / 2, .1, 0, b - a + .1, .3, .36, { moss:.9 });
  }
};
// 雲瀑台。y 為世界高度；局部 Z -10 至 9.4，內側接石階
export const DECK = { w:11, y:4.1, back:-9.5, front:9.2, run:6.2 };
export const terrace = foot => p => {
  const { w, y, back, front, run } = DECK, S = w / 2, { spread } = p;
  // 台身
  for (const s of [1, -1]) p.within(new THREE.Matrix4().makeRotationY(PI / 2).setPosition(s * (S - .35), 0, 0), () => p.wall({ x0:-front, x1:-back, y0:-.6, d:.8, top:() => y - .05, course:.84, long:[1.3, 2.5], core:false, faces:[[0, .8]] }));
  p.within(new THREE.Matrix4().makeTranslation(0, 0, front - .35), () => p.wall({ x0:-S, x1:S, y0:-2.4, d:.8, top:() => y - .05, course:.84, long:[1.3, 2.5], core:false, faces:[[0, .8]] }));
  for (const s of [1, -1]) p.within(new THREE.Matrix4().makeTranslation(s * (S + 1.6) / 2 + s * .35, 0, back + .35), () => p.wall({ x0:-(S - 1.6) / 2 - .35, x1:(S - 1.6) / 2 + .35, y0:-.4, d:.8, top:() => y - .05, course:.84, long:[1.3, 2.5], core:false, faces:[[0, .8]] }));
  // 石板的底。燈光按頂點計算，大面要分成小格，石縫才不會整片發亮
  const bed = [], nx = p.fine ? 9 : 3, nz = p.fine ? 15 : 5, X = i => -S + .3 + (w - .6) * i / nx, Z = i => front - .3 - (front - back - .6) * i / nz;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) bed.push([[X(i), y - .06, Z(j)], [X(i + 1), y - .06, Z(j)], [X(i + 1), y - .06, Z(j + 1)], [X(i), y - .06, Z(j + 1)]]);
  p.quads('#6b665b', bed, { surf:2 });
  // 鋪面：外圈長石，中間方石
  const pave = p.fine ? 1 : 2.4;
  for (let z = back; z < front - .1;) { const d = min(spread(.85, 1.2) * pave, front - z); for (let x = -S; x < S - .1;) { const k = min(spread(.8, 1.4) * pave, S - x); p.paver((x < -S + .5 || x + k > S - .5) ? C.stoneDark : p.random() < .3 ? C.stoneWarm : C.stone, x + k / 2, y, z + d / 2, k - .03, d - .03, { moss:.3 }); x += k; } z += d; }
  // 石階，寬 3.6
  const n = 18, rise = (y - foot) / n;
  for (let i = 0; i < n; i++) { const h = foot + rise * (i + 1), z = back - run + run * (i + .5) / n; if (p.fine) for (let k = 0; k < 2; k++) p.beam(i % 2 ? C.stone : C.stoneWarm, -.9 + k * 1.8, h - .2, z + .06, 1.78, .4, run / n + .14, { moss:.4, surf:2 }); else p.beam(C.stone, 0, h - .2, z, 3.6, .4, run / n + .1, { surf:2 }); }
  p.quads(C.core, [[[-1.8, foot - .3, back - run], [1.8, foot - .3, back - run], [1.8, y - .3, back], [-1.8, y - .3, back]]].map(f => f.reverse()), { surf:2 });
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const t = (i + .5) / 6, h = foot + (y - foot) * t; p.stone(C.stoneDark, s * 2.05, h / 2 + .1, back - run + run * t, .56, h + .9, run / 6 - .02, { moss:.6 }); p.stone(C.stoneWarm, s * 2.05, h + .62, back - run + run * t, .72, .16, run / 6 + .06, { moss:.7, rx:-.5 }); }
  // 欄牆：外側三面有瓶形石柱
  const wall = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), turn = Math.atan2(-(bz - az), bx - ax); p.within(new THREE.Matrix4().makeRotationY(turn).setPosition((ax + bx) / 2, y, (az + bz) / 2), () => {
    const cut = p.fine ? Math.ceil(L / 1.3) : 2, k = L / cut; for (let i = 0; i < cut; i++) { const x = -L / 2 + k * (i + .5); p.stone(C.stoneDark, x, .1, 0, k, .22, .46); p.stone(C.stoneWarm, x, 1.02, 0, k + (i && i < cut - 1 ? 0 : .06), .17, .54, { moss:.6 }); } const m = Math.floor(L / (p.fine ? .55 : 1.6)); for (let i = 0; i < m; i++) p.turned(C.stoneWarm, [[.13, .2], [.08, .3], [.145, .5], [.06, .8], [.12, .94]], 8, -L / 2 + L * (i + .5) / m, 0, 0, { surf:2 }); }); };
  const e = S - .3, f = front - .3, b = back + .3; wall(-e, b, -e, f); wall(e, f, e, b); wall(-e, f, e, f); wall(-2.1, b, -e, b); wall(e, b, 2.1, b);
  for (const [x, z, l] of [[-e, f, 1], [e, f, 1], [-e, b, 0], [e, b, 0], [-2.1, b, 1], [2.1, b, 1], [-e, 0, 0], [e, 0, 0]]) { p.stone(C.stone, x, y + .6, z, .68, 1.2, .68); p.stone(C.stoneWarm, x, y + 1.27, z, .86, .18, .86, { moss:.6 }); if (l) lamp(p, x, y + 1.36, z, 1.5); else p.turned(C.stoneWarm, [[.2, 0], [.26, .12], [.2, .3], [0, .4]], 10, x, y + 1.35, z, { surf:2 }); }
  // 長椅、望遠鏡石座、旗桿
  for (const s of [1, -1]) p.within(new THREE.Matrix4().makeRotationY(s * .35).setPosition(s * 2.6, y, -1.6), () => { for (const k of [1, -1]) p.stone(C.stoneDark, k * .8, .2, 0, .26, .44, .5); p.stone(C.stoneWarm, 0, .47, 0, 2.2, .13, .56); });
  p.turned(C.stone, [[.42, 0], [.42, .12], [.22, .24], [.18, .9], [.34, 1.02], [.34, 1.1], [0, 1.1]], 12, 0, y, 6.4, { surf:2 }); p.turned(C.brass, [[.27, 1.1], [.27, 1.13], [0, 1.14]], 14, 0, y, 6.4); p.log(C.brass, [0, y + 1.14, 6.62], [0, y + 1.5, 6.2], .02);
  for (const s of [1, -1]) { const x = s * (S - .3), z = back + .3; p.log(C.woodDark, [x, y + 1.3, z], [x, y + 6.4, z], .08, .06); p.turned(C.brass, [[.1, 0], [.12, .1], [0, .26]], 8, x, y + 6.4, z); const v = [], N = p.fine ? 7 : 2; for (let i = 0; i < N; i++) v.push([[x + .08, y + 6.1 - i * 2.6 / N, z], [x + .08, y + 6.1 - (i + 1) * 2.6 / N, z], [x + 1.15, y + 6.1 - (i + 1) * 2.6 / N, z], [x + 1.15, y + 6.1 - i * 2.6 / N, z]]); p.quads('#35608f', v, { sway:(a, c) => (a - x) * .11 }); p.log(C.woodDark, [x, y + 6.12, z], [x + 1.25, y + 6.12, z], .03); p.quads(C.cream, [[[x + .32, y + 5.2, z + .02], [x + .62, y + 4.75, z + .02], [x + .92, y + 5.2, z + .02], [x + .62, y + 5.65, z + .02]]], { sway:(a, c) => (a - x) * .11 }); }
  p.leaves(C.leafDark, -S - .05, 2.2, 1, .04, 1.4, 2.6, 130, .26, [-1, .1, 0]); p.leaves(C.leaf, S + .05, 1.6, -4, .04, 1.1, 2, 90, .26, [1, .1, 0]);
};
