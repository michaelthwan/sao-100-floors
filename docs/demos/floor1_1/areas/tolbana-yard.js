// 廣場噴水池、市集、菜圃、晾衣繩、手推車、水井、路燈、樹和雜物。
import * as THREE from 'three';
import { spun, PAINT, PLASTER, STONE, TILE, WOOD, METAL, GLAZE, CLOTH, LEAF, SOIL, BLOCK, OAK, DARK, PALE, IRON, CREAM, GREY, ROPE, GOLD } from './tolbana-kit.js?v=1';
import { LANES, SPOTS, SQUARE, STALLS, YARD, lane, open } from './tolbana-plan.js?v=1';
import { lamp } from './tolbana-house.js?v=1';
import { sack } from './tolbana-mill.js?v=1';
import { flowers, leaf, woodpile } from './horunka-house.js?v=1';
const { sin, cos, PI, hypot, floor, abs, max, atan2 } = Math, WATER = '#3b8896', FOAM = '#d3ecef';

// pick 按位置選擇網格區塊
export function yard(pick, random, tufts) {
  const solids = [], lamps = [], clumps = [], any = a => a[floor(random() * a.length)];
  const box = (x, z, w, d, turn, y1, y0 = -.5) => solids.push({ kind:'box', x, z, w, d, turn, y0, y1 }), drum = (x, z, r, y1) => solids.push({ kind:'drum', x, z, r, y0:-.5, y1 });
  const barrel = (m, x, z, r = .32) => { m.lathe(x, 0, z, [[r * .82, 0], [r, .3], [r, .54], [r * .84, .88], [.01, .86]], '#7c5735', 10, { surf:WOOD }); for (const y of [.16, .7]) m.add(new THREE.CylinderGeometry(r * .97, r * .95, .05, 10, 1, true), IRON, { surf:METAL, x, y, z }); drum(x, z, r, .9); };
  const APPLE = ['#c23b2c', '#e09a3a', '#a9b84a'], ROOT = ['#d9803a', '#b98f5e', '#dccb94'];
  const crate = (m, x, y, z, ry, fill) => m.group(x, y, z, ry, () => { m.box(0, .15, 0, .66, .3, .46, PALE, { along:0 }); m.fine(() => { for (let i = 0; i < 12; i++) m.add(new THREE.IcosahedronGeometry(.075, 0), any(fill), { tone:.25, x:-.24 + (i % 4) * .16, y:.32 + random() * .03, z:-.14 + floor(i / 4) * .14 }); }); m.box(0, .3, 0, .56, .04, .36, fill[0], { surf:PAINT }); });

  // ---- 噴水池：八角石池、兩層水盤，頂上是銅製的小風車
  {
    const { x, z } = SQUARE, m = pick(x, z);
    m.group(x, 0, z, PI / 8, () => m.far(() => {
      for (const [r, y, h, c] of [[5.3, 0, .18, '#b9aa8c'], [4.8, .18, .16, CREAM]]) { spun(m, 0, y - .02, 0, [[r + .06, 0], [r, h]], c, 8, { surf:BLOCK, smooth:false }); m.add(new THREE.CircleGeometry(r, 8).rotateX(-PI / 2), c, { surf:STONE, y:y + h - .02 }); }
      // 石縫沿每面池壁水平排列
      spun(m, 0, .3, 0, [[4.35, 0], [4.25, .8]], CREAM, 8, { surf:BLOCK, smooth:false }); spun(m, 0, .3, 0, [[3.75, 0], [3.75, .8]], '#9b9079', 8, { surf:BLOCK, smooth:false });
      for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * PI * 2; m.box(sin(a) * 3.78, 1.13, cos(a) * 3.78, 3.34, .16, .66, '#d3c6a8', { surf:PAINT, ry:a }); const b = i / 8 * PI * 2; m.box(sin(b) * 4.2, .72, cos(b) * 4.2, .52, .96, .52, '#cbbd9d', { surf:STONE, ry:b }); m.add(new THREE.SphereGeometry(.24, 10, 7), '#d3c6a8', { x:sin(b) * 4.12, y:1.4, z:cos(b) * 4.12, smooth:true }); }
      m.add(new THREE.CircleGeometry(3.8, 8).rotateX(-PI / 2).rotateY(0), WATER, { surf:GLAZE, y:.92 });
      spun(m, 0, .3, 0, [[1, 0], [.95, .5], [.6, .7], [.42, 1.2], [.5, 1.55], [1.9, 2.0], [2.05, 2.2], [1.9, 2.22], [.4, 2.12]], '#c9bb9c', 16, { surf:STONE }); m.add(new THREE.CircleGeometry(1.86, 16).rotateX(-PI / 2), WATER, { surf:GLAZE, y:2.47 });
      spun(m, 0, 2.4, 0, [[.34, 0], [.26, .8], [.34, 1.05], [.95, 1.35], [1.02, 1.5], [.9, 1.5], [.2, 1.42]], '#c9bb9c', 14, { surf:STONE }); m.add(new THREE.CircleGeometry(.9, 14).rotateX(-PI / 2), WATER, { surf:GLAZE, y:3.87 });
      m.lathe(0, 3.8, 0, [[.16, 0], [.1, .7], [.2, .85], [.06, 1]], '#a8803c', 10, { surf:METAL }); m.group(0, 5, 0, -PI / 8, () => { for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; m.sheet(1, 1, (u, v) => [sin(a + u * .42) * (.08 + v * .62), cos(a + u * .42) * (.08 + v * .62), .08 * u, u, v], GOLD, { surf:METAL }); } m.add(new THREE.SphereGeometry(.1, 8, 6), GOLD, { surf:METAL, z:.04 }); });
      // 水柱，由盤邊落下
      for (const [n, r0, y0, r1, y1, w] of [[8, 1.98, 2.5, 2.75, .94, .16], [6, 1, 3.88, 1.5, 2.48, .10]]) for (let i = 0; i < n; i++) { const a = (i + .5) / n * PI * 2; m.sheet(2, 6, (u, v) => { const r = r0 + (r1 - r0) * v, y = y0 + (y1 - y0) * v * v, k = (u - .5) * w * (1 + v * .8); return [sin(a) * r + cos(a) * k, y, cos(a) * r - sin(a) * k, u, v]; }, FOAM, { surf:CLOTH, extra:.018 }); m.add(new THREE.CircleGeometry(w * 1.9, 9).rotateX(-PI / 2), FOAM, { x:sin(a) * r1, y:y1 + .015, z:cos(a) * r1 }); }
    }));
    drum(x, z, 4.45, 1.2); lamps.push([x, z, 15, .45]);
    for (let i = 0; i < 6; i++) { const a = .85 + i * PI / 3, px = x + sin(a) * 7.4, pz = z + cos(a) * 7.4, k = pick(px, pz); k.group(px, 0, pz, a, () => { k.beam(0, .47, 0, 2, .1, .46, PALE); for (const s of [1, -1]) k.box(s * .75, .21, 0, .2, .45, .42, CREAM, { surf:STONE }); }); box(px, pz, 2, .46, a, .52); }
  }
  // 東面小廣場的水井和市井
  const well = (x, z, big = 1) => { const m = pick(x, z); m.group(x, 0, z, .3, () => {
    spun(m, 0, -.02, 0, [[1.08, 0], [1, .97]], CREAM, 12, { surf:BLOCK }); m.add(new THREE.CylinderGeometry(.74, .74, .9, 12, 1, true), '#5c564c', { surf:STONE, y:.5 }); m.add(new THREE.CircleGeometry(.74, 12).rotateX(-PI / 2), '#1d3c46', { surf:GLAZE, y:.4 }); m.add(new THREE.TorusGeometry(.9, .13, 4, 12).rotateX(PI / 2), '#d3c6a8', { y:.97 });
    for (const s of [1, -1]) m.box(s * 1.05, 1.4, 0, .18, 2.8, .18, OAK); m.add(new THREE.CylinderGeometry(.1, .1, 2, 8), PALE, { surf:WOOD, rz:PI / 2, y:2 }); m.rod([0, 1.95, .1], [0, 1.15, .1], .03, .03, ROPE); m.lathe(0, .9, .1, [[.01, 0], [.14, .01], [.18, .28]], PALE, 9, { surf:WOOD });
    spun(m, 0, 2.65, 0, [[1.75, 0], [1.2, .45], [.05, 1.7]], '#d2612f', 8, { surf:TILE }); });
    drum(x, z, 1.1, 1.05); };
  well(YARD.x, YARD.z); for (const p of SPOTS.wells) well(p.x, p.z);

  // ---- 市集攤位
  for (const S of STALLS) { const m = pick(S.x, S.z); m.group(S.x, 0, S.z, S.turn, () => {
    for (const s of [1, -1]) for (const e of [1, -1]) m.box(s * 1.45, (e > 0 ? 2.25 : 2.7) / 2, e * .85, .11, e > 0 ? 2.25 : 2.7, .11, OAK); const n = 8;
    for (let i = 0; i < n; i++) { const a = -1.7 + i * 3.4 / n, hex = i % 2 ? '#f2e8d2' : S.hex; m.far(() => m.sheet(1, 4, (u, v) => { const zz = 1.25 - v * 2.4; return [a + u * 3.4 / n, 2.2 + v * .62 - .10 * sin(v * PI), zz, u, v * 2]; }, hex, { surf:CLOTH, extra:.006 })); m.box(a + 1.7 / n, 2.08, 1.26, 3.4 / n, .24, .02, hex, { surf:CLOTH, tone:0 }); }
    m.box(0, .84, .35, 2.9, .08, 1.2, PALE, { along:0 }); m.box(0, .42, .9, 2.8, .78, .06, OAK, { along:0 }); m.box(0, 1.35, -.72, 2.8, .06, .4, PALE);
    if (S.goods === 'fruit') for (let i = 0; i < 4; i++) crate(m, -1.05 + i * .7, .88, .5, 0, i % 2 ? ROOT : APPLE);
    else if (S.goods === 'cloth') { for (let i = 0; i < 6; i++) m.box(-1.1 + i * .44, 1, .4, .36, .22 + (i % 3) * .08, .7, any(['#a8483a', '#4b6f86', '#d9b45a', '#6f8a5a', '#8a5a7c']), { surf:CLOTH, tone:.1 }); for (let i = 0; i < 3; i++) m.sheet(4, 3, (u, v) => [-.95 + i * .95 + (u - .5) * .75, 1.45 + v * .95, -.8 + .05 * sin(u * 14), u, v], any(['#b85a40', '#547f8a', '#e0c078']), { surf:CLOTH, extra:.01 }); }
    else if (S.goods === 'pots') for (let i = 0; i < 9; i++) { const k = .7 + random() * .6; m.lathe(-1.15 + (i % 5) * .56, i < 5 ? .88 : 1.38, i < 5 ? .45 : -.72, [[.1 * k, 0], [.19 * k, .14 * k], [.17 * k, .28 * k], [.09 * k, .36 * k], [.12 * k, .42 * k]], any(['#b8623c', '#5f8690', '#d8c090', '#8a4a34']), 9); }
    else for (let i = 0; i < 12; i++) m.add(new THREE.SphereGeometry(.13, 7, 5).scale(1.5, .7, .9), any(['#c98a45', '#b8763a', '#dba75e']), { smooth:true, x:-1.15 + (i % 6) * .46, y:.96, z:.25 + floor(i / 6) * .42, ry:random() });
    lamp(m, 1.2, 1.95, .95); });
    box(S.x, S.z, 3.1, 1.9, S.turn, 1.2); lamps.push([S.x + sin(S.turn), S.z + cos(S.turn), 6, .7]); const c = cos(S.turn), s = sin(S.turn); barrel(m, S.x + c * 2.05 - s * .3, S.z - s * 2.05 - c * .3); m.group(S.x, 0, S.z, S.turn, () => { sack(m, -2, 0, -.2, random); }); }

  // ---- 菜圃：木籬和菜畦
  for (const p of SPOTS.plots) { const m = pick(p.x, p.z), W = p.w / 2, D = p.d / 2, green = any([['#5c8f34', .32], ['#7fa743', .26], ['#3f7a3a', .4]]); m.group(p.x, 0, p.z, p.turn, () => {
    for (let r = 0; r < 4; r++) { const zz = -D + .75 + r * (p.d - 1.5) / 3; m.sheet(6, 4, (u, v) => { const a = v * PI; return [-W + .5 + u * (p.w - 1), .02 + sin(a) * .17, zz - cos(a) * .36, u * 6, v]; }, '#5b4027', { surf:SOIL }); for (let i = 0; i < 11; i++) { const x = -W + .75 + i * (p.w - 1.5) / 10; for (let k = 0; k < 4; k++) leaf(m, x, .15, zz, green[1] * (.8 + random() * .5), green[1] * .5, k * 1.57 + random(), .75, green[0], { extra:.006 }); if (r === 1) m.add(new THREE.IcosahedronGeometry(.1, 0), any(['#d9572f', '#e3b23c']), { x:x + .1, y:.28, z:zz + .1 }); } }
    for (const [ry, l, o, gate] of [[0, p.w, D, 1], [PI, p.w, D, 0], [PI / 2, p.d, W, 0], [-PI / 2, p.d, W, 0]]) m.group(0, 0, 0, ry, () => { const n = Math.round(l / .42); for (const y of [.32, .7]) for (const [a, b] of gate ? [[-l / 2, -.6], [.6, l / 2]] : [[-l / 2, l / 2]]) m.box((a + b) / 2, y, o, b - a, .07, .05, PALE); for (let i = 0; i <= n; i++) { const x = -l / 2 + i * l / n; if (gate && abs(x) < .55) continue; m.box(x, .45, o + .04, .1, .95 + random() * .12, .035, '#a5835c', { along:1, tone:.3 }); } }); });
    const c = cos(p.turn), s = sin(p.turn), put = (x, z, w, d) => box(p.x + x * c + z * s, p.z - x * s + z * c, w, d, p.turn, .95); put(0, -D, p.w, .14); for (const e of [1, -1]) { put(e * W, 0, .14, p.d); put(e * (W / 2 + .3), D, W - .6, .14); } }
  // ---- 晾衣繩
  for (const p of SPOTS.lines) { const m = pick(p.x, p.z); m.group(p.x, 0, p.z, p.turn, () => { for (const s of [1, -1]) { m.box(s * 2.5, 1.1, 0, .12, 2.3, .12, OAK); m.box(s * 2.5, 2.15, 0, .1, .1, 1, OAK); } for (const z of [.4, -.4]) { const y = x => 2.12 - .2 * (1 - (x / 2.5) ** 2); for (let i = 0; i < 6; i++) { const a = -2.5 + i * 5 / 6; m.rod([a, y(a), z], [a + 5 / 6, y(a + 5 / 6), z], .025, .025, ROPE); } let x = -2.2; while (x < 1.8) { const w = .45 + random() * .7, h = .6 + random() * .7, a = x; m.sheet(3, 4, (u, v) => { const X = a + u * w; return [X, y(X) - h * (1 - v), z + .04 * sin(u * 9 + a) * (1 - v), u, v]; }, any(['#f1ead9', '#e8e0cc', '#b9543f', '#5b8596', '#dcb45c', '#8aa066']), { surf:CLOTH, extra:v => .02 }); x += w + .14; } } });
    const c = cos(p.turn), s = sin(p.turn); for (const e of [1, -1]) drum(p.x + e * 2.5 * c, p.z - e * 2.5 * s, .1, 2.3); }
  // ---- 手推車
  SPOTS.carts.forEach((p, i) => { const m = pick(p.x, p.z); m.group(p.x, 0, p.z, p.turn, () => {
    m.box(0, .8, 0, 2.2, .09, 1.15, PALE); for (const s of [1, -1]) { m.box(0, 1.02, s * .57, 2.2, .36, .06, OAK); m.rod([1, .78, s * .4], [2.3, .5, s * .32], .09, .09, OAK); m.add(new THREE.TorusGeometry(.55, .055, 5, 14), DARK, { surf:WOOD, x:-.2, y:.58, z:s * .72 }); for (let k = 0; k < 4; k++) { const a = k * PI / 4; m.rod([-.2 + cos(a) * .53, .58 + sin(a) * .53, s * .72], [-.2 - cos(a) * .53, .58 - sin(a) * .53, s * .72], .05, .05, OAK); } } m.rod([-.2, .58, -.8], [-.2, .58, .8], .09, .09, DARK); m.box(-1.08, 1.02, 0, .06, .36, 1.15, OAK);
    if (i % 2) for (const [x, y, z] of [[-.6, .84, -.2], [0, .84, .2], [.55, .84, -.15], [-.2, 1.3, 0]]) sack(m, x, y, z, random); else for (const [x, z] of [[-.6, -.25], [-.6, .27], [.15, -.25], [.15, .27]]) crate(m, x, .84, z, 0, x > 0 ? APPLE : ROOT); }); box(p.x, p.z, 2.3, 1.5, p.turn, 1.2); });
  // ---- 屋旁的雜物
  SPOTS.piles.forEach((p, i) => { const m = pick(p.x, p.z); m.group(p.x, 0, p.z, p.turn, () => { if (i % 3 === 0) { woodpile(m, random, 0, 0, 0, 1.6, 5); for (const s of [1, -1]) m.box(s * .84, .5, 0, .08, 1.05, .5, OAK); } else if (i % 3 === 1) { crate(m, -.3, 0, 0, .2, APPLE); crate(m, .45, 0, .1, -.3, ROOT); crate(m, 0, .32, 0, .5, APPLE); } else for (const [x, z] of [[-.4, 0], [.3, .2], [0, -.45]]) sack(m, x, 0, z, random); }); i % 3 === 2 ? barrel(m, p.x + .8, p.z) : 0; box(p.x, p.z, 1.6, .8, p.turn, .8); });

  // ---- 路燈：沿巷道一側
  for (const [line, half] of LANES) { let gone = 6; for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, l = hypot(dx, dz); for (let s = 0; s < l; s += 1) { gone += 1; if (gone < 17) continue; const side = random() < .5 ? 1 : -1; for (const k of [side, -side]) { const x = ax + dx * s / l - dz / l * k * (half + .35), z = az + dz * s / l + dx / l * k * (half + .35); if (lane(x, z) < .2 || !open(x, z, -.15) || lamps.some(q => q[4] && hypot(q[0] - x, q[1] - z) < 9)) continue; gone = 0; const m = pick(x, z); m.group(x, 0, z, atan2(dz * k, -dx * k), () => { m.box(0, .15, 0, .36, .4, .36, CREAM, { surf:STONE }); m.box(0, 1.6, 0, .13, 3, .13, '#4f3a2b', { along:1 }); m.rod([0, 2.95, 0], [0, 2.95, -.75], .08, .1, '#4f3a2b'); m.rod([0, 2.4, 0], [0, 2.93, -.5], .06, .07, '#4f3a2b'); lamp(m, 0, 2.62, -.68); }); drum(x, z, .14, 3); lamps.push([x, z, 9.5, 1, true]); break; } } } }

  // ---- 樹：樹幹在此，葉由 crowns 製作
  const tree = (x, z, s, kind) => { const m = pick(x, z), H = (kind === 2 ? 3.4 : 2.5) * s, lean = (random() - .5) * .5; m.rod([x, -.2, z], [x + lean * .5, H * .6, z], .42 * s, .42 * s, '#6d5238', { round:7, end:.75 }); m.rod([x + lean * .5, H * .58, z], [x + lean, H * 1.25, z + lean * .4], .3 * s, .3 * s, '#6d5238', { round:6, end:.6 }); const TX = x + lean, TY = H + 1.4 * s, R = (kind === 2 ? 1.5 : 1.9) * s; for (let i = 0; i < 3; i++) { const a = i * 2.1 + x; m.rod([x + lean * .5, H * .7, z], [TX + sin(a) * R * .6, H + .9 * s, z + cos(a) * R * .6], .15 * s, .15 * s, '#6d5238', { round:5, end:.5 }); }
    const n = 5; for (let i = 0; i < n; i++) { const a = i * 2.4 + z, k = i === n - 1 ? 0 : R * (.55 + random() * .25); clumps.push([TX + sin(a) * k, TY + (i === n - 1 ? R * .75 : (random() - .4) * R * .7) * (kind === 2 ? 1.5 : 1), z + cos(a) * k, R * (.62 + random() * .2), TX, TY, z, R * 1.7]); } drum(x, z, .28 * s, 2.5); };
  for (const p of SPOTS.trees) tree(p.x, p.z, p.s, p.kind);
  for (const p of SPOTS.bushes) { const r = .45 + random() * .4; clumps.push([p.x, r * .55, p.z, r, p.x, r * .5, p.z, r * 1.2]); if (random() < .5) { const m = pick(p.x, p.z); flowers(m, random, 1.4, t => [p.x + (t - .5) * 1.8, .05, p.z + r * .9 + random() * .4], 5); } }
  for (const [x, z, y = 0, r] of tufts) { if (r) { clumps.push([x, y + r * .22, z, r, x, y + r * .1, z, r * 1.15]); continue; } if (y > -1.2 && lane(x, z) < .3) continue; if (random() < .3) { const r = .4 + random() * .45; clumps.push([x, y + r * .5, z, r, x, y + r * .4, z, r * 1.2]); } else { const m = pick(x, z); m.fine(() => { for (let i = 0; i < 9; i++) leaf(m, x + (random() - .5) * .9, y, z + (random() - .5) * .9, .35 + random() * .3, .06, random() * 6.3, 1.1, any(['#6f9c3a', '#89a94a', '#a7a653'])); }); } }
  // 草叢：空地上
  for (let i = 0; i < 900; i++) { const x = random() < .3 ? 80 + random() * 68 : -62 + random() * 122, z = -102 + random() * 204; if (!open(x, z, -.4)) continue; const m = pick(x, z), hex = any(['#6f9c3a', '#7fae44', '#92a84a']); m.fine(() => { for (let k = 0; k < 6; k++) leaf(m, x + (random() - .5) * .5, 0, z + (random() - .5) * .5, .25 + random() * .3, .055, random() * 6.3, 1.15, hex); if (i % 5 === 0) flowers(m, random, 1, t => [x + (t - .5) * 1.2, 0, z + random() * .5], 3); }); }
  return { solids, lamps, clumps };
}
