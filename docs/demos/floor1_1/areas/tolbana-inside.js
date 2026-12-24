// 可進入的室內：酒館和南端大風車的底層。座標以建築中心為原點，門在 +Z（酒館）或門的方向（風車）。
import * as THREE from 'three';
import { spun, PAINT, PLASTER, STONE, WOOD, METAL, GLAZE, CLOTH, BLOCK, OAK, DARK, PALE, IRON, CREAM, GREY, ROPE } from './tolbana-kit.js?v=11';
import { sack } from './tolbana-mill.js?v=11';
const { sin, cos, PI, floor, round, max } = Math, WALL = '#e6cf9f';
const candle = (m, x, y, z) => { m.drum(x, y, z, .06, .025, '#a27a3a', 8, .07, { surf:METAL }); m.drum(x, y + .02, z, .02, .13, '#f3e6c6', 6); m.lathe(x, y + .15, z, [[.003, 0], [.014, .02], [.001, .07]], '#ffb050', 5, { glow:5 }); };

export function tavern(m, h, door, random, fire) {
  const X = h.w / 2 - .32, Z = h.d / 2 - .32, H = 2.8, solids = [], block = (x, z, w, d, y1, turn = 0, y0 = -.5) => solids.push({ kind:'box', x, z, w, d, turn, y0, y1 }), W = { surf:PLASTER, tone:0 };
  for (let i = 0; i < 20; i++) { let x = -X; const z = -Z + (i + .5) * Z / 10; while (x < X - .01) { const l = Math.min(X - x, 2 + random() * 2.5); m.box(x + l / 2, .05, z, l - .012, .05, Z / 10 - .012, '#8a6440', { tone:.3, along:0 }); x += l; } }
  m.box(0, .015, 0, X * 2, .04, Z * 2, '#241710'); m.box(0, H + .05, 0, X * 2 + .2, .06, Z * 2 + .2, '#7a5836', { along:0 }); for (let i = 0; i < 8; i++) m.box(-X + (i + .5) * X / 4, H - .08, 0, .2, .22, Z * 2, DARK); m.box(0, H - .25, .3, X * 2, .24, .26, DARK); for (const x of [-2.4, 2.6]) { m.box(x, H / 2, .3, .26, H, .26, OAK, { along:1 }); for (const s of [1, -1]) m.rod([x, H - .9, .3], [x + s * .7, H - .25, .3], .13, .13, OAK); block(x, .3, .28, .28, 3); }
  // 內牆：下半木板、上半灰泥
  m.box(0, H / 2, -Z - .01, X * 2, H, .04, WALL, W); for (const s of [1, -1]) m.box(s * (X + .01), H / 2, 0, .04, H, Z * 2, WALL, W); const a = door - .65, b = door + .65; m.box((a - X) / 2, H / 2, Z + .01, a + X, H, .04, WALL, W); m.box((b + X) / 2, H / 2, Z + .01, X - b, H, .04, WALL, W); m.box(door, H - .3, Z + .01, 1.3, .66, .04, WALL, W);
  const panel = (ry, len, off, skip) => m.group(0, 0, 0, ry, () => { const n = round(len / .34); for (let i = 0; i < n; i++) { const x = -len / 2 + (i + .5) * len / n; if (skip && Math.abs(x - door) < .85) continue; m.box(x, .55, off - .02, len / n - .02, 1.05, .05, '#80583a', { along:1, tone:.25 }); } if (!skip) m.box(0, 1.1, off - .04, len, .09, .1, OAK); });
  panel(0, X * 2, Z, true); panel(PI, X * 2, Z); panel(PI / 2, Z * 2, X); panel(-PI / 2, Z * 2, X);
  const pane = (x, z, ry) => m.group(x, 1.65, z, ry, () => { m.add(new THREE.PlaneGeometry(.95, 1.1), '#5e7078', { surf:GLAZE, glow:-.06, z:.04 }); for (const s of [1, -1]) m.box(s * .53, 0, .06, .12, 1.25, .12, OAK); for (const y of [.6, -.6]) m.box(0, y, .08, 1.25, .12, .16, OAK); m.box(0, 0, .05, .045, 1.1, .04, OAK); m.box(0, .12, .05, .95, .045, .04, OAK); }); // 與外牆的窗同位
  const n = round(h.w / 2.35); for (let i = 0; i < n; i++) if (i !== 2) pane(-h.w / 2 + (i + .5) * h.w / n, Z, PI); for (const s of [1, -1]) { const k = round(h.d / 3.2); for (let i = 0; i < k; i++) if (!(s > 0)) pane(s * X, -h.d / 2 + (i + .5) * h.d / k, -s * PI / 2); }
  // 吧台沿北牆，後面為酒桶和酒架
  const bz = -Z + 1.75; m.box(-1.2, .55, bz, 6.2, 1.05, .5, '#6e4a2f', { along:0 }); m.box(-1.2, 1.12, bz + .06, 6.5, .1, .78, PALE, { along:0 }); for (let i = 0; i < 8; i++) m.box(-4 + i * .8, .56, bz + .27, .09, .95, .05, DARK); block(-1.2, bz, 6.4, .7, 1.2);
  for (let i = 0; i < 4; i++) { m.group(-3.7 + i * 1.1, .72, -Z + .5, 0, () => { m.add(new THREE.CylinderGeometry(.42, .42, .8, 14).rotateX(PI / 2), '#80583a', { surf:WOOD }); for (const z of [-.25, .25]) m.add(new THREE.CylinderGeometry(.435, .435, .05, 14, 1, true).rotateX(PI / 2), IRON, { surf:METAL, z }); m.box(0, -.22, .46, .05, .05, .14, '#b98a42', { surf:METAL }); }); m.box(-3.7 + i * 1.1, .16, -Z + .5, .9, .3, .7, DARK); } block(-2, -Z + .45, 4.6, .9, 1.3);
  for (const y of [1.55, 1.95, 2.35]) { m.box(-1.6, y, -Z + .17, 5.4, .05, .3, OAK, { along:0 }); for (let i = 0; i < 17; i++) { const x = -4.1 + i * .31 + random() * .06, k = random(); if (k < .7) m.lathe(x, y + .025, -Z + .17, [[.045, 0], [.05, .14], [.018, .2], [.02, .26]], ['#3f6b4c', '#7a3a2c', '#8a7a3c', '#40627c'][floor(random() * 4)], 7, { surf:GLAZE }); else m.lathe(x, y + .025, -Z + .17, [[.05, 0], [.055, .13], [.045, .13]], '#b99a6a', 8); } }
  for (const [x, k] of [[-3.4, 0], [-2.1, 1], [.4, 0]]) { m.lathe(x, 1.17, bz + .1, [[.06, 0], [.07, .15], [.055, .15], [.05, .03]], k ? '#c9d0cc' : '#a8794a', 9); m.add(new THREE.TorusGeometry(.045, .012, 4, 8), '#a8794a', { x:x + .09, y:1.25, z:bz + .1 }); } candle(m, 1.2, 1.17, bz);
  const stool = (x, z) => { m.drum(x, .5, z, .2, .06, OAK, 10, .2, { surf:WOOD }); for (let k = 0; k < 3; k++) { const t = k * 2.09 + x; m.rod([x + cos(t) * .1, .5, z + sin(t) * .1], [x + cos(t) * .19, .07, z + sin(t) * .19], .05, .05, DARK); } block(x, z, .32, .32, .56); };
  for (const x of [-3.6, -2.2, -.8, .8]) stool(x, bz + .85);
  // 圓桌
  for (const [x, z] of [[-4.1, 1.7], [-1.0, 1.75], [4.2, 2.3]]) { m.drum(x, .75, z, .72, .07, PALE, 16, .72, { surf:WOOD }); m.drum(x, .06, z, .3, .7, OAK, 8, .11, { surf:WOOD }); block(x, z, 1.15, 1.15, .82); candle(m, x, .82, z); for (let i = 0; i < 3; i++) { const t = i * 2.09 + z; m.lathe(x + sin(t) * .42, .82, z + cos(t) * .42, [[.05, 0], [.06, .13], [.045, .13]], '#b08552', 8); if (z + cos(t) * 1.1 < Z - .2) stool(x + sin(t) * 1.08, z + cos(t) * 1.08); } }
  // 壁爐在東牆
  const fz = -.9; m.box(X - .4, 1.4, fz, .8, 2.8, 2.6, '#a89a82', { surf:STONE }); m.box(X - .83, .62, fz, .06, 1.15, 1.5, '#1d1612', { surf:PAINT }); for (const s of [1, -1]) m.box(X - .9, .6, fz + s * .88, .3, 1.2, .3, '#c4b698', { surf:STONE }); m.box(X - .95, 1.32, fz, .55, .22, 2.6, '#5d4029'); m.box(X - 1.15, .08, fz, 1, .1, 2.4, GREY, { surf:STONE }); block(X - .45, fz, 1.1, 2.7, 2.8);
  for (let i = 0; i < 4; i++) m.rod([X - 1, .2 + (i % 2) * .1, fz - .45 + i * .1], [X - .95, .2 + floor(i / 2) * .12, fz + .4 - i * .05], .13, .13, '#33211a', { round:6 }); for (let i = 0; i < 12; i++) m.add(new THREE.IcosahedronGeometry(.05, 0), '#ff5a1c', { glow:2.6, x:X - 1.02 + (i % 3) * .06, y:.15, z:fz - .4 + i * .07 });
  fire.put(X - .98, .2, fz, .95, .75, [[PI / 2, 0, 0, 1], [PI / 2 + .6, 0, -.17, .8], [PI / 2 - .6, 0, .18, .85]]);
  for (const [z, hex] of [[-.7, '#5f8690'], [0, '#c9a24a'], [.65, '#a8553c']]) m.lathe(X - .95, 1.43, fz + z, [[.07, 0], [.11, .09], [.06, .2], [.08, .24]], hex, 10);
  // 車輪吊燈
  m.group(.1, 2.12, .3 + 1.3, 0, () => { m.add(new THREE.TorusGeometry(.62, .05, 5, 18).rotateX(PI / 2), OAK, { surf:WOOD }); for (let i = 0; i < 3; i++) { const t = i * PI / 3; m.rod([cos(t) * .6, 0, sin(t) * .6], [-cos(t) * .6, 0, -sin(t) * .6], .05, .05, OAK); } for (let i = 0; i < 6; i++) { const t = i * PI / 3 + .3; candle(m, cos(t) * .62, .04, sin(t) * .62); } m.rod([0, 0, 0], [0, .65, 0], .03, .03, IRON, { surf:METAL }); });
  // 通往二樓的樓梯在西北角，不開放
  for (let i = 0; i < 10; i++) m.box(3.3 + i * .27, .14 + i * .27, -Z + .5, .3, .06, .95, PALE); m.rod([3.1, 0, -Z + .98], [X, 2.7, -Z + .98], .07, .28, OAK); m.rod([3.1, .95, -Z + 1], [X, 3.4, -Z + 1], .06, .06, OAK); block(4.5, -Z + .5, 2.8, 1, 2.8);
  return solids;
}

export function millroom(m, M, random) {
  const R = M.r - .42, H = 3.25, solids = [], block = (x, z, w, d, y1, turn = 0) => solids.push({ kind:'box', x, z, w, d, turn, y0:-.5, y1 }), hole = .72 / M.r;
  m.sheet(26, 2, (u, v) => { const a = hole + u * (PI * 2 - hole * 2); return [sin(a) * R, v * H, cos(a) * R, u * 28, v * H]; }, '#cabda0', { surf:STONE }); m.box(0, H - .5, R - .02, 1.5, 1.05, .1, '#cabda0', { surf:STONE }); for (const s of [1, -1]) m.box(s * .74, 1.1, R + .2, .08, 2.25, .5, OAK, { along:1 });
  m.add(new THREE.CircleGeometry(R + .1, 24).rotateX(-PI / 2), '#8d8069', { surf:STONE, y:.04 }); m.add(new THREE.CircleGeometry(R + .1, 24).rotateX(PI / 2), '#76553a', { surf:WOOD, y:H }); for (let i = -3; i <= 3; i++) m.box(i * 1.25, H - .12, 0, .2, .22, Math.sqrt(R * R - (i * 1.25) ** 2) * 2 - .1, DARK);
  // 磨盤、木罩、漏斗和主軸
  m.drum(0, 0, -.9, 1.35, .55, '#a89a82', 14, 1.3, { surf:STONE }); m.drum(0, .55, -.9, 1.02, .3, '#bfb6a3', 20, 1.02, { surf:STONE }); m.drum(0, .88, -.9, 1.02, .28, '#b1a893', 20, 1.02, { surf:STONE }); m.box(0, 1.7, -.9, .85, .06, .85, OAK); for (const s of [1, -1]) for (const e of [1, -1]) m.rod([s * .75, .55, -.9 + e * .75], [s * .42, 1.72, -.9 + e * .42], .08, .08, OAK); m.add(new THREE.CylinderGeometry(.62, .16, .62, 4, 1, true).rotateY(PI / 4), PALE, { surf:WOOD, y:2.02, z:-.9 }); m.drum(0, 1.1, -.9, .13, 2.2, DARK, 8, .13, { surf:WOOD });
  m.add(new THREE.CylinderGeometry(1.1, 1.1, .16, 24), OAK, { surf:WOOD, y:2.72, z:-.9 }); for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; m.box(sin(a) * 1.16, 2.72, -.9 + cos(a) * 1.16, .09, .12, .16, PALE, { ry:a }); } m.drum(1.45, 2.45, -.9, .3, .5, PALE, 10, .3, { surf:WOOD }); m.drum(1.45, .9, -.9, .07, 1.7, IRON, 7, .07, { surf:METAL });
  solids.push({ kind:'drum', x:0, z:-.9, r:1.35, y0:-.5, y1:1.8 }); m.box(1.25, .62, -.2, .3, .08, .7, PALE, { rx:.4 }); m.box(1.5, .25, .45, .7, .5, .6, OAK); m.box(1.5, .5, .45, .58, .03, .48, '#f0e8d4', { surf:PAINT }); block(1.5, .45, .75, .65, .6);
  // 麵粉袋、秤和木梯
  for (const [x, y, z] of [[-2.9, .05, 1.2], [-3.2, .05, .6], [-2.5, .05, 1.7], [-3, .5, .95], [-3.3, .05, -.1], [2.6, .05, -1.9], [2.2, .05, -2.5]]) sack(m, x, y, z, random, random() < .4 ? '#efe6d2' : '#d8c49a'); block(-3, .8, 1, 2, .9, .3); block(2.45, -2.2, .9, 1.1, .7);
  for (const s of [1, -1]) m.rod([2.9 + s * .05, .05, 1.1 + s * .32], [3.2, H, .4 + s * .32], .09, .12, OAK); for (let i = 1; i < 10; i++) m.rod([2.9 + i * .03, i * .32, 1.42 - i * .07], [2.86 + i * .03, i * .32, .8 - i * .07], .05, .05, PALE); block(3, .8, .6, .9, 2);
  m.box(-1.7, 1.75, -3.3, 2, .06, .32, PALE, { ry:-.45 }); for (let i = 0; i < 5; i++) m.lathe(-2.4 + i * .34, 1.78, -3.05 - i * .16, [[.07, 0], [.1, .1], [.06, .2]], ['#b8623c', '#d8c090', '#5f8690'][i % 3], 8);
  m.rod([0, H, 1.8], [0, 2.45, 1.8], .025, .025, IRON, { surf:METAL }); m.box(0, 2.3, 1.8, .2, .28, .2, '#ffcf8a', { surf:PAINT, glow:3.5, tone:0 }); m.box(0, 2.46, 1.8, .27, .05, .27, IRON, { surf:METAL }); m.box(0, 2.14, 1.8, .27, .05, .27, IRON, { surf:METAL });
  return solids;
}
