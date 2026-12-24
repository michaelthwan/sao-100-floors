// 野獸的形體。身體用距離場合成一塊平滑曲面，再鋪上成束的毛。單位公尺，前方為 +Z。
// 頂點帶 rig：x 為腿的編號（1 至 4，0 為沒有），y 為腿的跟隨量，z 為頭頸，w 正值為尾、負值為眼。
import * as THREE from 'three';

const { hypot, min, max, floor, sqrt, abs, sin, cos, PI } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = THREE.Vector3;

// 一節：由 a 到 b 的錐狀膠囊，半徑 ra 至 rb
export const bone = (ax, ay, az, ra, bx, by, bz, rb, k = .06, wide = 1) => ({ ax, ay, az, ra, dx:bx - ax, dy:by - ay, dz:bz - az, rb, k, wide });
export const both = (...a) => [bone(...a), bone(-a[0], a[1], a[2], a[3], -a[4], ...a.slice(5))];
function reach(b, x, y, z) {
  const px = (x - b.ax) / b.wide, py = y - b.ay, pz = z - b.az, dx = b.dx / b.wide;
  const t = clamp((px * dx + py * b.dy + pz * b.dz) / (dx * dx + b.dy * b.dy + b.dz * b.dz || 1));
  return hypot(px - dx * t, py - b.dy * t, pz - b.dz * t) - b.ra - (b.rb - b.ra) * t;
}
export function field(bones) {
  return (x, y, z) => {
    let d = 9;
    for (const b of bones) { const e = reach(b, x, y, z), h = max(b.k - abs(d - e), 0) / b.k; d = min(d, e) - h * h * b.k * .25; }
    return d;
  };
}
// 把距離場變成網格。每格一個頂點，再推回真正的表面
export function skin(f, lo, hi, cell) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k);
  const val = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], index = [];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  const e = .004, g = [0, 0, 0];
  const grad = (x, y, z) => { g[0] = f(x + e, y, z) - f(x - e, y, z); g[1] = f(x, y + e, z) - f(x, y - e, z); g[2] = f(x, y, z + e) - f(x, y, z - e); const l = hypot(...g) || 1; g[0] /= l; g[1] /= l; g[2] /= l; };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, sx = 0, sy = 0, sz = 0;
    for (let a = 0; a < 8; a++) for (let q = 1; q < 8; q <<= 1) {
      if (a & q) continue;
      const b = a | q, u = val[at(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], v = val[at(i + (b & 1), j + (b >> 1 & 1), k + (b >> 2))];
      if (u < 0 === v < 0) continue;
      const t = u / (u - v); c++;
      sx += (a & 1) + (q === 1 ? t : 0); sy += (a >> 1 & 1) + (q === 2 ? t : 0); sz += (a >> 2) + (q === 4 ? t : 0);
    }
    if (!c) continue;
    let x = lo[0] + (i + sx / c) * cell, y = lo[1] + (j + sy / c) * cell, z = lo[2] + (k + sz / c) * cell;
    for (let r = 0; r < 2; r++) { const d = clamp(f(x, y, z), -cell * .5, cell * .5); grad(x, y, z); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
    grad(x, y, z);
    id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(...g);
  }
  const quad = (a, b, c, d, flip) => { if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[at(i, j, k)] < 0;
    if (s !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  return { pos, nor, index };
}

// 收集零件。extra 為每個頂點附帶的四個值
export function bin() {
  const pos = [], nor = [], col = [], rig = [], index = [], c = new THREE.Color();
  return {
    pos, nor, col, rig, index,
    add(part, paint, bones) {
      const base = pos.length / 3, p = part.pos;
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i], y = p[i + 1], z = p[i + 2], a = part.nor[i], b = part.nor[i + 1], d = part.nor[i + 2];
        pos.push(x, y, z); nor.push(a, b, d);
        const hue = typeof paint === 'function' ? paint(x, y, z, a, b, d, i / 3) : paint;
        if (hue.isColor) col.push(hue.r, hue.g, hue.b); else { c.set(hue); col.push(c.r, c.g, c.b); }
        rig.push(...typeof bones === 'function' ? bones(x, y, z, i / 3) : bones);
      }
      for (const i of part.index) index.push(base + i);
    },
    geometry(name = 'rig') {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute(name, new THREE.Float32BufferAttribute(rig, 4));
      g.setIndex(index); return g;
    },
  };
}
export function fromThree(g) {
  g.computeVertexNormals();
  return { pos:[...g.attributes.position.array], nor:[...g.attributes.normal.array], index:g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()] };
}
// 沿曲線的管。points 為 V 的陣列，radius(t) 為半徑
export function tube(points, radius, sides = 7, steps = 12, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(points), pos = [], index = [], frames = curve.computeFrenetFrames(steps, false);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, c = curve.getPoint(t), r = radius(t);
    for (let j = 0; j < sides; j++) { const a = j / sides * PI * 2, q = c.clone().addScaledVector(frames.normals[i], cos(a) * r).addScaledVector(frames.binormals[i], sin(a) * r * flat); pos.push(q.x, q.y, q.z); }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index);
  return fromThree(g);
}
// 一束毛：三角底，中段微彎，收成一點
function tuft(base, way, up, long, wide) {
  const side = new V().crossVectors(way, up).normalize(), pos = [], nor = [];
  const mid = base.clone().addScaledVector(way, long * .5).addScaledVector(up, long * .10), tip = base.clone().addScaledVector(way, long).addScaledVector(up, -long * .04);
  const ring = (c, w) => { for (const [s, h] of [[-1, 0], [1, 0], [0, .6]]) { const p = c.clone().addScaledVector(side, s * w).addScaledVector(up, h * w); pos.push(p.x, p.y, p.z); const n = up.clone().addScaledVector(side, s * .55).normalize(); nor.push(n.x, n.y, n.z); } };
  ring(base, wide); ring(mid, wide * .72); pos.push(tip.x, tip.y, tip.z); nor.push(up.x, up.y, up.z);
  return { pos, nor, index:[0, 2, 5, 0, 5, 3, 2, 1, 4, 2, 4, 5, 3, 5, 6, 5, 4, 6] };
}
const LEGS = ([fx, fz], [hx, hz]) => [[fx, fz], [-fx, fz], [hx, hz], [-hx, hz]];

const KINDS = {
  // 狂暴野豬：前身高而重，後身收窄
  boar:{
    cell:.041, lo:[-.42, -.03, -.72], hi:[.42, 1.02, 1.14], feet:LEGS([.145, .27], [.14, -.385]), hip:[.52, .56], pivot:[.67, .40], neck:[.36, .64],
    bones:() => [
      bone(0, .65, .28, .265, 0, .615, -.32, .215, .1), bone(0, .77, .30, .18, 0, .74, .06, .15, .12), bone(0, .60, -.36, .205, 0, .58, -.44, .17, .1),
      bone(0, .67, .40, .225, 0, .58, .70, .145, .1), bone(0, .565, .70, .125, 0, .485, .97, .070, .06), bone(0, .48, .985, .073, 0, .478, 1.005, .070, .015, 1.12),
      ...both(.075, .515, .64, .10, .055, .485, .78, .06, .05), ...both(.062, .655, .70, .042, .05, .60, .82, .028, .05),
      ...both(.15, .56, .25, .125, .148, .30, .285, .06, .08), ...both(.148, .30, .285, .056, .145, .11, .262, .042, .03), ...both(.145, .06, .275, .046, .145, .035, .305, .044, .025),
      ...both(.125, .56, -.36, .165, .15, .37, -.31, .088, .09), ...both(.15, .37, -.31, .08, .142, .235, -.435, .048, .04), ...both(.142, .235, -.435, .047, .14, .10, -.405, .038, .03), ...both(.14, .06, -.39, .044, .14, .035, -.36, .042, .025),
    ],
    paint(x, y, z, nx, ny) {
      const c = new THREE.Color('#8595b4'), to = (hex, k) => c.lerp(new THREE.Color(hex), clamp(k));
      to('#59667f', smooth(.62, .98, y) * .8 * (z < .75 ? 1 : .4)); to('#a9b3c0', smooth(.25, -.85, ny) * .75 * smooth(.2, .45, y));
      to('#5d6678', smooth(.36, .12, y) * .8); to('#8d8a98', smooth(.72, .92, z) * .6); to('#c39aa0', smooth(.985, 1.01, z));
      to('#2b3247', .7 * smooth(.055, .02, hypot(z - .775, (y - .618) * 1.3))); if (y < .075) to('#221f22', 1);
      return c;
    },
    mane(add) {
      for (let i = 0; i < 30; i++) { const t = i / 29, z = .70 - t * 1.12, y = z > .3 ? .93 - (z - .3) * .56 : .93 - (.3 - z) * .23, s = i % 2 ? .022 : -.022;
        add([s, y - .03, z], [s * 3, .62 - .15 * t, -.78], [0, .78, .62], (.115 + .09 * sin(min(1, t * 1.6) * PI)) * (.85 + .3 * ((i * 37 % 11) / 11)), .032, i % 3 ? '#2f3c5e' : '#4c5b7a'); }
    },
    fur:{ n:120, long:[.07, .13], wide:.021, dye:'#667590', keep:(x, y, z) => z < .58 && y > .42 },
    more(out, f) {
      const head = [0, 0, 1, 0];
      for (const s of [1, -1]) {
        // 獠牙向外再向上彎
        out.add(tube([new V(s * .055, .47, .90), new V(s * .105, .465, .925), new V(s * .135, .525, .945), new V(s * .128, .60, .925)], t => .020 * (1 - t * .93), 7, 9), (x, y) => new THREE.Color('#b9a47c').lerp(new THREE.Color('#fbf3dc'), smooth(.46, .54, y)), head);
        out.add(tube([new V(s * .06, .505, .86), new V(s * .09, .52, .87), new V(s * .102, .56, .872)], t => .013 * (1 - t * .9), 5, 4), '#e8dcbc', head);
        ear(out, s, [.090, .705, .58], [.205, .865, .555], .070, '#4d5f82', '#a58a94', head);
        eye(out, s, onSkin(f, s, [.03, .622, .775], .002), .023, [.86, .22, .46], '#f0281c', head);
        out.add(ball([s * .03, .482, 1.072], [.016, .021, .008]), '#2b2028', head);
      }
      const tail = tube([new V(0, .66, -.60), new V(0, .60, -.67), new V(.02, .50, -.69), new V(0, .42, -.67)], t => .016 * (1 - t * .5), 5, 6);
      out.add(tail, '#46587c', (x, y) => [0, 0, 0, clamp((.66 - y) * 4)]);
      for (let i = 0; i < 5; i++) out.add(tuft(new V(0, .43, -.67), new V(sin(i * 1.3) * .3, -1, cos(i * 1.3) * .3).normalize(), new V(cos(i), 0, sin(i)), .11, .014), '#253050', [0, 0, 0, 1]);
    },
  },
  // 灰狼：腿長腰細，頸毛厚，尾大
  wolf:{
    cell:.035, lo:[-.30, -.03, -.98], hi:[.30, 1.12, .98], feet:LEGS([.10, .285], [.11, -.40]), hip:[.54, .60], pivot:[.74, .36], neck:[.36, .58],
    bones:() => [
      bone(0, .62, .27, .185, 0, .67, -.12, .128, .1), bone(0, .67, -.12, .128, 0, .67, -.38, .135, .08), bone(0, .74, .36, .155, 0, .93, .55, .098, .08), bone(0, .64, .40, .12, 0, .80, .54, .085, .07),
      bone(0, .955, .60, .100, 0, .945, .66, .082, .05, 1.08), bone(0, .92, .69, .068, 0, .885, .86, .042, .045), ...both(.05, .90, .61, .062, .035, .885, .70, .035, .04),
      ...both(.095, .60, .25, .10, .10, .36, .235, .050, .07), ...both(.10, .36, .235, .047, .10, .13, .27, .032, .03), ...both(.10, .055, .28, .037, .10, .034, .325, .034, .025),
      ...both(.085, .64, -.34, .135, .115, .44, -.28, .068, .07), ...both(.115, .44, -.28, .06, .11, .27, -.46, .035, .04), ...both(.11, .27, -.46, .035, .11, .09, -.42, .031, .03), ...both(.11, .055, -.41, .036, .11, .034, -.365, .034, .025),
      bone(0, .69, -.48, .05, 0, .55, -.68, .085, .05), bone(0, .55, -.68, .085, 0, .36, -.82, .028, .06),
    ],
    paint(x, y, z, nx, ny) {
      const c = new THREE.Color('#8b8d92'), to = (hex, k) => c.lerp(new THREE.Color(hex), clamp(k));
      to('#474b57', smooth(.68, .86, y + ny * .06) * (z < .5 ? 1 : .35)); to('#e4ddcd', smooth(.2, -.7, ny) * .85 * smooth(.25, .5, y)); to('#c9beab', smooth(.42, .15, y) * .7);
      if (z > .62) { to('#ece5d6', smooth(.925, .885, y) * .9); to('#565a66', smooth(.94, .98, y) * .5); } if (z > .90) to('#1f2026', smooth(.90, .912, z));
      if (z < -.70) to('#383b46', smooth(-.72, -.82, z)); to('#2c2e38', .75 * smooth(.036, .014, hypot(z - .72, (y - .962) * 1.4)));
      return c;
    },
    mane(add) {
      for (let i = 0; i < 26; i++) { const t = i / 25, z = .52 - t * .95, y = z > .24 ? .82 + (z - .24) * .62 : .815, s = i % 2 ? .02 : -.02; add([s, y - .03, z], [s * 3, .35, -.94], [0, .94, .35], .13 - .05 * t, .026, i % 3 ? '#3f434f' : '#5a5e69'); }
      // 頸毛
      for (let i = 0; i < 40; i++) { const a = (i / 40 - .5) * PI * 1.7, r = .135, row = i % 2, x = sin(a) * r, y = .755 - cos(a) * r * .9 + row * .05, z = .47 - cos(a) * -.05 - row * .06; add([x, y, z], [sin(a) * .35, -.72, -.45], [sin(a), -cos(a) * .7, .5], .14, .028, abs(a) < 1.2 ? '#e6dfd0' : '#8f9096'); }
      for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; add([sin(a) * .05, .52 + cos(a) * .05, -.70 - (i % 3) * .03], [sin(a) * .25, -.65, -.62], [sin(a), cos(a), 0], .15, .024, i % 2 ? '#6d7079' : '#4a4d58'); }
    },
    fur:{ n:110, long:[.07, .12], wide:.018, dye:'#6c6f78', keep:(x, y, z) => z < .42 && z > -.6 && y > .46 },
    more(out, f) {
      const head = [0, 0, 1, 0];
      for (const s of [1, -1]) {
        ear(out, s, [.055, 1.012, .585], [.080, 1.135, .572], .044, '#5c606b', '#c9ada0', head);
        eye(out, s, onSkin(f, s, [.02, .962, .722], .003), .0165, [.62, .25, .74], '#ffb52e', head);
      }
      out.add(ball([0, .900, .892], [.021, .016, .014]), '#15151a', head);
    },
  },
};
// 由頭內向外找到皮膚表面，out 為凸出的距離
function onSkin(f, s, [x, y, z], out) { let u = x; while (f(s * u, y, z) < 0 && u < .4) u += .002; return [u + out, y, z]; }
function ball(at, r) { const g = new THREE.SphereGeometry(1, 8, 6).scale(...r).translate(...at); return fromThree(g); }
function eye(out, s, at, r, look, hue, rig) {
  const g = new THREE.SphereGeometry(1, 9, 7).scale(r * .62, r * .74, r * 1.15);
  g.applyMatrix4(new THREE.Matrix4().lookAt(new V(), new V(-s * look[2] * .2, 0, -1), new V(0, 1, 0))).translate(s * at[0], at[1], at[2]);
  const part = fromThree(g), d = new V(s * look[0], look[1], look[2]).normalize();
  // 中央為瞳孔
  out.add(part, (x, y, z) => { const n = new V(x - s * at[0], y - at[1], z - at[2]).normalize().dot(d); return n > .93 ? '#2a0504' : hue; }, [rig[0], rig[1], rig[2], -1]);
}
function ear(out, s, root, tip, wide, back, inside, rig) {
  const R = new V(s * root[0], root[1], root[2]), T = new V(s * tip[0], tip[1], tip[2]), up = T.clone().sub(R), side = new V(.75 * s, 0, -.45).normalize(), front = new V().crossVectors(side, up).normalize();
  if (front.z < 0) front.negate();
  const pos = [], index = [], n = 5, m = 4;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const t = i / n, u = j / m * 2 - 1, w = wide * (1 - t ** 1.7) * (1 + .5 * t), p = R.clone().addScaledVector(up, t).addScaledVector(side, u * w).addScaledVector(front, (u * u - .5) * wide * .7 * (1 - t) - .02 * t);
    pos.push(p.x, p.y, p.z);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; index.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
  for (const [flip, hue, off] of [[false, back, 0], [true, inside, .004]]) {
    const g = new THREE.BufferGeometry(), q = pos.slice(); for (let i = 0; i < q.length; i += 3) { q[i] += front.x * off; q[i + 1] += front.y * off; q[i + 2] += front.z * off; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    // 朝前的一面為耳內
    const probe = new V().crossVectors(new V(...pos.slice(3, 6)).sub(new V(...pos.slice(0, 3))), new V(...pos.slice((m + 1) * 3, (m + 1) * 3 + 3)).sub(new V(...pos.slice(0, 3)))).dot(front) > 0;
    const turn = probe !== flip; g.setIndex(turn ? index.flatMap((_, i) => i % 3 ? [] : [index[i], index[i + 2], index[i + 1]]) : index);
    out.add(fromThree(g), hue, rig);
  }
}

// detail 為 1 時為近看的形狀，小於 1 為遠看的形狀
export function beast(kind, random, detail = 1) {
  const K = KINDS[kind], bones = K.bones(), out = bin();
  if (detail < 1) for (const b of bones) { b.ra = max(b.ra, .046); b.rb = max(b.rb, .044); }
  const f = field(bones), body = skin(f, K.lo, K.hi, K.cell / detail);
  const rig = (x, y, z) => {
    const front = z > -.05, foot = K.feet[(front ? 0 : 2) + (x > 0 ? 0 : 1)], hip = K.hip[front ? 0 : 1];
    const s = clamp((hip - y) / (hip - .07)), close = 1 - smooth(.10, .19, hypot(x - foot[0], (z - foot[1]) * .8));
    const t = s ** 1.35 * (y < .3 ? 1 : close), leg = z < .5 && z > -.62 && t > 0 ? (front ? 1 : 3) + (x > 0 ? 0 : 1) : 0;
    const head = smooth(K.neck[0], K.neck[1], z + (y - K.pivot[0]) * .5) * (y > .3 ? 1 : 0), tail = kind === 'wolf' && z < -.50 && y > .3 && abs(x) < .1 ? smooth(-.50, -.80, z) : 0;
    return [leg, leg ? t : 0, head, tail];
  };
  out.add(body, K.paint, rig);
  const add = (at, way, up, long, wide, hue) => out.add(tuft(new V(...at), new V(...way).normalize(), new V(...up).normalize(), long, wide), hue, () => rig(...at));
  K.mane((...a) => { if (detail === 1 || random() < .5) add(...a); });
  if (detail === 1) {
    const c = new THREE.Color(), dye = new THREE.Color(K.fur.dye);
    for (let n = 0, tries = 0; n < K.fur.n && tries < 4000; tries++) {
      const i = floor(random() * body.pos.length / 3) * 3, p = new V(...body.pos.slice(i, i + 3)), u = new V(...body.nor.slice(i, i + 3));
      if (!K.fur.keep(p.x, p.y, p.z) || u.y < -.35) continue;
      const way = new V((random() - .5) * .3, -.35 - .4 * abs(u.x), -1); way.addScaledVector(u, -way.dot(u)).normalize().addScaledVector(u, .16).normalize();
      c.copy(K.paint(p.x, p.y, p.z, u.x, u.y, u.z)).lerp(dye, .15 + .4 * random());
      const long = K.fur.long[0] + (K.fur.long[1] - K.fur.long[0]) * random();
      out.add(tuft(p.addScaledVector(u, -.008), way, u, long, K.fur.wide), c.clone(), () => rig(p.x, p.y, p.z)); n++;
    }
  }
  K.more(out, f);
  return { geometry:out.geometry(), feet:K.feet, pivot:K.pivot, hip:K.hip };
}
