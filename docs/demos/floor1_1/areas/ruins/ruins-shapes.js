// 遺跡的造型。原點在地面，單位公尺，零件工具見 wayside-kit.js。
// 每件分三級：p.fine 為 1 時用切角石，0 時用方塊；far 開頭的函式是遠景剪影。
import * as THREE from 'three';
import { C } from '../../shared/routes/wayside-kit.js';

const { sin, cos, PI, min, max, abs, sqrt, hypot, atan2, round } = Math, TAU = PI * 2;
export const place = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
export const T = { pale:'#ded3ba', warm:'#d3c19b', grey:'#aaa597', dark:'#837f73', teal:'#6fa39b', tealPale:'#93b9ae', blue:'#3d6f94', ochre:'#c98d3c', cream:'#efe4c8', brick:'#a85a40' };
const weeds = (p, x, z, r, n, size = .28) => p.leaves(p.random() < .5 ? C.leaf : C.leafDark, x, .02, z, r, .03, r, n, size, [0, 1, 0], { sway:.02 });
const angle = (a, b) => abs(atan2(sin(a - b), cos(a - b)));
const ivy = (p, x, y, z, w, h, n, out) => { p.leaves(C.leafDark, x, y, z, w, h, .06, n * 1.6 | 0, .21, out); p.leaves(C.leaf, x, y - .2, z, w * .7, h * .8, .1, n * .8 | 0, .19, out); };

// 車製石件。貼圖只取一塊石面，免得柱身出現磚縫
function lathe(p, hex, profile, sides, x = 0, y = 0, z = 0, more = {}) {
  const g = new THREE.LatheGeometry(profile.map(q => new THREE.Vector2(max(q[0], .001), q[1])), p.fine ? sides : max(6, sides >> 1)), uv = g.attributes.uv, u = p.random() * .4;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u + uv.getX(i) * .4, .1 + uv.getY(i) * .085);
  p.add(g, hex, x, y, z, { surf:2, ...more });
}
// 弧形石牆。a 由 +X 轉向 +Z；top(a) 為牆頂，hole(a, y) 為真時不砌
export function curved(p, { r, d, y0, a0, a1, top, hole = () => false, course = .9, long = 1.6, hex = T.pale, moss = .5 }) {
  let y = y0, highest = -1e9; for (let i = 0; i <= 20; i++) highest = max(highest, top(a0 + (a1 - a0) * i / 20));
  for (let row = 0; y < highest; row++) {
    const h = course * p.spread(.88, 1.12), n = max(1, round((a1 - a0) * r / long)), da = (a1 - a0) / n;
    // 隔層錯縫：半塊的偏移，兩端補半塊
    for (let i = 0; i <= n; i++) {
      let s = max(a0, a0 + (i - (row % 2 ? .5 : 0)) * da), e = min(a1, a0 + (i + (row % 2 ? .5 : 1)) * da);
      // 石塊伸入門窗洞時，切到洞邊
      const inside = t => hole(t, y + h / 2), A = inside(s), B = inside(e);
      if (A !== B) { let u = s, v = e; for (let k = 0; k < 9; k++) { const m = (u + v) / 2; if (inside(m) === A) u = m; else v = m; } if (A) s = v; else e = u; }
      const a = (s + e) / 2;
      if (e - s < .12 / r || y + h * .45 > top(a) || hole(a, y + h / 2)) continue;
      const q = r + p.spread(-.04, .04);
      p.stone(p.random() < .8 ? hex : T.warm, q * cos(a), y + h / 2, q * sin(a), (e - s) * (r + d / 2) - .02, h - .02, d, { ry:PI / 2 - a, moss:moss * p.spread(.5, 1.5) });
    }
    y += h;
  }
}

// ---- 神殿
export const HALL = { r:9.6, d:1, floor:1, wall:10.4, dome:10.2, spring:10.9, door:2.3, doorTop:6.4, columns:13.7 };
const GONE = PI - .85;   // 倒塌處的方位：正面（-X）偏南
export const wallTop = a => { const g = angle(a, GONE); return g < .36 ? 3.2 + 1.4 * sin(a * 9) : g < .75 ? 3.4 + (g - .36) / .39 * 6.4 + .7 * sin(a * 23) : HALL.wall; };
export const doorway = (a, y) => angle(a, PI) * HALL.r < HALL.door && y < HALL.doorTop || [PI / 2, -PI / 2, 0].some(b => angle(a, b) * HALL.r < 1.15 && y > 3.4 && y < 7.4);
// 圓頂在方位 a 還剩多高，0 至 1
const domeLeft = a => { const g = angle(a, GONE); return g < .72 ? 0 : g > 1.9 ? 1 : (g - .72) / 1.18 * .95 + .06 * sin(a * 11); };
export const steps = p => {
  for (const [i, r] of [17.2, 16.4, 15.6].entries()) {
    const n = 26 - i * 2, y = .165 + i * .333;
    for (let k = 0; k < n; k++) { const a = (k + i * .5) / n * TAU; p.stone(k % 5 ? T.pale : T.warm, (r - .7) * cos(a), y - .1, (r - .7) * sin(a), TAU * r / n - .02, .53, 1.4, { ry:PI / 2 - a, moss:p.random() * .9 }); }
  }
  p.add(new THREE.CylinderGeometry(14.6, 14.6, .5, 40), C.core, 0, .72, 0, { surf:2 });
  // 地面：同心石板，缺口處長草
  for (const r of [14, 12.6, 11.3, 8.3, 7.1]) { const n = round(TAU * r / 1.5); for (let k = 0; k < n; k++) { const a = (k + r) / n * TAU; if (p.random() < .1 || r > 9 && r < 10.2) continue; p.paver(r < 9 ? T.cream : T.grey, r * cos(a), 1, r * sin(a), 1.44, 1.24, { ry:PI / 2 - a, moss:.5 }); } }
  for (let k = 0; k < 14; k++) { const a = p.random() * TAU, r = p.spread(15.4, 17.6); p.within(place(r * cos(a), 0, r * sin(a)), () => weeds(p, 0, 0, .8, 16, .34)); }
};
export const cella = (a0, a1) => p => {
  curved(p, { r:HALL.r, d:HALL.d, y0:HALL.floor - .1, a0, a1, top:wallTop, hole:doorway, long:1.85, course:.95 });
  // 牆腳線、簷口
  const n = round((a1 - a0) * 10.2 / 1.7);
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * (i + .5) / n, w = (a1 - a0) * 10.3 / n;
    if (!doorway(a, 1.5)) p.stone(T.grey, 9.75 * cos(a), 1.25, 9.75 * sin(a), w, .5, 1.34, { ry:PI / 2 - a, moss:.9 });
    if (wallTop(a) > 10) for (const [r, y, h, d] of [[9.8, 10.55, .34, 1.5], [9.95, 10.85, .28, 1.9]]) p.stone(T.warm, r * cos(a), y, r * sin(a), w + .06, h, d, { ry:PI / 2 - a, moss:.7 });
  }
  for (const s of [1, -1]) { const a = PI + s * (HALL.door + .45) / HALL.r; if (a > a0 && a < a1) for (let i = 0; i < 5; i++) p.stone(i % 2 ? T.pale : T.warm, 9.9 * cos(a), 1.45 + i * 1.11, 9.9 * sin(a), i % 2 ? .78 : .98, 1.1, 1.5, { ry:PI / 2 - a, moss:.2 }); }
  if (a0 < PI && a1 >= PI - .01) { for (let i = -2; i <= 2; i++) p.stone(i ? T.warm : T.pale, -9.9, 6.8 + (i ? 0 : .08), i * 1.24, 1.5, i ? .84 : 1.05, 1.23, { moss:.5 }); for (let i = -2; i <= 2; i++) p.stone(T.pale, -10, 7.36, i * 1.36, 1.9, .28, 1.34, { moss:1 }); }
  for (let i = 0; i < 3; i++) { const a = p.spread(a0 + .1, a1 - .1), t = min(8, wallTop(a)); if (doorway(a, 2)) continue; ivy(p, 10.2 * cos(a), t * p.spread(.35, .7), 10.2 * sin(a), .7, t * .24, 36, [cos(a), .25, sin(a)]); }
};
function shell(p, a0, a1, e0, e1, r0, r1, hex, hollow) {
  const P = (a, e, r) => [r * cos(e) * cos(a), HALL.spring + r * .97 * sin(e), r * cos(e) * sin(a)], f = [], c = [[a0, e0], [a1, e0], [a1, e1], [a0, e1]], o = c.map(q => P(...q, r1)), n = c.map(q => P(...q, r0));
  f.push([o[3], o[2], o[1], o[0]]);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f.push([n[i], o[i], o[j], n[j]]); }
  if (hollow) {
    const ma = (a0 + a1) / 2, me = (e0 + e1) / 2, k = c.map(([a, e]) => [ma + (a - ma) * .66, me + (e - me) * .66]), q = k.map(v => P(...v, r0)), b = k.map(v => P(...v, r0 + .3));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; f.push([n[i], n[j], q[j], q[i]], [q[i], q[j], b[j], b[i]]); }
    p.quads(T.blue, [[b[0], b[1], b[2], b[3]]], { surf:2, tint:p.spread(.8, 1.1) });
  } else f.push([n[0], n[1], n[2], n[3]]);
  p.quads(hex, f, { surf:2, moss:.35, tint:p.spread(.86, 1.12) });
}
const ROWS = 9, OPEN = 1.36;
export const dome = p => {
  for (let j = 0; j < ROWS; j++) {
    const n = j < 4 ? 36 : j < 7 ? 24 : 12, e0 = OPEN * j / ROWS, e1 = OPEN * (j + 1) / ROWS;
    for (let i = 0; i < n; i++) {
      const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, a = (a0 + a1) / 2, rib = i % (n / 12) === 0;
      if ((j + .5) / ROWS > domeLeft(a) + p.spread(-.07, .05)) continue;
      shell(p, a0, a1, e0, e1, 9.5, rib ? 10.42 : 10.2, rib || j === 0 ? T.warm : p.random() < .72 ? T.teal : p.random() < .5 ? T.tealPale : T.grey, p.fine);
    }
  }
  for (const a of [.4, 1.3, -1.2, -2.2]) ivy(p, 10.3 * cos(a), 11.4, 10.3 * sin(a), 1, .9, 60, [cos(a), .5, sin(a)]);
};
// 神殿內：馬賽克、祭壇、落下的圓頂石
export const altar = p => {
  mosaic(p, 5.8, 1.03, .42);
  for (const [r, y, n] of [[2.7, 1.12, 16], [2.05, 1.4, 12]]) for (let k = 0; k < n; k++) { const a = (k + .5) / n * TAU; p.stone(T.pale, (r - .5) * cos(a), y, (r - .5) * sin(a), TAU * r / n - .02, .28, 1, { ry:PI / 2 - a, moss:.3 }); }
  p.add(new THREE.CylinderGeometry(1.7, 1.7, .4, 20), T.grey, 0, 1.32, 0, { surf:2 });
  p.stone(T.warm, 0, 1.92, 0, 1.1, .8, 2, { moss:.25 }); p.stone(T.cream, 0, 2.42, 0, 1.5, .22, 2.5, { moss:.3 }); p.stone(T.dark, 0, 1.6, 0, 1.36, .2, 2.3, { moss:.7 });
  // 祭壇後的石碑
  p.stone(T.pale, 1.5, 2.9, 0, .42, 2.8, 1.7, { moss:.4 }); p.stone(T.warm, 1.5, 4.36, 0, .56, .24, 1.95, { moss:.9 });
};
export const debris = p => {
  for (let i = 0; i < 26; i++) { const s = p.spread(.5, 1.5), x = p.spread(-3.6, 3.6), z = p.spread(-3, 3), k = max(0, 1 - hypot(x, z) / 4.4); p.stone([T.pale, T.teal, T.warm, T.grey][p.random() * 4 | 0], x, s * .2 + k * 1.1, z, s * 1.2, s * .62, s, { ry:p.random() * 3, rx:p.spread(-.5, .5), rz:p.spread(-.5, .5), moss:p.spread(.5, 1.1) }); }
  for (let i = 0; i < 4; i++) weeds(p, p.spread(-4, 4), p.spread(-3.4, 3.4), .8, 16, .34);
  ivy(p, 0, 1.2, .4, 1.6, .4, 60, [0, 1, .2]);
};
export function farTemple(p) {
  p.add(new THREE.CylinderGeometry(16.4, 17.2, 1, 18, 1), T.pale, 0, .5, 0, { surf:2 });
  const wall = [], roof = [], n = 24, at = (a, e, r) => [r * cos(e) * cos(a), HALL.spring + r * .97 * sin(e), r * cos(e) * sin(a)];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, b = (i + 1) / n * TAU, m = (a + b) / 2, t = wallTop(m) > 10 ? 11 : wallTop(m), y = doorway(m, 3) ? 6.4 : 1;
    if (t > y) wall.push([[10 * cos(a), y, 10 * sin(a)], [10 * cos(b), y, 10 * sin(b)], [10 * cos(b), t, 10 * sin(b)], [10 * cos(a), t, 10 * sin(a)]]);
    for (let j = 0; j < 5; j++) if ((j + .5) / 5 <= domeLeft(m)) { const e = OPEN * j / 5, f = OPEN * (j + 1) / 5; roof.push([at(b, e, 10.3), at(a, e, 10.3), at(a, f, 10.3), at(b, f, 10.3)]); }
  }
  p.quads(T.pale, wall, { surf:2, moss:.4 }); p.quads(T.teal, roof, { surf:2, moss:.3 });
  for (const [i, h] of PERI.entries()) if (h) { const a = (i + .5) / 16 * TAU; p.add(new THREE.CylinderGeometry(.62, .7, h, 4, 1, true), T.pale, 13.7 * cos(a), 1 + h / 2, 13.7 * sin(a), { surf:2 }); }
}
// 外圈十六根柱的高度，第 0 根由 +X 起向 +Z
export const PERI = [7.4, 7.4, 7.4, 7.4, 3.1, 1.4, 0, 2.2, 7.4, 7.4, 4.6, 7.4, 7.4, 7.4, 2.4, 7.4];
// 圓環上兩柱之間的橫楣
export const lintel = L => p => { for (const s of [-1, 1]) p.stone(T.warm, s * L / 4, .38, 0, L / 2 - .02, .74, 1.05, { moss:.5 }); for (const s of [-1, 1]) p.stone(T.pale, s * L / 4 + .1, .87, 0, L / 2 + .06, .24, 1.4, { moss:1 }); };

// ---- 大石柱，h 為柱身連柱頭的高度，r 為柱身半徑
export const pillar = (h, r, whole = h > 4.5) => p => {
  p.stone(T.grey, 0, 0, 0, r * 2.7, .7, r * 2.7, { moss:.9 }); lathe(p, T.warm, [[r * 1.3, .33], [r * 1.34, .46], [r * 1.12, .56], [r * 1.18, .66], [r, .76]], 14, 0, 0, 0, { surf:2, moss:.5 });
  const end = whole ? h - r * 1.5 : h, sides = p.fine ? 24 : 8;
  let y = .74, i = 0;
  while (y < end - .1) {
    const e = min(end, y + p.spread(1.1, 1.6)), l = e - y - .02, g = new THREE.CylinderGeometry(r * (1 - .02 * e), r * (1 - .02 * y), l, sides, 1), q = g.attributes.position, uv = g.attributes.uv;
    if (p.fine) for (let k = 0; k < q.count; k++) { const a = round((atan2(q.getZ(k), q.getX(k)) / TAU + 1) * sides) % 2 ? .91 : 1; q.setX(k, q.getX(k) * a); q.setZ(k, q.getZ(k) * a); }
    for (let k = 0; k < uv.count; k++) uv.setXY(k, .12 + uv.getX(k) * .4 + i * .13, .1 + uv.getY(k) * .085);
    g.computeVertexNormals(); p.add(g, p.random() < .7 ? T.pale : T.warm, p.spread(-.02, .02), (y + e) / 2, p.spread(-.02, .02), { surf:2, moss:.3 + .12 * i++, ry:p.random(), tint:p.spread(.9, 1.08) }); y = e;
  }
  if (whole) {
    lathe(p, T.warm, [[r * .96, end], [r * 1.06, end + .08], [r * .98, end + .16], [r * 1.12, end + r * .7], [r * 1.42, end + r * 1.12]], 14, 0, 0, 0, { surf:2 }); p.stone(T.warm, 0, h - r * .19, 0, r * 2.8, r * .4, r * 2.8, { moss:.9 });
    if (p.fine) for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; p.within(place(0, 0, 0, a), () => p.quads(T.pale, [[[-r * .3, end + .16, r * 1.02], [r * .3, end + .16, r * 1.02], [r * .24, end + r * .8, r * 1.26], [-r * .24, end + r * .8, r * 1.26]], [[-r * .24, end + r * .8, r * 1.26], [r * .24, end + r * .8, r * 1.26], [0, end + r * .72, r * 1.6]]], { surf:2 })); }
  } else p.rock(T.pale, 0, end, 0, r * 1.9, r * .8, r * 1.9, { moss:1 });
  ivy(p, 0, min(h * .4, 2.4), r * .96, r * .6, h * .22, 34, [0, .2, 1]); weeds(p, 0, r * 1.4, .6, 16);
};
export const farPillar = (h, r) => p => p.add(new THREE.CylinderGeometry(r, r * 1.15, h, 4, 1, true), T.pale, 0, h / 2, 0, { surf:2 });
// 倒下的柱，沿 X，n 節
export const fallen = (r, lengths) => p => {
  let x = 0; for (const [i, l] of lengths.entries()) { p.within(place(x + l / 2, r * .86, p.spread(-.3, .3) * r, p.spread(-.12, .12) * (i + 1) * .6, 0, PI / 2), () => lathe(p, p.random() < .6 ? T.pale : T.warm, [[0, -l / 2], [r * .96, -l / 2], [r, -l / 2 + .08], [r, l / 2 - .08], [r * .96, l / 2], [0, l / 2]], 20, 0, 0, 0, { surf:2, moss:1 })); x += l + p.spread(.15, .6) * r; }
  p.stone(T.warm, x + r * 1.1, r * .5, 0, r * 2.4, r * .7, r * 2.4, { rz:.5, ry:.4, moss:1 }); ivy(p, x * .4, r * 1.8, 0, x * .2, .1, 50, [0, 1, .1]); for (const s of [1, -1]) weeds(p, x * .5, s * r, x * .3, 22, .32);
};

// ---- 殘門。沿 X，拱心在原點
export function gate(p) {
  const R = 3.1, S = 5.4, t = .85, hole = (y0, y1) => { if (y0 < S - .1) return [-R, R]; const y = y0 - S; return y < R + t ? [-sqrt(max(0, (R + t) ** 2 - y * y)), sqrt(max(0, (R + t) ** 2 - y * y))] : null; };
  const top = x => x < -2.2 ? 12 : x < .4 ? 11.3 : x < 2.4 ? 10.2 : x < 4.2 ? 8.6 + .4 * sin(x * 5) : 6.2 - (x - 4.2) * .5;
  p.wall({ x0:-6.4, x1:6.4, y0:-.5, d:2.2, top, hole, course:.78, long:[1, 1.8], hex:T.pale });
  p.ring({ cy:S, r:R, t, a0:-PI / 2, a1:PI / 2, count:15, d:2.5, hex:T.warm });
  for (const s of [1, -1]) { p.stone(T.warm, s * (R + .7), S - .2, 0, 1.7, .4, 2.8); p.stone(T.dark, s * 4.75, .3, 0, 3.7, 1.2, 2.9, { moss:.9 }); for (const z of [1, -1]) { lathe(p, T.warm, [[.42, .9], [.46, 1.05], [.34, 1.2], [.31, 4.6], [.42, 4.9]], 12, s * 4.7, 0, z * 1.45, { surf:2, moss:.3 }); p.stone(T.warm, s * 4.7, 5.1, z * 1.4, 1.1, .4, 1); } }
  p.stone(T.warm, -4.4, 12.2, 0, 4.4, .5, 2.8, { moss:1 }); p.stone(T.warm, -1, 11.4, 0, 2.2, .4, 2.7, { moss:1 }); p.stone(T.dark, -4.7, 9.4, 1.16, 1.5, 1.9, .16, { moss:.2 }); p.stone(T.dark, -4.7, 9.4, -1.16, 1.5, 1.9, .16, { moss:.2 });
  for (const [x, y, w, h, n] of [[-5.6, 5, .6, 2.6, 80], [-2.6, 10, 1, .9, 60], [3.4, 7.6, .8, .9, 70], [5.6, 3.6, .6, 1.8, 70]]) for (const s of [1, -1]) ivy(p, x, y, s * 1.2, w, h, s > 0 ? n : n >> 1, [0, .2, s]);
  for (const x of [-6, -4, 4, 6]) weeds(p, x, 1.6, .7, 18, .32);
}
export function farGate(p) { for (const [x, w, h, y] of [[-4.75, 3.3, 12.3, 0], [4.75, 3.3, 7, 0], [0, 6.3, 2.2, 8.6]]) p.add(new THREE.BoxGeometry(w, h, 2.2), T.pale, x, y + h / 2, 0, { surf:2 }); }

// ---- 水道。橋墩在原點，拱向 +X
export const arch = state => p => {
  const L = 10.8, S = 6.6, R = 4.3, t = .72;
  const pier = state === 'stub' ? 3.6 : state === 'pier' ? 9.4 : S;
  p.wall({ x0:-1.1, x1:1.1, y0:-.7, d:2.7, top:x => pier + (pier !== S ? .5 * sin(x * 3) : 0), course:.82, long:[.95, 1.3], hex:T.pale, core:false });
  p.stone(T.dark, 0, .2, 0, 2.8, 1.1, 3.4, { moss:1 }); if (state !== 'stub') p.stone(T.warm, 0, S + .02, 0, 2.7, .36, 3.1, { moss:.6 });
  if (state === 'whole' || state === 'half') {
    const cut = state === 'half' ? 3.9 : 99, hole = y0 => { const y = y0 - S; return y < R + t ? [-sqrt((R + t) ** 2 - max(0, y) ** 2), sqrt((R + t) ** 2 - max(0, y) ** 2)] : null; };
    p.within(place(L / 2, 0, 0), () => {
      p.ring({ cy:S, r:R, t, a0:-PI / 2, a1:PI / 2, count:17, d:2.6, hex:T.warm, keepIt:i => state === 'whole' || i < 6 });
      p.wall({ x0:-L / 2, x1:L / 2, y0:S + .2, d:2.3, top:x => x + L / 2 > cut ? 0 : state === 'half' ? 12.2 - (x + L / 2) * .8 : 12.2, hole, course:.74, long:[1.1, 1.9], hex:T.pale });
      const n = 6; for (let i = 0; i < n; i++) { const x = -L / 2 + L * (i + .5) / n; if (x + L / 2 > cut - 1.4) continue; p.stone(T.warm, x, 12.35, 0, L / n - .02, .34, 2.9, { moss:.8 }); if (p.random() < .8) for (const s of [1, -1]) p.stone(T.grey, x, 12.85, s * 1.05, L / n - .04, .7, .5, { moss:1 }); }
    });
    for (const s of [1, -1]) { ivy(p, 1.4, 10.4, s * 1.22, 1.1, 1.8, 60, [0, .2, s]); if (state === 'half') ivy(p, 3, 9.4, s * 1.2, .5, 1.6, 40, [0, .1, s]); }
  }
  ivy(p, 0, 3, 1.4, .8, 2, 60, [0, .2, 1]); for (const s of [1, -1]) weeds(p, 0, s * 1.7, 1, 18, .34);
};
export const farArch = state => p => {
  const h = state === 'stub' ? 3.6 : state === 'pier' ? 9.4 : 13; p.add(new THREE.BoxGeometry(2.2, h, 2.6), T.pale, 0, h / 2, 0, { surf:2 });
  if (state === 'whole') { const f = [], n = 6; for (const z of [1.2, -1.2]) for (let i = 0; i < n; i++) { const a = -PI / 2 + PI * i / n, b = a + PI / n; f.push([[5.4 + 4.3 * sin(a), 6.6 + 4.3 * cos(a), z], [5.4 + 4.3 * sin(b), 6.6 + 4.3 * cos(b), z], [5.4 + 4.3 * sin(b), 13, z], [5.4 + 4.3 * sin(a), 13, z]]); } p.quads(T.pale, f, { surf:2 }); }
};

// ---- 庭院高台的一段，長 L，寬 6，頂高 1.28。原點在中央地面
export const terrace = L => p => {
  p.add(new THREE.BoxGeometry(L, 1.1, 5.4), C.core, 0, .55, 0, { surf:2 });
  for (const s of [1, -1]) for (let row = 0; row < 2; row++) { const n = 4; for (let i = 0; i < n + row; i++) { const w = L / n, x0 = max(-L / 2, -L / 2 + (i - row * .5) * w), x1 = min(L / 2, -L / 2 + (i + 1 - row * .5) * w); p.stone(row ? T.pale : T.grey, (x0 + x1) / 2, row ? .78 : .22, s * 2.7, x1 - x0 - .015, .58, .56, { moss:row ? .5 : 1 }); } }
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) if (p.random() > .08) p.stone(T.warm, (i - 1) * L / 3, 1.18, s * 2.72, L / 3 - .015, .2, .74, { moss:.8 });
  const n = 4, w = L / n; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) if (p.random() > .07) p.paver(p.random() < .7 ? T.pale : T.grey, -L / 2 + (i + .5) * w, 1.27, -1.74 + j * 1.16, w - .03, 1.13, { moss:.55 });
  ivy(p, p.spread(-1.6, 1.6), .8, p.random() < .5 ? 3.02 : -3.02, .8, .4, 30, [0, .5, 0]); for (const s of [1, -1]) weeds(p, p.spread(-1.5, 1.5), s * 3.2, .9, 14, .3);
};
// 石階，寬 8，由 z=0（高）向 +Z 降下
export const stairs = p => { for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) p.stone(k % 2 ? T.pale : T.warm, -3 + k * 2, (3 - i) * .32 - .3, .22 + i * .44 - .1, 1.985, .6, .66, { moss:abs(k - 1.5) > 1 ? .9 : .2 }); for (const s of [1, -1]) { p.stone(T.grey, s * 4.4, .5, .6, .7, 1.3, 1.6, { moss:.9 }); p.stone(T.warm, s * 4.4, 1.22, .6, .9, .2, 1.8, { moss:1 }); } };

// ---- 馬賽克圓盤：八角星和同心環，局部缺失
export function mosaic(p, R, y, size = .4) {
  p.add(new THREE.CircleGeometry(R + .25, 32).rotateX(-PI / 2), '#7d7360', 0, y - .02, 0, { surf:2 });
  if (!p.fine) { for (const [a, b, c] of [[.9, 1, T.blue], [.8, .9, T.cream], [.0, .8, T.tealPale]]) p.add(new THREE.RingGeometry(a * R, b * R, 28).rotateX(-PI / 2), c, 0, y - .01 + a * .008, 0, { surf:2 }); p.add(new THREE.CircleGeometry(.5 * R, 8).rotateX(-PI / 2), T.ochre, 0, y + .004, 0, { surf:2 }); return; }
  const by = {};
  for (let k = 0, r = size / 2; r < R; r += size, k++) {
    const n = max(5, round(TAU * r / size)), u = r / R;
    for (let i = 0; i < n; i++) {
      const a = (i + (k % 2) / 2) / n * TAU, x = r * cos(a), z = r * sin(a);
      if (sin(x * 1.1 + 2) * cos(z * .9 + 1) + .5 * sin(x * 2.7 - z * 2.1) > 1.02 || p.random() < .03) continue;
      const star = .34 + .32 * abs(1 - 2 * (((a / TAU * 8) % 1 + 1) % 1)), wave = .72 + .045 * sin(a * 16);
      const c = u > .93 ? T.blue : u > .87 ? T.cream : u > .81 ? T.brick : abs(u - wave) < .035 ? T.blue : u < .12 ? T.cream : u < star * .55 ? T.brick : u < star ? T.ochre : u < star + .05 ? T.blue : T.cream;
      const w = TAU * r / n * .47, h = size * .46, q = (s, t) => { const X = r + t * h, b = a + s * w / r; return [X * cos(b), y, X * sin(b)]; };
      (by[c] ??= []).push([q(1, -1), q(-1, -1), q(-1, 1), q(1, 1)].reverse());
    }
  }
  // 每塊小磚的色調略有不同
  for (const c in by) for (let s = 0; s < 4; s++) { const f = by[c].filter((_, i) => i % 4 === s); if (f.length) p.quads(c, f, { surf:2, tint:.82 + s * .1, moss:.12 }); }
}

// ---- 高牆的一段，寬 7，中央為拱窗或門
export const bay = (top, door) => p => {
  const y0 = door ? -.5 : 1.7, S = 4.9, R = 1.35, t = .5, at = x => top(x / 7 + .5);
  p.wall({ x0:-3.5, x1:3.5, y0:-.5, d:1.15, top:at, hole:(a, b) => { if (a < y0) return null; const y = a - S; return y < 0 ? [-R, R] : y < R + t ? [-sqrt(max(.01, (R + t) ** 2 - y * y)), sqrt(max(.01, (R + t) ** 2 - y * y))] : null; }, course:.68, long:[.9, 1.6], hex:T.warm });
  if (at(0) > 7) p.ring({ cy:S, r:R, t, a0:-PI / 2, a1:PI / 2, count:9, d:1.35, hex:T.pale }); else p.ring({ cy:S, r:R, t, a0:-PI / 2, a1:PI / 2, count:9, d:1.35, hex:T.pale, keepIt:i => at(-2.4) > S && i < 3 });
  if (!door) p.stone(T.pale, 0, 1.66, 0, 3.2, .24, 1.6, { moss:.8 });
  const b = min(at(-3.3), 7); p.stone(T.grey, -3.5, b * .28, .75, 1, b * .56 + .6, 1.1, { moss:.8 }); p.stone(T.pale, -3.5, b * .7, .6, .84, b * .3, .8, { moss:.6 });
  for (const s of [1, -1]) ivy(p, p.spread(-2.6, 2.6), min(at(0), 6) * .6, s * .66, 1, 1.5, 60, [0, .2, s]); for (const x of [-2.4, 1.8]) for (const s of [1, -1]) weeds(p, x, s * 1, 1, 16, .32);
};
export const farBay = top => p => { const f = []; for (const z of [.5, -.5]) for (let i = 0; i < 3; i++) { const a = i / 3, b = a + 1 / 3; if (i === 1) { f.push([[-1.2, 6.3, z], [1.2, 6.3, z], [1.2, max(6.3, top(b)), z], [-1.2, max(6.3, top(a)), z]], [[-1.2, 0, z], [1.2, 0, z], [1.2, 1.7, z], [-1.2, 1.7, z]]); continue; } f.push([[a * 7 - 3.5, 0, z], [b * 7 - 3.5, 0, z], [b * 7 - 3.5, top(b), z], [a * 7 - 3.5, top(a), z]]); } p.quads(T.warm, f, { surf:2 }); };
// 民居的牆基，長 5
export const lowwall = p => { const k = p.random() * 9; p.wall({ x0:-2.5, x1:2.5, y0:-.4, d:.75, top:x => .75 + .5 * sin(x * 1.3 + k) + .2 * sin(x * 4), course:.4, long:[.6, 1.1], hex:T.warm }); ivy(p, p.spread(-1.5, 1.5), .6, .4, .7, .35, 30, [0, .5, 1]); for (const s of [1, -1]) weeds(p, 0, s * .6, 1.8, 20, .28); };

export const obelisk = h => p => {
  p.stone(T.dark, 0, .1, 0, 2.3, .9, 2.3, { moss:1 }); p.stone(T.grey, 0, .8, 0, 1.7, .6, 1.7, { moss:.7 });
  const n = 5; for (let i = 0; i < n; i++) { const a = 1.1 + 8 * i / n, w = 1.2 - .1 * i; if (a > h) break; p.stone(i % 2 ? T.pale : T.warm, 0, a + .8, 0, w, 1.59, w, { moss:.3 + .1 * i }); }
  if (h > 8) p.add(new THREE.ConeGeometry(.52, 1, 4).rotateY(PI / 4), T.teal, 0, 9.55, 0, { surf:2 }); else { p.within(place(1.9, .4, .8, .5, 0, 1.45), () => { p.stone(T.pale, 0, 0, 0, .8, 1.8, .8, { moss:1 }); p.add(new THREE.ConeGeometry(.5, 1, 4).rotateY(PI / 4), T.teal, 0, 1.4, 0, { surf:2 }); }); }
  weeds(p, 0, 1.2, 1, 24, .3);
};
export const rubble = p => { for (let i = 0; i < 9; i++) { const s = p.spread(.3, .95); p.stone([T.pale, T.warm, T.grey][i % 3], p.spread(-1.9, 1.9), s * .2, p.spread(-1.4, 1.4), s * 1.3, s * .7, s, { ry:p.random() * 3, rx:p.spread(-.35, .35), rz:p.spread(-.35, .35), moss:1 }); } weeds(p, 0, 0, 2, 26, .32); };

// ---- 立石
export const menhir = (h, w, lean) => p => {
  const g = new THREE.BoxGeometry(w, h + 1, w * .52, p.fine ? 4 : 2, p.fine ? 8 : 3, p.fine ? 3 : 1), q = g.attributes.position, k = p.random() * 20;
  for (let i = 0; i < q.count; i++) {
    let x = q.getX(i), y = q.getY(i) / (h + 1) + .5, z = q.getZ(i); const u = x / w * 2, v = z / w * 4, t = 1 - .34 * y * y - .1 * u * u * v * v;
    x = x * t * (1 + .1 * sin(y * 6 + k)) + .12 * w * sin(y * 4 + k); z = z * t * (1 + .16 * sin(y * 7 + k * 2)) + .05 * sin(y * 9 + u * 2 + k);
    q.setXYZ(i, x + lean * y * h, y * (h + 1) * (y > .9 ? 1 + .07 * sin(u * 2 + k) - .06 * u * u : 1) - .8, z);
  }
  g.computeVertexNormals(); for (let i = 0; i < q.count; i++) g.attributes.uv.setXY(i, .2 + (q.getX(i) + q.getZ(i)) * .1, .105 + q.getY(i) / (h + 1) * .085);
  p.add(g, '#8f9389', 0, 0, 0, { surf:2, moss:1 }); for (let i = 0; i < 3; i++) p.rock(T.dark, p.spread(-.8, .8), .05, p.spread(-.7, .7), .6, .4, .5, { moss:1 }); weeds(p, 0, .2, .9, 34, .32);
};
// 倒下的立石。沿 X 橫臥，粗端在 -X，底部埋入土中 0.4 公尺，不靠旋轉直立的石頭
export const FELLED = { length:4, width:1.4, sink:.4, top:.62 };
export const felled = p => {
  const { length:L, width:W, sink, top } = FELLED, H = sink + top, g = new THREE.BoxGeometry(L, H, W, p.fine ? 9 : 4, p.fine ? 3 : 1, p.fine ? 4 : 2), q = g.attributes.position, k = p.random() * 20;
  for (let i = 0; i < q.count; i++) {
    const u = q.getX(i) / L + .5, v = q.getY(i) / H + .5, w = q.getZ(i) / W * 2, t = 1 - .3 * u * u, end = u > .95 ? .16 * w * w : 0;
    // 上緣兩側較低，截面近似圓角；粗端比尖端高
    q.setXYZ(i, (u - .5) * L - end + .07 * sin(w * 3 + k) * (u > .9 || u < .1 ? 1 : 0), -sink + v * H * (1 - .2 * u) * (1 - .24 * w * w * v) + .05 * v * sin(u * 9 + w * 2 + k), w * W / 2 * t * (1 - .16 * v) + .09 * sin(u * 5 + k));
  }
  g.computeVertexNormals(); for (let i = 0; i < q.count; i++) g.attributes.uv.setXY(i, .2 + (q.getZ(i) + q.getY(i)) * .1, .105 + (q.getX(i) / L + .5) * .085);
  p.add(g, '#8f9389', 0, 0, 0, { surf:2, moss:1 });
  // 倒下時推起的土和石腳
  for (const [x, z, s] of [[-2.1, .5, .6], [-2.25, -.35, .75], [-1.1, .82, .42], [.5, -.72, .4], [1.7, .55, .36]]) p.rock(T.dark, x, .04, z, s, s * .6, s * .85, { moss:1 });
  for (const z of [.74, -.74]) weeds(p, -.2, z, 1.3, 18, .24);
};
// 青苔：一簇貼地的小苔丘，中央大而密，外圍細碎，邊緣沒入土中
export const mossmat = (a, b) => p => {
  const count = Math.round(15 * sqrt(a * b)) + 5, sides = p.fine ? 9 : 5;
  for (let j = 0; j < count; j++) {
    // 粗版用同一組位置，只減少邊數
    const t = j * 2.4 + p.spread(-.3, .3), e = sqrt((j + .3) / count), x = a * e * cos(t), z = b * e * sin(t), R = (.44 - .3 * e) * p.spread(.8, 1.25), h = R * p.spread(.26, .4), k = p.random() * 9, f = [];
    const at = (i, r, y) => { const w = i / sides * TAU, q = R * r * (1 + .16 * sin(w * 2 + k) + .1 * sin(w * 3 + k * 2)); return [x + q * cos(w), y, z + q * sin(w)]; };
    for (let i = 0; i < sides; i++) { const n = (i + 1) % sides; f.push([at(n, 1, -.04), at(i, 1, -.04), at(i, .66, h * .72), at(n, .66, h * .72)], [at(n, .66, h * .72), at(i, .66, h * .72), [x, h, z]]); }
    p.quads(j % 4 ? '#5a6b2c' : '#6f7d38', f, { surf:2, moss:1, up:.45, tint:p.spread(.8, 1.1) });
  }
  p.leaves(C.leafDark, 0, .03, 0, a * .8, .02, b * .8, 10, .12, [0, 1, 0]);
};
// 蕨叢：弧形的葉軸，兩側排列小葉，向末端收窄
export const fern = p => {
  const fronds = p.fine ? 9 : 6, pairs = p.fine ? 7 : 3;
  for (let j = 0; j < fronds; j++) {
    const t = (j + p.spread(-.25, .25)) / fronds * TAU, L = p.spread(.62, .95), rise = p.spread(.42, .62), c = cos(t), s = sin(t), f = [];
    const at = (u, w, drop = 0) => { const r = L * u, y = rise * sin(u * 2.35) - drop; return [r * c - w * s, y, r * s + w * c]; };
    for (let i = 0; i < pairs; i++) { const u = .16 + .84 * i / pairs, e = u + .62 / pairs, wide = .21 * sin(min(1, u * 1.15 + .12) * PI * .93) + .025; for (const d of [1, -1]) f.push([at(u, 0), at(u + .02, d * wide * .55, .01), at(e + .05, d * wide, .05), at(e, 0)]); }
    p.quads(j % 3 ? '#5b8f38' : '#74a544', f, { surf:3, up:.65, sway:.012, tint:p.spread(.85, 1.12) });
  }
};
export const pebbles = p => { for (let i = 0; i < 8; i++) { const s = p.spread(.12, .38); p.rock(i % 3 ? T.dark : '#8f9389', p.spread(-.8, .8), s * .16, p.spread(-.6, .6), s * 1.2, s * .7, s, { moss:i % 2 ? 1 : .4 }); } weeds(p, 0, 0, .8, 14, .2); };
export const slab = p => { p.stone('#8f9389', 0, .62, 0, 2.9, .42, 1.7, { moss:.6 }); for (const s of [1, -1]) p.stone(T.dark, s * 1, .2, 0, .5, .7, 1.2, { moss:1 }); weeds(p, 0, .9, 1.3, 30, .3); p.leaves('#e8e2f4', 0, .1, 1.1, 1.5, .05, .3, 24, .1, [0, 1, 0], { up:.7 }); };

// ---- 舊瞭望塔：半塌的圓塔，內有螺旋石階通往木平台
export const TOWER = { r:3.5, d:.8, floor:5.6, steps:16 };
export const towerTop = a => { const g = angle(a, 1.9); return g < .5 ? 6.7 : g < 1.5 ? 6.7 + (g - .5) * 5.4 + .4 * sin(a * 17) : 12.1; };
export const towerDoor = (a, y) => angle(a, PI) * 3.5 < .95 && y < 2.7 || angle(a, -PI / 2) < .15 && y > 7 && y < 8.8 || angle(a, 2.2) < .15 && y > 3 && y < 4.4;
export const tower = p => {
  curved(p, { r:TOWER.r, d:TOWER.d, y0:-.6, a0:0, a1:TAU, top:towerTop, hole:towerDoor, course:.56, long:1.05, hex:'#b9b3a2', moss:.8 });
  for (let i = -1; i <= 1; i++) p.stone(i ? T.warm : T.pale, -3.6, 2.95, i * .92, 1.15, i ? .44 : .54, .91, { moss:.6 }); for (const s of [1, -1]) for (let i = 0; i < 4; i++) p.stone(i % 2 ? T.pale : T.warm, -3.6, .1 + i * .72, s * 1.15, i % 2 ? 1 : 1.15, .7, .44, { moss:.4 });
  // 殘存的垛口
  for (let i = 0; i < 12; i++) { const a = 3.55 + i / 12 * 2.95; p.stone(T.warm, 3.6 * cos(a), 12.3, 3.6 * sin(a), 1.12, .34, 1.2, { ry:PI / 2 - a, moss:1 }); if (i % 2) p.stone('#b9b3a2', 3.7 * cos(a), 12.95, 3.7 * sin(a), 1, 1, .6, { ry:PI / 2 - a, moss:.9 }); }
  for (let i = 0; i < TOWER.steps; i++) { const a = stepAt(i), y = (i + 1) * TOWER.floor / TOWER.steps; p.stone(T.grey, 2.2 * cos(a), y - .19, 2.2 * sin(a), .98, .36, 1.75, { ry:PI / 2 - a, moss:.2 }); }
  p.turned(T.grey, [[1.02, 0], [1.02, .1]], 12, 0, 0, 0, { surf:2 });
  // 平台：木梁和木板，留出梯口
  for (let i = -5; i <= 5; i++) { const x = i * .52, half = sqrt(max(0, 3.05 ** 2 - x * x)), z0 = x < -1.2 ? -.4 : .1; if (half < .5) continue; p.beam(i % 2 ? C.wood : C.woodDark, x, TOWER.floor - .05, (z0 + half) / 2, .5, .09, half - z0, { moss:.3 }); }
  for (const x of [-.9, 1.4]) p.beam(C.woodDark, x, TOWER.floor - .22, 1.5, .2, .24, 2.7);
  // 火盆和舊旗
  p.turned(C.iron, [[.1, 5.6], [.08, 6.3], [.34, 6.5], [.42, 6.75], [.36, 6.75], [0, 6.6]], 10, 1.5, 0, .9); p.turned(C.glow, [[.32, 6.7], [.2, 6.95], [0, 7.1]], 8, 1.5, 0, .9, { glow:1.1 });
  for (const [a, y, h, n] of [[.9, 3, 2.4, 130], [2.4, 5, 3.4, 150], [-2.2, 3, 2.2, 110], [-.8, 7, 1.6, 90]]) ivy(p, 4 * cos(a), y, 4 * sin(a), .9, h, n, [cos(a), .2, sin(a)]);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; if (i !== 4) weeds(p, 4.3 * cos(a), 4.3 * sin(a), .8, 18, .34); }
};
export const stepAt = i => PI * .82 - (i + .5) / TOWER.steps * TAU * .86;
export function farTower(p) { const f = [], n = 10; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, t = towerTop((a + b) / 2) + .8; f.push([[3.9 * cos(a), 0, 3.9 * sin(a)], [3.9 * cos(b), 0, 3.9 * sin(b)], [3.9 * cos(b), t, 3.9 * sin(b)], [3.9 * cos(a), t, 3.9 * sin(a)]]); } p.quads('#b9b3a2', f, { surf:2, moss:.5 }); }

// ---- 里程石和村外的矮石牆
export function milestone(p) { p.stone(C.stoneDark, 0, 0, 0, .62, .3, .46, { moss:1 }); p.stone(C.stone, 0, .46, 0, .42, .9, .27, { moss:.5, rz:p.spread(-.05, .05) }); lathe(p, C.stone, [[.21, -.13], [.21, .13]], 14, 0, .9, 0, { rx:PI / 2, surf:2, moss:.7 }); if (p.fine) for (let i = 0; i < 3; i++) p.beam(C.ash, 0, .78 - i * .14, .14, .2 - i * .03, .025, .012, { surf:0 }); weeds(p, 0, .15, .36, 16, .24); }
export const drywall = p => {
  const L = 2.72; let y = -.25;
  for (let row = 0; row < 4; row++) { const h = [.36, .3, .27, .24][row]; let x = -L / 2; while (x < L / 2 - .1) { const w = min(L / 2 - x, p.spread(.36, .7)); p.stone(row ? C.stone : C.stoneDark, x + w / 2, y + h / 2, 0, w, h, .5 - row * .05, { moss:.5 + row * .12, ry:p.spread(-.05, .05) }); x += w; } y += h; }
  for (let x = -L / 2 + .16; x < L / 2; x += .3) p.stone(C.stoneWarm, x, y + .1, 0, .26, p.spread(.2, .32), .42, { rz:p.spread(-.12, .12), moss:.9 });
  weeds(p, 0, .35, 1.1, 18); p.leaves('#f0d35a', .3, .3, .36, .6, .1, .05, 8, .08, [0, .8, .4]);
};
