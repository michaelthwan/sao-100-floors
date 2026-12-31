// 達爾哈里地壘的平面和剖面。岩體是三個封閉輪廓，崖面由輪廓向外的距離 D(s, F) 決定。
// s 為沿輪廓的公尺數，F 為由地面到崖頂的比例。模型、植物和碰撞都用同一組函式。
const { sin, cos, PI, hypot, min, max, abs, floor, sqrt, round, sign } = Math;
export const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let h = Math.imul(i + 911, 374761393) ^ Math.imul(j + 353, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
export const noise = (x, y) => { const i = floor(x), j = floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t; };

export const ZC = -300;
// 岩層：[下緣, 上緣, 是否硬岩]。硬岩凸出，軟岩內凹
export const LAYERS = [[0, .13, 1], [.13, .17, 0], [.17, .27, 1], [.27, .29, 0], [.29, .55, 1], [.55, .62, 0], [.62, .71, 1], [.71, .73, 0], [.73, 1, 1]];
export const MOUTH = { half:7.6, spring:7, south:-226, north:-374 };   // 洞口：半寬、拱腳離地高度、兩面崖的 z
// 瀑布：[x, z, 寬]。第一道正對北門大路
export const FALLS = [[-119, -230, 7], [-545, -230, 3.4], [-262, -370, 4.4], [58, -256, 2.2]];

export function planCliffs(kit) {
  const { plan, terrain } = kit, R = plan.radius - 7, ground = kit.height;
  const roadX = line => z => { for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [c, d] = line[i]; if ((b - z) * (d - z) <= 0 && b !== d) return a + (c - a) * (z - b) / (d - b); } return line[0][0]; };
  const main = roadX(plan.roads.main.filter(p => p[1] < -100)), west = roadX(plan.roads.west.filter(p => p[0] < -600 && p[1] < -100));
  const caveX = z => west(min(-140, max(-400, z)));
  const mouthX = side => caveX(side > 0 ? MOUTH.south : MOUTH.north);
  // 洞口四周的崖面平直，讓石砌門面貼合
  const calm = (x, z) => 1 - smooth(15, 27, abs(x - mouthX(z > ZC ? 1 : -1)));

  // ---- 平面輪廓
  const face = (x, side) => ZC + side * (66 + (1 - calm(x, ZC + side)) * (22 * (noise(x / 88 + (side > 0 ? 3 : 41), 5.2) - .5) + 9 * (noise(x / 31 + side * 7, 9.1) - .5)));
  // 山谷半寬：兩端開闊，中段收窄。東壁在 z -262 有一個歇腳的凹處
  const half = (z, side) => { const d = abs(z + 306); return 20 + 23 * smooth(14, 74, d) + 3.5 * (noise(z / 19 + side * 5, 2.2) - .5) * 2 + (side > 0 ? 9 * Math.exp(-(((z + 262) / 10) ** 2)) : 0); };
  const rim = z => sqrt(R * R - z * z);
  const span = (a, b, step, f) => { const n = max(1, round(abs(b - a) / step)); return Array.from({ length:n }, (_, i) => f(a + (b - a) * i / n)); };
  const loop = (x0, x1, left, right) => [...span(x0, x1, 5, x => [x, face(x, 1)]), ...span(ZC + 62, ZC - 62, 5, right), ...span(x1, x0, 5, x => [x, face(x, -1)]), ...span(ZC - 62, ZC + 62, 5, left)];
  const ends = [-rim(ZC) + 8, rim(ZC) - 8];
  const raw = [
    loop(ends[0] + 8, main(-240) - 46, z => [-rim(z), z], z => [main(z) - half(z, -1) - 3, z]),
    loop(main(-240) + 48, 846, z => [main(z) + half(z, 1) + 3, z], z => [850 + 5 * noise(z / 20, 1), z]),
    loop(1016, ends[1] - 8, z => [1010 - 5 * noise(z / 20, 8), z], z => [rim(z), z]),
  ];
  const loops = raw.map((pts, id) => {
    for (let k = 0; k < 5; k++) pts = pts.map((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    // 等距重取，每點帶外法線
    const acc = [0]; for (let i = 0; i < pts.length; i++) { const b = pts[(i + 1) % pts.length]; acc.push(acc[i] + hypot(b[0] - pts[i][0], b[1] - pts[i][1])); }
    const total = acc[pts.length], n = round(total / 2), step = total / n, even = []; let j = 0;
    for (let i = 0; i < n; i++) { const s = i * step; while (acc[j + 1] < s) j++; const t = (s - acc[j]) / (acc[j + 1] - acc[j]), a = pts[j], b = pts[(j + 1) % pts.length]; even.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    const nor = even.map((_, i) => { const a = even[(i + n - 3) % n], b = even[(i + 3) % n], l = hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    // 扶壁：沿崖面的不等寬直柱
    const buts = []; let s = 0, m = 0;
    while (s < total - 4) { const w = min(total - s, 6 + 13 * hash(id * 97 + m, 5) ** 1.4); const end = total - s - w < 6 ? total : s + w; buts.push({ a:s, b:end, out:6.5 * hash(m, id + 17) ** 1.5, top:hash(m, id + 31) < .34 ? 3 + floor(3 * hash(m, 77)) : 9, slip:4.6 * (hash(m, id + 53) - .5) - (hash(m, id + 91) < .1 ? 4 : 0), tone:hash(m, id + 71) }); s = end; m++; }
    return { id, total, n, step, even, nor, buts, falls:[] };
  });
  // 平面上最近的輪廓點，用格網查詢
  const cells = new Map(), key = (i, j) => i * 4096 + j;
  for (const o of loops) o.even.forEach((p, i) => { const k = key(floor(p[0] / 40) + 64, floor(p[1] / 40) + 64); if (!cells.has(k)) cells.set(k, []); cells.get(k).push([o, i]); });
  function nearest(x, z, reach = 2) {
    let best = 1e9, who = null; const u = floor(x / 40) + 64, v = floor(z / 40) + 64;
    for (let i = u - reach; i <= u + reach; i++) for (let j = v - reach; j <= v + reach; j++) for (const c of cells.get(key(i, j)) ?? []) { const p = c[0].even[c[1]], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < best) { best = d; who = c; } }
    return who && { o:who[0], s:who[1] * who[0].step, d:sqrt(best), i:who[1] };
  }
  // 到輪廓的距離，岩體內為正
  function inner(x, z) { const q = nearest(x, z); if (!q) return -99; const p = q.o.even[q.i], n = q.o.nor[q.i]; return (x - p[0]) * n[0] + (z - p[1]) * n[1] < 0 ? q.d : -q.d; }
  for (const [x, z, w] of FALLS) { const q = nearest(x, z); q.o.falls.push({ s:q.s, w }); }

  // ---- 高度。山谷兩側、洞窟和大瀑布兩肩較高
  const crown = (x, c, r) => Math.exp(-(((x - c) / r) ** 2));
  const top = (x, z) => 43 + 9 * noise(x / 120 + 2, z / 90) + 4 * noise(x / 33, z / 33 + 5) + 8 * crown(x, 38, 34) + 6 * crown(x, 150, 30) + 6 * crown(x, -165, 24) + 5 * crown(x, -78, 22) + 5 * crown(x, -690, 40) + 5 * crown(x, 1040, 40) - 3 * smooth(1250, 1440, abs(x));

  const wrap = (o, s) => (s % o.total + o.total) % o.total;
  const mix = (a, b, t) => a + (b - a) * t;
  function line(o, s) {
    s = wrap(o, s) / o.step; const i = floor(s) % o.n, j = (i + 1) % o.n, t = s - floor(s), p = o.even[i], q = o.even[j], n = o.nor[i], m = o.nor[j];
    return [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(n[0], m[0], t), mix(n[1], m[1], t)];
  }
  function but(o, s) { let a = 0, b = o.buts.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (o.buts[m].a <= s) a = m; else b = m - 1; } return o.buts[a]; }
  const fallAt = (o, s) => { let k = 0; for (const f of o.falls) { const d = abs(s - f.s); k = max(k, 1 - smooth(f.w * .5 + .4, f.w * .5 + 5, d)); } return k; };
  // 到崖頂邊緣的距離，頂部之內為正
  function depth(x, z) { const q = nearest(x, z); if (!q) return -99; const d = inner(x, z); return d < -30 ? d : d + out(column(q.o, q.s), 8, .9); }
  // 一根柱的共用量
  const column = (o, s) => {
    s = wrap(o, s); const [x, z, nx, nz] = line(o, s), b = but(o, s), near = calm(x, z) * (abs(nz) > .7 ? 1 : 0), fall = fallAt(o, s), g = ground(x + nx * 10, z + nz * 10);
    const u = min(s - b.a, b.b - s), t = (s - b.a) / (b.b - b.a), rise = smooth(0, 1.3, u), crack = 1 - smooth(0, .9, u);
    const crest = top(x, z) + b.slip * rise * (1 - near) - 6 * fall - 1.6 * crack;
    return { o, s, x, z, nx, nz, b, near, fall, g, t, rise, crack, crest, joint:round(s - b.a < b.b - s ? b.a : b.b), bend:11 * (noise(x / 105 + z / 90, 3.3) - .5), tier:15 * smooth(.50, .60, noise(s / 62 + o.id * 13, 21.4)) * (1 - near) * (1 - fall), pass:abs(nx) > .6 && x > -200 && x < 1100 };
  };
  const layerOf = F => { let k = 0; while (k < LAYERS.length - 1 && F >= LAYERS[k][1]) k++; return k; };
  // 第 k 層、層內比例 f 的外伸距離
  function out(c, k, f) {
    const [a, b, hard] = LAYERS[k], F = a + (b - a) * f, y = F * 48, { s, b:B } = c, id = c.o.id * 19;
    // 每層向內退，有些地方退出寬台
    let back = 0; for (let i = 1; i <= k; i++) back += LAYERS[i][2] ? .7 + 5.2 * smooth(.56, .84, noise(s / 37 + i * 7.7 + id, i * 3.1)) : 0;
    const slim = c.pass ? .5 : 1, tilt = (B.tone - .5) * 5 * (c.t - .5) * smooth(7, 11, B.b - B.a), butt = B.out * c.rise * (k < B.top ? 1 : .12) + tilt * c.rise;
    // 裂隙和軟岩槽時深時淺，岩面才不會像砌出來的格子
    const split = c.crack * 3.2 * smooth(.35, .8, noise(c.joint * 3.7 + id, k * .45)), groove = 1.9 * smooth(.30, .62, noise(s / 44 + id, k * 5.3)) - .35;
    const rough = 3.4 * (noise(s / 7.5 + id, y / 9) - .5) + 1.3 * (noise(s / 2.3, y / 2.6 + id) - .5);
    let d = 7.5 - back - (k > 4 && !c.pass ? c.tier : 0) + 5 * (noise(s / 24 + id, 1.7) - .5) * slim + butt * slim * (1 - .8 * c.fall) + (hard ? .3 * sin(PI * f) : -groove) + rough * (hard ? 1 : .8) - split * (hard ? 1 : .5) - 2.6 * c.fall;
    if (c.near) { const w = c.near * (1 - smooth(.40, .47, F)); d = mix(d, 8 + (hard ? .25 : -.35) + .5 * rough, w); }
    return d;
  }
  const high = (c, F) => c.g - 1.2 + F * (c.crest - c.g + 1.2) + (1 - c.near) * c.bend * sin(PI * F) + (1 - c.near) * c.b.slip * .6 * c.rise * sin(PI * F);
  // 崖面上的一點 [x, y, z]
  const spot = (c, k, f, more = 0) => { const d = out(c, k, f) + more, [a, b] = LAYERS[k]; return [c.x + c.nx * d, high(c, a + (b - a) * f), c.z + c.nz * d]; };
  // 朝樓層外的崖面腳下只有外緣的窄岩架，碎石坡會懸空，所以不堆
  const brink = c => 1 - smooth(1478, 1490, hypot(c.x + c.nx * 17, c.z + c.nz * 17));
  // 崖腳的碎石坡：高度和水平長度
  const talus = c => { const h = brink(c) * (1.2 + 7.5 * smooth(.35, .8, noise(c.s / 26 + c.o.id * 9, 6.1)) + .9 * noise(c.s / 8, 2.2)) * (c.pass ? .42 : 1) * (1 - c.near) * (1 - c.fall); return [h, h * 1.45 + .4]; };
  const APRON = 9;   // 碎石坡靠崖一端的外伸距離
  // 碎石坡在外伸距離 d 處高出地面多少。模型、植物、落石和步行都用這一條剖面
  const scree = (c, d) => { const [h, run] = talus(c); return h < .5 ? 0 : h * max(0, min(1, 1 - (d - APRON + 5) / (run + 5))) ** 1.35; };
  function rise(x, z) { const q = nearest(x, z); if (!q || q.d > 30) return 0; const c = column(q.o, q.s), d = (x - c.x) * c.nx + (z - c.z) * c.nz; return d < 3 ? 0 : scree(c, d); }
  return { loops, line, column, out, high, spot, talus, depth, scree, rise, APRON, nearest, inner, top, layerOf, caveX, mouthX, main, half, noise, ground, wrap, terrain };
}
