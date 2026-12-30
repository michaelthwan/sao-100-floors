// 霍倫卡村的建模工具。全村外觀是一個網格、一個材質；頂點依遠、中、近三段存放，距離遠時只畫前段。
import * as THREE from 'three';

// 表面種類。LEAF 和 CLOTH 的 extra 為隨風擺動的幅度，PLASTER 的 extra 為簷口高度
export const PAINT = 0, PLASTER = 1, STONE = 2, TILE = 3, THATCH = 4, WOOD = 5, METAL = 6, GLAZE = 7, CLOTH = 8, LEAF = 9, SOIL = 10;
// SHADE：木料投在灰泥上的影。陰影圖每格約 0.2 公尺，畫不出 10 公分木料的影，改由頂點按太陽方向移動。glow 為木料凸出的深度，extra 為簷口高度
export const SHADE = 14;

// 可增長的浮點陣列，免去逐點推入一般陣列再轉換
class Grow {
  constructor() { this.a = new Float32Array(3072); this.length = 0; }
  room(n) { const need = this.length + n; if (need > this.a.length) { const b = new Float32Array(Math.max(need, this.a.length * 2)); b.set(this.a.subarray(0, this.length)); this.a = b; } const at = this.length; this.length = need; return at; }
}
let P = new Float32Array(3072), N = new Float32Array(3072);
const NM = new THREE.Matrix3();
// 與 BufferGeometry.applyMatrix4 相同的算式，直接在陣列上計算
function move(matrix, n) {
  const e = matrix.elements, q = NM.getNormalMatrix(matrix).elements;
  for (let i = 0; i < n; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], w = 1 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    P[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w; P[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w; P[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    const a = N[i], b = N[i + 1], c = N[i + 2], u = q[0] * a + q[3] * b + q[6] * c, v = q[1] * a + q[4] * b + q[7] * c, t = q[2] * a + q[5] * b + q[8] * c, l = 1 / (Math.sqrt(u * u + v * v + t * t) || 1);
    N[i] = u * l; N[i + 1] = v * l; N[i + 2] = t * l;
  }
}
// 方塊的 36 個頂點，次序、法線與 BoxGeometry 相同，尺寸代入即可，免去每件重建
const CUBE = new THREE.BoxGeometry(2, 2, 2).toNonIndexed().attributes;
// n 為 30 時不含背面
export function cube(w, h, d, n = 36) {
  const from = CUBE.position.array, p = new Float32Array(n * 3), a = w / 2, b = h / 2, c = d / 2;
  for (let i = 0; i < p.length; i += 3) { p[i] = from[i] * a; p[i + 1] = from[i + 1] * b; p[i + 2] = from[i + 2] * c; }
  return { attributes:{ position:{ array:p, count:n }, normal:CUBE.normal, uv:CUBE.uv } };
}
export function maker(random, inside = false) {
  const stores = [0, 1, 2].map(() => ({ at:new Grow(), normal:new Grow(), colour:new Grow(), info:new Grow(), flat:new Grow() })), frames = [];
  let into = stores[1];
  const c = new THREE.Color(), m = new THREE.Matrix4(), e = new THREE.Euler();
  const tier = (i, run) => { const old = into; into = stores[i]; run(); into = old; };
  const far = run => tier(0, run), fine = run => tier(2, run);
  // keep：保留幾何自帶的法線；uv 為每個頂點的表面座標
  function add(geo, hex, { surf = PAINT, glow = 0, extra = 0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, smooth = false, along = null, uv = null, tone = 0, matrix = null } = {}) {
    const { at, normal, colour, info, flat } = into, from = geo.attributes.position.array, index = geo.index?.array, count = index ? index.length : geo.attributes.position.count, n = count * 3, seed = random() * 9;
    if (P.length < n) { P = new Float32Array(n * 2); N = new Float32Array(n * 2); }
    if (index) for (let i = 0, k = 0; i < count; i++) { const j = index[i] * 3; P[k++] = from[j]; P[k++] = from[j + 1]; P[k++] = from[j + 2]; }
    else P.set(from);
    if (smooth) {
      const own = geo.attributes.normal.array;
      if (index) for (let i = 0, k = 0; i < count; i++) { const j = index[i] * 3; N[k++] = own[j]; N[k++] = own[j + 1]; N[k++] = own[j + 2]; }
      else N.set(own);
    } else for (let i = 0; i < n; i += 9) {
      const bx = P[i + 3], by = P[i + 4], bz = P[i + 5], px = P[i + 6] - bx, py = P[i + 7] - by, pz = P[i + 8] - bz, qx = P[i] - bx, qy = P[i + 1] - by, qz = P[i + 2] - bz;
      const u = Math.fround(py * qz - pz * qy), v = Math.fround(pz * qx - px * qz), t = Math.fround(px * qy - py * qx), l = 1 / (Math.sqrt(u * u + v * v + t * t) || 1);
      N[i] = N[i + 3] = N[i + 6] = u * l; N[i + 1] = N[i + 4] = N[i + 7] = v * l; N[i + 2] = N[i + 5] = N[i + 8] = t * l;
    }
    if (along === null) {
      let ax = Infinity, ay = Infinity, az = Infinity, bx = -Infinity, by = -Infinity, bz = -Infinity;
      for (let i = 0; i < n; i += 3) { const u = P[i], v = P[i + 1], t = P[i + 2]; if (u < ax) ax = u; if (u > bx) bx = u; if (v < ay) ay = v; if (v > by) by = v; if (t < az) az = t; if (t > bz) bz = t; }
      const sx = bx - ax, sy = by - ay, sz = bz - az; along = sx >= sy && sx >= sz ? 0 : sy >= sz ? 1 : 2;
    }
    const F = flat.room(count * 2), lay = flat.a, guv = uv === true ? geo.attributes.uv.array : null, call = typeof extra === 'function', I = info.room(count * 4), said = info.a, one = (along + 1) % 3, two = (along + 2) % 3;
    for (let i = 0; i < count; i++) {
      const j = guv ? (index ? index[i] : i) * 2 : i * 3, u = guv ? guv[j] : P[j + along] + seed, v = guv ? guv[j + 1] : P[j + one] + P[j + two] + seed * 2, k = I + i * 4;
      lay[F + i * 2] = u; lay[F + i * 2 + 1] = v; said[k] = surf; said[k + 1] = glow; said[k + 2] = inside ? 1 : 0; said[k + 3] = call ? extra(v) : extra;
    }
    move(matrix ?? m.makeRotationFromEuler(e.set(rx, ry, rz)).setPosition(x, y, z), n);
    for (let i = frames.length; i--;) move(frames[i], n);
    c.set(hex); if (tone) c.multiplyScalar(1 + (random() - .5) * tone);
    let k = at.room(n); at.a.set(P.subarray(0, n), k); k = normal.room(n); normal.a.set(N.subarray(0, n), k);
    k = colour.room(n); const dye = colour.a, { r, g, b } = c; for (const end = k + n; k < end; k += 3) { dye[k] = r; dye[k + 1] = g; dye[k + 2] = b; }
  }
  const box = (x, y, z, w, h, d, hex, more = {}) => add(cube(w, h, d), hex, { surf:WOOD, tone:.16, ...more, x, y, z });
  // 兩點之間的木料。round 為邊數，不填為方料
  const A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  function rod(a, b, w, h, hex, { round = 0, end = 1, ...more } = {}) {
    A.set(...a); B.set(...b); Z.subVectors(B, A); const l = Z.length(); Z.normalize();
    X.set(0, 1, 0).cross(Z); if (X.lengthSq() < .001) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X);
    const g = round ? new THREE.CylinderGeometry(w / 2 * end, w / 2, l, round, 1).rotateX(Math.PI / 2) : cube(w, h, l);
    add(g, hex, { surf:WOOD, tone:.18, along:2, ...more, matrix:new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(A.add(B).multiplyScalar(.5)) });
  }
  // 倒角木料，近看邊緣有受光。長邊由尺寸決定
  function beam(x, y, z, w, h, d, hex, more = {}) {
    const s = [w, h, d], l = s.indexOf(Math.max(...s)), [a, b] = l === 0 ? [d / 2, h / 2] : l === 1 ? [w / 2, d / 2] : [w / 2, h / 2], k = Math.min(a, b) * .3;
    const shape = new THREE.Shape([[-a + k, -b], [a - k, -b], [a, -b + k], [a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(shape, { depth:s[l], bevelEnabled:false }).translate(0, 0, -s[l] / 2);
    if (l === 0) g.rotateY(Math.PI / 2); else if (l === 1) g.rotateX(-Math.PI / 2);
    add(g, hex, { surf:WOOD, tone:.18, along:l, ...more, x, y, z });
  }
  // 手工木料：貼在牆面，正面四邊有不齊的倒角，不畫背面。z 為牆面，out 為凸出的深度
  let grainAt = 0;
  function hewn(x, y, z, w, h, out, hex, { rz = 0, rough = 1, ...more } = {}) {
    const a = w / 2, b = h / 2, k = Math.min(a, b) * .34, q = () => k * (.55 + .8 * random() * rough), lie = w >= h, s = grainAt = (grainAt + 1.37) % 9;
    const o = [[-a, -b], [a, -b], [a, b], [-a, b]], f = [[-a + q(), -b + q()], [a - q(), -b + q()], [a - q(), b - q()], [-a + q(), b - q()]], v = [], t = [];
    const put = (...ps) => { for (const [px, py, pz] of ps) { v.push(px, py, pz); const e = pz < out - .001 ? (out - pz) * .7 : 0; t.push((lie ? px : py) + s, (lie ? py : px) + e + s * 2); } };
    const O = i => [...o[i & 3], 0], M = i => [...o[i & 3], out - k * .8], F = i => [...f[i & 3], out];
    put(F(0), F(1), F(2), F(0), F(2), F(3));
    for (let i = 0; i < 4; i++) { put(M(i), M(i + 1), F(i + 1), M(i), F(i + 1), F(i)); put(O(i), O(i + 1), M(i + 1), O(i), M(i + 1), M(i)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.length, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2));
    add(g, hex, { surf:WOOD, tone:.2, uv:true, ...more, x, y, z, rz });
  }
  // 彎木：由 a 到 b（牆面座標 [x, y]），中段向左側拱出 bulge
  function bent(a, b, z, bulge, w, out, hex, n = 5, more = {}) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, s = grainAt = (grainAt + 1.37) % 9;
    const at = (u, k) => { const c = 4 * bulge * u * (1 - u), d = 4 * bulge * (1 - 2 * u) / l, m = Math.hypot(1, d), nx = (-ty - tx * d) / m, ny = (tx - ty * d) / m, ww = w * (.92 + .16 * Math.sin(u * 3 + s)); return [a[0] + tx * l * u - ty * c + nx * k * ww, a[1] + ty * l * u + tx * c + ny * k * ww]; };
    const e = .34, strip = (k0, z0, k1, z1) => sheet(n, 1, (u, v) => { const [x, y] = at(u, k0 + (k1 - k0) * v); return [x, y, z + z0 + (z1 - z0) * v, u * l + s, k0 + (k1 - k0) * v + s * 2]; }, hex, { surf:WOOD, tone:.12, ...more });
    strip(-e, out, e, out); strip(-.5, out * .72, -e, out); strip(e, out, .5, out * .72); strip(-.5, 0, -.5, out * .72); strip(.5, out * .72, .5, 0);
    return (u, k) => at(u, k);
  }
  // 影。half 為牆的半長，影移出牆外的部分不畫
  const cast = (nu, fn, z, out, eave, half, hex) => { const [a, b, c] = [fn(0, 0), fn(1, 0), fn(0, 1)], flip = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0; sheet(nu, 1, (u, v) => { const [x, y] = fn(u, v); return [x, y, z + .008, x, half]; }, hex, { surf:SHADE, glow:out, extra:eave, tone:0, smooth:false, flip }); };
  const peg = (x, y, z, r = .022) => add(new THREE.CylinderGeometry(r * .8, r, .05, 5).rotateX(Math.PI / 2), '#8f6b45', { surf:WOOD, tone:.3, x, y, z:z + .012, rz:x * 9 });
  const drum = (x, y, z, r, h, hex, sides = 12, top = r, more = {}) => add(new THREE.CylinderGeometry(top, r, h, sides), hex, { along:1, tone:.12, ...more, x, y:y + h / 2, z });
  const lathe = (x, y, z, profile, hex, sides = 12, more = {}) => add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(Math.max(r, .001), h)), sides), hex, { along:1, smooth:true, ...more, x, y, z });
  // 曲面。fn(u, v) 傳回 [x, y, z, 表面 u, 表面 v]，u、v 為 0 至 1。u 向右、v 向上時正面朝自己
  function sheet(nu, nv, fn, hex, { flip = false, ...more } = {}) {
    // 頂點和三角形的次序與 PlaneGeometry 相同
    const wide = nu + 1, count = wide * (nv + 1), p = new Float32Array(count * 3), t = new Float32Array(count * 2), n = new Float32Array(count * 3), q = new Uint16Array(nu * nv * 6), f = Math.fround;
    for (let j = 0, i = 0; j <= nv; j++) for (let k = 0; k < wide; k++, i++) { const [x, y, z, a = 0, b = 0] = fn(f(k / nu), f(1 - j / nv)); p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; t[i * 2] = a; t[i * 2 + 1] = b; }
    for (let j = 0, i = 0; j < nv; j++) for (let k = 0; k < nu; k++, i += 6) { const a = k + wide * j, b = a + wide, c = b + 1, d = a + 1; q[i] = a; q[i + 1] = b; q[i + 2] = d; q[i + 3] = b; q[i + 4] = c; q[i + 5] = d; if (flip) { q[i] = b; q[i + 1] = a; q[i + 3] = c; q[i + 4] = b; } }
    for (let i = 0; i < q.length; i += 3) {
      const a = q[i] * 3, b = q[i + 1] * 3, c = q[i + 2] * 3, px = p[c] - p[b], py = p[c + 1] - p[b + 1], pz = p[c + 2] - p[b + 2], qx = p[a] - p[b], qy = p[a + 1] - p[b + 1], qz = p[a + 2] - p[b + 2], u = py * qz - pz * qy, v = pz * qx - px * qz, w = px * qy - py * qx;
      n[a] += u; n[a + 1] += v; n[a + 2] += w; n[b] += u; n[b + 1] += v; n[b + 2] += w; n[c] += u; n[c + 1] += v; n[c + 2] += w;
    }
    for (let i = 0; i < n.length; i += 3) { const l = 1 / (Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1); n[i] *= l; n[i + 1] *= l; n[i + 2] *= l; }
    const g = { index:{ array:q }, attributes:{ position:{ array:p, count }, normal:{ array:n }, uv:{ array:t } } };
    add(g, hex, { smooth:true, uv:true, ...more });
  }
  function group(x, y, z, ry, run) { frames.push(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); run(); frames.pop(); }
  function finish() {
    const g = new THREE.BufferGeometry(), size = stores.map(s => s.at.length / 3);
    for (const [name, list, n] of [['position', 'at', 3], ['normal', 'normal', 3], ['color', 'colour', 3], ['aInfo', 'info', 4], ['aFlat', 'flat', 2]]) {
      const all = new Float32Array((size[0] + size[1] + size[2]) * n); let o = 0;
      for (const s of stores) { all.set(s[list].a.subarray(0, s[list].length), o); o += s[list].length; }
      g.setAttribute(name, new THREE.BufferAttribute(all, n));
    }
    // 三段的頂點數累計，供 setDrawRange 使用
    g.userData.steps = [size[0], size[0] + size[1], size[0] + size[1] + size[2]];
    return g;
  }
  return { add, hewn, bent, cast, peg, box, beam, rod, drum, lathe, sheet, group, tier, far, fine, finish };
}
