// 可進入的村屋內部。座標以屋中心為原點，正門在 +X。婦人站在 (-2.5, 1.5)，由門到她面前留空。
import * as THREE from 'three';
import { PAINT, PLASTER, STONE, WOOD, METAL, GLAZE, CLOTH, LEAF, THATCH } from '../../shared/villages/horunka-tools.js';
import { woodpile } from '../../shared/villages/horunka-house.js';

const { sin, cos, PI, floor } = Math, OAK = '#7d5836', DARK = '#55391f', PALE = '#a87f50', ROCK = '#a3967f', IRON = '#3c4247', WALL = '#e3cda0';
export const IX = 5.24, IZ = 3.74, FLOOR = .05, CEIL = 2.7;

export function home(m, random, fire, door) {
  const solids = [], block = (x, z, w, d, h, turn = 0) => solids.push({ x, z, w, d, y0:-.5, y1:h, turn });
  // 地板、天花、內牆
  const planks = (y, hex, up) => { for (let i = 0; i < 17; i++) { let x = -IX; const z = -IZ + (i + .5) * IZ * 2 / 17; while (x < IX - .01) { const l = Math.min(IX - x, 2 + random() * 2.2); m.box(x + l / 2, y, z, l - .012, .05, IZ * 2 / 17 - .012, hex, { tone:.3, along:0 }); x += l; } } };
  m.box(0, FLOOR - .055, 0, IX * 2 + .5, .05, IZ * 2 + .5, '#241710'); planks(FLOOR - .025, '#8f6a43'); m.box(0, CEIL + .06, 0, IX * 2 + .3, .05, IZ * 2 + .3, '#6d4e30');
  for (let i = 0; i < 9; i++) m.beam(-4.8 + i * 1.2, CEIL - .07, 0, .16, .2, IZ * 2, DARK); m.beam(0, CEIL - .2, 0, IX * 2, .2, .22, '#4a321b');
  const W = { surf:PLASTER, tone:0 }, hy = CEIL + .06, [du, dw] = door, a = -du - dw / 2, b = -du + dw / 2;
  for (const s of [1, -1]) m.box(0, hy / 2, s * (IZ + .02), IX * 2, hy, .04, WALL, W); m.box(-IX - .02, hy / 2, 0, .04, hy, IZ * 2, WALL, W);
  m.box(IX + .02, hy / 2, (-IZ + a) / 2, .04, hy, a + IZ, WALL, W); m.box(IX + .02, hy / 2, (IZ + b) / 2, .04, hy, IZ - b, WALL, W); m.box(IX + .02, (hy + 2.12) / 2, (a + b) / 2, .04, hy - 2.12, dw, WALL, W);
  for (const s of [1, -1]) { m.beam(0, .13, s * (IZ - .03), IX * 2, .18, .07, OAK); for (const x of [-IX + .08, -2.6, 0, 2.6, IX - .08]) m.beam(x, CEIL / 2, s * (IZ - .02), .17, CEIL, .1, DARK); m.beam(0, 1.55, s * (IZ - .01), IX * 2, .1, .07, DARK); }
  for (const z of [-IZ + .08, a - .12, b + .12, IZ - .08]) m.beam(IX - .02, CEIL / 2, z, .12, CEIL, .17, DARK); m.beam(IX - .02, 2.2, (a + b) / 2, .16, .18, dw + .5, DARK);
  // 門洞的側面和打開的門
  for (const z of [a, b]) m.box(IX + .13, 1.06, z, .3, 2.14, .05, OAK, { along:1 }); m.box(IX + .13, 2.14, (a + b) / 2, .3, .05, dw, OAK); m.box(IX + .14, .04, (a + b) / 2, .34, .05, dw, ROCK, { surf:STONE });
  m.group(IX - .02, 0, a + .02, 0, () => { m.group(0, 0, 0, -.3, () => { m.box(-dw / 2, 1.08, 0, dw - .04, 2.06, .055, '#6a4329', { along:1 }); for (const k of [.4, 1.7]) m.box(-dw / 2, k, .035, dw - .2, .07, .02, IRON, { surf:METAL }); m.add(new THREE.TorusGeometry(.055, .013, 5, 10), IRON, { surf:METAL, x:-dw + .16, y:1.05, z:.05 }); }); });
  block(IX - .64, a - .2, 1.3, .1, 2.1, -.3);
  // 窗
  const pane = (x, z, ry, w = 1.05) => m.group(x, 1.55, z, ry, () => { m.add(new THREE.PlaneGeometry(w, 1), '#5e7078', { surf:GLAZE, glow:-.06, z:.035 }); for (const s of [1, -1]) { m.beam(s * (w / 2 + .05), 0, .05, .11, 1.15, .13, OAK); m.sheet(5, 1, (u, v) => [s * (w / 2 + .16 - (u - .5) * .38), -.68 + v * 1.36, .12 + .03 * cos(u * 16), u, v], '#96584a', { surf:CLOTH, flip:s > 0 }); } m.beam(0, .56, .05, w + .3, .12, .13, OAK); m.beam(0, -.54, .1, w + .3, .07, .24, PALE); m.box(0, 0, .045, .045, 1, .04, OAK); m.box(0, .1, .045, w, .04, .04, OAK); m.rod([-w / 2 - .4, .7, .12], [w / 2 + .4, .7, .12], .03, .03, IRON); });
  pane(-2, IZ, PI); pane(2.4, IZ, PI); pane(1.2, -IZ, 0); pane(IX, 2.55, -PI / 2, .9); pane(IX, -2.55, -PI / 2, .9);

  // ---- 爐灶在西牆，鍋吊在火上
  const hz = 1.5, hx = -IX;
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) m.box(hx + .42, FLOOR + .15 + i * .29, hz + s * (.92 + (i % 2) * .03), .84 + (i % 2) * .05, .285, .46 + (i % 2) * .06, ['#a89a81', '#978a73', '#b5a88f'][(i + (s > 0 ? 1 : 0)) % 3], { surf:STONE });
  m.box(hx + .06, .8, hz, .1, 1.6, 1.5, '#3a302a', { surf:STONE }); m.beam(hx + .46, 1.6, hz, 1, .24, 2.5, '#5a3d24');
  m.add(new THREE.CylinderGeometry(.42, .82, 1.02, 4, 1).rotateY(PI / 4).scale(.86, 1, 1.85), '#d8c196', { surf:PLASTER, x:hx + .42, y:2.22, z:hz }); m.box(hx + .62, FLOOR + .03, hz, 1.35, .08, 2.5, '#8e826d', { surf:STONE });
  block(hx + .42, hz, .95, 2.4, 2.6); 
  for (const [x, z, ry, y] of [[.42, -.1, .15, .17], [.52, .1, -.2, .17], [.46, 0, .5, .3]]) m.add(new THREE.CylinderGeometry(.07, .085, .85, 8).rotateX(PI / 2), '#2f1e14', { surf:WOOD, ry, x:hx + x, y:FLOOR + y, z:hz + z });
  for (let i = 0; i < 18; i++) m.add(new THREE.IcosahedronGeometry(.04 + (i % 4) * .013, 0), i % 3 ? '#ff5a1c' : '#3b2a22', { glow:i % 3 ? 2.6 : 0, x:hx + .25 + (i * .37 % 1) * .42, y:FLOOR + .11, z:hz - .42 + i * .05 });
  fire.put(hx + .48, FLOOR + .2, hz, .85, .62, [[PI / 2, 0, 0, 1], [PI / 2 + .6, .05, -.15, .8], [PI / 2 - .6, .02, .17, .85], [.2, 0, 0, .7]]);
  m.rod([hx + .1, 1.36, hz - .02], [hx + .72, 1.36, hz - .02], .035, .035, IRON, { surf:METAL }); m.rod([hx + .5, 1.35, hz], [hx + .5, 1.04, hz], .02, .02, IRON, { surf:METAL });
  m.lathe(hx + .5, .66, hz, [[.001, 0], [.17, .03], [.27, .15], [.27, .26], [.22, .34], [.25, .37], [.23, .37], [.2, .31]], '#2b2f33', 16, { surf:METAL }); m.drum(hx + .5, .93, hz, .21, .012, '#c98d4a', 14, .21, { surf:GLAZE });
  m.add(new THREE.TorusGeometry(.24, .012, 5, 14, PI).rotateY(PI / 2), IRON, { surf:METAL, x:hx + .5, y:.98, z:hz }); m.rod([hx + .55, .9, hz + .05], [hx + .74, 1.25, hz + .22], .025, .025, PALE);
  const candle = (x, y, z) => { m.drum(x, y, z, .055, .02, '#a27a3a', 9, .07, { surf:METAL }); m.drum(x, y + .02, z, .02, .14, '#f3e6c6', 7); m.lathe(x, y + .16, z, [[.003, 0], [.013, .02], [.001, .07]], '#ffb050', 6, { glow:5 }); };
  candle(hx + .6, 1.72, hz - .95); for (const [z, r, hex] of [[-.55, .13, '#b9895a'], [-.2, .15, '#c9d4d2'], [.75, .14, '#9db0a0']]) m.add(new THREE.CylinderGeometry(r, r * .7, .03, 16), hex, { surf:PAINT, rz:-PI / 2 + .2, x:hx + .3, y:1.73 + r, z:hz + z }); m.lathe(hx + .55, 1.72, hz + .4, [[.07, 0], [.1, .08], [.06, .17], [.075, .2]], '#8a5a3c', 11);
  m.group(hx + .32, 0, hz + 1.75, PI / 2, () => woodpile(m, random, 0, FLOOR, 0, 1.0, 5)); block(hx + .35, 3.25, .65, 1, .9);
  // 爐邊的矮凳和鍋匙
  const stool = (x, z) => { m.drum(x, .44, z, .19, .06, OAK, 12, .2, { surf:WOOD }); for (let k = 0; k < 3; k++) { const t = k * 2.09 + x; m.rod([x + cos(t) * .1, .45, z + sin(t) * .1], [x + cos(t) * .19, FLOOR, z + sin(t) * .19], .045, .045, DARK); } block(x, z, .34, .34, .5); };
  stool(-3.75, 2.95);

  // ---- 飯桌
  const tx = 1.7, tz = -2.25; m.beam(tx, .77, tz, 1.9, .08, .95, PALE); for (const s of [1, -1]) for (const k of [1, -1]) m.beam(tx + s * .78, .39, tz + k * .34, .1, .74, .1, OAK); m.beam(tx, .2, tz, 1.5, .08, .08, OAK); block(tx, tz, 1.9, .95, .8);
  m.beam(tx, .45, tz - .95, 1.8, .07, .34, OAK); for (const s of [1, -1]) m.beam(tx + s * .7, .22, tz - .95, .09, .42, .28, DARK); block(tx, tz - .95, 1.8, .34, .48); stool(1.1, -1.42); stool(2.35, -1.38);
  m.sheet(6, 16, (u, v) => { const k = v * 2 - 1, over = Math.max(0, Math.abs(k) - .78) * 1.6; return [tx - .28 + u * .56, .818 - over, tz - Math.sign(k) * Math.min(Math.abs(k), .78) * .62, u, v * 2]; }, '#c9d2c4', { surf:CLOTH });
  for (const [x, z] of [[-.65, -.15], [.62, .2], [.6, -.25]]) { m.lathe(tx + x, .815, tz + z, [[.05, 0], [.11, .04], [.125, .07], [.11, .065], [.04, .02]], '#9a6b43', 12, { surf:WOOD }); m.rod([tx + x + .17, .825, tz + z - .1], [tx + x + .19, .825, tz + z + .1], .018, .01, PALE); }
  m.add(new THREE.SphereGeometry(.15, 12, 8).scale(1.25, .62, .85), '#b9783c', { smooth:true, x:tx - .02, y:.9, z:tz + .08 }); for (const s of [-.08, 0, .08]) m.box(tx - .02 + s, .985, tz + .08, .02, .015, .16, '#e6c48c', { ry:.4 }); candle(tx + .18, .82, tz - .22);
  m.lathe(tx - .3, .815, tz - .28, [[.06, 0], [.09, .1], [.055, .2], [.07, .24]], '#6d8a93', 12, { surf:GLAZE });
  // ---- 床，掛着小布簾，床邊有盛水的碗
  const bx = -3.95, bz = -2.95; m.box(bx, .28, bz, 2.15, .24, 1.05, OAK, { along:0 }); m.box(bx - 1.05, .62, bz, .09, .95, 1.15, OAK, { along:1 }); m.box(bx + 1.07, .42, bz, .08, .58, 1.12, OAK, { along:1 }); block(bx, bz, 2.25, 1.2, .72);
  m.add(new THREE.SphereGeometry(.5, 20, 10).scale(2.05, .28, 1), '#efe6d2', { surf:CLOTH, smooth:true, x:bx, y:.42, z:bz });
  m.sheet(14, 10, (u, v) => { const k = v * 2 - 1, x = bx - .42 + u * 1.46; return [x, .60 - .30 * Math.abs(k) ** 5 + .02 * sin(x * 7 + k * 4), bz - k * .56, x * 2, k]; }, '#7a93a8', { surf:CLOTH });
  m.sheet(4, 10, (u, v) => { const k = v * 2 - 1; return [bx - .52 + u * .2, .63 - .30 * Math.abs(k) ** 5, bz - k * .565, u, k]; }, '#f2eadb', { surf:CLOTH }); m.add(new THREE.SphereGeometry(.3, 14, 9).scale(.75, .36, 1.2), '#f7f1e4', { surf:CLOTH, smooth:true, x:bx - .76, y:.62, z:bz });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) m.box(bx - .1 + i * .19, .612, bz - .28 + j * .27, .13, .012, .18, ['#c56a52', '#e0c483', '#5c7a62'][(i + j) % 3], { surf:CLOTH });
  m.box(-2.55, .28, -3.35, .46, .5, .5, OAK); m.lathe(-2.55, .53, -3.35, [[.05, 0], [.12, .05], [.13, .08]], '#cfd6cf', 12); candle(-2.42, .53, -3.5); block(-2.55, -3.35, .48, .55, .55);
  // ---- 北牆的櫃和南牆的層架
  m.box(3.95, .95, -3.42, 1.1, 1.85, .5, OAK, { along:1 }); for (const s of [1, -1]) { m.box(3.95 + s * .26, 1.0, -3.155, .46, 1.6, .03, PALE, { along:1 }); m.box(3.95 + s * .06, 1, -3.13, .03, .12, .03, IRON, { surf:METAL }); } m.beam(3.95, 1.9, -3.42, 1.25, .08, .62, DARK); block(3.95, -3.42, 1.2, .6, 1.95);
  m.lathe(3.7, 1.94, -3.4, [[.1, 0], [.15, .12], [.08, .26], [.1, .3]], '#a4623e', 12); m.lathe(4.15, 1.94, -3.4, [[.08, 0], [.11, .07], [.09, .2]], '#6d8a93', 12);
  for (const y of [.5, 1.05]) m.beam(.35, y + .0, IZ - .22, 2, .06, .4, PALE); for (const s of [1, -1]) m.beam(.35 + s * .98, .6, IZ - .22, .07, 1.12, .4, OAK); block(.35, IZ - .22, 2.05, .44, 1.1);
  const POT = ['#a4623e', '#c79a5c', '#6d8a93', '#8b8f6a', '#d8c7a4'];
  for (const y of [.53, 1.08]) for (let i = 0; i < 7; i++) { const r = .07 + random() * .045, h = .13 + random() * .16; m.lathe(-.45 + i * .27, y, IZ - .24 + (random() - .5) * .08, [[r * .8, 0], [r, h * .45], [r * .62, h * .85], [r * .75, h]], POT[floor(random() * 5)], 10, { surf:i % 3 ? PAINT : GLAZE }); }
  // 箱子、桶、掃帚
  m.box(4.6, .3, 1.75, .6, .46, 1, OAK, { along:2 }); m.add(new THREE.CylinderGeometry(.3, .3, 1, 10, 1, false, 0, PI).rotateX(PI / 2).rotateZ(PI / 2 * 0), '#85592f', { surf:WOOD, x:4.6, y:.52, z:1.75, rz:PI / 2 }); for (const z of [1.45, 2.05]) m.box(4.6, .32, z, .63, .48, .05, IRON, { surf:METAL }); block(4.6, 1.75, .65, 1.05, .8);
  m.lathe(4.65, FLOOR, 3.2, [[.25, 0], [.31, .3], [.31, .5], [.26, .8], [.22, .8], [.22, .7]], '#7c5735', 12, { surf:WOOD }); m.drum(4.65, .74, 3.2, .23, .01, '#3f7c8c', 12, .23, { surf:GLAZE }); block(4.65, 3.2, .58, .58, .85);
  m.rod([3.5, FLOOR + .3, 3.45], [3.62, 1.6, IZ - .06], .035, .035, PALE); m.add(new THREE.ConeGeometry(.14, .38, 8), '#c59a55', { surf:THATCH, x:3.48, y:FLOOR + .2, z:3.43 });
  // 掛在樑下的草藥、蒜和臘腸
  for (let i = 0; i < 12; i++) { const x = -3.55 + i * .62 + (random() - .5) * .1, z = i % 2 ? .02 : -.03, y = CEIL - .34; if (x > 4.4) break; m.rod([x, CEIL - .28, z], [x, y - .1, z], .01, .01, '#cdb68a'); if (i % 4 === 3) { for (let k = 0; k < 5; k++) m.add(new THREE.SphereGeometry(.05, 8, 6), '#e6d8bf', { smooth:true, x:x + sin(k * 2) * .045, y:y - .12 - k * .06, z:z + cos(k * 2) * .045 }); } else for (let k = 0; k < 9; k++) { const q = k * .7, r = .1 + random() * .05; m.rod([x, y - .08, z], [x + sin(q) * r, y - .36 - random() * .08, z + cos(q) * r], .035, .012, i % 4 === 1 ? '#9a7fa8' : i % 4 === 2 ? '#c9b45e' : '#6f8a4c', { surf:LEAF }); } }
  // 地毯，圓形編織
  for (const [r, hex, y] of [[1.02, '#7d3b32', .004], [.84, '#d0b27a', .008], [.62, '#4f6c62', .012], [.36, '#d0b27a', .016]]) m.add(new THREE.CylinderGeometry(r, r, .008, 28).scale(1.35, 1, 1), hex, { surf:CLOTH, x:.7, y:FLOOR + y, z:.55 });
  // 牆上的乾花圈和木偶架：女兒的玩具
  m.add(new THREE.TorusGeometry(.19, .045, 6, 16), '#a88b4a', { surf:THATCH, x:-1.2, y:1.98, z:-IZ + .07 }); m.box(-1.25, .62, -3.55, .9, .05, .26, PALE); for (const x of [-1.6, -.9]) m.box(x, .33, -3.55, .05, .56, .22, OAK); block(-1.25, -3.55, .95, .3, .7);
  m.group(-1.35, .65, -3.55, .3, () => { m.lathe(0, 0, 0, [[.08, 0], [.06, .1], [.03, .16]], '#b9626a', 9, { surf:CLOTH }); m.add(new THREE.IcosahedronGeometry(.055, 1), '#ead0a4', { y:.2 }); }); m.box(-1.0, .71, -3.55, .16, .12, .1, PALE);
  return solids;
}
