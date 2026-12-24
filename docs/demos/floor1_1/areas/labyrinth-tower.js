// 塔身：二十四面，每面一個開間，開間之間是扶壁。由下而上為基座、大盲拱、外廊、窗層、高窗、承托上層的冠。
import { BAYS, BLOCK, CARVED, GLASS, HALF, STEP, TONE, apex, arch } from './labyrinth-tools.js?v=1';

const { sin, cos, PI, min, max } = Math;
export const LEDGES = [10, 37, 50.5, 73.5, 87, 97];
// 塌損的開間：1 為外廊部分崩落，2 為外廊和扶壁都崩落
export const DAMAGE = { 2:1, 3:2, 7:1, 10:2, 15:1, 18:2, 21:1, 22:0 };
const hurt = k => DAMAGE[(k + BAYS) % BAYS] ?? 0;
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const wide = a => a * HALF * 2 + .3;

// 遠景。形體的位置和近景一致，只留大的凹凸
export function farBay(m, k) {
  const gate = k === 0, bad = hurt(k), quad = (y0, y1, z0, z1, hex, more) => { const a = wide(z0) / 2, b = wide(z1) / 2; m.faces([[[-a, y0, z0], [a, y0, z0], [b, y1, z1], [-b, y1, z1]]], hex, more); };
  if (!gate) {
    m.block(0, 1, 10, 143, 151, 149, wide(151), wide(149), TONE.dark);
    quad(10, 37, 144, 144, TONE.wall);
    m.panel(arch(0, 11.4, 11.5, 20, 2), 144.5, TONE.pale, { surf:CARVED }); m.panel(arch(0, 9.8, 11.5, 20, 2), 144.9, TONE.wall, { extra:.62 });
    for (const x of [-5.4, 0, 5.4]) m.panel(rect(x - .9, 17, x + .9, x ? 25 : 28), 145.2, x ? TONE.amber : TONE.blue, { surf:GLASS, glow:1.5 });
  }
  m.block(0, 37, 40, 140, 147, 148.5, wide(147), wide(148.5), TONE.pale, { surf:CARVED, under:true });
  quad(40, 51, 141, 141, TONE.deep, { extra:.75 });
  for (let i = 0; i < 6; i++) { if (bad && i > 6 - bad * 2) continue; m.panel(rect(-15.9 + i * 6, 40, -14.1 + i * 6, 47), 146, TONE.wall); }
  if (bad < 2) { m.block(0, 47, 51, 137, 146.4, 146.4, wide(146), wide(146), TONE.wall); quad(51, 56, 147, 137, TONE.dark); } else quad(51, 56, 141, 137, TONE.dark);
  quad(56, 74, 137, 137, TONE.wall);
  for (const x of [-11, -3.8, 3.8, 11]) m.panel(arch(x, 1.9, 58, 66, 1), 137.4, TONE.wall, { extra:.6 });
  for (const x of [-3.8, 3.8]) m.panel(rect(x - .6, 60, x + .6, 66), 137.7, TONE.amber, { surf:GLASS, glow:1.4 });
  m.block(0, 73.5, 76.5, 130, 140.5, 141, wide(140), wide(141), TONE.pale, { surf:CARVED, under:true });
  quad(76.5, 88, 131, 131, TONE.wall);
  for (const x of [-10, 0, 10]) m.panel(rect(x - .8, 78, x + .8, 86), 131.4, TONE.blue, { surf:GLASS, glow:1.5 });
  quad(87, 97, 131, 143, TONE.dark, { extra:.3 });
  for (const x of [-7, 7]) m.block(x, 86, 97, 130, 132.4, 146, 2, 3, TONE.wall);
  m.block(0, 97, 100.6, 130, 147.5, 147.5, wide(147.5), wide(147.5), TONE.pale, { surf:CARVED, under:true });
}
export function farButtress(m, k) { buttress(m, k, true); }

// 近景的一個開間
export function bay(m, k) {
  const gate = k === 0, bad = hurt(k), r = m.random, turn = (k * 7 + 3) % 5;
  const quad = (y0, y1, z0, z1, hex, more) => { const a = wide(z0) / 2, b = wide(z1) / 2; m.faces([[[-a, y0, z0], [a, y0, z0], [b, y1, z1], [-b, y1, z1]]], hex, more); };
  const strip = (y0, y1, z0, z1, zb, hex, more) => m.block(0, y0, y1, zb, z0, z1, wide(z0), wide(z1), hex, { surf:CARVED, under:true, ...more });
  // 窗：石框、側壁和窗面
  const lancet = (x, hw, foot, spring, z, depth, glow, hue, n = 3) => { const a = arch(x, hw, foot, spring, n); m.panel(a, z - depth, hue, { surf:GLASS, glow }); return a; };
  if (!gate) {
    // 基座：收分的大石，配一列小龕
    m.block(0, .6, 3.9, 143, 153, 152.4, wide(153), wide(152.4), TONE.dark);
    const niches = []; for (let i = -2; i <= 2; i++) niches.push(arch(i * 5.1, 1.55, 4.3, 6.6, 3));
    m.pierced(rect(-19.9, 3.9, 19.9, 9.2), niches, 151, 1.1, TONE.wall); m.panel(rect(-19, 4, 19, 9), 149.9, TONE.dark, { extra:.55 }); m.faces([[[-20, 3.9, 151], [20, 3.9, 151], [20, 3.9, 152.5], [-20, 3.9, 152.5]].reverse()], TONE.pale, { surf:CARVED });
    strip(9.2, 10, 151.4, 151.8, 143, TONE.pale); quad(10, 11.4, 151.6, 144.2, TONE.dark);
    // 大盲拱：兩圈拱線，內牆有三扇長窗
    const big = arch(0, 9.8, 11.5, 20, 9), mid = arch(0, 11, 11.5, 20, 9), out = arch(0, 12.3, 11.5, 20, 9);
    m.pierced(rect(-19.2, 10.8, 19.2, 37.4), [big], 144, 0, TONE.wall);
    m.reveal(big, 144, 3.2, TONE.wall, { extra:.35 }); m.band(out, mid, 145.1, 1.2, TONE.pale); m.band(mid, big, 144.5, .7, TONE.wall);
    const open = [[-5.6, 1.25, 16.4, 22.4], [0, 1.45, 16.4, 26], [5.6, 1.25, 16.4, 22.4]], lits = open.map(([x, hw, a, b], i) => lancet(x, hw, a, b, 140.8, 1.3, (i + turn) % 3 ? 1.7 : 0, i === 1 ? TONE.blue : TONE.amber));
    m.pierced(arch(0, 9.9, 11, 20, 7), lits, 140.8, 1.3, TONE.wall, { extra:.34 });
    for (const [x, hw, a, b] of open) { m.band(arch(x, hw + .5, a - .4, b, 3), arch(x, hw, a - .4, b, 3), 141.15, .4, TONE.pale, { extra:.1 }); m.block(x, a - 1, a - .4, 140, 141.5, 141.7, hw * 2 + 1.8, hw * 2 + 2, TONE.pale, { surf:CARVED, under:true }); m.fine(() => { m.block(x, a - .4, b + hw, 139, 139.9, 139.9, .2, .2, TONE.deep, { surf:CARVED }); for (let y = a + 1.6; y < b; y += 1.9) m.block(x, y, y + .2, 139, 139.9, 139.9, hw * 2, hw * 2, TONE.deep, { surf:CARVED }); }); }
    // 盲拱下的浮雕帶：一列方釘
    for (let i = 0; i < 9; i++) { const x = -7.6 + i * 1.9, z = 140.9, s = .72, c = 13.3; m.faces([[[x - s, c, z], [x, c - s, z], [x, c, z + .55]], [[x, c - s, z], [x + s, c, z], [x, c, z + .55]], [[x + s, c, z], [x, c + s, z], [x, c, z + .55]], [[x, c + s, z], [x - s, c, z], [x, c, z + .55]]], TONE.pale, { surf:CARVED, extra:.12 }); }
    if (r() < .8) m.ivy(m.spread(-14, 14), 37.2, 145.4, m.spread(5, 11), m.spread(7, 17));
    m.ivy(m.spread(-15, 15), 2.6, 153.3, m.spread(5, 10), m.spread(5, 8), { up:true, lean:-1.6 });
  }
  // 簷口：三道線腳和齒飾
  strip(37, 38, 145.2, 145.8, 143, TONE.wall); strip(38, 39.2, 147, 147.6, 141, TONE.pale); strip(39.2, 40, 148.4, 148.6, 137, TONE.pale);
  for (let i = 0; i < 13; i++) m.block(-17.4 + i * 2.9, 36.4, 38, 143, 144.8, 146.8, .95, 1.1, TONE.wall, { surf:CARVED, under:true });
  // 外廊：拱列、欄杆、斜頂。塌損的開間由一側斷開
  quad(40, 56, 138, 137.6, TONE.dark, { extra:.55 });
  const n = 6, gap = 6, holes = [], cut = bad === 2 ? 1.5 : bad ? 9.4 : 19.4, side = k % 2 ? 1 : -1;
  for (let i = 0; i < n; i++) { const x = -15 + i * gap; if (x + 2.4 < cut) holes.push(arch(x, 2.15, 40.05, 44.6, 4)); }
  const flip = p => side > 0 ? p : p.map(([x, y]) => [-x, y]).reverse();
  const crest = bad ? [[-19.4, 40], [cut, 40], [cut - .6, 43.2], [cut + .7, 45.4], [cut - 1.6, 47.5], [cut - 1.2, 49], [cut - 4.4, 50.4], [cut - 5, 51], [-19.4, 51]] : rect(-19.4, 40, 19.4, 51);
  m.pierced(flip(crest), holes.map(flip), 146, 1.7, TONE.wall);
  for (let i = 0; i <= n; i++) { const x = side * (-18 + i * gap); if (side * x > cut - .3 || Math.abs(x) > 17) continue; m.drum(x, 40.4, 146.4, .5, 4.6, TONE.pale, 8, .44, { surf:CARVED }); m.block(x, 45, 45.8, 145.5, 146.7, 147.1, 1.1, 1.7, TONE.pale, { surf:CARVED, under:true }); m.block(x, 40, 40.5, 145.5, 147.2, 147.1, 1.6, 1.5, TONE.pale, { surf:CARVED }); }
  const from = side > 0 ? -19.4 : -cut + 5, to = side > 0 ? cut - 5 : 19.4, a0 = bad ? from : -19.4, a1 = bad ? to : 19.4, c = (a0 + a1) / 2, w = a1 - a0;
  m.block(c, 50.4, 51.6, 140, 147, 147.6, w, w, TONE.pale, { surf:CARVED, under:true });
  m.faces([[[a0, 51.6, 147.4], [a1, 51.6, 147.4], [a1, 56, 137.4], [a0, 56, 137.4]], [[a0, 50.4, 146], [a0, 55.6, 137.4], [a1, 55.6, 137.4], [a1, 50.4, 146]]], TONE.deep);
  m.fine(() => { for (let x = -18; x < 18.1; x += 1.2) if (x * side < cut) m.block(x, 40, 41.2, 147.2, 147.6, 147.6, .34, .34, TONE.pale, { surf:CARVED }); });
  m.block(bad ? -side * 5 : 0, 41.2, 41.5, 147, 147.75, 147.75, bad ? 24 : 38, bad ? 24 : 38, TONE.pale, { surf:CARVED, under:true });
  if (bad) for (let i = 0; i < 9; i++) m.rubble(side * m.spread(cut, 18), 40, m.spread(139, 147), m.spread(.7, 2), TONE.wall);
  if (bad || r() < .4) m.ivy(m.spread(-13, 13), 40.2, 148.9, m.spread(4, 9), m.spread(4, 9));
  // 窗層：四個長拱，兩扇有光。拱間為壁柱
  const xs = [-11.4, -3.8, 3.8, 11.4], win = xs.map(x => arch(x, 2.2, 58, 65.6, 4));
  m.pierced(rect(-18.4, 55.6, 18.4, 74), win, 137, 1.5, TONE.wall);
  xs.forEach((x, i) => {
    const inner = arch(x, .8, 59.6, 64.6, 3), on = (i + turn) % 2; m.pierced(arch(x, 2.25, 57.9, 65.6, 4), [inner], 135.5, .6, TONE.dark, { extra:.42 }); m.panel(inner, 134.9, on ? TONE.amber : TONE.blue, { surf:GLASS, glow:i % 3 || on ? 1.7 : 0 });
    m.band(arch(x, 2.75, 57.8, 65.6, 4), arch(x, 2.2, 57.8, 65.6, 4), 137.45, .5, TONE.pale); m.block(x, 57, 57.8, 136, 138, 138.2, 6, 6.2, TONE.pale, { surf:CARVED, under:true });
  });
  for (const x of [-15.2, -7.6, 0, 7.6, 15.2]) { m.block(x, 56, 70.4, 136, 138.1, 137.9, 1.5, 1.4, TONE.wall); m.block(x, 70.4, 71.2, 136, 138.2, 138.8, 1.7, 2.3, TONE.pale, { surf:CARVED, under:true }); }
  strip(71.2, 71.8, 138.4, 138.6, 136, TONE.pale);
  for (let i = 0; i < 11; i++) { const x = -15.5 + i * 3.1, z = 137.05, s = .95, y = 72.7; m.faces([[[x - s, y, z], [x, y - .7, z], [x, y, z + .8]], [[x, y - .7, z], [x + s, y, z], [x, y, z + .8]], [[x + s, y, z], [x, y + .7, z], [x, y, z + .8]], [[x, y + .7, z], [x - s, y, z], [x, y, z + .8]]], TONE.pale, { surf:CARVED }); }
  strip(73.5, 75, 139, 140.4, 136, TONE.wall); strip(75, 76.5, 141, 141.2, 130, TONE.pale);
  // 高窗：細長的光縫和直肋
  const slits = [-12, -6, 0, 6, 12].map(x => arch(x, .75, 78.4, 84.6, 2));
  m.pierced(rect(-17.8, 76, 17.8, 88), slits, 131, 1.4, TONE.wall); slits.forEach((a, i) => m.panel(a, 129.7, (i + turn) % 4 ? TONE.blue : TONE.amber, { surf:GLASS, glow:(i + turn) % 5 ? 1.7 : 0 }));
  for (const x of [-15, -9, -3, 3, 9, 15]) m.block(x, 76.5, 88, 130, 132.7, 132.1, 1.5, 1.2, TONE.pale, { surf:CARVED });
  // 冠：向外伸展的弧形托臂，頂住上一層的底
  const curve = [[86.5, 131], [90, 132.6], [93.4, 136.2], [97, 143]];
  for (let i = 1; i < curve.length; i++) quad(curve[i - 1][0], curve[i][0], curve[i - 1][1], curve[i][1], TONE.dark, { extra:.28 });
  for (const x of [-15, -9, -3, 3, 9, 15]) for (let i = 1; i < curve.length; i++) { const [a, za] = curve[i - 1], [b, zb] = curve[i]; m.block(x, a, b, za - 2, za + 2, zb + 2.6, 1.5 + i * .25, 1.75 + i * .25, i === 2 ? TONE.pale : TONE.wall, { surf:CARVED, under:i === 1 }); }
  strip(96.6, 98, 145.8, 146.6, 130, TONE.pale); strip(98, 100.6, 147.5, 147.8, 130, TONE.wall, { surf:BLOCK });
  for (let i = 0; i < 9; i++) m.block(-16 + i * 4, 97.7, 100, 146, 148.3, 148.3, 1.5, 1.5, TONE.pale, { surf:CARVED, under:true });
}

// 扶壁：座標轉到扶壁的方向，+Z 朝外
export function buttress(m, k, far = false) {
  const bad = max(hurt(k), hurt(k + 1)) === 2, gate = k === 0 || k === -1 || k === BAYS - 1, c = { surf:CARVED, under:true };
  const cap = (y, w, zf, zt, rise) => { if (!far) m.block(0, y, y + 1.1, 138, zf + .7, zf + .9, w + 1.4, w + 1.8, TONE.pale, c); m.block(0, y + 1.1, y + rise, 138, zf + .6, zt, w + 1.2, w - 2.4, TONE.dark); };
  if (!gate) {
    m.block(0, .6, 6, 140, 166.5, 165.4, 13, 12.2, TONE.dark); m.block(0, 6, 22, 140, 164, 162.4, 10.6, 9.8, TONE.wall); cap(22, 9.8, 162.4, 157, 6);
    if (!far) {
      m.block(0, 9, 10, 140, 164.4, 164.6, 11.2, 11.4, TONE.pale, c);
      // 正面的龕和立柱
      const a = arch(0, 2.2, 10.6, 16.5, 5), o = arch(0, 2.9, 10.6, 16.5, 5); m.band(o, a, 164.2, .9, TONE.pale); m.panel(a, 163.75, TONE.deep, { extra:.6 });
      for (const s of [1, -1]) m.block(s * 4.5, 10, 22, 160, 164.4, 163.2, 1.2, 1.1, TONE.pale, { surf:CARVED });
      m.ivy(m.spread(-2, 2), 2.4, 166.9, m.spread(5, 8), m.spread(4, 11), { up:true, lean:-2.2 });
    }
  }
  const top = bad ? 38 : 46;
  if (bad) { m.block(0, 24, 36, 140, 157.5, 157, 8, 8, TONE.wall); m.block(1.2, 36, 41, 140, 154, 150, 5, 2.6, TONE.wall); m.block(-2, 36, 38.4, 140, 156, 153, 3.4, 2, TONE.dark); }
  else {
    m.block(0, 24, top, 140, 158, 157, 8, 7.6, TONE.wall); cap(top, 7.6, 157, 150.5, 5);
    // 尖塔
    m.block(0, top + 1, top + 7, 150.6, 156.2, 155.8, 4.2, 3.8, TONE.wall); m.block(0, top + 7, top + 7.8, 150.2, 156.6, 156.8, 4.8, 5, TONE.pale, c);
    m.lathe(0, top + 7.8, 153.3, far ? [[2.7, 0], [0, 10]] : [[2.7, 0], [1.5, 4], [.35, 9.5], [0, 10]], TONE.deep, far ? 4 : 8, { surf:CARVED, smooth:false, ry:PI / 4 });
    if (!far) { for (const s of [1, -1]) m.block(s * 2.9, 25, top, 150, 158.5, 157.5, 1.1, 1, TONE.pale, { surf:CARVED }); m.panel(arch(0, .5, top + 2, top + 4.6, 2), 156.3, TONE.blue, { surf:GLASS, glow:1.8 }); m.panel(arch(0, .55, 30, 39, 2), 158.05, TONE.amber, { surf:GLASS, glow:1.7 }); m.block(0, 34, 35, 140, 158.6, 158.8, 8.8, 9, TONE.pale, c); }
  }
  m.block(0, bad ? 38 : 49, 66, 132, 151, 149.4, 6.6, 6, TONE.wall); cap(66, 6, 149.4, 142.6, 4.4);
  m.block(0, 68, 88, 130, 143.4, 142, 5, 4.6, TONE.wall);
  if (!far) { m.block(0, 57, 58, 134, 150.8, 151, 7.2, 7.4, TONE.pale, c); m.block(0, 79, 80, 130, 143.4, 143.6, 5.6, 5.8, TONE.pale, c); }
  if (far) m.block(0, 88, 97, 130, 142.6, 149, 5, 8, TONE.pale, { surf:CARVED });
  else { m.block(0, 88, 93, 130, 142.6, 144.8, 5, 6.2, TONE.pale, c); m.block(0, 93, 97, 130, 144.8, 149, 6.2, 8, TONE.pale, { surf:CARVED }); }
  m.block(0, 97, 101, 130, 149.8, 150, 9, 9.2, TONE.wall, { under:true });
}
// 崩落的石塊堆在牆腳
export function debris(m, k) {
  const bad = hurt(k), n = bad === 2 ? 26 : bad ? 12 : 5;
  for (let i = 0; i < n; i++) { const t = m.random() ** 1.6, s = m.spread(.5, bad === 2 ? 3.6 : 2) * (1.1 - t * .5); m.rubble(m.spread(-16, 16), 3 - s * .1, 154 + t * 17, s, m.random() < .4 ? TONE.pale : TONE.wall); }
}
export const frame = (m, k, run) => m.group(0, 0, 0, k * STEP, run);
export { arch, apex, sin, cos, min };
