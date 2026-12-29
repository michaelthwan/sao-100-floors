// 起始之鎮的麵包店。外牆 8.4 x 6.8 公尺，一樓可以走進去，東側有石階上二樓平台。
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { V, rng, n3, clamp, smooth, fromGeo, mat, bins, parts, PAL } from './fine-parts.js';
// 平面資料：外牆 8.4 x 6.8，厚 .5
const X = 4.2, Z = 3.4, TH = .5, FL = .16, UP = 3.1, EAVE = 5.45, SL = .86, OV = .72;
const HOLES = {
  door:{ u:-1.15, v0:FL - .02, v1:2.62, w:1.36, rise:.68 }, shop:{ u:1.95, v0:1.02, v1:2.55, w:1.9, rise:.34 }, small:{ u:-3.05, v0:1.2, v1:2.2, w:.62, rise:.2 },
  upA:{ u:-2.75, v0:3.78, v1:4.92, w:.86, rise:.12 }, upB:{ u:-.62, v0:3.78, v1:4.92, w:.86, rise:.12 }, balc:{ u:2.0, v0:3.12, v1:5.05, w:1.05, rise:.2 },
};
// 供 fine.js 使用的固定資料。座標都是店內座標，+Z 為正門
export const info = {
  name:'fine-bakery', reach:6,
  room:{ x:0, z:0, w:2 * X, d:2 * Z, y0:0, y1:5.4 },
  lights:[{ x:.5, y:2.3, z:.3, color:'#ffc48a', power:9, distance:5.5 }, { x:-1.35, y:1.1, z:-1.7, color:'#ff9a55', power:4, distance:4 }],
};
// 在背景執行緒中執行。傳回零件箱、燈和碰撞。withRoom 為 false 時不做室內
export function model(level = 1, withRoom = true) {
  const lists = { lamps:[], fires:[], days:[], lanterns:[] }, id = { n:1 }, least = [0, 0, .11, .55][level];
  const B = bins(false, least), I = bins(true, least), P = parts(B, lists, id, level), { sd, frame, wood, bar, tube, block, tile, lathe } = P, R = rng(77);
  B.pane = I.pane; B.stone.both = true;
  const top = z => EAVE + (Z - Math.abs(z)) * SL, H = HOLES;
  const sag = p => { if (p.y > EAVE - .7) { p.y -= .11 * Math.cos(p.x * .33) * smooth(EAVE - .6, EAVE + 3, p.y); p.y += (n3(p.x * .9, 3, p.z * .7) - .5) * .05; } };
  // ---- 四面牆 ----
  const front = frame(0, Z, 0, 1), right = frame(X, 0, 1, 0), back = frame(0, -Z, 0, -1), left = frame(-X, 0, -1, 0);
  const fh = Object.values(H), rh = [{ u:2.15, v0:UP + .08, v1:5.1, w:.98, rise:.2 }, { u:-1.15, v0:3.9, v1:5.0, w:.86, rise:.12 }, { u:0, v0:6.25, v1:6.95, w:.7, rise:.35 }];
  const lh = [{ u:1.5, v0:1.3, v1:2.35, w:.8, rise:.14 }, { u:-1.4, v0:3.8, v1:4.95, w:.86, rise:.12 }, { u:1.4, v0:3.8, v1:4.95, w:.86, rise:.12 }, { u:0, v0:6.25, v1:6.95, w:.7, rise:.35 }], bh = [{ u:-2.5, v0:3.8, v1:4.95, w:.86, rise:.12 }, { u:3.0, v0:3.8, v1:4.95, w:.86, rise:.12 }, { u:-2.6, v0:1.3, v1:2.3, w:.9, rise:.14 }];
  P.wall(front, { core:1, L:2 * X, y0:0, flat:EAVE + .1, top:() => EAVE + .1, holes:fh, seed:3, bias:-.10 });
  P.wall(right, { core:1, step:level === 1 ? .085 : .06, L:2 * Z, y0:0, flat:EAVE, top:u => top(u) - .05, holes:rh, seed:12, bias:-.06 });
  P.wall(back, { core:1, step:level === 1 ? .085 : .06, L:2 * X, y0:0, flat:EAVE + .1, top:() => EAVE + .1, holes:bh, seed:8, bias:-.08 });
  P.wall(left, { core:1, step:level === 1 ? .085 : .06, L:2 * Z, y0:0, flat:EAVE, top:u => top(u) - .05, holes:lh, seed:21, bias:-.08 });
  for (const [F, hs] of [[front, fh], [right, rh], [back, bh], [left, lh]]) for (const h of hs) { const door = h === H.door || h.v0 < 3.3 && h.v0 > 3; P.surround(F, h, { sill:!door, ring:h === H.door ? .36 : h.w > 1.5 ? .32 : .25, real:F === front && h.v0 < 3 ? 1 : undefined, out:h === H.door ? .15 : .1, inn:h.v0 > 3 ? -.12 : .05 }); }
  for (const h of [H.upA, H.upB]) { P.windowIn(front, h); P.shutters(front, h, { open:[.07 + R() * .1, .1 + R() * .16] }); }
  P.windowIn(front, H.shop, { cols:3, tr:.68, d:-.2 }); P.windowIn(front, H.small, { cols:1, tr:0 }); P.windowIn(front, H.balc, { cols:2, tr:.42 }); P.shutters(front, H.balc, { open:[.05, .3] });
  P.windowIn(right, rh[1]); P.shutters(right, rh[1], { open:[.14, .07] }); P.windowIn(right, rh[2], { cols:1, tr:0 });
  for (const h of lh) { P.windowIn(left, h, h.v0 > 6 ? { cols:1, tr:0 } : {}); if (h.v0 < 6) P.shutters(left, h); } for (const h of bh) { P.windowIn(back, h); P.shutters(back, h); }
  // ---- 隅石、牆腳、腰線 ----
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { let y = 0; for (let i = 0; y < EAVE - .1; i++) { const h = i < 2 ? .5 : .32 + R() * .1, g = i === 0 ? .34 : i === 1 ? .25 : .15 + R() * .025, k = i % 2, a = (k ? .80 : .58) + g + (i < 2 ? .1 : 0), c = (k ? .58 : .80) + g + (i < 2 ? .1 : 0); B.stone.add(block(a, Math.min(h, EAVE + .02 - y) - .014, c, { b:.045, s:.09, r:.018, chip:7, cut:.055, seed:sd() }), mat(sx * (X + g - a / 2), y + h / 2, sz * (Z + g - c / 2), (R() - .5) * .02), PAL.stone, { vary:.15 }); y += h; } }
  const course = (F, a, b, y, h, d, o = {}) => { for (let u = a; u < b - .02;) { let w = (o.w ?? .42) * (.75 + R() * .6); if (b - u - w < .22) w = b - u; B.stone.add(block(w - .014, h * (o.even ? 1 : .88 + R() * .14), d + .2, { b:o.b ?? .04, s:.09, r:.017, chip:5, cut:.045, seed:sd(), skip:'-z' }), F.at(u + w / 2, y + h * .47, d / 2 - .1 + R() * .02, (R() - .5) * .012), o.tint ?? PAL.stone2, { vary:.17 }); u += w; } };
  course(front, -X + .55, H.door.u - 1.12, 0, .46, .17); course(front, H.door.u + 1.12, X - .55, 0, .46, .17); course(left, -Z + .55, Z - .55, 0, .46, .17); course(back, -X + .55, -.1, 0, .46, .17); course(back, 2.9, X - .55, 0, .46, .17);
  for (const F of [front, back]) course(F, -X + .4, X - .4, 2.93, .15, .13, { even:1, w:.75, b:.03, tint:PAL.stone }); course(left, -Z + .4, Z - .4, 2.93, .15, .13, { even:1, w:.75, b:.03, tint:PAL.stone }); course(right, -Z + .4, Z - .4, 2.93, .15, .13, { even:1, w:.75, b:.03, tint:PAL.stone });
  // ---- 屋面 ----
  const cs = 1 / Math.hypot(1, SL), sn = SL * cs, Len = (Z + OV) / cs, RY = EAVE + Z * SL, WR = 2 * X + 1.3, dx = -1.68, dw = 1.02, dF = Z - .3;
  const dorm = (wx, wz, wy) => Math.abs(wx - dx) < dw * .82 && wz < dF + .1 && wy < 7.42 - .85 * Math.abs(wx - dx);
  for (const s of [1, -1]) P.roof({ O:V(0, EAVE - OV * SL + .16, s * (Z + OV)), S:V(0, sn, -s * cs), N:V(0, cs, s * sn), W:WR, Len, world:sag, seed:s + 3, plain:s < 0, keep:(x, l) => { const wx = s > 0 ? x : -x, wz = Z + OV - l * cs, wy = EAVE - OV * SL + l * sn; if (s > 0) return !dorm(wx, wz, wy); return !(Math.abs(wx + 1.4) < .42 && Math.abs(-wz + 2.35) < .3); } });
  P.ridge(V(-WR / 2 - .05, RY + .22, 0), V(WR / 2 + .05, RY + .22, 0), .19, sag);
  for (const s of [1, -1]) { // 椽、檐檁、封檐
    for (let x = -X - .42; x <= X + .45; x += .5) { if (s > 0 && Math.abs(x - dx) < .7) wood(V(x, EAVE - OV * SL + .02, s * (Z + OV - .06)), V(x, EAVE + .1, s * (Z - .1)), .11, .15, { world:sag }); else wood(V(x, EAVE - OV * SL + .05, s * (Z + OV - .05)), V(x, EAVE + 1.0 * SL - .0, s * (Z - 1.0)), .11, .15, { world:sag }); }
    wood(V(-X - .6, EAVE - .02, s * (Z + .07)), V(X + .6, EAVE - .02, s * (Z + .07)), .2, .2, { tint:PAL.dark }); }
  for (const sx of [1, -1]) { const x = sx * (WR / 2 - .1), xi = sx * (X + .14), W = (a, b, w, h, o) => wood(a, b, w, h, { tint:PAL.dark, world:sag, ...o });
    for (const s of [1, -1]) { W(V(x, EAVE - OV * SL - .06, s * (Z + OV)), V(x, RY - .04, s * .0), .13, .25); W(V(xi, EAVE - .1, s * (Z - .05)), V(xi, RY - .42, s * .12), .17, .19);
      W(V(sx * (X - .3), EAVE + (Z - 1.7) * SL + .0, s * 1.7), V(x + sx * .14, EAVE + (Z - 1.7) * SL + .0, s * 1.7), .2, .22);
      W(V(sx * (X + .08), EAVE - .6, s * (Z - .02)), V(x - sx * .04, EAVE - .05, s * (Z - .02)), .13, .15, { bow:-.07 }); W(V(sx * (X + .06), 5.55, s * 1.7), V(x, 6.72, s * 1.7), .13, .15, { bow:-.12 });
      W(V(xi, 6.72, s * 1.5), V(xi, RY - .5, s * .1), .13, .2, { bow:.0 }); W(V(xi, 5.5, s * 2.2), V(xi, 6.45, s * 1.62), .13, .17, { bow:-.09 }); }
    W(V(sx * (X - .3), RY - .1, 0), V(x + sx * .26, RY - .1, 0), .3, .34, { chip:6 }); W(V(xi + sx * .02, 5.42, -Z - .22), V(xi + sx * .02, 5.42, Z + .22), .21, .23, { chip:5 }); W(V(xi, 7.35, -.98), V(xi, 7.35, .98), .17, .18); W(V(xi, 7.35, 0), V(xi, RY - .1, 0), .17, .18);
    P.lantern(V(x - sx * .05, RY - .92, 0), 1.05, .62, .8); }
  // ---- 老虎窗 ----
  { const D = frame(dx, dF, 0, 1), w = .72, yt = 6.72, y0 = EAVE + .2, h = { u:0, v0:5.98, v1:6.78, w:.66, rise:.33 }, pk = u => yt + (w - Math.abs(u)) * .85;
    P.wall(D, { L:2 * w, y0, flat:yt, top:pk, holes:[h], seed:31, bias:-.35, plainCorner:1, courses:false }); P.surround(D, h, { T:.25, inn:0, ring:.17 }); P.windowIn(D, h, { cols:1, tr:0, d:-.12 });
    for (const s of [-1, 1]) { const S = frame(dx + s * w, dF - 1, s, 0); P.wall(S, { L:2, y0, flat:yt, top:() => yt + .02, seed:40 + s, bias:-.3, plainCorner:1, courses:false }); wood(V(dx + s * (w - .02), y0 - .05, dF + .04), V(dx + s * (w - .02), yt + .02, dF + .04), .13, .13, { tint:PAL.dark });
      P.roof({ O:V(dx + s * (w + .3), yt - .25 + .12, dF - .82), S:V(-s * .762, .648, 0), N:V(s * .648, .762, 0), W:2.5, Len:1.34, r:.105, pitch:.25, exp:.33, seed:50 + s, world:sag, keep:(x, l) => { const wz = dF - .82 + (s > 0 ? -x : x), wy = yt - .13 + l * .648; return wy > EAVE + (Z - wz) * SL - .02; } });
      wood(V(dx + s * (w + .3), yt - .33, dF + .36), V(dx, yt + .72, dF + .36), .09, .17, { tint:PAL.dark, world:sag }); }
    P.ridge(V(dx, yt + 1.0, dF + .45), V(dx, yt + 1.0, dF - 1.5), .14, sag); wood(V(dx, yt + .66, dF - .2), V(dx, yt + .66, dF + .72), .15, .17, { tint:PAL.dark, world:sag }); wood(V(dx - w - .06, yt - .02, dF + .06), V(dx + w + .06, yt - .02, dF + .06), .14, .15, { tint:PAL.dark });
    B.iron.add(fromGeo(new THREE.TorusGeometry(.05, .012, 6, 12), .3), mat(dx, yt + .5, dF + .6), PAL.iron); }
  // ---- 煙囪 ----
  const ringStones = (cx, cz, w, d, y, h, o = {}) => { const S = [[0, d / 2, w, 0], [w / 2, 0, d, 1], [0, -d / 2, w, 2], [-w / 2, 0, d, 3]]; S.forEach(([x, z, L, r], i) => { const t = .24, n = L > .7 ? 2 : 1, k = (o.k ?? 0) % 2, a = -L / 2 + (i % 2 === k ? 0 : t), b = L / 2 - (i % 2 === k ? 0 : t), cut = n > 1 ? a + (b - a) * (.35 + R() * .3) : b; for (const [p, q] of n > 1 ? [[a, cut], [cut, b]] : [[a, b]]) B.stone.add(block(q - p - .012, h - .014, t, { b:.035, s:.09, r:.016, chip:5, cut:.04, seed:sd() }), mat(cx, y + h / 2, cz, r * Math.PI / 2).multiply(mat((p + q) / 2, 0, L === w ? d / 2 - t / 2 : w / 2 - t / 2)), o.tint ?? (R() < .5 ? PAL.stone : PAL.rough), { vary:.2 }); }); };
  // 遠級略去小石塊，煙囪改用兩個整塊，輪廓不變
  if (level > 2) for (const [w, d, y, h] of [[.98, .82, 7.4, 3.6], [1.18, 1.02, 9.33, .3]]) B.stone.add(block(w, h, d, { seed:5 }), mat(-1.4, y, -2.35), PAL.stone2);
  { const cx = -1.4, cz = -2.35; let y = 5.6, k = 0; while (y < 9.15) { const h = .24 + R() * .07; ringStones(cx, cz, .98, .82, y, h, { k:k++ }); y += h; } ringStones(cx, cz, 1.2, 1.04, y, .17, { k:0, tint:PAL.stone }); ringStones(cx, cz, 1.06, .9, y + .17, .12, { k:1, tint:PAL.stone }); y += .29;
    B.stone.add(block(.8, .1, .66, { r:.01, seed:4 }), mat(cx, y - .06, cz), '#6b5c48'); for (const s of [-1, 1]) B.tile.add(lathe([[.17, 0], [.15, .08], [.125, .3], [.13, .42], [.16, .45], [.16, .5], [.12, .5], [.1, .3]], 16), mat(cx + s * .22, y - .02, cz, 0, 0, s * -.03, 1.05), PAL.tile[s > 0 ? 0 : 4]); }
  // ---- 石階與平台（東側）----
  const sx0 = X + .05, sx1 = X + 1.3, zs = 3.35, ze = -.95, steps = 14, rise = UP / steps, run = (zs - ze) / steps, zb = -3.25;
  { const O = frame(sx1, 0, 1, 0), line = z => clamp((zs - z) / (zs - ze)) * (UP - .16), hole = { u:2.1, v0:0, v1:1.95, w:1.5, rise:.62 };
    P.wall(O, { L:2 * 3.3, y0:0, flat:0, top:u => Math.max(.03, line(-u) - .04), holes:[hole], seed:17, bias:.16, step:.07 }); P.surround(O, hole, { T:.45, sill:false, ring:.32, out:.08, inn:0 });
    const Bk = frame((sx0 + sx1) / 2, zb, 0, -1); P.wall(Bk, { L:1.25, y0:0, flat:UP - .2, top:() => UP - .2, seed:18, bias:.1, plainCorner:1 });
    const N1 = frame((sx0 + sx1) / 2, -1.2, 0, -1); P.wall(N1, { L:1.3, y0:0, flat:2.6, top:() => 2.6, seed:19, bias:.4, plainCorner:1 }); const N2 = frame((sx0 + sx1) / 2, zb + .3, 0, 1); P.wall(N2, { L:1.3, y0:0, flat:2.6, top:() => 2.6, seed:20, bias:.4, plainCorner:1 });
    wood(V((sx0 + sx1) / 2, 2.5, -1.2), V((sx0 + sx1) / 2, 2.5, zb + .3), 1.25, .1, { r:.01 });
    for (let i = 0; i < steps; i++) { const y = rise * (i + 1), z = zs - run * (i + .5), w = sx1 - sx0 + .13; B.stone.add(block(w, rise * .82, run + .09, { b:.035, s:[.11, .07, .09], r:.012, f:4, chip:4, cut:.04, seed:sd(), warp:p => { if (p[1] > 0) p[1] -= .022 * Math.exp(-((p[0] / .33) ** 2)); } }), mat((sx0 + sx1) / 2 + .055, y - rise * .41, z + .02, (R() - .5) * .012), PAL.stone, { vary:.14 }); B.stone.add(block(w - .16, rise * .5, run, { b:.02, s:.14, r:.01, seed:sd() }), mat((sx0 + sx1) / 2, y - rise * 1.02, z - .02), PAL.rough, { vary:.15 }); }
    const n = 4, l = ze - zb + .1; for (let i = 0; i < n; i++) for (const k of [0, 1]) B.stone.add(block(k ? .8 : .6, .17, l / n - .012, { b:.035, s:.1, r:.01, chip:4, cut:.04, seed:sd() }), mat(k ? sx1 - .32 : sx0 + .29, UP - .085, zb - .08 + l * (i + .5) / n), PAL.stone, { vary:.13 });
    for (let i = 0; i < 4; i++) B.stone.add(block(.3, .24, .22, { b:.04, s:.08, r:.016, chip:4, seed:sd(), warp:p => { if (p[1] < 0) p[0] *= .72; } }), mat(sx1 + .02, UP - .29, zb + .2 + i * .62), PAL.stone2, { vary:.15 });
    // 扶手
    const px = sx1 - .06, post = (z, y, h = 1.02) => { wood(V(px, y - .02, z), V(px, y + h, z), .13, .13, { tint:PAL.wood, chip:4 }); B.wood.add(block(.19, .06, .19, { b:.02, s:.06, seed:sd() }), mat(px, y + h + .02, z), PAL.wood); };
    const pz = [zs - .2, 1.95, .55, ze + .03]; pz.forEach(z => post(z, (zs - z) / (zs - ze) * UP + .05)); post(zb + .08, UP);
    const yy = z => (zs - z) / (zs - ze) * UP; wood(V(px, yy(pz[0]) + .98, pz[0] + .12), V(px, yy(pz[3]) + 1.0, pz[3]), .1, .095, {}); wood(V(px, yy(pz[0]) + .5, pz[0]), V(px, yy(pz[3]) + .52, pz[3]), .06, .075, {}); wood(V(px, UP + .98, ze), V(px, UP + .98, zb), .1, .095); wood(V(px, UP + .5, ze), V(px, UP + .5, zb), .06, .075); wood(V(px, UP + .98, zb + .08), V(X, UP + .98, zb + .08), .1, .09); wood(V(px, UP + .5, zb + .08), V(X, UP + .5, zb + .08), .06, .07);
    // 平台門與雨庇
    const dh = rh[0]; P.planks(right, dh.u - dh.w / 2, dh.u + dh.w / 2, dh.v0, dh.v1 + .02, -.26, 5, { bin:B.paint, tint:PAL.paint }); for (const v of [3.55, 4.5]) P.straps(right, dh.u - .46, dh.u + .34, v, -.225); B.iron.add(fromGeo(new THREE.TorusGeometry(.065, .012, 5, 12), .4), right.at(dh.u + .33, 4.02, -.2), PAL.iron);
    const zc = -dh.u, a = zc + .98, b = zc - .98, xo = X + 1.32; for (const z of [a - .06, b + .06]) { wood(V(X + .05, 5.42, z), V(xo - .02, 4.98, z), .12, .14, { tint:PAL.dark }); wood(V(X + .08, 4.35, z), V(X + .85, 5.08, z), .1, .12, { bow:-.1, tint:PAL.dark }); } wood(V(xo - .12, 4.97, a + .1), V(xo - .12, 4.97, b - .1), .13, .14, { tint:PAL.dark });
    const s1 = V(-1.35, .5, 0).normalize(); P.roof({ O:V(X + 1.48, 5.05, zc), S:s1, N:V(-s1.y * -1, -s1.x, 0).normalize(), W:2.3, Len:1.52, r:.11, pitch:.26, exp:.34, seed:61 });
    P.lantern(V(X + .5, 4.55, zc + .72), .85, .55, .55); P.barrel(X + .72, 0, -1.75, .27, .72); P.barrel(X + .62, 0, -2.45, .27, .72); P.sack(X + 1.05, 0, -2.2, .2, .42); }
  // ---- 陽台 ----
  { const a = .55, b = 3.55, zf = Z + 1.18, y = 2.98; for (const x of [a + .12, 2.05, b - .12]) { wood(V(x, y - .1, Z - .3), V(x, y - .1, zf + .1), .19, .21, { tint:PAL.dark, chip:6 }); if (x !== 2.05) { wood(V(x, 2.0, Z + .06), V(x, y - .2, Z + .82), .15, .17, { bow:-.11, tint:PAL.dark, chip:5 }); B.stone.add(block(.34, .3, .36, { b:.04, s:.08, r:.015, chip:6, seed:sd(), warp:p => { if (p[1] < 0) p[2] = p[2] * .7 - .04; } }), mat(x, 1.86, Z + .1), PAL.stone); } }
    const n = 7; for (let i = 0; i < n; i++) wood(V(a - .1, y + .03, Z + .06 + (i + .5) * 1.18 / n), V(b + .1, y + .03, Z + .06 + (i + .5) * 1.18 / n), 1.18 / n - .012, .05, { tint:PAL.board, s:.3 }); wood(V(a - .16, y - .03, zf + .03), V(b + .16, y - .03, zf + .03), .11, .22, { tint:PAL.wood, chip:7 }); for (const x of [a - .1, b + .1]) wood(V(x, y - .03, Z), V(x, y - .03, zf), .1, .2);
    const rail = (A, C, k) => { wood(A.clone().setY(y + 1.02), C.clone().setY(y + 1.02), .13, .09, { chip:4 }); wood(A.clone().setY(y + .17), C.clone().setY(y + .17), .08, .07); for (let i = 1; i < k; i++) { const p = A.clone().lerp(C, i / k); B.wood.add(lathe([[.026, 0], [.026, .1], [.042, .16], [.03, .24], [.048, .38], [.036, .55], [.024, .64], [.036, .7], [.026, .76], [.026, .84]], 8, .5), mat(p.x, y + .17, p.z, i, (R() - .5) * .02), PAL.wood, { vary:.2 }); } };
    for (const [x, z] of [[a, zf], [b, zf], [2.05, zf]]) { wood(V(x, y, z), V(x, y + 1.12, z), .13, .13, { chip:4 }); B.wood.add(P.blob(.075, 1, 1, 1, { n:10, m:7 }), mat(x, y + 1.2, z), PAL.wood); }
    rail(V(a, 0, zf), V(2.05, 0, zf), 9); rail(V(2.05, 0, zf), V(b, 0, zf), 9); rail(V(a, 0, Z), V(a, 0, zf), 7); rail(V(b, 0, Z), V(b, 0, zf), 7);
    for (const [x, w] of [[1.3, 1.1], [2.85, .95]]) { P.crate(x, y + .72, zf + .17, w, .2, .22); for (let i = 0; i < 6; i++) P.plant(x - w / 2 + w * (i + .5) / 6, y + .92, zf + .17, .17, 34, ['#d5382f', '#e8604f', '#f2e3d0']); }
    P.lantern(V(2.05, 2.42, zf - .1), .95, .5, .75); }
  // 窗台花箱
  for (const h of [H.upA, H.upB]) { P.crate(h.u, h.v0 - .06, Z + .3, .92, .19, .2); for (let i = 0; i < 5; i++) P.plant(h.u - .36 + i * .18, h.v0 + .13, Z + .3, .16, 30, h === H.upA ? ['#e7b93d', '#f2e3d0'] : ['#8a62b5', '#d9cbe8']); }
  // ---- 正門 ----
  { const h = H.door, q = P.arcOf(h), hx = h.u - h.w / 2 + .03, D = frame(hx, Z - .46, 0, 1); D.M.multiply(mat(0, 0, 0, 1.75)); D.p = (u, v, d) => V(u, v, d).applyMatrix4(D.M); D.U = V(1, 0, 0).transformDirection(D.M); D.at = (u, v, d, rz = 0) => D.M.clone().multiply(mat(u, v, d, 0, 0, rz));
    const W = h.w - .06, ht = u => { const x = u - W / 2; return q.cy + Math.sqrt(Math.max(.01, (q.R - .03) ** 2 - x * x)); }; for (let i = 0; i < 6; i++) { const u = W * (i + .5) / 6, v0 = FL + .02, m = ht(u), hh = m - v0; B.wood.add(block(hh, W / 6 - .008, .05, { b:.008, s:[.14, .04, .1], r:.005, chip:0, seed:sd(), warp:p => { const t = p[0], x = -p[1]; p[0] = x; p[1] = t + (ht(u + x) - m) * smooth(.3, .5, t / hh); } }), D.at(u, v0 + hh / 2, 0), '#6a4429', { vary:.2 }); } for (const s of [-1, 1]) { for (const v of [.55, 1.75]) P.straps(D, .03, W * .8, v, s * .03); } for (const s of [-1, 1]) B.iron.add(fromGeo(new THREE.TorusGeometry(.075, .014, 5, 14), .4), D.at(W - .16, 1.18, s * .055), PAL.iron); B.wood.add(block(W - .1, .13, .035, { b:.01, r:.004, seed:sd() }), D.at(W / 2, 1.15, -.04), '#5c3a22');
    B.stone.add(block(1.95, .16, .62, { b:.04, s:.1, r:.014, chip:8, cut:.05, seed:9, warp:p => { if (p[1] > 0) p[1] -= .02 * Math.exp(-((p[0] / .4) ** 2)); } }), mat(h.u, .07, Z + .36), PAL.stone); B.stone.add(block(1.36, .16, .72, { b:.03, s:.1, r:.01, seed:10 }), mat(h.u, .075, Z - .24), PAL.stone2);
    for (const s of [-1, 1]) { const x = h.u + s * 1.27; if (s > 0) { const p = V(x + .02, 2.12, Z + .48); P.lantern(p, 1.05, .5, .95); tube([V(x, 2.35, Z + .02), V(x, 2.72, Z + .16), V(x + .01, 2.8, Z + .36), V(x + .02, 2.64, Z + .48)], .017); } } }
  // ---- 招牌 ----
  { const x = -2.18, y = 2.62, z = Z; bar(V(x, y, z), V(x, y, z + 1.3), .035, .04); B.iron.add(fromGeo(new THREE.ConeGeometry(.045, .16, 8).rotateX(Math.PI / 2), .5), mat(x, y, z + 1.37), PAL.iron); B.iron.add(block(.09, .72, .03, { b:.01, seed:3 }), mat(x, y - .12, z + .07), PAL.iron);
    tube([V(x, y - .42, z + .08), V(x, y - .36, z + .34), V(x, y - .14, z + .46), V(x, y - .1, z + .26), V(x, y - .2, z + .24), V(x, y - .22, z + .33)], .016, 26); tube([V(x, y + .02, z + .5), V(x, y + .2, z + .32), V(x, y + .3, z + .12), V(x, y + .16, z + .1), V(x, y + .1, z + .2)], .013, 22);
    const cz = z + .84, cy = 1.98, S = frame(x, cz, 1, 0), sh = new THREE.Shape(); sh.moveTo(-.4, -.3); sh.quadraticCurveTo(-.36, -.42, -.22, -.42); sh.quadraticCurveTo(-.1, -.42, 0, -.5); sh.quadraticCurveTo(.1, -.42, .22, -.42); sh.quadraticCurveTo(.36, -.42, .4, -.3); sh.lineTo(.44, .2); sh.quadraticCurveTo(.3, .22, .26, .32); sh.quadraticCurveTo(0, .52, -.26, .32); sh.quadraticCurveTo(-.3, .22, -.44, .2); sh.closePath();
    const g = (k, d, b) => { const q = fromGeo(new THREE.ExtrudeGeometry(sh, { depth:d, bevelSize:b, bevelThickness:b, bevelSegments:2, curveSegments:10 }), .15); for (let i = 0; i < q.edge.length; i++) { q.pos[i * 3] *= k; q.pos[i * 3 + 1] *= k; q.uv[i * 2] = q.pos[i * 3] / 1.1; q.uv[i * 2 + 1] = q.pos[i * 3 + 1] / 1.1; } return q; }; B.wood.add(g(1, .05, .015), S.at(0, cy, -.025), PAL.dark); B.wood.add(g(.86, .075, .008), S.at(0, cy, -.0375), '#8a5c34');
    for (const s of [1, -1]) { const L = mat(0, 0, s * .045), put = (p, u, v, rz, t, sc = 1) => B.wood.add(p, S.at(0, cy, 0).multiply(L).multiply(mat(u, v, 0, 0, 0, rz, sc)), t, { vary:.1 }); put(P.blob(.19, 1.38, .80, .10, { r:.03, n:22, m:14 }), 0, .05, 0, '#5a3318'); L.multiply(mat(0, 0, s * .012)); put(P.blob(.17, 1.38, .80, .28, { r:.03, n:22, m:14 }), 0, .055, 0, '#d98f3a'); L.multiply(mat(0, 0, s * .036)); for (const u of [-.13, 0, .13]) put(P.blob(.075, .27, 1.3, .3, { r:0 }), u, .065, -.42, '#ffe3a6'); L.multiply(mat(0, 0, s * -.04)); for (const k of [-1, 1]) for (let i = 0; i < 6; i++) for (const w of [-1, 1]) { const t = i / 5; put(P.blob(.026, .55, 1.3, .6, { r:0, n:8, m:6 }), k * (.07 + t * .22) + w * .017 * k, -.27 + t * t * .16 + w * .017, -k * (1.1 - t * .5) + w * .5, '#f0bb55'); } }
    for (const dz of [-.27, .27]) for (let i = 0; i < 6; i++) B.iron.add(fromGeo(new THREE.TorusGeometry(.024, .006, 3, 6).scale(1, 1.4, 1), .3), mat(x, y - .035 - i * .052, cz + dz, i % 2 * 1.57), PAL.iron); }
  // ---- 店窗麵包台、道具 ----
  { const h = H.shop; wood(V(h.u - 1.08, .93, Z + .36), V(h.u + 1.08, .93, Z + .36), .46, .06, { tint:'#7a5232' }); for (const x of [h.u - .85, h.u + .85]) wood(V(x, .42, Z + .1), V(x, .9, Z + .48), .08, .09, { bow:-.05 });
    P.basket(h.u - .72, .96, Z + .38, .2, .15); for (const [a, b, c] of [[-.8, .33, .2], [-.64, .36, 1.2], [-.72, .46, 2.3]]) P.loaf(h.u + a, 1.06, Z + b, 0, .85, c); P.basket(h.u + .05, .96, Z + .38, .19, .13); for (let i = 0; i < 5; i++) P.loaf(h.u - .02 + i * .035, 1.09 + (i % 2) * .045, Z + .36 + i * .01, 2, .68, 1.25 + i * .13); for (let i = 0; i < 4; i++) P.loaf(h.u + .62 + (i % 2) * .24, .96 + (i > 1 ? .0 : 0), Z + .27 + (i >> 1) * .2, 1, .62, .15 + i * .1);
    P.barrel(3.62, 0, Z + .62, .3, .82); P.basket(3.62, .82, Z + .62, .22, .16); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .05 * Math.sqrt(i); B.plain.add(P.blob(.055, 1, .92, 1, { r:.08, n:10, m:7 }), mat(3.62 + Math.cos(a) * r, .97 + .03 * (i < 4), Z + .62 + Math.sin(a) * r), ['#b3271e', '#c8472a', '#c9a13a'][i % 3], { vary:.15 }); }
    P.sack(2.95, 0, Z + .52, .23, .56); P.sack(2.55, 0, Z + .62, .21, .46, 1); P.crate(1.2, 0, Z + .5, .56, .36, .4, .12); for (let i = 0; i < 8; i++) B.plain.add(P.blob(.075, 1.1, .9, 1, { r:.14, n:10, m:7 }), mat(1.02 + (i % 4) * .12, .33, Z + .4 + (i >> 2) * .17), i % 3 ? '#8f9a3c' : '#c9862e', { vary:.2 });
    for (const [x, z, r, f] of [[-2.35, Z + .42, .2, ['#d5382f', '#e8604f']], [.35, Z + .5, .22, ['#f2e3d0', '#e7b93d']], [X + 1.0, 3.72, .17, ['#8a62b5']], [-3.75, Z + .52, .26, null]]) { P.pot(x, 0, z, r, r * 1.6); P.plant(x, r * 1.75, z, r * 1.25, 110, f); }
    // 長椅
    wood(V(-3.62, .44, Z + .5), V(-2.72, .44, Z + .5), .3, .06, { tint:'#7a5232' }); for (const x of [-3.5, -2.85]) wood(V(x, 0, Z + .5), V(x, .42, Z + .5), .24, .07); }
  // 鋪石
  { const A = rng(5); for (let j = 0; j < 4; j++) for (let x = -4.5 + (j % 2) * .3; x < 4.6;) { const w = .5 + A() * .5; if (!(A() < (j - 1.4) * .24)) B.stone.add(block(w - .03, .1, .5, { b:.03, s:.13, r:.012, chip:4, cut:.05, seed:sd(), skip:'-y' }), mat(x + w / 2, -.012 + A() * .012, Z + .95 + j * .52, (A() - .5) * .03), '#b3a083', { vary:.16 }); x += w; } }
  // ---- 烤爐突出（北側）----
  { const cx = -1.4, r = 1.32; for (let j = 0; j < 5; j++) { const h = .36, n = 9 + j % 2, rr = r + (j ? 0 : .12); for (let i = 0; i < n; i++) { const da = Math.PI / n, a = da * (i + .5); B.stone.add(block(da * rr - .016, h - .016, .3, { b:.035, s:.09, r:.018, chip:4, cut:.04, seed:sd(), warp:p => { const an = a + p[0] / rr, q = rr - .15 + p[2]; p[0] = Math.cos(an) * q; p[2] = -Math.sin(an) * q; } }), mat(cx, j * h + h / 2, -Z + .02), R() < .5 ? PAL.rough : PAL.stone2, { vary:.2 }); } }
    for (let j = 0; j < 5; j++) { const n = 17 - j * 3, l = .2 + j * .31, y = 1.72 + l * .62, rr = r + .24 - l * .86; for (let i = 0; i <= n; i++) for (const up of [-1, 1]) { const a = Math.PI * (i + (up < 0 ? .5 : 0)) / n; if (a > Math.PI) continue; const S = V(-Math.cos(a) * .81, .585, Math.sin(a) * .81), N = V(Math.cos(a) * .585, .81, -Math.sin(a) * .585), Zz = S.clone().negate(), Xx = N.clone().cross(Zz); B.tile.add(tile(.46, up > 0 ? .115 : .12, up, sd()), new THREE.Matrix4().makeBasis(Xx, N, Zz).setPosition(cx + Math.cos(a) * rr, y + (up > 0 ? .07 : .1), -Z - Math.sin(a) * rr).multiply(mat(0, 0, 0, (R() - .5) * .06, .05, 0)), PAL.tile[R() * 5 | 0], { vary:.2 }); } }
    for (let i = 0; i < 26; i++) { const r0 = .1 + R() * .03; B.wood.add(fromGeo(new THREE.CylinderGeometry(r0 * .7, r0 * .75, .5, 9).rotateX(Math.PI / 2), .4), mat(.65 + (i % 7) * .17 + (i / 7 | 0) % 2 * .08, .1 + (i / 7 | 0) * .15, -Z - .45, R() * .1), '#7b5a3a', { vary:.25 }); } }
  // ---- 攀藤（西南角）----
  { const A = rng(91), stems = []; for (let k = 0; k < 9; k++) { let u = -3.95 + A() * .35, y = .05, w = A() < .5; const pts = []; const goal = .4 + A() * 1.0, H1 = 2.3 + A() * 2.7; for (let t = 0; t <= 1; t += .05) { y = .05 + H1 * t; const x = -4.12 + goal * t * t + Math.sin(t * 9 + k) * .1; pts.push(k % 3 ? V(Math.max(x, -4.25), y, Z + .1) : V(-X - .1, y, Z - .1 - goal * t * t - Math.sin(t * 8 + k) * .1)); } stems.push(pts); tube(pts, .012 + A() * .008, 40, B.wood, '#5c4630');
      for (let i = 0; i < 330; i++) { const t = Math.pow(A(), .8) * (pts.length - 1), a = pts[t | 0], b = pts[Math.min(pts.length - 1, (t | 0) + 1)], p = a.clone().lerp(b, t % 1), n = k % 3 ? V(0, 0, 1) : V(-1, 0, 0), side = k % 3 ? 'x' : 'z', sp = .2 * (1.2 - t / pts.length); p[side] += (A() - .5) * 2 * sp; p.y += (A() - .5) * .22; p.addScaledVector(n, .02 + A() * .11); if (k % 3 && (p.x > -3.42 && p.y > 1.0 && p.y < 2.4 || p.x > -3.62 && p.y > 3.7)) continue; P.leaf(p, n, .06 + A() * .055, P.GREEN[A() * 4 | 0], A); } } }
  // ---- 室內 ----
  const inside = withRoom ? interior({ B:I, lists, id, level, R, frame, bh, lh }) : [];
  // 窗光也灑在窗台與窗框
  for (const [F, hs] of [[front, fh], [right, rh], [left, lh], [back, bh]]) for (const h of hs) if (h !== H.door && h !== rh[0]) { const p = F.p(h.u, (h.v0 + h.v1) / 2, .12); lists.lamps.push([p.x, p.y, p.z, .10 + h.w * .11, 1.8, [F.N.x, 0, F.N.z], .1]); }
  { const p = front.p(H.door.u, 1.5, -.5); lists.lamps.push([p.x, p.y, p.z, .7, 2.6, [0, -.1, 1], .1]); }
  // 固體：樓梯、石階、牆與家具，局部座標
  const solids = [...inside, { kind:'ramp', x:(sx0 + sx1) / 2, z:(zs + ze) / 2, w:sx1 - sx0, d:zs - ze, turn:0, y0:0, y1:UP }, { kind:'box', x:(sx0 + sx1) / 2, z:(ze + zb) / 2, w:sx1 - sx0, d:ze - zb, turn:0, y0:2.5, y1:UP }];
  for (let i = 1; i < 8; i++) { const a = zs - (zs - ze) * i / 8, y = UP * i / 8; solids.push({ kind:'box', x:(sx0 + sx1) / 2, z:a - (zs - ze) / 16, w:sx1 - sx0, d:(zs - ze) / 8, turn:0, y0:0, y1:y }); }
  // 平台與石階的欄杆、門外道具、烤爐突出
  const wall = (x, z, w, d, y0, y1, turn = 0) => solids.push({ kind:'box', x, z, w, d, turn, y0, y1 }), drum = (x, z, r, y1) => solids.push({ kind:'drum', x, z, r, y0:0, y1 });
  wall(sx1 - .06, (ze + zb) / 2, .1, ze - zb, UP, UP + 1.05); wall((sx0 + sx1) / 2, zb + .08, sx1 - sx0, .1, UP, UP + 1.05);
  for (let i = 1; i < 8; i++) wall(sx1 - .06, zs - (zs - ze) * (i + .5) / 8, .1, (zs - ze) / 8, UP * i / 8, UP * (i + 1) / 8 + 1);
  drum(3.62, Z + .62, .34, .98); drum(2.95, Z + .52, .23, .56); drum(2.55, Z + .62, .21, .46); wall(1.2, Z + .5, .56, .4, 0, .4); wall(H.shop.u, Z + .3, 2.16, .5, .85, .98); wall(-3.17, Z + .5, .9, .3, 0, .47);
  for (const [x, z, q] of [[-2.35, Z + .42, .2], [.35, Z + .5, .22], [X + 1.0, 3.72, .17], [-3.75, Z + .52, .26]]) drum(x, z, q, .7); drum(-1.4, -Z, 1.44, 2.6);
  return { outside:B, inside:withRoom ? I : null, lists, solids };
}

// 一樓室內。家具同時產生網格與碰撞盒，避免兩者不一致。
function interior({ B, lists, id, level, R, frame, bh, lh }) {
  const solids = [], glowLists = { lamps:lists.fires, solids }, P = parts(B, glowLists, id, level), { sd, wood, block, lathe, candle, plate } = P, xi = X - TH, zi = Z - TH, CE = 2.98;
  const box = (x, z, w, d, y0, y1, turn = 0) => solids.push({ kind:'box', x, z, w, d, turn, y0, y1 }), stool = (x, z) => P.stool(x, z, FL, R), mug = (x, y, z) => P.mug(x, y, z, R);
  const F = frame(0, zi, 0, -1), K = frame(0, -zi, 0, 1), E = frame(xi, 0, -1, 0), W = frame(-xi, 0, 1, 0), flip = h => ({ ...h, u:-h.u });
  const inn = { keep:true, y0:FL - .1, seed:51, bias:-.26, lime:'#eedcb8', plainCorner:1 };
  // 樓梯開口：x -3.7..-2.72，z -2.75..0.75
  const ox = -2.72, oz = .75, zb = -2.72;
  P.wall(F, { ...inn, L:2 * xi, flat:CE + .06, top:() => CE + .06, holes:[HOLES.door, HOLES.shop, HOLES.small].map(flip) });
  P.wall(K, { ...inn, L:2 * xi, flat:CE + 2, top:() => CE + 2, holes:[flip(bh[2])], seed:52, skip:(u, v) => v > CE + .05 && u > ox + .3 });
  P.wall(E, { ...inn, L:2 * zi, flat:CE + .06, top:() => CE + .06, seed:53 });
  P.wall(W, { ...inn, L:2 * zi, flat:CE + 2, top:() => CE + 2, holes:[flip(lh[0])], seed:54, skip:(u, v) => v > CE + .05 && u < -oz });
  // 踢腳石與牆角木柱
  const skirt = (G, a, b) => { for (let u = a; u < b - .02;) { let w = .4 + R() * .35; if (b - u - w < .25) w = b - u; B.stone.add(block(w - .012, .27, .13, { b:.028, s:.1, r:.012, chip:3, cut:.03, seed:sd(), skip:'-z' }), G.at(u + w / 2, FL + .12, .04), PAL.stone2, { vary:.16 }); u += w; } };
  skirt(F, -xi, 1.15 - 1.05); skirt(F, 1.15 + 1.05, xi); skirt(E, -zi, zi); skirt(K, -.2, xi); skirt(W, -zi, zi); skirt(K, -xi, -2.6);
  // 木地板：寬窄不一，接頭錯開，走道磨亮
  for (let x = -xi; x < xi - .02;) { let w = .17 + R() * .1; if (xi - x - w < .12) w = xi - x; for (let z = -zi - .02; z < zi;) { let l = 1.1 + R() * 1.6; if (zi - z - l < .6) l = zi + .02 - z; wood(V(x + w / 2, FL - .03 + R() * .004, z + .003), V(x + w / 2, FL - .03 + R() * .004, z + l - .003), w - .007, .06, { tint:'#7d5433', vary:.24, s:.2, b:.007, r:.003, chip:1 }); z += l; } x += w; }
  B.wood.add(block(2 * xi, .05, 2 * zi + .2, { b:.01, s:.5, seed:3 }), mat(0, FL - .1, .05), '#1c110a');
  // 大梁、小梁與樓板
  for (const x of [-.62, 1.55]) { wood(V(x, CE - .15, -zi - .1), V(x, CE - .15, zi + .1), .24, .28, { tint:PAL.dark, chip:7, r:.016 }); for (const s of [-1, 1]) if (s < 0 && x > 0) { wood(V(x, 2.1, s * (zi - .06)), V(x, CE - .27, s * (zi - .72)), .13, .15, { tint:PAL.dark, bow:-.07 }); B.stone.add(block(.3, .26, .24, { b:.035, s:.08, r:.012, chip:5, seed:sd(), warp:p => { if (p[1] < 0) p[2] *= .65; } }), mat(x, 2.02, s * (zi - .05)), PAL.stone); } }
  wood(V(ox + .06, CE - .13, -zi - .05), V(ox + .06, CE - .13, zi + .1), .17, .24, { tint:PAL.dark, chip:5 }); wood(V(-xi, CE - .13, oz + .06), V(ox, CE - .13, oz + .06), .15, .22, { tint:PAL.dark });
  for (let z = -zi + .22; z < zi; z += .52) wood(V(ox + .1, CE - .04, z), V(xi + .05, CE - .04, z), .1, .13, { tint:PAL.wood, chip:2 }); for (let z = oz + .4; z < zi; z += .52) wood(V(-xi, CE - .04, z), V(ox, CE - .04, z), .1, .13, { tint:PAL.wood });
  // 牆頂橫木：蓋住托木之間露出的白牆
  wood(V(xi - .05, CE - .07, -zi), V(xi - .05, CE - .07, zi), .15, .2, { tint:PAL.dark, chip:3 }); wood(V(-xi + .05, CE - .07, oz), V(-xi + .05, CE - .07, zi), .15, .2, { tint:PAL.dark, chip:3 });
  for (let z = -zi; z < zi - .02; z += .232) { wood(V(ox, CE + .045, z + .116), V(xi, CE + .045, z + .116), .226, .04, { tint:PAL.board, s:.28, b:.006, r:.003, chip:0, vary:.2 }); if (z > oz) wood(V(-xi, CE + .045, z + .116), V(ox, CE + .045, z + .116), .226, .04, { tint:PAL.board, s:.28, b:.006, r:.003, chip:0 }); }
  // 樓梯井上半部的隔板和頂
  for (let z = zb - .15; z < oz; z += .22) wood(V(ox + .12, CE + .05, z + .11), V(ox + .12, CE + 2, z + .11), .03, .21, { up:V(0, 0, 1), tint:PAL.board, s:.25 }); for (let x = -xi; x < ox + .1; x += .22) wood(V(x + .11, CE + .05, oz + .12), V(x + .11, CE + 2, oz + .12), .03, .21, { up:V(1, 0, 0), tint:PAL.board, s:.25 }); for (let z = zb - .2; z < oz + .1; z += .24) wood(V(-xi - .05, CE + 2, z + .12), V(ox + .2, CE + 2, z + .12), .23, .05, { tint:PAL.board, s:.3 });
  // 板後再墊一層暗板，封住板縫
  B.wood.add(block(.03, 2.1, oz - zb + .4, { b:.004, s:.6 }), mat(ox + .16, CE + 1.02, (oz + zb) / 2), '#1c110a'); B.wood.add(block(ox + xi + .3, 2.1, .03, { b:.004, s:.6 }), mat((-xi + ox) / 2, CE + 1.02, oz + .165), '#1c110a'); B.wood.add(block(ox + xi + .4, .03, oz - zb + .5, { b:.004, s:.6 }), mat((-xi + ox) / 2, CE + 2.05, (oz + zb) / 2), '#1c110a');
  // ---- 木樓梯：由南往北上 ----
  const n = 13, z0 = .62, run = (z0 - zb) / n, rs = (UP - FL) / n, sx = (-xi + ox) / 2, sw = ox + xi;
  for (let i = 0; i < n; i++) { const y = FL + rs * (i + 1), z = z0 - run * (i + .5); B.wood.add(block(sw - .06, .055, run + .05, { b:.014, s:[.1, .05, .07], r:.004, chip:2, cut:.02, seed:sd(), warp:p => { p[1] -= .014 * Math.exp(-((p[0] / .25) ** 2)); } }), mat(sx, y - .027, z + .012), '#80552f', { vary:.15 }); B.wood.add(block(sw - .1, rs - .05, .025, { b:.005, s:[.2, .08, .1], seed:sd() }), mat(sx, y - rs / 2 - .03, z + run / 2 - .02), '#5d3d26', { vary:.12 }); }
  { const x = ox - .01, y = z => FL + (z0 - z) / run * rs; wood(V(x, y(z0) - .02, z0 + .05), V(x, y(zb) - .06, zb), .07, .3, { tint:PAL.dark, chip:4 }); wood(V(-xi + .05, y(z0) - .02, z0 + .05), V(-xi + .05, y(zb) - .06, zb), .06, .3, { tint:PAL.dark }); wood(V(x, FL, z0 + .1), V(x, FL + 1.22, z0 + .1), .13, .13, { tint:PAL.wood, chip:4 }); B.wood.add(P.blob(.08, 1, 1, 1, { n:12, m:8 }), mat(x, FL + 1.3, z0 + .1), PAL.wood);
    wood(V(x, y(z0 + .1) + .97, z0 + .1), V(x, y(-1.02) + .97, -1.02), .075, .085, { tint:PAL.wood }); for (let i = 0; i < 8; i++) { const z = z0 - .06 - i * .2; B.wood.add(lathe([[.022, 0], [.022, .1], [.036, .16], [.026, .26], [.042, .42], [.03, .6], [.022, .7], [.03, .78], [.022, .94]], 8, .5), mat(x, y(z), z), PAL.wood, { vary:.2 }); }
    // 樓梯下板壁
    for (let z = zb; z < .1; z += .2) { const h = y(z + .1) - .08; if (h > FL + .2) wood(V(x + .0, FL, z + .1), V(x + .0, h, z + .1), .03, .199, { up:V(0, 0, 1), tint:PAL.board, vary:.22 }); }
    for (let i = 0; i < n; i++) solids.push({ kind:'box', x:sx, z:z0 - run * (i + .5), w:sw, d:run, turn:0, y0:FL, y1:FL + rs * (i + 1) }); }
  // ---- 烤爐壁爐 ----
  { const cx = -1.35, w = 2.05, d = .72, zf = -zi + d, G = frame(cx, zf, 0, 1), h = { u:0, v0:.78, v1:1.62, w:1.08, rise:.46 }, h2 = { u:0, v0:FL, v1:.6, w:.8, rise:.2 };
    P.wall(G, { L:w, y0:FL - .05, flat:CE, top:() => CE, holes:[h, h2], seed:71, bias:.42, lime:'#dcc59c' }); for (const s of [-1, 1]) P.wall(frame(cx + s * w / 2, zf - d / 2, s, 0), { L:d, y0:FL - .05, flat:CE, top:() => CE, seed:73 + s, bias:.3, plainCorner:1 });
    P.surround(G, h, { T:.42, out:.09, inn:0, sill:false, ring:.27 }); P.surround(G, h2, { T:.4, out:.05, inn:0, sill:false, ring:.12, jamb:false, key:false, tint:PAL.stone2 }); for (const s of [-1, 1]) { let y = FL; for (let i = 0; y < 2.05; i++) { const hh = .26 + R() * .06; B.stone.add(block(i % 2 ? .3 : .22, hh - .012, .3, { b:.035, s:.09, r:.014, chip:5, cut:.04, seed:sd() }), G.at(s * (w / 2 - .1), y + hh / 2, -.06), PAL.stone, { vary:.14 }); y += hh; } }
    B.stone.add(block(1.5, .13, .5, { b:.035, s:.1, r:.012, chip:8, cut:.045, seed:5 }), G.at(0, .73, .1), PAL.stone); B.stone.add(block(w + .1, .12, .62, { b:.03, s:.12, r:.012, chip:6, seed:6 }), G.at(0, FL - .0, .32), PAL.stone2);
    wood(G.p(-w / 2 - .12, 2.1, .1), G.p(w / 2 + .12, 2.1, .1), .3, .2, { tint:PAL.dark, chip:8, r:.016 }); wood(G.p(-w / 2 - .16, 2.23, .12), G.p(w / 2 + .16, 2.23, .12), .4, .06, { tint:PAL.wood });
    // 爐膛
    for (const [q, y0, y1, dd] of [[h, .76, 1.7, .53], [h2, FL - .02, .66, .5]]) { const g = new THREE.CylinderGeometry(q.w * .62, q.w * .62, y1 - y0, 18, 5, true, Math.PI / 2, Math.PI); g.scale(1, 1, dd / (q.w * .62)); const p = fromGeo(g); for (let i = 0; i < p.idx.length; i += 3) [p.idx[i + 1], p.idx[i + 2]] = [p.idx[i + 2], p.idx[i + 1]]; for (let i = 0; i < p.nor.length; i++) p.nor[i] *= -1; B.stone.add(p, G.at(0, (y0 + y1) / 2, -.06), '#5a4030'); B.stone.add(block(q.w * 1.25, .08, dd + .1, { seed:sd(), r:.01, s:.1 }), G.at(0, y0 + .0, -dd / 2 - .02), '#5a4636'); B.stone.add(block(q.w * 1.25, .08, dd + .1, { seed:sd(), r:.01, s:.12 }), G.at(0, y1 + .03, -dd / 2 - .02), '#3d2c22'); }
    const log = (u, y, dz, ry, r) => B.wood.add(fromGeo(new THREE.CylinderGeometry(r, r * 1.05, .48, 10, 4).rotateZ(Math.PI / 2), .5), G.at(u, y, dz, 0, ry), '#3a2417', { vary:.2 }); log(-.1, .86, -.3, .3, .055); log(.12, .87, -.36, -.35, .06); log(0, .96, -.33, .05, .05);
    for (let i = 0; i < 15; i++) { const u = (R() - .5) * .5, k = 1 - Math.abs(u) * 1.7, hh = .18 + k * R() * .32, g = new THREE.SphereGeometry(.05 + k * .035, 8, 10), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const t = (p.getY(j) / (.05 + k * .035) + 1) / 2, s = 1 - t * .75; p.setXYZ(j, p.getX(j) * s + Math.sin(t * 4 + i) * .03, t * hh, p.getZ(j) * s * .5); } B[i % 3 ? 'fire' : 'flame'].add(fromGeo(g), G.at(u * (i % 3 ? 1 : .6), .88, -.32 + R() * .1)); }
    for (let i = 0; i < 16; i++) B.fire.add(P.blob(.03, 1.2, .7, 1, { n:7, m:5 }), G.at((R() - .5) * .62, .83, -.2 - R() * .3), '#ffffff');
    glowLists.lamps.push([cx, 1.12, zf - .12, 1.9, 6, [0, .05, .75], .1], [cx, 1.0, zf - .24, .10, 1.1]);
    for (let i = 0; i < 9; i++) B.wood.add(fromGeo(new THREE.CylinderGeometry(.06, .065, .42, 9).rotateX(Math.PI / 2), .4), G.at(-.26 + (i % 5) * .13, FL + .1 + (i / 5 | 0) * .12, -.24), '#7b5a3a', { vary:.3 });
    // 爐架：罐、盤、燭
    P.pot(cx - .85, 2.26, zf + .1, .09, .2, '#8c4a2c'); P.pot(cx - .6, 2.26, zf + .08, .07, .15, '#c9b48c'); B.plain.add(lathe([[0, 0], [.05, 0], [.16, .02], [.17, .03], [.05, .015], [0, .012]], 20), mat(cx + .1, 2.43, zf + .02, 0, 1.35), '#a65f34'); B.plain.add(lathe([[0, 0], [.08, 0], [.1, .1], [.05, .2], [.045, .26], [.06, .28]], 16), mat(cx + .72, 2.26, zf + .1), '#4e6e6c'); B.plain.add(lathe([[0, 0], [.055, 0], [.07, .06], [.055, .13], [.06, .14]], 14), mat(cx + .5, 2.26, zf + .13), '#b98248');
    // 麵包鏟與火鉗
    wood(V(cx + 1.2, FL + .05, -zi + .42), V(cx + 1.16, 2.25, -zi + .1), .035, .035, { tint:'#8a6238', b:.012 }); B.wood.add(block(.26, .4, .022, { b:.01, s:.06, seed:8, warp:p => { if (p[1] > .1) p[0] *= 1 - (p[1] - .1) * 3; } }), mat(cx + 1.16, 2.3, -zi + .09, 0, -.14), '#9a7146'); wood(V(cx + 1.34, FL, -zi + .36), V(cx + 1.3, 1.5, -zi + .07), .03, .03, { tint:'#8a6238', b:.012 });
    box(cx, -zi + d / 2, w, d, 0, CE); P.basket(cx + 1.32, FL, zf - .08, .2, .3); for (let i = 0; i < 7; i++) wood(V(cx + 1.32 + (R() - .5) * .16, FL + .12, zf - .08 + (R() - .5) * .16), V(cx + 1.32 + (R() - .5) * .36, FL + .52, zf - .08 + (R() - .5) * .3), .045, .045, { tint:'#7b5a3a', b:.014 }); }
  // ---- 櫃台 ----
  { const x = 1.62, a = -.75, b = 1.55, h = FL + .98; for (let i = 0; i < 12; i++) { const z = a + (b - a) * (i + .5) / 12; wood(V(x - .28, FL + .06, z), V(x - .28, h - .06, z), .04, (b - a) / 12 - .006, { up:V(0, 0, 1), tint:'#6e472b', vary:.2 }); } for (const z of [a, (a + b) / 2, b]) wood(V(x - .3, FL, z), V(x - .3, h - .03, z), .1, .1, { tint:PAL.dark, chip:3 }); wood(V(x - .31, FL + .08, a), V(x - .31, FL + .08, b), .07, .15, { tint:PAL.dark }); wood(V(x - .31, h - .13, a), V(x - .31, h - .13, b), .07, .1, { tint:PAL.dark });
    for (const z of [a, b]) for (let i = 0; i < 3; i++) wood(V(x - .2 + i * .19, FL + .04, z), V(x - .2 + i * .19, h - .05, z), .04, .18, { up:V(1, 0, 0), tint:'#6e472b' }); for (const k of [0, 1, 2]) wood(V(x - .3 + k * .245, h, a - .1), V(x - .3 + k * .245, h, b + .1), .24, .075, { tint:'#8f6238', chip:4 });
    box(x, (a + b) / 2, .74, b - a + .2, FL, h + .04); const y = h + .04;
    P.basket(x - .05, y, 1.25, .2, .11); for (let i = 0; i < 6; i++) P.loaf(x - .12 + (i % 3) * .09, y + .07 + (i > 2 ? .07 : 0), 1.18 + (i % 2) * .14, 0, .72, i); B.wood.add(block(.42, .03, .62, { b:.01, r:.004, seed:14 }), mat(x - .06, y + .015, .55, .1), '#a57a4a'); P.loaf(x - .08, y + .03, .42, 1, 1, .25); P.loaf(x - .02, y + .03, .7, 0, 1.15);
    B.iron.add(block(.24, .035, .008, { b:.003, s:.05, seed:2 }), mat(x + .13, y + .036, .55, 1.3), '#8a8a86'); B.wood.add(block(.11, .03, .025, { b:.008, seed:3 }), mat(x + .175, y + .04, .39, 1.3), PAL.dark);
    // 天平
    const g = '#a8772e', sx = x - .02, sz = -.18, bz = (p, m) => B.iron.add(p, m, g); bz(lathe([[0, 0], [.1, 0], [.1, .02], [.03, .05], [.016, .1], [.022, .2], [.014, .24], [.014, .38], [.024, .4], [0, .43]], 14, .4), mat(sx, y, sz)); P.bar(V(sx, y + .37, sz - .19), V(sx, y + .385, sz + .19), .014, .018, undefined, B.iron, g); for (const s of [-1, 1]) { bz(lathe([[0, 0], [.05, .006], [.085, .03], [.08, .032], [.045, .012], [0, .008]], 16, .4), mat(sx, y + .12, sz + s * .185)); for (let i = 0; i < 3; i++) { const q = i * 2.094; P.bar(V(sx, y + .375, sz + s * .185), V(sx + Math.cos(q) * .08, y + .15, sz + s * .185 + Math.sin(q) * .08), .004, .004, V(1, 0, 0), B.iron, g); } }
    P.pot(x + .16, y, -.62, .09, .22, '#c9b48c'); P.pot(x - .1, y, -.62, .075, .14, '#8c4a2c'); candle(x + .2, y, .12); }
  // ---- 貨架 ----
  for (const [G, a, b] of [[E, -1.7, .15], [E, .3, 1.75], [K, 1.0, 2.95]]) P.shelf(G, a, b, FL, R);
  // ---- 桌椅 ----
  { const x = -2.64, z = 1.95, y = FL + .78, L = 1.26; for (let i = 0; i < 4; i++) wood(V(x - L / 2, y - .03, z - .3 + i * .2), V(x + L / 2, y - .03, z - .3 + i * .2), .195, .06, { tint:'#80552f', chip:4 }); for (const s of [-1, 1]) { for (const t of [-1, 1]) wood(V(x + s * .5, FL, z + t * .3), V(x + s * .5, y - .07, z + t * .2), .09, .09, { tint:PAL.dark, chip:3 }); wood(V(x + s * .5, y - .1, z - .32), V(x + s * .5, y - .1, z + .32), .08, .09, { tint:PAL.dark }); } wood(V(x - .5, FL + .25, z), V(x + .5, FL + .25, z), .06, .1, { tint:PAL.dark }); box(x, z, L, .8, FL, y);
    for (const s of [1]) { const q = z + s * .64;   // 梯口那邊不放長凳，留出 .9 公尺走道
      wood(V(x - .6, FL + .43, q), V(x + .6, FL + .43, q), .27, .05, { tint:'#7d5433', chip:4 }); for (const t of [-.45, .45]) wood(V(x + t, FL, q), V(x + t, FL + .41, q), .21, .055, { up:V(1, 0, 0), tint:PAL.dark }); box(x, q, 1.2, .27, FL, FL + .56); }
    plate(x - .32, y, z - .15); P.loaf(x - .32, y + .012, z - .15, 0, .65); plate(x + .3, y, z + .14); mug(x - .08, y, z + .2); mug(x + .45, y, z - .16); candle(x + .06, y, z); P.pot(x + .16, y, z - .24, .06, .17, '#c9b48c'); }
  { const x = .15, z = .95, y = P.table(x, z, FL); stool(x - .55, z - .4); stool(x + .1, z + .7); stool(x + .55, z - .42); plate(x - .14, y, z - .12); for (let i = 0; i < 3; i++) P.loaf(x - .16 + i * .05, y + .015 + (i === 1) * .04, z - .12 + (i % 2) * .04, 0, .4, i); mug(x + .18, y, z + .12); mug(x + .14, y, z - .22); candle(x + .02, y, z + .05); }
  // ---- 雜物與吊掛 ----
  P.sack(.35, FL, -zi + .36, .23, .58, 1); P.sack(.72, FL, -zi + .33, .22, .5); P.sack(.55, FL, -zi + .72, .2, .4, 2); box(.53, -zi + .45, .75, .7, FL, FL + .56); P.barrel(-2.3 + -.05, FL, -1.62, .23, .62); box(-2.35, -1.62, .5, .5, FL, FL + .62);
  P.chandelier(.5, 2.02, .3, CE);
  // 乾草藥與蒜串掛在大梁
  for (const [x, z] of [[-.62, -.6], [-.62, -.15], [-.62, 1.5], [1.55, -1.2], [1.55, 1.9]]) P.herbs(x, 2.5, z, x > 0 ? '#8f7f3c' : '#66743a', R);
  P.garlic(-.62, 2.56, .35, 9);
  { const G = frame(0, -.2, 0, 1); for (let i = 0; i < 1; i++) for (let u = 0; u < 13; u++) B.plain.add(block(.075, 1.5, .012, { b:.004, s:[.08, .09, .02], r:.006, seed:sd() }), mat(-1.62 + u * .078, FL + .008, -.95, 0, Math.PI / 2), u % 4 === 1 ? '#c9a45c' : u % 4 === 3 ? '#3c5f63' : '#8f3324', { vary:.12 }); }
  // 白日窗光
  const day = (G, h, k, r) => { const p = G.p(-h.u, (h.v0 + h.v1) / 2, .04); lists.days.push([p.x, p.y, p.z, k, r, [G.N.x, -.12, G.N.z], .12]); };
  day(F, HOLES.shop, 2.2, 8.5); day(F, HOLES.small, .35, 3.4); day(F, { ...HOLES.door, v0:.6 }, 2.2, 8.5); day(W, lh[0], .55, 4); day(K, bh[2], .5, 3.5);
  // 牆的碰撞：正門留 1.36 公尺缺口，牆面兩端各退 .08
  const D = HOLES.door, a = D.u - D.w / 2, b = D.u + D.w / 2; box((-X + a) / 2, Z - TH / 2, a + X, TH, 0, 5.45); box((b + X) / 2, Z - TH / 2, X - b, TH, 0, 5.45); box(D.u, Z - TH / 2, D.w, TH, 2.35, 5.45); box(0, -Z + TH / 2, 2 * X, TH, 0, 5.45); for (const s of [-1, 1]) box(s * (X - TH / 2), 0, TH, 2 * Z, 0, 5.45);
  // 樓梯頂的隔板
  box(ox + .12, (zb + oz) / 2, .08, oz - zb + .3, CE - .02, 5); box((-xi + ox) / 2, oz + .12, ox + xi + .2, .08, CE - .02, 5);
  box(0, 0, 2 * xi, 2 * zi, -.1, FL); box(D.u, Z - .2, D.w, .9, -.1, FL); box(D.u, Z + .36, 1.95, .62, -.1, .15);
  solids.push({ kind:'box', x:a + .07, z:Z - 1.1, w:.12, d:1.25, turn:-.18, y0:FL, y1:2.4 });
  box((ox + xi) / 2, 0, xi - ox, 2 * zi, CE - .02, UP); box((-xi + ox) / 2, (oz + zi) / 2, ox + xi, zi - oz, CE - .02, UP);
  // 天花板條上再墊暗板，封住接縫。放在最後，免得改變其他木料的木紋
  B.wood.add(block(xi - ox + .3, .03, 2 * zi + .3, { b:.004, s:1 }), mat((xi + ox) / 2 + .1, CE + .095, 0), '#1c110a'); B.wood.add(block(ox + xi + .2, .03, zi - oz + .1, { b:.004, s:1 }), mat((ox - xi) / 2 - .05, CE + .095, (zi + oz) / 2 + .1), '#1c110a');
  return solids;
}
