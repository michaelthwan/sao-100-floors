// 守門石像：披全身甲的守衛，雙手按劍，高約 11 公尺。造型以真人公尺計，再放大。
import * as THREE from 'three';
import { BLOCK, CARVED, METAL, RUNE, TONE } from './labyrinth-tools.js?v=2';

const { sin, cos, PI, abs, max, min, exp, hypot, sign, round } = Math, TAU = PI * 2;
const bell = (v, c, w) => exp(-(((v - c) / w) ** 2)), step = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// low 為遠看的簡模：格數減到約三分之一，沒有圓邊、鉚釘和手指
export function guardian(m, X, Y, Z, turn, scale, low = false) {
  // 像身用暖色砂岩，和後面藍灰的塔牆分開；盔和布較深，臉最淺
  const S = '#d8c4a0', W = '#9c8464', HELM = '#a58c68', FACE = '#f3e4c6', PLINTH = '#a5967a', K = 5.35 * scale, k = scale, w = 3.1 * k;
  const c = { surf:CARVED, tone:.05, extra:-1 }, damp = { ...c, extra:0 }, few = n => low && n > 4 ? max(4, round(n * .52)) : n;
  m.group(X, 0, Z, turn, () => {
    // ---- 台座：三層石塊、線腳，正面刻迷宮紋
    m.block(0, .6, 4.2, -w - .7, w + .7, w + .6, w * 2 + 1.4, w * 2 + 1.2, TONE.dark); m.faces([[[w + .6, 4.2, -w - .7], [-w - .6, 4.2, -w - .7], [-w - .7, .6, -w - .7], [w + .7, .6, -w - .7]].reverse()], TONE.dark);
    const beam = (y, wide, h, hex) => m.beam(0, y, 0, wide, h, wide, hex, { surf:CARVED });
    m.box(0, 4.5, 0, w * 2 + 1.8, .6, w * 2 + 1.8, PLINTH, damp); m.box(0, 4.9, 0, w * 2 + .9, .3, w * 2 + .9, PLINTH, damp); m.box(0, (4.8 + Y) / 2, 0, w * 2, Y - 4.8, w * 2, PLINTH, { surf:BLOCK });
    m.box(0, Y - .55, 0, w * 2 + .35, .25, w * 2 + .35, S, c); m.box(0, Y - .1, 0, w * 2 + .8, .5, w * 2 + .8, S, damp);
    // 台座正面的火盆，夜裡由下照亮石像
    m.box(0, 4.35, w + 1.25, .8, .5, 1.1, S, c); m.lathe(0, 4.55, w + 1.75, [[.16, 0], [.48, .16], [.74, .5], [.76, .6], [.62, .58], [.5, .4], [0, .34]], TONE.deep, 18, { ...c, smooth:true });
    for (let i = 0; i < 4; i++) m.group(0, 0, 0, i * PI / 2, () => { for (let j = -4; j <= 4; j++) m.box(j * w * .235, Y - .82, w + .06, w * .13, .26, .14, S, c); });

    // ---- 工具。座標為真人公尺，P 換成台上位置
    const P = (x, y, z) => [x * K, Y + y * K, z * K];
    const skin = (nu, nv, f, hex = S, more = {}) => m.sheet(few(nu), few(nv), (u, v) => { const [x, y, z] = f(u, v); return [...P(x, y, z), u * 6, y * K]; }, hex, { ...c, ...more });
    // 沿 y 的截面。rows：[高, 半寬, 半深, 前後移, 左右移]，列之間平滑。push(a, y) 為外推；a = 0 為正前
    const loft = (rows, nu, nv, push = () => 0, hex = S, more = {}) => skin(nu, nv, (u, v) => {
      const q = v * (rows.length - 1), i = min(rows.length - 2, Math.floor(q)), t = q - i, g = n => { const p = j => rows[max(0, min(rows.length - 1, j))][n] ?? 0, a = p(i - 1), b = p(i), d = p(i + 1), e = p(i + 2); return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); };
      const a = (u - .5) * TAU, y = g(0), r = push(a, y, v); return [g(4) + sin(a) * (g(1) + r), y, g(3) + cos(a) * (g(2) + r)];
    }, hex, more);
    // 兩點之間的肢體。prof：[位置 0–1, 半徑]
    const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3();
    const limb = (a, b, prof, nu = 20, flat = 1, hex = S, more = {}) => { A.set(...a); B.set(...b); D.subVectors(B, A).normalize(); U.set(0, 1, 0).addScaledVector(D, -D.y).normalize(); if (U.lengthSq() < .5) U.set(0, 0, 1); V.crossVectors(U, D); const [ax, u, v] = [A.clone(), U.clone(), V.clone()], l = B.clone().sub(A);
      m.sheet(few(nu), prof.length - 1, (s, t) => { const [q, r] = prof[round(t * (prof.length - 1))], g = s * TAU, e = u.clone().multiplyScalar(cos(g) * r * flat).addScaledVector(v, sin(g) * r).add(ax).addScaledVector(l, q); return [...P(e.x, e.y, e.z), s * 6, e.y * K]; }, hex, { ...c, ...more }); };
    const ball = (x, y, z, rx, ry, rz, hex = S, more = {}) => low && rx < .02 ? 0 : m.add(new THREE.SphereGeometry(1, ...(rx < .02 ? [10, 7] : low ? [10, 7] : [20, 14])).scale(rx * K, ry * K, rz * K), hex, { ...c, smooth:true, x:x * K, y:Y + y * K, z:z * K, ...more });
    const bar = (a, b, r, hex = S, more = {}) => m.rod(P(...a), P(...b), r * 2 * K, r * 2 * K, hex, { ...c, round:low ? 4 : 9, smooth:true, ...more });
    const roll = (pts, r, hex = S) => low ? 0 : m.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...P(...p)))), pts.length * 2, r * K, 5), hex, { ...c, smooth:true });

    // ---- 腿：鞋甲、脛甲、膝甲、腿甲
    for (const s of [1, -1]) {
      const x = s * .125, out = s * .10;
      for (let i = 0; i < 5; i++) skin(14, 3, (u, v) => { const a = (u - .5) * PI * 1.02, t = i * .19 + v * .24, r = .058 - .030 * max(0, t - .45) * 1.6 + .006 * (1 - v), h = .092 - .055 * t; return [x + out * t * .5 + sin(a) * r, .004 + cos(a) * h, -.02 + t * .25]; }, S, { extra:0 });   // 疊片鞋甲
      loft([[0, .066, .062, -.05, x], [.05, .066, .066, -.045, x], [.09, .060, .068, -.03, x]], 18, 3);
      loft([[.07, .062, .066, -.025, x], [.13, .056, .060, -.025, x], [.24, .072, .078, -.035, x], [.36, .081, .088, -.040, x], [.46, .070, .074, -.020, x], [.485, .078, .083, -.018, x]], 26, 14, a => .010 * bell(a, 0, .16) + .004 * bell(abs(a), .9, .10), S, { extra:0 });
      loft([[.565, .074, .076, .002, x], [.66, .086, .088, .0, x * 1.03], [.80, .100, .104, -.004, x * 1.05], [.92, .108, .11, -.005, x * 1.05]], 22, 8, a => .008 * bell(a, 0, .18));
      // 膝甲：圓蓋、上下兩片、外側的扇形翼
      for (const [y, r, z] of [[.475, .080, .000], [.565, .082, .006]]) loft([[y - .018, r, r + .004, z, x], [y, r + .006, r + .012, z, x], [y + .018, r - .002, r, z, x]], 20, 4);
      ball(x, .522, .038, .074, .062, .066); skin(8, 5, (u, v) => { const a = (u - .5) * 2.1, r = .035 + .062 * v; return [x + s * (.070 + .020 * v), .522 + sin(a) * r, .025 + cos(a) * r * .9 - .03]; });
    }
    // ---- 襯衣下襬和布圍：前後兩幅，摺紋由腰帶向下變深
    const cloth = (a0, a1, y0, y1, rx, rz, flare, folds, nu, hex) => skin(nu, 12, (u, v) => { const a = a0 + (a1 - a0) * u, d = v, f = sin(u * folds * TAU + 1.2 * sin(d * 3)) * .016 * (.25 + d) + sin(u * folds * 4.4 + 2) * .006 * d; const y = y0 + (y1 - y0) * d + .012 * sin(u * folds * TAU + .8) * d; return [sin(a) * (rx + flare * d + f), y, cos(a) * (rz + flare * d + f)]; }, hex, { extra:0 });
    cloth(-.62, .62, 1.08, .34, .175, .145, .045, 3, 44, W); cloth(PI - 1.5, PI + 1.5, 1.08, .20, .19, .16, .06, 6, 60, W);
    cloth(.85, PI - 1.2, 1.06, .60, .185, .155, .05, 3, 26, W); cloth(-PI + 1.2, -.85, 1.06, .60, .185, .155, .05, 3, 26, W);
    // 前幅的飾邊和迷宮徽
    roll(Array.from({ length:9 }, (_, i) => { const a = -.60 + i * .15; return [sin(a) * .226, .352 + .008 * sin(i), cos(a) * .197]; }), .007);
    // ---- 腰甲：四片疊甲，每片下緣有圓邊
    for (let i = 0; i < 4; i++) { const y = 1.115 - i * .046, r = .172 + i * .016, z = .140 + i * .016, dip = a => -.026 * bell(a, 0, .7); skin(40, 3, (u, v) => { const a = (u - .5) * TAU, q = .012 * v * v; return [sin(a) * (r + q), y - v * .056 + dip(a) * (i + 1) * .5, cos(a) * (z + q)]; }); roll(Array.from({ length:25 }, (_, j) => { const a = j / 24 * TAU; return [sin(a) * (r + .012), y - .056 + dip(a > PI ? a - TAU : a) * (i + 1) * .5, cos(a) * (z + .012)]; }), .0065); }
    // 腰帶和扣
    loft([[1.085, .180, .150], [1.10, .186, .156], [1.125, .186, .156], [1.14, .178, .148]], 36, 3, () => 0, TONE.warm); m.box(0, Y + 1.112 * K, .160 * K, .085 * K, .070 * K, .025 * K, S, c); m.box(0, Y + 1.112 * K, .172 * K, .045 * K, .034 * K, .012 * K, TONE.dark, c);
    // ---- 胸甲：中脊、胸肌的弧、兩道斜稜
    loft([[1.12, .168, .135], [1.17, .164, .134, .004], [1.25, .186, .150, .010], [1.34, .212, .168, .014], [1.42, .214, .164, .008], [1.48, .188, .140, 0], [1.525, .130, .105, -.004]], 72, 26, (a, y) => .020 * bell(a, 0, .10 + .10 * step(1.45, 1.2, y)) * step(1.12, 1.22, y) + .010 * (bell(a, .62, .34) + bell(a, -.62, .34)) * bell(y, 1.38, .08) + .006 * bell(abs(a), .30 + 2.1 * max(0, y - 1.16), .055) * step(1.14, 1.2, y) * step(1.50, 1.44, y) - .010 * bell(a, PI, .22));
    // 胸前的迷宮徽：三圈和缺口，淡藍的光
    const seat = (a, y) => [sin(a) * .205, y, .030 + cos(a) * .165];
    for (const [r, gap] of [[.014, 0], [.030, 2.2], [.046, 4.4]]) { const pts = []; for (let i = 0; i <= 16; i++) { const a = gap + .35 + i / 16 * (TAU - .7), x = r * cos(a), y = 1.395 + r * sin(a), q = seat(x / .2, y); pts.push([x, y, q[2] + .004 - abs(x) * .12]); } roll(pts, .0042); }
    m.add(new THREE.SphereGeometry(.010 * K, 10, 8), TONE.blue, { surf:RUNE, glow:1.3, smooth:true, x:0, y:Y + 1.395 * K, z:.200 * K });
    // 護喉
    for (let i = 0; i < 3; i++) loft([[1.50 + i * .028, .118 - i * .015, .106 - i * .012, .002], [1.515 + i * .028, .114 - i * .015, .102 - i * .012, .002], [1.54 + i * .028, .100 - i * .013, .090 - i * .010, .002]], 32, 3, a => .010 * bell(a, 0, .3));

    // ---- 手臂和肩甲
    for (const s of [1, -1]) {
      const shoulder = [s * .232, 1.435, -.005], elbow = [s * .318, 1.195, .085], wrist = [s * .062, 1.128, .305];
      limb(shoulder, elbow, [[0, .066], [.3, .068], [.6, .062], [.9, .054], [1, .054]], 18);
      limb(elbow, wrist, [[0, .056], [.12, .064], [.35, .061], [.65, .048], [.78, .044], [.80, .062], [.90, .055], [.98, .046]], 20);
      for (const q of [.13, .60]) { const p = i => elbow[i] + (wrist[i] - elbow[i]) * q, e = i => elbow[i] + (wrist[i] - elbow[i]) * (q + .05); limb([p(0), p(1), p(2)], [e(0), e(1), e(2)], [[0, .060], [.2, .068], [.8, .068], [1, .060]], 18); }
      // 肘甲
      ball(...elbow, .064, .064, .064); m.lathe(...P(elbow[0] + s * .035, elbow[1], elbow[2]), [[.078, 0], [.082, .010], [.058, .024], [.022, .032], [.016, .046], [0, .050]].map(p => p.map(v => v * K)), S, 22, { ...c, rz:-s * PI / 2, ry:0 });
      // 肩甲：五片，由上而下疊；每片下緣有圓邊
      const cx = s * .232, cy = 1.425, cz = -.004;
      for (let i = 4; i >= 0; i--) { const t0 = i ? .52 + i * .235 : 0, t1 = .52 + (i + 1) * .235 + .06, R = .118 - i * .0035 + (i === 0 ? .004 : 0), at = (g, t, r = R) => { const lean = .62, x = sin(t) * cos(g), z = sin(t) * sin(g), y = cos(t), X1 = x * cos(lean) + y * sin(lean), Y1 = -x * sin(lean) + y * cos(lean); return [cx + s * X1 * r * 1.02, cy + Y1 * r, cz + z * r * 1.14]; };
        skin(28, i ? 4 : 9, (u, v) => { const g = (u - .5) * PI * 1.55, t = t0 + (t1 - t0) * v; return at(g, t, R + .008 * v * v + (i === 0 ? .010 * bell(g, 0, .14) * sin(t * 1.5) : 0)); }, S, { extra:i < 2 ? 0 : -1 });
        roll(Array.from({ length:15 }, (_, j) => at((j / 14 - .5) * PI * 1.55, t1, R + .008)), .0055); if (i === 0) for (const g of [-1.5, -.75, .75, 1.5]) ball(...at(g, t1 - .14, R + .004), .009, .009, .009, TONE.warm); }
      // 手甲：手背一片，四指各三節，握着劍首。右手在上
      const hy = s > 0 ? 1.150 : 1.092, hx = s * .036;
      skin(12, 6, (u, v) => { const a = (u - .5) * PI * 1.25, l = v; return [hx + s * (.040 - l * .070) , hy + cos(a) * .040 - .006 + .006 * sin(l * PI), .315 + .012 * l + sin(a) * .050]; });
      for (let f = 0; f < 4; f++) { const y = hy + .028 - f * .0205, r = .0118 - f * .0007, o = [[hx + s * .012, y, .352], [hx - s * .022, y - .002, .366], [hx - s * .056, y - .005, .352], [hx - s * .066, y - .008, .322]]; for (let i = 0; i < 3; i++) { bar(o[i], o[i + 1], r, S, { end:.92 }); ball(...o[i + 1], r * 1.12, r * 1.12, r * 1.12); } ball(...o[0], r * 1.35, r * 1.3, r * 1.35); }
      bar([hx + s * .010, hy + .034, .318], [hx - s * .034, hy + .046, .338], .013, S, { end:.85 });
    }

    // ---- 大劍：劍尖立在台上
    const sword = [[-.040, .90], [-.036, .30], [-.030, .10], [0, .012]], E = .328;
    for (const s of [1, -1]) { for (const e of [1, -1]) m.faces([[[-.040, .92], [-.013, .92], [-.013, .22], [-.036, .16]], [[-.036, .16], [-.013, .22], [0, .012], [0, .012]].slice(0, 3)].map(f => { const q = f.map(([x, y], i) => P(x * e, y, E + s * (abs(x) < .02 ? .013 : .002))); return s * e > 0 ? q.reverse() : q; }), '#8b98a4', { surf:METAL, tone:0 }); m.faces([[[-.013, .92], [.013, .92], [.013, .22], [-.013, .22]].map(([x, y]) => P(x, y, E + s * .007))].map(f => s > 0 ? f.reverse() : f), '#4b5966', { surf:METAL, tone:0 }); }
    // 劍身的符文
    for (let i = 0; i < 6; i++) m.box(0, Y + (.80 - i * .09) * K, (E + .0085) * K, .010 * K, .046 * K, .003 * K, TONE.blue, { surf:RUNE, glow:1.4, rz:(i % 2 ? .5 : -.5) });
    limb([-.175, .945, E], [.175, .945, E], [[0, .001], [.02, .020], [.06, .024], [.12, .015], [.40, .017], [.46, .026], [.54, .026], [.60, .017], [.88, .015], [.94, .024], [.98, .020], [1, .001]], 14, 1, TONE.warm);
    limb([0, .95, E], [0, 1.15, E], [[0, .020], [.5, .022], [1, .018]], 12, 1, TONE.dark); ball(0, 1.196, E, .030, .032, .030, TONE.warm);

    // ---- 頭：先是臉，再罩頭盔。a = 0 為正前
    const FY = 1.700, face = (a, y) => {   // 傳回臉面到頭軸的距離；y 由下巴 -0.115 到額 0.085
      const n = bell(a, 0, .15), eye = bell(abs(a), .42, .19) * bell(y, .012, .021);
      let r = .094 - .010 * a * a + .010 * step(-.115, -.06, y) - .26 * max(0, -.075 - y);
      r += n * (.030 * step(.030, -.030, y) * step(-.052, -.040, y) + .006 * bell(y, .02, .02));                                       // 鼻
      r += .013 * bell(y, .042, .013) * (1 - .45 * n) * step(1.1, .6, abs(a)) - .030 * eye + .010 * bell(abs(a), .42, .11) * bell(y, .010, .011);   // 眉弓、眼窩、眼球
      r += .008 * bell(abs(a), .62, .22) * bell(y, -.022, .024) - .006 * bell(abs(a), .52, .16) * bell(y, -.062, .022);                  // 顴骨、面頰
      r += (.0075 * bell(y, -.064, .0055) + .0085 * bell(y, -.078, .0065) - .0065 * bell(y, -.0708, .0028)) * bell(a, 0, .26) - .004 * bell(y, -.056, .005) * bell(a, 0, .08);   // 唇、人中
      r += .013 * bell(y, -.104, .014) * bell(a, 0, .22) - .005 * bell(y, -.090, .006) * bell(a, 0, .2);                                   // 下巴
      return r;
    };
    skin(64, 72, (u, v) => { const a = (u - .5) * 2.5, y = -.118 + v * .205, r = face(a, y); return [sin(a) * r * .86, FY + y, .006 + cos(a) * r]; }, FACE);
    // 眉線、眼線和唇縫用深色，遠看也認得出五官
    const line = (pts, r) => roll(pts.map(([a, y, out]) => { const q = face(a, y) + out; return [sin(a) * q * .86, FY + y, .006 + cos(a) * q]; }), r, '#4a3524');
    line([-.26, -.13, 0, .13, .26].map(a => [a, -.0708 + a * a * .05, .0005]), .0038);
    for (const s of [1, -1]) { line([.20, .34, .48, .64].map(a => [s * a, .026 - (a - .42) ** 2 * .10, .001]), .0044); line([.22, .36, .50, .60].map(a => [s * a, -.001 + (a - .42) ** 2 * .06, .001]), .0028); }
    for (const s of [1, -1]) m.add(new THREE.SphereGeometry(.0052 * K, 8, 6), TONE.blue, { surf:RUNE, glow:1.5, smooth:true, x:s * .0345 * K, y:Y + (FY + .011) * K, z:.0835 * K });
    loft([[1.545, .064, .062, -.008], [1.60, .060, .060, -.006], [1.64, .066, .066, -.004]], 24, 4, () => 0, W);   // 頸
    // 盔身：後面到頸，前面開口露出臉；開口邊緣有圓邊
    const lip = v => .60 + .30 * step(.0, .45, v) - .66 * step(.72, .90, v), helm = (a, v) => { const y = -.150 + v * .315, t = max(0, (y - .035) / .130), dome = Math.sqrt(max(0, 1 - t * t)), r = (.114 + .010 * bell(y, -.15, .05)) * dome, z = (.128 + .012 * bell(y, -.15, .05)) * dome, peak = .014 * bell(a, 0, .5) * bell(y, .055, .02); return [sin(a) * r, FY + y, -.004 + cos(a) * (z + peak)]; };
    for (const s of [1, -1]) { skin(30, 34, (u, v) => { const a0 = max(0, lip(v)); return helm(s * (a0 + (PI - a0) * u), v); }, HELM); roll(Array.from({ length:15 }, (_, i) => { const v = i / 14 * .87; return helm(s * max(0, lip(v)), v).map((q, j) => q * (j === 1 ? 1 : 1.015)); }), .0062);
      // 頰甲的稜線、鉚釘、側面的翼
      roll([[.55, .30], [.72, .42], [.9, .50], [1.3, .54], [2, .55], [2.9, .55]].map(([a, v]) => helm(s * (a + .28), v).map((q, j) => q * (j === 1 ? 1 : 1.012))), .005); for (const v of [.10, .22, .34]) { const p = helm(s * (lip(v) + .17), v); ball(p[0] * 1.02, p[1], p[2] * 1.02, .006, .006, .006, TONE.warm); }
      for (let i = 0; i < 4; i++) skin(3, 8, (u, v) => { const l = (.17 - i * .028), bend = v * v * .045; return [s * (.112 + .010 * sin(v * PI) + .012 * v + (u > .5 ? .004 : 0)), FY + .020 + i * -.022 + v * l * .82 + (u - .5) * .030 * (1 - v * .85), -.010 - v * l * .62 - bend + (u - .5) * .018]; }, S);
      m.lathe(...P(s * .112, FY + .010, -.008), [[.030, 0], [.032, .006], [.018, .013], [0, .016]].map(p => p.map(v => v * K)), TONE.warm, 18, { ...c, rz:-s * PI / 2 }); }
    roll(Array.from({ length:13 }, (_, i) => { const a = -.92 + i / 12 * 1.84, p = helm(a, .60 + .05 * bell(a, 0, .3)); return [p[0] * 1.03, p[1], p[2] * 1.03]; }), .008);   // 眉帶
    // 盔脊
    skin(6, 26, (u, v) => { const t = -.75 + v * 2.75, r = .130 + .034 * sin(min(1, v * 1.15) * PI) ** .6, side = (u - .5) * 2, h = 1 - side * side; return [side * .012, FY + .035 + cos(t) * (.122 + (r - .122) * h), -.004 - sin(t) * (.122 + (r - .122) * h)]; }, S);

    // ---- 披風：由肩後垂到腳邊，摺紋越往下越深，下襬外翻
    skin(88, 26, (u, v) => { const a = PI + (u - .5) * (2.35 + .55 * (1 - v)), d = 1 - v, f = (sin(u * 9 * TAU + 1.6 * sin(d * 2.4)) * .020 + sin(u * 23 + 2 * d) * .010) * (.16 + d), rx = .215 + .105 * d + .05 * d * d, rz = .150 + .110 * d + .07 * d * d, y = 1.50 - 1.475 * d + .010 * sin(u * 9 * TAU) * d; return [sin(a) * (rx + f), y, cos(a) * (rz + f)]; }, W, { extra:0 });
    roll(Array.from({ length:15 }, (_, i) => { const a = PI + (i / 14 - .5) * 2.4; return [sin(a) * .205, 1.505 + .010 * cos(i), cos(a) * .140]; }), .017); for (const s of [1, -1]) m.lathe(...P(s * .150, 1.475, .118), [[.028, 0], [.030, .006], [.014, .014], [0, .016]].map(p => p.map(v => v * K)), TONE.warm, 18, { ...c, rx:PI / 2 });
    // 腳邊的藤，只留在台座一角
    m.ivy(2.1 * k, Y + .1, 2.6 * k, 1.4 * k, 2.4, { lean:0 }); m.ivy(-2.7 * k, Y - .1, w + .42, 1.7, 2.6); m.ivy(2.3 * k, Y - .1, w + .42, 2.2, 3.1); m.ivy(-1.1 * k, 4.5, w + .95, 2.4, 2.2);
  });
}
