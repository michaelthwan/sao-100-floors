// 街上人物的模型。身高 1.73 公尺，約七頭身，面向 +Z，左手在 +X。
// 前三級由同一套配方造出：軀幹、四肢、裙和披風用環形放樣，頭髮由髮束組成，五官在著色器繪畫。
// 遠景三級用同一組尺寸表造的簡化人形。衣服的摺痕在著色器繪畫，不佔三角形。
import * as THREE from 'three';

const { sin, cos, PI, max, min, abs, sign, hypot } = Math;
const TAU = PI * 2, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// 配色槽。TOP 至 HAIR、VEST、TRIM 隨人而變。
export const S = { SKIN:0, TOP:1, BOTTOM:2, CLOAK:3, HAIR:4, LEATHER:5, METAL:6, LINEN:7, EYE:8, STRAW:9, TRIM:10, VEST:11, GOLD:12, WOOD:13, FACE:14 };
// 部位，決定著色器如何擺動
export const P = { BODY:0, LEG:1, ARM:2, CAPE:3, HEAD:4, SKIRT:5, FALL:6 };
export const RIG = { hip:.88, knee:.47, ankle:.085, shoulder:1.355, elbow:1.095, neck:1.42, chin:1.475 };

function sculptor() {
  const xyz = [], look = [], mark = [], index = [];
  const at = () => xyz.length / 3;
  function push(p, slot, part, shade = 1, u = 0, v = 0) { xyz.push(p[0], p[1], p[2]); look.push(slot, part, shade); mark.push(u, v); return at() - 1; }
  // rows × columns 的面。point(i, j) 傳回 [位置, 明暗, u, v]
  function sheet(slot, part, columns, rows, closed, point) {
    const start = at(), n = closed ? columns : columns + 1;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) { const [p, shade, u, v] = point(i / columns, j / rows, i, j); push(p, slot, part, shade, u, v); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
      const a = start + j * n + i, b = start + j * n + (i + 1) % n;
      index.push(a, a + n, b, b, a + n, b + n);
    }
  }
  function solid(slot, part, geometry, shade = 1) {
    const g = geometry.index ? geometry : geometry, p = g.attributes.position, start = at();
    for (let i = 0; i < p.count; i++) push([p.getX(i), p.getY(i), p.getZ(i)], slot, part, shade);
    if (g.index) for (const i of g.index.array) index.push(start + i); else for (let i = 0; i < p.count; i++) index.push(start + i);
  }
  function finish(scale = null) {
    const g = new THREE.BufferGeometry();
    if (scale) for (let i = 0; i < xyz.length; i += 3) scale(xyz, i, look[i + 1], look[i]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    g.setAttribute('look', new THREE.Float32BufferAttribute(look, 3));
    g.setAttribute('mark', new THREE.Float32BufferAttribute(mark, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  return { push, sheet, solid, finish, index };
}

// 沿 y 由大至小排列的表，按高度內插
function table(rows) {
  return y => {
    if (y >= rows[0][0]) return rows[0].slice(1);
    for (let i = 1; i < rows.length; i++) if (y >= rows[i][0]) { const a = rows[i - 1], b = rows[i], t = (y - a[0]) / (b[0] - a[0]); return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t); }
    return rows.at(-1).slice(1);
  };
}
// 半寬、前深、後深。橫切面略方，胸和背才不會像圓筒。
const TORSO = {
  man:[[1.442, .046, .040, .054], [1.424, .062, .046, .064], [1.404, .088, .054, .074], [1.382, .114, .064, .083], [1.355, .137, .080, .090], [1.315, .153, .101, .095], [1.255, .158, .112, .096], [1.18, .149, .101, .086], [1.10, .137, .088, .076], [1.03, .134, .087, .077], [.97, .143, .092, .087], [.90, .152, .094, .101], [.84, .146, .088, .098], [.79, .085, .06, .066]],
  woman:[[1.438, .040, .035, .046], [1.420, .053, .040, .056], [1.400, .073, .047, .066], [1.378, .094, .056, .073], [1.352, .113, .071, .078], [1.312, .126, .095, .081], [1.262, .131, .118, .080], [1.215, .126, .108, .073], [1.15, .113, .082, .065], [1.08, .104, .073, .062], [1.02, .115, .081, .074], [.95, .141, .090, .095], [.89, .155, .092, .108], [.83, .145, .084, .098], [.78, .08, .056, .06]],
};
// 頭部，y 由下巴起計
const SKULL = table([[.232, .004, .004, .006], [.226, .026, .026, .036], [.212, .047, .048, .063], [.190, .064, .066, .083], [.160, .0745, .078, .096], [.130, .0775, .0815, .100], [.100, .0765, .0815, .096], [.075, .0725, .0818, .083], [.052, .0645, .0828, .062], [.032, .052, .0838, .032], [.014, .035, .0838, .002], [.003, .018, .079, -.030], [-.004, .006, .068, -.050]]);
const across = (a, w, f, b, e = .86) => { const s = sin(a), c = cos(a); return [w * sign(s) * abs(s) ** e, (c > 0 ? f : b) * sign(c) * abs(c) ** e]; };

// 手臂、腿和髮外廓的半徑表，各級共用
const ARM_TOP = 1.383, ARM_AT = table([[ARM_TOP, .006, .012], [1.376, .020, .029], [1.358, .033, .041], [1.325, .040, .046], [1.28, .042, .046], [1.22, .039, .043], [1.14, .0365, .039], [1.095, .037, .0395], [1.05, .039, .041], [.98, .035, .037], [.90, .028, .029], [.855, .023, .026]]);
const LEG_AT = table([[.90, .088, .094, .100], [.80, .084, .090, .092], [.68, .073, .080, .078], [.56, .061, .068, .066], [.49, .057, .064, .058], [.43, .053, .056, .062], [.34, .051, .048, .070], [.22, .042, .042, .054], [.12, .036, .040, .044], [.06, .036, .040, .044]]);
const legX = y => .080 + .008 * smooth(.8, .1, y);
const FALL = table([[.232, .004, .004, .006], [.212, .047, .048, .063], [.16, .0745, .078, .096], [.10, .078, .082, .098], [.05, .079, .084, .092], [0, .078, .082, .086], [-.06, .086, .086, .092], [-.10, .118, .090, .104], [-.22, .128, .110, .112], [-.40, .115, .100, .100]]);
const armLine = shoulder => y => shoulder + .012 * smooth(1.35, 1.1, y) - .044 * smooth(1.27, 1.385, y) + .004 * smooth(1.1, .85, y);

const grown = big => (p, i, part) => { if (part === P.HEAD || part === P.FALL) { p[i] *= big; p[i + 1] = RIG.neck + .02 + (p[i + 1] - RIG.neck - .02) * big; p[i + 2] = -.01 + (p[i + 2] + .01) * big; } };

function person(T, level) {
  const fine = level === 0, lite = level === 2, n = (a, b, c = b < 1 ? b * 1.6 : max(b > 4 ? 3 : 1, Math.round(b * .55))) => fine ? a : lite ? c : b, { push, sheet, solid, finish, index } = sculptor();
  const { girl = false, stout = 1, old = false } = T, torso = table(TORSO[girl ? 'woman' : 'man']), shoulder = (girl ? .134 : .160) * (stout > 1 ? 1.05 : 1);
  const belly = y => 1 + (stout - 1) * smooth(1.38, 1.1, y);
  const body = (y, a, off = 0) => { const [w, f, b] = torso(y), k = belly(y), [x, z] = across(a, w * k + off, f * k * (stout > 1 ? 1.1 : 1) + off, b * k + off); return [x, y, z]; };
  // 貼着軀幹的一層布
  function layer(slot, y0, y1, off, { from = 0, to = TAU, sides = n(22, 13), rows = n(6, 4), part = P.BODY, shade = () => 1, fold = 0, edge } = {}) {
    const closed = to - from > 6.28;
    sheet(slot, part, sides, rows, closed, (u, v) => {
      const a = from + (to - from) * u, y = y0 + (y1 - y0) * v + (edge ? edge(a, v) : 0), k = typeof off === 'function' ? off(v, a) : off;
      return [body(y, a, k + fold * sin(a * 9 + y * 40) * v), shade(v, a), u, v];
    });
  }

  // ---- 上身
  const top = T.top ?? S.TOP;
  const tucked = (T.hem ?? .79) >= .78;
  layer(top, 1.436, T.robe ? .95 : tucked ? .97 : .80, 0, { sides:n(24, 14), rows:n(11, 7), shade:v => 1 - .10 * smooth(.45, 1, v) });
  if (tucked) layer(S.BOTTOM, 1.0, .785, .006, { rows:n(4, 3), sides:n(22, 12) });
  // 領口和頸
  sheet(S.SKIN, P.HEAD, n(16, 8), n(4, 2), true, (u, v) => { const a = u * TAU, r = .046 * (girl ? .86 : 1) * (1 + .06 * v ** 3); return [[r * sin(a), 1.50 - .08 * v, r * cos(a) * 1.04 - .016 - .006 * v], .70 + .20 * v, 0, 0]; });
  // 立領：上緣貼頸，下緣貼衣身，兩端在喉前收窄
  if (T.collar !== false) sheet(T.collar ?? S.LINEN, P.BODY, n(18, 10), n(3, 2), false, (u, v) => {
    const a = .30 + (TAU - .60) * u, near = max(0, cos(a)), k = (girl ? .0405 : .0470) + .0045, high = 1.456 - .014 * near ** 3, y = high + (1.409 - high) * v, low = body(1.409, a, .005), t = v ** 1.25;
    return [[k * sin(a) + (low[0] - k * sin(a)) * t, y, k * 1.04 * cos(a) - .0165 + (low[2] - k * 1.04 * cos(a) + .0165) * t + .003 * sin(v * PI) * cos(a)], .98 - .10 * v, 0, 0];
  });

  // ---- 手臂。bare 為袖口高度
  const armX = armLine(shoulder), sleeve = T.sleeve ?? .87, thick = girl ? .86 : 1.03;
  for (const s of [1, -1]) {
    const loose = (T.loose ?? .006) * .9;
    sheet(top, P.ARM, n(12, 8), n(11, 6, 5), true, (u, v) => {
      const a = u * TAU, y = ARM_TOP + (sleeve - ARM_TOP) * v ** 1.15, [rx, rz] = ARM_AT(y), puff = loose * smooth(.28, .7, v) * (1 + (T.bell ?? 0) * smooth(.7, 1, v));
      return [[s * armX(y) + (rx * thick + puff) * sin(a), y, (rz * thick + puff) * cos(a) - .004], a > 1 && a < 2.4 === (s < 0) ? .92 : 1, 0, 0];
    });
    // 袖籠的接縫：一圈窄滾邊，跟着手臂轉
    if (!lite && !T.pauldron) sheet(top, P.ARM, n(18, 10), 2, true, (u, v) => {
      const a = u * TAU, c = cos(a), y = 1.314 + .058 * c, x = shoulder - .024 - .010 * c, [rx, rz] = ARM_AT(y), w = clamp(1 - ((x - armX(y)) / (rx * thick)) ** 2) ** .5, o = .0015 + .0045 * sin(v * PI);
      return [[s * (x + (v - .5) * .011), y + o * c, (rz * thick * max(w, .55) + o) * sign(sin(a)) * abs(sin(a)) ** .7 - .004], .70, 0, 0];
    });
    // 袖口
    if (T.cuff !== false && !lite) sheet(T.cuff ?? S.TRIM, P.ARM, n(14, 8), 2, true, (u, v) => { const a = u * TAU, y = sleeve + .034 - .036 * v, [rx, rz] = ARM_AT(y), r = loose * (1 + (T.bell ?? 0)) + .005; return [[s * armX(y) + (rx * thick + r) * sin(a), y, (rz * thick + r) * cos(a) - .004], 1 - .1 * v, 0, 0]; });
    // 前臂和手
    if (sleeve > .9) sheet(S.SKIN, P.ARM, n(10, 6), n(4, 3, 1), true, (u, v) => { const a = u * TAU, y = sleeve + .02 + (.852 - sleeve - .02) * v, [rx, rz] = ARM_AT(y); return [[s * armX(y) + rx * thick * .93 * sin(a), y, rz * thick * .93 * cos(a) - .004], .97, 0, 0]; });
    hand(s, armX(.85));
  }
  // 手掌朝內，拇指在前。四指微彎。
  function hand(s, x) {
    const g = girl ? .88 : 1, glove = T.glove ?? S.SKIN;
    sheet(glove, P.ARM, n(9, 6), n(4, 3, 1), true, (u, v) => { const a = u * TAU, y = .868 - .092 * v, w = (.0165 - .003 * v) * g, d = (.024 + .016 * smooth(0, .55, v)) * g; return [[s * x + w * sin(a) - s * .004 * v, y, d * cos(a) - .002], .97, 0, 0]; });
    if (!fine) { sheet(glove, P.ARM, n(5, 5), n(2, 2), true, (u, v) => { const a = u * TAU, k = 1 - .55 * v; return [[s * x - s * (.004 + .018 * v) + .0125 * k * sin(a), .780 - .072 * v, .035 * k * cos(a) - .002], .95, 0, 0]; }); }
    else for (let f = 0; f < 4; f++) {
      const z = (.027 - f * .0185) * g, long = [.066, .074, .069, .055][f] * g;
      sheet(glove, P.ARM, 5, 3, true, (u, v) => { const a = u * TAU, r = .0092 * g * (1 - .28 * v) * (v > .99 ? .35 : 1); return [[s * (x - .004 - .024 * v * v) + r * sin(a), .782 - long * v * (1 - .1 * v), z * (1 - .1 * v) + r * cos(a)], .98 - .10 * (f % 2), 0, 0]; });
    }
    if (!lite) sheet(glove, P.ARM, n(6, 4), n(4, 2), true, (u, v) => { const a = u * TAU, r = .0108 * g * (1 - .3 * v) * (v > .99 ? .4 : 1); return [[s * (x - .006 - .012 * v) + r * sin(a), .838 - .058 * v + r * .5 * cos(a), .022 + .034 * v ** .7 * g + r * cos(a) * .8], .98, 0, 0]; });
  }

  // ---- 腿、鞋
  const hem = T.hem ?? .79, longDress = hem < .3, boot = T.boot ?? .13;
  for (const s of [1, -1]) {
    const lean = girl ? .92 : 1, topY = longDress ? .42 : hem < .72 ? .84 : .89, wide = T.baggy ?? .006;
    if (!(lite && longDress)) sheet(T.leg ?? S.BOTTOM, P.LEG, n(12, 7), n(8, 5), true, (u, v) => {
      const a = u * TAU, y = topY + (max(.075, boot - .05) - topY) * v, [r, f, b] = LEG_AT(y), k = lean, o = wide * smooth(.9, .5, y);
      return [[s * legX(y) + (r * k + o) * sin(a), y, ((cos(a) > 0 ? f : b) * k + o) * cos(a) - .004], (1 - .10 * v) * (s * sin(a) < -.4 ? .84 : 1), 0, 0];
    });
    // 靴筒和鞋。鞋面由腳踝向前伸出，鞋底另作一圈。
    if (boot > .2) {
      sheet(S.LEATHER, P.LEG, n(12, 7), n(4, 3), true, (u, v) => { const a = u * TAU, y = boot + (.095 - boot) * v, [r, f, b] = LEG_AT(y), fold = fine ? .003 * sin(y * 95 + a) * smooth(.24, .13, y) : 0, o = .010 + .006 * (1 - v) + fold; return [[s * legX(y) + (r + o) * sin(a), y, ((cos(a) > 0 ? f : b) + o) * cos(a) - .004], 1.06 - .16 * v, 0, 0]; });
      if (!lite) sheet(S.LEATHER, P.LEG, n(12, 7), 2, true, (u, v) => { const a = u * TAU, y = boot + .010 - .045 * v, [r, f, b] = LEG_AT(y), o = .020 + .003 * sin(v * PI); return [[s * legX(y) + (r + o) * sin(a), y, ((cos(a) > 0 ? f : b) + o) * cos(a) - .004], 1.45 - .1 * v, 0, 0]; });
    }
    const shoe = [[.128, .040, .046, .050], [.10, .043, .060, .054], [.076, .045, .100, .058], [.054, .048, .142, .061], [.032, .050, .166, .063], [.014, .050, .172, .064]];
    const foot = table(shoe), x = s * legX(.08);
    sheet(S.LEATHER, P.LEG, n(12, 8), n(5, 4), true, (u, v) => { const a = u * TAU, y = .128 + (.014 - .128) * v, [r, f, b] = foot(y), c = cos(a), narrow = c > 0 ? 1 - .22 * c * c : 1; return [[x + s * .010 * max(0, c) * v + r * narrow * sin(a), y, (c > 0 ? f : b) * sign(c) * abs(c) ** .8], 1.0 - .1 * v, 0, 0]; });
    if (fine) sheet(S.LEATHER, P.LEG, 12, 2, true, (u, v) => { const a = u * TAU, c = cos(a), narrow = c > 0 ? 1 - .22 * c * c : 1, o = v > .9 ? 0 : .005; return [[x + s * .010 * max(0, c) + (.050 + o) * narrow * sin(a), .020 - .020 * v, ((c > 0 ? .172 : .064) + o) * sign(c) * abs(c) ** .8], .45, 0, 0]; });
  }

  // ---- 裙、衣襬。褶由腰間向下加深，凹處較暗
  function skirt(slot, y0, y1, wide, { folds = 10, deep = .10, off = .008, from = 0, to = TAU, sides = n(folds * 3 + 2, max(12, folds + 3), 8), rows = n(5, 3), deepen = .16, part = P.SKIRT, band, bell = 1 } = {}) {
    const closed = to - from > 6.28;
    const shape = (a, v, o) => { const y = y0 + (y1 - y0) * v, [w, f, b] = torso(max(.88, y)), k = belly(y), open = wide * v ** bell, fold = 1 + (fine ? deep : lite ? 0 : deep * .7) * v * cos(a * folds + .7 * sin(a * 2)), [x, z] = across(a, (w * k + o + open) * fold, (f * k + o + open * .92) * fold, (b * k + o + open * .98) * fold, .92); return [[x, y, z], (1 - .08 * v) * (1 - deepen * v * (.5 - .5 * cos(a * folds + .7 * sin(a * 2)))), 0, 0]; };
    sheet(slot, part, sides, rows, closed, (u, v) => shape(from + (to - from) * u, v, off));
    if (band !== undefined) sheet(band, part, sides, 1, closed, (u, v) => { const [p, k] = shape(from + (to - from) * u, .90 + .085 * v, off + .004); return [p, k, 0, 0]; });
  }
  if (hem < .78) skirt(T.skirt ?? top, T.robe ? 1.0 : 1.045, hem, T.flare ?? .06, { folds:T.folds ?? 9, deep:T.deep ?? .06, band:T.band, bell:longDress ? .8 : 1 });
  if (T.under && !lite) skirt(T.under, 1.0, hem - .06, (T.flare ?? .06) * .9, { folds:14, deep:.09, off:0, rows:n(3, 2) });
  // 腰帶
  const waist = T.waist ?? 1.03;
  if (T.belt !== false) {
    layer(T.belt ?? S.LEATHER, waist + .022, waist - .022, v => .012 + .004 * sin(v * PI), { rows:n(3, 1, 1) });
    if (fine) { const [, f] = torso(waist), z = f * belly(waist) * (stout > 1 ? 1.1 : 1) + .017; for (const [x, y, w, h] of [[0, .022, .052, .007], [0, -.022, .052, .007], [.023, 0, .007, .05], [-.023, 0, .007, .05], [.006, 0, .03, .005]]) solid(S.GOLD, P.BODY, new THREE.BoxGeometry(w, h, .008).translate(x, waist + y, z)); }
  }
  if (T.pouch && !lite) { const a = 1.25, q = body(waist, a, .035); solid(S.LEATHER, P.BODY, new THREE.BoxGeometry(.05, .085, .085, 1, 1, 1).rotateY(a - PI / 2).translate(q[0], waist - .055, q[2]), 1.3); solid(S.LEATHER, P.BODY, new THREE.BoxGeometry(.056, .034, .09).rotateY(a - PI / 2).translate(q[0] + .002, waist - .022, q[2]), 1.6); }
  // 斜背帶
  if (T.strap) sheet(S.LEATHER, P.BODY, n(32, 14), 1, true, (u, v) => { const a = u * TAU, d = T.strap, y = 1.195 + d * .155 * sin(a) + (v - .5) * .036; return [body(min(1.40, y), a, .013), 1.25, 0, 0]; });
  // 背心：前面敞開，露出襯衣
  if (T.vest) {
    const open = T.laced ? .20 : .42;
    layer(S.VEST, 1.385, T.vest, v => n(.009, .015, .019) + .006 * smooth(.7, 1, v), { from:open, to:TAU - open, rows:n(7, 4, 3), sides:n(24, 13, 9), shade:(v, a) => 1 - .14 * smooth(.1, .0, min(abs(a - 1.57), abs(a - 4.71)) / 3) * (1 - v), edge:(a, v) => v > .99 ? -.022 * max(0, cos(a)) : 0 });
    if (fine && T.laced) for (let i = 0; i < 6; i++) { const y = 1.27 - i * .038, q = body(y, 0, .017); solid(S.LINEN, P.BODY, new THREE.BoxGeometry(.062, .006, .006).rotateZ(i % 2 ? .35 : -.35).translate(0, y, q[2])); }
    if (fine && !T.laced) for (let i = 0; i < 4; i++) { const q = body(1.25 - i * .062, .46, .017); solid(S.GOLD, P.BODY, new THREE.SphereGeometry(.007, 6, 4).translate(...q)); }
  }
  // 上衣前襟
  if (T.placket && fine) for (let i = 0; i < 5; i++) solid(S.GOLD, P.BODY, new THREE.SphereGeometry(.007, 6, 4).translate(...body(1.36 - i * .058, .03, .003)));
  // 圍裙
  if (T.apron) {
    skirt(S.LINEN, 1.045, T.apron, (T.flare ?? .06) + .022, { folds:12, deep:.045, off:.017, from:-1.12, to:1.12, sides:n(18, 7), rows:n(8, 4), bell:longDress ? .8 : 1 });
    if (T.bib) layer(S.LINEN, 1.29, 1.04, .016, { from:-.62, to:.62, sides:n(10, 5), rows:n(5, 2) });
    layer(S.LINEN, 1.058, 1.020, .021, { rows:1, shade:() => .9 });
    if (fine) for (const s of [1, -1]) sheet(S.LINEN, P.SKIRT, 4, 4, false, (u, v) => { const [, , b] = torso(1.04); return [[s * (.012 + .05 * u + .05 * v), 1.04 - .20 * v - .02 * u, -b * belly(1.04) - .034 - .012 * sin(u * PI)], .92, 0, 0]; });
  }
  // 胸甲和肩甲
  if (T.plate) {
    layer(S.METAL, 1.375, 1.055, (v, a) => .016 + .012 * max(0, cos(a)) ** 6 * (1 - v * .5), { rows:n(10, 5), sides:n(30, 14), shade:v => 1.05 - .15 * v });
    layer(S.GOLD, 1.378, 1.360, .022, { rows:1 }); layer(S.GOLD, 1.075, 1.052, .024, { rows:1 });
    // 前後的罩袍布條
    if (T.tabard) for (const c of [0, PI]) skirt(S.CLOAK, 1.05, .56, .05, { folds:7, deep:.06, off:.020, from:c - .55, to:c + .55, sides:n(10, 5), rows:n(7, 3), band:S.GOLD });
  }
  if (T.pauldron) for (const s of [1, -1]) for (let k = 0; k < n(3, 1); k++) sheet(k ? S.METAL : S.METAL, P.ARM, n(14, 7), n(4, 2), true, (u, v) => { const a = u * TAU, t = v * 1.45, r = .076 + .006 * k; return [[s * (armX(1.34) + .004 + k * .004) + r * sin(t) * sin(a) * .92, 1.342 - k * .034 + (.062 - .012 * k) * cos(t), r * sin(t) * cos(a) - .004], 1.08 - .16 * v, 0, 0]; });
  // 披風、披肩
  if (T.cape) {
    const open = T.wrap ? .34 : 1.25, reach = T.wrap ? .088 : .062, low = T.cape, folds = 11;
    sheet(S.CLOAK, P.CAPE, n(33, 18, 10), n(8, 6, 4), false, (u, row) => {
      const v = fine ? row : row ** 1.8;   // 中景的橫列集中在肩部
      const a = open + (TAU - 2 * open) * u, y = 1.432 + (low - 1.432) * v, drop = smooth(0, .13, v), [w, f, b] = torso(max(1.0, y)), spread = shoulder - w + reach, k = 1 + (fine ? .085 : .06) * smooth(.08, .7, v) * cos(a * folds + 1.3 * sin(a)), o = (fine ? .012 : .026) + .052 * v;
      const [x, z] = across(a, (w + spread * drop + o) * k, (f + .025 * drop + o * .8) * k, (b + .010 + .03 * drop + o * 1.1) * k, .94);
      return [[x, y, z], (1.03 - .1 * v) * (1 - .20 * smooth(.08, .6, v) * (.5 - .5 * cos(a * folds + 1.3 * sin(a)))), 0, 0];
    });
    if (T.wrap || fine) sheet(S.TRIM, P.CAPE, n(33, 18, 10), 1, false, (u, v) => { const a = open + (TAU - 2 * open) * u, t = .945 + .045 * v, y = 1.432 + (low - 1.432) * t, [w, f, b] = torso(1.0), k = 1 + .085 * cos(a * folds + 1.3 * sin(a)) * (fine ? 1 : .7), o = (fine ? .016 : .033) + .052 * t, [x, z] = across(a, (shoulder + reach + o) * k, (f + .025 + o * .8) * k, (b + .04 + o * 1.1) * k, .94); return [[x, y, z], .96, 0, 0]; });
    // 翻領和扣
    sheet(S.CLOAK, P.BODY, n(20, 9), n(4, 2), false, (u, v) => { const a = .5 + (TAU - 1) * u, r = .066 + .044 * v + .010 * sin(v * PI); return [[r * sin(a) * 1.12, 1.462 - .055 * v * v - .014 * max(0, cos(a)), r * cos(a) - .014], 1.12 - .16 * v, 0, 0]; });
    if (fine) for (const s of [1, -1]) solid(S.GOLD, P.BODY, new THREE.SphereGeometry(.014, 8, 6).scale(1, 1, .5).translate(s * .056, 1.402, .066));
  }
  if (T.shawl) sheet(S.CLOAK, P.BODY, n(28, 14), n(5, 3), true, (u, v) => { const a = u * TAU, y = 1.438 - (.17 + .10 * max(0, -cos(a)) + .07 * max(0, cos(a)) ** 3) * v, [w, f, b] = torso(y), d = smooth(0, .62, v), [x, z] = across(a, w + (shoulder - w + .066) * d, f + .020 + .012 * d, b + .024 * d, .94), k = 1 + .035 * v * cos(a * 13); return [[x * k, y, z * k], 1.02 - .16 * v * (.5 - .5 * cos(a * 13)), 0, 0]; });

  // ================= 頭
  const CH = RIG.chin, head = (a, y, off = 0) => { const [w, f, b] = SKULL(y), [x, z] = across(a, w + off, f + off, b + off, .9); return [x, CH + y, z - .004]; };
  // 臉在正面加密。mark 為下巴起計的平面座標，著色器在此畫五官。
  sheet(S.FACE, P.HEAD, n(28, 13, 8), n(16, 8, 6), true, (u, v) => {
    const t = u * 2 - 1, a = PI * (.62 * t + .38 * t ** 3), y = .232 - .236 * (.5 - .5 * cos(v * PI * .94 + .06 * PI * v)), p = head(a, y);
    const front = max(0, cos(a));
    if (front > .3) { p[2] -= .0045 * Math.exp(-(((abs(p[0]) - .033) / .017) ** 2) - ((y - .098) / .018) ** 2); p[2] += .0025 * Math.exp(-(((p[0]) / .022) ** 2) - ((y - .036) / .016) ** 2); }
    return [p, (y < .012 ? .80 : 1), front > .12 ? p[0] : 9, y];
  });
  // 鼻尖
  if (!lite) { const z = SKULL(.072)[1] - .006, k = girl ? .8 : 1, rows = [[.090, .0035, .000], [.079, .0055, .0055 * k], [.0705, .0075, .0125 * k], [.0655, .0068, .0095 * k], [.0615, .004, .000]];
    sheet(S.FACE, P.HEAD, n(6, 2), 4, false, (u, v, i, j) => { const [y, w, o] = rows[j], t = u * 2 - 1; return [[t * w, CH + y, z + o * (1 - t * t) + (1 - abs(t)) * .001 + .0005], j === 4 ? .86 : 1, 7, y]; }); }
  if (!lite && T.head !== 'hood' && T.head !== 'helm') for (const s of [1, -1]) sheet(S.SKIN, P.HEAD, n(8, 4), n(4, 2), true, (u, v) => { const a = u * TAU, r = 1 - .75 * v * v; return [[s * (.074 + .012 * sin(v * 2.2)), CH + .090 + .027 * r * sin(a), -.010 + .016 * r * cos(a) - .006 * v], .92 - .14 * v, 0, 0]; });

  // ---- 頭髮
  const scalp = (a, y, off) => { const [w, f, b] = FALL(y), [x, z] = across(a, w + off, f + off, b + off, .94); return [x, CH + y, z - .004]; };
  // 髮束：路徑為 [方位角, 高度, 離頭皮距離]，中央隆起，末端收尖
  function lock(path, width, { thick = .011, slot = S.HAIR, part = P.HEAD, tone = 1, blunt = 0, rows = n(6, 4) } = {}) {
    const curve = new THREE.CatmullRomCurve3(path.map(([a, y, o]) => new THREE.Vector3(...scalp(a, y, o)))), c = new THREE.Vector3(), d = new THREE.Vector3(), out = new THREE.Vector3(), side = new THREE.Vector3(), across = n(4, 2, 2);
    sheet(slot, part, across, rows, false, (u, v) => {
      curve.getPoint(v, c); curve.getTangent(v, d);
      out.set(c.x, (c.y - CH - .09) * (c.y > CH + .09 ? 1 : .1), c.z + .004); out.addScaledVector(d, -out.dot(d)).normalize(); side.crossVectors(out, d);
      const t = u * 2 - 1, w = width * (blunt ? .8 + .2 * sin(v * PI) - (1 - blunt) * .8 * smooth(.7, 1, v) : (.55 + .55 * sin(min(1, v * 1.7) * PI / 2)) * (1 - v ** 2.6)), h = thick * (1 - t * t) * (1 - .75 * v);
      return [[c.x + side.x * t * w + out.x * h, c.y + side.y * t * w + out.y * h, c.z + side.z * t * w + out.z * h], tone * (1 - .22 * abs(t) - .10 * v * (path.at(-1)[1] < -.1 ? 1 : 0)), t, c.y - CH];
    });
  }
  // 緊貼頭皮的底層，遮住髮束之間的空隙
  function cap(line, off = .008, slot = S.HAIR, tone = .80, part = P.HEAD) {
    sheet(slot, part, n(20, 14), n(6, 6, 4), true, (u, v) => { const a = u * TAU, y = .232 + (line(a) - .232) * v ** 1.15, p = scalp(a, y, off * (v > .98 ? .35 : 1) * (y > .21 ? 1.4 : 1)); if (y > .2) p[1] += off * 1.5; if (v === 0) { p[0] = 0; p[1] += fine ? .003 : .008; p[2] = -.014; } return [p, tone, sin(a * 18), y]; });
  }
  const style = T.hair, wild = k => { const v = sin(k * 91.7 + style.length * 7.3) * 43758.5; return (v - Math.floor(v)) * 2 - 1; };
  const bald = style === 'bald', cover = T.head, hat = cover === 'straw' || cover === 'cap' || cover === 'helm' || cover === 'scarf', length = { short:.030, spiky:.020, mop:.028, bald:.035, bob:-.012, long:-.02, tail:.055, bun:.060, twin:.050 }[style];
  if (cover !== 'hood') {
    const line = a => { const c = cos(a); return c > .55 ? (bald ? .225 : .162) : c > -.1 ? (bald ? .12 : .162 + (.088 - .162) * smooth(.55, .15, c)) : max(length, .03) + (.088 - max(length, .03)) * smooth(-.45, -.1, c); };
    cap(line, bald ? .004 : .008);
    // 瀏海
    const fringe = { short:7, spiky:7, mop:8, bald:0, bob:9, long:8, tail:7, bun:6, twin:9 }[style], count = fine ? fringe : Math.ceil(fringe * (lite ? .4 : .6));
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) * 2 - 1 : 0, sweep = style === 'bun' ? sign(t || 1) * .55 : style === 'short' ? .30 : style === 'spiky' ? -.22 : .06 * wild(i), a = t * .82;
      const tip = (girl || style === 'mop' ? .126 : .134) + .008 * wild(i + 4) - (abs(t) > .8 ? .022 : 0) + (style === 'bun' ? .008 : 0), rise = style === 'spiky' ? .030 : .018;
      // 戴頭盔時只露出盔沿下的一截
      lock(cover === 'helm' ? [[a, .168, .004], [a + sweep * .3, .152, .010], [a + sweep, tip, .011]] : [[a * .5 - sweep * .5, .222, .012], [a * .86 - sweep * .2, .197, rise], [a + sweep * .3, .160, .017], [a + sweep, tip, .011]], n(.0155, .024, .040) * (style === 'bob' || style === 'twin' ? 1.12 : 1), { thick:.010, tone:1 + .06 * wild(i + 9) });
    }
    // 鬢邊
    for (const s of [1, -1]) for (let i = 0; i < (bald || cover === 'helm' ? 0 : n(3, 2)); i++) {
      const low = girl ? { bob:-.004, long:-.13, tail:-.02, bun:.012, twin:.012 }[style] ?? 0 : .062 - i * .012, a = s * (1.02 + i * .24);
      lock([[a * .72, .212, .012], [a, .168, .018], [a * 1.02, (.168 + low) / 2, .013], [a * (girl ? .97 : 1.06), low + .010 * wild(i), .010]], n(.017, .025), { thick:.011, tone:1.02 - .05 * i, part:low < -.05 ? P.FALL : P.HEAD });
    }
    // 頭頂和後腦
    const around = bald || cover === 'helm' ? 0 : n(13, 7);
    for (let i = 0; i < around; i++) {
      const t = i / (around - 1), a = 1.30 + (TAU - 2.60) * t, w = n(.026, .042), k = wild(i + 20);
      if (style === 'spiky') { lock([[a * .98, .224, .010], [a, .19, .024], [a + .06 * k, .135, .030], [a + .16 * k, .075 + .018 * k, .044 + .010 * k]], w, { thick:.016, tone:1 + .06 * k }); if (i % 2 === 0) lock([[a, .13, .012], [a, .09, .020], [a + .1 * k, .030, .022]], w * .85, { thick:.012, tone:.92 }); }
      else if (style === 'long') lock([[a, .222, .010], [a, .17, .020], [a, .06, .018], [a, -.08, .016], [a + .05 * k, -.24, .020], [a + .10 * k, -.36 + .03 * k, .012]], w * 1.12, { thick:.014, tone:1 + .06 * k, part:P.FALL, blunt:.3, rows:n(12, 5) });
      else if (style === 'bob') lock([[a, .222, .010], [a, .17, .022], [a, .08, .024], [a + .03 * k, .012, .022], [a + .04 * k, -.022 + .008 * k, .006]], w * 1.1, { thick:.013, tone:1 + .05 * k, blunt:.45 });
      else if (style === 'short' || style === 'mop') lock([[a, .222, .010], [a, .18, .020], [a + .03 * k, .11, .018], [a + .08 * k, .045 + .012 * k, .012]], w, { thick:.012, tone:1 + .06 * k });
      else { const knot = style === 'twin' ? (a < PI ? 1.95 : TAU - 1.95) : PI, ky = style === 'bun' ? .165 : style === 'twin' ? .135 : .175; lock([[a, .10 - .05 * max(0, -cos(a)), .006], [a + (knot - a) * .4, .13, .015], [knot + (a - knot) * .15, ky, .018]], w * .95, { thick:.010, tone:1 + .06 * k, blunt:.7 }); }
    }
    // 馬尾、髮髻、雙馬尾
    const ribbon = p => lite || solid(S.TRIM, P.HEAD, new THREE.TorusGeometry(.019, .008, n(6, 4), n(12, 7)).rotateX(p[3] ?? .5).translate(p[0], p[1], p[2]));
    if (style === 'tail') { ribbon([0, CH + .178, -.122, .3]); for (let i = 0; i < n(7, 3); i++) { const k = wild(i + 40), t = i / n(6, 2) * 2 - 1; lock([[PI + t * .06, .180, .018], [PI + t * .22, .165, .058], [PI + t * .30, .07, .064], [PI + t * .22, -.07, .042], [PI + t * .16 + .05 * k, -.20 + .02 * k, .030]], n(.021, .032), { thick:.018, part:P.FALL, tone:1 + .07 * k, rows:n(10, 5) }); } }
    if (style === 'twin') for (const s of [1, -1]) { const q = scalp(s * 1.95, .135, .024); ribbon([...q, .2]); for (let i = 0; i < n(5, 2); i++) { const k = wild(i + 50 + s), a = s * (1.95 + (i / n(4, 1) - .5) * .5); lock([[s * 1.95, .138, .018], [a, .12, .062], [a, .02, .066], [a, -.10, .040], [a + .08 * k, -.17, .030]], n(.018, .030), { thick:.016, part:P.FALL, tone:1 + .07 * k }); } }
    if (style === 'bun') { solid(S.HAIR, P.HEAD, new THREE.SphereGeometry(.043, n(16, 8), n(12, 6)).scale(1, .92, .85).translate(0, CH + .185, -.118), .96); ribbon([0, CH + .178, -.092, .2]); if (fine) for (let i = 0; i < 3; i++) solid(S.HAIR, P.HEAD, new THREE.TorusGeometry(.030 - i * .008, .010, 6, 18).rotateX(.25).translate(0, CH + .187, -.132 - i * .010), 1.12); }
  }
  // 鬍
  if (T.beard) for (let i = 0; i < n(11, 6, 3); i++) { const t = i / n(10, 5, 2) * 2 - 1, k = wild(i + 70); lock([[t * 1.12, .062 - .030 * (1 - abs(t)), -.010 * abs(t)], [t * .98, .016, -.004 - .014 * abs(t)], [t * .55, -.05 * (1 - .5 * abs(t)), .002 + .02 * (1 - abs(t))], [t * .28, -.115 * (1 - .55 * abs(t)) + .008 * k, -.004]], n(.016, .026), { thick:.012, tone:1.04 + .06 * k }); }
  if (T.beard || T.moustache) for (const s of [1, -1]) lock([[s * .03, .058, .004], [s * .28, .054, .008], [s * .55, .040, .008], [s * .70, T.beard ? .022 : .046, .010]], .0085, { thick:.007, tone:1.05 });

  // ---- 帽、頭巾、頭盔、兜帽
  const lathe = (slot, rows, tilt = 0, wave = 0) => sheet(slot, P.HEAD, n(24, 13), rows.length - 1, true, (u, v, i, j) => { const a = u * TAU, [r, y, k = 1] = rows[j], w = r * (1 + .0 * a), up = r > .13 ? wave * cos(a * 2) * (r - .13) / .08 : 0, z = w * 1.12 * cos(a); return [[w * sin(a), CH + y + up - z * tilt, z - .012], k, 0, 0]; });
  if (cover === 'straw') { lathe(S.STRAW, [[.004, .275], [.050, .274], [.074, .262], [.084, .235], [.090, .186], [.092, .172], [.150, .168, .96], [.205, .160, 1.02], [.212, .154, .9], [.150, .160, .62], [.088, .164, .55]], .05, .016); lathe(S.TRIM, [[.0875, .208], [.0935, .206], [.0955, .180], [.0925, .176]], .05); }
  if (cover === 'cap') { cap(a => .150 + .012 * cos(a), .024, S.TRIM, 1); lathe(S.TRIM, [[.094, .166, .8], [.103, .160, .9], [.103, .144, .9], [.092, .142, .7]], .02); solid(S.TRIM, P.HEAD, new THREE.SphereGeometry(.09, n(18, 9), n(10, 5)).scale(1.16, .50, 1.2).rotateZ(-.18).translate(.018, CH + .214, -.020), 1.06); }
  if (cover === 'scarf') { cap(a => cos(a) > .3 ? .172 : .172 + (.055 - .172) * smooth(.3, -.5, cos(a)), .024, S.TRIM, 1); sheet(S.TRIM, P.FALL, n(10, 5), n(6, 3), false, (u, v) => { const a = PI + (u - .5) * 1.7 * (1 - .75 * v), y = .075 - .17 * v; return [scalp(a, y, .026 + .012 * sin(v * 3) + .006 * cos(u * 20)), .94 - .1 * v, 0, 0]; }); }
  if (cover === 'helm') {
    cap(a => cos(a) > .5 ? .156 : cos(a) > -.2 ? .156 + (.030 - .156) * smooth(.5, .1, cos(a)) : .020, .024, S.METAL, 1.02);
    lathe(S.GOLD, [[.100, .170, .9], [.108, .166], [.108, .150], [.098, .148, .8]], .0);
    sheet(S.METAL, P.HEAD, 2, n(14, 7), false, (u, v) => { const a = -.75 + 3.2 * v, r = .116 + .022 * sin(v * PI) * (1 - abs(u * 2 - 1)); return [[(u - .5) * .024, CH + .125 + r * cos(a) * 1.02, -.012 - r * sin(a) * 1.04], 1.15, 0, 0]; });
    if (fine) sheet(S.CLOAK, P.HEAD, 6, 16, true, (u, v) => { const a = -.35 + 2.5 * v, r = .150 + .030 * sin(v * PI), q = u * TAU, t = .020 * sin(v * PI) ** .5; return [[t * sin(q), CH + .125 + (r + t * 1.5 * cos(q)) * cos(a), -.012 - (r + t * 1.5 * cos(q)) * sin(a)], 1.1 - .2 * abs(cos(v * 40)), 0, 0]; });
  }
  if (cover === 'hood') {
    // 兜帽整個包住頭，只在臉前留開口。開口由額角斜向下頜，後腦略為隆起。
    const edge = a => -.03 + .235 * smooth(.42, .80, cos(a));
    const hoodAt = (a, y, off) => { const c = cos(a), p = scalp(a, y, off + .010 * max(0, c)); p[1] += off * smooth(.10, .23, y); p[2] += .016 * max(0, c) - .030 * max(0, -c) * smooth(-.02, .10, y) * smooth(.232, .15, y); return p; };
    sheet(S.CLOAK, P.HEAD, n(32, 18), n(9, 6), true, (u, v) => {
      const a = u * TAU, y = .232 + (edge(a) - .232) * v ** .8, p = hoodAt(a, y, .024);
      if (v === 0) { p[0] = 0; p[1] = CH + .264; p[2] = -.020; }
      return [p, (1.05 - .12 * v) * (1 - .06 * (.5 + .5 * sin(a * 7 + y * 30)) * v), 0, 0];
    });
    sheet(S.TRIM, P.HEAD, n(26, 14), 1, false, (u, v) => { const a = -1.12 + 2.24 * u, e = edge(a), t = (e + .03) / .235; return [hoodAt(a, e - .003 + v * (.013 + .16 * t * (1 - t)), .027), 1.05, 0, 0]; });
    sheet(S.CLOAK, P.BODY, n(24, 12), n(4, 2), true, (u, v) => { const a = u * TAU, r = .088 + .035 * v; return [[r * sin(a) * 1.12, CH + .010 - .075 * v - .015 * max(0, cos(a)), r * cos(a) * 1.02 - .016], .92 - .1 * v, 0, 0]; });
    for (let i = 0; i < n(5, 3); i++) { const t = i / n(4, 2) * 2 - 1; lock([[t * .7, .215, .004], [t * .9, .175, .010], [t * .95 + .12, .130 - .02 * abs(t), .008]], n(.017, .038), { thick:.008 }); }
    for (const s of [1, -1]) lock([[s * 1.05, .19, .006], [s * 1.12, .11, .008], [s * .98, .015, .010]], .016, { thick:.008 });
  }

  // ================= 隨身物
  if (T.sword === 'back') {
    const m = new THREE.Matrix4().makeRotationZ(.62).setPosition(0, 1.17, T.cape ? -.185 : -.135), g = (slot, geo, x, y, z, k) => solid(slot, P.BODY, geo.translate(x, y, z).applyMatrix4(m), k);
    g(S.LEATHER, new THREE.BoxGeometry(.058, .78, .022), 0, -.05, 0, .9); g(S.GOLD, new THREE.BoxGeometry(.066, .05, .028), 0, .33, 0); g(S.GOLD, new THREE.BoxGeometry(.066, .06, .028), 0, -.42, 0);
    g(S.GOLD, new THREE.BoxGeometry(.19, .026, .034), 0, .372, 0); g(S.LEATHER, new THREE.CylinderGeometry(.013, .014, .17, n(8, 5)), 0, .47, 0, 1.4); g(S.GOLD, new THREE.SphereGeometry(.022, 8, 6), 0, .567, 0);
  }
  if (T.sword === 'hip') {
    const m = new THREE.Matrix4().makeRotationX(.42).setPosition(shoulder + .012, .93, -.03), g = (slot, geo, y, k) => solid(slot, P.BODY, geo.translate(0, y, 0).applyMatrix4(m), k);
    g(S.VEST, new THREE.BoxGeometry(.022, .66, .040), -.27, 1); g(S.GOLD, new THREE.BoxGeometry(.028, .045, .046), .04); g(S.GOLD, new THREE.BoxGeometry(.030, .05, .046), -.58); g(S.GOLD, new THREE.BoxGeometry(.030, .020, .14), .075); g(S.LEATHER, new THREE.CylinderGeometry(.011, .012, .13, n(8, 5)), .145, 1.5); g(S.GOLD, new THREE.SphereGeometry(.018, 8, 6), .22);
  }
  if (T.spear) {
    const x = -(shoulder + .012 + .017), z = .262;
    solid(S.WOOD, P.BODY, new THREE.CylinderGeometry(.0135, .0145, 2.05, n(8, 5)).translate(x, 1.03, z)); solid(S.GOLD, P.BODY, new THREE.CylinderGeometry(.020, .016, .07, n(8, 5)).translate(x, 2.07, z));
    solid(S.METAL, P.BODY, new THREE.ConeGeometry(.040, .24, 4).scale(1, 1, .32).translate(x, 2.215, z), 1.2); solid(S.CLOAK, P.BODY, new THREE.ConeGeometry(.034, .12, n(8, 5), 1, true).translate(x, 1.99, z));
  }
  if (T.cane) { const x = -(shoulder + .012 + .015), z = .222; solid(S.WOOD, P.BODY, new THREE.CylinderGeometry(.012, .010, .93, n(8, 5)).translate(x, .465, z)); solid(S.WOOD, P.BODY, new THREE.TorusGeometry(.034, .012, n(6, 4), n(10, 6), PI).rotateY(PI / 2).translate(x, .925, z - .034)); }
  // 小孩和老人的頭身比：以頸為中心放大頭部
  const big = T.headScale ?? 1;
  return finish(big === 1 ? null : grown(big));
}

// 體型
export const TYPES = [
  { name:'townsman', hair:'short', vest:1.0, sleeve:1.02, hem:.88, loose:.010, pouch:true, waist:.985, baggy:.012 },
  { name:'adventurer', hair:'spiky', hem:.60, flare:.075, band:S.TRIM, boot:.40, strap:1, sword:'back', placket:true, pouch:true },
  { name:'traveller', hair:'short', head:'hood', hem:.62, cape:.24, wrap:true, boot:.36 },
  { name:'townswoman', girl:true, hair:'bun', hem:.10, flare:.135, folds:13, deep:.10, skirt:S.BOTTOM, band:S.TRIM, vest:1.06, laced:true, sleeve:1.0, loose:.014, apron:.36, belt:false, top:S.LINEN, collar:S.LINEN, cuff:S.LINEN },
  { name:'fencer', girl:true, hair:'long', hem:.66, flare:.13, folds:12, deep:.10, skirt:S.CLOAK, band:S.LINEN, under:S.LINEN, vest:1.03, cape:.60, boot:.46, glove:S.LEATHER, sword:'hip' },
  { name:'merchant', hair:'short', head:'straw', moustache:true, stout:1.24, hem:.66, flare:.05, apron:.52, bib:true, belt:false, sleeve:1.0, loose:.012, boot:.30 },
  { name:'maid', girl:true, hair:'tail', hem:.40, flare:.15, folds:12, deep:.10, skirt:S.TOP, band:S.TRIM, strap:-1, pouch:true, boot:.34, sleeve:.92, bell:1.2 },
  { name:'guard', hair:'short', head:'helm', hem:.66, flare:.05, plate:true, tabard:true, pauldron:true, boot:.44, glove:S.LEATHER, spear:true },
  { name:'elder', hair:'bald', beard:true, old:true, hem:.14, flare:.07, folds:8, deep:.06, robe:true, band:S.TRIM, shawl:true, cane:true, bell:2.2, loose:.012 },
  { name:'granny', girl:true, old:true, hair:'bun', head:'scarf', stout:1.12, hem:.12, flare:.12, folds:12, deep:.09, skirt:S.BOTTOM, shawl:true, apron:.46, belt:false },
  { name:'boy', hair:'mop', child:true, headScale:1.24, vest:1.02, sleeve:1.12, hem:.84, boot:.24, baggy:.012 },
  { name:'girl', girl:true, hair:'twin', child:true, headScale:1.24, hem:.42, flare:.15, folds:11, deep:.09, band:S.LINEN, sleeve:1.20, loose:.016, collar:S.LINEN },
  { name:'scholar', girl:true, hair:'bob', hem:.12, flare:.10, folds:9, deep:.07, robe:true, band:S.TRIM, bell:1.8, strap:1, pouch:true },
];

// ---- 遠景三級。用同一組尺寸表和配色，只保留外廓、手腳和大色塊，換級時輪廓不變。
function distant(T, k) {
  const { sheet, solid, finish } = sculptor(), n = (...v) => v[k];
  const { girl = false, stout = 1 } = T, torso = table(TORSO[girl ? 'woman' : 'man']), shoulder = (girl ? .134 : .160) * (stout > 1 ? 1.05 : 1), armX = armLine(shoulder);
  const top = T.top ?? S.TOP, hem = T.hem ?? .79, long = hem < .3, tucked = hem >= .78, boot = T.boot ?? .13, last = k === 2;
  // rows 為 [高度, 半寬, 前深, 後深, x, z]
  const tube = (slot, part, sides, rows, from = 0, to = TAU, shade = 1) => sheet(slot, part, sides, rows.length - 1, to - from > 6.28, (u, v, i, j) => { const a = from + (to - from) * u, [y, w, f, b, x = 0, z = 0] = rows[j], [px, pz] = across(a, w, f, b, .94); return [[x + px, y, z + pz], shade, 0, 0]; });
  const at = (y, off = 0) => { const [w, f, b] = torso(y), g = 1 + (stout - 1) * smooth(1.38, 1.1, y); return [y, w * g + off, f * g * (stout > 1 ? 1.1 : 1) + off, b * g + off]; };
  const flare = (v, off = 0) => { const [, w, f, b] = at(1.03), o = (T.flare ?? .06) * v ** (long ? .8 : 1) + off; return [1.03 + (hem - 1.03) * v, w + o, f + o * .92, b + o * .98]; };
  const chest = T.plate ? S.METAL : T.vest ? S.VEST : top, lower = tucked ? S.BOTTOM : T.skirt ?? top;
  tube(chest, P.BODY, n(6, 5, 4), n([1.436, 1.36, 1.26, 1.03], [1.43, 1.34, 1.03], [1.43, 1.31, 1.03]).map(y => at(y, T.vest || T.plate ? .010 : 0)));
  if (tucked) tube(lower, last ? P.BODY : P.SKIRT, n(6, 4, 4), [at(1.03, .008), at(.84, .006)]);
  else tube(lower, last ? P.BODY : P.SKIRT, n(8, 5, 4), n([0, 1], [0, 1], [0, 1]).map(v => flare(v, .004)));
  if (T.apron || T.tabard) { const e = (1.03 - (T.apron ?? .56)) / (1.03 - hem); if (!last) tube(T.apron ? S.LINEN : S.CLOAK, P.SKIRT, n(4, 2), [flare(0, .026), flare(min(e, 1.3), .046)], T.apron ? -1.12 : -.55, T.apron ? 1.12 : .55); }
  if (T.bib && !last) tube(S.LINEN, P.BODY, 2, [at(1.29, .018), at(1.03, .018)], -.6, .6);
  if (T.belt !== false && k === 0) tube(S.LEATHER, P.BODY, 6, [at(1.052, .016), at(1.008, .016)]);
  if (T.band && k === 0) { const w = flare(1, .008); tube(T.band, P.SKIRT, 8, [flare(.90, .008), w]); }
  // 手臂連手
  const sleeve = T.sleeve ?? .87, thick = girl ? .86 : 1.03;
  if (!last) for (const s of [1, -1]) {
    const row = (y, g = 1) => { const [w, d] = ARM_AT(y); return [y, w * thick * g + .004, d * thick * g + .004, d * thick * g + .004, s * armX(y), -.004]; };
    tube(top, P.ARM, n(4, 3), n([1.376, 1.15, 1.04, sleeve], [1.37, 1.09, sleeve]).map(y => row(y)));
    tube(T.glove ?? S.SKIN, P.ARM, 3, [row(min(sleeve, 1.02) + .01, .85), [.735, .010, .022, .022, s * (armX(.8) - .018), 0], ]);
  }
  // 腿和鞋
  if (!long) for (const s of last ? [0] : [1, -1]) {
    const line = y => { const [w, f, b] = LEG_AT(y); return last ? [y, .125, .06, .06] : [y, w + .004, f + .004, b + .004, s * legX(y), -.004]; }, cut = boot > .2 ? boot : .10;
    tube(T.leg ?? S.BOTTOM, last ? P.BODY : P.LEG, n(4, 3, 3), n([tucked ? .90 : .80, .54, .40, cut - .02], [tucked ? .90 : .80, .47, cut - .02], [.84, 0]).map(line));
    if (!last) tube(S.LEATHER, P.LEG, n(4, 3), [...(boot > .2 ? [[boot, .058, .058, .070, s * legX(boot), -.004]] : []), [.11, .042, .050, .054, s * .088, 0], [0, .052, .168, .062, s * .092, 0]]);
  } else if (k === 0) for (const s of [1, -1]) tube(S.LEATHER, P.LEG, 3, [[.10, .040, .06, .05, s * .088, 0], [0, .050, .168, .062, s * .092, 0]]);
  // 頭
  const CH = RIG.chin, skull = (y, off = 0) => { const [w, f, b] = SKULL(y); return [CH + y, w + off, f + off, b + off, 0, -.004]; };
  tube(S.SKIN, P.HEAD, n(6, 5, 3), last ? [skull(.17), skull(.06), [1.42, .05, .05, .06, 0, 0]] : [skull(.165), skull(.085), skull(.004)]);
  if (!last) tube(S.SKIN, P.HEAD, 3, [[CH + .03, .042, .042, .042, 0, -.018], [1.43, .042, .042, .042, 0, -.018]], 0, TAU, .85);
  if (T.collar !== false && k === 0 && !T.cape) tube(T.collar ?? S.LINEN, P.BODY, 6, [[1.452, .050, .046, .064, 0, 0], at(1.409, .006)]);
  // 頭髮或頭飾：前額高、兩側到耳、後面按髮型長度
  const style = T.hair, cover = T.head, wrap = cover === 'hood' || cover === 'helm' || cover === 'scarf', slot = { hood:S.CLOAK, helm:S.METAL, scarf:S.TRIM }[cover] ?? S.HAIR;
  const back = wrap ? { hood:-.03, helm:.03, scarf:.05 }[cover] : { short:.045, spiky:.05, mop:.045, bald:.035, bob:-.016, long:-.16, tail:.055, bun:.055, twin:.05 }[style], off = wrap ? .028 : style === 'spiky' ? .028 : .019;
  const cols = n(8, 6, 5), rows = n(2, 2, 1);
  sheet(slot, P.HEAD, cols, rows, true, (u, v) => {
    const a = u * TAU, c = cos(a), y0 = c > .6 ? (style === 'bald' && !wrap ? .215 : cover === 'hood' ? .19 : .148) : c > -.2 ? min(back + .06, girl || wrap ? .02 : .07) : back, y = .232 + (y0 - .232) * v ** .9, [w, f, b] = FALL(y), [x, z] = across(a, w + off, f + off * .8, b + off, .94);
    return v === 0 ? [[0, CH + .250 + off * .3, -.014], 1, 0, 0] : [[x, CH + y + off * smooth(.12, .23, y), z - .004], 1.02 - .08 * v, sin(a * 5), y];
  });
  const strand = (x0, y0, z0, x1, y1, z1, w) => tube(S.HAIR, P.FALL, 3, [[y0, w, w, w, x0, z0], [y1, w * .35, w * .35, w * .35, x1, z1]]);
  if (!last && style === 'long') tube(S.HAIR, P.FALL, n(4, 2), [[CH + .05, .088, .09, .108, 0, -.004], [CH - .12, .112, .09, .116, 0, -.004], [CH - .37, .095, .09, .104, 0, -.004]], 1.35, TAU - 1.35);
  if (!last && style === 'tail') strand(0, CH + .19, -.135, 0, CH - .20, -.135, .045);
  if (!last && style === 'twin') for (const s of [1, -1]) strand(s * .125, CH + .15, -.03, s * .125, CH - .17, -.03, .034);
  if (k === 0 && style === 'bun') solid(S.HAIR, P.HEAD, new THREE.OctahedronGeometry(.046).translate(0, CH + .185, -.122));
  if (T.beard) tube(S.HAIR, P.HEAD, n(4, 2, 2), [[CH + .055, .070, .092, .02, 0, 0], [CH - .105, .022, .085, .0, 0, 0]], -1.2, 1.2);
  if (cover === 'straw') { tube(S.STRAW, P.HEAD, n(9, 6, 4), [[CH + .272, .045, .05, .05, 0, -.012], [CH + .186, .090, .10, .10, 0, -.012], [CH + .158, .208, .232, .232, 0, -.012]]); if (k === 0) tube(S.TRIM, P.HEAD, 7, [[CH + .21, .096, .106, .106, 0, -.012], [CH + .176, .104, .114, .114, 0, -.012]]); }
  // 披風和披肩
  if (T.cape) { const open = T.wrap ? .34 : 1.25, reach = T.wrap ? .088 : .062, line = (y, d, o) => { const [, w, f, b] = at(max(1, y)); return [y, w + (shoulder - w + reach) * d + o, f + .025 * d + o * .8, b + .03 * d + .01 + o]; };
    tube(S.CLOAK, last ? P.BODY : P.CAPE, n(8, 5, 3), n([line(1.44, 0, .012), line(1.29, 1, .018), line((1.29 + T.cape) / 2, 1, .038), line(T.cape, 1, .064)], [line(1.44, 0, .012), line(1.29, 1, .02), line(T.cape, 1, .064)], [line(1.43, .4, .01), line(T.cape, 1, .06)]), open, TAU - open, .95);
    if (!last) tube(S.CLOAK, P.BODY, n(6, 4), [[1.475, .072, .06, .08, 0, -.01], [1.405, .125, .09, .115, 0, -.01]], T.wrap ? 0 : .5, T.wrap ? TAU : TAU - .5, 1.05); }
  if (T.shawl && !last) { const [, w, f, b] = at(1.36), q = shoulder - w + .066; tube(S.CLOAK, P.BODY, n(8, 6), [at(1.438, .006), [1.345, w + q, f + .032, b + .024], [1.21, w + q - .004, f + .040, b + .030]]); }
  // 隨身物
  const rod = (slot, x, z, y0, y1, w) => tube(slot, P.BODY, 3, [[y1, w, w, w, x, z], [y0, w, w, w, x, z]]);
  if (T.sword && !last) { const m = T.sword === 'back' ? new THREE.Matrix4().makeRotationZ(.62).setPosition(0, 1.17, T.cape ? -.185 : -.135) : new THREE.Matrix4().makeRotationX(.42).setPosition(shoulder + .012, .93, -.03); solid(S.LEATHER, P.BODY, new THREE.BoxGeometry(T.sword === 'back' ? .058 : .024, T.sword === 'back' ? 1.0 : .86, .04).translate(0, T.sword === 'back' ? .06 : -.2, 0).applyMatrix4(m)); if (k === 0) solid(S.GOLD, P.BODY, new THREE.OctahedronGeometry(1).scale(T.sword === 'back' ? .10 : .02, .02, T.sword === 'back' ? .02 : .08).translate(0, T.sword === 'back' ? .372 : .075, 0).applyMatrix4(m)); }
  if (T.spear) { const x = -(shoulder + .029); rod(S.WOOD, x, .262, 0, 2.1, .017); if (!last) solid(S.METAL, P.BODY, new THREE.OctahedronGeometry(1).scale(.034, .13, .015).translate(x, 2.2, .262), 1.2); }
  if (T.cane && !last) rod(S.WOOD, -(shoulder + .027), .222, 0, .93, .013);
  const big = T.headScale ?? 1;
  return finish(big === 1 ? null : grown(big));
}

export const LEVELS = 6;
export const figure = (type, level) => level < 3 ? person(type, level) : distant(type, level - 3);
