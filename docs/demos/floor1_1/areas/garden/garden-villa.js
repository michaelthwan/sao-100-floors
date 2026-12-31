// 水池別墅的外形：淺色石砌，下層連拱涼廊，上層拱窗和石欄陽台，四坡瓦頂上有小望樓。
// 寫法和 fine-bakery.js 相同，也在背景執行緒裡跑，不可碰 DOM。原點為平台面的中心，+Z 為南。
// 柱、角墩和內牆的位置要和 garden-solids.js 一致。
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { V, fromGeo, mat, PAL } from '../../shared/buildings/fine-parts.js';
import { start, outer } from '../../shared/buildings/fine-town.js';

const { PI, abs, sin, cos, hypot, sign } = Math;
const W = 6.45, D = 4, IN = 2.7, F = .45, MID = 3.45, TOP = 6.5, SPRING = F + 2.08, OV = .58, SL = .5;
const PALE = '#e9e0cc', CREAM = '#ddd1b8', DEEP = '#c9bb9f', LIME = '#f4ecda', FRAME = '#54685f';
const BAYS = Array.from({ length:7 }, (_, i) => (i - 3) * 1.72), COLUMNS = BAYS.slice(0, 6).map(u => u + .86);
export const info = { name:'garden-villa' };

export function model(level = 1) {
  const c = start(level, 23), { P, B, R, lists } = c, O = outer(c), far = level > 2, { frame, block, wood, lathe, sd } = P;
  const S = frame(0, D, 0, 1), N = frame(0, -D, 0, -1), E = frame(W, 0, 1, 0), X = frame(-W, 0, -1, 0);
  if (far) B.stone.least = .2;
  const stone = (w, h, d, m, tint = PALE, o = {}) => B.stone.add(block(w, h, d, { b:.025, s:.12, r:.008, chip:2, cut:.03, seed:sd(), ...o }), m, tint, { vary:.12 });
  // 一排石。邊緣的倒角由浮雕圖集讀回
  const course = (G, a, b, y, h, d, w, tint) => { const n = Math.max(1, Math.round((b - a) / w)), l = (b - a) / n; for (let i = 0; i < n; i++) stone(l - .012, h, d + .2, G.at(a + l * (i + .5), y + h / 2, d / 2 - .1), tint, { real:0, skip:'-z' }); };
  // 旋出來的石件。遠級的取點由共用零件減少
  const turned = (pts, n, m, tint = PALE) => B.stone.add(lathe(pts, n, .3), m, tint, { vary:.1 });
  // 拱圈。遠級整圈一件
  function arch(G, h, o = {}) {
    if (!far) return P.surround(G, h, { tint:PALE, ...o });
    const r = h.w / 2, y = h.v1 - r, ring = o.ring ?? .2, d = (o.T ?? .2) + (o.out ?? .06), s = new THREE.Shape(), foot = o.jamb === false ? 0 : y - h.v0;
    s.moveTo(-r - ring, -foot); s.lineTo(-r - ring, 0); s.absarc(0, 0, r + ring, PI, 0, true); s.lineTo(r + ring, -foot); s.lineTo(r, -foot); s.lineTo(r, 0); s.absarc(0, 0, r, 0, PI, false); s.lineTo(-r, -foot); s.closePath();
    const p = fromGeo(new THREE.ExtrudeGeometry(s, { depth:d, bevelEnabled:false, curveSegments:3 }));
    // 背面和拱圈外側看不到
    p.idx = p.idx.filter((_, i) => { const t = p.idx.slice(i - i % 3, i - i % 3 + 3), g = k => t.reduce((a, j) => a + p.nor[j * 3 + k], 0) / 3, at = k => t.reduce((a, j) => a + p.pos[j * 3 + k], 0) / 3; return g(2) > .5 || abs(g(2)) < .5 && g(0) * at(0) + g(1) * Math.max(0, at(1)) < 0; });
    B.stone.add(p, G.at(h.u, y, (o.out ?? .06) - d), PALE, { vary:.08 });
    if (o.sill !== false) stone(h.w + .5, .14, .34, G.at(h.u, h.v0 - .07, .04), PALE);
  }
  const round = (u, v0, v1, w) => ({ u, v0, v1, w, rise:w / 2 });
  // 上層的窗離地遠，看不清鉛條，用素玻璃
  const { add } = B.iron;
  function glazed(G, h, o = {}) { if (h.v0 > MID) B.iron.add = () => B.iron; P.windowIn(G, h, { cols:2, tr:.62, d:-.14, tint:FRAME, fw:.07, ...o }); B.iron.add = add; O.glowAt(G, h, .8); }
  // 遠級的牆是一片開了窗洞的平面，洞和窗剛好吻合
  const sheet = (G, { L, y0, flat, holes = [] }) => {
    const s = new THREE.Shape([[-L / 2, y0], [L / 2, y0], [L / 2, flat], [-L / 2, flat]].map(p => new THREE.Vector2(...p)));
    for (const h of holes) { const a = h.w / 2, v = Math.max(y0 + .01, h.v0), t = h.v1 - a, q = a * .707; s.holes.push(new THREE.Path([[h.u - a, v], [h.u + a, v], [h.u + a, t], [h.u + q, t + q], [h.u, Math.min(flat - .01, h.v1)], [h.u - q, t + q], [h.u - a, t]].map(p => new THREE.Vector2(...p)))); }
    B.plaster.add(fromGeo(new THREE.ShapeGeometry(s)), G.at(0, 0, 0), LIME, { keep:true });
  };
  const wall = (G, o) => far ? sheet(G, o) : O.wall(G, { step:.15, plainCorner:1, lime:LIME, bias:-.62, ...o });

  // ---- 地台：一圈石、壓邊和涼廊鋪面
  for (const [G, half] of [[frame(0, D + .24, 0, 1), W + .24], [frame(0, -D - .24, 0, -1), W + .24], [frame(W + .24, 0, 1, 0), D + .24], [frame(-W - .24, 0, -1, 0), D + .24]]) {
    if (far) stone(half * 2, .36, .3, G.at(0, .18, -.13), DEEP); else course(G, -half, half, 0, .37, .06, .78, DEEP);
    const n = far ? 1 : Math.round(half * 2 / .95), l = (half * 2 + .16) / n;
    for (let i = 0; i < n; i++) stone(l - .012, .1, .46, G.at(-half - .08 + l * (i + .5), F - .05, -.13), PALE, { real:0 });
  }
  stone(W * 2 + .2, .1, D * 2 + .2, mat(0, F - .09, 0), DEEP, { chip:0 });
  if (!far) for (const s of [-1, 1]) for (let i = 0; i < 13; i++) for (let j = 0; j < 2; j++) stone(.965, .06, .64, mat(-W + .5 + i * .992, F - .025, s * (IN + .34 + j * .66)), (i + j) % 2 ? PALE : CREAM, { real:0, skip:'-y' });
  // 石級兩旁的石墩和花盆
  for (const [G, half] of [[S, 2.55], [N, 2.55], [X, 1.1]]) for (const q of [-1, 1]) {
    const u = q * (half + .52); stone(.36, F + .02, 1.08, G.at(u, F / 2 - .02, .66), CREAM, { real:level === 1 ? 1 : undefined, chip:4 }); stone(.44, .08, 1.16, G.at(u, F + .03, .66), PALE, { chip:3 });
    const p = G.p(u, F + .07, .92); P.pot(p.x, p.y, p.z, .17, .3, '#b8653f'); P.plant(p.x, p.y + .34, p.z, .24, 28, ['#8f7fd0', '#b9aee6', '#f2ecf8']);
  }

  // ---- 下層：內牆和門窗
  for (const [G, seed] of [[frame(0, IN, 0, 1), 5], [frame(0, -IN, 0, -1), 9]]) {
    const holes = BAYS.map((u, i) => i === 3 ? round(u, F, F + 2.42, 1.16) : round(u, F + .02, F + 2.2, .9));
    wall(G, { L:W * 2, y0:F - .12, flat:MID, top:() => MID, holes, seed, bias:-.55 });
    holes.forEach((h, i) => {
      arch(G, h, { sill:false, ring:.17, out:.06, T:.16, inn:0 });
      if (i !== 3) return glazed(G, h);
      const top = u => h.v1 - h.w / 2 + Math.sqrt(Math.max(.01, h.w * h.w / 4 - (u - h.u) ** 2));
      P.planks(G, h.u - h.w / 2, h.u + h.w / 2, h.v0, u => top(u) - .01, -.12, 8, { tint:'#6e4a2c' });
      for (const v of [.42, 1.5]) for (const q of [-1, 1]) P.straps(G, h.u + (q < 0 ? -.55 : .1), h.u + (q < 0 ? -.1 : .55), F + v, -.085);
    });
  }
  // 山牆兩側：中間是門窗，兩端是涼廊的小拱
  for (const [G, west] of [[E, false], [X, true]]) {
    const ends = [-1, 1].map(s => round(s * 3.13, F, F + 2.42, .86)), mids = west ? [round(0, F, F + 2.5, 1.4), round(-1.75, F + .75, F + 2.3, .72), round(1.75, F + .75, F + 2.3, .72)] : [-1.5, 0, 1.5].map(u => round(u, F + .75, F + 2.35, .8));
    wall(G, { L:D * 2, y0:F - .12, flat:MID, top:() => MID, holes:[...ends, ...mids], seed:west ? 13 : 17, bias:-.45 });
    for (const h of ends) { arch(G, h, { sill:false, ring:.17, out:.05, T:.3, inn:0, jamb:false });
      const back = G.p(h.u, 0, -.36); wall(frame(back.x, back.z, -G.N.x, 0), { L:1.3, y0:F, flat:MID, top:() => MID, holes:[{ ...h, u:0 }], seed:21, bias:-1, courses:false, core:0 }); }
    mids.forEach((h, i) => {
      const gate = west && !i; arch(G, h, { sill:!gate, ring:gate ? .27 : .18, out:gate ? .12 : .07, T:.16, inn:0, real:gate && level === 1 ? 1 : undefined });
      if (!gate) return glazed(G, h);
      const top = u => h.v1 - h.w / 2 + Math.sqrt(Math.max(.01, h.w * h.w / 4 - u * u));
      P.planks(G, -h.w / 2, h.w / 2, F, u => top(u) - .01, -.12, 9, { tint:'#6e4a2c' }); for (const v of [.42, 1.55]) for (const q of [-1, 1]) P.straps(G, q < 0 ? -.67 : .1, q < 0 ? -.1 : .67, F + v, -.085);
    });
    if (west) for (const s of [-1, 1]) O.hook(G, s * 1.12, F + 2.15, .42, .95, .8);
  }

  // ---- 連拱：角墩、圓柱、拱圈
  const bell = [[.145, 0], [.15, .02], [.142, .045], [.128, .06], [.13, .1], [.142, .17], [.17, .235], [.196, .27], [.2, .29]];
  const shaft = [[.215, 0], [.222, .025], [.215, .055], [.185, .07], [.172, .09], [.178, .112], [.192, .125], [.192, .15], [.162, .17], [.152, .2], [.154, .55], [.150, 1.0], [.142, 1.4], [.130, 1.60], [.130, 1.62]];
  // 柱頭的葉：底貼柱身，葉尖向外捲
  const leaf = (w, h, out) => { const g = new THREE.PlaneGeometry(w, h, 2, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h + .5, x = p.getX(i); p.setX(i, x * (t > .9 ? .35 : 1 - .3 * t)); p.setY(i, (t < .9 ? t : .82) * h); p.setZ(i, out * t * t + (t > .9 ? .012 : 0) - x * x * 3 + .004); } g.computeVertexNormals(); return fromGeo(g, .5); };
  const low = level < 2 && leaf(.085, .13, .035), tall = level < 2 && leaf(.10, .235, .085);
  for (const G of [S, N]) {
    const holes = BAYS.map(u => round(u, SPRING - .3, SPRING + .64, 1.28));
    wall(G, { L:W * 2, y0:SPRING + .01, flat:MID, top:() => MID, holes, seed:G === S ? 31 : 37, bias:-1, courses:false, core:0 });
    const b = G.p(0, 0, -.38); wall(frame(b.x, b.z, 0, -G.N.z), { L:W * 2, y0:SPRING + .01, flat:MID, top:() => MID, holes, seed:41, bias:-1, courses:false, core:0 });
    for (const h of holes) { const g = { ...h, v0:SPRING }; arch(G, g, { sill:false, jamb:false, ring:.19, out:.05, T:.35, inn:0, real:0 }); }
    for (const u of COLUMNS) {
      stone(.44, .1, .44, G.at(u, F + .05, -.2), CREAM, { real:0, chip:2 });
      turned(shaft, 18, G.at(u, F + .1, -.2)); turned(bell, 18, G.at(u, F + 1.72, -.2)); stone(.45, .075, .45, G.at(u, SPRING - .035, -.2), PALE, { real:0, chip:1 });
      if (level < 2) for (let i = 0; i < 8; i++) { const a = i * PI / 4, M = G.at(u, F + 1.78, -.2).multiply(mat(0, 0, 0, a)); B.stone.add(i % 2 ? tall : low, M.clone().multiply(mat(0, 0, .126)), PALE, { vary:.08 }); if (i % 2) B.stone.add(P.blob(.03, 1, 1, .8, { n:6, m:3, r:.05 }), M.multiply(mat(0, .225, .226)), PALE); }
    }
    for (const s of [-1, 1]) {
      const n = 5, h = (SPRING - F - .28) / n; stone(.54, .2, .54, G.at(s * (W - .22), F + .1, -.22), CREAM, { real:level === 1 ? 1 : undefined, chip:3 });
      if (far) stone(.45, SPRING - F - .28, .45, G.at(s * (W - .22), F + .2 + n * h / 2, -.22)); else for (let i = 0; i < n; i++) stone(.45 + (i % 2) * .02, h - .012, .45 + ((i + 1) % 2) * .02, G.at(s * (W - .22), F + .2 + h * (i + .5), -.22), i % 2 ? PALE : CREAM, { real:0, chip:3 });
      stone(.55, .085, .55, G.at(s * (W - .22), SPRING - .04, -.22), PALE, { chip:2 });
    }
    // 拱肩的圓飾
    if (level < 2) COLUMNS.forEach(u => turned([[0, .05], [.05, .045], [.075, .02], [.1, .02], [.115, .035], [.135, .03], [.14, 0]].reverse(), 10, G.at(u, SPRING + .55, .055, 0, 0, PI / 2), CREAM));
    // 涼廊的木天花和提燈
    const m = G.p(0, MID - .06, -.66); B.wood.add(block(W * 2 - .5, .04, 1.3, { b:.01, s:1, seed:3 }), mat(m.x, m.y, m.z), PAL.board, { vary:.1 });
    if (!far) for (let u = -6; u < 6.1; u += .6) wood(G.p(u, MID - .15, -.36), G.p(u, MID - .15, -1.3), .1, .14, { chip:1 });
    for (const i of [1, 5]) { const p = G.p(BAYS[i], F + 2.06, -.62); P.lantern(p, .95, .9, .75); }
  }

  // ---- 腰線
  for (const [G, half] of [[S, W], [N, W], [E, D], [X, D]]) for (const [y, h, d, tint, w] of [[MID - .04, .12, .10, CREAM, 1.1], [MID + .08, .11, .2, PALE, 1.4]]) {
    if (far) { if (d > .15) stone(half * 2 + .3, .2, .3, G.at(0, MID + .06, .02), tint); } else course(G, -half - d, half + d, y, h, d, w, tint);
  }

  // ---- 上層：拱窗、角石。中間三格為落地窗，外有石欄陽台
  const upper = u => round(u, MID + .82, MID + 2.36, .84), tallWindow = u => round(u, MID + .2, MID + 2.36, .92);
  for (const G of [S, N]) {
    const holes = BAYS.map((u, i) => i > 1 && i < 5 ? tallWindow(u) : upper(u));
    wall(G, { L:W * 2, y0:MID, flat:TOP, top:() => TOP, holes, seed:G === S ? 43 : 47, bias:-.62 });
    holes.forEach((h, i) => { arch(G, h, { sill:i < 2 || i > 4, ring:.19, out:.08, T:.16, inn:0 }); glazed(G, h); });
    // 陽台：托石、地板、欄杆
    const hw = 2.72, out = .62; for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 1.72; stone(.2, .2, .56, G.at(u, MID - .06, .26), CREAM, { real:level === 1 ? 1 : undefined, chip:2 }); if (!far) stone(.17, .16, .34, G.at(u, MID - .23, .15), CREAM); }
    stone(hw * 2 + .1, .12, out + .1, G.at(0, MID + .13, out / 2), PALE, { real:level === 1 ? 1 : undefined, chip:5 });
    const rail = (a, b, da, db) => { const A = G.p(a, 0, da), C = G.p(b, 0, db), l = A.distanceTo(C), side = da !== db, at = (t, y) => G.at(a + (b - a) * t, y, da + (db - da) * t, 0, side ? PI / 2 : 0), n = Math.round(l / .27);
      stone(l, .07, .15, at(.5, MID + .225), CREAM); stone(l + .04, .09, .19, at(.5, MID + .79), PALE, { real:level === 1 ? 1 : undefined });
      if (far) stone(l, .4, .05, at(.5, MID + .5), DEEP); else for (let i = 0; i < n; i++) turned([[.05, 0], [.032, .06], [.058, .17], [.056, .24], [.028, .39], [.05, .45], [.05, .5]], 8, at((i + .5) / n, MID + .255), PALE); };
    for (let i = 0; i < 3; i++) rail(-hw + i * hw * 2 / 3 + .08, -hw + (i + 1) * hw * 2 / 3 - .08, out, out); for (const s of [-1, 1]) rail(s * hw, s * hw, .06, out - .08);
    for (let i = 0; i < 4; i++) { const u = -hw + i * hw * 2 / 3; stone(.2, .66, .2, G.at(u, MID + .52, out), PALE); stone(.25, .06, .25, G.at(u, MID + .87, out), PALE); if (level < 3 && i % 3 === 0) turned([[.07, 0], [.09, .03], [.05, .06], [.09, .13], [.1, .18], [.06, .26], [0, .29]], 14, G.at(u, MID + .9, out)); }
    // 窗台花
    for (const i of [0, 1, 5, 6]) { const p = G.p(BAYS[i], MID + .84, .16); if (level < 3) wood(G.p(BAYS[i] - .4, MID + .82, .19), G.p(BAYS[i] + .4, MID + .82, .19), .18, .15, { tint:'#7b5a3c', chip:1 }); for (const q of [-.24, 0, .24]) P.plant(p.x + q, p.y + .08, p.z + G.N.z * .03, .15, 14, ['#8f7fd0', '#cbbff0', '#e07a86']); }
  }
  for (const [G, seed] of [[E, 53], [X, 59]]) {
    const holes = [-2.1, 0, 2.1].map(upper); wall(G, { L:D * 2, y0:MID, flat:TOP, top:() => TOP, holes, seed, bias:-.55 });
    for (const h of holes) { arch(G, h, { ring:.19, out:.08, T:.16, inn:0 }); glazed(G, h); }
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const n = far ? 1 : 8, y0 = MID + .2, h = (TOP - .36 - y0) / n; for (let i = 0; i < n; i++) { const k = i % 2, w = far ? .45 : k ? .56 : .36, d = far ? .45 : k ? .36 : .56; stone(w, h - .012, d, mat(a * (W + .05 - w / 2), y0 + h * (i + .5), b * (D + .05 - d / 2)), k ? PALE : CREAM, { real:0, chip:3 }); } }

  // ---- 簷下：一排托石和兩層線腳
  for (const [G, half] of [[S, W], [N, W], [E, D], [X, D]]) {
    if (far) { stone(half * 2 + .3, .3, .3, G.at(0, TOP - .16, .02), PALE); continue; }
    course(G, -half - .1, half + .1, TOP - .34, .09, .1, 1.3, CREAM); course(G, -half - .24, half + .24, TOP - .07, .11, .24, 1.3, PALE);
    for (let n = Math.round(half * 2 / .43), i = 0; i <= n; i++) stone(.13, .18, .2, G.at(-half + half * 2 * i / n, TOP - .165, .09), i % 2 ? PALE : CREAM, { real:0 });
  }

  // ---- 四坡瓦頂
  const eave = TOP + .1, cs = 1 / hypot(1, SL), sn = SL * cs, crown = eave + (D + OV) * SL, tiles = far ? { r:.17, pitch:.4, exp:.56 } : { r:.142, pitch:.325, exp:.42 };
  for (const s of [1, -1]) {
    P.roof({ O:V(0, eave, s * (D + OV)), S:V(0, sn, -s * cs), N:V(0, cs, s * sn), W:(W + OV) * 2, Len:(D + OV) / cs, seed:3 + s, keep:(x, l) => abs(x) < W + OV - l * cs + .02 && !(abs(x) < 1.0 && l * cs > D + OV - .76), plain:s < 0 && level === 1, ...tiles });
    P.roof({ O:V(s * (W + OV), eave, 0), S:V(-s * cs, sn, 0), N:V(s * sn, cs, 0), W:(D + OV) * 2, Len:(D + OV) / cs, seed:8 + s, plain:level === 1, keep:(x, l) => abs(x) < D + OV - l * cs + .02, ...tiles });
    for (const a of [1, -1]) P.ridge(V(a * (W + OV + .02), eave + .13, s * (D + OV + .02)), V(a * (W - D), crown + .17, 0), .158);
    P.ridge(V(s * (W - D + .1), crown + .19, 0), V(s * .95, crown + .19, 0), .158);
    turned([[.12, 0], [.15, .08], [.07, .16], [.13, .3], [.12, .38], [.03, .5], [0, .62]], 14, mat(s * (W - D), crown + .28, 0));
    if (!far) { for (let u = -W; u <= W + .01; u += .586) wood(V(u, eave - .1, s * (D + OV - .08)), V(u, eave + .16, s * (D + .02)), .09, .12, { chip:0 }); for (let v = -D; v <= D + .01; v += .571) wood(V(s * (W + OV - .08), eave - .1, v), V(s * (W + .02), eave + .16, v), .09, .12, { chip:0 }); }
    O.chimney(s * 3.55, -1.35, eave + 1.2, crown + .55, .72, .6, 2);
  }

  // ---- 望樓：屋脊正中，四面有拱窗，夜裡透光
  const bw = .98, bd = .76, y0 = crown - .5, y1 = crown + 1.3;
  for (const [G, half, us] of [[frame(0, bd, 0, 1), bw, [-.44, .44]], [frame(0, -bd, 0, -1), bw, [-.44, .44]], [frame(bw, 0, 1, 0), bd, [0]], [frame(-bw, 0, -1, 0), bd, [0]]]) {
    const holes = us.map(u => round(u, crown + .28, crown + 1.02, .52)); wall(G, { L:half * 2, y0, flat:y1, top:() => y1, holes, seed:61, bias:-1, courses:false });
    for (const h of holes) { arch(G, h, { sill:false, ring:.12, out:.05, T:.1, inn:0 }); glazed(G, h, { cols:far ? 1 : 2, tr:0, d:-.1, fw:.05 }); }
    for (const [y, h, d] of [[crown + .16, .09, .07], [y1 - .1, .12, .12]]) stone(half * 2 + d * 2, h, .2, G.at(0, y + h / 2, d - .1), PALE);
  }
  const by = y1 + .04, bo = .24;
  for (const s of [1, -1]) {
    P.roof({ O:V(0, by, s * (bd + bo)), S:V(0, .5547, -s * .83205), N:V(0, .83205, s * .5547), W:(bw + bo) * 2, Len:(bd + bo) / .83205, seed:71 + s, keep:(x, l) => abs(x) < bw + bo - l * .83205 + .03, ...tiles });
    P.roof({ O:V(s * (bw + bo), by, 0), S:V(-s * .83205, .5547, 0), N:V(s * .5547, .83205, 0), W:(bd + bo) * 2, Len:(bd + bo) / .83205, seed:75 + s, keep:(x, l) => abs(x) < bd + bo - l * .83205 + .03, ...tiles });
    for (const a of [1, -1]) P.ridge(V(a * (bw + bo), by + .13, s * (bd + bo)), V(a * (bw - bd), by + .82, 0), .13);
  }
  turned([[.17, 0], [.2, .06], [.1, .14], [.07, .3], [.14, .42], [.13, .5], [.03, .62], [.015, .95], [0, 1]], 14, mat(0, by + .78, 0));

  // ---- 紫藤，由兩角的柱攀上腰線
  O.vine(S, -W + .25, 2.2, 3.5, 4, 30, 83); O.vine(N, W - .25, -2.0, 3.4, 3, 30, 87); O.vine(X, 3.6, -.6, 5.2, 3, 30, 89);
  // 石場新採的淺色石：比店鋪的舊石亮而暖
  for (const [bin, k] of [[B.stone, [1.42, 1.32, 1.14]], [B.plaster, [1.2, 1.13, 1.02]], [B.tile, [1.35, 1.2, 1.08]]]) for (let i = 0; i < bin.col.length; i++) bin.col[i] *= k[i % 3];
  return { outside:B, inside:null, lists, solids:[] };
}
