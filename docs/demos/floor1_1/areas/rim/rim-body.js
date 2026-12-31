// 浮空城的外緣：草和岩石的斷口、下方的石環、六根承托上層的巨柱。
// 分成 72 段，每段有近、中、遠三級，全部放進一個 BatchedMesh。
import * as THREE from 'three';
import { useGround } from '../../shared/terrain/terrain-colour.js';
import { RELIEF } from '../../shared/terrain/cliffs-rock.js';
import { planRim, polar, smooth, noise, PILLARS, PILLAR_R } from './rim-plan.js';

const { sin, cos, PI, hypot, atan2, min, max, abs, floor } = Math, TAU = PI * 2;
export const PARTS = 72;
const ROCK = 1, MASON = 2, METAL = 3;
const tone = h => new THREE.Color(h).toArray();
const HUE = { rock:tone('#cbbb9c'), rock2:tone('#9c907c'), low:tone('#8d8984'), stone:tone('#b9b8b2'), stone2:tone('#a3a7aa'), pale:tone('#cfcabd'), metal:tone('#7d8993'), dark:tone('#59646e'), brass:tone('#b58f4e'), void:tone('#2b333b'), pane:tone('#4a4436'), glass:tone('#cdb98d') };
const blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function sink() {
  const pos = [], nor = [], col = [], info = [], uv = [];
  const out = {
    // 三角形。n 為法線，info 為 [種類, 發光]，uv 以公尺計
    tri(a, b, c, na, nb, nc, ca, cb, cc, kind, glow, ua, ub, uc) { pos.push(...a, ...b, ...c); nor.push(...na, ...nb, ...nc); col.push(...ca, ...cb, ...cc); if (kind.length) info.push(kind[0], glow, kind[1], glow, kind[2], glow); else info.push(kind, glow, kind, glow, kind, glow); uv.push(...ua, ...ub, ...uc); },
    // 平面四邊形，逆時針。uv 由邊長得出
    quad(a, b, c, d, hue, kind, glow = 0) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = hypot(...n) || 1; n = n.map(v => v / l);
      const w = hypot(ux, uy, uz), h = hypot(vx, vy, vz), y = min(a[1], d[1]), up = abs(uy) < abs(vy);
      const ta = up ? [0, y] : [y, 0], tb = up ? [w, y] : [y + w, 0], tc = up ? [w, y + h] : [y + w, h], td = up ? [0, y + h] : [y, h];
      out.tri(a, b, c, n, n, n, hue, hue, hue, kind, glow, ta, tb, tc); out.tri(a, c, d, n, n, n, hue, hue, hue, kind, glow, ta, tc, td);
    },
    // 頂點格網。flat 為稜角程度
    grid(rows, flat, own) {
      const J = rows.length, I = rows[0].length, P = (j, i) => rows[min(J - 1, max(0, j))][min(I - 1, max(0, i))].p, N = [];
      const cross = (u, v) => { const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n) || 1; return n.map(q => q / l); }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) N.push(cross(sub(P(j, i + 1), P(j, i - 1)), sub(P(j + 1, i), P(j - 1, i))));
      const mixed = (n, f, k) => { const v = blend(n, f, k), l = hypot(...v) || 1; return v.map(q => q / l); };
      for (let j = 1; j < J; j++) for (let i = 1; i < I; i++) {
        const q = [[j - 1, i - 1], [j, i - 1], [j, i], [j - 1, i]], o = (i + j) % 2 ? [[0, 2, 1], [0, 3, 2]] : [[0, 3, 1], [1, 3, 2]];
        for (const t of o) {
          const [a, b, c] = t.map(k => rows[q[k][0]][q[k][1]]), f = cross(sub(b.p, a.p), sub(c.p, a.p)), [na, nb, nc] = t.map(k => mixed(N[q[k][0] * I + q[k][1]], f, flat));
          out.tri(a.p, b.p, c.p, na, nb, nc, a.c, b.c, c.c, own ? [a.k, b.k, c.k] : a.k, 0, a.u, b.u, c.u);
        }
      }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['info', info, 2], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
      return g;
    },
  };
  return out;
}

// 石環的剖面：[半徑, 高度, 種類, 顏色]。每列的顏色屬於它上面的一段
const RING = [[1498, -23, MASON, 'pale'], [1531, -23.4, MASON, 'pale'], [1531.2, -21.6, MASON, 'stone'], [1533.4, -21.6, MASON, 'pale'], [1534.2, -24.4, MASON, 'pale'], [1531.6, -26, MASON, 'stone2'], [1531.6, -31, METAL, 'metal'], [1534.4, -32.2, METAL, 'brass'], [1534.4, -34, METAL, 'dark'],
  [1530, -36, MASON, 'stone2'], [1527.5, -58, 2.2, 'stone'], [1530, -59.5, METAL, 'metal'], [1529, -62.5, METAL, 'dark'], [1518, -68, MASON, 'stone2'], [1478, -88, MASON, 'stone2'], [1395, -112, MASON, 'low'], [1230, -138, MASON, 'low']];
const FAR = [0, 1, 3, 4, 6, 8, 9, 10, 12, 14, 16];

// ---- 頂面。每列為由欄杆到崖口的比例。seat 傳回看得見的高度，外緣的石和樹據此落地
const COLS = 60, TOP = [0, .10, .20, .31, .43, .57, .72, .87, 1];
function lipPoint(kit, plan, t, f) {
  const R = 1484 + f * (plan.edge(t) - 1484), [x, z] = polar(t, R);
  let y = f ? plan.lip(t, R) - .55 * smooth(.8, 1, f) : kit.height(x, z) - .22;
  // 內側兩列藏在泥土下，接縫落在岩石和欄杆腳下
  if (f && f < .15) y = kit.height(x, z) - .2;
  // 河口的缺口
  const d = abs(plan.off(x, z)); if (d < 17) y = min(y, -.35 + 1.3 * smooth(11.4, 16.5, d));
  return [x, y, z];
}
export function seat(kit, plan, t, r) {
  const step = TAU / PARTS / COLS, i = floor(t / step), a = t / step - i, f = min(1, max(0, (r - 1484) / (plan.edge(t) - 1484))); let j = 1; while (j < TOP.length - 1 && f > TOP[j]) j++;
  const b = (f - TOP[j - 1]) / (TOP[j] - TOP[j - 1]), y = (c, k) => lipPoint(kit, plan, (i + c) * step, TOP[k])[1];
  return (y(0, j - 1) * (1 - a) + y(1, j - 1) * a) * (1 - b) + (y(0, j) * (1 - a) + y(1, j) * a) * b;
}

function sector(kit, plan, ground, n, level) {
  const fine = level === 0;
  const s = sink(), t0 = n / PARTS * TAU, t1 = (n + 1) / PARTS * TAU, mid = (t0 + t1) / 2, mouth = abs(plan.arc(mid)) < 120, columns = fine ? COLS : level === 1 ? 20 : mouth ? 11 : 3, c = new THREE.Color();
  const angles = Array.from({ length:columns + 1 }, (_, i) => t0 + (t1 - t0) * i / columns);
  // ---- 草和岩石
  // 顏色由著色器逐點混合：k = -1 為草，-2 為岩石
  const green = new THREE.Color('#6f9a44');
  const top = (fine ? TOP : level === 1 ? [0, .2, .43, .72, 1] : [0, 1]).map(f => angles.map(t => {
    const p = lipPoint(kit, plan, t, f), [x, , z] = p; ground.colour(x, z, c); c.lerp(green, .85 * smooth(.02, .30, f));
    const bare = min(1, max(0, .30 * noise(x / 11 + 9, z / 11 + 9) + .34 * noise(x / 4.3 + 30, z / 4.3) + .16 * plan.crag(t) + .62 * smooth(.62, 1, f) - .06));
    return { p, c:c.toArray(), k:-1 - bare, u:[plan.arc(t), p[1]] };
  }));
  s.grid(top, 0, true);
  const LIP = level < 2 ? [2, 3, 4, 5, 6, 7] : [2, 5, 7], OUT = [0, 0, 0, .9, -1.4, .7, -2.2, -1], DROP = [0, 0, 0, -1.8, -5.5, -11, -17, -25];
  const rows = LIP.map(band => angles.map((t, i) => {
    const E = plan.edge(t), a = plan.arc(t); if (band === 2) { const p = top.at(-1)[i].p; return { p, c:HUE.rock, k:ROCK, u:[a, p[1]] }; }
    // 直向的岩柱：柱面平整，柱間凹入
    const q = plan.ring(t, 9, 4 + band) - .5, rib = abs(plan.ring(t, 5.5, 21) - .5) * 2;
    let R = E + OUT[band] + 5 * q + 5 * (plan.ring(t, 27, 9 + band) - .5) - 1.6 * (1 - smooth(0, .35, rib)) - .06 * (E - 1504) * band;
    if (band === 7) R = min(1506, max(1500, R));
    const [x, z] = polar(t, R); let y = DROP[band] + 2.2 * q;
    const d = abs(plan.off(x, z)); if (band < 4 && d < 17) y = min(y, -.35 + 1.3 * smooth(11.4, 16.5, d));
    const v = noise(a / 21 + 60, y / 3.5 + 40);
    return { p:[x, y, z], c:blend(blend(HUE.rock2, HUE.rock, v), HUE.low, smooth(-10, -26, y)), k:ROCK, u:[a, y] };
  }));
  s.grid(rows, fine ? .3 : .15);
  // ---- 石環。河口處退後，讓瀑布直落
  const notch = t => 1 - smooth(17, 20.5, abs(plan.arc(t) - 3)), profile = fine ? RING : FAR.map(i => RING[i]);
  for (let j = 1; j < profile.length; j++) for (let i = 1; i <= columns; i++) {
    const at = (k, t) => { const [r, y] = profile[k], [x, z] = polar(t, r - (y > -70 ? max(0, r - 1498) * notch(t) : 0)); return [x, y, z]; };
    const a = at(j - 1, angles[i - 1]), b = at(j - 1, angles[i]), e = at(j, angles[i]), d = at(j, angles[i - 1]), kind = fine ? Math.floor(profile[j][2]) : profile[j][2], hue = HUE[profile[j][3]], u0 = plan.arc(angles[i - 1]), u1 = u0 + (angles[i] - angles[i - 1]) * 1500;
    const dr = profile[j][0] - profile[j - 1][0], dy = profile[j][1] - profile[j - 1][1], l = hypot(dr, dy), N = t => { const q = -dy / l; return [sin(t) * q, dr / l, -cos(t) * q]; }, v0 = abs(dr) > abs(dy) ? profile[j - 1][0] : profile[j - 1][1], v1 = abs(dr) > abs(dy) ? profile[j][0] : profile[j][1];
    const na = N(angles[i - 1]), nb = N(angles[i]);
    s.tri(a, b, e, na, nb, nb, hue, hue, hue, kind, 0, [u0, v0], [u1, v0], [u1, v1]); s.tri(a, e, d, na, nb, na, hue, hue, hue, kind, 0, [u0, v0], [u1, v1], [u0, v1]);
  }
  // ---- 兩端的封板。相鄰兩段的級別不同時剖面不重合，封板向內伸，縫中看不穿
  for (const [i, side] of [[0, -1], [columns, 1]]) {
    const t = angles[i], n0 = [sin(t), 0, -cos(t)], line = [];
    top.forEach((row, j) => line.push([{ ...row[i], c:HUE.rock2, k:ROCK }, -7 * j / (top.length - 1), -4]));
    for (const row of rows.slice(1)) line.push([row[i], -7, -2]);
    const strip = list => { for (let j = 1; j < list.length; j++) {
      const [a, ar, ay] = list[j - 1], [b, br, by] = list[j], into = (v, r, y) => [v.p[0] + n0[0] * r, v.p[1] + y, v.p[2] + n0[2] * r], A = into(a, ar, ay), B = into(b, br, by), n = a.n ?? (level < 2 && j < top.length ? [0, 1, 0] : n0);
      const put = (p, q, r, u, v, w) => side > 0 ? s.tri(p, r, q, n, n, n, u.c, w.c, v.c, b.k, 0, u.u, w.u, v.u) : s.tri(p, q, r, n, n, n, u.c, v.c, w.c, b.k, 0, u.u, v.u, w.u);
      put(a.p, b.p, B, a, b, b); put(a.p, B, A, a, b, a);
    } };
    // 遠級的石環和中級相同，只封岩壁
    if (level === 2) { strip(line.slice(top.length - 1)); continue; }
    strip(line);
    strip(profile.map(([r, y, kind, hue]) => { const [x, z] = polar(t, r - (y > -70 ? max(0, r - 1498) * notch(t) : 0)); return [{ p:[x, y, z], c:HUE[hue], k:floor(kind), u:[plan.arc(t), y] , n:y < -64 ? [0, -1, 0] : n0 }, y < -64 ? 0 : -6, y < -64 ? 9 : y > -24 ? -3 : 0]; }));
  }
  // 扶壁和拱窗，每 1.25 度一組
  for (let i = 0; i < 4; i++) {
    const t = t0 + (t1 - t0) * (i + .5) / 4, q = notch(t); if (q > .01 || abs(plan.arc(t)) < 26) continue;
    if (!fine && i % 2) continue;
    const [ox, oz] = [sin(t), -cos(t)], at = (r, y, w) => [ox * r + oz * w, y, oz * r - ox * w], W = fine ? 2.6 : 4;
    const block = (stages, w, hue, kind) => { for (let k = 1; k < stages.length; k++) { const [r0, y0] = stages[k - 1], [r1, y1] = stages[k]; s.quad(at(r1, y1, -w), at(r1, y1, w), at(r0, y0, w), at(r0, y0, -w), HUE[hue], kind); for (const e of [1, -1]) { const p = [at(1522, y1, e * w), at(r1, y1, e * w), at(r0, y0, e * w), at(1522, y0, e * w)]; s.quad(...(e > 0 ? p.reverse() : p), HUE[hue], kind); } } };
    block(fine ? [[1533.6, -34], [1538, -36.5], [1537.4, -47], [1534.6, -49], [1534, -60], [1527, -66.5]] : level === 1 ? [[1533.6, -34], [1538, -36.5], [1534, -59], [1527, -66.5]] : [[1533.6, -34], [1538, -36.5], [1531, -63]], W, 'stone', MASON);
    if (!fine) continue;
    block([[1531.6, -25.9], [1533.4, -26.4], [1533.4, -30.8], [1531.6, -31.3]], 1.2, 'brass', METAL);
    // 環頂的小塔和兩側的拱窗
    const cap = [[1534.6, -21.7], [1534.6, -17.8], [1533.2, -16.6]];
    for (const [r0, r1, y0, y1, w] of [[1529.8, 1534.8, -23.4, -18.4, 2.4], [1530.6, 1534, -18.4, -16.2, 1.6]]) { const A = at(r1, y0, -w), B = at(r1, y0, w), C = at(r1, y1, w), D = at(r1, y1, -w), E = at(r0, y0, -w), F = at(r0, y0, w), G = at(r0, y1, w), H = at(r0, y1, -w); s.quad(A, B, C, D, HUE.stone, MASON); s.quad(F, E, H, G, HUE.stone, MASON); s.quad(B, F, G, C, HUE.stone, MASON); s.quad(E, A, D, H, HUE.stone, MASON); s.quad(D, C, G, H, HUE.pale, MASON); }
    for (const e of [-1, 1]) for (const o of [6.4, 12.2]) {
      const w0 = e * o, top = -41, low = -53, half = 1.7, rr = y => 1530 + (y + 36) * (2.5 / 22) + .22, seg = 6, arch = Array.from({ length:seg + 1 }, (_, k) => { const b = PI * k / seg; return [half * cos(b), top + half * 1.25 * sin(b)]; }), frame = arch.map(([x, y]) => [x * 1.32, top + (y - top) * 1.24]);
      const P = ([x, y], d = 0) => at(rr(y) + d, y, w0 + x), lit = (n * 7 + i * 3 + (o > 7 ? 1 : 0) + e) % 3 === 0 ? 1 : 0;
      s.quad(P([-half, low]), P([half, low]), P([half, top]), P([-half, top]), HUE[lit ? 'pane' : 'void'], METAL, lit * .55);
      for (let k = 0; k < seg; k++) { s.quad(P(arch[k]), P(arch[k + 1]), P([0, top]), P([0, top]), HUE[lit ? 'pane' : 'void'], METAL, lit * .55); s.quad(P(frame[k], .5), P(frame[k + 1], .5), P(arch[k + 1], .5), P(arch[k], .5), HUE.pale, MASON); }
      for (const h of [-1, 1]) { const p = [P([h * half, low], .5), P([h * half * 1.32, low], .5), P([h * half * 1.32, top], .5), P([h * half, top], .5)]; s.quad(...(h > 0 ? p : p.reverse()), HUE.pale, MASON); }
      s.quad(P([-half * 1.5, low - .7], .8), P([half * 1.5, low - .7], .8), P([half * 1.5, low], .8), P([-half * 1.5, low], .8), HUE.pale, MASON);
    }
  }
  // ---- 河口兩側的石墩
  for (const e of [-1, 1]) { const a = 3 + e * 23.5, t = plan.T0 + a / 1500; if (t < t0 || t >= t1) continue; tower(s, t, fine); }
  return s.geometry();
}
// 夾着瀑布的石墩，頂上有燈室
function tower(s, t, fine) {
  const n = fine ? 12 : 8, cx = sin(t) * 1522, cz = -cos(t) * 1522, rows = [[9, -84], [9, -62], [10.4, -60], [10.4, -57], [8.4, -55], [7.8, -27], [9.2, -25.4], [9.2, -22.6], [6.4, -21.4], [6, -9], [7.2, -7.8], [7.2, -6], [4.6, -5.2], [4.6, 5.2], [6, 5.8], [5.6, 7], [2.4, 11.6], [.5, 13.6], [.05, 17.6]];
  lathe(s, rows, n, cx, cz, t, j => j === 1 || j === 5 ? ['stone2', MASON, 0] : j === 13 ? ['glass', METAL, .5] : j >= 15 ? ['dark', METAL, 0] : j === 2 || j === 3 || j === 6 || j === 7 ? ['metal', METAL, 0] : ['stone', MASON, 0]);
  if (!fine) return;
  // 燈室的窗框
  for (const y of [-1.9, 1.6]) lathe(s, [[4.74, y], [4.74, y + .3]], n, cx, cz, t, () => ['dark', METAL, 0]);
  for (let i = 0; i < n * 2; i++) { const a = t + TAU * i / n / 2, r = i % 2 ? 4.74 * cos(PI / n) : 4.74, w = i % 2 ? .07 : .15, ox = sin(a), oz = -cos(a), P = (y, e) => [cx + ox * r + oz * w * e, y, cz + oz * r - ox * w * e]; s.quad(P(-5.2, -1), P(-5.2, 1), P(5.2, 1), P(5.2, -1), HUE.dark, METAL); }
}
function lathe(s, rows, n, cx, cz, turn, look, facet = 1) {
  for (let j = 1; j < rows.length; j++) {
    const [r0, y0] = rows[j - 1], [r1, y1] = rows[j], [hue, kind, glow] = look(j), dr = r1 - r0, dy = y1 - y0, l = hypot(dr, dy) || 1;
    for (let i = 0; i < n; i++) {
      const a = turn + TAU * i / n, b = turn + TAU * (i + 1) / n, P = (t, r, y) => [cx + sin(t) * r, y, cz - cos(t) * r], N = t => [sin(t) * dy / l, -dr / l, -cos(t) * dy / l], m = N((a + b) / 2), na = facet ? m : N(a), nb = facet ? m : N(b), R = max(r0, r1), u0 = (a - turn) * R, u1 = (b - turn) * R, side = abs(dy) >= abs(dr), v0 = side ? y0 : r0, v1 = side ? y1 : r1, h = HUE[hue];
      s.tri(P(a, r0, y0), P(a, r1, y1), P(b, r1, y1), na, na, nb, h, h, h, kind, glow, [u0, v0], [u0, v1], [u1, v1]);
      s.tri(P(a, r0, y0), P(b, r1, y1), P(b, r0, y0), na, nb, nb, h, h, h, kind, glow, [u0, v0], [u1, v1], [u1, v0]);
    }
  }
}

function pillar(t, fine) {
  const s = sink(), cx = sin(t) * PILLAR_R, cz = -cos(t) * PILLAR_R, inward = t + PI;
  const rows = [[6, -96], [15, -86], [24, -70], [31, -58], [36, -52], [36, -47], [33.5, -45], [33.5, -27], [36.5, -25], [36.5, -21], [32.5, -19], [32, -6], [34, -4.6], [34, -2.2], [30, -.8], [28.4, 7], [29.6, 8.2], [29.6, 9.8], [24.6, 12], [21.6, 17], [20.6, 32], [22.2, 32.8], [22.2, 36.2], [20.2, 37], [19.3, 61], [21, 61.8], [21, 65], [19, 65.8], [18.6, 83], [20.2, 84.4], [20.2, 86.6], [23, 91.6], [28.5, 96], [33, 97.6], [33, 100.6], [31, 101.6], [31, 104], [24, 105], [.1, 105.4]];
  const metal = new Set([5, 9, 13, 17, 21, 22, 25, 26, 30, 34, 36]), light = new Set([32, 33]);
  const use = fine ? rows : rows.filter((_, j) => ![0, 1, 6, 10, 12, 15, 16, 21, 25, 29, 35, 38].includes(j)), index = fine ? null : rows.map((r, j) => j).filter(j => ![0, 1, 6, 10, 12, 15, 16, 21, 25, 29, 35, 38].includes(j));
  lathe(s, use, fine ? 36 : 10, cx, cz, inward, j => { const k = fine ? j : index[j]; return metal.has(k) ? [k === 22 || k === 26 ? 'brass' : 'metal', METAL, 0] : [light.has(k) ? 'pale' : k < 12 ? 'stone2' : 'stone', MASON, 0]; }, 0);
  const at = (b, r, y, w) => { const ox = sin(b), oz = -cos(b); return [cx + ox * r + oz * w, y, cz + oz * r - ox * w]; };
  // 十二道肋，由柱身伸到柱頭，承托上層
  const count = fine ? 12 : 6;
  for (let i = 0; i < count; i++) {
    const b = inward + TAU * (i + .5) / 12 * (12 / count), w = fine ? 1.25 : 1.9, path = fine ? [[27.4, 11.5], [24.6, 18], [23, 30], [22.8, 48], [21.6, 66], [21.2, 78], [23.2, 86], [28, 92], [35.5, 97.4], [37, 100.8]] : [[27.4, 11.5], [23, 30], [21.2, 78], [28, 92], [37, 100.8]];
    for (let k = 1; k < path.length; k++) { const [r0, y0] = path[k - 1], [r1, y1] = path[k]; s.quad(at(b, r0, y0, -w), at(b, r0, y0, w), at(b, r1, y1, w), at(b, r1, y1, -w), HUE.metal, METAL); for (const e of [1, -1]) { const p = [at(b, r0, y0, e * w), at(b, r0 - 8, y0, e * w), at(b, r1 - 8, y1, e * w), at(b, r1, y1, e * w)]; s.quad(...(e > 0 ? p : p.reverse()), HUE.dark, METAL); } }
  }
  if (fine) {
    // 肋間的長窗
    for (let i = 0; i < 12; i++) { const b = inward + TAU * i / 12; for (const [y0, y1, r] of [[41, 57, 20.25], [69, 80, 19.1], [20, 29, 21.6]]) { if (!i && y0 === 20) continue;
      const lit = (i * 5 + y0) % 3 ? .6 : 0, w = .95; s.quad(at(b, r + .28, y0, -w), at(b, r + .28, y0, w), at(b, r + .02, y1, w), at(b, r + .02, y1, -w), HUE[lit ? 'pane' : 'void'], METAL, lit);
      s.quad(at(b, r + .02, y1, -w), at(b, r + .02, y1, w), at(b, r, y1 + 1.8, 0), at(b, r, y1 + 1.8, 0), HUE[lit ? 'pane' : 'void'], METAL, lit);
      for (const e of [1, -1]) { const p = [at(b, r + .7, y0 - .6, e * w), at(b, r + .7, y0 - .6, e * (w + .55)), at(b, r + .45, y1 + .4, e * (w + .55)), at(b, r + .45, y1 + .4, e * w)], q = [at(b, r + .45, y1 + .4, e * w), at(b, r + .45, y1 + .4, e * (w + .55)), at(b, r + .4, y1 + 2.8, 0), at(b, r + .4, y1 + 2.1, 0)]; s.quad(...(e > 0 ? p : p.reverse()), HUE.pale, MASON); s.quad(...(e > 0 ? q : q.reverse()), HUE.pale, MASON); }
      s.quad(at(b, r + 1, y0 - 1.1, -w - .8), at(b, r + 1, y0 - 1.1, w + .8), at(b, r + 1, y0 - .5, w + .8), at(b, r + 1, y0 - .5, -w - .8), HUE.pale, MASON); } }
    // 石環到巨柱之間的小拱窗
    for (let i = 0; i < 18; i++) { const b = t + (i - 8.5) / 18 * PI * 1.1; s.quad(at(b, 33.75, -41, -1.1), at(b, 33.75, -41, 1.1), at(b, 33.75, -33, 1.1), at(b, 33.75, -33, -1.1), HUE[i % 3 ? 'void' : 'pane'], METAL, i % 3 ? 0 : .5); s.quad(at(b, 33.75, -33, -1.1), at(b, 33.75, -33, 1.1), at(b, 33.75, -31.2, 0), at(b, 33.75, -31.2, 0), HUE[i % 3 ? 'void' : 'pane'], METAL, i % 3 ? 0 : .5); }
  }
  // 由地面通往柱門的石堤
  const H = 12, box = (r0, r1, y0, y1, w, hue, kind = MASON) => { const a = [at(inward, r1, y0, -w), at(inward, r1, y0, w), at(inward, r1, y1, w), at(inward, r1, y1, -w)], c = [at(inward, r0, y0, -w), at(inward, r0, y0, w), at(inward, r0, y1, w), at(inward, r0, y1, -w)]; s.quad(...a, HUE[hue], kind); s.quad(a[1], c[1], c[2], a[2], HUE[hue], kind); s.quad(c[0], a[0], a[3], c[3], HUE[hue], kind); s.quad(a[3], a[2], c[2], c[3], HUE[hue], kind); };
  box(26, 66, -26, 1.1, H, 'stone'); box(26, 67, 1.1, 1.5, H + .5, 'pale');
  for (const e of [1, -1]) { const o = b => at(inward, b[0], b[1], b[2] + e * (H - .5)), w = .5, r0 = 28, r1 = 67.4, y0 = 1.5, y1 = 2.7; s.quad(o([r1, y0, -w]), o([r1, y0, w]), o([r1, y1, w]), o([r1, y1, -w]), HUE.stone, MASON); s.quad(o([r1, y0, w]), o([r0, y0, w]), o([r0, y1, w]), o([r1, y1, w]), HUE.stone, MASON); s.quad(o([r0, y0, -w]), o([r1, y0, -w]), o([r1, y1, -w]), o([r0, y1, -w]), HUE.stone, MASON); s.quad(o([r1, y1, -w]), o([r1, y1, w]), o([r0, y1, w]), o([r0, y1, -w]), HUE.pale, MASON); }
  if (fine) {
    // 緊閉的鐵門
    const D = 31, w = 5, top = 11, seg = 10, P = (x, y, d = 0) => at(inward, D + d, y, x), arc = k => { const b = PI * k / seg; return [w * cos(b), top + w * 1.15 * sin(b)]; };
    box(20, D - .1, 1.5, 19.5, 8.2, 'stone2'); s.quad(P(-w, 1.5), P(w, 1.5), P(w, top), P(-w, top), HUE.dark, METAL);
    for (let k = 0; k < seg; k++) { const a = arc(k), b = arc(k + 1), g = v => [v[0] * 1.24, top + (v[1] - top) * 1.2]; s.quad(P(...a), P(...b), P(0, top), P(0, top), HUE.dark, METAL); s.quad(P(...g(a), .7), P(...g(b), .7), P(...b, .7), P(...a, .7), HUE.pale, MASON); s.quad(P(...a, .7), P(...b, .7), P(...b), P(...a), HUE.stone, MASON); }
    for (const e of [1, -1]) { const p = [P(e * w, 1.5, .7), P(e * w * 1.24, 1.5, .7), P(e * w * 1.24, top, .7), P(e * w, top, .7)], q = [P(e * w, 1.5), P(e * w, 1.5, .7), P(e * w, top, .7), P(e * w, top)]; s.quad(...(e > 0 ? p : p.reverse()), HUE.pale, MASON); s.quad(...(e > 0 ? q : q.reverse()), HUE.stone, MASON); }
    for (const y of [3.4, 7, 10.6]) s.quad(P(-w, y - .28, .18), P(w, y - .28, .18), P(w, y + .28, .18), P(-w, y + .28, .18), HUE.brass, METAL);
    s.quad(P(-.13, 1.5, .24), P(.13, 1.5, .24), P(.13, 16.4, .24), P(-.13, 16.4, .24), HUE.brass, METAL);
    for (let k = 0; k < 16; k++) { const a = TAU * k / 16, b = TAU * (k + 1) / 16, r0 = 1.5, r1 = 2.1, y = 8.8; s.quad(P(r1 * cos(a), y + r1 * sin(a), .32), P(r1 * cos(b), y + r1 * sin(b), .32), P(r0 * cos(b), y + r0 * sin(b), .32), P(r0 * cos(a), y + r0 * sin(a), .32), HUE.brass, METAL); s.quad(P(.7 * cos(a), y + .7 * sin(a), .32), P(.7 * cos(b), y + .7 * sin(b), .32), P(0, y, .32), P(0, y, .32), HUE.pane, METAL, .9); }
    for (const e of [1, -1]) { const o = 7.3 * e; for (let k = 0; k < 6; k++) { const a = TAU * k / 6, b = TAU * (k + 1) / 6, q = (v, r, y) => P(o + r * sin(v), y, 1.1 + r * cos(v)); s.quad(q(a, .5, 5), q(b, .5, 5), q(b, .62, 6.5), q(a, .62, 6.5), HUE.pane, METAL, .95); s.quad(q(a, .8, 6.5), q(b, .8, 6.5), q(b, .02, 7.5), q(a, .02, 7.5), HUE.dark, METAL); } }
  }
  return s.geometry();
}

function skin(kit, ground, plan) {
  const m = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.9, metalness:0 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { rimNoise:ground.uniforms.gr_Noise, rimLamp:kit.lamp, rimDay:kit.daylight });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 info; varying vec2 rimInfo, rimUv; varying vec3 rimAt, rimUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nrimInfo=info; rimUv=uv; rimAt=position; rimUp=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 rimInfo, rimUv; varying vec3 rimAt, rimUp; uniform sampler2D rimNoise; uniform float rimLamp; uniform vec3 rimDay; float rimShine,rimLit;' + RELIEF).replace('#include <color_fragment>', `#include <color_fragment>
      {
        float kind=rimInfo.x, eye=length(vViewPosition), close=1.-smoothstep(60.,260.,eye); rimShine=0.; rimLit=0.;
        vec4 wide=texture2D(rimNoise,rimUv/310.), fine=texture2D(rimNoise,rimUv/47.);
        if(kind<-.5){
          // 草坡：按高低雜訊由草過渡到碎石和岩面
          float clod=texture2D(rimNoise,rimAt.xz/61.).r, grit=texture2D(rimNoise,rimAt.xz/17.+.3).a, blade=texture2D(rimNoise,rimAt.xz/vec2(3.1,5.3)).r*.5+texture2D(rimNoise,rimAt.zx/vec2(2.3,6.1)).g*.5; blade=mix(.5,blade,1.-smoothstep(18.,70.,eye));
          float bare=smoothstep(.50,.72,-kind-1.+(clod-.5)*.34+(grit-.5)*.22+(1.-smoothstep(.70,.92,rimUp.y))*.4);
          vec3 stone=vec3(.47,.41,.31)*(.72+.42*grit)*(.86+.28*clod); diffuseColor.rgb=mix(diffuseColor.rgb*(.78+.26*clod)*(.70+.6*blade),stone,bare);
        }
        else if(kind<1.5){
          // 岩層：橫向色帶、直向裂隙，朝上的面長草
          float steep=1.-smoothstep(.5,.85,rimUp.y), bend=wide.r*6., band=texture2D(rimNoise,vec2(rimUv.x/900.,(rimUv.y+bend)/62.)).g, stain=texture2D(rimNoise,vec2(rimUv.x/95.,rimUv.y/210.)).b, grit=texture2D(rimNoise,rimAt.xz/11.+rimAt.y/13.).a;
          // 岩層厚薄不一，層間有內凹的陰線。線條隨岩層彎曲，部分地方斷開
          float lie=(rimAt.y+bend*.75+.22*fine.r)/2.7, row=floor(lie), own=fract(sin(row*12.9)*437.5), at=fract(lie), thin=fwidth(lie), seam=(1.-smoothstep(.0,.16+.14*own+thin,at))*smoothstep(.30,.55,fine.g+.25*own)*(1.-smoothstep(.10,.35,thin));
          diffuseColor.rgb*=mix(.80+.36*grit,(.80+.34*band+.24*own+.10*stain)*(1.-.34*seam),steep);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.10,.94,.76),steep*.6*smoothstep(.45,.75,own*.6+wide.b*.5));
          float moss=smoothstep(.55,.85,rimUp.y)*smoothstep(.42,.62,fine.g)*smoothstep(-14.,-1.,rimAt.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.27,.07)*(.7+.6*grit),moss*.8);
        } else if(kind<2.5){
          // 遠級的石環：拱窗改由著色器畫，位置與近級相同
          if(kind>2.1){ float bay=mod(rimUv.x+${(plan.T0 * 1500).toFixed(2)},${(TAU * 1500 / 288).toFixed(4)}), off=abs(bay-${(TAU * 750 / 288).toFixed(4)}), x=min(abs(off-6.4),abs(off-12.2)), y=rimUv.y; float hole=step(-53.,y)*step(y,-41.+2.1*sqrt(max(0.,1.-x*x/2.9)))*step(x,1.7); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.033,.044),hole); rimLit=hole*.55*step(.66,fract(sin(floor((rimUv.x+${(plan.T0 * 1500).toFixed(2)})/9.)*12.9)*437.5)); }
          // 石砌：每層 1.6 公尺，錯縫
          vec2 q=rimUv/vec2(3.6,1.6); float row=floor(q.y); q.x+=.5*mod(row,2.)+.13*sin(row*2.3); vec2 cell=floor(q), f=abs(fract(q)-.5)*vec2(3.6,1.6), w=fwidth(rimUv)*.7+.03;
          float seam=max(smoothstep(1.8-.09-w.x,1.8-.03,f.x),smoothstep(.8-.09-w.y,.8-.03,f.y))*close;
          float own=fract(sin(dot(cell,vec2(12.9,78.2)))*437.5);
          diffuseColor.rgb*=(.80+.34*wide.b)*mix(1.,.86+.26*own,close)*(1.-.34*seam)*(.88+.24*texture2D(rimNoise,rimUv/9.).a);
          float run=texture2D(rimNoise,rimUv/vec2(26.,260.)).r; diffuseColor.rgb*=1.-.20*smoothstep(.45,.85,run)*(1.-smoothstep(.4,.8,abs(rimUp.y)));
        } else {
          // 金屬板和鉚釘
          vec2 q=rimUv/vec2(5.,3.2), f=abs(fract(q)-.5)*vec2(5.,3.2); float seam=max(smoothstep(2.40,2.47,f.x),smoothstep(1.50,1.57,f.y))*close; vec2 rv=abs(fract(rimUv/vec2(.72,3.2)+vec2(0.,.09))-.5)*vec2(.72,3.2); float rivet=(1.-smoothstep(.05,.09,length(rv)))*(1.-smoothstep(20.,60.,eye));
          diffuseColor.rgb*=(.84+.3*wide.g)*(1.-.4*seam)*(1.+.25*rivet)*(.9+.2*fine.a); float rust=smoothstep(.55,.8,texture2D(rimNoise,rimUv/vec2(19.,150.)).b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.12,.07),rust*.35*(1.-rimInfo.y)); rimShine=1.-rust;
        }
      }`).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      if(rimInfo.x>.5&&rimInfo.x<1.5){
        // 近看的岩面：v 沿剖面量度，凸出的岩架和直壁都不會把紋理拉長
        float eye=length(vViewPosition), close=1.-smoothstep(60.,150.,eye);
        if(close>0.){
          float r=length(rimAt.xz); vec2 q=vec2(rimUv.x,rimAt.y-.8*(r-1500.)); vec3 out1=vec3(rimAt.x,0.,rimAt.z)/r, h=cliffRelief(q,max(length(fwidth(q)),eye*.0006));
          vec3 n=normalize(normalize(rimUp)-(vec3(-out1.z,0.,out1.x)*h.y+normalize(mix(vec3(0.,1.,0.),-out1,smoothstep(.3,.8,rimUp.y)))*h.z)*.85*close);
          diffuseColor.rgb*=mix(1.,clamp(1.+2.1*h.x,.55,1.28),close);
          normal=normalize((viewMatrix*vec4(n,0.)).xyz);
        }
      }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.52,rimShine);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance+=max(rimInfo.y,rimLit)*rimLamp*vec3(1.75,.80,.24);
        // 雲海由下方反射的天光
        totalEmissiveRadiance+=diffuseColor.rgb*rimDay*vec3(.13,.15,.18)*(1.-smoothstep(-.4,.6,rimUp.y))*(1.-smoothstep(-20.,20.,rimAt.y)*.5);`);
  };
  m.customProgramCacheKey = () => 'rim-body-3';
  return m;
}

export async function buildBody(kit, plan) {
  const ground = useGround(kit), pieces = [], rest = () => new Promise(done => setTimeout(done)); let clock = performance.now();
  for (let n = 0; n < PARTS + PILLARS.length; n++) {
    const t = n < PARTS ? (n + .5) / PARTS * TAU : PILLARS[n - PARTS], r = n < PARTS ? 1500 : PILLAR_R, [x, z] = polar(t, r);
    pieces.push({ x, z, pillar:n >= PARTS, level:1, shapes:n < PARTS ? [0, 1, 2].map(l => sector(kit, plan, ground, n, l)) : [1, 0].map(f => pillar(t, f)) });
    if (performance.now() - clock > 14) { await rest(); clock = performance.now(); }
  }
  const mesh = new THREE.BatchedMesh(pieces.length, pieces.reduce((n, p) => n + p.shapes.reduce((m, g) => m + g.attributes.position.count, 0), 0), 0, skin(kit, ground, plan)), place = new THREE.Matrix4(), triangles = [0, 0, 0];
  for (const p of pieces) { p.ids = p.shapes.map((g, k) => { triangles[k] += g.attributes.position.count / 3; return mesh.addGeometry(g); }); p.id = mesh.addInstance(p.ids[1]); p.far = p.pillar ? [420] : [210, 700]; mesh.setMatrixAt(p.id, place); for (const g of p.shapes) g.dispose(); delete p.shapes; }
  mesh.name = 'rim-body'; mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  return { mesh, triangles, update(camera, k) {
    const q = camera.position;
    for (const p of pieces) { const d = hypot(p.x - q.x, p.z - q.z, q.y), want = p.far.findLastIndex((f, l) => d > f * k * (p.level > l ? 1 : 1.05)) + 1; if (want !== p.level) { p.level = want; mesh.setGeometryIdAt(p.id, p.ids[want]); } }
  } };
}
