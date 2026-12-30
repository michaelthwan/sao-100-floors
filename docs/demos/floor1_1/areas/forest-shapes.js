// 樹林專用的模型：垂柳、棕櫚、傘形樹、乾灌木和倒下的巨木。其餘沿用 woods-shapes.js。
// 頂點格式和 woods-shapes.js 相同：uv.x < .012 為樹皮，約 .02 為素色，.045 為實心樹冠，.06 以上為葉片貼圖。
import * as THREE from 'three';
import { shadowShapes } from './forest-shadow.js?v=1';
import { bedShapes } from './forest-beds.js?v=1';
import { KINDS } from './woods-shapes.js?v=4';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GIANT } from './forest-plan.js?v=6';

const { sin, cos, PI, min, max, sqrt, abs, hypot } = Math, TAU = PI * 2, GOLD = 2.39996;
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), C = h => new THREE.Color(h);
const clamp = v => min(1, max(0, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

function builder() {
  const pos = [], nor = [], col = [], uv = [], flex = [], index = [];
  const point = (p, n, c, u, v, f = 0, k = 1) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c.r * k, c.g * k, c.b * k); uv.push(u, v); flex.push(f); return flex.length - 1; };
  return {
    point, index, get count() { return flex.length; },
    tube(line, radius, sides, paint, bend = () => 0, lobes = 0) {
      const base = flex.length, n = line.length - 1, side = V(), out = V(), way = V(), q = V(), first = V(1, 0, 0);
      if (abs(way.subVectors(line[n], line[0]).normalize().x) > .7) first.set(0, 0, 1);
      for (let i = 0; i <= n; i++) {
        way.subVectors(line[min(n, i + 1)], line[max(0, i - 1)]).normalize();
        side.copy(first).addScaledVector(way, -first.dot(way)).normalize(); first.copy(side); out.crossVectors(way, side);
        for (let k = 0; k <= sides; k++) {
          const a = k / sides * TAU, r = radius(i / n) * (1 + lobes * sin(a * 5 + i * .4));
          q.copy(side).multiplyScalar(cos(a)).addScaledVector(out, sin(a));
          const p = line[i].clone().addScaledVector(q, r);
          point(p, q.clone(), paint(i / n, a, p), .01, .955 + .04 * k / sides, bend(p));
          if (i && k) { const d = flex.length - 1, c = d - 1, b = d - sides - 1, e = b - 1; index.push(e, d, b, e, c, d); }
        }
      }
    },
    // 沿 way 伸出、沿 side 展開的葉帶
    strip(line, side, width, normal, paint, bend, u0 = .525, across = 1) {
      const base = flex.length, n = line.length - 1, w = across + 1;
      for (let i = 0; i <= n; i++) for (let e = 0; e <= across; e++) { const s = e / across * 2 - 1, p = line[i].clone().addScaledVector(side, s * width(i / n)); if (across > 1) p.y -= abs(s) * width(i / n) * .45; point(p, normal(p, s), paint(i / n), u0 + .462 * s, .02 + .96 * i / n, bend(i / n)); }
      for (let i = 0; i < n; i++) for (let e = 0; e < across; e++) { const a = base + i * w + e; index.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
    },
    ball(at, size, dark, light, sides, rings, seed) {
      const o = flex.length, n = V(), c = new THREE.Color();
      const put = (y, a, l) => { n.set(l * cos(a), y, l * sin(a)); const k = 1 + .1 * sin(a * 3 + seed + y * 4); c.copy(dark).lerp(light, clamp(.5 + .5 * y)); point(V(at.x + n.x * size.x * k, at.y + n.y * size.y * k, at.z + n.z * size.z * k), n.clone().addScaledVector(UP, .4).normalize(), c, .045, .97, .6, .6 + .1 * y); };
      put(-1, 0, 0);
      for (let j = 0; j < rings; j++) { const y = rings > 1 ? -.45 + .95 * j / (rings - 1) : 0; for (let i = 0; i < sides; i++) put(y, (i + j * .5) / sides * TAU, sqrt(1 - y * y)); }
      put(1, 0, 0);
      for (let i = 0; i < sides; i++) {
        const k = (i + 1) % sides; index.push(o, o + 1 + i, o + 1 + k);
        for (let j = 1; j < rings; j++) { const p = o + 1 + (j - 1) * sides, r = p + sides; index.push(p + i, r + i, p + k, p + k, r + i, r + k); }
        const t = o + 1 + (rings - 1) * sides; index.push(t + i, o + 1 + rings * sides, t + k);
      }
    },
    finish(near, far) {
      const g = new THREE.BufferGeometry(), span = new Float32Array(flex.length * 3);
      flex.forEach((f, i) => span.set([near, far, f], i * 3));
      for (const [k, d, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, n));
      g.setAttribute('span', new THREE.BufferAttribute(span, 3)); g.setIndex(index);
      return g;
    },
  };
}
const barkPaint = (dark, mid, pale, foot = 1.1) => { const c = new THREE.Color(); return (t, a, p) => c.copy(mid).lerp(sin(a * 3 + p.y * 1.7) > 0 ? pale : dark, .4 * abs(sin(a * 3 + p.y * 1.7))).multiplyScalar(.62 + .38 * smooth(0, foot, p.y)); };
const BARK = [C('#5d5142'), C('#83745f'), C('#a4967c')];

// 垂柳：主枝向外拱起，柳絲垂到近地面
function willow(form, lod) {
  const b = builder(), s = form * 2.3, dark = C('#3f7434'), mid = C('#7fae45'), pale = C('#cfe07a'), paint = barkPaint(...BARK), H = 8.8, c = new THREE.Color();
  const lean = V(.9 * cos(s), 0, .9 * sin(s)), spine = t => V(lean.x * t * t * 2, H * .62 * t, lean.z * t * t * 2);
  b.tube([spine(0).setY(-.6), spine(0), spine(.12), spine(.5), spine(1)].slice(lod > 2 ? 1 : 0), t => .52 * (1 - .55 * t) + .3 * max(0, 1 - t * 4), [12, 7, 5, 3][lod], paint, undefined, lod < 2 ? .07 : 0);
  if (lod === 3) { b.ball(spine(1).add(V(0, -.6, 0)), V(4.3, 3.4, 4.3), C('#4b7c36'), C('#a4c65a'), 7, 3, s); return b; }
  const arms = 9, top = spine(1);
  for (let i = 0; i < arms; i++) {
    const a = i * GOLD + s, l = 2.3 + 1.5 * abs(sin(i * 2.7 + s)), root = spine(.62 + .38 * i / arms), way = V(cos(a), 0, sin(a)), y = H * (.86 + .1 * sin(i * 3.1));
    const tip = V(root.x + way.x * l, y - .5, root.z + way.z * l), mid2 = V(root.x + way.x * l * .5, y, root.z + way.z * l * .5);
    b.tube([root, mid2, tip], t => .17 - .12 * t, [6, 4, 3][lod], paint);
    const n = [15, 8, 4][lod];
    for (let k = 0; k < n; k++) {
      const f = (k + .5) / n, h = mid2.clone().lerp(tip, f * 1.15), q = a + (k % 2 ? 1 : -1) * (.5 + .9 * sin(k * 5.1 + i)), r = .35 + .9 * abs(sin(k * 3.3 + i));
      h.x += r * cos(q); h.z += r * sin(q); h.y += .25 - .5 * f;
      const low = max(1.0, h.y - (4.3 + 1.7 * sin(k * 2.9 + i * 1.3))), out = V(h.x - top.x, 0, h.z - top.z).normalize(), sway = V(out.x * .55, 0, out.z * .55), side = V(-sin(q + k), 0, cos(q + k)), w = [.34, .52, .95][lod], steps = [4, 2, 1][lod], line = [];
      for (let e = 0; e <= steps; e++) { const t = e / steps; line.push(V(h.x + sway.x * sin(t * 1.5), h.y + (low - h.y) * t, h.z + sway.z * sin(t * 1.5))); }
      const tone = .5 + .5 * sin(k * 7.7 + i * 2), n0 = out.clone().addScaledVector(UP, .45).normalize();
      b.strip(line, side, t => w * (1 - .35 * t), () => n0, t => c.copy(dark).lerp(mid, .3 + .6 * t).lerp(pale, .35 * tone * (1 - t)).multiplyScalar(.8 + .25 * tone), t => .15 + 1.1 * t);
    }
  }
// 樹頂：短柳絲由中央向外披下，蓋住內芯
  const crest = [46, 22, 12][lod];
  for (let k = 0; k < crest; k++) {
    const a = k * GOLD + s, q = 2.7 * sqrt((k + .5) / crest), way = V(cos(a), 0, sin(a)), side = V(-sin(a), 0, cos(a)), l = 1.5 + .5 * sin(k * 3.1), x = top.x + q * cos(a), z = top.z + q * sin(a), y = H * .84 + 1.35 * (1 - (q / 3.1) ** 2) + .25 * sin(k * 5.3), tone = .5 + .5 * sin(k * 7.7);
    b.strip([V(x - way.x * .5, y - .05, z - way.z * .5), V(x + way.x * .4, y, z + way.z * .4), V(x + way.x * (.4 + l * .45), y - l * .75, z + way.z * (.4 + l * .45))], side, () => [.55, .8, 1.15][lod], () => way.clone().multiplyScalar(.6).addScaledVector(UP, 1).normalize(), t => c.copy(dark).lerp(mid, .45 + .5 * t).lerp(pale, .4 * tone).multiplyScalar(.85 + .2 * tone), t => .2 + .6 * t);
  }
  b.ball(V(top.x, H * .82, top.z), V(2.2, .85, 2.2), C('#36642f'), C('#6f9a42'), lod ? 6 : 9, 2, s);
  return b;
}

// 棕櫚
function palm(form, lod) {
  const b = builder(), H = form ? 8.4 : 6.6, s = form * 1.7 + .4, dark = C('#3d6b33'), mid = C('#6f9e40'), pale = C('#c6cf6c'), c = new THREE.Color(), trunk = [C('#6d5a43'), C('#927a5b'), C('#b9a27d')];
  const spine = t => V(1.5 * t * t * cos(s), H * t, 1.5 * t * t * sin(s)), n = [14, 6, 3, 2][lod], line = [spine(0).setY(-.5)];
  for (let i = 0; i <= n; i++) line.push(spine(i / n));
  b.tube(line, t => .24 * (1 - .4 * t) + .12 * max(0, 1 - t * 7) + (lod ? 0 : .018 * sin(t * 90)), [9, 6, 4, 3][lod], (t, a, p) => c.copy(trunk[1]).lerp(sin(p.y * 9) > 0 ? trunk[2] : trunk[0], .5));
  const top = spine(1), fronds = [17, 13, 9, 6][lod], steps = [6, 4, 2, 2][lod];
  for (let i = 0; i < fronds; i++) {
    const a = i * GOLD + s, ring = i / fronds, l = 2.9 + .5 * sin(i * 3.1), rise = 1.35 - 1.7 * ring, way = V(cos(a), 0, sin(a)), side = V(-sin(a), 0, cos(a)), path = [];
    for (let e = 0; e <= steps; e++) { const t = e / steps; path.push(V(top.x + way.x * l * t * (1 - .12 * t), top.y + rise * t - 2.5 * t * t * (.6 + .4 * ring), top.z + way.z * l * t * (1 - .12 * t))); }
    b.strip(path, side, t => (.28 + .5 * sin(PI * min(1, .15 + t * .85))) * (lod > 1 ? 1.35 : 1), (p, e) => way.clone().multiplyScalar(.3).addScaledVector(side, e * .4).addScaledVector(UP, 1).normalize(), t => c.copy(dark).lerp(mid, .3 + .7 * t).lerp(pale, .3 * (1 - ring) + .25 * smooth(.6, 1, t)).multiplyScalar(.75 + .25 * (1 - ring)), t => .1 + .5 * t, .525, lod < 2 ? 2 : 1);
  }
  return b;
}

// 傘形樹：矮幹分叉，樹冠扁平
function acacia(form, lod) {
  const b = builder(), s = form * 2.6 + .8, dark = C('#4f6630'), mid = C('#8a9a42'), pale = C('#cfc96a'), paint = barkPaint(C('#5a4736'), C('#806850'), C('#a88d6c')), c = new THREE.Color(), H = 6.2;
  const fork = V(.5 * cos(s), 1.9, .5 * sin(s));
  b.tube([V(0, -.5, 0), V(0, 0, 0), V(fork.x * .4, .9, fork.z * .4), fork], t => .36 - .14 * t, [9, 6, 4, 3][lod], paint, undefined, .05);
  const pads = [];
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + s + .3 * sin(i * 4), r = i ? 1.7 + 1.1 * abs(sin(i * 2.3 + s)) : .4, at = V(fork.x + r * cos(a), H * (.80 + .13 * sin(i * 2.9 + s)), fork.z + r * sin(a)); pads.push(at); if (lod < 3) b.tube(lod ? [fork, at] : [fork, fork.clone().lerp(at, .5).add(V(.3 * cos(a), -.25, .3 * sin(a))), at], t => .2 - .14 * t, [6, 4, 3][lod], paint); }
  if (lod === 3) {
    // 最遠一級保留三根分枝，伸入樹冠，樹冠才不會浮空
    for (const i of [1, 3, 5]) b.tube([fork.clone().add(V(0, -.2, 0)), pads[i].clone().lerp(fork, .12)], t => .26 - .12 * t, 3, paint);
    b.ball(V(fork.x, H * .84, fork.z), V(4.1, .95, 4.1), C('#56672f'), C('#b0b354'), 7, 2, s); return b;
  }
  pads.forEach((at, i) => {
    const n = [30, 14, 6][lod], w = [.62, .88, 1.35][lod];
    for (let k = 0; k < n; k++) {
      const a = k * GOLD + i, q = 1.75 * sqrt((k + .5) / n), p = V(at.x + q * cos(a), at.y + .34 * (1 - (q / 1.75) ** 2) + .16 * sin(k * 5.3), at.z + q * sin(a)), way = V(cos(a + 1.1 * sin(k)), .12, sin(a + 1.1 * sin(k))).normalize(), side = V(-way.z, 0, way.x), tone = .5 + .5 * sin(k * 8.1 + i);
      const nn = V(cos(a) * q * .35, 1, sin(a) * q * .35).normalize();
      b.strip([p.clone().addScaledVector(way, -w), p.clone().addScaledVector(way, w).add(V(0, -.18, 0))], side, () => w * .9, () => nn, () => c.copy(dark).lerp(mid, .35 + .5 * tone).lerp(pale, .4 * tone).multiplyScalar(.8 + .2 * tone), () => .6);
    }
  });
  return b;
}

// 乾灌木：叉開的細枝和疏落的葉
function dry(form, lod) {
  const b = builder(), c = new THREE.Color(), twig = barkPaint(C('#6b5a42'), C('#94805f'), C('#b9a57e'), .3), dark = C('#7b7a42'), pale = C('#c4b46a'), n = [15, 9, 5][lod];
  for (let i = 0; i < n; i++) {
    const a = i * GOLD + form, l = .55 + .35 * abs(sin(i * 3.7 + form)), out = .5 + .75 * abs(sin(i * 1.9)), way = V(cos(a) * out, 1 - out * .5, sin(a) * out).normalize(), tip = way.clone().multiplyScalar(l * 1.25), side = V(-sin(a), 0, cos(a));
    if (lod < 1) b.tube([V(0, -.08, 0), way.clone().multiplyScalar(l * .55).add(V(.05, 0, .05)), tip], t => .022 - .014 * t, 3, twig);
    b.strip([way.clone().multiplyScalar(l * .3), tip.clone().multiplyScalar(1.12)], side, t => (lod ? .36 : .24) * (.7 + .5 * sin(t * 2.6)), () => V(way.x, .8, way.z).normalize(), t => c.copy(dark).lerp(pale, .25 + .6 * t * abs(sin(i * 2.2))).multiplyScalar(.7 + .35 * t), t => .4 * t);
  }
  return b;
}

// 倒下的巨木。局部 X 軸為樹身，原點在樹身中線的地面。頂部有破洞，讓日光照入
export const HOLES = [[-9.5, 2.2], [-1.5, 1.7], [6.8, 2.6]], AXIS = 1.12;
function giant(lod) {
  const b = builder(), c = new THREE.Color(), n = lod ? 22 : 46, sides = lod ? 16 : 36, L = GIANT.long, moss = C('#6f8f3c'), mossPale = C('#9db556'), wood = C('#5b4632'), pale = C('#94795a');
  const wobble = (x, a) => 1 + .05 * sin(a * 5 + x * .22) + .035 * sin(a * 9 - x * .31) + .03 * sin(x * .8 + a * 2);
  const thick = x => 1 - .16 * (x / L + .5);
  // 兩端裂成高低不齊
  const reach = (t, a) => { const x = (t - .5) * L, end = smooth(.43, .5, abs(t - .5)); return x + Math.sign(x) * end * (1.1 * sin(a * 3 + (x > 0 ? 1 : 4)) + .55 * sin(a * 8 + 2)); };
  // 破洞：橢圓，邊緣不齊。gap 為正時在洞外
  const holes = HOLES.map(([h, r], i) => ({ h, r, mid:PI / 2 + .25 * sin(i * 4), edge:t => 1 + .13 * sin(t * 3 + i) + .07 * sin(t * 7 + i * 2) }));
  const gap = (x, a) => min(...holes.map(o => { const u = (x - o.h) / o.r, v = (a - o.mid) / .62; return hypot(u, v) - o.edge(Math.atan2(v, u)); }));
  const radius = (R, x, a) => R * thick(x) * wobble(x, a) + (R === GIANT.r ? .5 * smooth(-L / 2 + 5, -L / 2, x) : 0);
  const spot = (R, x, a) => { const r = radius(R, x, a); return V(x, AXIS + r * sin(a), r * cos(a)); };
  // 內外兩層共用同一張網格。三角形沿洞口裁切，兩層的洞口因此完全對齊
  const net = [], faces = [], rims = [], cuts = new Map();
  for (let i = 0; i <= n; i++) for (let k = 0; k <= sides; k++) { const a = k / sides * TAU, x = reach(i / n, a); net.push([x, a, gap(x, a)]); }
  const cut = (p, q) => {
    const key = min(p, q) * 1e5 + max(p, q); if (cuts.has(key)) return cuts.get(key);
    let u = net[p], v = net[q]; if (u[2] < 0) [u, v] = [v, u];
    for (let i = 0; i < 9; i++) { const x = (u[0] + v[0]) / 2, a = (u[1] + v[1]) / 2, m = [x, a, gap(x, a)]; if (m[2] >= 0) u = m; else v = m; }
    net.push([u[0], u[1], 0]); cuts.set(key, net.length - 1); return net.length - 1;
  };
  const clip = t => {
    const keep = [], edge = [];
    for (let i = 0; i < 3; i++) { const p = t[i], q = t[(i + 1) % 3], inP = net[p][2] >= 0, inQ = net[q][2] >= 0; if (inP) keep.push(p); if (inP !== inQ) { const c2 = cut(p, q); keep.push(c2); edge.push(c2); } }
    for (let i = 2; i < keep.length; i++) faces.push([keep[0], keep[i - 1], keep[i]]);
    if (edge.length === 2) rims.push(edge);
  };
  for (let i = 1; i <= n; i++) for (let k = 1; k <= sides; k++) { const d = i * (sides + 1) + k, e = d - 1, f = d - sides - 1, g = f - 1; clip([g, f, d]); clip([g, d, e]); }
  for (const R of [GIANT.r, GIANT.inner]) {
    const inside = R === GIANT.inner, base = b.count;
    for (const [x, a] of net) {
      const at = spot(R, x, a), up = sin(a), nn = V(0, up, cos(a));
      if (inside) { c.copy(wood).lerp(pale, .35 + .35 * sin(a * 13 + sin(x * .9) * 2)).multiplyScalar(1.15 + .3 * smooth(L * .3, L * .5, abs(x)) + .5 * max(...HOLES.map(([h, r]) => 1 - smooth(r * .6, r * 2.2, abs(x - h)))) + .1 * up); nn.negate(); }
      else { c.copy(BARK[1]).lerp(sin(a * 7 + x * .5) > 0 ? BARK[2] : BARK[0], .45); const m = smooth(.05, .72, up + .38 * sin(x * 1.1 + a * 3) * cos(x * .43)); c.lerp(moss, .94 * m).lerp(mossPale, .5 * m * clamp(sin(x * 2.3 + a * 5))).multiplyScalar(.55 + .45 * smooth(0, 1.6, at.y)); }
      b.point(at, nn, c, .01, .955 + .04 * a / TAU);
    }
    for (const [p, q, r] of faces) inside ? b.index.push(base + p, base + r, base + q) : b.index.push(base + p, base + q, base + r);
  }
  // 洞口的斷面，直接連接兩層的裁切點
  for (const [p, q] of rims) {
    const [u, v] = [net[p], net[q]], o = holes.reduce((m, h) => abs(h.h - u[0]) < abs(m.h - u[0]) ? h : m), nn = V(o.h - u[0], .6, (u[1] - o.mid) * 2.4).normalize();
    c.copy(wood).lerp(pale, .5 + .3 * sin(u[1] * 23 + u[0] * 9));
    const w = [spot(GIANT.r, u[0], u[1]), spot(GIANT.r, v[0], v[1]), spot(GIANT.inner, v[0], v[1]), spot(GIANT.inner, u[0], u[1])].map((z, i) => b.point(z, nn, c, .02, .97, 0, i > 1 ? .7 : 1.05));
    b.index.push(w[0], w[1], w[2], w[0], w[2], w[3]);
  }
  // 端面：許多長短不一的木條。邊緣取自網格的邊，和兩層樹身之間沒有縫
  for (const end of [0, n]) {
    const parts = lod ? 1 : 4, strips = sides * parts, rings = lod ? 1 : 3, dir = end ? 1 : -1;
    const at = (k, f) => {
      const j = min(sides - 1, Math.floor(k / parts)), t = k / parts - j, a = k / strips * TAU, line = R => { const p = net[end * (sides + 1) + j], q = net[end * (sides + 1) + j + 1]; return spot(R, p[0], p[1]).lerp(spot(R, q[0], q[1]), t); };
      const p = line(GIANT.r).lerp(line(GIANT.inner), f); if (f > 0 && f < 1) p.x += dir * (.1 + .34 * abs(sin(a * 41 + f * 9)) * abs(sin(a * 17))); return p;
    };
    for (let j = 0; j < rings; j++) for (let k = 0; k < strips; k++) {
      const tone = .42 + .3 * abs(sin(k * 2.7 + j * 1.3)) + .12 * j, nn = V(dir, .25 * sin(k * 3.1), .3 * sin(k * 1.9 + j)).normalize();
      c.copy(wood).lerp(pale, .2 + .5 * abs(sin(k * 5.3 + j))).multiplyScalar(tone);
      const q = [at(k, j / rings), at(k + 1, j / rings), at(k + 1, (j + 1) / rings), at(k, (j + 1) / rings)].map(v => b.point(v, nn, c, .02, .97));
      b.index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    }
  }
  // 根盤：粗根由樹身張開後彎向四方，末端再分叉
  for (let i = 0; i < 17; i++) {
    const a = i / 17 * TAU + .22 * sin(i * 5), l = 1.1 + 1.5 * abs(sin(i * 2.3)), x = -L / 2 + 1.3, twist = .5 * sin(i * 3.7), r0 = GIANT.r * .96, w = .30 + .24 * abs(sin(i * 1.3 + 1));
    const at = (r, back, da) => V(x - back, max(-.4, AXIS + r * sin(a + da)), r * cos(a + da));
    const line = [at(r0 + .3, -2.6, 0), at(r0 + .42, -1, 0), at(r0 + .5, .1, .1 * twist), at(r0 + l * .5, .75 + .3 * sin(i * 3), .3 * twist), at(r0 + l * .85, .8 + .8 * sin(i * 1.7), .75 * twist), at(r0 + l * 1.05, .5 + 1.3 * sin(i * 1.7), 1.2 * twist)];
    b.tube(line, t => w * (1.15 - 1.02 * t) * (.2 + .8 * smooth(0, .3, t)), lod ? 4 : 8, barkPaint(...BARK, 1.6), undefined, .1);
    if (!lod) b.tube([line[3], line[3].clone().lerp(line[4], .6).add(V(-.35, .3 * cos(i), .35 * sin(i * 2))), line[4].clone().add(V(-.9, .55 * cos(i), .7 * sin(i * 2)))], t => w * .5 * (1 - .85 * t), 5, barkPaint(...BARK, 1.6));
  }
  // 折斷的粗枝
  for (const [x, a, l] of [[3.5, 2.3, 3.6], [9.5, .7, 2.9], [12.8, 1.9, 2.2]]) { const w = V(.35, sin(a), cos(a)).normalize(), at = V(x, AXIS + GIANT.r * .82 * sin(a), GIANT.r * .82 * cos(a)); b.tube([at, at.clone().addScaledVector(w, l * .5), at.clone().addScaledVector(w, l).add(V(.5, .3, 0))], t => .42 - .27 * t, lod ? 5 : 9, barkPaint(...BARK, 1), undefined, .06); }
  return b;
}

// 近處四級；最後一級到 REACH 為止，之後由 forest-far.js 接手
export const REACH = 212, FADE = .06;
const TREE = [14, 36, 88, REACH], reuse = k => (f, l) => KINDS[k].make(f, l);
export const FOREST = {
  ...bedShapes(builder),
  broad:{ forms:3, far:TREE, make:reuse('broad') }, birch:{ forms:2, far:TREE, make:reuse('birch') }, spruce:{ forms:2, far:TREE, make:reuse('spruce') },
  lone:{ forms:2, far:[28, 74, 160, REACH], make:reuse('lone') },
  willow:{ forms:2, far:[20, 56, 125, REACH], make:willow }, palm:{ forms:2, far:[18, 50, 110, REACH], make:palm }, acacia:{ forms:2, far:[18, 52, 115, REACH], make:acacia },
  rock:{ forms:3, far:[16, 60, 200], make:reuse('rock') }, log:{ forms:2, far:[22, 110], make:reuse('log') }, stump:{ forms:2, far:[16, 80], make:reuse('stump') },
  bush:{ forms:2, far:[13, 46, 105], make:reuse('bush') }, dry:{ forms:2, far:[13, 44, 130], make:dry }, fern:{ forms:3, far:[12, 46], make:reuse('fern') }, cap:{ forms:2, far:[20], make:reuse('cap') },
  giant:{ forms:1, far:[60, 420], make:(f, l) => giant(l) },
};
export function forestShapes() {
  const out = new Map();
  for (const [kind, { forms, far, make }] of Object.entries(FOREST)) for (let f = 0; f < forms; f++) far.forEach((d, l) => {
    const near = l ? far[l - 1] : 0; let g = make(f, l).finish(near, d);
    // 中距離的針葉樹加上實心內芯，枝層之間才不會透空
    if (kind === 'spruce' && l === 2) { const core = make(f, 3).finish(near, d).scale(.52, .97, .52), c = core.attributes.color; for (let i = 0; i < c.array.length; i++) c.array[i] *= .7; g = mergeGeometries([g, core]); }
    out.set(`${kind}/${f}/${l}`, g);
  });
  return shadowShapes(out);
}
// 遠處用的最簡樹形
export const farShape = (kind, form, level = 5) => ({ broad:1, birch:1, spruce:1, lone:1 }[kind] ? KINDS[kind].make(form, level) : { willow, palm, acacia }[kind](form, 3)).finish(0, 1);
