// 入口大廳，36×50 公尺：兩列石柱、尖肋拱頂、藍火把，北端有石階和封住的門。室內材質不受天光。
import * as THREE from 'three';
import { BLOCK, CARVED, METAL, RUNE, TONE, arch } from './labyrinth-tools.js?v=2';
import { FLOOR, GATE } from './labyrinth-gate.js?v=2';

const { sin, cos, PI, abs } = Math, TAU = PI * 2;
export const HALL = { half:18, south:156, north:106, col:9, first:148.5, gap:8.5, count:4, torchX:7.2, torchY:FLOOR + 6.2, spring:20, aisle:17.4 };
export const LAND = FLOOR + 4, SEAL = { hw:4.4, spring:LAND + 7.5 };
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const under = { surf:CARVED, under:true };

export function hall(m, leaf = m) {
  const { half, south, north, col, first, gap, count, spring, aisle } = HALL, vault = arch(0, col, spring, spring, 8).slice(1, -1), top = spring + col * Math.SQRT2;
  const deep = south - north, midZ = (south + north) / 2;
  // 地面：中央走道深色石帶，兩側大石板
  for (let z = south - 1.25; z > 127.5; z -= 2.5) for (let x = -half + 1.5; x < half; x += 3) {
    const lane = abs(x) < 2.9, d = m.random() < .06 ? -.05 : 0; m.faces([[[x - 1.48, FLOOR + d, z + 1.23], [x + 1.48, FLOOR + d, z + 1.23], [x + 1.48, FLOOR + d, z - 1.23], [x - 1.48, FLOOR + d, z - 1.23]]], lane ? TONE.pale : m.random() < .4 ? TONE.deep : TONE.dark, { surf:CARVED, tone:.3 });
  }
  m.faces([[[-half, FLOOR - .06, south], [half, FLOOR - .06, south], [half, FLOOR - .06, north], [-half, FLOOR - .06, north]]], TONE.deep, { surf:CARVED, extra:.5 });
  // 走道兩旁的發光銘帶
  for (const s of [1, -1]) m.faces([[[s * 4.6 - .07, FLOOR + .015, south - 1], [s * 4.6 + .07, FLOOR + .015, south - 1], [s * 4.6 + .07, FLOOR + .015, 129], [s * 4.6 - .07, FLOOR + .015, 129]]], TONE.blue, { surf:RUNE, glow:1.2 });
  // 外牆：盲拱和壁柱
  for (const s of [1, -1]) m.group(0, 0, midZ, -s * PI / 2, () => {
    const bays = 6, w = deep / bays, holes = Array.from({ length:bays }, (_, i) => arch(-deep / 2 + w * (i + .5), 2.7, FLOOR + 1.6, FLOOR + 6.4, 5));
    m.pierced(rect(-deep / 2, FLOOR - .5, deep / 2, aisle), holes, -half + .6, .6, TONE.wall); m.panel(rect(-deep / 2, FLOOR - .5, deep / 2, aisle), -half, TONE.dark, { extra:.3 });
    for (let i = 0; i <= bays; i++) { const x = -deep / 2 + w * i; m.block(x, FLOOR, aisle, -half, -half + 1.5, -half + 1.5, 1.3, 1.3, TONE.pale, { surf:CARVED }); m.block(x, FLOOR + 8.8, FLOOR + 9.7, -half, -half + 1.7, -half + 2.3, 1.6, 2.2, TONE.pale, under); }
    m.block(0, FLOOR - .2, FLOOR + 1.1, -half, -half + 1.2, -half + .9, deep, deep, TONE.dark);
  });
  // 柱列之上的拱牆
  for (const s of [1, -1]) for (const e of [1, -1]) m.group(s * col, 0, midZ, e * PI / 2, () => {
    const zs = Array.from({ length:count + 1 }, (_, i) => first - gap * i), mids = zs.slice(1).map((z, i) => (z + zs[i]) / 2), at = z => e > 0 ? midZ - z : z - midZ;
    const open = mids.slice(0, count - 1).map(z => arch(at(z), 3.3, 13, 13.4, 5)).sort((a, b) => a[0][0] - b[0][0]);
    m.panel([[-deep / 2, 13], ...open.flat(), [deep / 2, 13], [deep / 2, spring + .2], [-deep / 2, spring + .2]], .75, TONE.wall, { extra:.06 });
    if (e > 0) for (const a of open) m.reveal(a, .75, 1.5, TONE.pale, { surf:CARVED, open:true });
  });
  // 石柱：八角柱身配四根小柱，柱頭外展
  for (const s of [1, -1]) for (let i = 0; i < count; i++) {
    const x = s * col, z = first - gap * i, d = (y0, y1, a, b, hex, sides = 8) => m.drum(x, y0, z, a, y1 - y0, hex, sides, b, { surf:CARVED });
    d(FLOOR - .1, FLOOR + .7, 1.7, 1.65, TONE.dark); d(FLOOR + .7, FLOOR + 1.3, 1.5, 1.15, TONE.pale); d(FLOOR + 1.3, 11.4, 1.02, .98, TONE.wall, 12); d(11.4, 12.6, 1, 1.75, TONE.pale); d(12.6, 13.1, 1.85, 1.85, TONE.pale);
    for (let j = 0; j < 4; j++) { const a = (j + .5) * PI / 2; m.drum(x + 1.05 * sin(a), FLOOR + 1.1, z + 1.05 * cos(a), .26, 5.2 + 5.1 - .1 - 5.1, TONE.pale, 6, .26, { surf:CARVED }); }
    // 火把架：由柱身伸向走道
    const tx = s * (HALL.torchX + .35); m.rod([x - s * .9, HALL.torchY - 1.5, z], [tx, HALL.torchY - .75, z], .14, .14, '#4a535c', { surf:METAL }); m.lathe(tx, HALL.torchY - .85, z, [[.08, 0], [.3, .3], [.38, .62], [.3, .6], [0, .5]], '#4a535c', 8, { surf:METAL, smooth:false });
    // 拱頂的橫肋落在柱上
    m.drum(s * (col - .62), 13.1, z, .42, spring - 13.1, TONE.pale, 6, .42, { surf:CARVED });
  }
  // 尖筒拱和肋
  for (let i = 1; i < vault.length; i++) { const [ax, ay] = vault[i - 1], [bx, by] = vault[i]; m.faces([[[ax, ay, south], [bx, by, south], [bx, by, north], [ax, ay, north]]], TONE.dark, { extra:.12 }); }
  const thin = vault.map(([x, y]) => [x * .92, spring + (y - spring) * .92]);
  for (let i = 0; i <= count; i++) m.group(0, 0, first - gap * i + .45, 0, () => m.band(vault, thin, 0, .9, TONE.pale));
  m.block(0, top - .9, top + .2, -south, 0, 0, .01, .01, TONE.pale); m.box(0, top - .35, midZ, .7, .6, deep, TONE.pale, { surf:CARVED });
  for (const s of [1, -1]) {
    m.faces([[[s * col, aisle, south], [s * half, aisle, south], [s * half, aisle, north], [s * col, aisle, north]]], TONE.dark, { extra:.3 });
    for (let i = 0; i < count; i++) m.box(s * (col + half) / 2, aisle - .4, first - gap * i, half - col, .8, .9, TONE.pale, { surf:CARVED });
    m.box(s * (col - .1), spring, midZ, .8, .7, deep, TONE.pale, { surf:CARVED });
  }
  // 南牆，門洞和正門相接
  const door = arch(0, GATE.hw, FLOOR - .5, GATE.spring, 9), outer = arch(0, GATE.hw + 1.1, FLOOR - .5, GATE.spring, 9);
  m.pierced([[-half, FLOOR - .6], [half, FLOOR - .6], [half, aisle], [col, aisle], ...vault.slice().reverse(), [-col, aisle], [-half, aisle]], [door], south, 0, TONE.wall); m.band(outer, door, south - .02, -.5, TONE.pale); m.band(outer, door, south - .5, 0, TONE.pale);
  // 北牆、石階和封印的門
  const seal = arch(0, SEAL.hw, LAND, SEAL.spring, 7);
  m.pierced([[-half, FLOOR - .6], [half, FLOOR - .6], [half, aisle], [col, aisle], ...vault.slice().reverse(), [-col, aisle], [-half, aisle]], [seal], north, 1.6, TONE.wall);
  for (let i = 0; i < 20; i++) m.block(0, FLOOR - .1, FLOOR + (i + 1) * .2, north, 127 - i * .5, 127 - i * .5 - .02, 15 - i * .02, 15 - i * .02, i % 5 === 4 ? TONE.warm : TONE.pale, { surf:CARVED });
  for (const s of [1, -1]) { m.block(s * 8.3, FLOOR - .1, LAND + .9, north, 118, 117.8, 1.8, 1.7, TONE.wall); m.block(s * 8.3, FLOOR - .1, FLOOR + 1.4, 117, 128.6, 128.4, 1.8, 1.7, TONE.wall); m.faces([[[s * 7.4, FLOOR + 1.4, 128.4], [s * 9.2, FLOOR + 1.4, 128.4], [s * 9.2, LAND + .9, 117.8], [s * 7.4, LAND + .9, 117.8]], [[s * 7.42, FLOOR, 128.4], [s * 7.42, FLOOR, 117.8], [s * 7.42, LAND + .9, 117.8], [s * 7.42, FLOOR + 1.4, 128.4]], [[s * 9.18, FLOOR, 128.4], [s * 9.18, FLOOR, 117.8], [s * 9.18, LAND + .9, 117.8], [s * 9.18, FLOOR + 1.4, 128.4]]], TONE.pale, { surf:CARVED }); }
  // 門：兩扇石門，刻有同心的迷宮紋
  leaf.panel(seal, north - 1, '#46525f', { surf:CARVED }); m.band(arch(0, SEAL.hw + 1.2, LAND, SEAL.spring, 7), seal, north + .5, .6, TONE.pale); m.band(arch(0, SEAL.hw + 2.2, LAND, SEAL.spring, 7), arch(0, SEAL.hw + 1.2, LAND, SEAL.spring, 7), north + .25, .3, TONE.warm);
  leaf.box(0, LAND + 6.6, north - .98, .16, 13.2, .08, TONE.deep, { surf:CARVED, extra:.9 });
  const cy = LAND + 6.4, seam = (r0, r1, a0, a1) => { const n = 14, p = r => Array.from({ length:n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * sin(a), cy + r * cos(a)]; }); leaf.band(p(r1), p(r0), north - .9, 0, TONE.blue, { surf:RUNE, glow:2.1 }); };
  [[.55, 0, TAU], [1.25, .5, 5.6], [1.95, 2.2, 7.9], [2.65, 3.9, 9.3], [3.35, 1.1, 6.9]].forEach(([r, a, b]) => seam(r, r + .11, a, b));
  for (const [r, a] of [[1.0, .5], [1.7, 2.2], [2.4, 3.9], [3.1, 1.1]]) leaf.box(r * sin(a), cy + r * cos(a), north - .9, .11, .72, .04, TONE.blue, { surf:RUNE, glow:2.1, rz:-a });
  // 門前橫著兩條鐵鏈
  for (const s of [1, -1]) for (let i = 0; i < 27; i++) { const t = i / 26, x = -4.7 * s + 9.4 * s * t, y = LAND + 3 + 7 * t - 1.1 * sin(t * PI); leaf.add(new THREE.TorusGeometry(.25, .07, 4, 8).scale(1.25, .8, 1), '#3f4851', { surf:METAL, x, y, z:north + .32, rz:s * .62, rx:i % 2 ? PI / 2 : 0 }); }
  // 名牌
  m.box(0, LAND + 16.3, north + .5, 11, 2.3, .7, TONE.warm, { surf:CARVED }); m.box(0, LAND + 16.3, north + .87, 10.4, 1.75, .06, '#33404d', { surf:CARVED });
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; m.rubble(s * m.spread(12, 17), FLOOR, m.spread(108, 152), m.spread(.25, .95), TONE.wall); }
}

export function plate(kit) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 160;
  g.font = '700 104px "Noto Serif TC","Microsoft JhengHei","PingFang TC",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d9efff'; g.shadowColor = '#4fb0ff'; g.shadowBlur = 18; g.fillText('迷宮區　第 1 層', 512, 84);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.5625), new THREE.MeshBasicMaterial({ map, transparent:true, depthWrite:false }));
  mesh.position.set(0, LAND + 16.3, HALL.north + .93); mesh.name = 'labyrinth-plate'; return mesh;
}
export { cos };
