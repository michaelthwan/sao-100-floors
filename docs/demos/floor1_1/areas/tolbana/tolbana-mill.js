// 托爾巴納的石身風車：白灰石塔、木造迴廊、紅瓦尖帽，配四片大帆。
import * as THREE from 'three';
import { spun, PAINT, PLASTER, STONE, TILE, WOOD, METAL, GLAZE, CLOTH, BLOCK, OAK, DARK, PALE, IRON, CREAM, GREY } from './tolbana-kit.js';
import { door, lamp, pane } from './tolbana-house.js';
import { lane } from '../../shared/villages/tolbana-plan.js';

const { sin, cos, PI, atan2, round, hypot } = Math;
// 塔身在高度 y 的半徑
export const girth = (M, y) => { const t = y / M.h; return M.r * (1 - .30 * t - .05 * sin(t * PI)); };
export const hub = M => ({ y:M.h + 1.15, out:girth(M, M.h) + 1.25 });
// 門朝最近的巷道，但避開帆的正面
export const doorway = M => { if (M.open) return PI; let best = 0, low = 1e9; for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2, d = lane(M.x + sin(a) * (M.r + 2), M.z + cos(a) * (M.r + 2)) + (cos(a - M.turn) > .75 ? 3 : 0); if (d < low) { low = d; best = a; } } return best; };

export function mill(m, M, random) {
  const { r, h } = M, turn = doorway(M), solids = [], lamps = [], gallery = h * .40, sides = 20, plaster = ['#f3ecdc', '#efe2c6', '#f5efe2'][M.id % 3];
  const ring = (y0, y1, hex, surf, steps) => { // 留出門洞的塔身
    const hole = M.open ? .68 / r : 0; m.sheet(sides, steps, (u, v) => { const y = y0 + (y1 - y0) * v, a = turn + (y0 < 2.2 ? hole + u * (PI * 2 - hole * 2) : u * PI * 2), k = girth(M, y); return [sin(a) * k, y, cos(a) * k, u * r * 6.28, y]; }, hex, { surf, extra:h + 2, tone:0 });
  };
  m.far(() => { ring(-.6, 2.2, '#b5a68c', STONE, 2); ring(2.2, 3.1, '#b5a68c', STONE, 1); ring(3.1, h, plaster, PLASTER, 6); });
  m.add(new THREE.CylinderGeometry(girth(M, 3.1) + .1, girth(M, 3) + .14, .24, sides), '#c9bb9c', { surf:PAINT, y:3.12 }); m.add(new THREE.CylinderGeometry(girth(M, h) + .28, girth(M, h) + .1, .5, sides), OAK, { surf:WOOD, y:h - .1 });
  m.group(0, 0, 0, turn, () => { door(m, 0, girth(M, 1) - .06, '#cfc1a4', ['#7a4a2c', '#4c6470', '#6d3b30'][M.id % 3], M.open); for (const [a, y] of [[0, h * .56], [2.1, 2], [-2.1, 2], [2.3, h * .58], [-2.2, h * .72], [1.2, h * .74], [-1, h * .36 + 3.6]]) m.group(0, 0, 0, a, () => pane(m, 0, y, .62, .9, girth(M, y) - .05, { stone:'#cfc1a4', lit:.9, random })); });
  // 迴廊
  const R = girth(M, gallery), O = R + 1.5; m.far(() => { m.sheet(24, 1, (u, v) => { const a = u * PI * 2, k = R - .1 + (O - R + .1) * v; return [sin(a) * k, gallery, cos(a) * k, u * 24, v]; }, PALE, { surf:WOOD }); m.sheet(24, 1, (u, v) => { const a = u * PI * 2; return [sin(a) * O, gallery - .22 + v * .24, cos(a) * O, u * 24, v]; }, OAK, { surf:WOOD }); });
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2, b = (i + 1) / 16 * PI * 2, q = O - .08; m.rod([sin(a) * q, gallery, cos(a) * q], [sin(a) * q, gallery + 1.02, cos(a) * q], .1, .1, OAK); m.rod([sin(a) * q, gallery + 1, cos(a) * q], [sin(b) * q, gallery + 1, cos(b) * q], .09, .09, OAK); m.rod([sin(a) * q, gallery + .55, cos(a) * q], [sin(b) * q, gallery + .55, cos(b) * q], .05, .05, PALE); m.rod([sin(a) * (O - .25), gallery - .1, cos(a) * (O - .25)], [sin(a) * (R + .05), gallery - 1.35, cos(a) * (R + .05)], .13, .13, DARK); }
  // 尖帽，朝向風
  const k = girth(M, h);
  m.group(0, 0, 0, M.turn, () => m.far(() => {
    spun(m, 0, h + .1, 0, [[k + .55, 0], [k + .22, .5], [k * .88, 1.7], [k * .55, 3.1], [k * .22, 4.2], [.05, 4.9]], M.cap, sides, { surf:TILE }); m.rod([0, h + 4.7, 0], [0, h + 6, 0], .06, .06, IRON, { surf:METAL }); m.add(new THREE.SphereGeometry(.16, 8, 6), '#d9a441', { surf:METAL, y:h + 5.3 });
    m.sheet(4, 1, (u, v) => [0, h + 5.55 + v * .4 * (1 - u), -.1 - u * 1, u, v], '#3f6f78', { surf:CLOTH, extra:.04 });
    // 翼軸和帽前的木屋
    m.box(0, h + 1.15, k * .72, 1.5, 1.7, k * .9, OAK, { along:1 }); for (const s of [1, -1]) m.sheet(1, 1, (u, v) => [s * (1 - v) * 1.05, h + 1.85 + v * .8, k * .2 + u * (k + .4), u * 3, v * 1.3], M.cap, { surf:TILE });
    m.add(new THREE.CylinderGeometry(.24, .28, 2.2, 10).rotateX(PI / 2), DARK, { surf:WOOD, y:h + 1.15, z:k + .55 });
    // 轉動風車帽的尾桿
    if (M.id % 2) for (const s of [1, -1]) m.rod([s * .9, h + .5, -k - .2], [s * .15, gallery + 1.3, -O - .4], .15, .15, OAK);
  }));
  // 塔邊的穀袋和磨石
  m.group(0, 0, 0, turn + .55, () => { m.add(new THREE.CylinderGeometry(.85, .85, .26, 18).rotateX(PI / 2 - .25), GREY, { surf:STONE, y:.8, z:r + .45 }); m.add(new THREE.CylinderGeometry(.14, .14, .28, 8).rotateX(PI / 2 - .25), '#4a4038', { surf:PAINT, y:.8, z:r + .455 }); });
  m.group(0, 0, 0, turn - .5, () => { for (const [x, y, z] of [[0, 0, .5], [.55, 0, .6], [.25, .42, .55], [-.5, 0, .7]]) sack(m, x, y, r + z, random); });
  lamps.push([sin(turn) * (r + 1.3) + M.x, cos(turn) * (r + 1.3) + M.z, 8, .9]);
  if (!M.open) solids.push({ kind:'drum', x:M.x, z:M.z, r:r + .05, y0:-.6, y1:h + 2 });
  else { const n = 22, gap = .72 / r; for (let i = 0; i < n; i++) { const a = turn + gap + (i + .5) / n * (PI * 2 - gap * 2); solids.push({ kind:'box', x:M.x + sin(a) * (r - .32), z:M.z + cos(a) * (r - .32), w:r * 2 * PI / n + .1, d:.5, turn:a, y0:-.6, y1:h }); } solids.push({ kind:'drum', x:M.x, z:M.z, r:girth(M, h), y0:3.35, y1:h + 2 }); }
  for (const s of [.55, -.5]) solids.push({ kind:'drum', x:M.x + sin(turn + s) * (r + .55), z:M.z + cos(turn + s) * (r + .55), r:.6, y0:-.5, y1:.9 });
  return { solids, lamps };
}
export function sack(m, x, y, z, random, hex = '#d8c49a') { m.add(new THREE.SphereGeometry(.3, 9, 7).scale(1, 1.05, .85), hex, { surf:CLOTH, smooth:true, tone:.16, x, y:y + .28, z, ry:random() * 3 }); m.add(new THREE.ConeGeometry(.12, .2, 7).rotateX(PI), hex, { surf:CLOTH, x, y:y + .64, z }); }

// 四片帆，直徑單位 1；實例按翼長放大。木格和半捲的帆布
export function sails(m) {
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2, c = cos(a), s = sin(a), p = (x, y, z = 0) => [x * c - y * s, x * s + y * c, z], bar = (x0, y0, x1, y1, w, h, hex, z = 0, z1 = z) => m.rod(p(x0, y0, z), p(x1, y1, z1), w, h, hex);
    m.far(() => { bar(0, 0, 0, 1, .035, .035, '#6a4c34'); m.sheet(2, 6, (u, v) => { const x = .02 + u * .18, y = .20 + v * .77; return [...p(x, y, .012 + .035 * u + .014 * sin(v * PI) * u), u * 2, v * 8]; }, '#ffffff', { surf:CLOTH, tone:0 }); });
    bar(.2, .19, .2, .975, .012, .014, OAK, .045); bar(-.075, .19, -.075, .975, .012, .014, OAK, -.01); for (let j = 0; j <= 9; j++) { const y = .19 + j * .087; bar(-.078, y, .205, y, .009, .010, OAK, -.012, .048); }
    m.fine(() => { bar(-.035, .19, -.035, .975, .006, .008, PALE, -.006); bar(.06, .19, .06, .975, .006, .008, PALE, .02); bar(.13, .19, .13, .975, .006, .008, PALE, .034); });
  }
  m.far(() => m.add(new THREE.CylinderGeometry(.05, .06, .11, 10).rotateX(PI / 2), '#4c3627', { surf:WOOD })); m.add(new THREE.ConeGeometry(.045, .07, 10).rotateX(PI / 2), IRON, { surf:METAL, z:.085 });
}
