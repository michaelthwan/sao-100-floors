// 沿用一層野豬雕塑工具。AI 協作，human_reviewed: false。
import { writeFileSync } from 'node:fs';
import { simplify } from '../boar-simplify.mjs';
const { hypot, min, max, abs, sin, cos, PI, sqrt, exp, floor } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
let seed = 90210; const random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const seeded = n => { let q = n * 7919 + 13; return () => { q = q * 16807 % 2147483647; return q / 2147483647; }; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---- 零件。只寫右半邊（x 為正），另一邊相同。bone 為 T 時按脊柱位置分配
const cone = (bone, a, ra, b, rb, k = .05, wide = 1) => ({ bone, k, f(x, y, z) { const dx = (b[0] - a[0]) / wide, dy = b[1] - a[1], dz = b[2] - a[2], px = (x - a[0]) / wide, py = y - a[1], pz = z - a[2], t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)); return hypot(px - dx * t, py - dy * t, pz - dz * t) - ra - (rb - ra) * t; } });
const egg = (bone, c, r, k = .05, tilt = 0, cut = false) => { const s = sin(tilt), q = cos(tilt), low = min(...r); return { bone, k, cut, f(x, y, z) { const px = x - c[0], y0 = y - c[1], z0 = z - c[2], py = y0 * q - z0 * s, pz = y0 * s + z0 * q, a = hypot(px / r[0], py / r[1], pz / r[2]), b = hypot(px / r[0] ** 2, py / r[1] ** 2, pz / r[2] ** 2); return b < 1e-6 ? -low : a * (a - 1) / b; } }; };
const hash = (i, j, k) => { const s = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - floor(s); };
function noise(x, y, z) { const i = floor(x), j = floor(y), k = floor(z), u = v => v * v * (3 - 2 * v), a = u(x - i), b = u(y - j), c = u(z - k), h = (p, q, r) => hash(i + p, j + q, k + r); return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), a), mix(h(0, 1, 0), h(1, 1, 0), a), b), mix(mix(h(0, 0, 1), h(1, 0, 1), a), mix(h(0, 1, 1), h(1, 1, 1), a), b), c); }
const slope = (f, x, y, z, e = .006) => unit([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
function nets(lo, hi, cell, field) {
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

const hex = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const toward = (c, d, k) => { k = clamp(k); return [mix(c[0], d[0], k), mix(c[1], d[1], k), mix(c[2], d[2], k)]; };
function basket() {
  const pos = [], nor = [], col = [], bone = [], wei = [], info = [], index = [];
  return { pos, nor, col, bone, wei, info, index, vertex(p, n, c, w, i) { pos.push(...p); nor.push(...n); col.push(...c); for (let k = 0; k < 4; k++) { bone.push(w[k]?.[0] ?? 0); wei.push(w[k]?.[1] ?? 0); } info.push(...i); return pos.length / 3 - 1; } };
}
// 一束毛：三稜的彎葉，根粗尖細
function lock(out, at, way, up, { long, wide, lift = .1, bend = -.25, root, tip, sway = 1, steps = 3, under = false, soft = false, w }) {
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
  rings.forEach((r, i) => { const c = mid(r); r.forEach((p, j) => { const a = r[(j + 1) % m], b = r[(j + m - 1) % m], u = rings[min(i + 1, rings.length - 1)][j], d = rings[max(i - 1, 0)][j]; let n = unit(cross(add(a, b, -1), add(u, d, -1))); if (dot(n, add(p, c, -1)) < 0) n = n.map(v => -v); out.vertex(p, n, hue(i / (rings.length - 1), p, n, j), typeof w==='function' ? w(i/(rings.length-1),p,j) : w, typeof info==='function' ? info(i/(rings.length-1),p,j) : info); }); });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) { const a = first + i * m + j, b = first + i * m + (j + 1) % m, P = k => out.pos.slice(k * 3, k * 3 + 3), n = cross(add(P(b), P(a), -1), add(P(a + m), P(a), -1)), q = out.nor.slice(a * 3, a * 3 + 3); if (dot(n, q) >= 0) out.index.push(a, b, a + m, b, b + m, a + m); else out.index.push(a, a + m, b, b, a + m, b + m); }
  if (caps) for (const [i, s] of [[0, -1], [rings.length - 1, 1]]) { const r = rings[i], c = mid(r), o = mid(rings[i ? i - 1 : 1]), n = unit(add(c, o, -1)), k = out.vertex(c, n, hue(i ? 1 : 0, c, n), w, info); const base = r.map(p => out.vertex(p, n, hue(i ? 1 : 0, p, n), w, info)); for (let j = 0; j < m; j++) { const a = base[j], b = base[(j + 1) % m], P = v => out.pos.slice(v * 3, v * 3 + 3); dot(cross(add(P(a), P(k), -1), add(P(b), P(k), -1)), n) >= 0 ? out.index.push(k, a, b) : out.index.push(k, b, a); } }
}
const curve = (P, t) => { const n = P.length - 1, i = min(n - 1, floor(t * n)), u = t * n - i, g = k => P[clamp(k, 0, n)], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return [0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3)); };
function horn(out, P, r, sides, steps, hue, w) {
  const rings = []; for (let i = 0; i <= steps; i++) { const t = i / steps, c = curve(P, t), d = unit(add(curve(P, min(1, t + .02)), curve(P, max(0, t - .02)), -1)), u = unit(cross(d, [0, 0, 1])), v = cross(u, d), q = r * (1 - t ** 1.6) + .0015; rings.push(Array.from({ length:sides }, (_, j) => { const a = j / sides * 2 * PI; return add(add(c, u, cos(a) * q), v, sin(a) * q * .8); })); }
  loft(out, rings, hue, w, [0, 0, 1, 0]);
}

function save(name, files){
// ---- 寫檔：開頭四位元組為 JSON 長度。顏色存平方根，暗部才夠細
const chunks = [], head = { levels:[] }; let size = 0; const put = a => { const at = size, b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); chunks.push(b); size += b.length; if (size % 4) { const pad = Buffer.alloc(4 - size % 4); chunks.push(pad); size += pad.length; } return at; };
for (const o of files) { const n = o.pos.length / 3, four = (a, k, scale) => { const r = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) r[i * 4 + j] = Math.round(clamp(a[i * k + j], -1, 1) * scale); return r; };
  const w = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { let sum = 0; for (let j = 1; j < 4; j++) sum += w[i * 4 + j] = Math.round(o.wei[i * 4 + j] * 255); w[i * 4] = 255 - sum; }
  const col = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) col[i * 4 + j] = Math.round(sqrt(clamp(o.col[i * 3 + j])) * 255);
  head.levels.push({ n, m:o.index.length, pos:put(Int16Array.from(o.pos, v => Math.round(v * 10000))), nor:put(four(o.nor, 3, 127)), col:put(col), bone:put(Uint8Array.from(o.bone)), wei:put(w), info:put(Uint8Array.from(o.info, v => Math.round(clamp(v) * 255))), index:put(Uint16Array.from(o.index)) }); }
let json = JSON.stringify(head); while ((json.length + 4) % 4) json += ' '; const start = Buffer.alloc(4); start.writeUInt32LE(json.length);
writeFileSync(new URL('../../shared/creatures/foe-'+name+'.bin',import.meta.url),Buffer.concat([start,Buffer.from(json),...chunks]));
console.log(name,size,files.map(o=>o.index.length/3));
}
export {save,egg,cone,unit,cross,add,dot,smooth,mix,clamp,random,seeded,noise,slope,nets,simplify,hex,toward,basket,lock,loft,curve,horn};
