// 近景零件：有倒角的石塊、拱石、破口灰泥、筒瓦、托架、菱格窗。零件的 +Z 向外，原點在牆面。
// 每種零件有自己的可見距離，由零長出來，所以走近時不會突然彈現。
// 光滑度為負代表質地：-1 石，-2 直紋木，-3 橫紋木，-4 陶瓦。
import { IRON, leafShape, maker, PARTS, reveal } from '../../shared/buildings/houses-shapes.js';
import * as THREE from 'three';

const { sin, cos, PI, sqrt, floor, min, max, abs } = Math;
const TIMBER = '#7c5f45', DEEP = '#4f3a28', MORTAR = '#5d5344';
const ROCKS = ['#fbf6ea', '#e9e1d2', '#f3ecde', '#d9d1c2', '#efe6d6', '#e2d6c2', '#cfc8bb', '#f7efe0'];
const chance = seed => { let k = seed; return (a = 0, b = 1) => { k = sin(k * 91.7 + 12.9898) * 43758.5453; k -= floor(k); return a + (b - a) * k; }; };
const dim = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
const ROCK = { tint:1, gloss:-1 }, CUT = { more:{ tint:2, gloss:-1 } };

// 一塊鑿過的石。正面四角不齊，四周有倒角。hide 略去的側面：l r t d
function rock(m, x, y, w, h, z0, z1, r, { hide = '', bevel = .042, more = ROCK, hexes = ROCKS, soft = .014 } = {}) {
  const hex = hexes[floor(r() * hexes.length)], b = min(bevel, w * .3, h * .3), j = () => r(-soft, soft), chip = floor(r() * 7);
  const outer = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => [x + p * w / 2 + j() * .6, y + q * h / 2 + j() * .6, z1 - b * r(.8, 1.3)]);
  const inner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q], i) => { const c = i === chip ? 2.3 : r(.8, 1.4); return [x + p * (w / 2 - b * c), y + q * (h / 2 - b * c), z1 + j() * .7 - (i === chip ? .012 : 0)]; });
  // 倒角的法線由正面漸變到側面，石塊看來是磨圓的
  const c = new THREE.Color(hex), side = [[0, -1], [1, 0], [0, 1], [-1, 0]], nI = [[-.11, -.11], [.11, -.11], [.11, .11], [-.11, .11]].map(([p, q]) => [p, q, .9]), nO = [[-.62, -.62], [.62, -.62], [.62, .62], [-.62, .62]].map(([p, q]) => [p, q, .42]);
  soft4(m, inner, nI, c, more);
  const tone = [.80, .94, 1, .94];
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; soft4(m, [outer[i], outer[n], inner[n], inner[i]], [nO[i], nO[n], nI[n], nI[i]], dim(hex, tone[i]), more); }
  const back = outer.map(p => [p[0], p[1], z0]), name = 'drtl';
  for (let i = 0; i < 4; i++) if (!hide.includes(name[i])) { const n = (i + 1) % 4, d = [side[i][0], side[i][1], .12]; soft4(m, [back[i], back[n], outer[n], outer[i]], [d, d, nO[n], nO[i]], dim(hex, .62), more); }
}
// 自訂法線的四邊形
function soft4(m, p, n, hex, more) {
  const g = new THREE.BufferGeometry(), k = [0, 1, 2, 0, 2, 3];
  g.setAttribute('position', new THREE.Float32BufferAttribute(k.flatMap(i => p[i]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.flatMap(i => { const [a, b, c] = n[i], l = Math.hypot(a, b, c); return [a / l, b / l, c / l]; }), 3));
  m.add(g, hex, { ...more, smooth:true });
}
// 一圈拱石。內緣為半橢圓
function vault(m, hw, spring, rise, t, n, z0, z1, r, more = ROCK) {
  const at = (a, k) => [cos(a) * (hw + t * k), spring + sin(a) * (rise + t * k)];
  for (let i = 0; i < n; i++) {
    const a = PI - PI * i / n, b = PI - PI * (i + 1) / n, g = .014, key = i === (n - 1) / 2, k1 = key ? 1.22 : r(.92, 1.08), zf = z1 + (key ? .025 : r(-.012, .012)), hex = ROCKS[floor(r() * 8)];
    const o = [at(a - g, 0), at(b + g, 0), at(b + g, k1), at(a - g, k1)], e = .028, mid = [(o[0][0] + o[1][0] + o[2][0] + o[3][0]) / 4, (o[0][1] + o[1][1] + o[2][1] + o[3][1]) / 4];
    const inn = o.map(p => { const x = mid[0] - p[0], y = mid[1] - p[1], l = Math.hypot(x, y); return [p[0] + x / l * e * 1.5, p[1] + y / l * e * 1.5, zf]; }), out = o.map(p => [...p, zf - e]);
    m.quad(...inn, hex, more);
    for (let j = 0; j < 4; j++) { const q = (j + 1) % 4; m.quad(out[j], out[q], inn[q], inn[j], dim(hex, j ? .95 : .75), more); }
    m.quad([...at(a, 0), z0], [...at(b, 0), z0], out[1], out[0], dim(hex, .5), { ...more, glow:.10 });
    m.quad(out[3], out[2], [o[2][0], o[2][1], 0], [o[3][0], o[3][1], 0], dim(hex, .7), more);
    m.quad([...at(a, .02), z1 - .06], [...at(b, .02), z1 - .06], [...at(b, .95), z1 - .06], [...at(a, .95), z1 - .06], MORTAR);
  }
}
// 粗木條，四邊有倒角。dir 為 y 或 x
function timber(m, x, y, z, w, h, d, r, { hex = '#ffffff', tint = 1, grain = w > h ? -3 : -2, rz = 0 } = {}) {
  // 正面較深，磨損的邊較淺
  const b = min(.024, w * .2, h * .2), o = { tint, gloss:grain, x, y, z, rz }, W = w / 2, H = h / 2, D = d / 2, j = () => r(-.007, .007);
  const f = [[-W + b, -H + b, D + j()], [W - b, -H + b, D + j()], [W - b, H - b, D + j()], [-W + b, H - b, D + j()]], e = [[-W, -H, D - b], [W, -H, D - b], [W, H, D - b], [-W, H, D - b]], k = e.map(p => [p[0], p[1], -D]);
  m.quad(...f, dim(hex, .74), o);
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; m.quad(e[i], e[n], f[n], f[i], dim(hex, i ? 1 : .8), o); m.quad(k[i], k[n], e[n], e[i], dim(hex, i ? .72 : .45), o); }
}
// 彎木。沿弧線由 (x0,y0) 到 (x1,y1)，向 bow 一邊彎
function bent(m, x0, y0, x1, y1, bow, w, z0, z1, hex, o, n = 4) {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, p = i => { const t = i / n, q = bow * 4 * t * (1 - t); return [x0 + dx * t + nx * q, y0 + dy * t + ny * q]; };
  const side = (i, s) => { const c = p(i), a = p(max(0, i - .5)), b = p(min(n, i + .5)), tx = b[0] - a[0], ty = b[1] - a[1], k = Math.hypot(tx, ty); return [c[0] - ty / k * w / 2 * s, c[1] + tx / k * w / 2 * s]; };
  for (let i = 0; i < n; i++) {
    const a = side(i, -1), b = side(i + 1, -1), c = side(i + 1, 1), d = side(i, 1);
    m.quad([...a, z1], [...b, z1], [...c, z1], [...d, z1], hex, o);
    m.quad([...d, z1], [...c, z1], [...c, z0], [...d, z0], dim(hex, .85), o); m.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], dim(hex, .55), o);
  }
}

// 菱格鉛條，寬 1 高 1.2 的窗
function lattice(m, z, w, y0, y1, step) {
  const k = 1.5, t = .0125;
  for (const s of [1, -1]) for (let c = -3; c <= 3.001; c += step) {
    // 直線 x = c + s*(y-y0)/k ，剪在窗內
    let a = y0, b = y1; const X = y => c + s * (y - y0) / k, Y = x => y0 + (x - c) * k * s;
    const lo = min(Y(-w), Y(w)), hi = max(Y(-w), Y(w)); a = max(a, lo); b = min(b, hi);
    if (b - a < .03) continue;
    const p = [[X(a) - t, a, z], [X(a) + t, a, z], [X(b) + t, b, z], [X(b) - t, b, z]];
    m.quad(...p, '#2a2622');
  }
}

export const FINE = {
  window() {
    const m = maker(), r = chance(.31), D = .27;
    // 窗洞的側面，近玻璃處較暗，夜裡接到窗光
    const x = .51, o = { tint:1, glow:.11 };
    for (const [a, b, k] of [[-D, -.10, '#8d877b'], [-.10, 0, '#c4bfb4']]) {
      m.quad([-x, 1.21, a], [-x, 1.21, b], [-x, 0, b], [-x, 0, a], k, o); m.quad([x, 1.21, b], [x, 1.21, a], [x, 0, a], [x, 0, b], k, o);
      m.quad([-x, 1.21, a], [x, 1.21, a], [x, 1.21, b], [-x, 1.21, b], dim(k, .6), o); m.quad([-x, 0, b], [x, 0, b], [x, 0, a], [-x, 0, a], k, { ...o, glow:.2 });
    }
    // 玻璃分成四格寬、四格高，每格亮度不同
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const a = -.46 + i * .23, b = .04 + j * .28, spot = 1 - Math.hypot(i - 1.5, j - 1.2) * .22;
      m.quad([a, b, -.21], [a + .23, b, -.21 + r(-.004, .004)], [a + .23, b + .28, -.21], [a, b + .28, -.21 + r(-.004, .004)], ['#2a3a42', '#34444a', '#3b3d38', '#25343d'][floor(r() * 4)], { gloss:.95, glow:max(.3, spot) * r(.72, 1.12) });
    }
    lattice(m, -.196, .45, .05, 1.16, .165);
    for (const s of [1, -1]) timber(m, s * .47, .6, -.165, .08, 1.2, .12, r, { tint:0, hex:TIMBER });
    timber(m, 0, 1.165, -.165, .9, .085, .12, r, { tint:0, hex:TIMBER }); timber(m, 0, .035, -.165, .9, .08, .12, r, { tint:0, hex:TIMBER }); timber(m, 0, .6, -.168, .06, 1.1, .1, r, { tint:0, hex:TIMBER });
    return m.finish();
  },
  shutters() {
    const m = maker(), r = chance(.77);
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++) timber(m, s * (.60 + i * .158), .6 + r(-.012, .012), .05 + i * .012, .15, 1.2, .045, r, { hex:['#ffffff', '#e6e6e6', '#f4f4f4'][(i + (s > 0 ? 1 : 0)) % 3] });
      for (const y of [.17, 1.03]) timber(m, s * .758, y, .092, .46, .1, .035, r, { hex:'#dcdcdc' });
      timber(m, s * .758, .6, .09, .09, .92, .03, r, { hex:'#d2d2d2', rz:s * .42 });
      for (const y of [.24, .96]) m.box(s * .62, y, .118, .26, .035, .012, IRON);
    }
    return m.finish();
  },
  // 寬 1.1、高 2.1 的門，石門框和石楣
  door() {
    const m = maker(), r = chance(.53);
    leaf(m, r, 2.11);
    for (const s of [1, -1]) for (let i = 0; i < 6; i++) rock(m, s * (.69 + (i % 2 ? .03 : 0)), .20 + i * .352, .24 + (i % 2 ? .08 : 0), .335, -.03, .10 + (i ? 0 : .03), r, CUT);
    for (let i = -2; i <= 2; i++) rock(m, i * .345, 2.24, .33, .27 + (i ? 0 : .07), -.1, .115 + (i ? 0 : .03), r, CUT);
    m.box(0, 2.40, .07, 1.86, .06, .24, '#c9bca4', { gloss:-1 });
    steps(m, r);
    return m.finish();
  },
};
// 店面和花箱的近景
Object.assign(FINE, {
  shop(bare) {
    const m = maker(), r = chance(.47), P = { tint:1, hex:'#ffffff' }, W = { tint:0, hex:TIMBER };
    // 石腳、漆木裙板、三格菱格窗、簷板
    for (let i = 0; i < 4; i++) rock(m, (i - 1.5) * .59, .13, .58, .27, .02, .235 + r(0, .02), r, { hide:'dt', more:{ tint:0, gloss:-1 }, hexes:['#c8bca6', '#b9ae9b', '#d0c5b1'] });
    m.box(0, .56, .1, 2.24, .62, .16, '#a8a8a8', { tint:1, gloss:-2, skip:'bdt' });
    for (let i = 0; i < 3; i++) { const x = (i - 1) * .74; for (const s of [1, -1]) timber(m, x + s * .30, .56, .19, .085, .56, .05, r, P); timber(m, x, .795, .19, .6, .08, .05, r, P); timber(m, x, .325, .19, .6, .08, .05, r, P); m.quad([x - .25, .37, .184], [x + .25, .37, .184], [x + .25, .75, .184], [x - .25, .75, .184], '#c4c4c4', { tint:1, gloss:-2 }); }
    m.quad([-1.05, .86, .05], [1.05, .86, .05], [1.05, 2.06, .05], [-1.05, 2.06, .05], '#34444a', { gloss:.95, glow:.85 }); lattice(m, .062, 1.03, .88, 2.05, .19);
    for (const x of [-1.11, 1.11]) { timber(m, x, 1.18, .13, .17, 2.1, .22, r, P); timber(m, x, 2.02, .17, .23, .12, .24, r, P); }
    for (const x of [-.36, .36]) timber(m, x, 1.46, .1, .085, 1.2, .13, r, P);
    timber(m, 0, 1.76, .1, 2.1, .06, .1, r, P); timber(m, 0, 2.2, .14, 2.42, .27, .22, r, P); timber(m, 0, 2.36, .18, 2.54, .08, .34, r, P);
    timber(m, 0, .885, .27, 2.42, .075, .46, r, W); for (const x of [-.85, 0, .85]) { timber(m, x, .77, .28, .08, .17, .22, r, W); }
    if (bare) return m.finish();
    // 櫃上的貨：麵包、碗、果籃
    const ball = (x, y, z, a, b, hex) => m.add(new THREE.SphereGeometry(1, 7, 4).scale(a, b, a * .8), hex, { x, y, z, ry:r(0, 3), smooth:true });
    for (const [x, hex] of [[-.78, '#9a6a3c'], [.08, '#8c7350'], [.80, '#7a5a3a']]) { m.drum(x, .92, .34, .15, .085, hex, 8, .19, { gloss:-2 }); }
    for (let i = 0; i < 4; i++) { ball(-.78 + (i % 2 - .5) * .15, 1.03 + (i > 2 ? .06 : 0), .34 + (i > 1 ? .06 : -.05), .095, .058, ['#b98246', '#a87038'][i % 2]); ball(.80 + (i % 2 - .5) * .14, 1.03, .34 + (i > 1 ? .07 : -.05), .065, .06, ['#a8432f', '#b8752f'][i % 2]); }
    for (let i = 0; i < 3; i++) ball(.08 + (i - 1) * .11, 1.02, .34 + (i % 2) * .05, .07, .05, ['#6f8a3e', '#7f9a4a'][i % 2]);
    return m.finish();
  },
  crates() {
    const m = maker(), r = chance(.29);
    // 木條釘成的箱：四角立條、上下橫條，內裡是板
    const crate = (x, y, z, s, ry) => {
      const t = s * .13, c = cos(ry), n = sin(ry), put = (u, v, w, a, b, d, hex, g) => m.box(x + u * c + w * n, y + v, z - u * n + w * c, a, b, d, dim(hex, r(.86, 1.08)), { gloss:g, skip:'', ry });
      put(0, s / 2, 0, s * .94, s * .94, s * .94, '#7d6044', -3);
      for (const p of [1, -1]) for (const q of [1, -1]) put(p * (s - t) / 2, s / 2, q * (s - t) / 2, t * 1.12, s, t * 1.12, '#8f7050', -2);
      for (const v of [t / 2, s - t / 2]) for (const p of [1, -1]) { put(0, v, p * (s - t * .8) / 2, s * .8, t, t * .9, '#977654', -3); put(p * (s - t * .8) / 2, v, 0, t * .9, t, s * .8, '#937350', -3); }
    };
    crate(-.42, 0, 0, .62, .1); crate(-.36, .62, .02, .46, .5);
    // 木桶：中間鼓起，兩道鐵箍
    const R = [[.245, 0], [.318, .42], [.245, .82]], N = 10;
    for (let j = 0; j < 2; j++) for (let i = 0; i < N; i++) { const a = i / N * PI * 2, b = (i + 1) / N * PI * 2, p = (t, [q, y]) => [.36 + sin(t) * q, y, .05 + cos(t) * q], n = t => [sin(t), 0, cos(t)]; soft4(m, [p(a, R[j]), p(b, R[j]), p(b, R[j + 1]), p(a, R[j + 1])], [n(a), n(b), n(b), n(a)], dim('#86654a', .82 + .3 * abs(sin(i * 7.7))), { gloss:-2 }); }
    for (const [y, q] of [[.16, .296], [.62, .296]]) m.drum(.36, y, .05, q, .04, '#4a4744', N, q, { open:true });
    m.drum(.36, .77, .05, .225, .012, '#5d4631', N); 
    m.drum(.02, 0, .55, .19, .28, '#a8875a', 9, .25, { gloss:-3, open:true }); m.drum(.02, .26, .55, .262, .04, '#b8966a', 9, .262, { gloss:-3 });
    for (let i = 0; i < 6; i++) { const t = i * 2.4, q = Math.sqrt(i / 6) * .19; m.add(new THREE.SphereGeometry(.08, 5, 3), dim('#ffffff', r(.8, 1)), { tint:2, x:.02 + cos(t) * q, y:.33 + (i < 3 ? .05 : 0), z:.55 + sin(t) * q, smooth:true }); }
    return m.finish();
  },
  pots() {
    const m = maker(), r = chance(.71);
    m.quad([-.44, .33, .16], [.44, .33, .16], [.44, .33, -.16], [-.44, .33, -.16], '#3b2c20');
    for (const s of [1, -1]) { m.box(0, .17, s * .19, .96, .30, .04, '#8d5b40', { gloss:-4, skip:'d' }); m.box(s * .47, .17, 0, .04, .30, .36, '#855339', { gloss:-4, skip:'d' }); m.box(0, .345, s * .205, 1.04, .07, .06, '#a06a4c', { gloss:-4, skip:'' }); m.box(s * .50, .345, 0, .06, .07, .40, '#a06a4c', { gloss:-4, skip:'' }); }
    for (let i = 0; i < 46; i++) { const t = i * 2.4, q = Math.sqrt((i + .5) / 46), x = cos(t) * q * .50, z = sin(t) * q * .23, y = .42 + (1 - q * q) * .20 + r(0, .07);
      m.add(leafShape(.105 + r(0, .06)), ['#48713a', '#5a8745', '#3d6333', '#6a9550'][floor(r() * 4)], { x, y, z, rx:-.5 - r(0, .8), ry:x * 1.6 + r(-.5, .5) + (i % 2 ? PI : 0), rz:PI + r(-.7, .7) }); }
    for (let i = 0; i < 11; i++) { const t = i * 2.4 + 1, q = Math.sqrt((i + .5) / 11), x = cos(t) * q * .43, z = sin(t) * q * .19 + .03, y = .53 + (1 - q * q) * .17 + r(0, .05), s = r(.04, .058); m.add(new THREE.ConeGeometry(s, s * .55, 6, 1, true).rotateX(PI), '#ffffff', { tint:1, x, y, z, rx:.7, ry:x }); m.add(new THREE.OctahedronGeometry(s * .32), '#e2c05a', { x, y:y + s * .2, z:z + s * .25 }); }
    return m.finish();
  },
});
// 煙囪和天窗的近景
Object.assign(FINE, {
  chimney() {
    const m = maker(), r = chance(.83), stone = (w, y, d, h, n) => { for (const [ry, len, off] of [[0, w, d / 2], [PI / 2, d, w / 2], [PI, w, d / 2], [-PI / 2, d, w / 2]]) {
      const t = maker(); let x = -len / 2; for (let i = 0; i < n; i++) { const s = i === n - 1 ? len / 2 - x : len / n * r(.7, 1.3); rock(t, x + s / 2, y + h / 2, s - .012, h - .014, -.04, off + r(.0, .03), r, { ...CUT, hide:'drtl' }); x += s; }
      const raw = t.finish(), c = cos(ry), q = sin(ry);
      for (let i = 0; i < raw.at.length; i += 9) { const g = new THREE.BufferGeometry(), p = [], a = []; for (let k = i; k < i + 9; k += 3) { p.push(raw.at[k] * c + raw.at[k + 2] * q, raw.at[k + 1], -raw.at[k] * q + raw.at[k + 2] * c); a.push(raw.normal[k] * c + raw.normal[k + 2] * q, raw.normal[k + 1], -raw.normal[k] * q + raw.normal[k + 2] * c); }
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(a, 3)); m.add(g, new THREE.Color(raw.colour[i], raw.colour[i + 1], raw.colour[i + 2]), { ...CUT.more, smooth:true }); }
    } };
    m.box(0, .75, 0, .72, 1.9, .58, '#8d8069', { gloss:-1, skip:'dt' });
    for (let i = 0; i < 6; i++) stone(.76 + r(-.02, .02), -.1 + i * .27, .62, .27, 2);
    stone(.98, 1.52, .84, .13, 3); m.box(0, 1.64, 0, .94, .05, .80, '#cdbd9f', { gloss:-1, skip:'d' });
    for (const s of [1, -1]) { m.drum(s * .19, 1.66, 0, .13, .30, '#b9603a', 9, .105, { open:true, gloss:-4 }); m.drum(s * .19, 1.95, 0, .135, .06, '#c86f43', 9, .135, { gloss:-4 }); m.drum(s * .19, 1.965, 0, .09, .05, '#2b1a14', 7); }
    return m.finish();
  },
  dormer() {
    const m = maker(), r = chance(.91), S = { more:{ gloss:-1 }, hexes:['#dac8a6', '#cfbb96', '#e2d2b3', '#c8b48f'] };
    m.box(0, .3, -.5, 1.3, 1.4, 1.4, '#e8e8e8', { tint:1, skip:'bdt' });
    m.quad([-.65, 1, .2], [.65, 1, .2], [0, 1.5, .2], [0, 1.5, .2], '#e0e0e0', { tint:1 });
    m.quad([-.31, .15, .208], [.31, .15, .208], [.31, .85, .208], [-.31, .85, .208], '#2c3a40', { gloss:.95, glow:.95 }); lattice(m, .216, .30, .16, .84, .15);
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) rock(m, s * (.43 + (i % 2) * .03), .24 + i * .25, .22 + (i % 2) * .07, .24, .2, .27 + r(0, .02), r, S);
    for (let i = -1; i <= 1; i++) rock(m, i * .30, .93, .29, .17, .2, .28 + (i ? 0 : .02), r, S); rock(m, 0, .06, 1.1, .13, .2, .33, r, S);
    const tilt = Math.atan2(.67, .84), len = Math.hypot(.67, .84) + .06;
    for (const s of [1, -1]) {
      const q = [[s * .84, .88, .40], [s * .84, .88, -2.1], [0, 1.55, -2.1], [0, 1.55, .40]]; m.quad(...(s > 0 ? q : q.reverse()), '#6a5a50', { tint:2, gloss:-4 });
      timber(m, s * .43, 1.19, .37, len + .1, .12, .08, r, { tint:0, hex:TIMBER, rz:-s * tilt });
      for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const k = r(.6, 1), t = (j + .5) / 3, own = r() < .2;
        // 圓面朝外，軸沿斜面
        const half = new THREE.CylinderGeometry(.10, .128, len / 3 + .05, 5, 1, true, -PI / 2, PI); half.rotateY(s * PI / 2); half.rotateZ(s * (PI / 2 - tilt));
        m.add(half, own ? ['#cf9468', '#d9a57c', '#8d4a30'][floor(r() * 3)] : new THREE.Color(k, k * .93, k * .86), { tint:own ? 0 : 2, gloss:-4, x:s * (.02 + .84 * t), y:1.57 - .67 * t + (j % 2) * .004, z:.27 - i * .27 + r(-.01, .01), smooth:true }); }
    }
    return m.finish();
  },
});
function leaf(m, r, tall) {
  reveal(m, 1.12, tall, .3, '#8f897e', false);
  m.quad([-.56, 0, -.262], [.56, 0, -.262], [.56, tall, -.262], [-.56, tall, -.262], '#17110c');   // 門板後的暗底，板縫才不透光
  for (let i = 0; i < 6; i++) timber(m, (i - 2.5) * .183, 1.05, -.23, .176, 2.1, .06 + r(0, .02), r, { hex:['#ffffff', '#dcdcdc', '#f3f3f3', '#cfcfcf', '#ededed'][i % 5] });
  for (const y of [.42, 1.6]) { m.box(-.1, y, -.175, .82, .075, .03, IRON); for (const x of [-.42, -.2, .02, .24]) m.box(x, y, -.155, .03, .03, .02, '#6d7780'); }
  m.add(new THREE.TorusGeometry(.065, .014, 5, 9), '#a98a55', { x:.36, y:1.02, z:-.155, gloss:.7 });
}
function steps(m, r) {
  for (let i = 0; i < 3; i++) slab(m, (i - 1) * .5, .13, .06, .49, .14, .5, r);
  for (let i = 0; i < 4; i++) slab(m, (i - 1.5) * .47, .05, .34, .46, .12, .6, r);
}
// 平放的石板
function slab(m, x, y, z, w, h, d, r) {
  const hex = ROCKS[floor(r() * 8)], b = .022, W = w / 2, D = d / 2, o = { gloss:-1 }, c = new THREE.Color('#cbbda2').multiply(new THREE.Color(hex)), j = () => r(-.01, .01);
  const t = [[-W + b, D - b], [W - b, D - b], [W - b, -D], [-W + b, -D]].map(p => [x + p[0] + j(), y + h / 2 + j() * .5, z + p[1] + j()]), e = [[-W, D], [W, D], [W, -D], [-W, -D]].map(p => [x + p[0], y + h / 2 - b, z + p[1]]);
  m.quad(...t, c, o); for (let i = 0; i < 4; i++) if (i !== 2) { const n = (i + 1) % 4; m.quad(e[i], e[n], t[n], t[i], c, o); m.quad([e[i][0], y - h / 2, e[i][2]], [e[n][0], y - h / 2, e[n][2]], e[n], e[i], dim(c, .75), o); }
}

// 角石：六層厚石，一長一短咬合，層層相接。長短與牆面著色器的底色相同
function corner(plain) {
  const m = maker(), r = chance(.23), n = 6, H = 2.7 / n, o = ROCK, e = .026, g = .004;
  for (let i = 0; i < n; i++) {
    const y0 = i * H + g, y1 = (i + 1) * H - g, out = .040 + r(-.006, .008) + (i ? 0 : .034), hex = ROCKS[floor(r() * 8)], long = i % 2 === 0;
    for (const [front, w0] of [[true, long ? .60 : .46], [false, long ? .46 : .60]]) {
      const w = w0 + r(-.03, .03), at = (u, y, z) => front ? [u, y, z] : [z, y, u], N = (u, y, z) => front ? [u, y, z] : [z, y, u], tone = front ? 1 : .96;
      const put = (p, k, t = 1) => { if (!front) { p = [p[1], p[0], p[3], p[2]]; k = [k[1], k[0], k[3], k[2]]; } soft4(m, p, k, dim(hex, t * tone), o); };
      if (plain) { put([at(-w, y0, out), at(out, y0, out), at(out, y1, out), at(-w, y1, out)], [N(-.2, -.1, 1), N(.4, -.1, 1), N(.4, .2, 1), N(-.2, .2, 1)]); continue; }
      const j = () => r(-.007, .007), a = [-w + e + j(), y0 + e, out + j()], b = [out - e, y0 + e, out], c = [out - e, y1 - e, out], d = [-w + e + j(), y1 - e, out + j()], q = out - e;
      const inn = [N(-.08, -.08, .98), N(.1, -.08, .98), N(.1, .08, .98), N(-.08, .08, .98)];
      put([at(...a), at(...b), at(...c), at(...d)], inn);
      put([at(-w, y1, q), at(...d), at(...c), at(q, y1, q)].reverse(), [N(-.3, .6, .7), inn[3], inn[2], N(.3, .6, .7)].reverse(), 1);
      put([at(-w, y0, q), at(q, y0, q), at(...b), at(...a)], [N(-.3, -.5, .8), N(.3, -.5, .8), inn[1], inn[0]], .84);
      put([at(-w, y0, .0), at(-w, y0, q), at(-w, y1, q), at(-w, y1, .0)], [N(-1, 0, .6), N(-.8, -.2, .8), N(-.8, .2, .8), N(-1, 0, .6)], .8);
      put([at(-w, y0, q), at(...a), at(...d), at(-w, y1, q)], [N(-.8, -.2, .5), inn[0], inn[3], N(-.8, .2, .5)], .92);
    }
    if (!plain) soft4(m, [[out - e, y0 + e, out], [out, y0 + e, out - e], [out, y1 - e, out - e], [out - e, y1 - e, out]], [[.5, -.2, .8], [.8, -.2, .5], [.8, .2, .5], [.5, .2, .8]], dim(hex, 1.04), o);
  }
  // 石縫的底
  m.quad([-.40, 0, .022], [.022, 0, .022], [.022, 2.7, .022], [-.40, 2.7, .022], '#8a7e6a'); m.quad([.022, 0, .022], [.022, 0, -.40], [.022, 2.7, -.40], [.022, 2.7, .022], '#8a7e6a');
  return m.finish();
}
// 封起的舊窗：石拱、窗台和略為凹入的砌石
function niche(plain) {
  const m = maker(), r = chance(.39), hw = .46, spring = .98, rise = .34, n = 10, o = ROCK;
  const edge = [[-hw, 0], [hw, 0], ...Array.from({ length:n + 1 }, (_, i) => { const a = PI * i / n; return [cos(a) * hw, spring + sin(a) * rise]; })];
  for (let i = 1; i < edge.length - 1; i++) m.quad([...edge[0], .012], [...edge[i], .012], [...edge[i + 1], .012], [...edge[0], .012], '#5b5244', { tint:0, gloss:-1 });
  // 內裡的石塊，每行錯開
  const rows = [.02, .29, .53, .79, 1.02, 1.24];
  for (let j = 0; j < 5; j++) { const y0 = rows[j], y1 = rows[j + 1], t = max(0, (y1 - spring) / rise), half = hw * sqrt(max(.05, 1 - t * t)) - .02; let x = -half; while (x < half - .06) { let w = r(.24, .42); if (half - x - w < .16) w = half - x; const X = x + w / 2, Y = (y0 + y1) / 2;
    plain ? m.quad([x + .01, y0 + .01, .03], [x + w - .01, y0 + .01, .03], [x + w - .01, y1 - .01, .03], [x + .01, y1 - .01, .03], dim(ROCKS[floor(r() * 8)], .86), o) : rock(m, X, Y, w - .014, y1 - y0 - .014, .01, .034 + r(0, .014), r, { bevel:.026, hide:'drtl', hexes:ROCKS.map(h => '#' + dim(h, .88).getHexString()) }); x += w; } }
  if (plain) { const p = (a, k) => [cos(a) * (hw + .25 * k), spring + sin(a) * (rise + .25 * k)]; for (let i = 0; i < 7; i++) { const a = PI - PI * i / 7, b = PI - PI * (i + 1) / 7; m.quad([...p(a, 0), .09], [...p(b, 0), .09], [...p(b, 1), .09], [...p(a, 1), .09], ROCKS[i], o); }
    for (const s of [1, -1]) m.box(s * .58, .49, .045, .24, .98, .09, ROCKS[2], { ...o, skip:'bdt' }); m.box(0, -.08, .08, 1.5, .16, .16, ROCKS[4], { ...o, skip:'bs' }); return m.finish(); }
  vault(m, hw, spring, rise, .25, 7, .01, .095, r);
  for (const s of [1, -1]) { let y = 0; for (let i = 0; i < 3; i++) { const h = [.36, .30, .32][i]; rock(m, s * (.575 + (i % 2 ? .04 : 0)), y + h / 2, .23 + (i % 2 ? .1 : 0), h - .012, 0, .08 + r(0, .018), r, { hide:'dt' }); y += h; } }
  for (let i = 0; i < 2; i++) rock(m, (i - .5) * .76, -.085, .75, .165, -.02, .165, r);
  return m.finish();
}
// 二樓的木凸窗：托木、裙板、三面菱格窗和小瓦頂。原點在窗台中央
function oriel(plain) {
  const m = maker(), r = chance(.63), W = .72, D = .52, o = { tint:0, hex:TIMBER }, w = (...a) => plain ? m.box(a[0], a[1], a[2], a[3], a[4], a[5], TIMBER, { gloss:a[3] > a[4] ? -3 : -2, skip:'b' }) : timber(m, ...a, r, o), F = 1.30;
  const pane = (a, b, l) => m.quad([a[0], .06, a[1]], [b[0], .06, b[1]], [b[0], F, b[1]], [a[0], F, a[1]], '#34444a', { gloss:.95, glow:.9 });
  pane([-W + .05, D - .05], [W - .05, D - .05]); pane([W - .05, D - .05], [W - .05, 0]); pane([-W + .05, 0], [-W + .05, D - .05]);
  if (!plain) lattice(m, D - .044, W - .06, .06, F, .165);
  // 裙板和上下樑
  for (const x of [-1, 1]) { w(x * (W - .03), .66, D - .05, .11, 1.36, .11); m.box(x * (W - .04), -.20, D / 2, .06, .46, D - .06, '#ffffff', { tint:1, gloss:-2, skip:'bdt' }); m.box(x * (W - .02), F + .04, D / 2, .1, .13, D, TIMBER, { gloss:-3, skip:'b' }); m.box(x * (W - .02), .03, D / 2, .1, .1, D, TIMBER, { gloss:-3, skip:'b' }); m.box(x * (W - .03), .66, .04, .1, 1.3, .08, TIMBER, { gloss:-2, skip:'bdt' }); }
  w(0, .03, D - .02, W * 2 + .10, .11, .15); w(0, F + .05, D - .03, W * 2 + .08, .14, .13); w(0, -.45, D - .05, W * 2 + .02, .12, .13);
  for (const x of [-.24, .24]) w(x, .68, D - .05, .065, 1.22, .08);
  for (let i = 0; i < (plain ? 1 : 6); i++) plain ? m.box(0, -.2, D - .06, W * 2 - .1, .42, .05, '#e4e4e4', { tint:1, gloss:-2, skip:'bdts' }) : timber(m, (i - 2.5) * .225, -.2, D - .065, .218, .42, .05 + r(0, .012), r, { hex:['#ffffff', '#dddddd', '#f0f0f0'][i % 3] });
  m.quad([-W, -.5, 0], [W, -.5, 0], [W, -.5, D], [-W, -.5, D], DEEP, { gloss:-3 });
  for (const x of [-.5, .5]) for (let i = 0; i < 3; i++) { const p = t => [.02 + (D - .1) * sin(t * PI / 2), -.98 + .5 * (1 - cos(t * PI / 2))], [a, y] = p(i / 3), [b, t] = p((i + 1) / 3), h = .055; m.quad([x - h, y - .1, a], [x + h, y - .1, a], [x + h, t - .1, b], [x - h, t - .1, b], DEEP, { gloss:-2 }); for (const s of [1, -1]) { const q = [[x + s * h, y - .1, a], [x + s * h, t - .1, b], [x + s * h, t + .05, b], [x + s * h, y + .1, a]]; m.quad(...(s > 0 ? q.reverse() : q), TIMBER, { gloss:-2 }); } }
  // 瓦頂
  const top = F + .52, low = F + .12, out = D + .13, side = W + .15; m.quad([-side, low, out], [side, low, out], [side - .2, top, 0], [-side + .2, top, 0], '#7a4634', { gloss:-4 });
  m.quad([side, low, out], [side, low, 0], [side - .2, top, 0], [side - .2, top, 0], '#6e3f30', { gloss:-4 }); m.quad([-side, low, 0], [-side, low, out], [-side + .2, top, 0], [-side + .2, top, 0], '#6e3f30', { gloss:-4 });
  m.quad([-side, low, out], [-side, low, 0], [side, low, 0], [side, low, out], DEEP);
  if (!plain) for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { const k = r(.7, 1), t = (j + .5) / 2, sl = Math.hypot(out, top - low), g = new THREE.CylinderGeometry(.10, .125, sl / 2 + .05, 4, 1, true, -PI / 2, PI); g.rotateX(PI / 2 - Math.atan2(top - low, out)); m.add(g, new THREE.Color('#b0583c').multiplyScalar(k), { gloss:-4, x:(i - 3.5) * .215 * (1 - .16 * (1 - t)), y:top + (low - top) * t, z:out * t, smooth:true }); }
  return m.finish();
}

export const EXTRA = {
  niche:[[0, () => niche(false)], [26, () => niche(true)]],
  oriel:[[0, () => oriel(false)], [32, () => oriel(true)]],
  // 窗的石邊和拱石，和窗同一比例
  arch:[[0, () => {
    const m = maker(), r = chance(.19);
    vault(m, .5, .94, .27, .27, 7, -.2, .085, r);
    for (const s of [1, -1]) { let y = -.02; for (let i = 0; i < 3; i++) { const h = [.36, .30, .30][i]; rock(m, s * (.62 + (i % 2 ? .035 : 0)), y + h / 2, .22 + (i % 2 ? .1 : 0), h - .014, -.02, .07 + r(0, .02), r); y += h; } }
    for (let i = 0; i < 3; i++) rock(m, (i - 1) * .52, -.095, .51, .17, -.02, .155, r);
    return m.finish();
  }], [30, () => {
    const m = maker(), r = chance(.19), o = { tint:1, gloss:-1 };
    const p = (a, k) => [cos(a) * (.5 + .27 * k), .94 + sin(a) * (.27 + .27 * k)];
    for (let i = 0; i < 5; i++) { const a = PI - PI * i / 5, b = PI - PI * (i + 1) / 5; m.quad([...p(a, 0), .08], [...p(b, 0), .08], [...p(b, 1), .08], [...p(a, 1), .08], ROCKS[i], o); m.quad([...p(a, 0), -.2], [...p(b, 0), -.2], [...p(b, 0), .08], [...p(a, 0), .08], '#8a8170', o); }
    for (const s of [1, -1]) m.box(s * .625, .46, .03, .24, .96, .08, '#efe2cb', { ...o, skip:'bdt' });
    m.box(0, -.095, .07, 1.56, .17, .17, '#efe2cb', { ...o, skip:'bs' });
    return m.finish();
  }]],
  // 石邊外側的窗板
  blinds:[[0, () => {
    const m = maker(), r = chance(.57);
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++) timber(m, s * (.80 + i * .134), .6 + r(-.012, .012), .05 + i * .012, .126, 1.22, .045, r, { hex:['#ffffff', '#e2e2e2', '#f2f2f2'][(i + (s > 0 ? 1 : 0)) % 3] });
      for (const y of [.17, 1.03]) timber(m, s * .934, y, .092, .39, .1, .035, r, { hex:'#dcdcdc' });
      timber(m, s * .934, .6, .09, .085, .9, .03, r, { hex:'#d2d2d2', rz:s * .36 });
      for (const y of [.24, .96]) m.box(s * .80, y, .118, .24, .035, .012, IRON);
    }
    return m.finish();
  }], [26, () => { const m = maker(); for (const s of [1, -1]) m.box(s * .934, .6, .035, .39, 1.2, .07, '#f2f2f2', { tint:1, gloss:-2, skip:'bd' }); return m.finish(); }]],
  // 木過樑和厚石窗台
  lintel:[[0, () => {
    const m = maker(), r = chance(.43);
    timber(m, 0, 1.33, .035, 1.5, .2, .15, r, { tint:0, hex:TIMBER });
    for (let i = 0; i < 2; i++) rock(m, (i - .5) * .66, -.09, .65, .16, -.02, .165, r);
    for (const s of [1, -1]) rock(m, s * .46, -.24, .15, .15, -.02, .10, r);
    return m.finish();
  }], [30, () => { const m = maker(); m.box(0, 1.33, .035, 1.5, .2, .15, TIMBER, { gloss:-3, skip:'bt' }); m.box(0, -.09, .07, 1.31, .16, .18, '#efe2cb', { ...ROCK, skip:'bs' }); return m.finish(); }]],
  // 圓拱石門，門洞仍為長方形，拱腳填滿兩角
  gate:[[0, () => {
    const m = maker(), r = chance(.67);
    leaf(m, r, 2.15);
    vault(m, .55, 1.78, .36, .32, 9, -.26, .12, r, CUT.more);
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) rock(m, s * (.70 + (i % 2 ? .05 : 0)), .18 + i * .352, .26 + (i % 2 ? .12 : 0), .336, -.03, .105 + (i ? 0 : .03), r, CUT);
    steps(m, r);
    return m.finish();
  }], [30, () => {
    const m = maker(), o = ROCK, p = (a, k) => [cos(a) * (.55 + .32 * k), 1.78 + sin(a) * (.36 + .32 * k)];
    reveal(m, 1.12, 2.11, .26, '#8f897e', false); m.quad([-.55, 0, -.2], [.55, 0, -.2], [.55, 2.1, -.2], [-.55, 2.1, -.2], '#e6e6e6', { tint:1, gloss:-2 }); for (const y of [.42, 1.6]) m.quad([-.5, y - .04, -.19], [.3, y - .04, -.19], [.3, y + .04, -.19], [-.5, y + .04, -.19], IRON);
    for (let i = 0; i < 7; i++) { const a = PI - PI * i / 7, b = PI - PI * (i + 1) / 7; m.quad([...p(a, 0), .11], [...p(b, 0), .11], [...p(b, 1), .11], [...p(a, 1), .11], ROCKS[i], { tint:2, gloss:-1 }); m.quad([...p(a, 0), -.2], [...p(b, 0), -.2], [...p(b, 0), .11], [...p(a, 0), .11], '#85796a', { tint:2, gloss:-1 }); m.quad([...p(a, 1), .11], [...p(b, 1), .11], [...p(b, 1), 0], [...p(a, 1), 0], '#b5a88f', { tint:2, gloss:-1 }); }
    for (const s of [1, -1]) m.box(s * .71, .9, .04, .3, 1.8, .13, '#efe2cb', { tint:2, gloss:-1, skip:'bdt' });
    m.box(0, .05, .34, 1.88, .12, .6, '#cbbda2', { gloss:-1, skip:'bd' }); m.box(0, .13, .06, 1.5, .14, .5, '#cbbda2', { gloss:-1, skip:'bd' });
    return m.finish();
  }]],
  // 轉角石。原點在牆角，向 +X 和 +Z 露出，高 2.7
  // 石面幾乎與牆齊平，長短不一；灰泥略為高出，蓋住石塊的末端
  quoin:[[0, () => corner(false)], [24, () => corner(true)]],
  // 牆腳石，長 1.3
  footing:[[0, () => {
    const m = maker(), r = chance(.87);
    let x = -.65; for (const w of [.5, .34, .46]) { rock(m, x + w / 2, .16 + r(-.01, .02), w - .016, .36, -.02, .125 + r(0, .035), r, { hide:'d', bevel:.045, soft:.02 }); x += w; }
    x = -.65; for (const w of [.3, .52, .48]) { rock(m, x + w / 2, .435 + r(-.01, .01), w - .016, .19, -.02, .085 + r(0, .025), r, { hide:'d', bevel:.035, soft:.018 }); x += w; }
    return m.finish();
  }], [26, () => { const m = maker(); m.box(-.24, .17, .06, .81, .36, .14, ROCKS[1], { ...ROCK, skip:'bds' }); m.box(.41, .17, .06, .47, .36, .15, ROCKS[3], { ...ROCK, skip:'bds' }); m.box(0, .44, .04, 1.29, .18, .11, ROCKS[4], { ...ROCK, skip:'bds' }); return m.finish(); }]],
  // 灰泥剝落處：厚灰泥的斷口高起，內裡露出石塊。約寬 1.5 高 1.2，原點在中央
  patch:[[0, () => broken(.37, 1.5, 1.15, 12)], [30, () => broken(.37, 1.5, 1.15, 12, true)]],
  gash:[[0, () => broken(.58, .95, 1.5, 12)], [30, () => broken(.58, .95, 1.5, 12, true)]],
  scar:[[0, () => broken(.71, 1, .62, 10)], [30, () => broken(.71, 1, .62, 10, true)]],
  // 貼着牆腳和牆角的大片剝落
  damp:[[0, () => broken(.23, 2.5, 1.25, 15, false, { square:.8 })], [30, () => broken(.23, 2.5, 1.25, 13, true, { square:.8 })]],
  nook:[[0, () => broken(.46, 1.5, 1.7, 13, false, { square:.7, right:.42 })], [30, () => broken(.46, 1.5, 1.7, 12, true, { square:.7, right:.42 })]],
  // 窄瓦片。長 2.16 沿簷，Z 由 0（上）到 1（下），斜度由著色器加上
  tiles:[[0, () => barrels(4)], [17, () => barrels(3)]],
  // 托架，伸出 .5，頂在原點
  bracket:[[0, () => {
    const m = maker(), r = chance(.11), w = .085, o = { gloss:-2 };
    timber(m, 0, -.33, .05, .17, .66, .1, r, { tint:0, hex:TIMBER }); 
    for (const s of [1, -1]) { m.quad(...(s > 0 ? [[w, -.13, 0], [w, -.13, .5], [w, 0, .5], [w, 0, 0]].map(p => p).reverse() : [[-w, -.13, 0], [-w, -.13, .5], [-w, 0, .5], [-w, 0, 0]]), dim(TIMBER, .8), o); }
    m.quad([-w, -.13, .5], [w, -.13, .5], [w, 0, .5], [-w, 0, .5], TIMBER, o); m.quad([-w, -.13, 0], [w, -.13, 0], [w, -.13, .5], [-w, -.13, .5], DEEP, o);
    const n = 5, p = i => { const t = i / n * PI / 2; return [.1 + .34 * (1 - cos(t)), -.62 + .5 * sin(t)]; };
    for (let i = 0; i < n; i++) { const [a, y] = p(i), [b, t] = p(i + 1), k = .12; m.quad([-w * .8, y, a + k * (1 - i / n)], [w * .8, y, a + k * (1 - i / n)], [w * .8, t, b + k * (1 - (i + 1) / n)], [-w * .8, t, b + k * (1 - (i + 1) / n)], TIMBER, o);
      for (const s of [1, -1]) { const q = [[s * w * .8, y, a - .04], [s * w * .8, y, a + k * (1 - i / n)], [s * w * .8, t, b + k * (1 - (i + 1) / n)], [s * w * .8, t, b - .04]]; m.quad(...(s > 0 ? q.reverse() : q), dim(TIMBER, .75), o); } }
    return m.finish();
  }], [30, () => { const m = maker(); m.box(0, -.07, .25, .17, .14, .5, TIMBER, { gloss:-2 }); m.box(0, -.36, .05, .16, .5, .1, TIMBER, { gloss:-2, skip:'bdt' }); m.quad([-.07, -.56, .1], [.07, -.56, .1], [.07, -.14, .44], [-.07, -.14, .44], DEEP, { gloss:-2 }); return m.finish(); }]],
  // 外挑樓板的邊木，長 1，沿 X
  sill:[[0, () => { const m = maker(), r = chance(.4); timber(m, 0, 0, .05, 1, .26, .16, r, { hex:'#ffffff', tint:1 }); return m.finish(); }], [34, () => { const m = maker(); m.box(0, 0, .05, 1, .26, .16, '#ffffff', { tint:1, gloss:-3, skip:'bs' }); return m.finish(); }]],
  // 木架：直柱（高 1）、橫木（長 1）、一對彎撐（寬 1 高 1）
  post:[[0, () => { const m = maker(), r = chance(.6); timber(m, 0, .5, .02, .17, 1, .11, r, { hex:'#ffffff' }); return m.finish(); }], [30, () => { const m = maker(); m.box(0, .5, .02, .17, 1, .11, '#ffffff', { tint:1, gloss:-2, skip:'bdt' }); return m.finish(); }]],
  brace:[[0, () => { const m = maker(); bent(m, -.49, .0, .49, 1, .10, .12, 0, .062, '#dadada', { tint:1, gloss:-2 }, 5); return m.finish(); }], [30, () => { const m = maker(); m.quad([-.5, .0, .05], [-.40, .0, .05], [.5, 1, .05], [.40, 1, .05], '#dadada', { tint:1, gloss:-2 }); return m.finish(); }]],
  // 山牆木架。半寬 1、高 1，著色器按屋頂放大
  truss:[[0, () => {
    const m = maker(), o = { tint:1, gloss:-3 }, v = { tint:1, gloss:-2 };
    m.box(0, .045, .02, 1.96, .075, .12, '#ffffff', { ...o, skip:'bs' }); m.box(0, .5, .02, .055, .92, .1, '#f0f0f0', { ...v, skip:'bdt' }); m.box(0, .56, .025, .86, .06, .1, '#f4f4f4', { ...o, skip:'bs' });
    for (const s of [1, -1]) { bent(m, s * .50, .08, s * .04, .52, s * -.07, .05, 0, .07, '#e8e8e8', v, 4); }
    return m.finish();
  }], [55, () => { const m = maker(), o = { tint:1, gloss:-3 }; m.quad([-.98, 0, .07], [.98, 0, .07], [.98, .085, .07], [-.98, .085, .07], '#ffffff', o); m.quad([-.03, .08, .07], [.03, .08, .07], [.03, .95, .07], [-.03, .95, .07], '#f0f0f0', o); m.quad([-.43, .53, .07], [.43, .53, .07], [.43, .59, .07], [-.43, .59, .07], '#f4f4f4', o); return m.finish(); }]],
  // 吊掛招牌，伸出 .95
  sign:[[0, () => {
    const m = maker(), r = chance(.9);
    m.box(0, .1, .03, .07, .5, .04, IRON); m.box(0, .28, .5, .035, .035, .98, IRON, { skip:'' });
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI / 2, b = (i + 1) / 5 * PI / 2; m.both([.012, -.1 + sin(a) * .34, .05 + (1 - cos(a)) * .42], [.012, -.1 + sin(b) * .34, .05 + (1 - cos(b)) * .42], [.012, -.07 + sin(b) * .34, .09 + (1 - cos(b)) * .42], [.012, -.07 + sin(a) * .34, .09 + (1 - cos(a)) * .42], IRON); }
    for (const z of [.36, .78]) m.box(0, .19, z, .014, .16, .014, IRON, { skip:'' });
    const pts = [[-.31, -.42], [.31, -.42], [.36, -.32], [.36, .02], [.24, .10], [0, .16], [-.24, .10], [-.36, .02], [-.36, -.32]], board = (k, w) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0] * k, (p[1] + .13) * k - .13))), { depth:w, bevelEnabled:false }).rotateY(PI / 2);
    m.add(board(1, .05), TIMBER, { x:-.025, z:.57, gloss:-3 }); m.add(board(.84, .066), '#ffffff', { x:-.033, z:.57, tint:1 });
    m.add(new THREE.CylinderGeometry(.15, .15, .082, 10).rotateZ(PI / 2), '#e9cf8f', { y:-.13, z:.57 }); m.add(new THREE.CylinderGeometry(.085, .085, .092, 8).rotateZ(PI / 2), '#ffffff', { tint:1, y:-.13, z:.57 });
    return m.finish();
  }], [32, () => { const m = maker(); m.box(0, .28, .5, .03, .03, .98, IRON); m.box(0, -.14, .57, .05, .54, .7, TIMBER, { skip:'' }); m.box(0, -.14, .57, .062, .44, .58, '#ffffff', { tint:1, skip:'bdt' }); return m.finish(); }]],
  // 屋外石階。沿牆由左向右上，寬 1.1，平台高 2.7，平台後有門
  stair:[[0, () => {
    const m = maker(), r = chance(.37), n = 10, up = .27, run = .26, x0 = -1.95, end = 1.95, W = 1.1;
    for (let j = 0; j < n; j++) {
      let x = x0 + j * run; const y = j * up;
      while (end - x > .05) { let s = r(.26, .58); if (end - x - s < .2) s = end - x; rock(m, x + s / 2, y + up / 2 - .02, s - .014, up - .014, W - .1, W + r(0, .035), r, { hide:x > x0 + j * run + .01 ? 'drtl' : 'drt' }); x += s; }
      const a = x0 + j * run, b = j === n - 1 ? end : a + run + .05; for (let k = 0; k < (j === n - 1 ? 3 : 1); k++) { const w = (b - a) / (j === n - 1 ? 3 : 1); slab(m, a + w * (k + .5), y + up - .03, W / 2 + .03, w - .008, .075, W + .10, r); }
      m.quad([a, y, 0], [a, y, W], [a, y + up, W], [a, y + up, 0], '#b7a684', { gloss:-1 });
      for (let k = 0; k < 2; k++) m.quad([end, y + .01, W * (1 - k * .5)], [end, y + .01, W * (.5 - k * .5) + .015], [end, y + up - .012, W * (.5 - k * .5) + .015], [end, y + up - .012, W * (1 - k * .5)], ROCKS[floor(r() * 8)], ROCK);
      // 石塊後的灰漿，石縫不透光
      m.quad([a + .02, y, W - .05], [end - .02, y, W - .05], [end - .02, y + up, W - .05], [a + .02, y + up, W - .05], '#6b6150', { gloss:-1 });
      m.quad([end - .02, y, W], [end - .02, y, 0], [end - .02, y + up, 0], [end - .02, y + up, W], '#6b6150', { gloss:-1 });
    }
    const wood = (...a) => timber(m, ...a, r, { tint:0, hex:TIMBER }), top = n * up;
    for (const [x, y] of [[x0 + .12, up], [x0 + 1.2, up * 5], [.55, top], [1.86, top]]) wood(x, y + .48, W - .08, .09, 1, .09);
    const slope = Math.atan2(top - up, .55 - x0 - .12), l = Math.hypot(top - up, .43 - x0); for (const h of [.5, .92]) { timber(m, (.55 + x0 + .12) / 2, (top + up) / 2 + h, W - .07, l + .05, .075, .08, r, { tint:0, hex:TIMBER, rz:slope }); wood(1.2, top + h, W - .07, 1.4, .075, .08); m.box(1.86, top + h, W / 2, .075, .075, W - .1, TIMBER, { gloss:-2, skip:'' }); }
    // 平台後的門，略為凸出牆面
    for (let i = 0; i < 5; i++) wood(1.2 + (i - 2) * .17, top + .92, .02, .165, 1.84, .06 + r(0, .015));
    for (const y of [.4, 1.4]) m.box(1.15, top + y, .062, .72, .06, .02, IRON);
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) rock(m, 1.2 + s * (.55 + (i % 2) * .03), top + .2 + i * .37, .22 + (i % 2) * .07, .355, -.02, .13 + r(0, .02), r); for (let i = -1; i <= 1; i++) rock(m, 1.2 + i * .42, top + 1.98, .41, .24, -.02, .14 + (i ? 0 : .03), r);
    return m.finish();
  }], [30, () => {
    const m = maker(), n = 10, up = .27, run = .26, x0 = -1.95, end = 1.95, W = 1.1, top = 2.7;
    for (let j = 0; j < n; j++) { const a = x0 + j * run, y = j * up; m.quad([a, y, W], [end, y, W], [end, y + up - .02, W], [a, y + up - .02, W], ROCKS[j % 8], ROCK); m.quad([a, y, 0], [a, y, W], [a, y + up, W], [a, y + up, 0], '#a99a7c', { gloss:-1 }); m.quad([a, y + up, W], [j === n - 1 ? end : a + run, y + up, W], [j === n - 1 ? end : a + run, y + up, 0], [a, y + up, 0], '#d9c9a8', { gloss:-1 }); }
    m.quad([end, 0, W], [end, 0, 0], [end, top, 0], [end, top, W], ROCKS[2], ROCK);
    for (const x of [.55, 1.86]) m.box(x, top + .48, W - .08, .09, 1, .09, TIMBER, { skip:'d' }); m.box(1.2, top + .92, W - .07, 1.4, .075, .08, TIMBER, { skip:'' });
    m.add(new THREE.BoxGeometry(Math.hypot(2.43, 2.38), .075, .08), TIMBER, { x:-.64, y:2.4, z:W - .07, rz:Math.atan2(2.43, 2.38) });
    m.box(1.2, top + .92, .02, .86, 1.84, .06, TIMBER, { gloss:-2 }); for (const s of [1, -1]) m.box(1.2 + s * .55, top + .92, .03, .24, 1.84, .16, ROCKS[1], ROCK); m.box(1.2, top + 1.98, .03, 1.3, .24, .18, ROCKS[3], ROCK);
    return m.finish();
  }]],
  // 木露台，寬 2
  deck:[[0, () => {
    const m = maker(), r = chance(.27), w = (...a) => timber(m, ...a, r, { tint:0, hex:TIMBER });
    for (let i = 0; i < 5; i++) m.box(0, -.03, .1 + i * .185, 2.1, .06, .175, [TIMBER, '#a5774b'][i % 2], { gloss:-3 });
    w(0, -.09, .93, 2.16, .16, .1);
    for (const x of [-1, 0, 1]) w(x, .46, .88, .1, 1.02, .1);
    for (let i = 0; i < 11; i++) if (i !== 5) m.drum(-.9 + i * .18, 0, .88, .022, .84, TIMBER, 5, .022, { gloss:-2, open:true });
    w(0, .9, .88, 2.12, .08, .13);
    for (const s of [1, -1]) { m.box(s * 1, .9, .44, .1, .08, .86, TIMBER, { gloss:-2, skip:'' }); for (let i = 0; i < 4; i++) m.drum(s * 1, 0, .14 + i * .18, .022, .84, TIMBER, 5, .022, { gloss:-2, open:true }); }
    for (const x of [-.5, .5]) { m.box(x, .66, 1.02, .8, .19, .19, '#8a5d3b', { gloss:-3, skip:'' }); m.bush(x, .77, 1.02, .38, .15, .1, 11, '#5d9a48', 1.3 + x, { size:.085 }); m.bush(x, .86, 1.05, .38, .09, .09, 9, '#ffffff', 2.7 + x, { tint:1, size:.052 }); }
    return m.finish();
  }], [30, () => {
    const m = maker();
    m.box(0, -.06, .48, 2.12, .14, .98, TIMBER, { gloss:-3 }); m.box(0, .9, .88, 2.12, .08, .12, TIMBER, { skip:'s' });
    for (let i = 0; i <= 6; i++) { const x = -1 + i / 3, t = i % 3 ? .022 : .05; m.both([x - t, 0, .88], [x + t, 0, .88], [x + t, .9, .88], [x - t, .9, .88], TIMBER); }
    for (const s of [1, -1]) m.box(s, .9, .44, .1, .08, .86, TIMBER);
    m.box(0, .66, 1.02, 1.8, .19, .19, '#8a5d3b', { skip:'bs' }); m.box(0, .82, 1.02, 1.7, .16, .22, '#5d9a48', { skip:'bd' }); m.bush(0, .9, 1.06, .8, .04, .08, 5, '#ffffff', 4.1, { tint:1, size:.09 });
    return m.finish();
  }]],
};

// 斷口：厚灰泥的邊緣參差，裡面是大小不一的石塊。灰泥外緣由著色器按雜點消去，不留貼紙似的邊。
// square 越大越方，right 為右邊的界線（貼着牆角時用）
function broken(seed, w, h, n, plain, { square = .5, right = 9 } = {}) {
  const m = maker(), r = chance(seed), N = plain ? n : n * 2, bump = [1, 2, 3, 5, 8].map(k => [k, r(0, 6.3), r(.5, 1) * .16 / k ** .55]);
  const at = (t, e) => { const k = .86 + bump.reduce((q, [f, p, a]) => q + sin(t * f + p) * a, 0), q = 1 / max(abs(cos(t)), abs(sin(t))) ** square; return [min(right, cos(t) * (w / 2 * k * q + e)), sin(t) * (h / 2 * k * q + e)]; };
  const jag = Array.from({ length:N }, () => r(-.035, .035)), ring = jag.map((j, i) => at(i / N * PI * 2, j)), lip = .058, o = { tint:2, gloss:.012 }, up = [0, 0, 1];
  for (let i = 0; i < N; i++) {
    const k = (i + 1) % N, a = ring[i], b = ring[k], t = i / N * PI * 2, u = k / N * PI * 2, c = at(t, jag[i] + .05), d = at(u, jag[k] + .05), e = at(t, jag[i] + .26), g = at(u, jag[k] + .26);
    if (a[0] >= right && b[0] >= right) { m.quad([0, 0, .004], [...a, .004], [...b, .004], [0, 0, .004], '#c4b08a', { gloss:-1 }); continue; }
    soft4(m, [[...a, lip], [...c, lip], [...d, lip], [...b, lip]], [up, up, up, up], '#ffffff', o);
    soft4(m, [[...c, lip], [...e, .002], [...g, .002], [...d, lip]], [up, up, up, up], '#ffffff', { ...o, gloss:.02 });
    if (!plain) m.quad([...a, .002], [...a, lip], [...b, lip], [...b, .002], '#b9a88c', o);
    m.quad([0, 0, .004], [...a, .004], [...b, .004], [0, 0, .004], '#c4b08a', { gloss:-1 });
  }
  const inside = (x, y) => { const t = Math.atan2(y / h, x / w), p = at(t, .025); return x < right + .01 && Math.hypot(x, y) < Math.hypot(...p); };
  // 石塊有高有矮，靠近斷口的縮細，不會伸到灰泥外
  for (let y = -h * .62; y < h * .62;) {
    const rh = r(.13, .31); let x = -w * .66 + r(0, .1);
    while (x < min(right, w * .66)) {
      const s = r(.14, .30) + rh * r(.3, .8);
      for (const [k, g] of [[1, 0], [.62, -.17], [.62, .17]]) {
        const X = x + s / 2 + g * s, Y = y + rh / 2, W = s * k - .014, H = rh * (k < 1 ? .8 : 1) - .014;
        if (![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([p, q]) => inside(X + p * W / 2, Y + q * H / 2))) continue;
        plain ? m.quad([X - W / 2, Y - H / 2, .024], [X + W / 2, Y - H / 2, .024], [X + W / 2, Y + H / 2, .024], [X - W / 2, Y + H / 2, .024], ROCKS[floor(r() * 8)], ROCK) : rock(m, X, Y, W, H, 0, r(.012, .042), r, { bevel:.03, soft:.02, hide:'drtl' });
        break;
      }
      x += s;
    }
    y += rh;
  }
  const raw = m.finish();
  for (let i = 0; i < raw.mark.length / 3; i++) if (raw.mark[i * 3 + 1] === .02) { for (const k of [1, 2, 4]) raw.mark[(i + k) * 3 + 1] = .06; i += 5; }
  return raw;
}
// 一片筒瓦：8 行 6 列。每片的角度、長短和色調都不同
function barrels(sides) {
  const m = maker(), r = chance(sides === 4 ? .15 : .15), cols = 8, rows = 6, cw = 2.16 / cols, step = 1 / rows;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = -1.08 + (i + .5) * cw + r(-.012, .012), z0 = j * step - .035, z1 = (j + 1) * step + r(-.012, .022), skew = r(-.012, .012), up = r(-.006, .010), k = r(.55, 1), pale = r(), own = pale < .24, hex = own ? new THREE.Color(['#cf9468', '#d9a57c', '#8d4a30', '#b98a66', '#7c3f2b'][floor(pale / .048)]) : new THREE.Color(k, k * r(.86, 1), k * r(.78, 1)), dye = own ? 0 : 1;
    const at = [], nn = [], ring = (z, rad, y) => Array.from({ length:sides + 1 }, (_, q) => { const t = PI - q / sides * PI; return [[x + cos(t) * rad + (z === z1 ? skew : 0), y + sin(t) * rad * .92, z], [cos(t), sin(t), 0]]; });
    const a = ring(z0, .108, up), b = ring(z1, .134, up + .028);
    for (let q = 0; q < sides; q++) for (const [p, n] of [b[q], b[q + 1], a[q + 1], b[q], a[q + 1], a[q]]) { at.push(...p); nn.push(n[0], n[1] + .15, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
    m.add(g, hex, { tint:dye, gloss:-4, smooth:true });
    // 瓦口：暗色的空心
    const e = []; for (let q = 1; q < sides; q++) e.push(...b[0][0], ...b[q][0], ...b[q + 1][0]);
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(e.map((v, q) => v), 3)); m.add(f, dim(hex, .28), { tint:dye, gloss:-4 });
  }
  return m.finish();
}
// 近景用新形狀，中距離沿用原來的形狀
export const NEARER = { shop:26, crates:13, pots:15, chimney:34, dormer:36, window:44, shutters:40, door:40 };
