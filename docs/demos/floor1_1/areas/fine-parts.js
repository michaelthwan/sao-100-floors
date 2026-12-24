// 精細店鋪的共用零件：倒角石塊、筒瓦、剝落灰泥、券洞、窗、木梁、提燈、桶籃、麵包、家具。
// 這個檔也在背景執行緒裡跑，所以用完整網址載入 three，不可碰 DOM。
//
// 用法（見 fine-bakery.js）：
//   const lists = { lamps:[], fires:[], days:[], lanterns:[], solids:[] }, id = { n:1 };
//   const B = bins(false), P = parts(B, lists, id, level), { block, tile, wood } = P;
//   B.stone.add(P.block(.5, .3, .3, { b:.03, s:.09, r:.012, chip:3, seed:P.sd() }), mat(x, y, z), PAL.stone, { vary:.15 });
// 牆面座標：F = P.frame(cx, cz, nx, nz)，u 橫向、v 高度、d 向外。開口 { u, v0, v1, w, rise }。
// 單位公尺，原點在店鋪中心的地面，+Z 為正門。
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { Bin } from './fine-bake.js';
import { lightBlock } from './fine-relief-shapes.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function n3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), x), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), x), y), l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), x), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), x), y), z);
}
export const fbm = (x, y, z) => n3(x, y, z) * .55 + n3(x * 2.1 + 7, y * 2.1, z * 2.1) * .28 + n3(x * 4.3, y * 4.3 + 3, z * 4.3) * .17;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// 依位置合併後重算法線；面積大的面影響較大，因此平面保持平整，倒角圓順。
export function normals(p) {
  const { pos, idx, grp } = p, map = new Map(), id = new Int32Array(pos.length / 3), acc = [];
  for (let i = 0; i < id.length; i++) {
    const k = Math.round(pos[i * 3] * 2e4) + '_' + Math.round(pos[i * 3 + 1] * 2e4) + '_' + Math.round(pos[i * 3 + 2] * 2e4) + '_' + (grp ? grp[i] : 0);
    let j = map.get(k); if (j === undefined) { j = acc.length; map.set(k, j); acc.push(0); acc.push(0); acc.push(0); } id[i] = j;
  }
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) { const j = id[idx[t + k]]; acc[j] += nx; acc[j + 1] += ny; acc[j + 2] += nz; }
  }
  p.nor = new Float32Array(pos.length);
  for (let i = 0; i < id.length; i++) { const j = id[i], l = Math.hypot(acc[j], acc[j + 1], acc[j + 2]) || 1; p.nor[i * 3] = acc[j] / l; p.nor[i * 3 + 1] = acc[j + 1] / l; p.nor[i * 3 + 2] = acc[j + 2] / l; }
  return p;
}
const FACES = [[0, 1, 2, 1], [1, 0, 2, -1], [1, 2, 0, 1], [2, 1, 0, -1], [2, 0, 1, 1], [0, 2, 1, -1]], NAMES = ['+z', '-z', '+x', '-x', '+y', '-y'];
// w,h,d 尺寸。b 倒角，s 分段長，r 起伏，chip 缺角數，warp(p) 變形，skip 省略的面，seed 種子
const COARSE = [1, 3.6];
function blockAt(level, w, h, d, o = {}) {
  if (level > 1) return slab(w, h, d, o);
  const S = [w, h, d], half = [w / 2, h / 2, d / 2], b = Math.min(o.b ?? .03, w * .45, h * .45, d * .45), seed = o.seed ?? 1, R = rng(seed * 7919 | 0), so = seed * 3.71 % 97;
  const lines = S.map((L, i) => { const s = Array.isArray(o.s) ? o.s[i] : o.s ?? .15, n = Math.max(1, Math.round((L - 2 * b) / (s * (o.fine ? 1 : COARSE[level])))), a = [-L / 2]; for (let k = 0; k <= n; k++) a.push(-L / 2 + b + (L - 2 * b) * k / n); a.push(L / 2); return a; });
  const cuts = [];
  for (let k = 0; k < (o.chip ?? 0); k++) {
    const e = Math.floor(R() * 4), sg = [R() < .5 ? -1 : 1, R() < .5 ? -1 : 1, 1];
    const n = [sg[0] * (e === 1 ? .12 : .5 + R() * .6), sg[1] * (e === 2 ? .12 : .5 + R() * .6), sg[2] * (.35 + R() * .8)], l = Math.hypot(...n); n.forEach((v, i) => n[i] = v / l);
    cuts.push([...n, Math.abs(n[0]) * half[0] + Math.abs(n[1]) * half[1] + Math.abs(n[2]) * half[2] - (o.cut ?? .05) * (.6 + R() * .9)]);
  }
  const pos = [], uv = [], edge = [], idx = [], amp = o.r ?? 0, f = o.f ?? 5, us = o.uv ?? 1.3, uo = R() * 9, vo = R() * 9, q = [0, 0, 0];
  FACES.forEach(([a, c, m, sg], fi) => {
    if (o.skip?.includes(NAMES[fi])) return;
    const A = lines[a], C = lines[c], base = pos.length / 3;
    for (let j = 0; j < C.length; j++) for (let i = 0; i < A.length; i++) {
      const p = [0, 0, 0]; p[a] = A[i]; p[c] = C[j]; p[m] = sg * half[m];
      for (let k = 0; k < 3; k++) q[k] = clamp(p[k], b - half[k], half[k] - b);
      const n = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], l = Math.hypot(...n) || 1;
      const push = amp ? (n3(p[0] * f + so, p[1] * f + so * 2, p[2] * f + 5) + n3(p[0] * f * 2.7 + so, p[1] * f * 2.7, p[2] * f * 2.7) * .5 - .75) * amp * 2 : 0;
      for (let k = 0; k < 3; k++) { n[k] /= l; p[k] = q[k] + n[k] * (b + push); }
      for (const t of cuts) { const over = p[0] * t[0] + p[1] * t[1] + p[2] * t[2] - t[3]; if (over > 0) for (let k = 0; k < 3; k++) p[k] -= t[k] * over; }
      if (m === 0) uv.push(uo + p[2] * .12 / us, vo + p[1] / us); else uv.push(uo + p[0] / us, vo + (m === 2 ? p[1] : p[2] + h) / us);
      if (o.warp) o.warp(p);
      pos.push(p[0], p[1], p[2]); edge.push(i === 0 || j === 0 || i === A.length - 1 || j === C.length - 1 ? 1 : i === 1 || j === 1 || i === A.length - 2 || j === C.length - 2 ? .55 : 0);
    }
    const W = A.length;
    for (let j = 0; j < C.length - 1; j++) for (let i = 0; i < W - 1; i++) { const k = base + j * W + i; idx.push(k, k + 1, k + W + 1, k, k + W + 1, k + W); }
  });
  return normals({ pos, uv, edge, idx });
}
// 中、遠級的方塊：沒有倒角，每面一格；有變形的長邊多分幾格
function slab(w, h, d, o) {
  const S = [w, h, d], pos = [], uv = [], edge = [], idx = [], grp = [], us = o.uv ?? 1.3, R = rng((o.seed ?? 1) * 7919 | 0), uo = R() * 9, vo = R() * 9;
  FACES.forEach(([a, c, m, sg], f) => {
    if (o.skip?.includes(NAMES[f])) return;
    const n = o.warp ? Math.max(1, Math.round(S[a] / .4)) : 1, k = o.warp ? Math.max(1, Math.round(S[c] / .4)) : 1, base = pos.length / 3;
    for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) {
      const p = [0, 0, 0]; p[a] = S[a] * (i / n - .5); p[c] = S[c] * (j / k - .5); p[m] = sg * S[m] / 2;
      if (m === 0) uv.push(uo + p[2] * .12 / us, vo + p[1] / us); else uv.push(uo + p[0] / us, vo + (m === 2 ? p[1] : p[2] + h) / us);
      o.warp?.(p); pos.push(p[0], p[1], p[2]); edge.push(.25); grp.push(f);
    }
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const q = base + j * (n + 1) + i; idx.push(q, q + 1, q + n + 2, q, q + n + 2, q + n + 1); }
  });
  return normals({ pos, uv, edge, idx, grp });
}
// 筒瓦。z 正向為下坡端；up=1 為蓋瓦，-1 為底瓦
function tileAt(level, len, r, up, seed, exp) {
  const R = rng(seed), pos = [], uv = [], edge = [], idx = [], grp = [], N = up > 0 ? [8, 4, 3, 2][level] : [8, 2, 2, 2][level], th = .03, jag = R() < .12 ? .05 : .008, q = r * (up > 0 ? 1 : 1.05), fl = .9 + R() * .2;
  const ring = (rad, z, e, g, j) => { const a0 = pos.length / 3; for (let i = 0; i <= N; i++) { const a = Math.PI * i / N, taper = up > 0 ? .76 + .29 * (z / len + .5) : 1.06 - .12 * (z / len + .5), rr = rad * taper * (1 + (n3(i * .7 + seed, z * 4, seed) - .5) * .11); pos.push(-Math.cos(a) * rr, Math.sin(a) * rr * fl * up, z + (j ? (n3(i * 1.3, seed * 1.7, 2) - .5) * jag : 0)); uv.push(i / N, z); edge.push(e); grp.push(g); } return a0; };
  const strip = (a, b, f) => { for (let i = 0; i < N; i++) f ? idx.push(a + i, b + i + 1, b + i, a + i, a + i + 1, b + i + 1) : idx.push(a + i, b + i, b + i + 1, a + i, b + i + 1, a + i + 1); };
  const L = len / 2, f = up < 0;
  const done = () => normals({ pos, uv, edge, idx, grp, mask:exp ? pos.filter((_, i) => i % 3 === 2).map(z => z + exp - L) : null });
  if (level) {   // 蓋瓦只留上面，底瓦只留朝天的內面；近級再加瓦口的厚度
    const t = up > 0 ? 0 : th, a = ring(q - t, -L, 0, 0), b = ring(q - t, L, level > 1 ? .5 : .8, 0, 1);
    strip(a, b, false);
    if (level === 1) strip(ring(q, L, 1, 2, 1), ring(q - th, L, .8, 2, 1), f);
    return done();
  }
  const o0 = ring(q, -L, 0, 0), o1 = ring(q, L * .2, 0, 0), o2 = ring(q, L - .015, .6, 0, 1), o3 = ring(q - .006, L, 1, 0, 1), i0 = ring(q - th, L, 1, 1, 1), i1 = ring(q - th, -L, 0, 1);
  const r0 = ring(q - .006, L, 1, 2, 1), r1 = ring(q - th, L, .8, 2, 1);
  // 由上坡往下坡：外面朝外
  strip(o0, o1, f); strip(o1, o2, f); strip(o2, o3, f); strip(r0, r1, f); if (up > 0) strip(i0, i1, f); else strip(i0, i1, f);
  return done();
}
export function fromGeo(g, edge = 0) { if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); } if (!g.attributes.normal) g.computeVertexNormals(); const n = g.attributes.position.count; return { pos:[...g.attributes.position.array], nor:g.attributes.normal.array, uv:g.attributes.uv ? [...g.attributes.uv.array] : new Array(n * 2).fill(0), edge:new Array(n).fill(edge), idx:[...g.index.array] }; }
const latheAt = (level, pts, n = 14, edge = .2) => { if (level > 2) pts = pts.filter((_, i) => i % 4 === 0 || i === pts.length - 1); const g = fromGeo(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), Math.max(4, Math.round(n * [1, .7, .4, .3][level]))), edge); for (let i = 0; i < g.edge.length; i++) { const u = g.uv[i * 2]; g.uv[i * 2] = g.pos[i * 3 + 1] + Math.hypot(g.pos[i * 3], g.pos[i * 3 + 2]); g.uv[i * 2 + 1] = u * .3; } return g; };

export const mat = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : V(...s));
// 以 A 到 B 為長邊（局部 x）的木料矩陣
export function along(A, B, up = V(0, 1, 0)) { const x = B.clone().sub(A).normalize(); let y = up.clone().addScaledVector(x, -up.dot(x)); if (y.lengthSq() < 1e-6) y = V(0, 0, 1).addScaledVector(x, -x.z); y.normalize(); const z = x.clone().cross(y); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(A.clone().add(B).multiplyScalar(.5)); }
// 近、中、遠級的方塊讀浮雕圖集（fine-relief.js）。近級只有外輪廓上的件保留真倒角：缺角多的石、大樑、鋪石，或指定 real:1
function relieved(level, name, m, w, h, d, o) {
  if (name === 'iron' || name === 'plain') return slab(w, h, d, o);
  const wood = name === 'wood' || name === 'paint', c = o.chip ?? 0, low = m ? m.elements[13] < 2.8 : true, big = Math.max(w, h, d);
  const real = level === 1 && (o.real ?? (wood ? c >= 5 : c >= 5 && big > .48 || c === 4 && (big > .9 || h === .1)));
  const cut = level < 3 ? [] : wood ? (big > .9 ? ['+x', '-x'] : []) : ['-y'];
  return lightBlock(w, h, d, { ...o, wood, real, rough:low && c >= 6 && !wood ? .33 : .5, plain:level > 2, skip:[].concat(o.skip ?? [], cut) });
}
// 牆面減面：離灰泥破口遠的格子合併。大格遇到小格時由中心散開，用齊鄰格的頂點，沒有裂縫，遮蔽也接得上
function thin(p, W, keep) {
  const H = p.pos.length / 3 / W, done = new Uint8Array(W * H), used = new Uint8Array(W * H), cells = [], idx = [];
  for (const s of [4, 2, 1]) for (let j = 0; j + s < H; j += s) for (let i = 0; i + s < W; i += s) {
    const a = j * W + i; if (done[a]) continue; let ok = true, least = 9, lo = false, hi = false;
    for (let y = 0; y <= s && ok; y++) for (let x = 0; x <= s; x++) { const k = a + y * W + x; if (y < s && x < s && (!keep(i + x, j + y) || done[k])) { ok = false; break; } const e = p.mask[k]; least = Math.min(least, Math.abs(e)); if (e < 0) lo = true; else hi = true; }
    if (s === 1) ok = keep(i, j); else if (ok && least < (s > 2 ? .07 : .025) || lo && hi) ok = false;
    if (!ok) continue; for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) done[a + y * W + x] = 1;
    cells.push([a, s]); for (const k of [a, a + s, a + s * W, a + s * W + s]) used[k] = 1;
  }
  for (const [a, s] of cells) { const ring = []; for (let i = 0; i < s; i++) ring.push(a + i); for (let i = 0; i < s; i++) ring.push(a + s + i * W); for (let i = 0; i < s; i++) ring.push(a + s * W + s - i); for (let i = 0; i < s; i++) ring.push(a + (s - i) * W);
    const r = ring.filter(k => used[k]); if (r.length === 4) idx.push(a, a + s, a + s * W + s, a, a + s * W + s, a + s * W); else { const c = a + (s / 2) * (W + 1); r.forEach((k, i) => idx.push(c, k, r[(i + 1) % r.length])); } }
  p.idx = idx; const map = new Map(), out = { pos:[], uv:[], edge:[], mask:[], nor:[], idx:[] };
  for (const i of idx) { let k = map.get(i); if (k === undefined) { k = map.size; map.set(i, k); for (const [n, c] of [['pos', 3], ['uv', 2], ['edge', 1], ['mask', 1], ['nor', 3]]) for (let q = 0; q < c; q++) out[n].push(p[n][i * c + q]); } out.idx.push(k); }
  return out;
}
// 一組零件箱，每種材質一個。thin 不參與遮蔽
export const KINDS = ['stone', 'plaster', 'wood', 'paint', 'tile', 'iron', 'plain', 'leaf'], GLOWS = ['glass', 'pane', 'glow', 'flame', 'fire'];
export const bins = (inside, least = 0) => { const B = {}; for (const n of [...KINDS, ...GLOWS]) { B[n] = new Bin(n, n === 'tile' ? 0 : least); B[n].inside = inside; B[n].thin = GLOWS.includes(n) || n === 'leaf'; } return B; };

export const PAL = { lime:'#efe2c8', stone:'#d2b283', stone2:'#bf9f73', rough:'#ab906b', tile:['#b9552f', '#a6482a', '#c26a40', '#93402a', '#c98a62', '#74382a'], wood:'#5a3a24', dark:'#43291a', board:'#6b4a30', paint:'#3c6a70', iron:'#2b2a2a' };
// B 為 bins() 的結果。lists 收集燈和碰撞：
//   lamps 牆面與物件的燈光；lanterns 提燈位置；solids 家具的碰撞（沒有就不記）。
// level 0 原尺寸，1 近，2 中，3 遠。各級用同一串種子，因此位置和顏色完全相同。
export function parts(B, lists, id = { n:1 }, level = 1) {
  const sd = () => id.n++, T = (a, b, c) => mat(a, b, c), block = (w, h, d, o = {}) => level && !o.fine ? { make:(name, m) => relieved(level, name, m, w, h, d, o), edge:[] } : blockAt(level, w, h, d, o), tile = (...a) => tileAt(level, ...a), lathe = (...a) => latheAt(level, ...a);
  const solid = (x, z, w, d, y0, y1, turn = 0) => lists.solids?.push({ kind:'box', x, z, w, d, turn, y0, y1 });
  // 牆面座標：c 中心，N 外法線；u 橫向，v 高度，d 向外
  const frame = (cx, cz, nx, nz) => { const N = V(nx, 0, nz), U = V(0, 1, 0).cross(N), M = new THREE.Matrix4().makeBasis(U, V(0, 1, 0), N).setPosition(cx, 0, cz); return { M, N, U, at:(u, v, d, rz = 0, ry = 0, rx = 0) => M.clone().multiply(mat(u, v, d, ry, rx, rz)), p:(u, v, d) => V(u, v, d).applyMatrix4(M) }; };
  const arcOf = h => { const a = h.w / 2, r = Math.max(.02, h.rise), R = (a * a + r * r) / (2 * r); return { a, R, cy:h.v1 - R, phi:Math.asin(clamp(a / R)) }; };   // rise<=a
  const inHole = (h, u, v, m = 0) => { const x = Math.abs(u - h.u); if (x > h.w / 2 - m || v < h.v0 + m || v > h.v1 - m) return false; const q = arcOf(h); return v < h.v1 - h.rise || Math.hypot(x, v - q.cy) < q.R - m; };
  function wall(F, o) {
    const { L, y0, top, flat, holes = [], seed = 1, bias = 0, step:given = .06, courses = true, pl = B.plaster, st = B.stone } = o, x0 = -L / 2, step = given * [1, 1.65, 3.3, 5][level];
    const expose = (u, v) => { let e = fbm(u * .62 + seed * 9.1, v * .8 + seed * 3.3, seed) * 1.5 - 1.0 + (fbm(u * 3.1 + seed, v * 3.4, 7) - .5) * .42 + bias; const c = Math.min(u - x0, -x0 - u); if (!o.plainCorner) e += .34 * (1 - smooth(.3, 1.25, c)) + .9 * (1 - smooth(.3, .46, c)); e += .42 * (1 - smooth(.35, 1.35, v - y0)); for (const h of holes) { const du = Math.max(0, Math.abs(u - h.u) - h.w / 2); if (v < h.v0) e += .20 * (1 - smooth(0, .7, h.v0 - v)) * (1 - smooth(0, .4, du)); const far = Math.hypot(du, Math.max(0, h.v0 - v, v - h.v1)); e += .10 * (1 - smooth(.2, .5, far)) + .9 * (1 - smooth(.12, .27, far)); } return e; };
    const us = [], n = Math.round(L / step), rows = [], m = Math.max(1, Math.round((flat - y0) / step)); for (let i = 0; i <= n; i++) us.push(x0 + L * i / n);
    let hi = flat; for (const u of us) hi = Math.max(hi, top(u)); const k = Math.round((hi - flat) / step);
    if (flat > y0) for (let j = 0; j <= m; j++) rows.push(() => y0 + (flat - y0) * j / m); else rows.push(() => y0);
    for (let j = 1; j <= k; j++) rows.push(u => flat + (top(u) - flat) * j / k);
    const p = { pos:[], uv:[], edge:[], mask:[], idx:[] }, W = us.length;
    for (const r of rows) for (const u of us) { const v = r(u), e = expose(u, v), t = smooth(-.03, .03, e); p.pos.push(u, v, (.062 + (fbm(u * 1.7 + seed, v * 1.7, 3) - .5) * .05 + (n3(u * 6, v * 6, seed) - .5) * .008) * (1 - t) - .085 * t); p.uv.push(u, v); p.edge.push(0); p.mask.push(e); }
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, u = (us[i] + us[i + 1]) / 2, v = (p.pos[a * 3 + 1] + p.pos[(a + W) * 3 + 1]) / 2; if (holes.some(h => inHole(h, u, v, -.05))) continue; if (o.skip?.(u, v)) continue; p.idx.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
    if (level) { normals(p); const cell = new Uint8Array(p.mask.length); for (let t = 0; t < p.idx.length; t += 6) cell[p.idx[t]] = 1; if (level < 3) Object.assign(p, thin(p, W, (i, j) => cell[j * W + i])); } else normals(p);
    pl.add(p, F.M, o.lime ?? PAL.lime, o.keep ? { keep:true } : undefined);
    // 牆心：石縫後面的深色底，免得從縫裡看穿到室內或屋外
    if (o.core && level < 3) { const s = new THREE.Shape(), n = 12; s.moveTo(x0, y0); s.lineTo(-x0, y0); for (let i = 0; i <= n; i++) { const u = -x0 - L * i / n; s.lineTo(u, top(u) - .04); }
      for (const h of holes) { const q = arcOf(h), m = .05, a = h.w / 2 + m, w = new THREE.Path(), v = h.v1 - h.rise; w.moveTo(h.u - a, h.v0 - m); w.lineTo(h.u + a, h.v0 - m); for (let i = 0; i <= 8; i++) { const t = q.phi * (1 - i / 4); w.lineTo(h.u + Math.sin(t) * (q.R + m), Math.max(v, q.cy + Math.cos(t) * (q.R + m))); } s.holes.push(w); }
      for (const back of [0, 1]) { const g = fromGeo(new THREE.ShapeGeometry(s)); if (back) { for (let i = 0; i < g.idx.length; i += 3) [g.idx[i + 1], g.idx[i + 2]] = [g.idx[i + 2], g.idx[i + 1]]; g.nor = g.nor.map(v => -v); } st.add(g, F.at(0, 0, -.21 - back * .03), '#2b2017', { keep:true }); } }
    if (!courses || level > 2) return expose;
    const R = rng(seed * 131);
    for (let v = y0; v < hi;) {
      const h = .22 + R() * .17; let segs = [[x0 + R() * .02, -x0]];
      for (const q of holes) if (v + h > q.v0 - .02 && v < q.v1 + .1) segs = segs.flatMap(([a, b]) => { const l = q.u - q.w / 2 - .12, r = q.u + q.w / 2 + .12; return b < l || a > r ? [[a, b]] : [[a, l], [r, b]].filter(s => s[1] - s[0] > .1); });
      for (const [a, b] of segs) for (let u = a; u < b - .05;) {
        let w = .28 + R() * .42; if (b - u - w < .2) w = b - u; const cx = u + w / 2, cy = v + h / 2; u += w;
        if (top(cx - w / 2) < v + h * .8 || top(cx + w / 2) < v + h * .8 || o.skip?.(cx, cy)) continue;
        let see = false; for (const i of [-.45, 0, .45]) for (const j of [-.45, .1, .45]) if (expose(cx + w * i, cy + h * j) > -.07) see = true; if (!see) continue;
        st.add(block(w - .022, h - .022, .2, { b:.03, s:.085, r:.017, chip:3, cut:.035, seed:sd(), skip:'-z' }), F.at(cx, cy, -.085 + R() * .035, (R() - .5) * .03, (R() - .5) * .05), R() < .5 ? PAL.rough : R() < .6 ? PAL.stone2 : '#97876c', { vary:.2 });
      }
      v += h;
    }
    return expose;
  }
  // 石砌洞口。深度由 +out 到 -(T+inn)
  function surround(F, h, { T = .5, out = .11, inn = .06, ring = .29, sill = true, real, jamb = true, tint = PAL.stone, key = true } = {}) {
    const d = T + out + inn, zc = out - d / 2, R = rng(sd() * 17), q = arcOf(h), sp = h.v1 - h.rise, S = B.stone;
    const O = () => ({ b:.028, s:[.08, .09, .16], r:.012, chip:3, cut:.03, seed:sd(), real });
    if (jamb) for (const s of [-1, 1]) { const H = sp - h.v0, n = Math.max(1, Math.round(H / .33)); for (let i = 0; i < n; i++) { const w = i % 2 ? .42 : .27, hh = H / n; S.add(block(w, hh - .014, d + R() * .035, O()), F.at(h.u + s * (h.w / 2 + w / 2 - .005), h.v0 + hh * (i + .5), zc + R() * .015, (R() - .5) * .02), tint, { vary:.14 }); } }
    const arc = 2 * q.phi * q.R; let n = Math.max(3, Math.round(arc / .25)); if (n % 2 === 0) n++;
    for (let i = 0; i < n; i++) { const da = 2 * q.phi / n, a = -q.phi + da * (i + .5), mid = i === (n - 1) / 2, rr = ring + (mid && key ? .09 : (i % 2 ? .03 : 0)), rm = q.R + rr / 2, wd = da * rm - .012, dd = d + (mid && key ? .09 : R() * .03);
      S.add(block(wd, rr, dd, { ...O(), warp:p => { const an = a + p[0] / rm, r = rm + p[1]; p[0] = Math.sin(an) * r; p[1] = Math.cos(an) * r; } }), F.at(h.u, q.cy, zc + (mid && key ? .03 : R() * .01)), tint, { vary:.15 }); }
    if (sill) S.add(block(h.w + .56, .15, d + .13, { b:.035, s:[.1, .07, .14], r:.014, chip:5, cut:.04, seed:sd() }), F.at(h.u, h.v0 - .07, zc + .07), tint, { vary:.1 });
  }
  const wood = (A, C, w, h, o = {}) => { const L = A.distanceTo(C), s = sd(), bow = o.bow ?? 0, tw = (n3(s * 1.7, 2, 3) - .5) * .02; (o.bin ?? B.wood).add(block(L, h, w, { b:o.b ?? Math.min(.028, w * .2, h * .2), s:[o.s ?? .16, .08, .08], r:o.r ?? .010, f:3, chip:o.chip ?? 3, cut:.03, seed:s, uv:o.uv ?? 1.1, warp:p => { const t = 2 * p[0] / L; p[1] += bow * (1 - t * t) + tw * Math.sin(p[0] * 2.1 + s); p[2] += tw * Math.cos(p[0] * 1.7 + s); } }), along(A, C, o.up), o.tint ?? PAL.wood, { vary:o.vary ?? .16, world:o.world }); };
  const bar = (A, C, w, h, up, bin = B.iron, tint = PAL.iron) => bin.add(fromGeo(new THREE.BoxGeometry(A.distanceTo(C), h, w), .3), along(A, C, up), tint, { vary:.1 });
  const tube = (pts, r, n = 16, bin = B.iron, tint = PAL.iron) => bin.add(fromGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.ceil(n * [1, .7, .35, .2][level]), r, [7, 5, 3, 3][level]), .1), null, tint);
  // 鉛條只留正反兩面，兩端和窄邊看不到
  const leadBar = (A, C, N) => { const p = fromGeo(new THREE.BoxGeometry(A.distanceTo(C), .044, .014), .3); if (level) p.idx = p.idx.filter((_, i) => Math.abs(p.nor[p.idx[i - i % 3] * 3]) < .5); B.iron.add(p, along(A, C, N), PAL.iron, { vary:.1 }); };
  const lead = (F, u0, u1, v0, v1, uc, vc, d) => { if (level > 1) return; const a = .075, b = .105; for (const s of [1, -1]) { const lo = Math.min((u0 - uc) / a, 0) * 1 - (v1 - v0) / b - 2, hi = -lo; for (let k = Math.floor(lo / 2) * 2; k <= hi; k += 2) { // u/a + s*v/b = k
        const pts = []; const at = u => (k - u / a) * b * s; for (const u of [u0 - uc, u1 - uc]) { const v = at(u); if (v >= v0 - vc && v <= v1 - vc) pts.push([u, v]); } for (const v of [v0 - vc, v1 - vc]) { const u = (k - s * v / b) * a; if (u > u0 - uc && u < u1 - uc) pts.push([u, v]); } if (pts.length < 2 || Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) < .03) continue; leadBar(F.p(uc + pts[0][0], vc + pts[0][1], d), F.p(uc + pts[1][0], vc + pts[1][1], d), F.N); } } };
  // 木框鉛條窗。cols 直欄數，tr 橫檔高度比例
  function windowIn(F, h, { d = -.24, cols = 2, tr = .66, fw = .085, tint = PAL.dark } = {}) {
    const x0 = h.u - h.w / 2, x1 = h.u + h.w / 2, y0 = h.v0, y1 = h.v1 - h.rise * .15, P = (u, v, dd = d) => F.p(u, v, dd), W = (a, b, w, t = .11) => wood(a, b, t, w, { tint, up:Math.abs(a.y - b.y) > .1 ? F.U : V(0, 1, 0), s:.14, r:.005, chip:1 });
    W(P(x0, y0 + fw / 2), P(x1, y0 + fw / 2), fw, .15); W(P(x0 + fw / 2, y0), P(x0 + fw / 2, y1), fw); W(P(x1 - fw / 2, y0), P(x1 - fw / 2, y1), fw);
    const arc = arcOf(h); if (h.rise > .2) { const n = 8; for (let i = 0; i < n; i++) { const g = j => { const a = -arc.phi + 2 * arc.phi * j / n; return P(h.u + Math.sin(a) * (arc.R - fw / 2), arc.cy + Math.cos(a) * (arc.R - fw / 2)); }; wood(g(i - .06), g(i + 1.06), .11, fw, { tint, chip:0, r:.004 }); } } else W(P(x0, h.v1 - h.rise - fw * .1), P(x1, h.v1 - h.rise - fw * .1), fw * 1.7);
    for (let i = 1; i < cols; i++) { const u = x0 + h.w * i / cols; W(P(u, y0), P(u, h.v1 - .02), fw * .85); }
    const vt = y0 + (h.v1 - h.rise * .5 - y0) * tr; if (tr) W(P(x0, vt), P(x1, vt), fw * .75);
    const w = h.w, hh = h.v1 - y0; for (const s of [0, 1]) { const g = fromGeo(new THREE.PlaneGeometry(w, hh)); for (let i = 0; i < 4; i++) { g.uv[i * 2] = g.pos[i * 3]; g.uv[i * 2 + 1] = g.pos[i * 3 + 1]; } (s ? B.pane : B.glass).add(g, F.at(h.u, y0 + hh / 2, d + (s ? -.012 : .004), 0, s ? Math.PI : 0), '#ffffff', { seed:sd() }); }
    lead(F, x0 + fw, x1 - fw, y0 + fw, h.v1 - .02, h.u, y0 + hh / 2, d - .002);
  }
  // 百葉窗：打開貼牆，帶橫檔與鐵鉸鏈
  function shutters(F, h, { tint = PAL.paint, open = [.1, .16] } = {}) {
    const H = h.v1 - h.rise * .4 - h.v0, w = h.w / 2; for (const s of [-1, 1]) { const ry = -s * open[s < 0 ? 0 : 1], M = F.at(h.u + s * (h.w / 2 + .05), h.v0 + H / 2 + .01, .15, 0, ry), n = 4; const put = (p, x, y, z, bin, t, vary = .08) => bin.add(p, M.clone().multiply(mat(s * x, y, z)), t, { vary });
      for (let i = 0; i < n; i++) put(block(H - (i % 2) * .012, w / n - .008, .034, { b:.009, s:[.14, .05, .05], r:.004, seed:sd(), warp:p => { const t = p[0]; p[0] = -p[1]; p[1] = t; } }), w * (i + .5) / n, 0, 0, B.paint, tint, .16);
      for (const y of [-.34, .34]) { put(block(w - .03, .095, .032, { b:.01, s:[.12, .04, .05], r:.004, seed:sd() }), w / 2, y * H, .032, B.paint, tint); put(block(w * .74, .032, .012, { b:.004, s:.1, r:.003, seed:sd() }), w * .4, y * H, .054, B.iron, PAL.iron); for (const x of [.12, .4, .68]) put(fromGeo(new THREE.SphereGeometry(.011, level ? 4 : 6, level ? 2 : 4), 1), w * x, y * H, .062, B.iron, PAL.iron); }
    }
  }
  // 屋面：O 屋簷中點，S 上坡方向，W 寬，Len 坡長
  function roof({ O, S, N, W, Len, keep = () => true, pitch = .285, exp = .37, r = .125, world, seed = 1, deck = true, plain = false }) {
    const Z = S.clone().negate(), X = N.clone().cross(Z), R = rng(seed * 57), M = (x, s, n) => new THREE.Matrix4().makeBasis(X, N, Z).setPosition(O.clone().addScaledVector(X, x).addScaledVector(S, s).addScaledVector(N, n));
    const cols = Math.round(W / pitch), pw = W / cols, rows = Math.ceil(Len / exp);
    for (let j = 0; j < rows; j++) { const s = j * exp + exp / 2 - .07; for (let i = 0; i <= cols; i++) { const x = -W / 2 + i * pw;
      for (const up of [-1, 1]) { const xx = up > 0 ? x : x + pw / 2; if (up < 0 && (i === cols || level > 2)) continue; if (!keep(xx, s)) continue; const luck = R(), slip = luck < .1 ? -.09 * R() : luck > .985 && up > 0 && j ? -.2 * R() : 0, bend = (n3(s * .55, xx * .5 + seed * 3, seed) - .5) * .13; if (up > 0 && luck > .955 && luck < .965 && j > 1) { sd(); continue; } const big = up > 0 && (i === 0 || i === cols) ? 1.1 : 1;
        const m = M(xx + bend + (R() - .5) * .022, Math.min(s + slip + (R() - .5) * (j ? .05 : .11), Len - .1), up > 0 ? .085 + R() * .015 : .12).multiply(mat(0, 0, 0, (R() - .5) * .09, .115 + (R() - .5) * .06, (R() - .5) * .10));
        B.tile.add((plain && level === 1 ? (...q) => tileAt(2, ...q) : tile)(exp + .13, up > 0 ? r * big : r * 1.12, up, sd(), exp), m, PAL.tile[Math.min(5, Math.max(0, Math.floor((fbm(xx * .55 + seed, s * .8, 4) - .25) * 8 + (R() - .5) * 4 + (n3(xx * 1.1 + seed * 5, s * 1.3, 9) > .8 ? 3 : 0))))], { vary:up > 0 ? .24 : .1, world }); } } }
    if (deck) { const n = Math.round(Len / [.2, .2, 1, 1.7][level]); for (let j = 0; j < n; j++) { const s = Len * (j + .5) / n; let run = null; const seg = .3; for (let x = -W / 2 + .06; x < W / 2 + seg; x += seg) { const ok = x + seg < W / 2 && keep(x + seg / 2, s); if (ok && run === null) run = x; if (!ok && run !== null) { const e = Math.min(x + (x + seg >= W / 2 ? W / 2 - .06 - x : 0), W / 2 - .06); B.wood.add(block(e - run, .03, Len / n - .008, { b:.006, s:[.35, .1, .12], seed:sd() }), M((run + e) / 2, s, -.03), PAL.board, { vary:.2, world }); run = null; } } } }
    return { M, X, Z };
  }
  // 屋脊大蓋瓦
  const ridge = (A, C, r = .17, world, ends = true) => { const L = A.distanceTo(C), n = Math.round(L / .4), D = C.clone().sub(A).normalize(), X = V(0, 1, 0).cross(D).normalize(), Y = D.clone().cross(X); for (let i = 0; i < n; i++) { const p = A.clone().addScaledVector(D, (i + .5) * L / n), R = rng(sd()); B.tile.add(tile(L / n + .1, r, 1, sd()), new THREE.Matrix4().makeBasis(X, Y, D).setPosition(p).multiply(mat(0, 0, 0, (R() - .5) * .05, .05, (R() - .5) * .08)), PAL.tile[Math.floor(R() * 5)], { vary:.18, world }); if (r > .16) for (const s of [-1, 1]) B.plaster.add(blob(.1, 1.5, .8, .9, { r:.5, n:9, m:6 }), new THREE.Matrix4().makeBasis(D, Y, X.clone().negate()).setPosition(p.clone().addScaledVector(X, s * r * .86).addScaledVector(Y, -.075)), '#a8967a', { vary:.15, world, ex:-1 }); } };
  function lantern(p, s = 1, hang = .35, power = .62) {
    const I = (g, y, t = PAL.iron) => B.iron.add(fromGeo(g, .4), mat(p.x, p.y + y * s, p.z, .3, 0, 0, s), t), a = Math.PI / 3;
    I(new THREE.CylinderGeometry(.035, .15, .1, 6), .23); I(new THREE.CylinderGeometry(.155, .155, .018, 6), .175); I(new THREE.CylinderGeometry(.03, .03, .05, 8), .3); I(new THREE.TorusGeometry(.032, .008, level ? 3 : 6, level ? 7 : 10), .355); I(new THREE.CylinderGeometry(.115, .1, .028, 6), -.16); I(new THREE.ConeGeometry(.07, .1, 6).rotateX(Math.PI), -.22); I(new THREE.SphereGeometry(.022, 8, 6), -.28);
    for (let i = 0; i < 6; i++) { const c = Math.cos(a * i + a / 2 - .3), z = Math.sin(a * i + a / 2 - .3), c2 = Math.cos(a * (i + 1) + a / 2 - .3), z2 = Math.sin(a * (i + 1) + a / 2 - .3), q = (x, y, zz, r) => V(p.x + x * r * s, p.y + y * s, p.z + zz * r * s); bar(q(c, -.15, z, .1), q(c, .17, z, .135), .016 * s, .016 * s); bar(q(c, -.15, z, .1), q(c2, .17, z2, .135), .007 * s, .007 * s); bar(q(c2, -.15, z2, .1), q(c, .17, z, .135), .007 * s, .007 * s); }
    B.glow.add(fromGeo(new THREE.CylinderGeometry(.118, .085, .31, 6, 1, true)), mat(p.x, p.y + .01 * s, p.z, .3 + 0, 0, 0, s)); B.flame.add(fromGeo(new THREE.SphereGeometry(.03, 6, level ? 5 : 8).scale(1, 2, 1)), mat(p.x, p.y - .03 * s, p.z, 0, 0, 0, s));
    for (let y = .385; y < hang; y += .045) B.iron.add(fromGeo(new THREE.TorusGeometry(.018, .005, level ? 3 : 5, level ? 6 : 8).scale(1, 1.5, 1), .3), mat(p.x, p.y + y * s, p.z, (y * 100 | 0) % 2 ? 0 : Math.PI / 2), PAL.iron);
    lists.lamps.push([p.x, p.y, p.z, power, 3.2]); lists.lanterns?.push([p.x, p.y, p.z, power]);
  }
  function barrel(x, y, z, r = .3, h = .8, lying) { const n = 14, M = lying ? mat(x, y + r * 1.1, z, lying, 0, Math.PI / 2) : mat(x, y + h / 2, z, sd()); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, w = 2 * Math.PI * r / n + .012; B.wood.add(block(h, .03, w * 1.06, { b:.006, s:[.09, .1, .1], r:.003, seed:sd(), warp:p => { const k = 2 * p[0] / h, R = r * (1.13 - .2 * k * k) + p[1], an = a + p[2] / (r * 1.06), t = p[0]; p[0] = Math.cos(an) * R; p[1] = t; p[2] = -Math.sin(an) * R; } }), M, '#7a5232', { vary:.18 }); }
    for (const k of [-.8, -.42, .42, .8]) { const R = r * (1.13 - .2 * k * k) + .02; B.iron.add(fromGeo(new THREE.CylinderGeometry(R, R, .04, 20, 1, true), .4), M.clone().multiply(T(0, k * h / 2, 0)), PAL.iron); }
    for (const k of [-.9, .9]) B.wood.add(fromGeo(new THREE.CylinderGeometry(r * .96, r * .96, .02, 16)), M.clone().multiply(T(0, k * h / 2, 0)), '#6a472c'); }
  const blob = (r, sx, sy, sz, o = {}) => { const g = new THREE.SphereGeometry(r, Math.max(5, Math.round((o.n ?? 14) * [1, .75, .5, .4][level])), Math.max(4, Math.round((o.m ?? 10) * [1, .75, .5, .4][level]))), p = g.attributes.position, s = sd(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (n3(x / r * 1.6 + s, y / r * 1.6, z / r * 1.6) - .5) * (o.r ?? .15); p.setXYZ(i, x * sx * k, Math.max(y, -(o.flat ?? 1) * r) * sy * k, z * sz * k); } g.computeVertexNormals(); return fromGeo(g); };
  // 麵包：圓頂有割痕，側面較淺
  function loaf(x, y, z, k = 0, s = 1, ry = 0) { const L = k === 1 ? 2.5 : k === 2 ? 4.2 : 1.15, r = (k === 2 ? .042 : .095) * s, p = blob(r, L, .8, 1, { flat:.55, n:k ? 22 : 16, m:12, r:.08 }), c = []; const A = new THREE.Color('#a85a1e'), D = new THREE.Color('#6b2f0e'), F = new THREE.Color('#e9c07c'), q = new THREE.Color(); for (let i = 0; i < p.edge.length; i++) { const X = p.pos[i * 3], Y = p.pos[i * 3 + 1], Z = p.pos[i * 3 + 2], u = X / (r * L), sl = k ? Math.abs(((u * (k === 2 ? 2.6 : 1.9) + Z / r * .35 + 9) % 1) - .5) : Math.min(Math.abs(X / r) % .8, Math.abs(Z / r) % .8) + .28; q.copy(A).lerp(D, smooth(.2, .8, Y / r) * .6); if (Y > r * .25 && sl > .36 === !!k && (k || sl < .38)) { q.copy(F); p.pos[i * 3 + 1] += r * .05; } if (Y < 0) q.lerp(F, .35); c.push(q.r, q.g, q.b); } p.col = c; B.plain.add(p, mat(x, y + r * .44, z, ry), '#ffffff', { seed:sd() }); }
  const THIN = [1, 3, 8, 30], SWELL = [1, 1.5, 2.3, 4];
  // 葉：沿中脈對摺，葉尖下垂。中、遠級只用四個面
  const leafG = normals(level < 2 ? { pos:[0, 0, 0, 0, .5, -.05, 0, 1.04, -.12, -.27, .18, .07, -.4, .46, .08, -.24, .8, -.02, .27, .18, .07, .4, .46, .08, .24, .8, -.02], uv:new Array(18).fill(0), edge:[0, 0, .6, .5, .5, .5, .5, .5, .5], idx:[0, 1, 3, 3, 1, 4, 4, 1, 5, 5, 1, 2, 0, 6, 1, 6, 7, 1, 7, 8, 1, 8, 2, 1] } : { pos:[0, 0, 0, -.42, .38, .1, 0, .45, -.04, .42, .38, .1, 0, 1, .06], uv:new Array(10).fill(0), edge:[0, .4, 0, .4, 1], idx:[0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4] });
  const petalG = normals({ pos:[0, 0, 0, -.42, .5, .1, 0, 1, .02, .42, .5, .1], uv:new Array(8).fill(0), edge:[0, .4, .6, .4], idx:[0, 2, 1, 0, 3, 2] });
  let turn = 0;
  const leaf = (p, n, s, tint, R) => { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().add(V((R() - .5) * 1.1, (R() - .5) * 1.1, (R() - .5) * 1.1)).normalize()), z = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI + (R() - .5) * 2.4); const seed = R() * 9999 | 0; if (turn++ % THIN[level]) return; s *= SWELL[level]; B.leaf.add(leafG, new THREE.Matrix4().compose(p, q.multiply(z), V(s, s, s)), tint, { vary:.3, seed }); };
  const GREEN = ['#5f7f2e', '#4c6b28', '#7a9638', '#3f5c26'];
  function plant(x, y, z, r, n, flower, R = rng(sd())) { for (let i = 0; i < n; i++) { const a = R() * 6.283, b = Math.acos(1 - R() * 1.25), d = V(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)), k = r * (.55 + R() * .5); leaf(V(x + d.x * k, y + d.y * k * .9, z + d.z * k), d, .07 + R() * .05, GREEN[R() * 4 | 0], R); if (flower && R() < .3 && level < 3) { const p = V(x + d.x * r * 1.1, y + d.y * r, z + d.z * r * 1.1), t = [].concat(flower); const c = t[R() * t.length | 0]; for (let j = 0; j < 5; j++) B.leaf.add(level ? petalG : leafG, new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.4, 0, j * 1.2566, 'ZXY'))), V(.045, .045, .045)), c, { vary:.15 }); } } }
  const pot = (x, y, z, r, h, tint = '#b5613a') => B.plain.add(lathe([[0, 0], [r * .62, 0], [r * .7, h * .1], [r * .92, h * .75], [r * .9, h * .8], [r * 1.05, h * .82], [r * 1.05, h], [r * .88, h], [r * .84, h * .85], [0, h * .85]], 18), mat(x, y, z), tint, { vary:.12 });
  function sack(x, y, z, r, h, ry = 0) { const p = lathe([[0, 0], [r * .8, .01], [r, h * .15], [r * 1.02, h * .45], [r * .85, h * .72], [r * .42, h * .84], [r * .3, h * .87], [r * .5, h * .97], [r * .46, h], [0, h * .92]], 18, 0); const s = sd(); for (let i = 0; i < p.edge.length; i++) { const k = 1 + (n3(p.pos[i * 3] * 9 + s, p.pos[i * 3 + 1] * 5, p.pos[i * 3 + 2] * 9) - .5) * .35; p.pos[i * 3] *= k; p.pos[i * 3 + 2] *= k * .86; } B.plain.add(normals(p), mat(x, y, z, ry), '#bfa67a', { vary:.12 }); B.plain.add(fromGeo(new THREE.TorusGeometry(r * .34, .014, 6, 14).rotateX(Math.PI / 2)), mat(x, y + h * .865, z), '#6e5230'); }
  function basket(x, y, z, r, h, bin = B.wood) { for (let j = 0, n = Math.round(h / .035); j < n; j++) bin.add(fromGeo(new THREE.TorusGeometry(r * (.8 + .2 * j / n), .021, level ? 4 : 5, level ? 12 : 20).rotateX(Math.PI / 2), .5), mat(x, y + .02 + j * h / n, z, j), j % 2 ? '#a57a45' : '#8f6637', { vary:.12 }); bin.add(fromGeo(new THREE.CylinderGeometry(r * .8, r * .8, .02, 16)), mat(x, y + h * .4, z), '#7a5a34'); }
  function crate(x, y, z, w, h, d, ry = 0) { const M = mat(x, y, z, ry), P = (a, b, c) => V(a, b, c).applyMatrix4(M), n = Math.max(2, Math.round(h / .13)); for (let j = 0; j < n; j++) { const v = h * (j + .5) / n, t = h / n - .015; for (const s of [-1, 1]) { wood(P(-w / 2, v, s * d / 2), P(w / 2, v, s * d / 2), .02, t, { tint:'#8a6238', b:.005, r:.003 }); wood(P(s * w / 2, v, -d / 2), P(s * w / 2, v, d / 2), .02, t, { tint:'#8a6238', b:.005, r:.003 }); } } for (const a of [-1, 1]) for (const c of [-1, 1]) wood(P(a * (w / 2 - .03), 0, c * (d / 2 - .03)), P(a * (w / 2 - .03), h, c * (d / 2 - .03)), .045, .045, { tint:'#6d4a2a' }); wood(P(-w / 2, .04, 0), P(w / 2, .04, 0), d, .02, { tint:'#7a5530' }); }
  const planks = (F, u0, u1, v0, v1, d, n, o = {}) => { for (let i = 0; i < n; i++) { const w = (u1 - u0) / n, u = u0 + w * (i + .5); wood(F.p(u, v0, d), F.p(u, typeof v1 === 'function' ? v1(u) : v1, d), .04, w - .008, { up:F.U, b:.008, r:.004, tint:PAL.board, vary:.22, ...o }); } };
  const straps = (F, u0, u1, v, d) => { B.iron.add(block(u1 - u0, .055, .014, { b:.005, s:.12, r:.004, seed:sd() }), F.at((u0 + u1) / 2, v, d), PAL.iron); for (let i = 0; i < 5; i++) B.iron.add(fromGeo(new THREE.SphereGeometry(.018, level ? 5 : 8, level ? 3 : 5), 1), F.at(u0 + (u1 - u0) * (i + .5) / 5, v, d + .008), PAL.iron); };
  // ---- 家具與食物。R 為 rng()，G 為 frame() 的牆面
  function candle(x, y, z) { B.iron.add(lathe([[0, 0], [.055, 0], [.062, .014], [.02, .018], [.018, .035]], 12, .4), mat(x, y, z), '#a8772e'); B.plain.add(lathe([[0, 0], [.018, 0], [.017, .1], [.012, .108], [0, .1]], 10), mat(x, y + .02, z), '#eadfbe'); const g = new THREE.SphereGeometry(.011, 6, 5).scale(1, 2.4, 1); B.flame.add(fromGeo(g), mat(x, y + .155, z)); lists.lamps.push([x, y + .2, z, .27, 2.4, null, .06]); }
  const mug = (x, y, z, R) => { B.plain.add(lathe([[0, 0], [.04, 0], [.043, .02], [.04, .1], [.045, .11], [.038, .11], [.036, .02], [0, .018]], 14), mat(x, y, z), R() < .5 ? '#a65f34' : '#4e6e6c'); B.plain.add(fromGeo(new THREE.TorusGeometry(.028, .007, 5, 10)), mat(x + .048, y + .055, z), '#a65f34'); };
  const plate = (x, y, z) => B.plain.add(lathe([[0, 0], [.06, 0], [.115, .018], [.117, .024], [.06, .01], [0, .009]], 20), mat(x, y, z), '#cdb78e', { vary:.08 });
  // 三腳圓凳，floor 為地面高度
  function stool(x, z, floor, R, r = .17) { const t = R() * 3, w = r * 2 / 3; for (let i = 0; i < 3; i++) { const q = -r + w * (i + .5); B.wood.add(block(1, .05, w - .004, { fine:1, b:.009, s:[.09, .05, .03], r:.004, seed:sd(), warp:p => { const c = q + p[2]; p[0] *= 2 * Math.sqrt(Math.max(.0006, r * r * 1.02 - c * c)); } }), mat(x, floor + .425, z, t).multiply(mat(0, 0, q)), '#7d5433', { vary:.12 }); } for (let i = 0; i < 3; i++) { const a = i * 2.094 + x; wood(V(x + Math.cos(a) * r * 1.05, floor, z + Math.sin(a) * r * 1.05), V(x + Math.cos(a) * r * .5, floor + .41, z + Math.sin(a) * r * .5), .042, .042, { b:.013 }); } solid(x, z, .34, .34, floor, floor + .56); }
  // 圓桌
  function table(x, z, floor, r = .47) { const y = floor + .76; for (let i = 0; i < 5; i++) { const w = r * 2 / 5, q = -r + w * (i + .5); B.wood.add(block(1, .055, w - .005, { fine:1, b:.009, s:[.08, .05, .05], r:.004, seed:sd(), warp:p => { p[0] *= 2 * Math.sqrt(Math.max(.004, r * r - (q + p[2]) ** 2)); } }), mat(x, y - .028, z + q), '#80552f', { vary:.16 }); } B.wood.add(lathe([[.17, 0], [.17, .05], [.06, .09], [.05, .2], [.085, .34], [.055, .5], [.07, .64], [.14, .72]], 14, .4), mat(x, floor, z), PAL.dark); solid(x, z, r * 1.7, r * 1.7, floor, y); return y; }
  // 靠牆木架，u 由 a 到 b。stock 為 [麵包, 長麵包, 籃, 罐] 的累計機會，餘下是乳酪
  function shelf(G, a, b, floor, R, stock = [.5, .76, .88, .96]) {
    const D = .34, ys = [.42, .92, 1.42, 1.92];
    for (const u of [a, b]) wood(G.p(u, floor, D / 2 + .05), G.p(u, 2.34, D / 2 + .05), D, .06, { up:G.U, tint:PAL.dark });
    for (const y of ys) { wood(G.p(a, y, D / 2 + .05), G.p(b, y, D / 2 + .05), D, .045, { tint:'#7d5433', chip:3 }); wood(G.p(a, y + .06, D + .04), G.p(b, y + .06, D + .04), .02, .05, { tint:PAL.wood, b:.005 }); }
    wood(G.p(a - .06, 2.36, D / 2 + .06), G.p(b + .06, 2.36, D / 2 + .06), D + .08, .07, { tint:PAL.dark });
    for (let u = a; u < b - .05; u += .24) wood(G.p(u + .12, floor, .085), G.p(u + .12, 2.32, .085), .02, .246, { up:G.U, tint:PAL.board, s:.25, chip:0 });
    for (const y of ys) for (let u = a + .15; u < b - .11;) {
      const q = G.p(u, y + .024, .2), t = R(), ry = Math.atan2(G.N.x, G.N.z);
      if (t < stock[0]) { const s = .82 + R() * .3; loaf(q.x, q.y, q.z, 0, s, R() * 6); if (R() < .3) loaf(q.x + (R() - .5) * .05, q.y + .10 * s, q.z + (R() - .5) * .04, 0, .74, R() * 6); u += .225; }
      else if (t < stock[1]) { loaf(q.x, q.y, q.z, 1, .66, ry + 1.57 + (R() - .5) * .2); if (R() < .5) loaf(q.x, q.y + .09, q.z, 1, .6, ry + 1.57 + (R() - .5) * .3); u += .19; }
      else if (t < stock[2]) { basket(q.x, q.y, q.z, .14, .12); for (let i = 0; i < 6; i++) loaf(q.x + (R() - .5) * .13, q.y + .09 + R() * .03, q.z + (R() - .5) * .13, 0, .48, i); u += .3; }
      else if (t < stock[3]) { pot(q.x, q.y, q.z, .07 + R() * .035, .16 + R() * .1, ['#8c4a2c', '#c9b48c', '#4e6e6c', '#a65f34'][R() * 4 | 0]); u += .22; }
      else { B.plain.add(lathe([[0, 0], [.13, 0], [.135, .02], [.135, .09], [.12, .105], [0, .108]], 20), mat(q.x, q.y, q.z), '#d9a63f', { vary:.08 }); u += .29; }
    }
    const c = G.p((a + b) / 2, 0, D / 2 + .05), side = Math.abs(G.U.x) > .5; solid(c.x, c.z, side ? b - a + .1 : D + .1, side ? D + .1 : b - a + .1, floor, 2.4);
  }
  // 蒜串：中間一條編繩，蒜頭有短梗，左右交錯貼着繩
  function garlic(x, y, z, n = 9, R = rng(sd())) {
    tube([V(x, y + .16, z), V(x + .006, y - n * .022, z), V(x, y - n * .047 - .05, z)], .011, 10, B.wood, '#a8905c');
    for (let i = 0; i < n; i++) { const a = i * 2.3, yy = y - i * .046, ox = Math.cos(a) * .034, oz = Math.sin(a) * .034; bar(V(x, yy + .05, z), V(x + ox, yy + .012, z + oz), .012, .012, V(1, 0, 0), B.wood, '#c2ae7c'); B.plain.add(lathe([[0, -.026], [.018, -.026], [.031, -.012], [.031, .003], [.018, .02], [.006, .034], [.004, .05]], 10, 0), mat(x + ox, yy, z + oz, i, 0, -ox * 6), i % 4 ? '#e8dcc4' : '#dcc3b4', { vary:.1 }); }
  }
  // 掛著風乾的草藥
  function herbs(x, y, z, tint, R, n = 120) { for (let i = 0; i < n; i++) { const a = R() * 6.28, r = R() * .07; leaf(V(x + Math.cos(a) * r, y - R() * .26, z + Math.sin(a) * r), V(Math.cos(a), -.5, Math.sin(a)), .032, tint, R); } bar(V(x, y - .05, z), V(x, y + .22, z), .012, .012, V(1, 0, 0), B.wood, '#8a6238'); }
  // 六燭吊燈，roof 為掛點高度
  function chandelier(x, y, z, roof) { B.iron.add(fromGeo(new THREE.TorusGeometry(.42, .022, 6, 24).rotateX(Math.PI / 2), .4), mat(x, y, z), PAL.iron); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; candle(x + Math.cos(a) * .42, y + .02, z + Math.sin(a) * .42); if (i % 2) bar(V(x + Math.cos(a) * .42, y, z + Math.sin(a) * .42), V(x, roof - .25, z), .012, .012); } bar(V(x, roof - .3, z), V(x, roof, z), .025, .025, V(1, 0, 0)); }
  return { level, block, tile, lathe, candle, mug, plate, stool, table, shelf, garlic, herbs, chandelier, sd, frame, wall, surround, windowIn, shutters, roof, ridge, wood, bar, tube, lantern, barrel, blob, loaf, leaf, plant, pot, sack, basket, crate, planks, straps, arcOf, inHole, GREEN };
}
