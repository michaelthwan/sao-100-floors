// 遠景：全鎮合併為一個網格，只保留輪廓、屋頂和燈窗。
import * as THREE from 'three';
import { maker, PAINT, PLASTER, STONE, GLAZE, WOOD, BLOCK, CREAM } from './tolbana-kit.js?v=11';
import { BRIDGE, DECKS, GATES, HOUSES, LANES, MILLS, SQUARE, STAGE, SPOTS, edge } from './tolbana-plan.js?v=10';
import { rampart } from './tolbana-wall.js?v=11';
import { size } from './tolbana-house.js?v=11';
import { doorway, girth } from './tolbana-mill.js?v=11';
const { sin, cos, PI, max } = Math;

export function distant(kit, g) {
  const m = maker(kit.randomizer(71)), dull = hex => '#' + new THREE.Color(hex).multiplyScalar(.80).getHexString();
  for (const D of DECKS) { rampart(m, g, D, .5, 2, dull(CREAM)); const n = D.n / 2; m.sheet(n, 1, (u, v) => { const e = edge(D, u, -.1); return [D.x + (e[0] - D.x) * v, .28, D.z + (e[1] - D.z) * v, u, v]; }, '#7d9142', { surf:PAINT, smooth:true, tone:0 }); m.sheet(n, 1, (u, v) => { const e = edge(D, u, -.3); return [e[0], v * 1.1, e[1], u * 400, v]; }, dull(CREAM), { surf:PAINT, tone:0 }); }
  for (const [line, w] of LANES) m.sheet(line.length - 1, 1, (u, v) => { const i = Math.round(u * (line.length - 1)), [x, z] = line[i], a = line[max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = (v - .5) * 2 * w; return [x - (b[1] - a[1]) / l * s, .5, z + (b[0] - a[0]) / l * s, u, v]; }, '#a59479', { surf:PAINT, tone:0 });
  m.add(new THREE.CircleGeometry(SQUARE.r, 20).rotateX(-PI / 2), '#b5a288', { x:SQUARE.x, y:.6, z:SQUARE.z }); m.add(new THREE.CylinderGeometry(4.2, 4.4, 1.2, 8), dull(CREAM), { x:SQUARE.x, y:.6, z:SQUARE.z }); m.add(new THREE.CylinderGeometry(.4, .8, 4, 6), dull(CREAM), { x:SQUARE.x, y:3, z:SQUARE.z });
  const gabled = (w, d, H, rise, wall, tile, stone, up, ridge) => {
    m.box(0, 1.3, 0, w, 3.4, d, stone, { surf:PAINT, tone:0 }); if (up) m.box(0, (H + 2.9) / 2, 0, w + .3, H - 2.9, d + .6, dull(wall), { surf:PAINT, tone:0 });
    m.group(0, 0, 0, ridge === 'x' ? 0 : PI / 2, () => { const L = (ridge === 'x' ? w : d) / 2 + .6, Z = (ridge === 'x' ? d : w) / 2 + .9, low = H - .45, top = H + rise; for (const s of [1, -1]) { m.sheet(1, 2, (u, v) => [(u * 2 - 1) * (L - (v > .9 ? .8 : 0)), low + (top - low) * (v - .3 * v * (1 - v)) + .17, s * Z * (1 - v), u, v], tile, { surf:PAINT, tone:0 }); m.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([s * (L - .65), H, -Z + .9, s * (L - .65), H, Z - .9, s * (L - .65), top - .5, 0], 3)), dull(wall), { surf:PAINT, tone:0 }); } });
    for (const s of [1, -1]) for (let i = 0; i < 2; i++) m.add(new THREE.PlaneGeometry(1, 1.1), '#3a444a', { surf:GLAZE, glow:-1.4, x:(i - .5) * w * .5, y:up ? H - 1 : 1.7, z:s * (d / 2 + (up ? .36 : .06)), ry:s > 0 ? 0 : PI });
  };
  for (const h of HOUSES) { const { H, rise } = size(h); m.group(h.x, 0, h.z, h.turn, () => { gabled(h.w, h.d, H, rise, h.wall, dull(h.tile), dull(h.stone), h.up, h.ridge); if (h.turret) { m.add(new THREE.CylinderGeometry(1.75, 1.8, H + 2, 8), dull(h.wall), { x:h.turret * (h.w / 2 + .2), y:H / 2 + .7, z:h.d / 2 }); m.add(new THREE.ConeGeometry(2.1, 5.3, 8), dull(h.tile), { x:h.turret * (h.w / 2 + .2), y:H + 4.2, z:h.d / 2 }); } }); }
  for (const M of MILLS) { const a = doorway(M); m.add(new THREE.CylinderGeometry(girth(M, 3), M.r, 3.6, 12), dull('#b5a68c'), { x:M.x, y:1.3, z:M.z }); m.add(new THREE.CylinderGeometry(girth(M, M.h), girth(M, 3), M.h - 3, 12), dull('#f3ecdc'), { x:M.x, y:(M.h + 3) / 2, z:M.z, smooth:true }); m.add(new THREE.CylinderGeometry(girth(M, M.h * .4) + 1.5, girth(M, M.h * .4) + 1.4, .3, 12), '#6b4c33', { x:M.x, y:M.h * .4, z:M.z }); m.add(new THREE.ConeGeometry(girth(M, M.h) + .5, 4.9, 12), dull(M.cap), { x:M.x, y:M.h + 2.5, z:M.z }); for (const [q, y] of [[0, .56], [2.2, .7], [-2.2, .6]]) m.add(new THREE.PlaneGeometry(.8, 1.1), '#3a444a', { surf:GLAZE, glow:-1.6, x:M.x + sin(a + q) * (girth(M, M.h * y) + .06), y:M.h * y, z:M.z + cos(a + q) * (girth(M, M.h * y) + .06), ry:a + q }); }
  { const S = STAGE; m.sheet(14, 4, (u, v) => { const a = u * PI, p = [[S.inner, 0], [S.outer - S.rim, S.top], [S.outer, S.top + .7], [S.outer, 0], [S.outer, -.5]][Math.round(v * 4)]; return [S.x + cos(a) * p[0], p[1], S.z + sin(a) * p[0], u, v]; }, dull('#c6b797'), { surf:PAINT, tone:0 }); m.box(S.x, .45, S.z - 6.9, 19, .9, 6.6, dull('#d0c3a5'), { surf:PAINT, tone:0 }); for (let i = 0; i < 8; i++) m.box(S.x - 8.4 + i * 2.4, 3, S.z - 9.2, .8, i % 3 ? 6 : 4, .8, dull('#d8ccb0'), { surf:PAINT, tone:0 }); }
  for (const G of GATES) m.group(G.x, 0, G.z, G.turn, () => { if (G.id === 'main') m.group(0, 0, 0, 0, () => { for (const s of [1, -1]) m.box(s * 3.9, 2, 0, 2.4, 9, 4.6, dull(CREAM), { surf:PAINT, tone:0 }); m.group(0, 5.6, 0, 0, () => gabled(9.7, 4.4, 3.4, 3.5, '#efdfba', dull('#dc6535'), dull('#efdfba'), 0, 'x')); }); else for (const s of [1, -1]) { m.add(new THREE.CylinderGeometry(1.7, 1.8, 9.5, 8), dull(CREAM), { x:s * 3.7, y:1.7, tone:0 }); m.add(new THREE.ConeGeometry(2.2, 4.4, 8), dull('#d2612f'), { x:s * 3.7, y:8.6 }); } });
  m.box((BRIDGE.x0 + BRIDGE.x1) / 2, -.7, BRIDGE.z, BRIDGE.x1 - BRIDGE.x0, .3, 2.6, '#80634a', { tone:0 });
  for (const t of SPOTS.trees) m.add(new THREE.IcosahedronGeometry(2.5 * t.s, 1).scale(1, 1.1, 1), '#4f7d2f', { surf:PAINT, x:t.x, y:4 * t.s, z:t.z, tone:.25 });
  return m.finish();
}
