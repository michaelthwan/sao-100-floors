// 樹、石、倒木、蕨的模型。單位為公尺，底部在 y = 0。每種有數級精細度，頂點顏色已含樹冠內部的暗部。
// 頂點屬性 span：[近, 遠, 柔軟度]。著色器按距離在兩級之間漸變，見 woods.js。
import * as THREE from 'three';

const { sin, cos, PI, min, max, sqrt, abs, floor, hypot } = Math, TAU = PI * 2, GOLD = 2.39996;
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const clamp = v => min(1, max(0, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const tint = list => list.map(c => new THREE.Color(c));
const wave = (x, y, z) => sin(x * 1.7 + z * 2.3) * .5 + sin(y * 2.9 - x * 2.1 + 1.3) * .3 + sin(z * 4.7 + y * 3.1 + x * 3.7) * .2;

function builder() {
  const pos = [], nor = [], col = [], uv = [], flex = [], index = [];
  const point = (p, n, c, u, v, f = 0, k = 1) => { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c.r * k, c.g * k, c.b * k); uv.push(u, v); flex.push(f); return flex.length - 1; };
  return {
    point, index, get count() { return flex.length; },
    // 沿折線的管。radius(t)、paint(t, k, p) 決定粗細和顏色；lobes 令斷面不圓
    tube(line, radius, sides, paint, { flex:bend = () => 0, lobes = 0, cap = false, u = .01 } = {}) {
      const base = flex.length, n = line.length - 1, side = V(), out = V(), way = V(), q = V(), first = V(1, 0, 0);
      // 起始方向不可和管平行；之後沿用上一圈的方向，管身才不會扭轉
      if (abs(way.subVectors(line[n], line[0]).normalize().x) > .7) first.set(0, 0, 1);
      for (let i = 0; i <= n; i++) {
        way.subVectors(line[min(n, i + 1)], line[max(0, i - 1)]).normalize();
        side.copy(first).addScaledVector(way, -first.dot(way)).normalize(); first.copy(side); out.crossVectors(way, side);
        const slope = (radius(max(0, i - 1) / n) - radius(min(n, i + 1) / n)) / max(.01, line[max(0, i - 1)].distanceTo(line[min(n, i + 1)]));
        for (let k = 0; k <= sides; k++) {
          const a = k / sides * TAU, r = radius(i / n) * (1 + lobes * (.6 * sin(a * 5 + i * .35) + .4 * sin(a * 3 - i * .2 + 1)) * (1 - .5 * i / n));
          q.copy(side).multiplyScalar(cos(a)).addScaledVector(out, sin(a));
          const p = line[i].clone().addScaledVector(q, r);
          point(p, q.clone().addScaledVector(way, slope).normalize(), paint(i / n, a, p), u, .955 + .04 * k / sides, bend(p));
          if (i && k) { const d = flex.length - 1, c = d - 1, b = d - sides - 1, e = b - 1; index.push(e, d, b, e, c, d); }
        }
      }
      if (cap) {
        const c = point(line[n], way, cap, .02, .97, 0);
        for (let k = 0; k <= sides; k++) { const o = base + n * (sides + 1) + k; const p = V(pos[o * 3], pos[o * 3 + 1], pos[o * 3 + 2]); point(p, way, cap, .02, .97, 0, k % 2 ? .82 : .95); if (k) index.push(c, flex.length - 2, flex.length - 1); }
      }
    },
    finish(near, far) {
      const g = new THREE.BufferGeometry(), span = new Float32Array(flex.length * 3);
      flex.forEach((f, i) => span.set([near, far, f], i * 3));
      for (const [k, d, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, n));
      g.setAttribute('span', new THREE.BufferAttribute(span, 3));
      g.setIndex(index);
      return g;
    },
  };
}

// 一張葉片。lod 0 為 3×3 點的彎片，1 為有摺的四邊形，其餘為平面
function card(b, at, n, up, w, h, shade, normal, bend, lod) {
  const side = V().crossVectors(up, n).normalize(), v = V().crossVectors(n, side).normalize(), p = V();
  const put = (i, j, lift) => { p.copy(at).addScaledVector(side, i * w).addScaledVector(v, j * h).addScaledVector(n, lift); return b.point(p, normal(p), shade(p, j), .525 + .462 * i, .5 + .488 * j, bend); };
  if (lod === 0) {
    const o = b.count;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) put(i, j, -.34 * w * i * i - .22 * h * j * j + .1 * w);
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const a = o + j * 3 + i; b.index.push(a, a + 1, a + 4, a, a + 4, a + 3); }
  } else {
    const a = put(-1, -1, -.12 * w), c = put(1, -1, -.12 * w), d = put(1, 1, -.12 * w), e = put(-1, 1, -.12 * w);
    if (lod === 1) { const m = put(0, 0, .3 * w); b.index.push(a, c, m, c, d, m, d, e, m, e, a, m); } else b.index.push(a, c, d, a, d, e);
  }
}

// 葉團。crown 為整個樹冠的中心和半徑，用來計算明暗
function clump(b, c, r, squash, count, size, greens, crown, lod, seed) {
  const q = V(), n = V(), up = V(), out = V(), colour = new THREE.Color();
  const normal = p => {
    out.subVectors(p, crown.at).divide(crown.size); const far = out.length() || 1; out.divideScalar(far);
    return q.subVectors(p, c).normalize().multiplyScalar(.7).addScaledVector(out, .65).addScaledVector(UP, .38).normalize();
  };
  for (let i = 0; i < count; i++) {
    const y = 1 - 1.72 * (i + .5) / count, a = i * GOLD + seed * 1.7, l = sqrt(1 - min(1, y * y)), j = sin(i * 12.9 + seed * 7.1);
    n.set(l * cos(a), y, l * sin(a));
    const at = V(c.x + n.x * r * (.80 + .16 * j), c.y + n.y * r * squash * (.80 + .16 * j), c.z + n.z * r * (.80 + .16 * j));
    // 葉片面向外，再各自轉一點，邊緣才會蓬鬆
    n.x += .62 * sin(i * 5.3 + seed); n.z += .62 * cos(i * 4.1 + seed); n.y += .35 + .3 * j; n.normalize();
    up.set(.7 * sin(i * 3.7 + seed), 1, .7 * cos(i * 2.9 + seed)).normalize();
    if (abs(up.dot(n)) > .94) up.set(1, .2, 0).normalize();
    const w = size * (1 + .22 * sin(i * 7.7 + seed)), light = .5 + .5 * sin(i * 9.1 + seed * 3.3);
    card(b, at, n, up, w, w * 1.08, (p, j2) => {
      out.subVectors(p, crown.at).divide(crown.size);
      const inner = smooth(.25, 1.02, out.length()), high = clamp(.5 + .5 * out.y), own = clamp(.5 + .5 * (p.y - c.y) / (r * squash));
      const t = clamp(.12 + .34 * high + .34 * own + .18 * j2 * .5 + .16 * light);
      if (t < .5) colour.copy(greens[0]).lerp(greens[1], t * 2); else colour.copy(greens[1]).lerp(greens[2], t * 2 - 1);
      return colour.multiplyScalar((.64 + .36 * inner) * (.84 + .20 * high) * (.80 + .22 * own));
    }, normal, 1, lod);
  }
}
// 遠樹的樹冠：不規則的圓球
function ball(b, at, size, greens, sides, rings, seed) {
  const o = b.count, c = new THREE.Color(), n = V();
  const put = (y, a, l) => {
    n.set(l * cos(a), y, l * sin(a));
    const k = 1 + .17 * wave(n.x * 1.9 + seed, n.y * 2.1, n.z * 1.9 - seed), t = clamp(.5 + .55 * y + .2 * sin(a * 3 + seed));
    if (t < .5) c.copy(greens[0]).lerp(greens[1], t * 2); else c.copy(greens[1]).lerp(greens[2], (t * 2 - 1) * .8);
    // 葉片貼圖有明暗，這裡調暗至相近
    b.point(V(at.x + n.x * size.x * k, at.y + n.y * size.y * k, at.z + n.z * size.z * k), n.clone().addScaledVector(UP, .4).normalize(), c, .045, .97, .6, .56 + .24 * (y + 1) / 2);
  };
  put(-.86, 0, 0);
  for (let j = 0; j < rings; j++) { const y = rings > 2 ? [-.58, .08, .66][j] : -.42 + .80 * j; for (let i = 0; i < sides; i++) put(y, (i + j * .5) / sides * TAU, sqrt(1 - y * y)); }
  put(1, 0, 0);
  for (let i = 0; i < sides; i++) {
    const k = (i + 1) % sides;
    b.index.push(o, o + 1 + i, o + 1 + k);
    for (let j = 1; j < rings; j++) { const p = o + 1 + (j - 1) * sides, r = p + sides; b.index.push(p + i, r + i, p + k, p + k, r + i, r + k); }
    const top = o + 1 + (rings - 1) * sides; b.index.push(top + i, o + 1 + rings * sides, top + k);
  }
}

const BARK = tint(['#5d5142', '#83745f', '#a4967c']), MOSS = new THREE.Color('#6f8f3c');
// 樹皮：下段較深，北面長苔
function bark(tones, moss, top) {
  const c = new THREE.Color();
  return (t, a, p) => {
    c.copy(tones[1]).lerp(tones[sin(a * 3 + p.y * 1.3) > 0 ? 2 : 0], .35 * abs(sin(a * 3 + p.y * 1.3)));
    const north = clamp(.5 - .75 * sin(a)) * (1 - smooth(.2, top, p.y));
    c.lerp(MOSS, moss * north * (.7 + .3 * sin(p.y * 5 + a * 4)));
    return c.multiplyScalar(.62 + .38 * smooth(0, 1.1, p.y));
  };
}

// 闊葉樹。form 決定彎曲；p 為樹形參數
const BROAD = {
  broad:{ h:12.6, r:.36, bole:.34, reach:3.0, arms:10, leaf:1.78, squash:.80, size:.84, flare:1.1, greens:['#2a6330', '#5da03a', '#b9da5c'], moss:.85 },
  birch:{ h:10.4, r:.135, bole:.40, reach:1.65, arms:8, leaf:1.12, squash:1.05, size:.62, flare:.5, greens:['#4a8034', '#8dbb45', '#d6e573'], moss:.12, pale:true },
  lone:{ h:13.4, r:.74, bole:.23, reach:5.7, arms:13, leaf:2.45, squash:.70, size:1.08, flare:1.25, greens:['#2f6b32', '#66a53c', '#c3de62'], moss:.45 },
  elder:{ h:19, r:1.28, bole:.25, reach:9.2, arms:14, leaf:3.1, squash:.66, size:1.35, flare:1.6, greens:['#265f36', '#529642', '#b2d566'], moss:1 },
};
function broadleaf(kind, form, lod) {
  const P = BROAD[kind], b = builder(), greens = tint(P.greens), s = form * 2.1 + P.h, H = P.h, big = kind === 'lone' || kind === 'elder';
  const tones = P.pale ? tint(['#8f8a7c', '#e4ded0', '#f6f2e8']) : BARK, paint = bark(tones, P.moss, H * .42);
  const lean = kind === 'birch' ? .55 : .5 + .25 * form;
  const spine = t => V(lean * sin(t * 2.6 + s) * t * (1 + big), t * H * .80, lean * cos(t * 2.1 + s * 1.7) * t * (1 + big));
  const thick = t => P.r * (1 - .80 * t ** .85) + P.r * P.flare * max(0, 1 - t * H * .8 / (P.r * 3.4)) ** 2.4;
  const crown = { at:V(0, H * (P.bole + 1) * .5, 0).add(spine(.7).setY(0)), size:V(P.reach + P.leaf * .8, H * (1 - P.bole) * .53, P.reach + P.leaf * .8) };
  if (lod >= 4) {
    if (lod === 4) b.tube([spine(0), spine(.6)], () => P.r * 1.15, 3, paint);
    ball(b, crown.at, crown.size.clone().multiply(V(.86, .92, .86)), greens, lod > 4 ? 5 : 6, lod > 4 ? 2 : 3, s);
    return b;
  }
  // 主幹。根部以下多伸一點，斜坡上不會懸空
  const n = [big ? 12 : P.pale ? 16 : 9, P.pale ? 9 : 5, 3, 2][lod], sides = [big ? 16 : 10, 6, 4, 3][lod], line = [spine(0).setY(-.7)];
  for (let i = 0; i <= n; i++) line.push(spine((i / n) ** (lod < 2 ? 1.5 : 1)));
  const reachT = i => i === 0 ? 0 : ((i - 1) / n) ** (lod < 2 ? 1.5 : 1);
  b.tube(line, t => thick(reachT(t * (n + 1))), sides, (t, a, p) => {
    const c = paint(t, a, p);
    // 白樺的橫紋
    if (P.pale && lod < 2 && sin(p.y * 7.3 + sin(a * 2 + p.y) * 2) > .45) c.multiplyScalar(.34);
    return c;
  }, { lobes:lod < 2 ? big ? .13 : .07 : 0, flex:p => .25 * smooth(H * .3, H, p.y) });
  if (big && lod < 2) for (let i = 0; i < 7; i++) {
    // 露出地面的大根
    const a = i / 7 * TAU + .4 * sin(i * 3 + s), l = P.r * (2.5 + sin(i * 5)), d = V(cos(a), 0, sin(a)), w = V(-sin(a), 0, cos(a)).multiplyScalar(.35 * sin(i * 7));
    b.tube([d.clone().multiplyScalar(P.r * .5).setY(P.r * 1.15), d.clone().multiplyScalar(P.r * 1.3).setY(P.r * .42), d.clone().multiplyScalar(l * .75).add(w).setY(P.r * .06), d.clone().multiplyScalar(l * 1.1).addScaledVector(w, 2).setY(-.45)], t => P.r * (.42 - .27 * t), lod ? 4 : 7, paint);
  }
  const clumps = [];
  for (let i = 0; i < P.arms; i++) {
    const f = i / (P.arms - 1), t = P.bole * .92 + (.86 - P.bole * .92) * f, a = i * GOLD + s, span = P.reach * (big ? 1 - .62 * f ** 1.5 : sin(PI * (.26 + .56 * f))) * (.86 + .2 * sin(i * 3.3 + s));
    const root = spine(t), rise = H * (P.pale ? .13 : big ? .07 + .07 * f : .085), tip = V(root.x + span * cos(a), root.y + rise + .4 * sin(i * 2.7), root.z + span * sin(a));
    const mid = root.clone().lerp(tip, .5); mid.y -= .1 * span * (big ? .2 : 1); mid.x += .1 * span * sin(a); mid.z -= .1 * span * cos(a);
    if (lod < 3) b.tube(lod < 2 ? [root, mid, tip] : [root, tip], q => thick(t) * (.62 - .46 * q), [6, 4, 3][lod], paint, { flex:p => .3 + .5 * hypot(p.x - root.x, p.z - root.z) / P.reach });
    const r = P.leaf * (1 - .22 * f) * (.92 + .14 * sin(i * 4.9 + s));
    clumps.push([tip, r]);
    if (big || i % 3) clumps.push([root.clone().lerp(tip, .52).add(V(.5 * sin(i * 3), r * .42, .5 * cos(i * 5))), r * .82]);
  }
  clumps.push([spine(1).setY(H - P.leaf * P.squash * .9), P.leaf * .95]);
  const total = clumps.length;
  const cards = [big ? 32 : 24, big ? 13 : 10, big ? 5 : 4, 0][lod], size = P.size * [1, 1.38, 2.05][lod];
  if (lod < 3) clumps.forEach(([c, r], i) => clump(b, c, r, P.squash, cards, size, greens, crown, lod, i * 1.3 + s));
  // 第三級：數片大葉片加一個實心內芯，遠看不透光
  else {
    ball(b, crown.at, crown.size.clone().multiplyScalar(.70), greens, 6, 2, s);
    for (let i = 0; i < total; i += big ? 2 : 1) clump(b, clumps[i][0], clumps[i][1], P.squash, 2, P.size * 2.3, greens, crown, 3, i * 2.3 + s);
  }
  return b;
}

// 針葉樹：一圈圈下垂的枝
function spruce(form, lod) {
  const b = builder(), H = form ? 16.5 : 14, R = form ? 2.75 : 3.3, greens = tint(['#1c5140', '#3c8055', '#93c067']), paint = bark(BARK, .7, 5), c = new THREE.Color();
  const wide = y => R * (1 - y / H) ** .82, low = form ? 2.6 : 1.7, at = y => V(.16 * sin(y * .5 + form), y, .16 * cos(y * .4));
  if (lod < 4) b.tube([at(0).setY(-.6), at(0), at(1), at(H * .5), at(H * .97)].slice(lod > 1 ? 1 : 0), t => { const y = t * H; return .30 * (1 - t * .92) + (y < 3 ? .18 * max(0, 1 - y / 1.4) : 0); }, [9, 5, 3, 3][lod], paint, { lobes:lod < 1 ? .07 : 0 });
  else if (lod === 4) b.tube([at(0), at(low + 1)], () => .3, 3, paint);
  if (lod >= 3) {
    // 遠樹：疊起的圓錐，邊緣有高低
    const tiers = lod === 3 ? 4 : 2, sides = lod === 3 ? 7 : 5;
    for (let i = 0; i < tiers; i++) {
      const y = low + (H - low) * i / tiers, top = min(H, y + (H - low) / tiers * (i === tiers - 1 ? 1 : 1.7)), o = b.count;
      c.copy(greens[1]).lerp(greens[2], .25);
      b.point(at(top), UP, c, .045, .97, .7, .74);
      for (let k = 0; k < sides; k++) { const a = (k + i * .5) / sides * TAU, r = wide(y) * (.95 + .13 * sin(k * 5 + i * 3)), p = at(y); c.copy(greens[0]).lerp(greens[1], .55); b.point(V(p.x + r * cos(a), y - .35 + .4 * sin(k * 7 + i), p.z + r * sin(a)), V(cos(a), .55, sin(a)).normalize(), c, .045, .97, .5, .72); }
      for (let k = 0; k < sides; k++) b.index.push(o, o + 1 + (k + 1) % sides, o + 1 + k);
    }
    return b;
  }
  const rows = [21, 14, 9][lod], q = V(), way = V(), side = V(), n = V();
  for (let j = 0; j < rows; j++) {
    const f = j / (rows - 1), y = low + (H * .955 - low) * f ** .94, r = wide(y) * (1 + .1 * sin(j * 2.9)) + .34, count = max(4, Math.round([11, 8, 6][lod] * (1 - .42 * f)));
    for (let i = 0; i < count; i++) {
      const a = i / count * TAU + j * 1.13 + .14 * sin(i * 5 + j), l = r * (.9 + .16 * sin(i * 3.7 + j * 2)), w = l * [.40, .52, .66][lod] + .20, droop = .44 + .16 * (1 - f);
      way.set(cos(a), 0, sin(a)); side.set(-sin(a), 0, cos(a));
      const root = at(y), steps = [3, 2, 1][lod], o = b.count, light = .5 + .5 * sin(i * 7 + j * 3);
      for (let s = 0; s <= steps; s++) for (const e of lod < 2 ? [-1, 0, 1] : [-1, 1]) {
        const d = s / steps, out = l * d;
        q.copy(root).addScaledVector(way, out).addScaledVector(side, e * w * (1 - .25 * d)); q.y += .16 * l * d - droop * l * d * d * 1.25 - abs(e) * w * .34;
        n.copy(way).multiplyScalar(.75).addScaledVector(side, e * .35).addScaledVector(UP, .8).normalize();
        c.copy(greens[0]).lerp(greens[1], clamp(.15 + d)).lerp(greens[2], smooth(.55, 1, d) * (.34 + .4 * light)).multiplyScalar((.56 + .44 * smooth(.1, .9, d)) * (.86 + .2 * f));
        b.point(q, n, c, .525 + .462 * e, .03 + .95 * d, .25 + .75 * d);
      }
      const across = lod < 2 ? 3 : 2;
      for (let s = 0; s < steps; s++) for (let e = 0; e < across - 1; e++) { const p = o + s * across + e, k = p + across; b.index.push(p, k, k + 1, p, k + 1, p + 1); }
    }
  }
  return b;
}

// 灌木
function bush(form, lod) {
  const b = builder(), greens = tint(form ? ['#2d5c2a', '#5f9736', '#bcd05a'] : ['#24522c', '#4a8737', '#9cc552']), list = form ? [[0, .62, 0, .72], [.62, .48, .2, .56], [-.5, .5, .36, .58], [.05, .46, -.62, .54]] : [[0, .74, 0, .82], [.72, .5, -.3, .6], [-.62, .46, -.28, .6], [.1, .44, .7, .56]];
  const crown = { at:V(0, .5, 0), size:V(1.35, 1.05, 1.35) };
  if (lod === 2) { ball(b, V(0, .5, 0), V(1.1, .74, 1.1), greens, 6, 2, form * 3); return b; }
  list.forEach(([x, y, z, r], i) => clump(b, V(x, y, z), r, .84, lod ? 7 : 17, lod ? .56 : .40, greens, crown, lod ? 2 : 1, i * 2.7 + form));
  return b;
}
// 蕨：葉片貼圖彎成拱形
function fern(form, lod) {
  const b = builder(), greens = tint(['#2a5a28', '#5c9a38', '#a9cc58']), fronds = lod ? 5 : 9, steps = lod ? 2 : 4, c = new THREE.Color(), way = V(), side = V(), p = V(), n = V();
  for (let i = 0; i < fronds; i++) {
    const a = i / fronds * TAU + .3 * sin(i * 5 + form), l = (form ? .92 : .74) * (.86 + .22 * sin(i * 3.1 + form)), high = form ? .52 : .40, w = .20 * (lod ? 1.5 : 1.1), o = b.count;
    way.set(cos(a), 0, sin(a)); side.set(-sin(a), 0, cos(a));
    for (let s = 0; s <= steps; s++) for (const e of [-1, 0, 1]) {
      const d = s / steps;
      p.set(0, -.04, 0).addScaledVector(way, l * d).addScaledVector(side, e * w); p.y += high * sin(d * 2.55) * 1.05 - abs(e) * .05;
      n.copy(way).multiplyScalar(.3).addScaledVector(side, e * .25).addScaledVector(UP, 1).normalize();
      c.copy(greens[0]).lerp(greens[1], clamp(d * 1.5)).lerp(greens[2], smooth(.5, 1, d) * .7).multiplyScalar(.48 + .52 * smooth(0, .6, d));
      b.point(p, n, c, .525 + .462 * e, .02 + .96 * d, .35 * d);
    }
    for (let s = 0; s < steps; s++) for (let e = 0; e < 2; e++) { const q = o + s * 3 + e; b.index.push(q, q + 3, q + 4, q, q + 4, q + 1); }
  }
  return b;
}

// 石：正二十面體切削後變形，朝上的面長苔
function rock(form, lod) {
  const b = builder(), raw = new THREE.IcosahedronGeometry(1, [3, 1, 0][lod]).attributes.position, stone = tint(['#7f7f7c', '#a19d92', '#c0b9a8']), c = new THREE.Color(), p = V();
  const planes = Array.from({ length:9 }, (_, i) => { const y = 1 - 2 * (i + .5) / 9, a = i * GOLD + form * 1.9, l = sqrt(1 - y * y); return [V(l * cos(a), y, l * sin(a)), .70 + .17 * sin(i * 4.7 + form * 3)]; });
  const wide = [V(1.12, .80, .94), V(.92, 1.02, 1.05), V(1.25, .64, 1.02)][form];
  const shape = q => {
    p.copy(q).normalize();
    // 多個平面切出稜角
    let k = 1; for (const [d, far] of planes) { const e = d.dot(p); if (e > .01) k = min(k, far / e); }
    p.multiplyScalar(k * .94 + .08 + .035 * wave(p.x * 3, p.y * 3 + form, p.z * 3)).multiply(wide); p.y += .34;
    return p.clone();
  };
  // 相同位置共用法線，稜角保留一部分
  const pts = [], sum = new Map(), key = q => [q.x, q.y, q.z].map(v => Math.round(v * 500)).join();
  for (let i = 0; i < raw.count; i++) pts.push(shape(V().fromBufferAttribute(raw, i)));
  const flat = [];
  for (let i = 0; i < pts.length; i += 3) { const n = V().crossVectors(pts[i + 1].clone().sub(pts[i]), pts[i + 2].clone().sub(pts[i])); for (let k = 0; k < 3; k++) { const h = key(pts[i + k]); sum.set(h, (sum.get(h) ?? V()).add(n)); } flat.push(n.normalize()); }
  const made = new Map();
  for (let i = 0; i < pts.length; i++) {
    const h = key(pts[i]);
    if (lod === 0 && made.has(h)) { b.index.push(made.get(h)); continue; }
    const n = sum.get(h).clone().normalize().addScaledVector(lod ? flat[floor(i / 3)] : n0, lod ? .5 : 0).normalize(), q = pts[i], w = wave(q.x * 2.6, q.y * 2.6, q.z * 2.6 + form);
    c.copy(stone[1]).lerp(stone[w > 0 ? 2 : 0], min(1, abs(w) * 1.3));
    c.lerp(MOSS, .92 * smooth(.42, .86, n.y + .30 * wave(q.x * 4.1, q.y * 3, q.z * 4.3)));
    c.multiplyScalar(.52 + .48 * smooth(-.05, .6, q.y));
    const id = b.point(q, n, c, .02, .97); made.set(h, id); b.index.push(id);
  }
  return b;
}
const n0 = V();

// 倒木，沿 X 軸，長 6 公尺
function log(form, lod) {
  const b = builder(), c = new THREE.Color(), sides = lod ? 6 : 12, n = lod ? 2 : 8, wood = new THREE.Color('#c79f68');
  const paint = (t, a, p) => { c.copy(BARK[1]).lerp(BARK[sin(a * 4 + p.x * 2) > 0 ? 2 : 0], .4); const up = (p.y - .3) / .34; c.lerp(MOSS, .95 * smooth(.05, .75, up + .38 * wave(p.x * 1.4, 0, p.z * 3 + form))); return c.multiplyScalar(.55 + .45 * smooth(-.1, .45, p.y)); };
  const line = Array.from({ length:n + 1 }, (_, i) => { const t = i / n; return V(-3 + 6 * t, .27 + .03 * sin(t * 5 + form), .16 * sin(t * 3.4 + form)); });
  b.tube(line, t => .345 - .07 * t + (t < .1 ? .05 : 0), sides, paint, { lobes:lod ? 0 : .06, cap:wood });
  b.tube([line[1], line[0]], () => .36, sides, paint, { cap:wood });
  if (!lod) for (const [x, y, z, l] of form ? [[.7, .5, .55, .9], [-1.2, .7, -.4, .6]] : [[1.3, .75, .3, .8]]) b.tube([V(x, .35, 0), V(x + .12, .35 + y * l * .6, z * l * .7), V(x + .3, .35 + y * l, z * l)], t => .1 - .045 * t, 6, paint, { cap:wood });
  return b;
}
function stump(form, lod) {
  const b = builder(), c = new THREE.Color(), high = form ? .62 : .46, sides = lod ? 7 : 18, wood = new THREE.Color('#cfa66e');
  const paint = (t, a, p) => { c.copy(BARK[1]).lerp(BARK[sin(a * 5) > 0 ? 2 : 0], .45); c.lerp(MOSS, .8 * clamp(.55 - .7 * sin(a) + .3 * sin(a * 7))); return c.multiplyScalar(.55 + .45 * smooth(-.05, .4, p.y)); };
  b.tube([V(0, -.4, 0), V(0, 0, 0), V(0, .16, 0), V(.01, high * .6, 0), V(.02, high, .01)], t => [.80, .66, .47, .42, .40][Math.round(t * 4)], sides, paint, { lobes:lod ? .06 : .16, cap:wood });
  return b;
}
// 蘑菇，一叢
function cap(form) {
  const b = builder(), red = new THREE.Color(form ? '#d9a35a' : '#d9472f'), white = new THREE.Color('#f4ead6');
  for (let i = 0; i < 4; i++) {
    const a = i * 2.2 + form, q = i ? .13 + .04 * i : 0, h = .17 - .03 * i, r = .10 - .014 * i, x = q * cos(a), z = q * sin(a);
    b.tube([V(x, -.03, z), V(x + .01, h, z)], () => r * .26, 5, () => white, { u:.02 });
    const o = b.count; b.point(V(x + .01, h + r * .72, z), UP, red, .02, .97);
    for (const [k, y] of [[.72, .46], [1, 0]]) for (let j = 0; j < 7; j++) { const t = j / 7 * TAU; b.point(V(x + .01 + k * r * cos(t), h + y * r, z + k * r * sin(t)), V(k * cos(t), 1.1 - k * .8, k * sin(t)).normalize(), !form && j % 3 === 1 && k < 1 ? white : red, .02, .97); }
    for (let j = 0; j < 7; j++) { const k = (j + 1) % 7; b.index.push(o, o + 1 + k, o + 1 + j, o + 1 + j, o + 1 + k, o + 8 + j, o + 1 + k, o + 8 + k, o + 8 + j); }
  }
  return b;
}

// 每種的款數、各級的最遠距離（公尺）和做法。最後一級之外不顯示
export const KINDS = {
  broad:{ forms:3, far:[17, 46, 105, 215, 420, 1e5], make:(f, l) => broadleaf('broad', f, l) },
  birch:{ forms:2, far:[15, 40, 95, 200, 420, 1e5], make:(f, l) => broadleaf('birch', f, l) },
  spruce:{ forms:2, far:[17, 44, 100, 210, 420, 1e5], make:spruce },
  lone:{ forms:2, far:[30, 78, 170, 330, 560, 1e5], make:(f, l) => broadleaf('lone', f, l) },
  elder:{ forms:1, far:[40, 95, 200, 380, 700, 1e5], make:(f, l) => broadleaf('elder', f, l) },
  rock:{ forms:3, far:[16, 60, 260], make:rock },
  log:{ forms:2, far:[22, 110], make:log },
  stump:{ forms:2, far:[16, 80], make:stump },
  bush:{ forms:2, far:[13, 52, 200], make:bush },
  fern:{ forms:2, far:[13, 48], make:fern },
  cap:{ forms:2, far:[17], make:cap },
};
// 兩級之間的漸變佔距離的比例
export const FADE = .06;
export function shapeSet() {
  const out = new Map();
  for (const [kind, { forms, far, make }] of Object.entries(KINDS)) for (let f = 0; f < forms; f++) far.forEach((d, l) => out.set(`${kind}/${f}/${l}`, make(f, l).finish(l ? far[l - 1] : 0, d)));
  return out;
}
