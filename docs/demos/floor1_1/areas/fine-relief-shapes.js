// 浮雕圖集的版面、原件，以及使用圖集的輕量方塊。這個檔不碰 DOM、不用 three，可在背景執行緒裡跑。
//
// 原件是一塊與精細版相同造法的石或木：倒角、起伏、缺角都是真幾何。
// fine-relief.js 由正面拍下原件，存成法線、遮蔽、邊緣、凹陷和色調。
// 輕量方塊每面只有兩個三角形，外形和尺寸不變，像素端按九宮格由圖集讀回倒角和起伏。
const floor = Math.floor, min = Math.min, max = Math.max, abs = Math.abs, hypot = Math.hypot;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
function n3(x, y, z) {
  const X = floor(x), Y = floor(y), Z = floor(z); x -= X; y -= Y; z -= Z; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(X, Y, Z), h3(X + 1, Y, Z), x), l(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), x), y), l(l(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), x), l(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), x), y), z);
}
export const FACES = [[0, 1, 2, 1], [1, 0, 2, -1], [1, 2, 0, 1], [2, 1, 0, -1], [2, 0, 1, 1], [0, 2, 1, -1]], NAMES = ['+z', '-z', '+x', '-x', '+y', '-y'];

// ---- 原件 ----
// kind 0 石，1 木。a 長短邊比例，short 短邊公尺，ppm 每公尺像素，rim 九宮格的邊寬（以倒角為單位）
export const KINDS = [
  { short:.28, b:.034, s:[.085, .085, .085], r:.017, f:5, chip:4, cut:.036, ppm:560, rim:3.4, ratios:[1.05, 1.5, 2.1, 3, 5], copies:5 },
  { short:.13, b:.022, s:[.16, .08, .08], r:.010, f:3, chip:2, cut:.026, ppm:640, rim:4.4, ratios:[1.2, 3, 8, 18], copies:3 },
];
export const SIZE = [2048, 1536], GAP = 6;
export const MASTERS = KINDS.flatMap((K, kind) => K.ratios.flatMap((a, k) => [...Array(K.copies)].map((_, i) => ({ kind, ratio:a, w:a * K.short, h:K.short, seed:kind * 500 + k * 40 + i + 3, pw:Math.round(a * K.short * K.ppm), ph:Math.round(K.short * K.ppm) }))));
{ let x = 0, y = 0, row = 0; for (const m of [...MASTERS].sort((p, q) => q.ph - p.ph || q.pw - p.pw)) { if (x + m.pw + GAP * 2 > SIZE[0]) { x = 0; y += row; row = 0; } m.x = x + GAP; m.y = y + GAP; x += m.pw + GAP * 2; row = max(row, m.ph + GAP * 2); } if (y + row > SIZE[1]) throw new Error('浮雕圖集放不下 ' + (y + row)); MASTERS.used = y + row; }
MASTERS.forEach((m, i) => { m.id = i; });
const first = KINDS.map((_, k) => KINDS.slice(0, k).reduce((n, K) => n + K.ratios.length * K.copies, 0));

// 原件的網格：分段和精細版相同，所以拍出來不會比精細版更銳利
export function solid(m) {
  const K = KINDS[m.kind], { b, r:amp, f } = K, S = [m.w, m.h, .2], half = S.map(v => v / 2), R = rng(m.seed * 7919 | 0), so = m.seed * 3.71 % 97, pos = [], edge = [], idx = [], cuts = [], q = [0, 0, 0];
  const lines = S.map((L, i) => { const n = max(1, Math.round((L - 2 * b) / K.s[i])), a = [-L / 2]; for (let k = 0; k <= n; k++) a.push(-L / 2 + b + (L - 2 * b) * k / n); a.push(L / 2); return a; });
  for (let k = 0; k < K.chip; k++) { const e = floor(R() * 4), g = [R() < .5 ? -1 : 1, R() < .5 ? -1 : 1], n = [g[0] * (e === 1 ? .12 : .5 + R() * .6), g[1] * (e === 2 ? .12 : .5 + R() * .6), .35 + R() * .8], l = hypot(...n); n.forEach((v, i) => n[i] = v / l); cuts.push([...n, abs(n[0]) * half[0] + abs(n[1]) * half[1] + abs(n[2]) * half[2] - K.cut * (.6 + R() * .9)]); }
  FACES.forEach(([a, c, n, sg], face) => { if (face === 1) return;
    const A = lines[a], C = lines[c], base = pos.length / 3, W = A.length;
    for (let j = 0; j < C.length; j++) for (let i = 0; i < W; i++) {
      const p = [0, 0, 0], v = [0, 0, 0]; p[a] = A[i]; p[c] = C[j]; p[n] = sg * half[n]; for (let k = 0; k < 3; k++) { q[k] = min(half[k] - b, max(b - half[k], p[k])); v[k] = p[k] - q[k]; }
      const l = hypot(...v) || 1, push = (n3(p[0] * f + so, p[1] * f + so * 2, p[2] * f + 5) + n3(p[0] * f * 2.7 + so, p[1] * f * 2.7, p[2] * f * 2.7) * .5 - .75) * amp * 2;
      for (let k = 0; k < 3; k++) p[k] = q[k] + v[k] / l * (b + push);
      for (const t of cuts) { const over = p[0] * t[0] + p[1] * t[1] + p[2] * t[2] - t[3]; if (over > 0) for (let k = 0; k < 3; k++) p[k] -= t[k] * over; }
      pos.push(...p); edge.push(i === 0 || j === 0 || i === W - 1 || j === C.length - 1 ? 1 : i === 1 || j === 1 || i === W - 2 || j === C.length - 2 ? .55 : 0);
    }
    for (let j = 0; j < C.length - 1; j++) for (let i = 0; i < W - 1; i++) { const k = base + j * W + i; idx.push(k, k + 1, k + W + 1, k, k + W + 1, k + W); }
  });
  return weld({ pos, edge, idx });
}
// 同一位置的頂點共用法線
export function weld(p) {
  const { pos, idx } = p, map = new Map(), id = new Int32Array(pos.length / 3), acc = [];
  for (let i = 0; i < id.length; i++) { const k = Math.round(pos[i * 3] * 2e4) + '_' + Math.round(pos[i * 3 + 1] * 2e4) + '_' + Math.round(pos[i * 3 + 2] * 2e4); let j = map.get(k); if (j === undefined) { j = acc.length; map.set(k, j); acc.push(0, 0, 0); } id[i] = j; }
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) acc[id[idx[t + k]] + q] += n[q]; }
  p.nor = new Float32Array(pos.length); for (let i = 0; i < id.length; i++) { const j = id[i], l = hypot(acc[j], acc[j + 1], acc[j + 2]) || 1; for (let q = 0; q < 3; q++) p.nor[i * 3 + q] = acc[j + q] / l; }
  return p;
}

// ---- 使用圖集的方塊 ----
// 參數與精細版的 block(w, h, d, o) 相同，另加 wood:true（讀木料原件）和 real:true（外輪廓上的件，保留真倒角和缺角；rough 為分段公尺，起伏和缺角的位置與精細版相同），plain:true（有 warp 也不分段，遠級用）。
// 傳回 { pos, nor, uv, edge, idx, rel }。rel 每頂點四個數：沿長邊、短邊的位置，半長加原件編號，半短；以倒角為單位。
// nor 是整個面的方向（real 的件例外），倒角的方向由圖集讀回。
export function lightBlock(w, h, d, o = {}) {
  const S = [w, h, d], half = S.map(v => v / 2), b = min(o.b ?? .03, w * .45, h * .45, d * .45), seed = o.seed ?? 1, R = rng(seed * 7919 | 0), Q = rng(seed * 311 + 5), kind = o.wood ? 1 : 0, K = KINDS[kind], real = !!o.real, inset = real ? 0 : b * .12;
  const pos = [], nor = [], uv = [], edge = [], idx = [], rel = [], us = o.uv ?? 1.3, cuts = [], q = [0, 0, 0];
  for (let k = 0; k < (o.chip ?? 0); k++) { const e = floor(R() * 4), g = [R() < .5 ? -1 : 1, R() < .5 ? -1 : 1], n = [g[0] * (e === 1 ? .12 : .5 + R() * .6), g[1] * (e === 2 ? .12 : .5 + R() * .6), .35 + R() * .8], l = hypot(...n); n.forEach((v, i) => n[i] = v / l); cuts.push([...n, abs(n[0]) * half[0] + abs(n[1]) * half[1] + abs(n[2]) * half[2] - (o.cut ?? .05) * (.6 + R() * .9)]); }
  const uo = R() * 9, vo = R() * 9, amp = o.r ?? 0, f = o.f ?? 5, so = seed * 3.71 % 97;
  // 只有會彎的方向才分段
  const parts = S.map((L, i) => { if (!o.warp || o.plain) return real && o.rough ? max(1, Math.round(L / o.rough)) : 1; const at = t => { const p = [0, 0, 0]; p[i] = L * (t - .5); o.warp(p); return p; }, A = at(0), B = at(1); let off = 0; for (const t of [.25, .5, .75]) { const p = at(t); off = max(off, hypot(...p.map((v, k) => v - A[k] - (B[k] - A[k]) * t))); } return max(real && o.rough ? Math.round(L / o.rough) : 1, off < .006 ? 1 : min(6, max(2, Math.ceil(Math.sqrt(off / .006))))); });
  if (o.long) parts[0] = max(parts[0], Math.ceil(w / o.long));
  FACES.forEach(([a, c, m, sg], face) => {
    if (o.skip?.includes(NAMES[face])) return;
    const line = k => { const L = S[k], n = parts[k], out = []; if (real) { out.push(-L / 2); for (let i = 0; i <= n; i++) out.push(-L / 2 + b + (L - 2 * b) * i / n); out.push(L / 2); } else for (let i = 0; i <= n; i++) out.push((L - inset * 2) * (i / n - .5)); return out; };
    const A = line(a), C = line(c), W = A.length, base = pos.length / 3, swap = S[c] > S[a], hl = max(S[a], S[c]) / 2 / b, hs = min(S[a], S[c]) / 2 / b, ratio = hl / hs;
    let best = 0; K.ratios.forEach((v, i) => { if (abs(Math.log(v / ratio)) < abs(Math.log(K.ratios[best] / ratio))) best = i; });
    const id = first[kind] + best * K.copies + floor(Q() * K.copies), fx = Q() < .5 ? -1 : 1, fy = Q() < .5 ? -1 : 1, n = [0, 0, 0]; n[m] = sg;
    for (let j = 0; j < C.length; j++) for (let i = 0; i < W; i++) {
      const p = [0, 0, 0]; p[a] = A[i]; p[c] = C[j]; p[m] = sg * (half[m] - inset);
      if (m === 0) uv.push(uo + p[2] * .12 / us, vo + p[1] / us); else uv.push(uo + p[0] / us, vo + (m === 2 ? p[1] : p[2] + h) / us);
      if (real) { const v = [0, 0, 0]; for (let k = 0; k < 3; k++) { q[k] = min(half[k] - b, max(b - half[k], p[k])); v[k] = p[k] - q[k]; } const l = hypot(...v) || 1, push = amp ? (n3(p[0] * f + so, p[1] * f + so * 2, p[2] * f + 5) + n3(p[0] * f * 2.7 + so, p[1] * f * 2.7, p[2] * f * 2.7) * .5 - .75) * amp * 2 : 0; for (let k = 0; k < 3; k++) p[k] = q[k] + v[k] / l * (b + push); for (const t of cuts) { const over = p[0] * t[0] + p[1] * t[1] + p[2] * t[2] - t[3]; if (over > 0) for (let k = 0; k < 3; k++) p[k] -= t[k] * over; } }
      // 面的邊對準原件 45 度轉角的位置，相鄰兩面便接得上
      const g = real ? 1 : 1 / (1 + .29 * b / half[a]), y = real ? 1 : 1 / (1 + .29 * b / half[c]), s = p[a] / b * g, t = p[c] / b * y;
      rel.push((swap ? t : s) * fx, (swap ? s : t) * fy, min(hl, 1000) + id * 1024, hs);
      // 沿曲面轉動面的方向
      const v = [...n]; if (o.warp) { const e = .01, p0 = [...p], pa = [...p], pc = [...p]; pa[a] += e; pc[c] += e; o.warp(p0); o.warp(pa); o.warp(pc); const x = pa.map((q, k) => q - p0[k]), z = pc.map((q, k) => q - p0[k]); v[0] = x[1] * z[2] - x[2] * z[1]; v[1] = x[2] * z[0] - x[0] * z[2]; v[2] = x[0] * z[1] - x[1] * z[0]; const l = hypot(...v) || 1; for (let k = 0; k < 3; k++) v[k] /= l; o.warp(p); }
      pos.push(...p); nor.push(...v); const X = A.length - 1, Y = C.length - 1; edge.push(!real ? 0 : i === 0 || j === 0 || i === X || j === Y ? 1 : i === 1 || j === 1 || i === X - 1 || j === Y - 1 ? .55 : 0);
    }
    for (let j = 0; j < C.length - 1; j++) for (let i = 0; i < W - 1; i++) { const k = base + j * W + i; idx.push(k, k + 1, k + W + 1, k, k + W + 1, k + W); }
  });
  // 真倒角的件自己有法線和磨邊，不讀圖集
  if (real) return { ...weld({ pos, idx }), uv, edge, rel:rel.fill(0) };
  return { pos, nor, uv, edge, idx, rel };
}
