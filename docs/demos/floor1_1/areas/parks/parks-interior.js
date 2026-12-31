// 教堂的陳設。一處安靜的避風處：長椅、燭光祭壇、管風琴，還有孩子的角落。
// 座標以教堂中心為原點，x 向東，z 向南。所有物件只用三種材質。
import * as THREE from 'three';
import { palette } from '../../shared/buildings/garden-paint.js';
import { sunPatches } from './parks-glass.js';
import { HALF, WALL, RISE, WEST, EAST, CROSS, ARM, WING, THICK, FLOOR as F } from './parks-church.js';

const { PI, sin, cos, hypot, atan2, abs } = Math;
const IN = HALF - THICK, TRUSS = [1, 2, 3, 4].map(i => WEST + .5 + i * 4.45);

export function furnish(kit, { panes, shell }) {
  const P = palette(kit), inner = P.collect(), shared = [P.base.lime, P.base.block], solids = [], random = kit.randomizer(9);
  // 石材和灰泥併入外殼，其餘自成一個網格，離遠時隱藏
  const pick = mat => shared.includes(mat.on) ? shell : inner, set = { add:(mat, ...rest) => pick(mat).add(mat, ...rest), box:(mat, ...rest) => pick(mat).box(mat, ...rest) };
  const solid = (x, z, w, d, y0, y1, turn = 0) => solids.push({ kind:'box', x, z, w, d, turn, y0, y1 }), drum = (x, z, r, y1, y0 = 0) => solids.push({ kind:'drum', x, z, r, y0, y1 });
  const M = {
    stone:P.block('#c4b89d'), step:P.block('#d6cbb2'), lime:P.lime('#e3d6bb'), // 木器帶少許門窗漏入的天光，背光一面才不會全黑
    wood:P.paint('#98704b', .7, 0, .05, '#98704b', 1), dark:P.paint('#6e4c36', .75, 0, .05, '#6e4c36', 1), oak:P.paint('#b58a5c', .62, 0, .05, '#b58a5c', 1),
    red:P.paint('#8e2430', .95), gold:P.paint('#d6a443', .5, .55), brass:P.brass, iron:P.iron, tin:P.paint('#c9ccc8', .32, .8), blue:P.paint('#22396e', .95), cream:P.paint('#efe6d2', .95),
    wax:P.paint('#f4ead0', .6, 0, .25, '#ffb066', 2), flame:P.paint('#ffd08a', .6, 0, 6, '#ffa040', 2), white:P.paint('#f3efe6', .9),
  };
  const box = (m, x, y, z, w, h, d, ...turn) => set.box(M[m] ?? m, x, y + h / 2, z, w, h, d, ...turn);
  const rod = (m, x, y, z, r, h, n = 8, top = r) => set.add(M[m] ?? m, new THREE.CylinderGeometry(top, r, h, n), x, y + h / 2, z);
  // 兩點之間的方木。w 為厚，d 為 z 或 x 方向的闊
  const beam = (m, a, b, w, d) => {
    const g = new THREE.BoxGeometry(w, hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize());
    set.add(M[m], g.applyQuaternion(q), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  };
  const candle = (x, y, z, h, r = .03) => { rod('wax', x, y, z, r, h, 7); set.add(M.flame, new THREE.SphereGeometry(.028, 6, 5).scale(1, 2.3, 1), x, y + h + .07, z); };
  const star = (r, n = 8, inner = .45) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const q = i % 2 ? r * inner : r, a = i / n * PI + PI / 2; s[i ? 'lineTo' : 'moveTo'](q * cos(a), q * sin(a)); } return s; };
  const plate = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled:false, curveSegments:10 });

  // ---- 地面、祭壇台階和地毯
  box('stone', (WEST + EAST) / 2, F - .3, 0, EAST - WEST - .1, .3, IN * 2 + .2); solid(0, 0, 38, 11, 0, F);
  for (const s of [1, -1]) { box('stone', CROSS, F - .3, s * (ARM - THICK + IN + .1) / 2, (WING - THICK) * 2 + .1, .3, ARM - THICK - IN); solid(CROSS, s * 9, 9, 7, 0, F); }
  set.add(M.stone, new THREE.CylinderGeometry(4, 4, .3, 5, 1, false, 0, PI), EAST - .1, F - .15, 0); solid(EAST + 1.6, 0, 3.4, 6, 0, F);
  box('step', 13, F, 0, 11.2, .16, 4.9); box('step', 13.6, F + .16, 0, 10, .16, 4.2); solid(13, 0, 11.2, 4.9, 0, F + .16); solid(13.6, 0, 10, 4.2, 0, F + .32);
  const G = F + .32;
  const runner = (x0, x1, y) => { box('red', (x0 + x1) / 2, y, 0, x1 - x0, .015, 1.7); for (const s of [1, -1]) box('gold', (x0 + x1) / 2, y, s * .74, x1 - x0, .02, .07); };
  runner(-17.6, 7.4, F); runner(7.4, 8.6, F + .16); runner(8.6, 9.7, G); box('red', 7.39, F, 0, .02, .17, 1.7); box('red', 8.59, F + .16, 0, .02, .17, 1.7);

  // ---- 長椅，左右各九排，朝東
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) {
    const x = -14.3 + i * 1.95, z = s * 2.85, l = 3.3;
    box('oak', x, F + .42, z, .44, .06, l); box('wood', x + .1, F + .08, z, .05, .34, l - .1);
    box('oak', x - .27, F + .48, z, .05, .46, l, .14); box('dark', x - .31, F + .92, z, .12, .06, l);
    for (const e of [1, -1]) {
      const side = new THREE.Shape([[-.36, 0], [.26, 0], [.26, .46], [.12, .58], [-.14, .66], [-.2, 1.02], [-.4, 1.04], [-.36, .5]].map(p => new THREE.Vector2(...p)));
      set.add(M.wood, plate(side, .07), x, F, z + e * l / 2 - (e > 0 ? 0 : .07));
      rod('dark', x - .3, F + 1.03, z + e * (l / 2 + (e > 0 ? .035 : -.035)), .06, .08, 8, .03);
    }
    // 椅墊、冊子和毛毯
    if (i % 3 !== 1) box([M.red, M.blue, P.paint('#7a8f5a', .95)][(i + (s > 0 ? 1 : 0)) % 3], x, F + .48, z + s * (.9 - i % 2 * .7), .4, .05, .5 + .3 * random());
    if (i % 2) box('dark', x + .02, F + .48, z - s * .8, .17, .035, .24, 0, random() - .5);
    solid(x - .04, z, .62, l + .14, 0, F + 1);
  }

  // ---- 牆柱、護牆板和木屋架
  for (const s of [1, -1]) {
    for (const x of TRUSS) {
      rod('lime', x, F, s * IN, .24, 8, 12); rod('step', x, F, s * IN, .34, .34, 12, .28); rod('lime', x, 8.1, s * IN, .24, .42, 12, .42); box('lime', x, 8.5, s * (IN - .1), .9, .16, .8);
      drum(x, s * IN, .28, 8);
    }
    const panel = (x0, x1, z, yaw) => {   // 牆前的護牆板
      const l = abs(x1 - x0), n = Math.round(l / .75), mid = (x0 + x1) / 2, at = (m, u, y, out, w, h, d) => set.add(M[m], new THREE.BoxGeometry(w, h, d).translate(u, y + h / 2, out), yaw % PI ? z : mid, 0, yaw % PI ? mid : z, 0, yaw);
      at('wood', 0, F, .03, l, 1.35, .05); at('dark', 0, F, .06, l, .18, .06); at('dark', 0, F + 1.35, .06, l, .08, .14);
      for (let i = 0; i <= n; i++) at('dark', -l / 2 + i * l / n, F, .07, .07, 1.35, .05);
    };
    panel(WEST + THICK, CROSS - WING + THICK, s * IN, s > 0 ? PI : 0); panel(CROSS + WING - THICK, EAST - THICK, s * IN, s > 0 ? PI : 0);
    panel(CROSS - WING + THICK, CROSS + WING - THICK, s * (ARM - THICK), s > 0 ? PI : 0);
    for (const q of [1, -1]) panel(s > 0 ? IN : -(ARM - THICK), s > 0 ? ARM - THICK : -IN, CROSS + q * (WING - THICK), -q * PI / 2);
  }
  const TOP = WALL + RISE;
  const truss = (at, half) => {   // at(u, y) 傳回三維點
    beam('dark', at(-half, WALL + .1), at(half, WALL + .1), .3, .3); beam('dark', at(0, WALL + .1), at(0, TOP - .3), .24, .24);
    for (const s of [1, -1]) {
      beam('dark', at(s * half, WALL + .22), at(0, TOP - .22), .26, .24); beam('wood', at(0, WALL + 1.2), at(s * half * .5, WALL + RISE * .5 - .2), .18, .16);
      // 由牆柱撐起的弧形斜撐
      for (let i = 0; i < 6; i++) { const p = k => { const a = k / 6 * PI / 2; return at(s * (half - .18 - 2 * (1 - cos(a))), 7 + 2 * sin(a)); }; beam('wood', p(i), p(i + 1.06), .2, .18); }
    }
  };
  for (const x of TRUSS) truss((u, y) => [x, y, u], IN);
  for (const s of [1, -1]) truss((u, y) => [CROSS + u, y, s * 8.7], WING - THICK);
  // 桁條和椽
  for (const s of [1, -1]) {
    for (const k of [.3, .62]) { beam('wood', [WEST + THICK, TOP - RISE * k - .14, s * HALF * k], [CROSS - WING * k - (k < .5 ? 2 : 0), TOP - RISE * k - .14, s * HALF * k], .16, .16); for (const q of [1, -1]) beam('wood', [CROSS + q * WING * k, TOP - RISE * k - .14, s * (k < .5 ? 3.5 : HALF * k)], [CROSS + q * WING * k, TOP - RISE * k - .14, s * (ARM - THICK)], .16, .16); }
    for (let x = WEST + 1.2; x < CROSS - WING; x += 1.1) beam('wood', [x, TOP - .1, s * .05], [x, WALL - .02, s * (HALF - .05)], .1, .1);
    for (let z = HALF + 1; z < ARM - THICK; z += 1.1) for (const q of [1, -1]) beam('wood', [CROSS + q * .05, TOP - .1, s * z], [CROSS + q * (WING - .05), WALL - .02, s * z], .1, .1);
  }

  // ---- 祭壇：白布、燭台，後面立着日輪
  const AX = 11;
  box('step', AX, G, 0, 1, .95, 2.6); box('lime', AX, G + .95, 0, 1.2, .12, 2.9); box('white', AX, G + 1.07, 0, 1.22, .02, 1.5); box('white', AX - .61, G + .5, 0, .02, .58, 1.5); box('gold', AX - .615, G + .52, 0, .02, .05, 1.5);
  set.add(M.gold, plate(star(.2), .02), AX - .64, G + .82, 0, 0, -PI / 2);
  solid(AX, 0, 1.2, 2.9, 0, G + 1.1);
  for (const z of [-1.15, -.75, .75, 1.15]) { rod('brass', AX, G + 1.07, z, .09, .04, 10); rod('brass', AX, G + 1.1, z, .025, .16 + .14 * (abs(z) > 1), 8); candle(AX, G + 1.24 + .14 * (abs(z) > 1), z, .26, .032); }
  box('dark', AX - .1, G + 1.09, .06, .3, .06, .42, 0, .1); box('cream', AX - .12, G + 1.15, .06, .28, .03, .4, 0, .1);
  // 日輪
  const SX = 12.7, SY = G + 3.05;
  rod('dark', SX, G, 0, .5, .2, 8, .4); rod('brass', SX, G + .2, 0, .06, 1.9, 10, .045);
  set.add(M.gold, plate(star(1.12, 16, .72), .06), SX, SY, 0, 0, -PI / 2); set.add(M.brass, new THREE.CylinderGeometry(.62, .62, .1, 32).rotateZ(PI / 2), SX - .06, SY, 0); set.add(M.brass, new THREE.TorusGeometry(.62, .05, 8, 32).rotateY(PI / 2), SX - .1, SY, 0);
  set.add(P.paint('#f0c869', .3, .8, .5, '#ffb347', 2), new THREE.SphereGeometry(.42, 20, 12).scale(.35, 1, 1), SX - .1, SY, 0);
  drum(SX, 0, .5, G + 2);
  // 兩側立燭台
  for (const s of [1, -1]) {
    const x = 10.6, z = s * 1.95;
    rod('iron', x, G, z, .24, .06, 10, .2); rod('iron', x, G, z, .03, 1.2); rod('iron', x, G + 1.2, z, .1, .1, 12, .34); rod('iron', x, G + 1.3, z, .35, .03, 16);
    // 圓盤上高低不一的燭
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + s, q = i ? .13 + .015 * i : 0; candle(x + q * cos(a), G + 1.33, z + q * sin(a), i ? .1 + .16 * sin(i * 2.3) ** 2 : .34, .024 + .008 * (i % 3)); }
    drum(x, z, .25, G + 1.4);
    // 花瓶
    rod('blue', AX + .9, G, s * 1.25, .13, .42, 12, .19); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .06 + .018 * i; beam('dark', [AX + .9, G + .4, s * 1.25], [AX + .9 + r * cos(a), G + .75 + .2 * sin(i * 1.7) ** 2, s * 1.25 + r * sin(a)], .012, .012); set.add(i % 3 ? M.white : M.gold, new THREE.IcosahedronGeometry(.065, 0), AX + .9 + r * cos(a), G + .77 + .2 * sin(i * 1.7) ** 2, s * 1.25 + r * sin(a)); }
  }
  // 後殿：沿牆的石椅和藍底星頂
  for (let i = 0; i < 5; i++) { const a = (i + .5) * PI / 5; set.box(M.lime, EAST + sin(a) * 3.3, F + .24, cos(a) * 3.3, 2, .48, .5, 0, a); set.box(M.blue, EAST + sin(a) * 3.3, F + .51, cos(a) * 3.3, 1.9, .06, .46, 0, a); solid(EAST + sin(a) * 3.3, cos(a) * 3.3, 2, .5, 0, F + .5, a); }
  set.add(P.paint('#4468b4', .95), kit.faceted(flip(new THREE.ConeGeometry(4.15, 2, 5, 1, true, 0, PI))), EAST - .2, 8.05, 0);
  for (let i = 0; i < 26; i++) { const a = PI * (.06 + .88 * random()), q = .25 + .7 * random(); set.add(M.gold, new THREE.OctahedronGeometry(.055 + .04 * random(), 0), EAST - .2 + sin(a) * 4 * .9 * q, 9 - 2 * q, cos(a) * 4 * .9 * q); }

  // ---- 吊燈，三個鐵環
  for (const x of [-11.8, -5.1, 1.5]) {
    const y = 4.6; set.add(M.iron, new THREE.TorusGeometry(.85, .045, 6, 28).rotateX(PI / 2), x, y, 0); set.add(M.iron, new THREE.TorusGeometry(.16, .03, 5, 12).rotateX(PI / 2), x, y + 1.2, 0);
    rod('iron', x, y + 1.2, 0, .02, TOP - y - 1.6, 6);
    for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2, u = x + .85 * cos(a), w = .85 * sin(a); if (i % 2) beam('iron', [u, y, w], [x + .16 * cos(a), y + 1.2, .16 * sin(a)], .02, .02); rod('iron', u, y + .02, w, .07, .03, 8); candle(u, y + .05, w, .18, .028); }
  }

  // ---- 北翼小堂：星旗、燭架和兩張短椅
  {
    const z = -(ARM - THICK), x = CROSS;
    box('step', x, F, z + .75, 2.8, .16, 1.3); solid(x, z + .75, 2.8, 1.3, 0, F + .16); box('oak', x, F + .16, z + .5, 1.7, .85, .55); box('dark', x, F + 1.01, z + .5, 1.9, .07, .7); solid(x, z + .5, 1.9, .7, 0, F + 1.1);
    for (const u of [-.6, -.3, 0, .3, .6]) candle(x + u, F + 1.08, z + .5, .14 + .1 * sin(u * 9) ** 2, .035);
    // 布旗用平直的褶面
    const folds = 8, w = 1.9, h = 4.2, g = new THREE.BufferGeometry(), p = [];
    for (let i = 0; i < folds; i++) { const a = -w / 2 + i * w / folds, b = a + w / folds, d = i % 2 ? .09 : 0, e = .09 - d, tip = u => 2 + .55 * abs(u) / (w / 2); p.push(a, tip(a), d, b, tip(b), e, b, 2 + h, e, a, tip(a), d, b, 2 + h, e, a, 2 + h, d); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals();
    set.add(M.blue, g, x, F, z + .08); set.add(M.brass, new THREE.CylinderGeometry(.035, .035, 2.3, 8).rotateZ(PI / 2), x, F + 6.22, z + .13);
    set.add(M.gold, plate(star(.55, 8, .4), .03), x, F + 4.2, z + .2); for (let i = 0; i < 7; i++) set.add(M.gold, plate(star(.09, 4, .4), .02), x + .7 * sin(i * 2.1), F + 3 + i * .43, z + .2);
    for (const s of [1, -1]) {   // 階梯形燭架
      const u = x + s * 2.7; for (let k = 0; k < 3; k++) { box('iron', u, F + .75 + k * .16, z + .85 - k * .2, 1.2, .03, .18); for (let i = 0; i < 6; i++) if ((i * 3 + k * 5 + (s > 0 ? 1 : 0)) % 7) candle(u - .5 + i * .2, F + .78 + k * .16, z + .85 - k * .2, .06 + .08 * random(), .03); }
      for (const q of [1, -1]) box('iron', u + q * .55, F, z + .65, .04, 1.08, .04); solid(u, z + .65, 1.2, .6, 0, F + 1.1);
      box('oak', x + s * 1.5, F + .4, z + 3.4, 2.1, .07, .42); for (const q of [1, -1]) box('wood', x + s * 1.5 + q * .85, F, z + 3.4, .08, .4, .38); solid(x + s * 1.5, z + 3.4, 2.1, .42, 0, F + .47);
    }
  }

  // ---- 南翼：孩子的角落
  {
    const z = ARM - THICK, x = CROSS, toy = hex => P.paint(hex, .7), CR = ['#d9574a', '#e8b23c', '#4d8fcf', '#5da55f', '#e2895a', '#9a6bb5'];
    for (const [r, m, y] of [[1.75, '#b9483f', .012], [1.5, '#e9dcc0', .018], [1.2, '#4f7fa8', .024], [.85, '#e9dcc0', .03], [.5, '#d9a441', .036]]) set.add(P.paint(m, .97), new THREE.CylinderGeometry(r, r, .012, 28), x, F + y, z - 2.7);
    rod('oak', x, F + .5, z - 2.7, .72, .05, 20); rod('wood', x, F, z - 2.7, .1, .5, 8); rod('wood', x, F, z - 2.7, .36, .05, 10); drum(x, z - 2.7, .72, F + .55);
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + .4, u = x + 1.18 * cos(a), w = z - 2.7 + 1.18 * sin(a); rod(toy(CR[i]), u, F + .28, w, .19, .05, 12); for (let k = 0; k < 3; k++) { const b = k * 2.1 + a; beam('oak', [u + .15 * cos(b), F, w + .15 * sin(b)], [u + .09 * cos(b), F + .29, w + .09 * sin(b)], .03, .03); } solid(u, w, .34, .34, 0, F + .33); }
    // 桌上的紙和蠟筆
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + .3, u = x + .42 * cos(a), w = z - 2.7 + .42 * sin(a); set.box(M.white, u, F + .554, w, .26, .006, .2, 0, a); for (let k = 0; k < 3; k++) set.box(toy(CR[(i + k * 2) % 6]), u + .07 * (k - 1), F + .56, w + .03 * sin(k * 3 + i), .05, .005, .06, 0, a + k); set.add(toy(CR[(i * 2) % 6]), new THREE.CylinderGeometry(.009, .009, .1, 6).rotateX(PI / 2).rotateY(a * 3), u * .6 + x * .4, F + .565, w * .6 + (z - 2.7) * .4); }
    // 兩窗之間的畫板：太陽、屋、樹、人
    box('dark', x, F + 1.5, z - .08, 2.06, 1.7, .06); box('cream', x, F + 1.57, z - .115, 1.92, 1.56, .02);
    const S = z - .13;
    for (let i = 0; i < 8; i++) {
      const u = x - .69 + (i % 4) * .46 + .04 * sin(i * 5), y = F + 1.68 + (i > 3 ? .72 : 0) + .03 * sin(i * 3), t = .1 * sin(i * 7); set.box(M.white, u, y + .27, S, .4, .52, .008, t);
      const mark = (m, dx, dy, w, h, r = 0) => set.box(toy(m), u + dx, y + .27 + dy, S - .008, w, h, .006, t + r);
      if (i % 4 === 0) { set.add(toy(CR[1]), new THREE.CylinderGeometry(.09, .09, .008, 14).rotateX(PI / 2), u, y + .33, S - .01); for (let k = 0; k < 8; k++) mark(CR[4], .14 * cos(k * PI / 4), .06 + .14 * sin(k * PI / 4), .05, .014, k * PI / 4); mark(CR[3], 0, -.2, .38, .05); }
      else if (i % 4 === 1) { mark(CR[0], 0, .06, .2, .2, PI / 4); mark(CR[2], 0, -.09, .24, .2); mark('#6b4a30', 0, -.13, .06, .12); }
      else if (i % 4 === 2) { mark('#6b4a30', 0, -.1, .04, .22); set.add(toy(CR[3]), new THREE.CylinderGeometry(.12, .12, .008, 9).rotateX(PI / 2), u, y + .35, S - .01); }
      else for (const q of [-.1, .02, .13]) { mark(CR[Math.round(i + q * 20 + 6) % 6], q, -.08, .07, .15); set.add(toy('#e7b98f'), new THREE.CylinderGeometry(.04, .04, .008, 10).rotateX(PI / 2), u + q, y + .31, S - .01); }
    }
    // 矮書架和書
    const bx = x - WING + THICK + .3, bz = z - 3.2; box('oak', bx, F, bz, .4, .06, 1.7); for (const y of [.42, .84]) box('oak', bx, F + y, bz, .4, .04, 1.7); for (const q of [1, -1]) box('oak', bx, F, bz + q * .85, .42, .92, .05); solid(bx, bz, .45, 1.75, 0, F + .95);
    for (let k = 0; k < 2; k++) for (let i = 0, u = -.76; u < .7; i++) { const w = .04 + .035 * random(), h = .22 + .1 * random(); if (i % 9 !== 7) box(toy(CR[Math.floor(random() * 6)]), bx, F + .06 + k * .4, bz + u + w / 2, .24, h, w * .92); u += w; }
    rod(toy(CR[2]), bx, F + .88, bz - .4, .1, .16, 10, .12); set.add(toy('#c79a6b'), new THREE.SphereGeometry(.13, 12, 9), bx, F + 1, bz + .3); set.add(toy('#c79a6b'), new THREE.SphereGeometry(.095, 12, 9), bx + .02, F + 1.19, bz + .3); for (const q of [1, -1]) set.add(toy('#a87c50'), new THREE.SphereGeometry(.036, 8, 6), bx + .02, F + 1.27, bz + .3 + q * .07);
    // 積木塔、球和木馬
    const at = [[0, 0, 0], [.24, 0, .03], [.48, 0, -.02], [.12, .2, .01], [.36, .2, 0], [.24, .4, .02]]; at.forEach(([a, b, c], i) => set.box(toy(CR[i]), x + 2.2 + a, F + .1 + b, z - 1.1 + c, .2, .2, .2, 0, .15 * sin(i * 4))); set.box(toy(CR[0]), x + 1.7, F + .1, z - 1.5, .2, .2, .2, 0, .7); solid(x + 2.44, z - 1.1, .75, .3, 0, F + .5);
    set.add(toy(CR[0]), new THREE.SphereGeometry(.17, 16, 10), x + 1.8, F + .17, z - 3.9); set.add(toy('#f0e4c8'), new THREE.TorusGeometry(.168, .014, 5, 20).rotateY(.5), x + 1.8, F + .17, z - 3.9);
    const hx = x + 3, hz = z - 3.1, horse = new THREE.Shape([[-.34, .42], [.2, .42], [.3, .62], [.42, .96], [.62, .86], [.66, .96], [.48, 1.14], [.36, 1.2], [.2, 1.06], [.08, .74], [-.3, .72], [-.4, .62]].map(p => new THREE.Vector2(...p)));
    set.add(M.cream, plate(horse, .16).translate(0, 0, -.08).rotateY(.5), hx, F, hz); const turn = (u, y, w) => [hx + u * cos(.5) + w * sin(.5), F + y, hz - u * sin(.5) + w * cos(.5)];
    for (const q of [1, -1]) { for (let i = 0; i < 6; i++) { const r = k => { const a = (k - 3) * .19; return turn(.95 * sin(a), 1 - .95 * cos(a), q * .17); }; beam('red', r(i), r(i + 1), .05, .05); } for (const u of [-.27, .2]) beam('cream', turn(u, .5, q * .07), turn(u * 1.5, .09, q * .17), .07, .07); }
    beam('wood', turn(.36, .95, -.2), turn(.36, .95, .2), .035, .035); beam('dark', turn(.1, .82, 0), turn(.36, 1.24, 0), .06, .05); solid(hx, hz, .9, .45, 0, F + 1, .5);
    // 小床
    { const u = x - 3.5, w = z - 5.4; box('oak', u + .2, F, w, 1.7, .22, .8); box('white', u + .2, F + .22, w, 1.64, .12, .74); box(toy('#6f93b8'), u + .42, F + .26, w, 1.2, .11, .8); box('white', u - .44, F + .34, w, .3, .08, .5); solid(u + .2, w, 1.7, .8, 0, F + .55); }
  }

  // ---- 西面樂樓：木台、欄杆和管風琴
  {
    const x0 = WEST + THICK, x1 = x0 + 3.1, y = 5.95;
    box('wood', (x0 + x1) / 2, y, 0, x1 - x0, .12, IN * 2); box('dark', x1 - .1, y - .26, 0, .26, .3, IN * 2); for (let i = 0; i < 9; i++) box('dark', (x0 + x1) / 2, y - .14, -IN + .6 + i * 1.2, x1 - x0, .14, .12);
    for (const s of [1, -1]) { box('dark', x1 - .1, F, s * 2, .24, y - .26 - F, .24); box('step', x1 - .1, F, s * 2, .42, .3, .42); solid(x1 - .1, s * 2, .3, .3, 0, 6); beam('dark', [x1 - .1, y - 1.2, s * 2], [x1 - .1, y - .2, s * 3], .16, .14); beam('dark', [x1 - .1, y - 1.2, s * 2], [x1 - .1, y - .2, s], .16, .14); }
    box('dark', x1 - .06, y + 1.02, 0, .16, .09, IN * 2); box('dark', x1 - .06, y + .16, 0, .1, .07, IN * 2); for (let i = 0; i <= 54; i++) rod('oak', x1 - .06, y + .2, -IN + .1 + i * .196, .032, .84, 6, .026);
    for (const s of [1, -1]) {   // 圓窗兩旁的琴管
      const c = s * 3.6; box('oak', x0 + .55, y + .12, c, .9, 1.1, 2.7); box('dark', x0 + .55, y + 1.22, c, 1, .12, 2.85); box('dark', x0 + 1.01, y + .3, c, .03, .7, 2.3);
      for (let i = 0; i < 11; i++) { const h = 1.3 + 1.3 * (1 - abs(i - 5) / 5) * (s * (i - 5) > 0 ? .55 : 1), u = c + (i - 5) * .235; rod('tin', x0 + .72, y + 1.5, u, .095, h, 10); rod('tin', x0 + .72, y + 1.34, u, .02, .17, 8, .095); box('dark', x0 + .815, y + 1.68, u, .012, .05, .09); }
      box('gold', x0 + .72, y + 2, c, .23, .05, 2.6);
    }
    box('oak', x0 + 1.5, y + .12, 0, .6, .95, 1.5); box('white', x0 + 1.95, y + .82, 0, .3, .04, 1.2); for (let i = 0; i < 16; i++) if (i % 7 !== 2 && i % 7 !== 6) box('dark', x0 + 1.9, y + .86, -.55 + i * .073, .18, .025, .035); box('wood', x0 + 2.5, y + .12, 0, .3, .5, 1);
    // 上樓的木梯
    for (const q of [.28, -.28]) beam('dark', [x1 + .9, F, 4.75 + q], [x1 + .02, y + .9, 4.75 + q], .07, .09); for (let i = 1; i < 19; i++) { const k = i / 21.5; beam('oak', [x1 + .9 - .88 * k, F + 6.5 * k, 4.47], [x1 + .9 - .88 * k, F + 6.5 * k, 5.03], .05, .05); }
    solid(x1 + .5, 4.75, 1, .7, 0, 6);
    // 樓下：掛着小斗篷的木掛板，和疊好毛毯的矮櫃
    box('oak', x0 + .06, F + 1.55, -2.6, .06, .16, 1.5); for (let i = 0; i < 5; i++) { const w = -3.2 + i * .3, h = .62 + .12 * sin(i * 3); box('dark', x0 + .13, F + 1.6, w, .1, .03, .03); set.add(P.paint(['#7c3f3a', '#40597c', '#6d7a45', '#9a7340', '#5c4a6b'][i], .97), kit.faceted(new THREE.CylinderGeometry(.05, .15, h, 6)), x0 + .18, F + 1.62 - h / 2, w); box('dark', x0 + .2, F, w, .2, .09, .1); }
    box('oak', x0 + .3, F, 2.9, .55, .8, 1.5); box('dark', x0 + .3, F + .8, 2.9, .6, .05, 1.6); for (let i = 0; i < 7; i++) box(P.paint(['#c9b089', '#8a4b45', '#5f7f99', '#d8cfba'][i % 4], .97), x0 + .3, F + .85 + (i % 4) * .085, 2.5 + (i > 3 ? .75 : 0), .42, .08, .6 - .03 * (i % 3)); solid(x0 + .3, 2.9, .6, 1.6, 0, F + 1.2);
  }

  const patches = sunPatches(kit, panes, { floor:F + .035, west:WEST + THICK + .1, east:EAST - THICK - .1, half:IN - .1 });
  for (const { geometry } of panes) inner.add(P.base.paint, geometry, 0, 0, 0);   // 由室內看的彩窗
  const group = inner.finish('church-inside');
  group.add(patches.mesh);
  group.traverse(o => { o.castShadow = false; });
  const toward = new THREE.Vector3();
  return {
    group, solids,
    lights:[{ x:9.6, y:3.6, z:0, color:'#ffb469', power:24, distance:22 }, { x:-14.6, y:4.8, z:0, color:'#ffb974', power:24, distance:32 }, { x:9, y:4.2, z:7.6, color:'#ffc58a', power:16, distance:13 }],
    update() {
      const sun = kit.sun, power = Math.min(1.2, sun.intensity / 3) * (1 - kit.lamp.value);
      patches.aim(toward.copy(kit.aim ?? sun.position).normalize(), .36 * power);
    },
  };
}
function flip(g) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k]; i[k] = i[k + 1]; i[k + 1] = t; } return g; }
