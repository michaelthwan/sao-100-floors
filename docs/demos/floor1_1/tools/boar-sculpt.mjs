// 狂暴野豬的造型。用距離場雕塑，再精簡成近、遠兩級網格，寫成 boar.bin。執行：node tools/boar-sculpt.mjs
// 單位公尺，前方為 +Z。每個頂點帶四根骨的權重，骨架見 boar-rig.js 的 REST。AI 協作，human_reviewed: false。
import { writeFileSync } from 'node:fs';
import { REST, B } from '../shared/creatures/boar-rig.js';
import { simplify } from './boar-simplify.mjs';
const { hypot, min, max, abs, sin, cos, PI, sqrt, exp, floor } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
let seed = 90210; const random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const seeded = n => { let q = n * 7919 + 13; return () => { q = q * 16807 % 2147483647; return q / 2147483647; }; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---- 零件。只寫右半邊（x 為正），另一邊相同。bone 為 T 時按脊柱位置分配
const cone = (bone, a, ra, b, rb, k = .05, wide = 1) => ({ bone, k, f(x, y, z) { const dx = (b[0] - a[0]) / wide, dy = b[1] - a[1], dz = b[2] - a[2], px = (x - a[0]) / wide, py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(px - dx * t, py - dy * t, pz - dz * t) - ra - (rb - ra) * t; } });
const egg = (bone, c, r, k = .05, tilt = 0, cut = false) => { const s = sin(tilt), q = cos(tilt), low = min(...r); return { bone, k, cut, f(x, y, z) { const px = x - c[0], y0 = y - c[1], z0 = z - c[2], py = y0 * q - z0 * s, pz = y0 * s + z0 * q, a = hypot(px / r[0], py / r[1], pz / r[2]), b = hypot(px / r[0] ** 2, py / r[1] ** 2, pz / r[2] ** 2); return b < 1e-6 ? -low : a * (a - 1) / b; } }; };
const J = REST.joints, fl = B.legs[0], hl = B.legs[2];
const PARTS = [
  egg('T', [0, .635, .20], [.250, .285, .29], .05), egg('T', [0, .815, .19], [.155, .175, .26], .10, .12), egg('T', [0, .60, -.10], [.205, .205, .32], .09), egg('T', [0, .595, -.36], [.165, .172, .215], .08),
  cone('T', [0, .85, .06], .070, [0, .695, -.42], .065, .10), egg('T', [.155, .615, .245], [.115, .225, .155], .045, -.25), egg(hl[0], [.118, .555, -.365], [.095, .190, .165], .045, .2),
  cone('T', [0, .72, .36], .225, [0, .675, .60], .175, .09), egg('T', [.095, .60, .43], [.135, .165, .17], .08),
  egg(B.head, [0, .675, .665], [.142, .150, .165], .05), cone(B.head, [.045, .765, .69], .040, [.085, .722, .800], .026, .03), cone(B.head, [0, .600, .76], .105, [0, .515, 1.02], .068, .06), cone(B.head, [0, .690, .76], .058, [0, .570, 1.02], .044, .05),
  egg(B.head, [.098, .575, .705], [.070, .105, .115], .035), cone(B.jaw, [0, .500, .72], .078, [0, .447, .95], .040, .03), egg(B.head, [.060, .510, .905], [.036, .042, .075], .03),
  egg(B.head, [0, .518, 1.062], [.082, .072, .026], .012, .12),
  cone(fl[0], J[fl[0]], .105, J[fl[1]], .072, .05), cone(fl[1], J[fl[1]], .070, J[fl[2]], .043, .03), egg(fl[2], [.148, .228, .263], [.046, .052, .046], .025), cone(fl[2], J[fl[2]], .038, [.145, .095, .257], .034, .02), egg(fl[3], [.145, .085, .262], [.043, .040, .044], .02),
  cone(hl[0], J[hl[0]], .125, J[hl[1]], .088, .05), cone(hl[1], J[hl[1]], .078, J[hl[2]], .041, .035), egg(hl[2], [.145, .262, -.462], [.040, .050, .046], .025), cone(hl[2], J[hl[2]], .037, [.14, .095, -.407], .033, .02), egg(hl[3], [.14, .085, -.398], [.042, .040, .044], .02),
  egg(B.head, [.128, .668, .800], [.030, .024, .040], .022, 0, true),
];
function body(x, y, z) {
  x = abs(x); let d = 9;
  for (const p of PARTS) { const e = p.f(x, y, z), k = p.k; if (p.cut) { const h = max(k - abs(d + e), 0) / k; d = max(d, -e) + h * h * k * .25; } else { const h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * .25; } }
  return d;
}
// 毛塊的起伏：順着毛流的大塊面，頭和腳較少
const hash = (i, j, k) => { const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - floor(s); };
function noise(x, y, z) { const i = floor(x), j = floor(y), k = floor(z), u = v => v * v * (3 - 2 * v), a = u(x - i), b = u(y - j), c = u(z - k), h = (p, q, r) => hash(i + p, j + q, k + r); return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), a), mix(h(0, 1, 0), h(1, 1, 0), a), b), mix(mix(h(0, 0, 1), h(1, 0, 1), a), mix(h(0, 1, 1), h(1, 1, 1), a), b), c); }
const shag = (x, y, z) => { const q = y + z * .55, k = smooth(.30, .45, y) * (1 - smooth(.52, .70, z)); return k > 0 ? (abs(noise(abs(x) * 17, q * 17, z * 5.5) - .5) * 2 - .5) * .015 * k : 0; };
const field = (x, y, z) => body(x, y, z) + shag(x, y, z);
const slope = (f, x, y, z, e = .006) => unit([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
const snap = p => { for (let i = 0; i < 12; i++) { const d = body(...p); p = add(p, slope(body, ...p), -d * .9); } return p; };

// 毛簇：直接雕在身上，和身體連成一片，所以顏色和明暗一致，沒有貼上去的尖刺。[骨, x, y, z, 長, 粗, 向外]
{ const pick = seeded(5), list = [], lay = (bone, x, y, z, long, r, way) => { const p = snap([x, y, z]), u = slope(body, ...p), d = unit(add(way, u, -dot(way, u) * .72)), q = long * (1.0 + .7 * pick()); r *= .78; list.push(cone(bone, add(p, u, -r * .45), r, add(add(p, d, q), u, -r * .05), r * .20, .034)); };
  for (const [i, a] of [1.0, .62, .3, 0, -.32, -.66].entries()) lay(B.head, .13 + .05 * cos(a), .60 + .15 * sin(a), .60 - .03 * cos(a), .115, .032 - .003 * (i % 2), [.35, -.55 - .25 * pick(), -.8]);
  for (let i = 0; i < 6; i++) { const z = mix(.42, .03, i / 5); lay('T', .24, .50 + .05 * pick(), z, .105, .036, [.05, -.75, -.6 - .4 * pick()]); }
  for (const [y, z] of [[.55, -.06], [.52, -.20]]) lay('T', .20, y, z, .11, .034, [0, -.45, -.9]);
  for (const [x, y, z] of [[.12, .66, -.53], [.15, .56, -.52], [.13, .47, -.50], [.19, .60, -.38], [.19, .48, -.33]]) lay(hl[0], x, y, z, .10, .034, [0, -.85, -.5]);
  for (const [x, z] of [[.07, .42], [.10, .25], [.05, .08], [.09, -.10]]) lay('T', x, .34, z, .075, .030, [0, -.55, -.75]);
  PARTS.push(...list); }

// ---- 距離場轉網格
function nets(lo, hi, cell) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k), val = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), pos = [], index = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, s = [0, 0, 0];
    for (let a = 0; a < 8; a++) for (let q = 1, w = 0; q < 8; q <<= 1, w++) { if (a & q) continue; const b = a | q, u = val[at(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], v = val[at(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))]; if (u < 0 === v < 0) continue; c++; s[0] += a & 1; s[1] += a >> 1 & 1; s[2] += a >> 2; s[w] += u / (u - v); }
    if (c) { id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + s[0] / c) * cell, lo[1] + (j + s[1] / c) * cell, lo[2] + (k + s[2] / c) * cell); }
  }
  const quad = (a, b, c, d, flip) => flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[at(i, j, k)] < 0;
    if (s !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  return { pos, index };
}

// ---- 骨的權重：離哪個零件近，就跟哪根骨走
const spineAt = [[B.pelvis, -.36], [B.spine, -.08], [B.chest, .20], [B.neck, .46], [B.head, .64]];
function spread(z, y, w, k) { z += (y - .68) * .35; let i = 0; while (i < 3 && z > spineAt[i + 1][1]) i++; const t = smooth(0, 1, (z - spineAt[i][1]) / (spineAt[i + 1][1] - spineAt[i][1])); w[spineAt[i][0]] = (w[spineAt[i][0]] ?? 0) + k * (1 - t); w[spineAt[i + 1][0]] = (w[spineAt[i + 1][0]] ?? 0) + k * t; }
const mirror = (bone, x) => { if (x >= 0) return bone; for (const [r, l] of [[0, 1], [2, 3]]) { const i = B.legs[r].indexOf(bone); if (i >= 0) return B.legs[l][i]; } return bone === B.earL ? B.earR : bone; };
function weigh(x, y, z) {
  const w = {};
  for (const p of PARTS) { if (p.cut) continue; const k = exp(-max(0, p.f(abs(x), y, z)) / .022); if (k < .004) continue; if (p.bone === 'T') spread(z, y, w, k); else w[mirror(p.bone, x)] = (w[mirror(p.bone, x)] ?? 0) + k; }
  const top = Object.entries(w).map(([b, v]) => [+b, v]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, t) => s + t[1], 0) || 1; if (!top.length) spread(z, y, w, 1);
  return top.map(([b, v]) => [b, v / sum]);
}

// ---- 顏色。藍灰的毛，暖色的腹和吻，深褐紅的鬃
const hex = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const HIDE = hex('#aab6c9'), BACK = hex('#6d7fa6'), BELLY = hex('#ead6bb'), MUZZLE = hex('#c7aea4'), DISC = hex('#d98f8c'), SOCK = hex('#3f4256'), DARK = hex('#20202f'), MANE = hex('#4a2a2c'), MANETIP = hex('#c0643f'), HORN = hex('#fff1d2'), HORNLOW = hex('#b48a5c'), HOOF = hex('#2a2530'), PINK = hex('#cf9088');
const coat = (p, u) => { const o = occlude(p, u); return paint(p, u).map((v, k) => v * o * mix([.72, .70, .86][k], 1, o)); };
const toward = (c, d, k) => { k = clamp(k); return [mix(c[0], d[0], k), mix(c[1], d[1], k), mix(c[2], d[2], k)]; };
function paint([x, y, z], n) {
  const s = abs(x); let c = HIDE;
  c = toward(c, BACK, smooth(.52, .84, y + n[1] * .10) * (z > .62 ? .75 : 1));
  c = toward(c, BELLY, smooth(.22, -.55, n[1]) * smooth(.30, .42, y) * (z < .6 ? .95 : .8)); c = toward(c, BELLY, smooth(.62, .42, y) * smooth(.34, .40, y) * .75);
  c = toward(c, MANE, smooth(.115, .06, s) * smooth(.30, .75, n[1]) * smooth(-.50, -.35, z) * (1 - smooth(.66, .74, z)) * smooth(.6, .7, y) * .9);
  // 臉：吻部較暖，眼周深色，臉頰有淺色斜紋
  c = toward(c, MUZZLE, smooth(.80, .98, z + (.55 - y) * .5) * .85); c = toward(c, BELLY, smooth(.035, .0, abs(z - .78 + (y - .60) * .9)) * smooth(.62, .57, y) * smooth(.45, .52, y) * .6);
  c = toward(c, DARK, smooth(.075, .030, hypot((z - .795) * .8, (y - .672) * 1.5)) * smooth(.05, .08, s) * .9);
  c = toward(c, DARK, smooth(.013, .004, abs(y - (.476 - (z - .8) * .06))) * smooth(.74, .80, z) * (1 - smooth(1.02, 1.05, z)) * .85);
  if (z > 1.045) c = toward(c, DISC, smooth(1.045, 1.058, z)); if (z > 1.05) c = c;
  // 腳由膝向下變深
  if (z < .5) c = toward(c, SOCK, smooth(.34, .17, y) * .95);
  const shade = .92 + .16 * noise(x * 9 + 5, y * 9, z * 5); return c.map(v => v * shade);
}
function occlude(p, n) { let o = 0; for (const [h, k] of [[.03, 1], [.07, .7], [.14, .5]]) o += k * clamp((h - body(...add(p, n, h))) / h); return 1 - (p[1] > .40 && p[2] < .60 ? .34 : .62) * clamp(o / 1.5) - .22 * smooth(.2, -1, n[1]) * smooth(.62, .30, p[1]); }

// ---- 收集。info：眼、毛尖、光澤（角和蹄）、毛感
function basket() {
  const pos = [], nor = [], col = [], bone = [], wei = [], info = [], index = [];
  return { pos, nor, col, bone, wei, info, index, vertex(p, n, c, w, i) { pos.push(...p); nor.push(...n); col.push(...c); for (let k = 0; k < 4; k++) { bone.push(w[k]?.[0] ?? 0); wei.push(w[k]?.[1] ?? 0); } info.push(...i); return pos.length / 3 - 1; } };
}
// 一束毛：三稜的彎葉，根粗尖細
function lock(out, at, way, up, { long, wide, lift = .1, bend = -.25, root, tip, sway = 1, steps = 3, under = false, soft = false, w = weigh(...at) }) {
  way = unit(way); up = unit(add(up, way, -dot(up, way))); const side = cross(way, up), rows = [], shade = .85 + .3 * random();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, r = wide * (t < .3 ? (soft ? .30 : .72) + (soft ? .70 : .28) * t / .3 : (1 - (t - .3) / .7) ** .8), c = add(add(at, way, long * t), up, long * (lift * t + bend * t * t)), hue = toward(root, tip, t ** 1.4).map(v => v * (soft ? 1 : shade * (.62 + .38 * smooth(0, .4, t)))), i4 = [0, t * sway, 0, 1];
    if (i === steps) { rows.push([out.vertex(c, up, hue, w, i4)]); break; }
    rows.push([out.vertex(add(c, side, -r), unit(add(up, side, soft ? -.4 : -.75)), hue, w, i4), out.vertex(add(c, up, r * .62), up, hue.map(v => v * (soft ? 1.04 : 1.12)), w, i4), out.vertex(add(c, side, r), unit(add(up, side, soft ? .4 : .75)), hue, w, i4)]);
  }
  for (let i = 0; i < steps; i++) { const a = rows[i], b = rows[i + 1]; if (b.length === 1) { out.index.push(a[0], a[1], b[0], a[1], a[2], b[0]); if (under) out.index.push(a[0], b[0], a[2]); } else { for (const j of [0, 1]) out.index.push(a[j], a[j + 1], b[j], a[j + 1], b[j + 1], b[j]); if (under) out.index.push(a[0], b[0], a[2], a[2], b[0], b[2]); } }
}
// 由一串截面連成的硬件：獠牙、蹄、耳
function loft(out, rings, hue, w, info, caps = true) {
  const m = rings[0].length, mid = r => r.reduce((s, p) => add(s, p, 1 / r.length), [0, 0, 0]), first = out.pos.length / 3;
  rings.forEach((r, i) => { const c = mid(r); r.forEach((p, j) => { const a = r[(j + 1) % m], b = r[(j + m - 1) % m], u = rings[min(i + 1, rings.length - 1)][j], d = rings[max(i - 1, 0)][j]; let n = unit(cross(add(a, b, -1), add(u, d, -1))); if (dot(n, add(p, c, -1)) < 0) n = n.map(v => -v); out.vertex(p, n, hue(i / (rings.length - 1), p, n, j), w, info); }); });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) { const a = first + i * m + j, b = first + i * m + (j + 1) % m, P = k => out.pos.slice(k * 3, k * 3 + 3), n = cross(add(P(b), P(a), -1), add(P(a + m), P(a), -1)), q = out.nor.slice(a * 3, a * 3 + 3); if (dot(n, q) >= 0) out.index.push(a, b, a + m, b, b + m, a + m); else out.index.push(a, a + m, b, b, a + m, b + m); }
  if (caps) for (const [i, s] of [[0, -1], [rings.length - 1, 1]]) { const r = rings[i], c = mid(r), o = mid(rings[i ? i - 1 : 1]), n = unit(add(c, o, -1)), k = out.vertex(c, n, hue(i ? 1 : 0, c, n), w, info); const base = r.map(p => out.vertex(p, n, hue(i ? 1 : 0, p, n), w, info)); for (let j = 0; j < m; j++) { const a = base[j], b = base[(j + 1) % m], P = v => out.pos.slice(v * 3, v * 3 + 3); dot(cross(add(P(a), P(k), -1), add(P(b), P(k), -1)), n) >= 0 ? out.index.push(k, a, b) : out.index.push(k, b, a); } }
}
const curve = (P, t) => { const n = P.length - 1, i = min(n - 1, floor(t * n)), u = t * n - i, g = k => P[clamp(k, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)); };
function horn(out, P, r, sides, steps, hue, w) {
  const rings = []; for (let i = 0; i <= steps; i++) { const t = i / steps, c = curve(P, t), d = unit(add(curve(P, min(1, t + .02)), curve(P, max(0, t - .02)), -1)), u = unit(cross(d, [0, 0, 1])), v = cross(u, d), q = r * (1 - t ** 1.6) + .0015; rings.push(Array.from({ length:sides }, (_, j) => { const a = j / sides * 2 * PI; return add(add(c, u, cos(a) * q), v, sin(a) * q * .8); })); }
  loft(out, rings, hue, w, [0, 0, 1, 0]);
}

function dress(out, near) {
  const HEAD = [[B.head, 1]], n = near ? 1 : 0;
  const MANEROOT = MANE, locks = (list, opt) => list.forEach(l => lock(out, l.at, l.way, l.up, { ...opt, ...l, steps:near ? opt.steps ?? 3 : 2 }));
  // 背鬃：由眉心到臀，中央一列最高，兩旁兩列較短而外斜。肩峰上最長
  // 分成大小不一的毛簇：同一簇的尖端靠攏，簇與簇之間長短、傾側、俯仰都不同。遠近兩級用同一組簇，所以輪廓相同
  { const CL = []; let z = .70; const pick = seeded(77); while (z > -.40) { const w = .055 + .075 * pick(); CL.push({ z, w, tall:.62 + .62 * pick(), side:(pick() - .5) * .75, rise:.35 + .75 * pick(), hot:pick() }); z -= w; }
    for (const c of CL) { const m = near ? 4 + (c.w > .075) + (c.w > .11) : 1; for (let i = 0; i < m; i++) { const u = m > 1 ? i / (m - 1) - .5 : 0, z = c.z - c.w * (.5 + u * .8), t = (.70 - z) / 1.10, p = snap([0, 1.0 - .28 * smooth(.2, -.5, z) - .22 * smooth(.3, .75, z), z]), n = slope(body, ...p), tall = (.125 + .135 * sin(PI * clamp(t * 1.2 + .14)) ** 1.2) * c.tall * (1 - .5 * abs(u) + .3 * (random() - .5));
      lock(out, add(add(p, n, -.020), [1, 0, 0], near ? (random() - .5) * .085 : 0), [c.side * .8 + (random() - .5) * .9, c.rise + u * .5 + (random() - .5) * .35, -.95 - .3 * t], near ? [(random() - .5) * 1.5, .72, .70] : [0, .72, .70], { long:tall * 1.25, wide:near ? .019 + .024 * random() ** 1.5 : .070, lift:.06 + .12 * random(), bend:-.12 - .30 * random(), root:MANE, tip:toward(MANE, MANETIP, clamp(.15 + .55 * c.hot + .35 * random())), sway:.8 + .2 * random(), under:true, steps:near ? 3 : 2 }); } } }
  for (const s of [1, -1]) {
    { const pick = seeded(s + 40); let z = .60; while (z > -.32) { const w = .075 + .085 * pick(), long = (.12 + .09 * pick()) * (1 - .3 * smooth(.1, -.3, z)), out1 = .18 + .38 * pick(), m = near ? 3 : 1; for (let i = 0; i < m; i++) { const q = z - w * (.2 + .3 * i), p = snap([s * (.050 + .022 * pick()), 1.0 - .28 * smooth(.2, -.5, q) - .2 * smooth(.3, .7, q), q]), n = slope(body, ...p); const way = [s * out1 * (i ? .8 : 1.15), .05 - .35 * pick(), -.95]; lock(out, add(p, n, -.010), add(add(way, n, -dot(way, n)), n, .16), n, { long:long * [1.45, .95, 1.2][i], wide:near ? .018 + .018 * pick() : .065, lift:.14 + .14 * pick(), bend:-.20, root:MANE, tip:toward(MANE, MANETIP, .55 * pick()), sway:.8 }); } z -= w; } }
    // 獠牙：下牙大而彎，上牙小
    const T = [[.058, .478, .885], [.112, .470, .930], [.158, .520, .965], [.166, .600, .950], [.146, .662, .915]].map(p => [s * p[0], p[1], p[2]]);
    horn(out, T, .026, near ? 6 : 4, near ? 8 : 4, (t) => toward(HORNLOW, HORN, smooth(.0, .45, t)), HEAD);
    if (near) horn(out, [[.066, .500, .835], [.100, .512, .850], [.116, .556, .846]].map(p => [s * p[0], p[1], p[2]]), .016, 5, 4, t => toward(HORNLOW, HORN, .3 + t), HEAD);
    // 耳：厚的尖葉，前面凹
    // 有厚度的闊葉：截面為橢圓，前面凹入。根部插進頭皮，顏色由頭的毛色過渡
    const R = [s * .088, .748, .600], tipE = [s * .262, .952, .545], axis = add(tipE, R, -1), f0 = unit([s * .78, .10, .62]), fwd = unit(add(f0, axis, -dot(f0, axis) / dot(axis, axis))), across = unit(cross(axis, fwd)), Ew = [[s > 0 ? B.earL : B.earR, 1]], em = near ? 8 : 5, es = near ? 4 : 2, skin = coat(snap(R), slope(body, ...snap(R)));
    { let last = null; for (let i = 0; i <= es; i++) { const t = i / es, wd = .078 * (.66 + 1.35 * t * (1 - t) * (1.3 - t)) * (1 - t ** 3.2), th = .040 * (1 - t * .75), ring = []; if (i === es) ring.push(out.vertex(tipE, unit(axis), toward(BACK, MANE, .45).map(v => v * .7), Ew, [0, .15, 0, .6])); else for (let j = 0; j < em; j++) { const q = j / em * 2 * PI, u = cos(q), k = sin(q), cup = k > 0 ? (1 - u * u) * wd * .62 * smooth(0, .3, t) : 0, p = add(add(add(R, axis, t), across, u * wd), fwd, k * th - cup), n = unit(add(add(fwd, [0, 0, 0]).map(v => v * k), across, u * (k > .1 ? -.35 : .9))), inner = smooth(.25, .75, k) * smooth(.05, .3, t), fur = toward(skin, toward(BACK, MANE, .35).map(v => v * .8), smooth(.1, 1, t)); ring.push(out.vertex(p, n, toward(fur, PINK.map(v => v * (.42 + .4 * t)), inner), Ew, [0, 0, 0, .6])); }
      if (last) for (let j = 0; j < em; j++) { const a = last[j], b = last[(j + 1) % em], c = ring[ring.length > 1 ? j : 0], d = ring[ring.length > 1 ? (j + 1) % em : 0], P = v => out.pos.slice(v * 3, v * 3 + 3), mid = add(R, axis, (i - .5) / es), cen = add(add(P(a), P(b)), P(c)).map(v => v / 3), ok = dot(cross(add(P(b), P(a), -1), add(P(c), P(a), -1)), j < em / 2 ? fwd : fwd.map(v => -v)) > 0; const tri = (x, y, z) => ok ? out.index.push(x, y, z) : out.index.push(x, z, y); tri(a, b, c); if (d !== c) tri(b, d, c); } last = ring; } }
    // 鼻孔
    if (near) { const m = 7, f = unit([0, .10, 1]), id = Array.from({ length:m }, (_, j) => { const q = j / m * 2 * PI; return out.vertex([s * .031 + cos(q) * .0125, .520 + sin(q) * .019, 1.0905 - abs(sin(q)) * .002], f, DARK.map(v => v * .5), HEAD, [0, 0, 0, 0]); }); for (let j = 1; j < m - 1; j++) out.index.push(id[0], id[j], id[j + 1]); }
    // 眼：斜長的杏形，外有深色眼眶
    { const c = [s * .1165, .668, .800], f = unit([s * .80, .16, .58]), u = unit(cross([0, 1, 0], f)), v = cross(f, u), m = near ? 8 : 5, ring = [], hub = out.vertex(add(c, f, .013), f, [1, .55, .16], HEAD, [1, 0, 0, 0]); for (let j = 0; j < m; j++) { const a = j / m * 2 * PI, p = add(add(c, u, cos(a) * .030), v, sin(a) * .0155 + cos(a) * s * -.007); ring.push(out.vertex(p, f, [.85, .035, .02], HEAD, [1, 0, 0, 0])); } for (let j = 0; j < m; j++) out.index.push(hub, ring[j], ring[(j + 1) % m]); }
    // 蹄：分兩瓣，後有懸蹄
    for (const [leg, fx, fz] of [[s > 0 ? 0 : 1, .145, .27], [s > 0 ? 2 : 3, .14, -.385]]) {
      const w = [[B.legs[leg][3], 1]], hue = (t, p) => toward(HOOF, SOCK, t * .5).map(v => v * (.8 + .5 * t));
      for (const q of near ? [-1, 1] : [0]) { const cx = s * fx + q * .019, r = (y, x, z0, z1) => [[cx - x, y, fz + z0], [cx + x, y, fz + z0], [cx + x * .9, y, fz + (z0 + z1) * .55], [cx + q * -.004, y, fz + z1], [cx - x * .9, y, fz + (z0 + z1) * .55]]; const k = near ? 1 : 2; loft(out, [r(0, .0185 * k, -.030, .062), r(.030, .0175 * k, -.034, .050), r(.070, .0150 * k, -.036, .024)], hue, w, [0, 0, .6, 0]); }
      if (near) for (const q of [-1, 1]) loft(out, [[[-.007, 0], [.007, 0], [0, .010]], [[-.004, -.006], [.004, -.006], [0, -.002]]].map((ring, i) => ring.map(([a, b]) => [s * fx + q * .022 + a, .085 - i * .038, fz - .042 + b])), hue, w, [0, 0, .5, 0], false);
    }
  }
  // 尾：細尾加一束毛
  const tw = t => t < .5 ? [[B.pelvis, 1 - t * 2], [B.tail, t * 2]] : [[B.tail, 1 - (t - .5) * 2], [B.tuft, (t - .5) * 2]], TP = [[0, .690, -.550], [0, .680, -.620], [0, .600, -.665], [0, .500, -.670]], sides = near ? 5 : 3, ts = near ? 5 : 2;
  let before = null; for (let i = 0; i <= ts; i++) { const t = i / ts, c = curve(TP, t), r = .036 * (1 - .52 * t) + .006 * smooth(.6, 1, t), ring = Array.from({ length:sides }, (_, j) => { const a = j / sides * 2 * PI, nn = [cos(a), sin(a) * .6, sin(a) * .8]; return out.vertex(add(c, nn, r), nn, toward(BACK.map(v => v * .85), MANE, smooth(.35, .85, t)), tw(t), [0, 0, 0, .6]); }); if (before) for (let j = 0; j < sides; j++) { const a = before[j], b = before[(j + 1) % sides], q = ring[j], d = ring[(j + 1) % sides]; out.index.push(a, b, q, b, d, q); } before = ring; }
  for (let i = 0; i < (near ? 7 : 3); i++) { const m = near ? 7 : 3, a = i / m * 2 * PI, low = i % 2, c = curve(TP, low ? .96 : .74); lock(out, add(c, [sin(a), 0, cos(a)], .006), [sin(a) * .34, -1, cos(a) * .34 - .1], [sin(a), 0, cos(a)], { long:(low ? .15 : .13) * (.85 + .4 * random()), wide:near ? .032 : .05, lift:.10, bend:-.14, root:MANE, tip:toward(MANE, MANETIP, .3 + .6 * random()), sway:.8, w:low ? [[B.tuft, 1]] : tw(.74), under:true, steps:2 }); }
}

const t0 = performance.now(), raw = nets([-.36, .045, -.66], [.36, 1.06, 1.14], .0165);
console.log('原始三角形', raw.index.length / 3, ((performance.now() - t0) / 1000).toFixed(1) + ' 秒');
const want = (process.argv[2] ?? '4300,1650').split(',').map(Number), files = [];
for (const [level, target] of want.entries()) {
  // 頭和腳看得最清楚，誤差加重
  const m = simplify(raw.pos, raw.index, target, (x, y, z) => z > .55 ? 5 : y < .4 ? 2.2 : 1), out = basket();
  for (let i = 0; i < m.pos.length; i += 3) {
    const p = m.pos.slice(i, i + 3), n = slope(field, ...p, level || p[2] < .6 && p[1] > .38 ? .020 : .009), o = occlude(p, n), c = paint(p, n), ao = [mix(.72, 1, o), mix(.70, 1, o), mix(.86, 1, o)];
    // 起伏的凹處較暗，毛塊才分得開
    const pit = 1 - clamp(shag(...p) * 26, -.08, .26);
    out.vertex(p, n, c.map((v, k) => v * o * ao[k] * pit), weigh(...p), [0, 0, z01(p), p[2] > 1.045 ? 0 : p[1] < .3 ? .4 : 1]);
  }
  out.index.push(...m.index); dress(out, level === 0);
  console.log(level ? '遠' : '近', '頂點', out.pos.length / 3, '三角形', out.index.length / 3, '身體', m.index.length / 3); files.push(out);
}
function z01(p) { return p[2] > 1.05 ? .7 : 0; }
// ---- 寫檔：開頭四位元組為 JSON 長度。顏色存平方根，暗部才夠細
const chunks = [], head = { levels:[] }; let size = 0; const put = a => { const at = size, b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); chunks.push(b); size += b.length; if (size % 4) { const pad = Buffer.alloc(4 - size % 4); chunks.push(pad); size += pad.length; } return at; };
for (const o of files) { const n = o.pos.length / 3, four = (a, k, scale) => { const r = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) r[i * 4 + j] = Math.round(clamp(a[i * k + j], -1, 1) * scale); return r; };
  const w = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { let sum = 0; for (let j = 1; j < 4; j++) sum += w[i * 4 + j] = Math.round(o.wei[i * 4 + j] * 255); w[i * 4] = 255 - sum; }
  const col = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) col[i * 4 + j] = Math.round(sqrt(clamp(o.col[i * 3 + j])) * 255);
  head.levels.push({ n, m:o.index.length, pos:put(Int16Array.from(o.pos, v => Math.round(v * 20000))), nor:put(four(o.nor, 3, 127)), col:put(col), bone:put(Uint8Array.from(o.bone)), wei:put(w), info:put(Uint8Array.from(o.info, v => Math.round(clamp(v) * 255))), index:put(Uint16Array.from(o.index)) }); }
let json = JSON.stringify(head); while ((json.length + 4) % 4) json += ' '; const start = Buffer.alloc(4); start.writeUInt32LE(json.length);
writeFileSync(new URL('../shared/creatures/boar.bin', import.meta.url), Buffer.concat([start, Buffer.from(json), ...chunks])); console.log('boar.bin', ((size + json.length + 4) / 1024).toFixed(0) + ' KB', ((performance.now() - t0) / 1000).toFixed(1) + ' 秒');
