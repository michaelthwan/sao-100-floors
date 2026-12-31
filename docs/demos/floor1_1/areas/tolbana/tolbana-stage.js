// 圓形劇場：半圓形石階、舞台和殘柱。北面為舞台，觀眾可望見迷宮塔。
import * as THREE from 'three';
import { spun, PAINT, STONE, WOOD, METAL, CLOTH, BLOCK, CREAM, GREY, IRON } from './tolbana-kit.js';
import { STAGE } from '../../shared/villages/tolbana-plan.js';
import { leaf } from '../../shared/villages/horunka-house.js';
const { sin, cos, PI, hypot, atan2, round, max } = Math, PALE = '#d8ccb0', WARM = '#c6b797';

function column(m, x, z, y, h, random, broken) {
  m.box(x, y + .14, z, 1.15, .28, 1.15, PALE, { surf:STONE }); m.lathe(x, y + .28, z, [[.56, 0], [.6, .08], [.5, .2], [.48, .26]], PALE, 14, { surf:PAINT });
  // 柱身有凹槽；斷面高低不一
  const N = 24, top = i => h - (broken ? .55 * (.5 + .5 * sin(i / N * PI * 2 + x)) + .16 * ((i * 7) % 3) : 0);
  m.sheet(N, 5, (u, v) => { const i = round(u * N), a = u * PI * 2, r = (.46 - .07 * v) * (i % 2 ? 1 : .92); return [x + sin(a) * r, y + .5 + v * (top(i % N) - .5), z + cos(a) * r, u * 3, v * h]; }, PALE, { surf:STONE, smooth:false });
  if (broken) m.sheet(N, 1, (u, v) => { const i = round(u * N), a = u * PI * 2, r = .39 * v; return [x + sin(a) * r, y + (v ? top(i % N) : h - .5), z + cos(a) * r, u, v]; }, '#bcae90', { surf:STONE });
  else { m.lathe(x, y + h, z, [[.39, 0], [.44, .1], [.42, .16], [.62, .42], [.62, .5]], PALE, 14, { surf:PAINT }); m.box(x, y + h + .6, z, 1.3, .2, 1.3, PALE, { surf:STONE }); }
}
export function theatre(m, random) {
  const { x:X, z:Z, inner, row, rows, step, outer, top, rim } = STAGE, solids = [], lamps = [], block = (x, z, w, d, turn, y0, y1) => solids.push({ kind:'box', x:X + x, z:Z + z, w, d, turn, y0, y1 });
  m.group(X, 0, Z, 0, () => m.far(() => {
    // 石階的剖面：每級有突出的邊
    const line = [[inner, -.1]]; for (let i = 0; i < rows; i++) { const r = inner + i * row, y = (i + 1) * step; line.push([r + .05, y - .13], [r - .03, y - .12], [r - .03, y]); } line.push([outer, top], [outer, -.6]);
    const run = [0]; for (let i = 1; i < line.length; i++) run.push(run[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const n = line.length - 1; for (let q = 0; q < 4; q++) m.sheet(12, n, (u, v) => { const i = round(v * n), a = (q + u) / 4 * PI; return [cos(a) * line[i][0], line[i][1], sin(a) * line[i][0], (q + u) * 9, run[i]]; }, WARM, { surf:BLOCK, smooth:false });
    // 兩端的側牆
    for (const s of [1, -1]) for (let i = 0; i < rows; i++) { const r = inner + i * row, w = i === rows - 1 ? row + rim : row; m.box(s * (r + w / 2), (i + 1) * step / 2 - .1, -.3, w, (i + 1) * step + .25, .62, i % 2 ? CREAM : WARM, { surf:STONE }); }
    // 五條通道，每級再分一半
    for (let k = 0; k < 5; k++) { const a = PI * (.08 + k * .21); for (let i = 0; i < rows; i++) { const r = inner + i * row - .28, x = cos(a) * r, z = sin(a) * r; m.box(x, (i + .5) * step - .06, z, 1.25, step - .1, .56, PALE, { surf:STONE, ry:PI / 2 - a }); block(x, z, 1.25, .56, PI / 2 - a, 0, (i + .5) * step); } }
    for (let i = 0; i < rows; i++) { const r = inner + (i + .5) * row, c = 12 + i, last = i === rows - 1, d = last ? row + rim : row, q = last ? r + rim / 2 : r; for (let j = 0; j < c; j++) { const a = (j + .5) / c * PI; block(cos(a) * q, sin(a) * q, (q + d / 2) * PI / c + .06, d, PI / 2 - a, -.5, (i + 1) * step); } }
    // 舞池地面：兩圈石環
    m.sheet(40, 1, (u, v) => { const a = u * PI * 2, r = 2.3 + v * .5; return [cos(a) * r, .085, sin(a) * r, u * 16, v * .46]; }, '#a4583a', { surf:BLOCK }); m.add(new THREE.CylinderGeometry(1.1, 1.1, .1, 8), PALE, { surf:STONE, y:.05 });
    // 頂圈的矮牆和殘柱，南面留出樓梯口
    const c = 26; for (let j = 0; j < c; j++) { const a = (j + .5) / c * PI, r = outer - .25; if (Math.abs(a - PI / 2) < .17) continue; const h = .75 + .25 * sin(j * 2.3); m.box(cos(a) * r, top + h / 2, sin(a) * r, r * PI / c + .02, h, .5, j % 2 ? CREAM : PALE, { surf:STONE, ry:PI / 2 - a }); block(cos(a) * r, sin(a) * r, r * PI / c + .05, .5, PI / 2 - a, top - .2, top + 1.05); }
    [.35, .62, .95, 2.2, 2.52, 2.82].forEach((a, i) => { const r = outer - 1; column(m, cos(a) * r, sin(a) * r, top, [2.3, 4.1, 1.5, 3.2, 4.4, 1.9][i], random, true); solids.push({ kind:'drum', x:X + cos(a) * r, z:Z + sin(a) * r, r:.55, y0:top - .1, y1:top + 4 }); });
    // 背面的樓梯和扶壁
    const len = 5.2; for (let i = 0; i < 16; i++) m.box(0, (16 - i) * top / 32 - .1, outer + (i + .5) * len / 16, 3.6, (16 - i) * top / 16 + .2, len / 16 + .02, i % 2 ? CREAM : PALE, { surf:STONE, tone:.1 }); solids.push({ kind:'ramp', x:X, z:Z + outer + len / 2, w:3.6, d:len + .1, turn:0, y0:0, y1:top });
    for (const s of [1, -1]) { m.rod([s * 1.95, top + .5, outer], [s * 1.95, .4, outer + len], .36, .9, CREAM, { surf:STONE }); m.box(s * 1.95, .6, outer + len + .1, .6, 1.4, .6, PALE, { surf:STONE }); block(s * 1.95, outer + len / 2, .36, len, 0, -.5, 1.8); }
    for (let j = 0; j < 9; j++) { const a = PI * (.06 + j * .11); if (Math.abs(a - PI / 2) < .2) continue; m.box(cos(a) * (outer + .2), top * .42, sin(a) * (outer + .2), 1, top * .92, .8, CREAM, { surf:STONE, ry:PI / 2 - a }); }

    // ---- 舞台
    const sz = -6.9, w = 19, d = 6.6, h = .9; m.box(0, h / 2 - .2, sz, w, h + .4, d, WARM, { surf:STONE, tone:0 }); for (let i = 0; i < 11; i++) for (let j = 0; j < 4; j++) m.box(-w / 2 + (i + .5) * w / 11, h + .03 - ((i * 5 + j * 3) % 7 === 0 ? .03 : 0), sz - d / 2 + (j + .5) * d / 4, w / 11 - .04, .1, d / 4 - .04, (i + j) % 3 ? PALE : CREAM, { surf:STONE, tone:.14 });
    block(0, sz, w, d, 0, -.5, h + .07); for (const s of [-5, 0, 5]) for (let i = 0; i < 2; i++) { m.box(s, .15 + i * .3, sz + d / 2 + .9 - i * .42, 2.6, .32 + i * .02, .5, PALE, { surf:STONE }); block(s, sz + d / 2 + .9 - i * .42, 2.6, .5, 0, 0, .31 + i * .3); }
    const tall = [2.6, 5.2, 5.2, 5.2, 3.4, 1.6, 5.2, 5.2], cx = i => -8.4 + i * 2.4; tall.forEach((t, i) => { column(m, cx(i), sz - d / 2 + 1, h, t, random, t < 5); solids.push({ kind:'drum', x:X + cx(i), z:Z + sz - d / 2 + 1, r:.55, y0:0, y1:h + t }); });
    for (const [a, b] of [[1, 3], [6, 7]]) { const y = h + 5.95, l = cx(b) - cx(a) + 1.5; m.box((cx(a) + cx(b)) / 2, y + .2, sz - d / 2 + 1, l, .6, 1, PALE, { surf:STONE }); m.box((cx(a) + cx(b)) / 2, y + .62, sz - d / 2 + 1, l + .4, .26, 1.35, CREAM, { surf:STONE }); }
    // 倒下的柱段
    for (const [x, z, ry, l] of [[-12.6, -8, .5, 2.2], [-11.8, -4.6, 1.2, 1.2], [12.4, -5.8, -.4, 1.8]]) { m.add(new THREE.CylinderGeometry(.42, .45, l, 14).rotateX(PI / 2), PALE, { surf:STONE, x, y:.36, z, ry }); block(x, z, .9, l, ry, -.5, .8); }
    // 舞台兩旁的火盆和旗
    for (const s of [1, -1]) { const x = s * 8.2, z = sz + 2.4; m.drum(x, h, z, .22, 1, IRON, 8, .1, { surf:METAL }); m.lathe(x, h + 1, z, [[.08, 0], [.4, .2], [.46, .36]], IRON, 10, { surf:METAL }); m.add(new THREE.IcosahedronGeometry(.3, 1).scale(1, .7, 1), '#ff9a3c', { surf:PAINT, glow:-4, x, y:h + 1.34, z }); solids.push({ kind:'drum', x:X + x, z:Z + z, r:.4, y0:0, y1:h + 1.3 }); lamps.push([X + x, Z + z, 11, 1]); }
    // 石縫的草
    m.fine(() => { for (let i = 0; i < 90; i++) { const a = random() * PI, k = Math.floor(random() * rows), r = inner + k * row + row - .06, y = (k + 1) * step; for (let j = 0; j < 3; j++) leaf(m, cos(a) * r, y, sin(a) * r, .16 + random() * .18, .05, random() * 6.3, 1.1, '#7ba043'); } });
  }));
  return { solids, lamps };
}
