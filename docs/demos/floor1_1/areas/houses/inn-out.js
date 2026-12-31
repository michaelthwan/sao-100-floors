// 旅館外觀的模型：石砌底層、拱門、挑出的露木樓層、正面迴廊、大屋頂連老虎窗和鐘亭。
// 在背景執行緒裡建造，不可碰 DOM。放進場景和換級見 inn-show.js，室內仍在 inn.js。
// 局部座標與 inn.js 相同：+X 為正門，+Z 向南。開口、提燈和屋面高度都要對準 inn.js 的室內和碰撞，不可單獨改。
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { V, n3, smooth, fromGeo, mat, PAL } from '../../shared/buildings/fine-parts.js';
import { start, outer } from '../../shared/buildings/fine-town.js';
const X = 5.85, Z = 4.45, EV = 5.95, RISE = 2.7, SL = RISE / Z, TOP = EV + RISE, UY = 3.3, GX = X + 1.02, J = .22, GREEN = '#3f6a5c';
const D = { tint:PAL.dark }, h1 = (u, w, v0 = 1, v1 = 2.32, rise = .26) => ({ u, w, v0, v1, rise }), h2 = (u, w = 1) => ({ u, w, v0:4.05, v1:5.35, rise:.04 });
const DOOR = { u:-.2, w:1.7, v0:.1, v1:2.82, rise:.62 }, STABLE = { u:3.75, w:2.2, v0:.02, v1:2.5, rise:.62 };
// 石柱托架和迴廊柱的位置（z）。中間兩根讓開正門和提燈
const POSTS = [-4.3, -1.62, 1.9, 4.3], DORMERS = [[-2.5, 1], [1.75, 1], [-1.2, -1], [2.7, -1]], CUP = 3.5;

export function model(level = 1) {
  const c = start(level, 41), { P, B, R, lists, solids } = c, O = outer(c), { sd, frame, wood, tube, block, lathe } = P;
  const E = frame(X + .05, 0, 1, 0), S = frame(0, Z + .05, 0, 1), N = frame(0, -Z - .05, 0, -1), W = frame(-X - .05, 0, -1, 0);   // 牆心要在 inn.js 室內牆的外面，否則石縫透光
  const box = (...a) => { c.hush(() => P.crate(...a)); if (level > 2) c.swap(() => B.wood.add(block(a[3], a[4], a[5], { skip:'-y' }), mat(a[0], a[1] + a[4] / 2, a[2], a[6]), '#8a6238')); };   // 遠級的花箱改用單塊
  const roofY = z => EV + (Z - Math.abs(z)) * SL, sag = p => { if (p.y > EV - .3) { const k = smooth(EV, TOP, p.y); p.y -= .07 * Math.cos(p.x * .27) * k; p.y += (n3(p.x * .8, 3, p.z * .7) - .5) * .05; } };
  // 只有近級看得到室內，才需要窗洞的側板
  const reveal = (G, h, a, b) => { if (level > 1) return; const m = (a + b) / 2, l = b - a, H = h.v1 - h.v0; for (const s of [-1, 1]) B.wood.add(block(.05, H + .1, l, { b:.006, seed:sd() }), G.at(h.u + s * (h.w / 2 + .025), (h.v0 + h.v1) / 2, m), PAL.wood); for (const v of [h.v0 - .025, h.v1 + .025]) B.wood.add(block(h.w + .1, .05, l, { b:.006, seed:sd() }), G.at(h.u, v, m), PAL.wood); };

  // ---- 石砌底層 ----
  const low = [[E, 2 * Z, [DOOR, h1(2.65, 1.1), h1(-2.8, 1.1)], 5, .12], [S, 2 * X, [h1(-3.9, 1.3), h1(4.35, 1)], 16, .1], [N, 2 * X, [h1(-4.3, 1.1), STABLE], 27, .1], [W, 2 * Z, [], 33, .02]];
  for (const [G, L, holes, seed, bias] of low) {
    O.wall(G, { L, y0:0, flat:UY - .12, top:() => UY - .12, holes, seed, bias });
    for (const h of holes) if (h !== DOOR && h !== STABLE) { P.surround(G, h, { T:.2, inn:.05, out:.1, ring:.27 }); O.win(G, h, { cols:2, tr:.62, d:-.14 }); O.glowAt(G, h, .8); reveal(G, h, -.27, .02); }
  }
  P.surround(E, DOOR, { real:level === 1 ? 1 : undefined, T:.2, inn:.05, out:.15, ring:.42, sill:false });
  P.surround(N, STABLE, { T:.2, inn:.05, out:.1, ring:.32, sill:false });
  for (const x of [-1, 1]) for (const z of [-1, 1]) O.pier(x * (X + .05), z * (Z + .05), .34, .29, 0, UY - .42, { cap:1 });
  for (const [G, a, b] of [[E, -Z + .4, DOOR.u - 1.3], [E, DOOR.u + 1.3, Z - .4], [S, -X + .4, X - .4], [N, -X + .4, STABLE.u - 1.5], [N, STABLE.u + 1.5, X - .4], [W, -Z + .4, Z - .4]]) O.course(G, a, b, 0, .5, .15);
  // 門額與敞開的兩扇門。門扇位置對準 inn.js 的碰撞
  B.wood.add(block(DOOR.w + .1, .42, .07, { b:.012, seed:sd() }), E.at(DOOR.u, 2.72, -.19), PAL.dark);
  O.steps(E, DOOR, 2.3);
  for (const s of [-1, 1]) { const G = frame(X - .84, .2 + s * .8, 0, -s); P.planks(G, -.4, .4, .14, 2.46, 0, 4, { bin:B.paint, tint:GREEN }); for (const v of [.5, 2.05]) { P.straps(G, -.36, .36, v, .03); wood(G.p(-.38, v, -.035), G.p(.38, v, -.035), .03, .13, { bin:B.paint, tint:'#355a4e' }); } B.iron.add(fromGeo(new THREE.TorusGeometry(.07, .013, 6, 14), .4), G.at(-s * .3, 1.15, .05), '#a8772e'); }
  // 馬房的兩段門，關着
  { const h = STABLE, q = P.arcOf(h), arch = u => q.cy + Math.sqrt(Math.max(.01, (q.R - .02) ** 2 - (u - h.u) ** 2)); P.planks(N, h.u - 1.1, h.u + 1.1, .06, 1.28, -.08, 8, { tint:'#6b4a2f' }); P.planks(N, h.u - 1.1, h.u + 1.1, 1.32, arch, -.08, 8, { tint:'#6b4a2f' });
    for (const s of [-1, 1]) { for (const v of [.35, 1.05, 1.6]) P.straps(N, h.u + (s < 0 ? -1.06 : .3), h.u + (s < 0 ? -.3 : 1.06), v, -.045); wood(N.p(h.u + s * .12, .35, -.04), N.p(h.u + s * 1.0, 1.05, -.04), .04, .1, D); } wood(N.p(h.u, .06, -.04), N.p(h.u, h.v1 - .05, -.04), .05, .09, D); }

  // ---- 挑出的樓板 ----
  const y = UY - .17;
  for (const s of [-1, 1]) wood(V(-X - .2, y, s * (Z + J + .05)), V(GX + .1, y, s * (Z + J + .05)), .24, .4, { ...D, chip:7, b:.035, r:.016 });
  wood(V(GX + .06, y, -Z - J - .1), V(GX + .06, y, Z + J + .1), .26, .34, { ...D, chip:9, b:.04, r:.018 }); wood(V(-X - .1, y, -Z - J), V(-X - .1, y, Z + J), .22, .3, D);
  for (let i = 0; i < 15; i++) c[i % 2 ? 'hush' : 'keep'](() => { const x = -5.3 + i * .76; for (const s of [-1, 1]) wood(V(x, y - .19, s * (Z - .1)), V(x, y - .19, s * (Z + J + .24)), .16, .17, { ...D, chip:4 }); });
  for (let i = 0; i < 13; i++) c[i % 2 ? 'hush' : 'keep'](() => { const z = -4.2 + i * .7; wood(V(X - .1, y - .02, z), V(GX + .3, y - .02, z), .15, .18, { ...D, chip:4 }); });
  for (const s of [-1, 1]) B.wood.add(block(2 * X, .05, .5, { b:.01, seed:3 }), mat(0, UY - .06, s * (Z + .02)), PAL.board);
  for (let i = 0; i < 5; i++) wood(V(X + .13 + i * .215, UY - .06, -Z - J), V(X + .13 + i * .215, UY - .06, Z + J), .205, .06, { tint:PAL.board, vary:.22, s:.4 });
  // 托架：石托上架彎木
  for (const z of POSTS) { for (const [k, a] of [[.2, 0], [.32, 1]]) B.stone.add(block(.26, .16, k + .1, { b:.03, r:.012, chip:4, cut:.04, seed:sd(), real:level === 1 ? 1 : undefined }), E.at(-z, 2.06 + a * .15, k / 2), PAL.stone); wood(V(X + .16, 2.28, z), V(GX - .02, UY - .32, z), .19, .2, { ...D, bow:-.1, chip:6 }); }
  for (const s of [-1, 1]) for (const x of [-5.4, -2.6, .7, 3.2, 5.4]) if (!(s < 0 && x === -2.6)) wood(V(x, 2.5, s * (Z + .03)), V(x, 3.0, s * (Z + J + .1)), .16, .16, { ...D, bow:-.04 });

  // ---- 露木樓層 ----
  const y1 = 5.72, SU = frame(0, Z + J, 0, 1), NU = frame(0, -Z - J, 0, -1), EU = frame(X + .05, 0, 1, 0), WU = frame(-X - .06, 0, -1, 0), up = { y0:UY, y1 };
  const cross = (a, b) => [[a, 4.0, b, 5.5, .03], [b, 4.0, a, 5.5, -.03]];
  { const holes = [h2(-3.9), h2(.7), h2(4.3)]; O.timber(SU, { ...up, L:2 * X, holes, studs:[-2.9, -1.6, -.35, 1.75, 3.2], braces:[[-2.75, 3.5, -1.75, 5.55, .05], ...cross(1.9, 3.05), [-5.6, 3.5, -4.75, 3.95], [5.6, 3.5, 5.05, 3.95]], rails:[[-1.6, -.35, 4.55]], seed:51 }); holes.forEach(h => reveal(SU, h, -.45, -.1)); }
  { const holes = [h2(3.2), h2(-1), h2(-3.9)]; O.timber(NU, { ...up, L:2 * X, holes, studs:[2.25, 1.1, .05, -2.0, -2.95, 4.2], braces:[[1.2, 3.5, 2.1, 5.55, -.05], [4.45, 3.5, 5.65, 5.4, .06], [-4.75, 3.5, -5.65, 5.1]], rails:[[-2.95, -2, 4.55]], seed:62 }); holes.forEach(h => reveal(NU, h, -.45, -.1)); }
  { const holes = [h2(1.8, 1.5), h2(-1.7)]; O.timber(EU, { ...up, L:2 * Z + .3, holes, studs:[3.15, .62, -.75, -2.7], braces:[[4.2, 3.6, 3.3, 5.5, .05], [-4.2, 3.6, -2.85, 5.5, -.06]], seed:73 }); holes.forEach(h => reveal(EU, h, -.29, -.1)); }
  O.timber(WU, { ...up, L:2 * Z + .3, top:u => Math.max(y1, roofY(u) - .08), holes:[], studs:[-2.2, 0, 2.2], braces:[[-4.1, 3.5, -2.4, 5.5], [4.1, 3.5, 2.4, 5.5]], rails:[[-2.6, 2.6, 6.9]], seed:84 });
  // 通往迴廊的門
  P.planks(EU, -.6, .46, UY + .04, 5.3, .1, 5, { bin:B.paint, tint:GREEN }); for (const v of [3.75, 4.9]) P.straps(EU, -.56, .3, v, .13); wood(EU.p(-.74, 5.37, .1), EU.p(.6, 5.37, .1), .18, .15, D);
  for (const [G, u] of [[SU, -3.9], [SU, .7], [SU, 4.3], [NU, 3.2], [NU, -1], [NU, -3.9]]) { P.shutters(G, h2(u, .94), { tint:GREEN, open:[.07 + R() * .16, .07 + R() * .16] });
    const s = G.N.z, f = u < 0 ? ['#d5382f', '#f2e3d0'] : ['#e7b93d', '#f2e3d0']; box(u * s, 3.8, G.p(u, 0, .3).z, .95, .18, .2); for (let i = 0; i < 4; i++) P.plant(u * s - .34 + i * .23, 4.0, G.p(u, 0, .3).z, .17, 26, f); }

  // ---- 迴廊 ----
  const px = GX - .02, fy = UY - .02;
  for (const z of POSTS) wood(V(px, fy - .1, z), V(px, EV - .16, z), .21, .21, { ...D, up:V(0, 0, 1), chip:6, b:.03 });
  for (let i = 0; i < 3; i++) { const a = POSTS[i], b = POSTS[i + 1], n = Math.round((b - a) / .21); O.rail(V(px, 0, a), V(px, 0, b), fy, n, .98); for (const [z, s] of [[a, 1], [b, -1]]) wood(V(px, 4.9, z + s * .08), V(px, EV - .22, z + s * .74), .15, .17, { ...D, bow:.1, chip:4 }); }
  for (const s of [-1, 1]) { O.rail(V(X + .1, 0, s * (Z - .05)), V(px, 0, s * (Z - .05)), fy, 5, .98); wood(V(X + .1, 5.0, s * 4.3), V(px - .05, EV - .25, s * 4.3), .14, .15, { ...D, bow:.08 }); }
  for (const z of [-2.95, .14, 3.1]) { box(GX + .17, fy + .74, z, .2, .2, 1.5); for (let i = 0; i < 7; i++) P.plant(GX + .17, fy + .96, z - .64 + i * .213, .18, 30, z > 0 && z < 1 ? ['#f2e3d0', '#e7b93d'] : ['#d5382f', '#e07a8a', '#f2e3d0']); }
  P.barrel(X + .45, fy + .05, 3.9, .22, .58); for (let i = 0; i < 4; i++) wood(V(X + .12 + i * .26, EV - .2, -Z), V(X + .12 + i * .26, EV - .2, Z), .25, .04, { tint:PAL.board, s:.4 });

  // ---- 迴廊上的大山牆 ----
  const A = frame(GX, 0, 1, 0), aw = (u, w = .82) => ({ u, w, v0:6.42, v1:7.2, rise:.05 }), beam = (u0, v0, u1, v1, k = .16, d = .1, o = {}) => wood(A.p(u0, v0, d * .5), A.p(u1, v1, d * .5), .17, k, { ...D, up:Math.abs(v1 - v0) > Math.abs(u1 - u0) ? A.U : V(0, 1, 0), chip:4, r:.012, ...o });
  O.timber(A, { L:2 * Z - .1, y0:EV - .25, y1:EV - .06, corner:false, top:u => Math.max(EV - .06, roofY(u) - .08), holes:[aw(-1.18), aw(0), aw(1.18)], seed:95, bias:-.8 });
  beam(-Z, EV - .1, Z, EV - .1, .34, .2, { chip:9, b:.04 }); beam(-2.6, 7.42, 2.6, 7.42, .16, .12); beam(0, 7.45, 0, TOP - .3, .2, .13);
  for (const s of [-1, 1]) { beam(s * 1.95, EV, s * 1.95, roofY(1.95) - .1); beam(s * 2.95, EV, s * 2.95, roofY(2.95) - .1, .14); beam(s * 3.75, EV + .02, s * 2.05, 6.72, .14, .09, { bow:.1 }); beam(s * 1.15, 7.45, s * .12, 8.2, .14, .09, { bow:-.08 }); }

  // ---- 屋面 ----
  const a0 = -X - .5, b0 = GX + .52, dz = 3.62, dh = .84, de = 7.32, ds = .95, dr = de + dh * ds, over = (x, z) => DORMERS.find(([u, s]) => Math.abs(x - u) < dh - .04 && z * s < dz - .06 && z * s > 2.35);
  const ridge = O.gable({ axis:'x', c:0, half:Z, a:a0, b:b0, eave:EV, sl:SL, ov:.5, world:sag, seed:7, ...(level > 2 ? { r:.17, pitch:.46, exp:.6 } : { r:.142, pitch:.33, exp:.42 }), keep:(x, y, z) => !over(x, z) && !(Math.abs(x + X - .62) < .45 && Math.abs(z) < .65) && !(Math.abs(x - CUP) < .45 && Math.abs(z) < .4) });
  P.ridge(V(a0 - .04, ridge + .24, 0), V(b0 + .04, ridge + .24, 0), .2, sag);
  for (let i = 0; i < 16; i++) c.hush(() => { for (const s of [-1, 1]) { const x = -5.7 + i * .82; wood(V(x, EV - .47 * SL + .03, s * (Z + .46)), V(x, EV + .3 * SL, s * (Z - .3)), .12, .15, { world:sag }); } });
  const verge = (G, out, big) => { const m = (a, b, k, h, o) => wood(a, b, k, h, { ...D, world:sag, ...o }); for (const s of [-1, 1]) { m(G.p(s * (Z + .5), EV - .5 * SL + .07, out), G.p(0, TOP + .09, out), .15, .36, { chip:6 }); if (!big) continue; m(G.p(s * (Z - .1), EV - .1, -.3), G.p(s * (Z - .1), EV - .1, out + .12), .24, .26, { chip:6 }); m(G.p(s * 2.35, roofY(2.35) - .1, -.3), G.p(s * 2.35, roofY(2.35) - .1, out + .1), .2, .22, { chip:5 }); } m(G.p(0, TOP - .1, -.4), G.p(0, TOP - .1, out + .3), .3, .36, { chip:9, b:.05, r:.02 }); };
  for (const s of [-1, 1]) wood(V(X - .1, EV - .06, s * (Z + .02)), V(GX + .05, EV - .06, s * (Z + .02)), .2, .34, D);
  // 山牆挑簷的底板，封住瓦下的板縫
  for (const s of [-1, 1]) B.wood.add(block(b0 - GX + .1, .02, (Z + .5) * Math.hypot(1, SL), { b:.005, s:.6, seed:5, skip:'+y' }), mat((GX + b0) / 2 - .05, EV + SL * (Z - .5) / 2 + .075, s * (Z + .5) / 2, 0, s * Math.atan(SL)), PAL.dark, { world:sag });
  verge(A, .4, true); verge(WU, .36, false);
  // 老虎窗
  for (const [u, s] of DORMERS) {
    const G = frame(u, s * dz, 0, s), h = { u:0, w:.92, v0:6.72, v1:7.4, rise:.05 }, face = roofY(dz) + .05, dy = q => de + (dh - Math.abs(q)) * ds, m = (u0, v0, u1, v1, k = .13, d = .1) => wood(G.p(u0, v0, d * .5), G.p(u1, v1, d * .5), .15, k, { ...D, up:Math.abs(v1 - v0) > Math.abs(u1 - u0) ? G.U : V(0, 1, 0) });
    O.wall(G, { L:2 * dh, y0:face, flat:de, top:q => dy(q) - .05, holes:[h], seed:101 + u * 3 | 0, bias:-.6, plainCorner:1, courses:false }); O.win(G, h, { d:-.05, fw:.06, tr:0 }); O.glowAt(G, h, .7);
    for (const k of [-1, 1]) { m(k * (dh - .07), face, k * (dh - .07), de + .04, .15, .13); m(k * .53, face, k * .53, 7.45, .12); } m(-dh - .03, face + .06, dh + .03, face + .06, .15, .2); m(-dh, 7.47, dh, 7.47, .13, .14);
    // 兩側板牆
    for (const k of [-1, 1]) { const n = level > 2 ? 2 : 5, x = u + k * (dh - .03); for (let i = 0; i < n; i++) { const v = face + (de + .06 - face) * (i + .5) / n, back = Z - (v - EV) / SL - .25; if (dz - back > .1) wood(V(x, v, s * (dz - .03)), V(x, v, s * back), .05, (de + .06 - face) / n + .02, { tint:PAL.wood, vary:.25 }); } }
    const far = Z - (dr + .1 - EV) / SL, r = O.gable({ axis:'z', c:u, half:dh, a:s > 0 ? far : -dz - .3, b:s > 0 ? dz + .3 : -far, eave:de, sl:ds, ov:.2, world:sag, seed:u * 5 + 40 | 0, r:.11, pitch:.27, exp:.34, lift:.1, keep:(x, q, z) => q > roofY(z) + .1 });
    P.ridge(V(u, r + .17, s * (far + .1)), V(u, r + .17, s * (dz + .34)), .15, sag);
    for (const k of [-1, 1]) wood(G.p(k * (dh + .2), de - .2 * ds + .04, .22), G.p(0, r + .06, .22), .1, .2, { ...D, world:sag });
  }
  O.chimney(-X + .62, 0, 6.9, 9.55, 1.02, 1.4, 2);

  // ---- 脊上的鐘亭：主旅館的記號 ----
  { const t = TOP + .08, r = .5, q = (x, y, z) => V(CUP + x, y, z); for (const a of [-1, 1]) for (const b of [-1, 1]) wood(q(a * r, t - .45, b * r), q(a * r, t + 1.5, b * r), .15, .15, D);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const v = t - .3 + i * .19; wood(q(-r, v, s * (r + .02)), q(r, v, s * (r + .02)), .05, .185, { tint:PAL.wood }); wood(q(s * (r + .02), v, -r), q(s * (r + .02), v, r), .05, .185, { tint:PAL.wood }); }
    for (const v of [t + .48, t + 1.45]) for (const s of [-1, 1]) { wood(q(-r - .1, v, s * r), q(r + .1, v, s * r), .16, .12, D); wood(q(s * r, v, -r - .1), q(s * r, v, r + .1), .16, .12, D); }
    wood(q(-r, t + 1.3, 0), q(r, t + 1.3, 0), .09, .1, D); B.iron.add(lathe([[0, .34], [.05, .33], [.11, .28], [.135, .14], [.16, .05], [.21, 0], [.19, 0], [.13, .06]], 16, .5), mat(CUP, t + .86, 0), '#a8772e');
    O.cone(CUP, 0, .92, t + 1.42, 1.25, { pitch:.26, rt:.1, exp:.28, top:.1 }); B.wood.add(fromGeo(new THREE.CylinderGeometry(.8, .8, .05, 12)), mat(CUP, t + 1.5, 0), PAL.board);
    const v = t + 2.52; P.bar(q(0, v, 0), q(0, v + .75, 0), .03, .03, V(1, 0, 0)); P.bar(q(-.3, v + .42, 0), q(.3, v + .42, 0), .02, .02); B.iron.add(P.blob(.06, 1, 1, 1, { r:0, n:8, m:6 }), mat(CUP, v + .12, 0), '#a8772e');
    // 風向標：高腳酒杯
    B.iron.add(lathe([[0, 0], [.08, .01], [.02, .04], [.02, .13], [.09, .2], [.1, .32], [.08, .32], [.06, .22]], 10, .5), mat(CUP, v + .72, 0), '#a8772e'); }

  // ---- 提燈。正門兩盞的位置對準 inn.js 的 addLamp ----
  // 門邊石塊離燈只有 30 公分，烘光取小值，其餘交給實燈
  for (const z of [1.62, -1.22]) O.hook(E, -z, 2.42, .27, .95, .16);
  O.hook(N, 2.1, 2.5, .42, .9, .3); O.hook(S, .7, 2.5, .42, .9, .3);
  P.lantern(V(GX + .38, TOP - .98, 0), 1.15, .6, .55); for (const z of [-3, 3.1]) P.lantern(V(X + .62, 5.1, z), .85, .62, .28);

  // ---- 掛牌：床與酒杯 ----
  { const sh = new THREE.Shape(); sh.moveTo(-.4, -.34); sh.quadraticCurveTo(0, -.5, .4, -.34); sh.lineTo(.46, .2); sh.quadraticCurveTo(.4, .32, .26, .3); sh.quadraticCurveTo(.16, .44, 0, .44); sh.quadraticCurveTo(-.16, .44, -.26, .3); sh.quadraticCurveTo(-.4, .32, -.46, .2); sh.lineTo(-.4, -.34);
    const G = '#e0a84a', b = (w, h, d = .03) => block(w, h, d, { b:.006, seed:4 });
    O.sign(frame(GX + .19, 0, 1, 0), 2.95, UY - .05, put => { put(b(.56, .05), 0, -.17, 0, 0, G); put(b(.045, .34), -.28, -.12, 0, 0, G); put(b(.045, .2), .28, -.18, 0, 0, G); put(b(.13, .07), -.18, -.11, .004, 0, '#f0e6cc'); put(b(.34, .08), .07, -.11, .004, 0, '#a5432c');
      put(lathe([[0, 0], [.075, .005], [.018, .035], [.018, .1], [.08, .16], [.095, .27], [.08, .27], [.05, .17]], 12, .5), 0, .02, 0, 0, G); }, { shape:sh, out:1.15, s:1.12 }); }

  // ---- 馬房雜物：地上的都在 inn.js 原有的碰撞盒內，其餘貼牆 ----
  P.barrel(2.62, .02, -Z - .42, .27, .8); { const x = 3.3, z = -Z - .42; for (let i = 0; i < 2; i++) { B.plain.add(block(.66, .36, .46, { b:.03, seed:7 + i }), mat(x, .2 + i * .37, z, i * .08), i ? '#c9a24e' : '#b8913f', { vary:.1 }); for (const k of [-.18, .18]) B.plain.add(block(.02, .37, .47, { b:.003, seed:3 }), mat(x + k, .2 + i * .37, z, i * .08), '#6e5230'); }
    const q = P.GREEN; for (let i = 0; i < 90; i++) P.leaf(V(x + (R() - .5) * .66, .06 + R() * .74, z - .23 - R() * .03), V(0, .1, -1), .06, ['#d9b660', '#c49b45', '#e4c878'][i % 3], R); }
  wood(V(-2.1, .47, -Z - .38), V(-.3, .47, -Z - .38), .34, .07, { tint:'#7d5433', chip:4 }); for (const x of [-1.9, -.5]) wood(V(x, 0, -Z - .38), V(x, .44, -Z - .38), .28, .09, D);
  { const M = N.at(-1.15, .62, .24, 0, 0, -.1), put = (g, m, t = PAL.wood) => B.wood.add(fromGeo(g, .4), M.clone().multiply(m), t, { vary:.15 }); put(new THREE.TorusGeometry(.5, .045, 6, 22), mat(0, 0, 0)); B.iron.add(fromGeo(new THREE.CylinderGeometry(.55, .55, .06, 22, 1, true).rotateX(Math.PI / 2), .5), M, PAL.iron); put(new THREE.CylinderGeometry(.09, .09, .16, 10).rotateX(Math.PI / 2), mat(0, 0, 0), PAL.dark); for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(1, .045, .035), mat(0, 0, 0, 0, 0, i * Math.PI / 5)); }
  // 馬具、草叉、拴馬環
  { const peg = u => wood(N.p(u, 1.72, .02), N.p(u, 1.74, .2), .05, .05); wood(N.p(-.35, 1.7, .08), N.p(1.75, 1.7, .08), .05, .16, { tint:PAL.wood }); for (const u of [-.1, .5, 1.1, 1.6]) peg(u);
    B.plain.add(fromGeo(new THREE.TorusGeometry(.2, .06, 7, 16).scale(.8, 1.15, 1)), N.at(.5, 1.48, .16), '#6d3f24'); tube([N.p(1.02, 1.7, .17), N.p(.98, 1.35, .16), N.p(1.1, 1.18, .16), N.p(1.22, 1.35, .16), N.p(1.16, 1.7, .17)], .016, 16, B.plain, '#5a3420'); tube([N.p(-.16, 1.7, .17), N.p(-.24, 1.3, .15), N.p(-.1, 1.12, .16), N.p(.04, 1.3, .15), N.p(-.04, 1.7, .17)], .02, 16, B.plain, '#b59a68');
    wood(N.p(1.62, .03, .3), N.p(1.5, 1.62, .13), .035, .035, { tint:'#8a6238' }); for (const k of [-.09, 0, .09]) P.bar(N.p(1.5 + k, 1.6, .14), N.p(1.48 + k, 1.92, .13), .014, .014); P.bar(N.p(1.4, 1.62, .14), N.p(1.6, 1.62, .14), .016, .016);
    for (const [G, u] of [[E, 3.75], [E, -3.8], [N, 5.2]]) { B.iron.add(fromGeo(new THREE.TorusGeometry(.085, .014, 6, 14), .5), G.at(u, 1.15, .17), PAL.iron); B.iron.add(block(.09, .09, .05, { b:.01, seed:2 }), G.at(u, 1.25, .13), PAL.iron); }
    // 門上的馬蹄鐵
    B.iron.add(fromGeo(new THREE.TorusGeometry(.12, .026, 5, 14, 4.6).rotateZ(-.73), .5), N.at(STABLE.u, 2.95, .15), PAL.iron); }
  O.vine(S, 1.9, 1.0, 3.0, 5, 95, 12); O.vine(S, -2.2, -.7, 2.6, 4, 70, 15);
  return { outside:B, inside:null, lists, solids:[] };
}
