// 村中的院子：水井、水槽、風車、菜田、圍欄、草堆、晾衣繩、樹和雜物。座標以村中心為原點。
import * as THREE from 'three';
import { PLASTER, STONE, TILE, THATCH, WOOD, METAL, GLAZE, CLOTH, LEAF, SOIL } from '../../shared/villages/horunka-tools.js';
import { FIELDS, MILL, SHED, TREES, WELL, toLine, ROAD } from '../../shared/villages/horunka-plan.js';
import { flowers, lantern, leaf, woodpile } from '../../shared/villages/horunka-house.js';

const { sin, cos, PI, hypot, atan2, max, min, sqrt, floor } = Math;
const OAK = '#6b4a2e', DARK = '#5e422d', PALE = '#8e6a45', ROCK = '#9c9180', IRON = '#3c4247', GREY = '#8b7a63';

// g(x, z) 為相對村地面的高度。傳回 solids（村座標）和燈
export function yard(m, g, random) {
  const solids = [], lamps = [];
  const box = (x, z, w, d, h, turn = 0, y0 = 0) => { const y = g(x, z); solids.push({ kind:'box', x, z, w, d, turn, y0:y + y0 - .5 * (y0 === 0), y1:y + h }); };
  const drum = (x, z, r, h) => { const y = g(x, z); solids.push({ kind:'drum', x, z, r, y0:y - .5, y1:y + h }); };
  const pick = list => list[floor(random() * list.length)];

  // ---- 水井
  const [wx, wz] = WELL;
  m.group(wx, 0, wz, .35, () => {
    m.far(() => m.add(new THREE.CylinderGeometry(1.02, 1.12, .92, 16, 1, true), ROCK, { surf:STONE, y:.46 }));
    m.add(new THREE.CylinderGeometry(.74, .74, .9, 16, 1, true), '#5c564c', { surf:STONE, y:.47 }); m.add(new THREE.CircleGeometry(.74, 16).rotateX(-PI / 2), '#20404a', { surf:GLAZE, y:.38 });
    for (let i = 0; i < 13; i++) { const a = i / 13 * PI * 2; m.add(new THREE.BoxGeometry(.43 + random() * .05, .17, .40), pick(['#b0a58f', '#a0957f', '#bdb29b']), { surf:STONE, tone:.15, x:sin(a) * .9, y:.97 + random() * .015, z:cos(a) * .9, ry:a + (random() - .5) * .08 }); }
    m.add(new THREE.CylinderGeometry(1.75, 1.85, .1, 14), '#a79c88', { surf:STONE, y:.03 });
    for (const s of [1, -1]) { m.beam(s * 1.12, 1.35, 0, .17, 2.7, .17, OAK); m.rod([s * 1.12, 2, 0], [s * .66, 2.62, 0], .09, .09, OAK); m.rod([s * 1.12, 2.62, 0], [s * 1.12, 2.55, .85], .1, .1, OAK); m.rod([s * 1.12, 2.62, 0], [s * 1.12, 2.55, -.85], .1, .1, OAK); }
    m.add(new THREE.CylinderGeometry(.11, .11, 2.1, 9), PALE, { surf:WOOD, rz:PI / 2, y:1.86 }); for (let i = 0; i < 5; i++) m.add(new THREE.TorusGeometry(.125, .02, 4, 9).rotateY(PI / 2), '#c0a578', { surf:CLOTH, x:-.12 + i * .045, y:1.86 });
    m.rod([1.2, 1.86, 0], [1.36, 1.86, 0], .04, .04, IRON); m.rod([1.36, 1.86, 0], [1.36, 1.52, .1], .04, .04, IRON);
    m.rod([0, 1.75, .1], [0, 1.28, .1], .025, .025, '#c0a578', { surf:CLOTH });
    m.lathe(0, 1, .1, [[.001, 0], [.13, .01], [.17, .28]], PALE, 10, { surf:WOOD }); 
    for (const s of [1, -1]) { m.far(() => m.sheet(6, 3, (u, v) => { const x = (u - .5) * 3.3; return [x, 2.42 + v * 1.0 - .06 * cos(x * .9), s * (1.35 * (1 - v)), x, v * 1.7]; }, '#9b5238', { surf:TILE, flip:s < 0 })); m.sheet(1, 1, (u, v) => { const x = (u - .5) * 3.3; return [x, 2.33 + v * 1.0, s * (1.35 * (1 - v)), x, v]; }, PALE, { surf:WOOD, flip:s > 0 }); for (const e of [1, -1]) m.rod([e * 1.64, 2.36, s * 1.36], [e * 1.64, 3.38, 0], .06, .16, OAK); }
    m.beam(0, 3.42, 0, 3.4, .13, .16, OAK);
  });
  drum(wx, wz, 1.13, 1.05); for (const s of [1, -1]) drum(wx + s * 1.12 * cos(.35), wz - s * 1.12 * sin(.35), .1, 2.7);

  // ---- 水槽、水桶、告示木牌
  const trough = (x, z, ry) => { m.group(x, g(x, z), z, ry, () => {
    for (const s of [1, -1]) { m.box(0, .42, s * .34, 2.3, .5, .09, OAK); m.box(s * 1.12, .42, 0, .09, .5, .7, OAK); m.box(s * .8, .1, 0, .2, .22, .86, DARK); }
    m.box(0, .22, 0, 2.2, .08, .66, DARK); m.add(new THREE.PlaneGeometry(2.16, .62).rotateX(-PI / 2), '#3f7c8c', { surf:GLAZE, y:.58 });
  }); box(x, z, 2.35, .8, .68, ry); };
  trough(-4.2, -8.6, .5);
  const barrel = (x, z, r = .3, water = false) => { const y = g(x, z); m.lathe(x, y, z, [[r * .82, 0], [r, .3], [r, .52], [r * .84, .84], ...(water ? [[r * .72, .84], [r * .72, .74]] : [[.001, .82]])], '#7c5735', 11, { surf:WOOD }); if (water) m.drum(x, y + .74, z, r * .73, .01, '#3f7c8c', 10, r * .73, { surf:GLAZE }); for (const h of [.16, .68]) m.add(new THREE.CylinderGeometry(r * .97, r * .95, .05, 11, 1, true), IRON, { surf:METAL, x, y:y + h, z }); drum(x, z, r, .85); };
  const pail = (x, z, h = 0) => m.fine(() => m.lathe(x, g(x, z) + h, z, [[.001, .01], [.12, .01], [.16, .27], [.145, .27], [.12, .06]], PALE, 9, { surf:WOOD }));
  const crate = (x, z, ry, fill, y = 0) => m.group(x, g(x, z) + y, z, ry, () => { m.box(0, .17, 0, .62, .34, .44, PALE, { along:0 }); m.box(0, .345, 0, .54, .01, .36, '#33241a'); m.fine(() => { for (let i = 0; i < 14; i++) m.add(new THREE.IcosahedronGeometry(.062 + random() * .02, 0), pick(fill), { tone:.25, x:-.22 + (i % 5) * .11, y:.37 + random() * .04, z:-.12 + floor(i / 5) * .12 }); }); });
  pail(-9, -3.2); pail(-3.2, -7.6); pail(-8.3, -4.9);
  const APPLE = ['#c23b2c', '#d8923a', '#a9b84a'], ROOT = ['#c9743a', '#b98f5e', '#d6c08e'];

  // 長椅、桌
  const bench = (x, z, ry, w = 1.7) => { m.group(x, g(x, z), z, ry, () => { m.beam(0, .45, 0, w, .08, .38, PALE); for (const s of [1, -1]) m.beam(s * (w / 2 - .22), .21, 0, .1, .42, .32, OAK); }); box(x, z, w, .4, .5, ry); };
  bench(17.7, -3.2, -PI / 2); bench(-15.8, 23.6, 1.86); 

  // ---- 手推車，載着菜箱
  m.group(-2.6, 0, -13.8, 1.0, () => {
    m.box(0, .82, 0, 2.3, .08, 1.15, PALE); for (const s of [1, -1]) { m.box(0, 1.02, s * .57, 2.3, .32, .06, OAK); m.rod([1, .78, s * .4], [2.6, .62, s * .32], .09, .09, OAK); m.rod([-.9, .78, s * .4], [-1.0, 0, s * .4], .08, .08, OAK);
      m.add(new THREE.TorusGeometry(.55, .055, 5, 18), DARK, { surf:WOOD, x:.15, y:.58, z:s * .72 }); m.fine(() => { for (let i = 0; i < 4; i++) m.rod([.15 + cos(i * PI / 4) * .53, .58 + sin(i * PI / 4) * .53, s * .72], [.15 - cos(i * PI / 4) * .53, .58 - sin(i * PI / 4) * .53, s * .72], .05, .05, OAK); }); }
    m.rod([.15, .58, -.8], [.15, .58, .8], .09, .09, DARK); m.box(-1.13, 1.02, 0, .06, .32, 1.15, OAK);
  });
  crate(-3.1, -13.2, 1.1, APPLE, .86); crate(-2.55, -14.1, .9, ROOT, .86); box(-2.6, -13.8, 2.5, 1.5, 1.2, 1.0);
  for (const [x, z] of [[16.6, 5.2], [17.3, 5.9], [-20.4, -18], [-14.2, 27.2], [13.4, -24.8], [-35, 46]]) barrel(x, z, .3 + random() * .04, random() < .5);
  crate(16.8, -5.2, 1.4, ROOT); crate(-11.2, -18.9, .3, APPLE); crate(-24.4, 6.2, .2, ROOT);

  // ---- 南面的村口木門，掛着刻有葉形的木牌
  const gz = 57.5, gx = -11.8, ga = atan2(-4.3, 15.5);
  m.group(gx, 0, gz, ga, () => {
    for (const s of [1, -1]) { m.beam(s * 4.2, 2.3, 0, .34, 4.8, .34, OAK); m.box(s * 4.2, .2, 0, .8, .7, .8, ROCK, { surf:STONE }); m.rod([s * 4.2, 3.2, 0], [s * 3, 4.3, 0], .16, .16, OAK); m.rod([s * 4.2, 4.3, 0], [s * 4.2, 4.95, .9], .12, .12, OAK); m.rod([s * 4.2, 4.3, 0], [s * 4.2, 4.95, -.9], .12, .12, OAK); lantern(m, s * 3.35, 3.05, 0); m.rod([s * 3.35, 3.25, 0], [s * 3.35, 4.1, 0], .03, .03, IRON); }
    m.beam(0, 4.45, 0, 9.6, .3, .3, OAK); m.beam(0, 4.9, 0, 9.2, .18, .2, DARK);
    for (const s of [1, -1]) m.far(() => m.sheet(16, 3, (u, v) => { const x = (u - .5) * 10.2; return [x, 4.78 + v * 1.05 - .12 * cos(x * .3) + (1 - v) * .03 * sin(x * 2.7), s * 1.15 * (1 - v), x, v * 1.5]; }, '#b0925e', { surf:THATCH, flip:s < 0 }));
    m.sheet(12, 1, (u, v) => [(u - .5) * 10.3, 5.72 - .12 * cos((u - .5) * 3.1) + .16 * sin(v * PI), (v - .5) * -.7, u * 10, v], '#a38650', { surf:THATCH }); 
    m.beam(0, 3.72, 0, 2.5, .8, .1, PALE); for (const s of [1, -1]) m.rod([s * .95, 4.1, 0], [s * .95, 4.35, 0], .035, .035, IRON);
    // 樹葉紋：村外是森林
    for (const k of [1, -1]) { m.rod([-.8, 3.62, k * .062], [.8, 3.78, k * .062], .04, .02, '#3f5a2c', { surf:0 }); for (let i = 0; i < 5; i++) for (const s of [1, -1]) { const x = -.55 + i * .27; m.add(new THREE.CircleGeometry(.12, 7).scale(1.15, .5, 1), '#4d6f33', { x:x + .08, y:3.66 + i * .025 + s * .12, z:k * .062, rz:s * .8 }); } }
  });
  for (const s of [1, -1]) { const x = gx + s * 4.2 * cos(ga), z = gz - s * 4.2 * sin(ga); box(x, z, .8, .8, 4.6, ga); lamps.push([gx + s * 3.35 * cos(ga), gz - s * 3.35 * sin(ga), 7, .8]); }

  // ---- 廣場的燈柱
  for (const [x, z, a] of [[-4.6, 5.6, .5], [-19.2, -6.6, -1.2], [5.2, -8.4, 2.4], [-14.5, 40, 1.3], [4.6, 17.6, -1.6], [10.4, -33, -1.4]]) {
    const y = g(x, z); m.beam(x, y + 1.45, z, .15, 2.9, .15, OAK); m.box(x, y + .08, z, .36, .24, .36, ROCK, { surf:STONE });
    m.rod([x, y + 2.75, z], [x + sin(a) * .6, y + 2.75, z + cos(a) * .6], .08, .08, OAK); m.rod([x, y + 2.35, z], [x + sin(a) * .4, y + 2.73, z + cos(a) * .4], .06, .06, OAK); lantern(m, x + sin(a) * .52, y + 2.44, z + cos(a) * .52);
    drum(x, z, .13, 2.9); lamps.push([x + sin(a) * .5, z + cos(a) * .5, 9.5, 1]);
  }

  // ---- 風車。風車翼另成一個網格
  m.group(MILL.x, 0, MILL.z, MILL.turn, () => {
    const { r, h } = MILL, top = 2.25;
    m.far(() => { m.add(new THREE.CylinderGeometry(r - .02, r + .22, 2.1, 12, 1, true), ROCK, { surf:STONE, y:1.05, smooth:true }); m.add(new THREE.CylinderGeometry(top, r - .12, h - 2.1, 12, 1, true), '#dcc397', { surf:PLASTER, extra:h, y:2.1 + (h - 2.1) / 2, smooth:true });
      m.sheet(16, 4, (u, v) => { const a = u * PI * 2, k = max(0, 1 - v), rr = (top + .5) * sin(k * PI / 2) ** .85; return [sin(a) * rr, h - .15 + 2.5 * (1 - k * k) , cos(a) * rr, a * 2.3, v * 3.2]; }, '#b0925e', { surf:THATCH }); });
    m.add(new THREE.CylinderGeometry(top + .5, top + .5, .22, 16, 1, true), '#94774a', { surf:THATCH, y:h - .2 }); m.add(new THREE.RingGeometry(.5, top + .5, 16).rotateX(PI / 2), '#6f5836', { surf:THATCH, y:h - .3 });
    m.add(new THREE.CylinderGeometry(r + .02, r + .06, .16, 12, 1, true), OAK, { surf:WOOD, y:2.12 });
    for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * PI * 2; m.rod([sin(a) * (r - .06), 2.1, cos(a) * (r - .06)], [sin(a) * (top + .04), h - .2, cos(a) * (top + .04)], .15, .13, DARK); }
    for (const yy of [4.3, 6.4]) { const rr = r - .12 + (top - r + .12) * (yy - 2.1) / (h - 2.1); m.add(new THREE.CylinderGeometry(rr + .06, rr + .09, .15, 12, 1, true), DARK, { surf:WOOD, y:yy }); }
    m.box(0, 1.1, r + .1, 1.2, 2.2, .18, '#6a4329', { along:1 }); for (const s of [1, -1]) m.beam(s * .7, 1.15, r + .12, .2, 2.3, .3, OAK); m.beam(0, 2.32, r + .12, 1.75, .2, .36, OAK); m.box(0, .06, r + .55, 1.7, .16, .8, '#a79c88', { surf:STONE });
    for (const [a, yy] of [[0, 5.2], [1.6, 3.4], [-1.6, 3.4], [2.8, 5.2]]) { const rr = r - .12 + (top - r + .12) * (yy - 2.1) / (h - 2.1); m.group(0, yy, 0, a, () => { m.far(() => m.add(new THREE.PlaneGeometry(.62, .8), '#1c2a30', { surf:GLAZE, glow:-1, z:rr + .06, rx:-.12 })); for (const s of [1, -1]) m.beam(s * .37, 0, rr + .04, .12, 1, .2, OAK); m.beam(0, .47, rr, .95, .13, .22, OAK); m.beam(0, -.47, rr + .1, .95, .1, .28, OAK); m.box(0, 0, rr + .08, .05, .8, .05, PALE); }); }
    m.add(new THREE.CylinderGeometry(.17, .2, 1.9, 9).rotateX(PI / 2), DARK, { surf:WOOD, y:h - .1 + .55, z:top + .15 });
    m.group(1.6, 0, r + .9, .4, () => { for (const [x, z, k] of [[0, 0, 1], [.5, .1, .9], [.22, .42, .95]]) m.lathe(x, 0, z, [[.001, 0], [.24 * k, .02], [.28 * k, .3], [.22 * k, .62], [.08, .72], [.13, .8]], '#cdb68a', 8, { surf:CLOTH }); });
  });
  drum(MILL.x, MILL.z, MILL.r + .2, 9);
  { const a = MILL.turn, x = MILL.x + sin(a) * 4 + cos(a) * 1.8, z = MILL.z + cos(a) * 4 - sin(a) * 1.8; drum(x, z, .5, .8); }

  // ---- 圍欄。兩端相接的木樁和微彎的橫木；gap 為留空的段
  function fence(points, tall = 1.05) {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i], l = hypot(bx - ax, bz - az), n = max(1, Math.round(l / 1.9)), turn = atan2(-(bz - az), bx - ax), seats = [];
      for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, y = g(x, z), hi = tall + random() * .16; seats.push([x, y, z]); m.rod([x, y - .15, z], [x + (random() - .5) * .07, y + hi, z + (random() - .5) * .07], .13, .13, pick([GREY, '#7d6a50', '#957f61']), { round:6, end:.85 }); }
      for (let k = 1; k <= n; k++) for (const h of [.42, .84]) { const a = seats[k - 1], b = seats[k]; m.rod([a[0], a[1] + h + random() * .07, a[2]], [b[0], b[1] + h + random() * .07, b[2]], .075, .1, pick([GREY, '#86745a', '#998468'])); }
      box((ax + bx) / 2, (az + bz) / 2, l + .1, .16, tall, turn); solids.at(-1).vault = true;
    }
  }
  const [A, Bf, C] = FIELDS, edge = (f, k = .9) => [f.x - f.w / 2 - k, f.x + f.w / 2 + k, f.z - f.d / 2 - k, f.z + f.d / 2 + k];
  { const [x0, x1, z0, z1] = edge(A); fence([[x0, z0 + 4.3], [x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0 + 6.6]]); }
  { const [x0, x1, z0, z1] = edge(Bf); fence([[x1, z0], [x0 + 1, z0], [x0, z0 + 3], [x0, z1 - 2], [x0 + 2, z1], [x1, z1], [x1, -1.8]]); }
  { const [x0, x1, z0, z1] = edge(C, .6); fence([[x1, -44.8], [x1, z0], [x0, z0], [x0, z1], [x1, z1], [x1, -43]], .85); }
  // 沿路的短欄
  fence([[10.8, 9], [6.2, 14.6], [3.6, 21]]); fence([[8.6, -14.5], [8.9, -28]]); fence([[-1.2, -27], [0, -37]]); fence([[-12.6, 30.5], [-15.5, 38]]); fence([[-3.4, 41], [-5.6, 47]]);

  // ---- 菜田
  const rows = (f, x0, x1, step, plant) => { for (let x = x0, i = 0; x <= x1; x += step, i++) {
    const z0 = f.z - f.d / 2 + .5, z1 = f.z + f.d / 2 - .5;
    m.sheet(4, 12, (u, v) => { const zz = z1 + (z0 - z1) * v, xx = x + (u - .5) * step * .92; return [xx, g(xx, zz) + .02 + .17 * sin(u * PI) * min(1, min(v, 1 - v) * 14) * (.85 + .3 * sin(zz * 2.1 + i * 3)), zz, xx, zz]; }, '#6d492c', { surf:SOIL });
    plant(x, z0 + .35, z1 - .3, i);
  } };
  const cabbage = (x, z, hex) => { const y = g(x, z) + .16, s = .8 + random() * .4; m.add(new THREE.IcosahedronGeometry(.13 * s, 0), '#b9d07c', { surf:LEAF, x, y:y + .1, z }); for (let k = 0; k < 7; k++) leaf(m, x, y + .02, z, .36 * s, .30 * s, k * .9 + random(), .35 + (k % 2) * .5, hex, { extra:.003 }); };
  const tuft = (x, z, hex, l, n, w = .07) => { const y = g(x, z) + .14; for (let k = 0; k < n; k++) leaf(m, x, y, z, l * (.8 + random() * .4), w, k * 2.4 + random(), .9 + random() * .45, hex, { extra:.02 }); };
  const line = (a, b, step, run) => { for (let z = a; z < b; z += step * (.85 + random() * .3)) run(z); };
  rows(A, A.x - 7.2, A.x - 1.2, 1.2, (x, a, b, i) => (i < 3 ? line(a, b, .72, z => cabbage(x + (random() - .5) * .1, z, pick(['#6c9c4b', '#7fae5a', '#5d8f56']))) : line(a, b, .5, z => tuft(x, z, pick(['#5f9a37', '#72a83f']), .42, 6, .1))));
  // 麥田，細長的麥葉和麥穗
  m.sheet(4, 6, (u, v) => { const x = A.x + .1 + u * 7.7, z = A.z + 7.7 - v * 15.4; return [x, g(x, z) + .04, z, x, z]; }, '#a5813f', { surf:SOIL });
  for (let i = 0; i < 1900; i++) { const x = A.x + .3 + random() * 7.4, z = A.z - 7.6 + random() * 15.2, y = g(x, z), hi = .72 + .22 * sin(x * .9 + z * .5) * .5 + random() * .2, a = random() * 6.3; leaf(m, x, y, z, hi, .032, a, 1.42, pick(['#c9a240', '#b8973c', '#d8b356', '#a9a344']), { extra:.05 }); leaf(m, x + sin(a) * .05, y + hi * .7, z + cos(a) * .05, .26, .05, a + .6, 1.05, '#e2bd62', { extra:.075 }); }
  rows(Bf, Bf.x - 5.6, Bf.x + 5.6, 1.4, (x, a, b, i) => {
    if (i % 4 === 3) line(a, b, 1.35, z => { const y = g(x, z), hi = 2; for (let k = 0; k < 3; k++) m.rod([x + sin(k * 2.1) * .34, y, z + cos(k * 2.1) * .34], [x, y + hi, z], .035, .035, PALE); m.fine(() => { for (let k = 0; k < 46; k++) { const h = random() * 1.75, r = .33 * (1 - h / 2), q = random() * 6.3; leaf(m, x + sin(q) * r, y + .15 + h, z + cos(q) * r, .24, .19, q, -.2, pick(['#4f8a35', '#66a043', '#3f7a34']), { extra:.012 }); } for (let k = 0; k < 6; k++) { const q = k * 1.05, h = .5 + random(); m.box(x + sin(q) * .3, y + h, z + cos(q) * .3, .035, .22, .035, '#8dbb4c', { surf:LEAF }); } }); });
    else if (i % 4 === 1) line(a, b, 1.25, z => { const y = g(x, z), s = .2 + random() * .1; m.lathe(x + .1, y + .1, z, [[.001, .02], [s * .8, s * .1], [s, s * .6], [s * .75, s * 1.15], [.02, s * 1.12]], pick(['#d9822b', '#c96f24', '#cfa23a']), 9, { surf:0 }); m.rod([x + .1, y + .1 + s * 1.1, z], [x + .15, y + .2 + s * 1.3, z], .04, .04, '#5e6b32'); m.fine(() => { for (let k = 0; k < 7; k++) leaf(m, x + (random() - .5) * .7, y + .16, z + (random() - .5) * .8, .34, .34, random() * 6.3, .35, '#4f8238', { extra:.005 }); }); });
    else line(a, b, .7, z => cabbage(x, z, i % 4 ? '#7d4f72' : pick(['#6c9c4b', '#7fae5a'])));
  });
  rows(C, C.x - 2.6, C.x + 2.6, 1.3, (x, a, b, i) => line(a, b, .55, z => tuft(x, z, pick(['#6aa040', '#4f8a45', '#8bb250']), .36, 7, .1)));
  // 稻草人，立在菜和麥之間
  { const x = A.x - .4, z = A.z - 3, y = g(x, z); m.rod([x, y, z], [x, y + 2, z], .08, .08, OAK); m.rod([x - .8, y + 1.45, z], [x + .8, y + 1.5, z], .06, .06, OAK); m.sheet(5, 3, (u, v) => [x + (u - .5) * (1.5 - v * .1), y + .75 + v * .8, z + .1 * cos(u * PI * 3) * (1 - v) + .07, u, v], '#46688a', { surf:CLOTH, extra:.01 }); m.add(new THREE.IcosahedronGeometry(.17, 1), '#d8bd86', { surf:CLOTH, x, y:y + 1.82, z }); m.add(new THREE.ConeGeometry(.36, .3, 9), '#b0925e', { surf:THATCH, x, y:y + 2.05, z }); drum(x, z, .12, 2); }

  // ---- 草堆
  for (const [x, z, s] of [[41, 13.4, 1.05], [38, 10.2, .8], [-43.8, -9.8, .95], [40.6, -8, .9]]) {
    const y = g(x, z), ph = random() * 6;
    m.far(() => m.sheet(16, 6, (u, v) => { const a = u * PI * 2, r = s * (1.5 * sqrt(max(0, 1 - v ** 2.2)) + .12 * sin(v * 5)) * (1 + .05 * sin(a * 3 + ph) + .03 * sin(a * 7)); return [x + sin(a) * r, y + s * 2.7 * v, z + cos(a) * r, a * 1.7, v * 3]; }, '#c4a468', { surf:THATCH }));
    m.rod([x, y + 2.3 * s, z], [x + .04, y + 3.05 * s, z], .07, .07, OAK); m.fine(() => { for (let i = 0; i < 34; i++) { const a = random() * 6.3, r = s * (1.4 + random() * .7); leaf(m, x + sin(a) * r, y + .02, z + cos(a) * r, .4, .05, random() * 6.3, .12, '#d9b566', { extra:0 }); } });
    drum(x, z, 1.45 * s, 2.4 * s);
  }
  { const x = 39.9, z = 11.4, y = g(x, z); m.rod([x, y, z], [x + .35, y + 1.6, z + .7], .045, .045, PALE); }

  // ---- 工具棚
  m.group(SHED.x, g(SHED.x, SHED.z), SHED.z, SHED.turn, () => {
    const { w, d } = SHED; m.far(() => { m.box(0, 1.05, 0, w, 2.1, d, '#83654a', { along:1 }); m.sheet(4, 1, (u, v) => { const x = (u - .5) * (w + .7); return [x, 1.98 + v * .95 - .05 * sin(u * PI), (d / 2 + .4) - v * (d + .7), v * 3.4, x]; }, '#7b6248', { surf:WOOD }); });
    m.sheet(1, 1, (u, v) => { const x = (.5 - u) * (w + .7); return [x, 1.9 + v * .95, (d / 2 + .4) - v * (d + .7), v * 3, x]; }, DARK, { surf:WOOD }); m.box(0, 2.45, -d / 2 + .05, w, .8, .1, '#83654a', { along:1 });
    for (let i = 0; i <= 12; i++) m.box(-w / 2 + i * w / 12, 1.02, d / 2 + .02, .03, 2, .03, DARK); m.box(-.5, .98, d / 2 + .04, .95, 1.9, .05, '#6a4329', { along:1 }); for (const x of [.6, .85, 1.2]) m.rod([x, .02, d / 2 + .45], [x + .1, 1.75, d / 2 + .06], .04, .04, PALE);
  }); box(SHED.x, SHED.z, SHED.w, SHED.d, 2.6, SHED.turn);

  // ---- 晾衣繩
  const LINEN = ['#efe9dc', '#c9d8dd', '#d9a08a', '#e9d39a', '#8fa9b8', '#efe9dc', '#b9626a'];
  for (const [ax, az, bx, bz] of [[-29, 33.5, -20.5, 32], [-51, -31.5, -45, -34], [24, -29.5, 31, -27.8], [18.5, 41, 21.5, 34.5]]) {
    const ya = g(ax, az), yb = g(bx, bz), l = hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, rope = t => ya + (yb - ya) * t + 2.0 - .28 * sin(t * PI);
    for (const [x, y, z] of [[ax, ya, az], [bx, yb, bz]]) { m.rod([x, y - .1, z], [x, y + 2.15, z], .11, .11, OAK, { round:6 }); m.rod([x - uz * .4, y + 2.02, z + ux * .4], [x + uz * .4, y + 2.02, z - ux * .4], .06, .06, OAK); drum(x, z, .1, 2.1); }
    for (const s of [.32, -.32]) { let last = null; for (let i = 0; i <= 8; i++) { const t = i / 8, p = [ax + ux * l * t - uz * s, rope(t), az + uz * l * t + ux * s]; if (last) m.rod(last, p, .018, .018, '#d8c9a4', { surf:CLOTH }); last = p; } }
    let t = .07; const side = i => i % 2 ? .32 : -.32;
    for (let i = 0; t < .9; i++) { const w = (.55 + random() * .65) / l, h = .5 + random() * .65, s = side(i >> 1), hex = pick(LINEN); if (t + w > .95) break;
      m.sheet(5, 4, (u, v) => { const k = t + w * u; return [ax + ux * l * k - uz * s + -uz * .05 * sin(u * 9) * (1 - v), rope(k) - h * (1 - v), az + uz * l * k + ux * s + ux * .05 * sin(u * 9) * (1 - v), u * w * l, v * h]; }, hex, { surf:CLOTH, extra:q => .11 * Math.max(0, h - q) }); t += w + .02 + random() * .02; }
  }

  // ---- 樹：這裡是樹幹、枝和深色內芯，葉由 horunka-crown.js 製作
  const clumps = [];
  for (const [x, z, s] of TREES) {
    const y = g(x, z), hi = 2.1 * s, big = s > 1.5, lean = [(random() - .5) * .4, (random() - .5) * .4], tip = [x + lean[0], y + hi, z + lean[1]];
    m.far(() => m.rod([x, y - .2, z], tip, .42 * s, 0, '#6a5138', { round:8, end:.6 }));
    for (let k = 0; k < 5; k++) { const a = k * 1.257; m.rod([x + sin(a) * .34 * s, y - .06, z + cos(a) * .34 * s], [x, y + .55 * s, z], .16 * s, 0, '#6a5138', { round:5, end:.6 }); }
    const n = big ? 11 : 6, fruit = !big && random() < .7;
    for (let k = 0; k < n; k++) {
      const a = k * 2.4 + random() * .5, r = (k === 0 ? 0 : .62 + (k % 3) * .22) * 1.35 * s, cy = tip[1] + s * (.55 + (k === 0 ? 1.35 : ((k * .37) % 1) * 1.05)), cx = tip[0] + sin(a) * r, cz = tip[2] + cos(a) * r, R = s * (.85 + random() * .25);
      m.rod([tip[0], tip[1] - .3 * s, tip[2]], [cx, cy, cz], .2 * s, 0, '#5f4932', { round:5, end:.4 });
      m.far(() => m.add(new THREE.IcosahedronGeometry(R * .74, 0), '#2a5726', { surf:LEAF, smooth:true, x:cx, y:cy, z:cz, tone:.1 }));
      clumps.push([cx, cy, cz, R * 1.1, tip[0], tip[1] + s * 1.15, tip[2], 2.6 * s]);
      if (fruit) m.fine(() => { for (let i = 0; i < 6; i++) { const b = random() * 6.3; m.add(new THREE.IcosahedronGeometry(.065, 0), '#cf3f2c', { x:cx + sin(b) * R * .96, y:cy - .25 * R + random() * .3, z:cz + cos(b) * R * .96 }); } });
    }
    drum(x, z, .26 * s, 3);
  }
  // 大樹下的圍椅
  { const [x, z] = TREES[0]; m.group(x, 0, z, 0, () => { for (let i = 0; i < 8; i++) { const a = i * PI / 4; m.box(sin(a) * 1.28, .46, cos(a) * 1.28, 1.06, .07, .42, PALE, { ry:a }); m.box(sin(a + PI / 8) * 1.24, .22, cos(a + PI / 8) * 1.24, .11, .44, .34, OAK, { ry:a + PI / 8 }); } }); drum(x, z, 1.5, .5); }

  // ---- 屋腳和路邊的花叢
  const beds = [[17.7, 4.7, -PI / 2, 2.4], [-26, 3.2, PI / 2, 1.8], [-26, -2.9, PI / 2, 1.6], [-6, 6.8, .4, 1.6], [-17.6, -10.2, .6, 1.8], [-15, 57, 0, 1.4], [-7, 59.5, 0, 1.4], [6.8, 28, -PI / 2, 1.6], [-18.8, 42, 1.4, 1.8], [18.6, -44.5, -1.5, 1.8], [6.6, -12, 1.4, 1.8], [-6.8, -41.8, 1.4, 1.5]];
  for (const [x, z, ry, w] of beds) { const y = g(x, z), c = cos(ry), s = sin(ry);
    for (let i = 0; i < w * 22; i++) { const u = (random() - .5) * w, v = (random() - .5) * .6, k = 1 - (u / w * 2) ** 2; leaf(m, x + u * c + v * s, y, z - u * s + v * c, .28 + .22 * k, .13, random() * 6.3, .7 + random() * .6, pick(['#5a8f36', '#6ea23f', '#4a7f38']), { extra:.012 }); }
    for (let j = 0; j < 2; j++) flowers(m, random, w, t => { const u = (t - .5) * w * .9, v = (random() - .5) * .5; return [x + u * c + v * s, y + .16, z - u * s + v * c]; }, floor(w * 6)); }
  // 蜂箱：草編的圓頂，放在木架上
  m.group(-37, 0, -34, .9, () => { m.beam(0, .5, 0, 2.6, .08, .6, PALE); for (const s of [1, -1]) m.beam(s * 1.1, .24, 0, .1, .48, .5, OAK); for (const x of [-.85, 0, .85]) { m.lathe(x, .54, 0, [[.3, 0], [.32, .12], [.3, .26], [.22, .42], [.1, .52], [.001, .55]], '#d0a75c', 12, { surf:THATCH }); m.box(x, .6, .31, .14, .07, .03, '#2a1c12'); } }); box(-37, -34, 2.6, .7, 1.1, .9);
  // 砍柴墩和斧頭
  { const x = -20.6, z = -27.4; m.drum(x, 0, z, .3, .5, '#7c5b3a', 10, .28, { surf:WOOD }); m.rod([x, .5, z], [x + .5, .95, z + .1], .045, .045, PALE); m.box(x + .02, .55, z, .06, .16, .2, IRON, { surf:METAL }); m.group(x - .4, 0, z - 1.8, .62, () => { m.box(0, .4, 0, 2.2, .78, .4, '#5d4229'); m.fine(() => woodpile(m, random, 0, 0, 0, 2.3, 5)); }); drum(x, z, .3, .52); box(x - .4, z - 1.8, 2.3, .6, .9, .62); }
  return { solids, lamps, clumps };
}

// 風車翼，繞局部 Z 軸轉
export function sails(m) {
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2, c = cos(a), s = sin(a), at = (u, v, z = 0) => [u * c - v * s, u * s + v * c, z];
    m.rod(at(0, 0), at(0, 4.5), .16, .13, OAK);
    for (let k = 0; k < 8; k++) m.rod(at(-.12, 1 + k * .47, .03), at(.95, 1 + k * .47, .16), .05, .04, PALE);
    for (const u of [.42, .95]) m.rod(at(u, .95, u * .15), at(u, 4.35, u * .15), .05, .04, PALE);
    m.sheet(3, 6, (u, v) => { const x = .08 + u * .82, y = 1.02 + v * 3.2; return [...at(x, y, .09 + x * .15 + .10 * sin(u * PI) * sin(v * PI)), x, y]; }, '#eadfc4', { surf:CLOTH });
  }
  m.add(new THREE.CylinderGeometry(.24, .28, .42, 10).rotateX(PI / 2), DARK, { surf:WOOD });
}
