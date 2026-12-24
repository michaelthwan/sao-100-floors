// 牛、綿羊、山羊的形體。軀幹和頭由骨架的距離場合成平滑曲面；小腿、蹄、角、耳、尾分開做，根部埋在身體內。
// 單位公尺，前方為 +Z。rig：x 頭頸跟隨量，y 尾，z 腿的編號（1 左前、2 右前、3 左後、4 右後，小數 .25 表示毛色由著色器畫），w 腿的跟隨量。
import * as THREE from 'three';
import { bin, bone, both, clamp, field, fromThree, skin, smooth, tube } from './beasts-shapes.js?v=2';

const { sin, cos, PI, hypot, min, max, ceil } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z), COAT = .25;
// poll 頭頂，tip 頭的方向角（向下），long 頭長；pivot 頸根；home 四足的位置 [x, 前 z, 後 z]；top 腿開始擺動的高度
export const FORM = {
  cow:{ poll:[1.47, 1.10], tip:.74, long:.50, slim:1, nose:1, pivot:[1.12, .62], bow:1.16, reach:.32, home:[.20, .57, -.60], top:.98, cell:[.076, .10, .16], hoof:'#3b3029',
    trunk:[bone(0, 1.09, .40, .35, 0, 1.05, -.12, .385, .12, .90), bone(0, 1.13, -.12, .34, 0, 1.18, -.58, .25, .12, .98), bone(0, 1.42, .48, .07, 0, 1.44, .28, .06, .18), bone(0, 1.42, .28, .05, 0, 1.41, -.70, .05, .12),
      ...both(.21, 1.36, -.42, .06, .25, 1.34, -.50, .05, .13), ...both(.12, 1.26, -.62, .16, .10, 1.24, -.74, .12, .10), bone(0, 1.41, -.70, .06, 0, 1.38, -.83, .04, .08), bone(0, .84, .62, .15, 0, .76, .26, .15, .16),
      ...both(.20, 1.24, .40, .13, .21, .96, .60, .13, .09, .72), bone(0, 1.20, .58, .25, 0, 1.36, 1.06, .145, .16, .62), bone(0, 1.00, .74, .10, 0, 1.17, 1.04, .055, .16, .5)],
    legs:[...both(.21, .96, .56, .125, .20, .56, .565, .064, .10, .86), ...both(.17, 1.14, -.56, .20, .21, .84, -.52, .125, .12, .78), ...both(.21, .86, -.53, .115, .20, .55, -.715, .058, .09, .8)],
    fore:[[.72, .56, .072], [.60, .565, .062], [.50, .58, .066], [.44, .572, .050], [.30, .565, .039], [.18, .565, .050], [.12, .585, .043], [.07, .60, .055]], hind:[[.70, -.63, .078], [.60, -.70, .062], [.54, -.725, .066], [.46, -.71, .049], [.31, -.68, .041], [.18, -.65, .051], [.12, -.625, .044], [.07, -.605, .055]] },
  sheep:{ poll:[.93, .56], tip:.72, long:.29, slim:.86, nose:.86, pivot:[.64, .34], bow:1.30, reach:.235, home:[.13, .30, -.32], top:.50, cell:[.058, .085, .115], hoof:'#2a221e', wool:true,
    trunk:[bone(0, .60, .22, .205, 0, .59, -.24, .222, .10), bone(0, .60, -.28, .205, 0, .62, -.38, .16, .10), bone(0, .54, .34, .15, 0, .50, .10, .17, .12), bone(0, .67, .30, .17, 0, .83, .52, .105, .12, .9), ...both(.11, .52, -.30, .13, .13, .40, -.30, .075, .08), ...both(.10, .52, .28, .12, .12, .42, .30, .07, .08)],
    legs:[], fore:[[.46, .30, .046], [.34, .30, .036], [.265, .306, .036], [.22, .30, .026], [.14, .298, .022], [.085, .30, .028], [.06, .31, .024], [.04, .318, .030]], hind:[[.46, -.30, .052], [.35, -.34, .038], [.285, -.375, .035], [.23, -.365, .026], [.14, -.345, .023], [.085, -.33, .029], [.06, -.32, .025], [.04, -.312, .030]] },
  goat:{ poll:[1.045, .545], tip:.66, long:.285, slim:.80, nose:.80, pivot:[.71, .34], bow:1.45, reach:.295, home:[.115, .30, -.33], top:.58, cell:[.040, .062, .10], hoof:'#2f2620',
    trunk:[bone(0, .665, .24, .155, 0, .625, -.12, .18, .08, .86), bone(0, .68, -.14, .155, 0, .71, -.32, .115, .08, .92), bone(0, .815, .25, .03, 0, .80, .10, .03, .10), bone(0, .795, .10, .026, 0, .80, -.34, .028, .07), ...both(.085, .79, -.22, .028, .10, .775, -.27, .024, .07), bone(0, .73, -.32, .10, 0, .73, -.40, .07, .07), bone(0, .55, .32, .075, 0, .52, .12, .08, .10),
      ...both(.095, .70, .22, .065, .10, .56, .31, .062, .06, .7), bone(0, .72, .30, .125, 0, .97, .53, .066, .10, .72)],
    legs:[...both(.10, .58, .30, .066, .11, .34, .30, .036, .05, .85), ...both(.08, .68, -.31, .105, .10, .52, -.28, .066, .06, .75), ...both(.10, .53, -.285, .060, .11, .34, -.375, .033, .05, .8)],
    fore:[[.44, .30, .040], [.36, .30, .035], [.30, .306, .037], [.255, .30, .026], [.165, .298, .021], [.095, .30, .027], [.065, .31, .023], [.045, .318, .029]], hind:[[.43, -.33, .042], [.36, -.37, .035], [.32, -.385, .036], [.27, -.375, .026], [.165, -.355, .022], [.095, -.34, .028], [.065, -.33, .024], [.045, -.322, .029]] },
};

function mesh(f, lo, hi, cell) { const n = ceil(hi[0] / cell) + .5; return skin(f, [-n * cell, lo[1], lo[2]], [n * cell, hi[1], hi[2]], cell); }
// 由橫切面連成的面。rows 為 [x, y, z][]
function loft(rows, close = false) {
  const n = rows[0].length, g = new THREE.BufferGeometry(), index = [];
  for (let i = 1; i < rows.length; i++) for (let j = 0; j < n - (close ? 0 : 1); j++) { const a = (i - 1) * n + j, b = (i - 1) * n + (j + 1) % n; index.push(a, b, b + n, a, b + n, a + n); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3)); g.setIndex(index); return fromThree(g);
}
const ball = (at, r, w, h, s = [1, 1, 1]) => fromThree(new THREE.SphereGeometry(r, w, h).scale(...s).translate(...at));

// level 0 近看，1 中距，2 遠看
export function animal(kind, level) {
  const F = FORM[kind], o = bin(), { long:L, slim:W, nose:M } = F, lod = (a, b, c) => [a, b, c][level], [py, pz] = F.poll, ct = cos(F.tip), st = sin(F.tip);
  // 頭的座標：x 向旁，a 由頭頂向鼻尖，n 向額頂。以頭長為單位
  const at = (x, a, n) => [x * L * W, py - a * L * st + n * L * ct, pz + a * L * ct + n * L * st], H = [1, 0, 0, 0], HC = [1, 0, COAT, 0];
  const hb = (x, a, n, r, x2, a2, n2, r2, k = .12, wide = 1) => bone(...at(x, a, n), r * L, ...at(x2, a2, n2), r2 * L, k * L, wide * W), pair = (...v) => [hb(...v), hb(-v[0], ...v.slice(1, 4), -v[4], ...v.slice(5))];
  const cow = kind === 'cow', goat = kind === 'goat', sheep = kind === 'sheep';
  const skull = [hb(0, .13, -.13, .225, 0, .34, -.15, .215, .15, .96), hb(0, .18, 0, .14, 0, .80, -.06, .115, .14, 1.02), hb(0, .24, -.33, .15, 0, .80, -.22, .115, .15, .74), ...pair(.12, .28, -.25, .13, .08, .50, -.22, .09, .12), hb(0, .84, -.14, .165 * M, 0, .92, -.16, .150 * M, .12, 1.22), ...pair(.15, .27, .02, .07, .14, .36, 0, .06, .10), hb(0, .02, -.03, .13, 0, .10, -.05, .14, .12, 1.1)];
  if (!cow) skull.push(hb(0, .42, .055, .07, 0, .68, .03, .065, .14, .9));
  const body = [...F.trunk, ...F.legs], f0 = field(body), puff = sheep && level === 2 ? .035 : sheep && level ? .015 : 0, fbody = (x, y, z) => f0(x, y, z) - puff, leg = F.legs.length ? field(F.legs) : () => 9, fhead = field(skull);
  const [vy, vz] = F.pivot, ny = py - .06 - vy, nz = pz - .03 - vz, nl = hypot(ny, nz);
  const neck = (y, z) => smooth(.02, 1, ((y - vy) * ny + (z - vz) * nz) / nl / nl) * smooth(vz - (sheep ? .10 : .02), vz + .10, z), legs = (x, z) => (z > 0 ? 1 : 3) + (x < 0 ? 1 : 0), follow = y => clamp((F.top - y) / (F.top - .1 * F.top));
  const shade = (y, b) => clamp(.90 + .14 * b, .72, 1), grey = new THREE.Color(), tone = v => grey.setRGB(v, v, v).clone(), tint = (hex, v) => new THREE.Color(hex).multiplyScalar(v);

  // ---- 軀幹、頸、上肢
  let lo = [0, 9, 9], hi = [0, 0, -9];
  for (const b of body) for (const [x, y, z, r] of [[b.ax, b.ay, b.az, b.ra], [b.ax + b.dx, b.ay + b.dy, b.az + b.dz, b.rb]]) { const q = r + .05; hi[0] = max(hi[0], x + q); lo[1] = min(lo[1], y - q); hi[1] = max(hi[1], y + q); lo[2] = min(lo[2], z - q); hi[2] = max(hi[2], z + q); }
  const cell = F.cell[level];
  o.add(mesh(fbody, lo.map(v => v - cell), hi.map(v => v + cell), cell), (x, y, z, a, b) => sheep ? tint('#d8cbb0', shade(y, b) * lod(.80, .92, 1.04)) : tone(shade(y, b)), (x, y, z) => { const w = follow(y) * smooth(.05, .005, leg(x, y, z)), n = neck(y, z); return [n, 0, (w > .001 ? legs(x, z) : 0) + COAT, w]; });
  // ---- 頭
  const hc = L * lod(.075, .13, .21), q1 = at(0, 0, .28), q2 = at(0, 1.12, -.55), q3 = at(0, 1.12, .2), q4 = at(0, -.15, -.5), ys = [q1[1], q2[1], q3[1], q4[1]], zs = [q1[2], q2[2], q3[2], q4[2]];
  const faceTone = '#75604f';
  o.add(mesh(fhead, [0, min(...ys), min(...zs)], [L * W * .5, max(...ys), max(...zs)], hc), (x, y, z, a, b) => sheep ? tint(faceTone, shade(y, b)) : tone(shade(y, b)), HC);
  for (const e of [1, -1]) {
    // 眼：深色眼球、虹膜、眼瞼和一點高光。沿距離場找到臉的表面
    const surf = (a, n) => { let x = .02; while (x < .6 && fhead(...at(x, a, n)) < 0) x += .005; return x; }, ea = .30, en = -.055, ex = surf(ea, en);
    if (level < 2) {
      const er = L * (cow ? .068 : .068), c = at(e * (ex - .025 / W), ea, en);
      o.add(ball(c, er, lod(12, 6), lod(8, 4), [.62, 1, 1.12]), cow ? '#1b110c' : '#c98f35', H);
      if (!level) {
        const out = (u, a, n) => { const p = at(0, a, n), z = at(0, 0, 0); return [c[0] + e * u * er, c[1] + (p[1] - z[1]) * er / L, c[2] + (p[2] - z[2]) * er / L]; };
        // 羊的瞳孔是橫的
        if (!cow) o.add(ball(out(.50, 0, 0), er, 8, 5, [.18, .30, .70]), '#120d0a', H);
        o.add(ball(out(.58, .30, .42), er * .20, 6, 4, [.5, 1, 1]), new THREE.Color(2.2, 2.2, 2.1), H);
        const lid = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * PI, row = []; for (const [r, u] of [[1.42, -.10], [1.16, .52], [.90, .58]]) row.push(out(u, -cos(t) * r * 1.12, sin(t) * r * .92 + .06)); lid.push(row); }
        o.add(loft(lid), cow ? '#4a2715' : goat ? '#5d3b22' : '#4a392e', H);
        o.add(ball(at(e * (surf(.93, -.09) * .72), .985, -.09), L * .030, 6, 4, [1, .8, 1.2]), '#2a1713', H);
      }
    }
    // 耳：由根部向外張開的葉形，中間凹入
    const rows = [], en2 = lod(6, 4, 3), eb = cow ? [.30, .10, -.10] : sheep ? [.29, .14, -.10] : [.25, .10, -.06], el = L * (cow ? .46 : sheep ? .46 : .50), drop = cow ? .10 : sheep ? .30 : -.10, back = goat ? .18 : .12, bw = L * (cow ? .135 : .105);
    const root = at(e * eb[0] * .8, eb[1], eb[2]);
    for (let i = 0; i <= en2; i++) { const t = i / en2, w = bw * (i === en2 ? .04 : (.42 + 1.9 * t * (1 - t)) * (1 - .25 * t)) , x = root[0] + e * t * el, y = root[1] - drop * el * t * t + .02 * t, z = root[2] - back * el * t; rows.push([-1, 0, 1].map(s => [x - e * abs1(s) * w * .1, y + s * w + (s ? 0 : 0), z + (s ? .32 * w : -.28 * w)])); }
    const earPaint = (x, y, z, a, b, d, i) => i % 3 === 1 && level < 2 ? cow ? '#c98d78' : sheep ? '#7a5a4c' : '#c79a7c' : cow ? '#6e3b20' : sheep ? '#665245' : '#7a4d2d';
    o.add(loft(rows), earPaint, H);
    // 角
    if (cow) { const h = [at(e * .04, .05, .0), at(e * .30, -.02, .07), at(e * .47, .02, .19), at(e * .47, .05, .36)].map(p => V(...p)); o.add(tube(h, t => L * (.072 * (1 - t) ** .7 + .006), lod(9, 5, 3), lod(12, 5, 3)), (x, y, z) => y > h[3].y - .045 ? '#4a3d33' : '#ddd0ae', H); }
    if (goat) { const h = [at(e * .11, .06, .08), at(e * .15, -.08, .34), at(e * .20, -.30, .55), at(e * .26, -.58, .55), at(e * .30, -.74, .40)].map(p => V(...p)); o.add(tube(h, t => L * (.088 * (1 - t) ** .75 + .008) * (level ? 1 : 1 + .09 * sin(t * 62)), lod(8, 5, 3), lod(30, 6, 4), .74), (x, y, z) => tint('#8a7b63', .82 + .2 * sin((y + z) * 60) * (level ? 0 : 1)), H); }
    // ---- 小腿和蹄：膝、管骨、球節、繫部，兩趾分開
    for (const front of [true, false]) {
      const line = front ? F.fore : F.hind, id = front ? 1 : 3, num = id + (e < 0 ? 1 : 0), sides = lod(9, 6, 4), [hx, fz, bz] = F.home, z0 = front ? fz : bz, use = line.filter((_, i) => level === 0 || i !== 1 && i !== 3 && (level === 1 || i !== 6));
      const ring = use.map(([y, z, r]) => Array.from({ length:sides }, (_, j) => { const a = -e * j / sides * PI * 2, knee = !front && y > F.top * .5 && y < F.top * .62 ? 1.25 : 1; return [e * hx + e * .01 * y + cos(a) * r * .84, y, z + sin(a) * r * (sin(a) < 0 ? knee : 1)]; }));
      const rig = (x, y) => [0, 0, num + (sheep ? 0 : COAT), follow(y)];
      const calf = loft(ring, true); if (e < 0) for (let i = 0; i < calf.nor.length; i++) calf.nor[i] *= outward(calf, e * hx) ? 1 : -1; else if (!outward(calf, e * hx)) for (let i = 0; i < calf.nor.length; i++) calf.nor[i] *= -1;
      o.add(calf, (x, y, z) => sheep ? tint('#6b5747', y < F.top * .3 ? .92 : 1) : tone(.93), rig);
      const [hy, , hr] = line.at(-1), toe = (u, w) => { const g = new THREE.CylinderGeometry(hr * .62, hr * .86, hy * 1.1, lod(8, 5, 4), 1); g.scale(w, 1, 1.35); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setZ(i, p.getZ(i) + hr * .32); return fromThree(g.translate(e * hx + u, hy * .52, z0 + hr * .10)); };
      if (level < 2) for (const u of [-1, 1]) o.add(toe(u * hr * .50, .62), F.hoof, [0, 0, num, 1]); else o.add(toe(0, 1.15), F.hoof, [0, 0, num, 1]);
    }
  }
  // ---- 各種牲口自己的部分
  if (cow) {
    const ud = field([bone(0, .80, -.30, .14, 0, .78, -.44, .13, .1, 1.05), ...(level ? [] : [-1, 1].flatMap(s => [-.32, -.44].map(z => bone(s * .065, .68, z, .026, s * .07, .595, z, .016, .05))))]);
    o.add(mesh(ud, [0, .53, -.62], [.20, .98, -.12], lod(.045, .08, .13)), '#dba394', [0, 0, 0, 0]);
    o.add(tube([V(0, 1.39, -.80), V(0, 1.33, -.90), V(0, 1.02, -.92), V(0, .74, -.89)], t => .034 - .018 * t, lod(7, 5, 3), lod(10, 5, 3)), tone(.95), (x, y) => [0, clamp((1.36 - y) * 1.1), COAT, 0]);
    o.add(tube([V(0, .80, -.895), V(0, .68, -.90), V(0, .55, -.89), V(0, .44, -.87)], t => .012 + .045 * sin(PI * min(1, t * 1.05)) ** .8 * (1 - .3 * t), lod(8, 5, 3), lod(8, 4, 3)), '#5b2f1a', (x, y) => [0, clamp((1.36 - y) * 1.1), 0, 0]);
    // 頸帶貼着頸部的表面，下面掛牛鈴
    if (level < 2) {
      const c = V(0, 1.315, .93), n = V(0, .32, 1).normalize(), u = V(1, 0, 0), v = V().crossVectors(n, u), sides = lod(20, 10), rows = [[], [], [], []], p = V(); let low = 9, lowAt = V();
      for (let i = 0; i < sides; i++) { const a = i / sides * PI * 2, d = V().addScaledVector(u, cos(a)).addScaledVector(v, sin(a)); let r = .05; while (r < .5 && f0(...p.copy(c).addScaledVector(d, r).toArray()) < 0) r += .006; [[-.03, .0], [-.026, .016], [.026, .016], [.03, 0]].forEach(([s, up], k) => { const q = p.copy(c).addScaledVector(n, s).addScaledVector(d, r + up); rows[k].push(q.toArray()); if (q.y < low) { low = q.y; lowAt = q.clone(); } }); }
      const w = neck(low, lowAt.z), hang = [w, 0, 0, 0]; o.add(loft(rows, true), '#8f3126', (x, y, z) => [neck(y, z), 0, 0, 0]);
      o.add(fromThree(new THREE.LatheGeometry([[.001, .125], [.035, .12], [.047, .10], [.056, .03], [.074, 0], [.064, 0]].map(q => new THREE.Vector2(...q)), lod(14, 7)).translate(0, low - .135, lowAt.z)), '#d09a3c', hang);
      if (!level) o.add(ball([0, low - .137, lowAt.z], .018, 6, 4), '#5e4a25', hang);
    }
  }
  if (goat) {
    if (level < 2) for (let i = 0; i < lod(7, 2); i++) { const s = (i % 3 - 1) * .05, b = at(s, .66 + .04 * (i % 4), -.28), l = .10 + .02 * (i % 3); o.add(tube([V(...b), V(b[0] * .7, b[1] - l * .6, b[2] + .008), V(b[0] * .2, b[1] - l * 1.25, b[2] - .012)], t => .017 * (1 - t) + .001, 5, 4), i % 2 ? '#e6d3b0' : '#d3bd97', H); }
    o.add(loft(Array.from({ length:lod(6, 4, 3) }, (_, i, n = lod(5, 3, 2)) => { const t = i / n, w = .040 * sin(PI * (.15 + .82 * t)); return [[-w, .765 + .085 * t - .004, -.415 - .055 * t], [0, .775 + .10 * t, -.42 - .04 * t], [w, .765 + .085 * t - .004, -.415 - .055 * t]]; })), '#5f3d25', (x, y) => [0, clamp((y - .76) * 3), 0, 0]);
  }
  if (sheep) {
    // 一綹綹的毛：由上向下、由前向後疊蓋，末端微微捲起
    const count = lod(290, 110, 0), long = lod(.098, .150), wide = lod(.035, .058), up = V(), d = V(), side = V(), p = V(), dir = V(), base = new THREE.Color('#d5c8ac'), tip = new THREE.Color('#fbf5e6'), col = new THREE.Color(), e = .004;
    const lock = (px, py2, pz2, nx, ny2, nz2, seed, size, rig) => {
      up.set(nx, ny2, nz2).normalize(); const s1 = sin(seed * 12.9), s2 = sin(seed * 7.7 + 2);
      // 沿身體側面向下梳；背脊向兩旁分開
      d.set(px * 2.2 + s1 * .60, -.75, -.30 + s2 * .55).addScaledVector(up, -d.dot(up)).normalize(); side.crossVectors(up, d);
      const rows = [[0, .70, .002, 0], [.55, 1, .028, .15], [1, .34, .012, .80]].map(([t, w, h, c]) => [-1, 0, 1].map(s => [0, 1, 2].map(k => { const P = [px, py2, pz2], U = [up.x, up.y, up.z], D = [d.x, d.y, d.z], S = [side.x, side.y, side.z]; return P[k] + D[k] * (t - .3) * long * size + S[k] * (s * w * wide * size + c * s1 * wide * size) + U[k] * ((s ? -.010 : h * size) + (s ? .3 * h : 0)); })));
      const g = loft(rows), nn = g.nor; for (let i = 0; i < nn.length; i += 3) { const v = nn[i] * up.x + nn[i + 1] * up.y + nn[i + 2] * up.z < 0 ? -1 : 1, a = nn[i] * v * .13 + up.x * .75, b = nn[i + 1] * v * .13 + up.y * .75, c = nn[i + 2] * v * .13 + up.z * .75, l = hypot(a, b, c); nn[i] = a / l; nn[i + 1] = b / l; nn[i + 2] = c / l; }
      const dark = .92 + .08 * s2; o.add(g, (x, y, z, a, b, c, i) => col.copy(base).lerp(tip, (i % 3 === 1 ? .55 : .05) + .45 * (i / 3 | 0) / (rows.length - 1)).multiplyScalar(dark * (.86 + .14 * clamp(b + .6))), rig);
    };
    for (let i = 0; i < count; i++) {
      // 圍著身體軸線均勻取點，再走到表面
      const t = (i + .5) / count, z = t < .34 ? .58 - t * .824 : .30 - (t - .34) * 1.182, a = z > .34 ? sin(i * 2.39996) * 2.1 : i * 2.39996, cy = z > .30 ? .62 + (z - .30) * .8 : .59; dir.set(sin(a), cos(a), z < -.38 ? -.9 : z > .46 ? .5 : 0).normalize();
      if (z > .36 && dir.y < -.2 && z > .46) continue;
      let r = .02; while (r < .5 && f0(dir.x * r, cy + dir.y * r, z + dir.z * r) < 0) r += .008; p.set(dir.x * r, cy + dir.y * r, z + dir.z * r); if (p.y < .33) continue;
      const g = [f0(p.x + e, p.y, p.z) - f0(p.x - e, p.y, p.z), f0(p.x, p.y + e, p.z) - f0(p.x, p.y - e, p.z), f0(p.x, p.y, p.z + e) - f0(p.x, p.y, p.z - e)], w = neck(p.y, p.z); lock(p.x, p.y, p.z, ...g, i + 1, .95 + .30 * sin(i * 5.3), [w, 0, COAT, 0]);
    }
    // 頭頂的捲毛和短尾
    const top = lod(16, 5, 0); for (let i = 0; i < top; i++) { const t = i / max(1, top - 1), a = i * 2.4, c = at(sin(a) * .20 * (1 - .4 * t), -.02 + .24 * t, .10 + .05 * cos(a)); lock(c[0], c[1], c[2], c[0] * 5, .9, .35, i + 40, .62, H); }
    if (level === 2) o.add(ball(at(0, .05, .06), L * .24, 6, 4, [1, .7, 1]), '#e9dfc8', H);
    o.add(tube([V(0, .70, -.50), V(0, .62, -.575), V(0, .47, -.575), V(0, .38, -.555)], t => .040 * sin(PI * (.18 + .78 * t)) + .006, lod(8, 5, 3), lod(8, 4, 3)), (x, y) => y < .48 ? '#efe6d0' : '#ddd0b6', (x, y) => [0, clamp((.68 - y) * 2), 0, 0]);
  }
  // 三角形的正面要與法線同向，雙面材質才不會把光照反轉
  const { pos:P, nor:Q, index:I } = o;
  for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2]; if ((uy * wz - uz * wy) * (Q[a] + Q[b] + Q[c]) + (uz * wx - ux * wz) * (Q[a + 1] + Q[b + 1] + Q[c + 1]) + (ux * wy - uy * wx) * (Q[a + 2] + Q[b + 2] + Q[c + 2]) < 0) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; }
  return o.geometry('rig');
}
const abs1 = v => v < 0 ? -v : v;
// 法線是否向外
function outward(part, x0) { const { pos:p, nor:n } = part; let s = 0; for (let i = 0; i < p.length; i += 3) s += (p[i] - x0) * n[i]; return s > 0; }
// 頭的座標轉換，給著色器分出鼻口和額頭
export const FACE = ['cow', 'sheep', 'goat'].map(k => { const F = FORM[k]; return [F.poll[0], F.poll[1], F.tip, F.long]; });
