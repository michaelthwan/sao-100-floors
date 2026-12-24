// 正門：四重尖拱、兩座角塔、刻著迷宮圖的大圓盤、寬階和守門石像。
import * as THREE from 'three';
import { BLOCK, CARVED, GLASS, IVY, METAL, RUNE, SLAB, TONE, arch } from './labyrinth-tools.js?v=1';

const { sin, cos, PI, abs, max, hypot } = Math, TAU = PI * 2;
export const FLOOR = 6.2, GATE = { hw:6.8, spring:19, front:168, back:156 }, STAIR = { half:16, top:177, steps:16, rise:.2, run:.55 };
export const DISC = { y:45.6, r:7.2 };
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const under = { surf:CARVED, under:true };

export function gate(m, far = false) {
  const n = far ? 3 : 9, orders = [[11.6, 168], [10, 165.6], [8.4, 163.2], [6.8, 160.8]], line = hw => arch(0, hw, 3, GATE.spring, n);
  // 門樓正面和山牆
  m.pierced([[-20, 1], [20, 1], [20, 55], [0, 69], [-20, 55]], [line(11.6)], 168, 0, TONE.wall);
  for (const s of [1, -1]) m.faces([[[s * 20, 1, 168], [s * 20, 1, 138], [s * 20, 55, 138], [s * 20, 55, 168]]], TONE.wall);
  m.faces([[[-20.8, 54.6, 169], [0, 69.6, 169], [0, 69.6, 137], [-20.8, 54.6, 137]].reverse(), [[20.8, 54.6, 169], [0, 69.6, 169], [0, 69.6, 137], [20.8, 54.6, 137]]], TONE.deep);
  for (const s of [1, -1]) m.faces([[[s * 21, 53.6, 169.2], [0, 68.4, 169.2], [0, 70.2, 169.2], [s * 21, 55.4, 169.2]], [[s * 21, 53.6, 169.2], [0, 68.4, 169.2], [0, 68.4, 168], [s * 21, 53.6, 168]]], TONE.pale, { surf:CARVED });
  // 逐層後退的拱
  for (let i = 0; i < orders.length; i++) {
    const [hw, z] = orders[i], next = orders[i + 1]; if (far && i > 1) break;
    m.reveal(line(hw), z, next ? z - next[1] : z - GATE.back, i % 2 ? TONE.pale : TONE.wall, { extra:.12 + i * .1, surf:CARVED });
    if (next) m.band(line(hw + .02), line(next[0]), next[1], 0, i % 2 ? TONE.wall : TONE.pale, { extra:.1 + i * .1 });
    if (!far) for (const s of [1, -1]) { const x = s * (hw - .55), zz = z - 1.1; m.drum(x, FLOOR, zz, .75, 1.3, TONE.pale, 8, .6, { surf:CARVED }); m.drum(x, FLOOR + 1.3, zz, .46, 11.2, TONE.warm, 8, .46, { surf:CARVED }); m.drum(x, FLOOR + 12.5, zz, .5, 1.1, TONE.pale, 8, .95, { surf:CARVED }); }
  }
  if (far) m.panel(line(9), 164.5, '#1b2733', { extra:.9 });
  m.band(line(13), line(11.6), 168.7, .9, TONE.pale);
  // 大圓盤
  const { y, r } = DISC, ring = (r0, r1, a0, a1, z, d, hex, more) => { const k = max(2, Math.ceil((a1 - a0) * (far ? 2.2 : 6))), p = q => Array.from({ length:k + 1 }, (_, i) => { const a = a1 + (a0 - a1) * i / k; return [q * sin(-a), y + q * cos(a)]; }).reverse(); m.band(p(r1), p(r0), z, d, hex, more); };
  m.panel(Array.from({ length:far ? 14 : 40 }, (_, i) => [r * cos(i / (far ? 14 : 40) * TAU), y + r * sin(i / (far ? 14 : 40) * TAU)]), 168.35, TONE.deep, { surf:CARVED, extra:.35 });
  ring(r, r + 1.3, 0, TAU, 169.3, 1.3, TONE.pale);
  if (far) { ring(2.2, 2.9, .3, TAU, 168.8, 0, TONE.blue, { surf:RUNE, glow:1.4 }); ring(4.6, 5.3, 1, TAU + .7, 168.8, 0, TONE.blue, { surf:RUNE, glow:1.4 }); }
  else {
    // 迷宮：每圈留一個缺口，圈間有隔牆；底部的溝有微光
    const gaps = [.4, 3.3, 1.5, 5.2, 2.6]; gaps.forEach((a, i) => {
      const q = 1.5 + i * 1.2, open = .75 / q; ring(q, q + .42, a + open, a + TAU - open, 169, .65, TONE.pale); ring(q + .55, q + .85, a - open + .5, a + TAU - open - .4, 168.45, 0, TONE.blue, { surf:RUNE, glow:1.5 });
      if (i < 4) for (const b of [a + 1.4, a + 3.9]) { const c = q + .8; m.box(c * sin(-b), y + c * cos(b), 168.7, .4, .85, .6, TONE.pale, { surf:CARVED, rz:b }); }
    });
    m.lathe(0, y, 168.3, [[1, 0], [.8, .5], [0, .8]], TONE.blue, 12, { surf:RUNE, glow:1.6, rx:PI / 2 });
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; m.box((r + .65) * sin(a), y + (r + .65) * cos(a), 169.4, .5, .5, .5, TONE.warm, { surf:CARVED, rz:-a + PI / 4 }); }
  }
  // 圓盤兩旁和上方的光縫
  for (const s of [1, -1]) for (const [x, a, b] of [[11.4, 40, 48], [14.6, 40, 46]]) m.panel(arch(s * x, .6, a, b, 2), 168.3, TONE.amber, { surf:GLASS, glow:1.7 });
  // 角塔
  for (const s of [1, -1]) {
    const x = s * 25.6, z = 162, sides = far ? 5 : 12, d = (y0, y1, a, b, hex, more = {}) => m.drum(x, y0, z, a, y1 - y0, hex, sides, b, { surf:BLOCK, ...more });
    d(.6, 7, 9.2, 8.6, TONE.dark); d(7, 58, 7.8, 7.2, TONE.wall); d(58, 62, 7.3, 8.8, TONE.dark); d(62, 66, 8.8, 8.8, TONE.wall); d(66, 88, 8.2, .3, TONE.deep);
    if (far) { d(36, 38, 8, 8, TONE.pale); continue; }
    for (const h of [7, 23, 37, 57]) { d(h, h + .8, 8.1, 8.5, TONE.pale, { surf:CARVED }); d(h + .8, h + 1.3, 8.5, 7.9, TONE.pale, { surf:CARVED }); }
    d(65.8, 66.6, 9.3, 9.3, TONE.pale, { surf:CARVED }); m.lathe(x, 87.5, z, [[.7, 0], [.9, .6], [.2, 1.4], [.12, 4], [0, 4.2]], TONE.warm, 6, { surf:METAL });
    for (let i = 0; i < 12; i++) m.group(x, 0, z, (i + .5) / 12 * TAU, () => {
      m.block(0, 57.6, 62, 6, 7.2, 9, .9, 1.2, TONE.pale, under); m.panel(arch(0, .7, 62.8, 64.4, 2), 8.56, TONE.deep, { extra:.8 });
      if (i % 3 === 1) for (const [a, b] of [[12, 18], [27, 33], [43, 50]]) { m.panel(arch(0, .42, a, b, 2), 7.62, (i + a) % 2 ? TONE.amber : TONE.blue, { surf:GLASS, glow:1.7 }); m.band(arch(0, .8, a - .3, b, 2), arch(0, .42, a - .3, b, 2), 7.85, .35, TONE.pale); }
    });
    m.group(x, 0, z, s * .5, () => { m.ivy(0, 23, 8.2, 3.6, 13); m.ivy(1, 2.6, 9.1, 4, 9, { up:true, lean:-1 }); });
  }
  if (far) { m.block(0, .6, FLOOR, 158, STAIR.top, STAIR.top + 8, 34, 34, TONE.pale); return; }
  // 正面的細節：腰線、壁柱、兩側的淺龕
  for (const s of [1, -1]) {
    m.block(s * 15.9, 1, FLOOR + 2, 166, 169.2, 169, 7.4, 7, TONE.dark); m.block(s * 15.9, 35.4, 36.6, 166, 169, 169.4, 8.2, 8.6, TONE.pale, under);
    for (const x of [13.4, 18.6]) m.block(s * x, FLOOR + 2, 35.4, 166, 168.9, 168.8, 1.2, 1.1, TONE.pale, { surf:CARVED });
    for (const h of [10, 22]) { const a = arch(s * 16, 1.6, h, h + 6, 5); m.band(arch(s * 16, 2, h - .3, h + 6, 5), a, 168.6, .6, TONE.pale); m.panel(a, 168.06, TONE.deep, { extra:.45 }); m.block(s * 16, h - 1, h, 167, 169, 169.4, 3.6, 4.2, TONE.pale, under); }
    // 龕內的小像
    for (const h of [10, 22]) { m.lathe(s * 16, h, 168.7, [[.85, 0], [.6, 1.6], [.72, 3], [.5, 3.9], [.2, 4.2]], TONE.warm, 7, { surf:CARVED, smooth:false }); m.lathe(s * 16, h + 4.1, 168.75, [[.2, 0], [.42, .4], [.3, .95], [0, 1.15]], TONE.warm, 7, { surf:CARVED }); }
  }
  m.block(0, 53, 54, 166, 169, 169.3, 40.6, 41, TONE.pale, under);
  for (let i = -6; i <= 6; i++) m.block(i * 3, 51.6, 53, 166, 168.3, 169, 1, 1.2, TONE.pale, under);
  m.panel(arch(0, 1.6, 57, 60, 3), 168.4, TONE.blue, { surf:GLASS, glow:1.8 }); m.band(arch(0, 2.3, 56.5, 60, 3), arch(0, 1.6, 56.5, 60, 3), 168.8, .7, TONE.pale);
  m.ivy(-14, 54, 169.6, 8, 15); m.ivy(17, 36, 169.7, 5, 12);
}

// 寬階和平台。階石各有缺損
export function stairs(m) {
  const { half, top, steps, rise, run } = STAIR, r = m.random;
  m.faces([[[-half - 3, FLOOR, top], [half + 3, FLOOR, top], [half + 3, FLOOR, 168], [-half - 3, FLOOR, 168]], [[-11.5, FLOOR, 168], [11.5, FLOOR, 168], [11.5, FLOOR, 156], [-11.5, FLOOR, 156]]], TONE.pale, { surf:BLOCK });
  for (let i = 0; i < steps; i++) {
    const y1 = FLOOR - i * rise, z = top + i * run; let x = -half;
    while (x < half - .1) { const w = Math.min(half - x, m.spread(2.2, 4.6)), chip = r() < .10 ? .1 : 0, worn = .035 * Math.exp(-(((x + w / 2) / 6) ** 2)); m.block(x + w / 2, y1 - rise - .25, y1 - chip - worn, z - .1, z + run + m.spread(-.02, .03), z + run - .03, w - .03, w - .05, r() < .3 ? TONE.warm : TONE.pale, { surf:SLAB }); x += w; }
  }
  for (const s of [1, -1]) {
    m.block(s * (half + 1.6), .6, FLOOR + .5, 168, top + 9.4, top + 9.2, 3, 2.9, TONE.wall); m.block(s * (half + 1.6), FLOOR + .5, FLOOR + 1, 168, top + 9.5, top + 9.6, 3.3, 3.4, TONE.pale, under);
    brazier(m, s * (half + 1.6), FLOOR + 1, top + 7.4, 1.25);
  }
}
export function brazier(m, x, y, z, s = 1) {
  m.lathe(x, y, z, [[.75, 0], [.6, .25], [.26, .5], [.22, 1.2], [.5, 1.5], [.95, 1.9], [1.02, 2.15], [.86, 2.12], [0, 1.95]].map(p => p.map(v => v * s)), '#5b656e', 10, { surf:METAL, smooth:false });
}

// 守門石像：披甲的守衛，雙手按劍，高約 11 公尺。broken 為由腰部折斷的樣子
export function sentinel(m, x, y, z, turn, scale, broken = false) {
  const S = TONE.pale, c = { surf:CARVED };
  m.group(x, 0, z, turn, () => {
    const k = scale, w = 3.1 * k;
    m.block(0, .6, 4.2, -w - .7, w + .7, w + .6, w * 2 + 1.4, w * 2 + 1.2, TONE.dark); m.faces([[[w + .6, 4.2, -w - .7], [-w - .6, 4.2, -w - .7], [-w - .7, .6, -w - .7], [w + .7, .6, -w - .7]].reverse()], TONE.dark);
    m.box(0, 4.5, 0, w * 2 + 1.8, .6, w * 2 + 1.8, S, c); m.box(0, (4.8 + y) / 2, 0, w * 2, y - 4.8, w * 2, TONE.wall, { surf:BLOCK }); m.box(0, y - .1, 0, w * 2 + .7, .5, w * 2 + .7, S, c);
    const at = (h, rx, rz, fold, dz = 0) => a => [rx * k * sin(a) * (1 + fold * sin(a * 9 + h)), y + h * k, (rz * cos(a) * (1 + fold * sin(a * 9 + h)) + dz) * k];
    const skin = (rows, nu = 40, hex = S) => m.sheet(nu, rows.length - 1, (u, v) => { const i = Math.round(v * (rows.length - 1)), p = at(...rows[i])((u - .5) * TAU); return [...p, u * 9, p[1]]; }, hex, c);
    // 長袍、腰帶、胸甲
    skin([[0, 2.25, 1.85, .13], [1.6, 1.95, 1.6, .12], [3.4, 1.6, 1.3, .09], [5, 1.3, 1.0, .03], [5.3, 1.5, 1.15, 0]]);
    if (broken) {
      for (let i = 0; i < 9; i++) m.rubble(m.spread(-1, 1) * k, y + 5 * k, m.spread(-.7, .7) * k, m.spread(.5, 1.1) * k, S);
      return;
    }
    skin([[5.2, 1.5, 1.15, 0], [5.6, 1.3, 1.0, 0], [6.6, 1.55, 1.15, 0], [7.6, 1.75, 1.05, 0], [8.2, 1.3, .9, 0], [8.6, .6, .6, 0]], 20);
    m.box(0, y + 5.35 * k, 1.15 * k, 1 * k, .6 * k, .3 * k, TONE.warm, c);
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++) m.lathe(s * (1.75 + i * .16) * k, y + (7.95 - i * .42) * k, .05 * k, [[.92 - i * .1, -.5], [.8 - i * .1, -.05], [.42, .32], [0, .42]].map(p => p.map(v => v * k)), S, 9, { ...c, smooth:false, rz:-s * .5 });
      m.rod([s * 2.15 * k, y + 7.2 * k, .1 * k], [s * 1.95 * k, y + 5.6 * k, .85 * k], .95 * k, 1, S, { ...c, round:7, end:.85 }); m.rod([s * 1.95 * k, y + 5.6 * k, .85 * k], [s * .3 * k, y + 5.75 * k, 2.05 * k], .85 * k, 1, S, { ...c, round:7, end:.8 }); m.box(s * .26 * k, y + 5.7 * k, 2.1 * k, .55 * k, .75 * k, .75 * k, S, c);
    }
    // 劍
    m.box(0, y + 5.95 * k, 2.1 * k, .26 * k, 1.9 * k, .26 * k, TONE.warm, c); m.box(0, y + 4.95 * k, 2.1 * k, 2.5 * k, .32 * k, .42 * k, TONE.warm, c); m.lathe(0, y + 6.85 * k, 2.1 * k, [[.05, 0], [.34, .3], [.05, .62]].map(p => p.map(v => v * k)), TONE.warm, 8, c);
    m.faces([[[-.38, 4.8, 2.1], [0, 4.8, 2.3], [0, .3, 2.25], [-.3, .9, 2.1]].reverse(), [[0, 4.8, 2.3], [.38, 4.8, 2.1], [.3, .9, 2.1], [0, .3, 2.25]].reverse(), [[-.38, 4.8, 2.1], [0, 4.8, 1.9], [0, .3, 1.95], [-.3, .9, 2.1]], [[0, 4.8, 1.9], [.38, 4.8, 2.1], [.3, .9, 2.1], [0, .3, 1.95]]].map(q => q.map(([a, b, d]) => [a * k, y + b * k, d * k])), '#4c5a68', { surf:METAL });
    // 頭盔：面甲留一道光縫，頂有脊
    m.lathe(0, y + 8.4 * k, 0, [[.62, 0], [.82, .3], [.86, 1], [.7, 1.6], [.35, 2], [0, 2.1]].map(p => p.map(v => v * k)), S, 9, { ...c, smooth:false });
    m.box(0, y + 9.4 * k, .84 * k, 1.05 * k, .15 * k, .08 * k, TONE.blue, { surf:RUNE, glow:2 }); m.box(0, y + 9.05 * k, .86 * k, .14 * k, 1.1 * k, .16 * k, S, c); m.box(0, y + 10.2 * k, -.1 * k, .16 * k, 1.1 * k, 1.9 * k, S, c);
    // 披風
    m.sheet(16, 5, (u, v) => { const a = PI + (u - .5) * 2.4, q = 2.5 - 1 * v + .13 * sin(u * 26) * (1 - v * .7); return [q * sin(-a) * k * -1, y + (.3 + 7.5 * v) * k, q * .92 * cos(a) * k, u * 6, v * 7]; }, TONE.wall, c);
    m.ivy(1.2 * k, y + 1, 2.35 * k, 2 * k, 3.6 * k, { up:true, lean:-.6 });
  });
}
