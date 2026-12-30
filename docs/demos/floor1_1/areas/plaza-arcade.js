// 迴廊的一格，和開口兩側的端牆。局部 +Z 朝外，-Z 朝廣場。
import * as THREE from 'three';
import { collector, at, lathe, moulding, pierced, voussoirs, square, slab } from './plaza-tools.js?v=4';

const { sin, cos, PI, sqrt } = Math;
export const STEP = .32, SPRING = 9.55;
const ROW = 3.5, CROWN = 13.95;      // 柱列離中線的距離、拱上線腳的底
const PALE = '#ffffff', WARM = '#efe5cf', DIM = '#cfc5b0', SHADE = '#a69d8c';

function column(kit, set, x, z, fine, cut, random) {
  const put = (g, hex, y, shade, single) => set.add(g, hex, at(x, y, z), shade, single);
  const sides = fine ? 16 : 8;
  if (fine) {
    // 崩角的方座，分兩層
    const a = cut(1.86, .5, 1.86), b = cut(1.62, .24, 1.62);
    for (const g of [a, b]) g.deleteAttribute('uv');
    put(a, WARM, STEP + .24, y => y < STEP + .05 ? .8 : 1, true); put(b, WARM, STEP + .58, null, true);
  } else { put(slab(1.84, .5, 1.84, 'xXYzZ'), WARM, STEP + .24); put(slab(1.6, .24, 1.6, 'xXzZ'), WARM, STEP + .58); }
  const y0 = STEP + .68;
  const foot = fine ? [[.80, 0], [.84, .07], [.84, .15], [.78, .22], [.69, .25], [.67, .33], [.71, .40], [.65, .48], [.63, .56]] : [[.82, 0], [.82, .2], [.63, .5]];
  put(lathe(foot, sides), WARM, y0, y => y < STEP + .78 ? .8 : 1);
  const body = fine ? [[.625, .55], [.63, 2.2], [.615, 4.4], [.585, 6.4], [.555, 7.3]] : [[.625, .5], [.62, 3], [.555, 7.3]];
  put(lathe(body, sides), PALE, y0, y => y < 2 ? .92 : y > 8 ? .93 : 1);
  if (fine) put(lathe([[.63, 0], [.69, .05], [.69, .15], [.63, .2]], sides), WARM, y0 + 2.3);
  // 柱頭：頸環、鐘形、兩層葉、頂板
  const c = y0 + 7.25;
  put(lathe(fine ? [[.555, 0], [.62, .05], [.62, .12], [.56, .17], [.58, .5], [.68, .8], [.80, .93]] : [[.56, 0], [.62, .1], [.62, .6], [.82, .93]], sides), WARM, c, y => y < c + .3 ? .9 : 1);
  if (fine) for (let tier = 0; tier < 2; tier++) for (let k = 0; k < 8; k++) {
    const t = (k + tier / 2) * PI / 4, h = tier ? .74 : .46, r = tier ? .60 : .585, w = .15;
    const leaf = collector(), rows = [[0, r, w], [h * .6, r + .06, w * 1.1], [h * .92, r + .19, w * .8], [h * .86, r + .27, w * .2]];
    for (let i = 1; i < rows.length; i++) {
      const [ya, za, wa] = rows[i - 1], [yb, zb, wb] = rows[i];
      leaf.quad([-wa, ya, za], [0, ya, za + .04], [0, yb, zb + .04], [-wb, yb, zb]);
      leaf.quad([0, ya, za + .04], [wa, ya, za], [wb, yb, zb], [0, yb, zb + .04]);
    }
    set.add(leaf.geometry(), PALE, at(x, c + .16, z, t));
  }
  if (fine) { put(square([[.4, 0], [.82, .01], [.88, .06], [.88, .2], [.6, .25]]), PALE, c + .92); } else put(slab(1.74, .24, 1.74, 'xXyzZ'), PALE, c + 1.04);
  // 起拱石
  const s = c + 1.16;
  put(slab(1.34, SPRING - s + .02, 1.34, 'xXzZ'), WARM, (s + SPRING) / 2);
}

export function buildBay(kit, { fine, mid, step }) {
  const set = collector(), random = kit.randomizer(fine ? 9 : 10), cut = kit.stoneCutter(77);
  const scale = z => (mid + z) / mid, W = 2 * mid * Math.tan(step / 2);
  const width = z => W * scale(z);
  for (const s of [-1, 1]) {
    const z = s * ROW, w = width(z), r = w / 2 - .7, face = new THREE.Matrix4().makeRotationY(s > 0 ? 0 : PI).setPosition(0, 0, z);
    const put = (g, hex, x, y, d, shade) => set.add(g, hex, face.clone().multiply(at(x, y, d)), shade);
    column(kit, set, -width(z) / 2, z, fine, cut, random);
    // 拱牆。底邊沿拱走，不留看不見的面。
    const n = fine ? 18 : 10, sill = CROWN + .1;
    const arch = i => { const a = PI - PI * i / n; return [cos(a) * r, SPRING + sin(a) * r]; };
    const rise = r + .1 > CROWN - SPRING ? (CROWN - SPRING - .25) / r : 1;
    const front = collector(), long = r * PI / n;
    for (const d of [1, -1]) for (let i = 0; i < n; i++) {
      const [xa, ya] = arch(i), [xb, yb] = arch(i + 1), k = v => SPRING + (v - SPRING) * rise;
      const q = [[xa, k(ya), d * .52], [xb, k(yb), d * .52], [xb, sill, d * .52], [xa, sill, d * .52]];
      front.quad(...(d > 0 ? q : q.reverse()), d > 0 ? PALE : WARM);
      if (d > 0) front.quad([xa, k(ya), -.52], [xb, k(yb), -.52], [xb, k(yb), .52], [xa, k(ya), .52], '#e4d9c2', [[0, i * long], [0, i * long + long], [1.04, i * long + long], [1.04, i * long]]);
    }
    for (const e of [-1, 1]) for (const d of [1, -1]) {
      const x0 = e < 0 ? -w / 2 : r, x1 = e < 0 ? -r : w / 2, q = [[x0, SPRING, d * .52], [x1, SPRING, d * .52], [x1, sill, d * .52], [x0, sill, d * .52]];
      front.quad(...(d > 0 ? q : q.reverse()), d > 0 ? PALE : WARM);
    }
    put(front.geometry(), PALE, 0, 0, 0);
    // 拱石和鎖石，朝外的一面
    if (fine) voussoirs(set, { r:r - .02, thick:.46, depth:.13, n:15, y:SPRING, z:s * z + .5, turn:s > 0 ? 0 : PI, hex:WARM, random, key:.3 });
    else {
      const g = new THREE.RingGeometry(r - .02, r + .46, 10, 1, 0, PI);
      put(g, WARM, 0, SPRING, .6);
      put(slab(.6, .9, .3), PALE, 0, SPRING + r + .32, .6);
    }
    // 拱上線腳、盲拱帶、簷口
    put(moulding([[.52, 0], [.62, .05], [.68, .2], [.68, .32], [.56, .4]], w), PALE, 0, CROWN, 0);
    const a0 = CROWN + .4, a1 = 16.95, few = fine ? 6 : 3, h = a1 - a0;
    const holes = [-1, 0, 1].map(i => [i * w * .27, w * .088, 1.35, .42]);
    put(pierced(-w / 2, w / 2, 0, h, .24, holes, few), PALE, 0, a0, .46);
    // 暗面離牆面 0.7 公尺，遠看時深度才分得開
    put(new THREE.PlaneGeometry(w * .96, h + .3), SHADE, 0, a0 + h / 2 + .1, -.12);
    put(new THREE.PlaneGeometry(w * .98, .7).rotateX(PI / 2), SHADE, 0, a1 - .04, .22);
    if (fine) for (const [x, q] of holes) {
      put(slab(q * 2 + .3, .12, .2, 'xXYyZ'), WARM, x, a0 + .36, .62);
      put(new THREE.TorusGeometry(q + .05, .05, 4, 8, PI), WARM, x, a0 + 1.35, .6);
    }
    put(moulding(fine ? [[.56, 0], [.68, .06], [.68, .24], [.74, .3], [.74, .52], [1.18, .6], [1.18, .86], [1.3, .95], [1.34, 1.08]] : [[.56, 0], [.7, .1], [.74, .52], [1.18, .6], [1.34, 1.08]], w), PALE, 0, a1 - .12, 0);
    const teeth = fine ? 13 : 6;
    for (let i = 0; i < teeth; i++) put(slab(fine ? .26 : .5, .24, .38), WARM, (i + .5) / teeth * w - w / 2, a1 + .28, .92);
    // 貫通到簷上的壁柱，頂端有小尖頂。
    const px = -w / 2 * s;
    put(slab(.78, 18.08 - SPRING - .5, .3, 'xXZ'), PALE, px, (18.08 + SPRING + .5) / 2, .68);
    put(slab(1.0, .34, .5, 'xXyYZ'), WARM, px, SPRING + .6, .68);
    put(slab(.98, .5, .62, 'xXyYZ'), PALE, px, CROWN + .2, .62);
    put(slab(1.06, 1.12, .9), PALE, px, 17.42, .98);
    put(slab(.72, 1.0, .72, 'xXzZ'), PALE, px, 18.4, 1.1);
    put(square([[.36, 0], [.47, .08], [.47, .2], [.30, .3], [.02, .86]]), WARM, px, 18.88, 1.1);
  }
  vault(set, W, scale, fine);
  // 拱頂上的遮光面，防止陽光穿過屋頂的單層瓦面
  set.quad([-W / 2, 13.95, -ROW], [W / 2, 13.95, -ROW], [W / 2, 13.95, ROW], [-W / 2, 13.95, ROW], SHADE);
  // 橫向拱肋，連接內外兩柱。兩端收入牆內。
  const x = -W / 2, reach = ROW - .52, n = fine ? 12 : 6, rib = .3, top = 13.4;
  const curve = i => { const a = PI - PI * i / n; return [cos(a) * reach, SPRING + sin(a) * 3.2]; };
  for (let i = 0; i < n; i++) {
    const [za, ya] = curve(i), [zb, yb] = curve(i + 1), X = (d, z) => x * scale(z) + d;
    for (const d of [1, -1]) {
      const q = [[X(d * rib, za), ya, za], [X(d * rib, zb), yb, zb], [X(d * rib, zb), top, zb], [X(d * rib, za), top, za]];
      set.quad(...(d > 0 ? q.reverse() : q), WARM);
    }
    set.quad([X(rib, za), ya, za], [X(rib, zb), yb, zb], [X(-rib, zb), yb, zb], [X(-rib, za), ya, za], PALE, [[0, i * .8], [0, i * .8 + .8], [.6, i * .8 + .8], [.6, i * .8]]);
  }
  return set.geometry();
}

// 十字拱頂：兩個筒拱相交，四片拱面在對角線相接。
function vault(set, W, scale, fine) {
  const n = fine ? 9 : 4, a = W / 2 - .3, b = ROW - .52, H = 3.62, white = new THREE.Color('#fbf5e8');
  const curve = u => sqrt(Math.max(0, 1 - u * u)), wave = i => sin((i / n - .5) * PI);
  const position = [], normal = [], fab = [], P = [new THREE.Vector3(), new THREE.Vector3()], N = new THREE.Vector3();
  const point = (u, v) => [u * a * scale(v * b), SPRING + H * Math.max(curve(u), curve(v)), v * b];
  // 每片拱面以對角線為界；u 為沿跨度，k 為由中心到牆的比例
  for (const [across, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]]) for (let i = 0; i < n; i++) for (let j = 0; j < (fine ? 3 : 1); j++) {
    const J = fine ? 3 : 1, uv = (p, q) => { const s = wave(p), e = sign * (Math.abs(s) + (1 - Math.abs(s)) * q / J); return across ? [e, s] : [s, e]; };
    const c = [uv(i, j), uv(i + 1, j), uv(i + 1, j + 1), uv(i, j + 1)];
    for (const f of [[0, 1, 2], [0, 2, 3]]) {
      let pts = f.map(q => ({ p:point(...c[q]), c:c[q] }));
      P[0].fromArray(pts[1].p).sub(new THREE.Vector3(...pts[0].p)); P[1].fromArray(pts[2].p).sub(new THREE.Vector3(...pts[0].p));
      if (N.crossVectors(P[0], P[1]).lengthSq() < 1e-9) continue;
      if (N.y > 0) pts = [pts[0], pts[2], pts[1]];
      for (const { p, c:[u, v] } of pts) {
        const s = Math.min(.985, Math.max(-.985, across ? v : u)), slope = H * s / sqrt(1 - s * s) / (across ? b : a);
        N.set(across ? 0 : -slope, -1, across ? -slope : 0).normalize();
        position.push(...p); normal.push(N.x, N.y, N.z);
        fab.push(across ? p[0] : p[2], Math.asin(s) * (across ? b : a) + 20, 0);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('fab', new THREE.Float32BufferAttribute(fab, 3));
  set.add(g, white, null, y => .84 + .16 * Math.min(1, (y - SPRING) / 2.6));
  if (!fine) return;
  // 對角拱肋和中央圓花
  const m = n, t = .13;
  for (const d of [1, -1]) for (let i = 0; i < m; i++) {
    const e = [i, i + 1].map(k => { const s = sin((k / m - .5) * PI), [x, y, z] = point(s, s * d); return [x, y, z]; });
    const o = [t * d * -.68, t * .73], q = (p, k, y) => [p[0] + o[0] * k, p[1] + y, p[2] + o[1] * k];
    const [A, B] = e;
    const faces = [[q(A, 1, -.2), q(B, 1, -.2), q(B, -1, -.2), q(A, -1, -.2)], [q(A, 1, .1), q(B, 1, .1), q(B, 1, -.2), q(A, 1, -.2)], [q(B, -1, .1), q(A, -1, .1), q(A, -1, -.2), q(B, -1, -.2)]];
    faces.forEach(f => set.quad(...(d > 0 ? f : f.reverse()), WARM));
  }
  set.add(lathe([[.02, -.42], [.2, -.4], [.3, -.3], [.5, -.26], [.56, -.14], [.56, .05]], 12), PALE, at(0, SPRING + H, 0));
}

// 開口兩側的端牆：兩根方墩、一個大拱、山牆。side 為 1 或 -1，朝向開口的一面在局部 +X 或 -X。
export function buildEnd(kit, S, T, place, side) {
  const random = kit.randomizer(31), cut = kit.stoneCutter(12);
  // 端牆自己的座標：+Z 朝開口，X 為廣場半徑方向
  const frame = place.clone().multiply(new THREE.Matrix4().makeRotationY(side * PI / 2));
  const put = (g, hex, x, y, z, shade, single) => S.add(g, hex, frame.clone().multiply(at(x, y, z)), shade, single);
  const r = 2.35, spring = 8.4;
  for (const s of [-1, 1]) {
    const x = s * 3.6;
    const a = cut(2.7, .7, 2.5), b = cut(2.42, .5, 2.22);
    a.deleteAttribute('uv'); b.deleteAttribute('uv');
    put(a, WARM, x, .35, 0, y => y < .1 ? .8 : 1, true); put(b, WARM, x, .94, 0, null, true);
    put(square([[1.08, 0], [1.0, .16], [.98, .3]]), WARM, x, 1.18, 0);
    put(new THREE.BoxGeometry(1.94, 15.6, 1.84), PALE, x, 9.2, 0, y => y < 2 ? .92 : 1);
    // 凹入的豎板邊框
    for (const q of [-1, 1]) put(new THREE.BoxGeometry(.2, 6.2, .1), WARM, x + q * .62, 4.9, .95);
    for (const y of [1.8, 8]) put(new THREE.BoxGeometry(1.44, .2, .1), WARM, x, y, .95);
    put(square([[.98, 0], [1.1, .08], [1.1, .3], [1.18, .38], [1.18, .52], [1.0, .6]]), WARM, x, spring - .4, 0);
    put(square([[.98, 0], [1.12, .1], [1.12, .34], [1.0, .42]]), PALE, x, CROWN, 0);
    put(square([[.98, 0], [1.12, .12], [1.12, .4], [1.4, .52], [1.4, .8], [1.5, .98]]), PALE, x, 16.9, 0);
    // 墩頂的方座和尖頂
    put(square([[.95, 0], [.95, .8], [1.12, .9], [1.12, 1.1], [.7, 1.24], [.16, 2.5], [.26, 2.7], [.02, 3.0]]), PALE, x, 17.86, 0);
  }
  // 端頭兩級台階，封住迴廊地面的斷口
  for (const [top, reach, long] of [[STEP, 1.0, 12.3], [STEP / 2, 1.45, 13]]) for (let i = 0; i < 7; i++) {
    const w = long / 7, k = .95 + random() * .1;
    put(slab(w - .012, top + .1, reach + .3, 'xXYZ'), new THREE.Color('#f0e7d3').multiplyScalar(k), side * .55 + (i - 3) * w, (top - .1) / 2 + .002, (reach - .3) / 2, y => y < .06 ? .8 : 1, true);
  }
  put(pierced(-2.7, 2.7, STEP, 17.9, 1.1, [[0, r, spring, STEP + .001]], 16), PALE, 0, 0, 0);
  for (const f of [0, 1]) {
    const m = frame.clone().multiply(new THREE.Matrix4().makeRotationY(f * PI)), set = collector();
    voussoirs(set, { r:r - .03, thick:.5, depth:.16, n:15, y:spring, z:.52, hex:WARM, random, key:.34 });
    S.add(set.geometry(), PALE, m);
  }
  put(moulding([[.55, 0], [.68, .08], [.68, .32], [.58, .4]], 5.4), PALE, 0, CROWN, 0);
  put(moulding([[.55, 0], [.7, .12], [.7, .4], [1.0, .52], [1.0, .8], [1.1, .98]], 5.4), PALE, 0, 16.9, 0);
  // 圓形徽記和三個盲拱
  put(new THREE.TorusGeometry(.78, .12, 6, 24), WARM, 0, 12.6, .58);
  put(new THREE.CircleGeometry(.74, 24), SHADE, 0, 12.6, .60);
  put(new THREE.OctahedronGeometry(.44).scale(1, 1.25, .35), PALE, 0, 12.6, .58);
  for (const x of [-1.6, 0, 1.6]) {
    const s = kit.roundHead(.46, 1.2);
    put(new THREE.ShapeGeometry(s, 6), SHADE, x, 14.9, .60);
    put(new THREE.TorusGeometry(.5, .06, 4, 10, PI), WARM, x, 16.1, .57);
    put(new THREE.BoxGeometry(1.2, .14, .2), WARM, x, 14.84, .62);
  }
  // 山牆，封住屋頂端面
  const gable = new THREE.Shape([[-5.5, 0], [5.5, 0], [0, 1.66]].map(p => new THREE.Vector2(...p)));
  put(new THREE.ExtrudeGeometry(gable, { depth:.7, bevelEnabled:false }), PALE, 0, 17.86, -.25);
}
