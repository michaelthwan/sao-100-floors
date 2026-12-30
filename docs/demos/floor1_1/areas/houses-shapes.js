// 體塊和零件的形狀。零件的 +Z 向外，原點在牆面。
import * as THREE from 'three';
import { townOak } from './garden-trees.js?v=9';

// ---- 體塊。頂點記錄「尺寸倍數 + 公尺偏移」，著色器按每塊的尺寸展開。
// part：0 牆，1 平頂，2 壓頂石，3 山牆，4 屋瓦，5 簷底，6 木料，7 勒腳
const SAMPLE = { w:10, h:6, d:9, rise:3 };
function shell() {
  const at = [], off = [], tag = [], normal = [];
  const spread = v => [v[0] * SAMPLE.w / 2 + v[3], v[1] * SAMPLE.h + v[4] + (v[6] ?? 0) * SAMPLE.rise + (v[7] ?? 0) * SAMPLE.rise / (SAMPLE.d / 2), v[2] * SAMPLE.d / 2 + v[5]];
  // 頂點：[x倍, y倍, z倍, x偏移, y偏移, z偏移, 屋脊倍數, 沿坡公尺]
  function face(points, n, part, slope = 0) {
    const p = points.map(v => new THREE.Vector3(...spread(v))), way = new THREE.Vector3(...n);
    if (slope) way.multiply(new THREE.Vector3(1, SAMPLE.d / 2, SAMPLE.rise));
    const cross = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
    const list = cross.dot(way) < 0 ? [...points].reverse() : points;
    for (let i = 2; i < list.length; i++) for (const v of [list[0], list[i - 1], list[i]]) {
      at.push(v[0], v[1], v[2]); off.push(v[3], v[4], v[5], v[7] ?? 0); tag.push(v[6] ?? 0, part, slope); normal.push(...n);
    }
  }
  // 沿四邊走一圈的線腳。profile 為 [向外, 高]，base 為 0 從地面量起，為 1 從牆頂量起。
  function ring(profile, base, part) {
    for (let i = 1; i < profile.length; i++) {
      const [a, y] = profile[i - 1], [b, t] = profile[i], l = Math.hypot(b - a, t - y), out = (t - y) / l, up = -(b - a) / l;
      const p = Array.isArray(part) ? part[i - 1] : part;
      for (const s of [1, -1]) {
        face([[-1, base, s, -a, y, s * a], [1, base, s, a, y, s * a], [1, base, s, b, t, s * b], [-1, base, s, -b, t, s * b]], [0, up, s * out], p);
        face([[s, base, -1, s * a, y, -a], [s, base, 1, s * a, y, a], [s, base, 1, s * b, t, b], [s, base, -1, s * b, t, -b]], [s * out, up, 0], p);
      }
    }
  }
  function walls(top, bottom) {
    // 外挑樓層的底面
    if (bottom) face([[-1, 0, -1, 0, -.15, 0], [1, 0, -1, 0, -.15, 0], [1, 0, 1, 0, -.15, 0], [-1, 0, 1, 0, -.15, 0]], [0, -1, 0], 5);
    for (const s of [1, -1]) {
      face([[-1, 0, s, 0, -.15, 0], [1, 0, s, 0, -.15, 0], [1, 1, s, 0, top, 0], [-1, 1, s, 0, top, 0]], [0, 0, s], 0);
      face([[s, 0, -1, 0, -.15, 0], [s, 0, 1, 0, -.15, 0], [s, 1, 1, 0, top, 0], [s, 1, -1, 0, top, 0]], [s, 0, 0], 0);
    }
  }
  function finish() {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('aOff', new THREE.Float32BufferAttribute(off, 4));
    g.setAttribute('aTag', new THREE.Float32BufferAttribute(tag, 3));
    g.instanceCount = 0;
    return g;
  }
  return { face, ring, walls, finish };
}
const lid = (m, y, off) => [[-m, 1, -m, off, y, off], [m, 1, -m, -off, y, off], [m, 1, m, -off, y, -off], [-m, 1, m, off, y, -off]];

export function flatHouse(level) {
  const s = shell();
  s.walls(level ? -.05 : 0, level);
  if (!level) { s.face(lid(1, 0, 0), [0, 1, 0], 1); return s.finish(); }
  if (level === 1) s.ring([[.09, -.16], [.09, 0], [-.28, 0], [-.28, -.42]], 1, [2, 2, 0]);
  else {
    s.ring([[0, -.17], [.1, -.15], [.1, -.035], [.065, 0], [-.27, 0], [-.3, -.03], [-.26, -.12], [-.26, -.42]], 1, [2, 2, 2, 2, 2, 2, 0]);
    s.ring([[0, -.66], [.05, -.6], [.05, -.5], [0, -.47]], 1, 2);
    s.ring([[.07, -.15], [.07, .47], [0, .54]], 0, 7);
  }
  s.face(lid(1, -.42, level === 1 ? .28 : .26), [0, 1, 0], 1);
  return s.finish();
}

export function gableHouse(level) {
  const s = shell(), E = .62, G = .46, T = .13;
  s.walls(0, level);
  for (const e of [1, -1]) {
    s.face([[e, 1, -1, 0, 0, 0], [e, 1, 1, 0, 0, 0], [e, 1, 0, 0, 0, 0, 1]], [e, 0, 0], 3);
    const low = (x, y) => [x, 1, e, x * G, y, e * E, 0, -E], high = (x, y) => [x, 1, 0, x * G, y, 0, 1];
    s.face([low(-1, T), low(1, T), high(1, T), high(-1, T)], [0, 1, e], 4, 1);
    if (!level) continue;
    s.face([low(-1, 0), low(1, 0), high(1, 0), high(-1, 0)], [0, -1, -e], 5, 1);
    s.face([low(-1, 0), low(1, 0), low(1, T), low(-1, T)], [0, 0, e], 5);
    for (const q of [1, -1]) s.face([low(q, -.03), high(q, -.03), high(q, T), low(q, T)], [q, 0, 0], level > 1 ? 6 : 5);
  }
  if (level > 1) {
    // 屋脊瓦、簷椽、勒腳
    const arc = Array.from({ length:6 }, (_, i) => { const t = i / 5 * Math.PI; return [Math.cos(t) * .19, Math.sin(t) * .15 + T - .03]; });
    for (let i = 1; i < 6; i++) {
      const [a, y] = arc[i - 1], [b, t] = arc[i], m = (i - .5) / 5 * Math.PI, v = (x, z, h) => [x, 1, 0, x * (G + .03), h, z, 1];
      s.face([v(-1, a, y), v(1, a, y), v(1, b, t), v(-1, b, t)], [0, Math.sin(m), Math.cos(m)], 4);
      for (const q of [1, -1]) s.face([v(q, a, y), v(q, b, t), v(q, 0, T - .03)], [q, 0, 0], 4);
    }
    for (const e of [1, -1]) for (let i = 0; i <= 9; i++) {
      const k = i / 9 * 1.94 - .97, r = (dx, out, y) => [k, 1, e, dx, y, e * out, 0, -out];
      s.face([r(-.05, .36, -.15), r(.05, .36, -.15), r(.05, .36, 0), r(-.05, .36, 0)], [0, 0, e], 6);
      s.face([r(-.05, 0, -.15), r(.05, 0, -.15), r(.05, .36, -.15), r(-.05, .36, -.15)], [0, -1, 0], 6);
      for (const q of [1, -1]) s.face([r(q * .05, 0, -.15), r(q * .05, .36, -.15), r(q * .05, .36, 0), r(q * .05, 0, 0)], [q, 0, 0], 6);
    }
    s.ring([[.07, -.15], [.07, .47], [0, .54]], 0, 7);
  }
  return s.finish();
}

// ---- 零件。color 為固定顏色，aMark = [染色方式, 光滑度]，染色 1 用 a 色，2 用 b 色。
export const IRON = '#4f5b65';
const STONE = '#b4a993', WOOD = '#7a5a3e', DARK = '#4b3829', GLASS = '#2b3c49';
export function maker() {
  const at = [], normal = [], colour = [], mark = [], leaf = [], c = new THREE.Color(), e = new THREE.Euler(), m = new THREE.Matrix4();
  function add(geo, hex, { tint = 0, gloss = 0, glow = 0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, smooth = false, spray = false } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!smooth) g.computeVertexNormals();
    g.applyMatrix4(m.makeRotationFromEuler(e.set(rx, ry, rz)).setPosition(x, y, z));
    c.set(hex);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { at.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); colour.push(c.r, c.g, c.b); mark.push(tint, gloss, glow); if (spray) leaf.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); else leaf.push(.02, .98); }
  }
  // 長方體。略去指定的面：b 背、d 底、t 頂、s 兩側
  function box(x, y, z, w, h, d, hex, more = {}) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), skip = more.skip ?? 'b', n = g.attributes.normal, keep = [];
    for (let i = 0; i < 36; i += 3) {
      const a = n.getX(i), b = n.getY(i), q = n.getZ(i);
      if (q < -.5 && skip.includes('b') || b < -.5 && skip.includes('d') || b > .5 && skip.includes('t') || Math.abs(a) > .5 && skip.includes('s')) continue;
      for (let j = i; j < i + 3; j++) keep.push(g.attributes.position.getX(j), g.attributes.position.getY(j), g.attributes.position.getZ(j));
    }
    const slim = new THREE.BufferGeometry();
    slim.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
    add(slim, hex, { ...more, x, y, z });
  }
  // 四邊形，逆時針為正面
  function quad(a, b, c, d, hex, more) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    add(g, hex, more);
  }
  const both = (a, b, c, d, hex, more) => { quad(a, b, c, d, hex, more); quad(d, c, b, a, hex, more); };
  const drum = (x, y, z, r, h, hex, sides = 8, top = r, more = {}) => add(new THREE.CylinderGeometry(top, r, h, sides, 1, more.open ?? false), hex, { ...more, x, y:y + h / 2, z });
  // 一叢葉或花
  function bush(x, y, z, r, h, d, count, hex, seed, more = {}) {
    let k = seed;
    const rnd = () => { k = Math.sin(k * 91.7 + 12.9898) * 43758.5453; k -= Math.floor(k); return k; };
    for (let i = 0; i < count; i++) {
      const t = rnd() * 6.3, q = Math.sqrt(rnd()), size = more.size ?? .1;
      const g = new THREE.OctahedronGeometry(size * (.7 + rnd() * .7), 0).scale(1.1, .7, 1);
      add(g, hex, { ...more, x:x + Math.cos(t) * q * r, y:y + rnd() * h, z:z + Math.sin(t) * q * d, rx:rnd() * 3, ry:rnd() * 3 });
    }
  }
  // 樹有葉片貼圖，需要自己的幾何；其餘零件交出原始頂點，由 pool 合併。
  function finish(sprays = false) {
    if (!sprays) return { at, normal, colour, mark };
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(colour, 3));
    g.setAttribute('aMark', new THREE.Float32BufferAttribute(mark, 3));
    g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leaf, 2));
    g.instanceCount = 0;
    return g;
  }
  return { add, box, quad, both, drum, bush, finish };
}
// 牆洞的四個側面，向內 depth
export function reveal(m, w, h, depth, hex, floorToo = true) {
  const x = w / 2, o = { tint:1 };
  m.quad([-x, h, -depth], [-x, h, 0], [-x, 0, 0], [-x, 0, -depth], hex, o);
  m.quad([x, h, 0], [x, h, -depth], [x, 0, -depth], [x, 0, 0], hex, o);
  m.quad([-x, h, -depth], [x, h, -depth], [x, h, 0], [-x, h, 0], hex, o);
  if (floorToo) m.quad([-x, 0, 0], [x, 0, 0], [x, 0, -depth], [-x, 0, -depth], hex, o);
}

// 院樹。法線由樹冠中心向外；一簇簇的深淺，上亮下暗
const roundOut = (x, y, z) => { const a = x, b = (y - 2.6) * .8 + .35, c = z, l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
const clump = (x, y, z) => .80 + .24 * Math.min(1, Math.max(0, (y - 1.7) / 2.3)) + .19 * Math.sin(x * 3.1 + y * 2.3) * Math.sin(z * 3.4 - y * 1.7 + 1);
// 中、遠距離的樹冠：裡面是深色的團，外面疊滿大小深淺不一的葉簇，輪廓才會參差。
const PUFFS = [[0, 3.05, 0, 1.22, 1.02], [.82, 2.75, .40, .86, .74], [-.80, 2.85, -.25, .90, .78], [-.05, 2.62, -.90, .74, .66]];
function crown(m, puffs, sprigs, size, core = .84) {
  const put = (at, light) => {
    const g = new THREE.BufferGeometry(), x = (at[0][0] + at[1][0] + at[2][0]) / 3, y = (at[0][1] + at[1][1] + at[2][1]) / 3, z = (at[0][2] + at[1][2] + at[2][2]) / 3, q = clump(x, y, z) * light;
    g.setAttribute('position', new THREE.Float32BufferAttribute(at.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(at.flatMap(v => roundOut(...v)), 3));
    m.add(g, new THREE.Color(q * 1.16, q * 1.03, q * .74), { tint:1, smooth:true });
  };
  for (const [x, y, z, r, h] of puffs) {
    const p = new THREE.IcosahedronGeometry(core, 0).attributes.position, at = [];
    for (let i = 0; i < p.count; i++) at.push([x + p.getX(i) * r, y + p.getY(i) * h, z + p.getZ(i) * r]);
    for (let i = 0; i < at.length; i += 3) put(at.slice(i, i + 3), .50);
  }
  let k = .43;
  const rnd = () => { k = Math.sin(k * 91.7 + 12.9898) * 43758.5453; k -= Math.floor(k); return k; }, all = puffs.reduce((n, p) => n + p[3] ** 2, 0);
  for (const [n, [x, y, z, r, h]] of puffs.entries()) for (let i = 0, count = Math.round(sprigs * r * r / all); i < count; i++) {
    const up = 1 - 1.8 * (i + .5) / count, t = i * 2.4 + n, q = Math.sqrt(1 - up * up), away = .80 + rnd() * .30, s = size * (.7 + rnd() * .6), turn = rnd() * 6.3, open = i % 3 === 0, light = .54 + rnd() * .42;
    const out = [Math.cos(t) * q, up, Math.sin(t) * q], side = [-Math.sin(t), 0, Math.cos(t)], rise = [-Math.cos(t) * up, q, -Math.sin(t) * up], c = [x + out[0] * r * away, y + up * h * away, z + out[2] * r * away];
    if (puffs.some((o, j) => j !== n && Math.hypot((c[0] - o[0]) / o[3], (c[1] - o[1]) / o[4], (c[2] - o[2]) / o[3]) < .72)) continue;   // 藏在別的團裡
    // 三分之一的葉簇翹起伸出輪廓，兩面都畫；其餘貼着表面，只畫朝外的一面
    const tip = (a, l, lift) => [0, 1, 2].map(e => c[e] + (side[e] * Math.cos(turn + a) + rise[e] * Math.sin(turn + a)) * l * s + out[e] * lift * s);
    const at = [tip(0, 1.2, open ? 1.0 : .28), tip(1.9 + rnd() * .5, .85, -.12), tip(3.9 + rnd() * .5, .85, open ? -.3 : .1)];
    put([at[0], at[2], at[1]], light); if (open) put(at, light * .9);
  }
}

// 常春藤。每片葉有三個尖角，共 3 個三角形，葉尖大致向下。
const LEAF = [[-.28, -.26, 0], [.28, -.26, 0], [0, .58, .05], [.08, -.40, .02], [.50, .06, -.05], [.06, .32, .03], [-.06, .32, .03], [-.50, .06, -.05], [-.08, -.40, .02]];
export function leafShape(size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(LEAF.flatMap(p => p.map(v => v * size)), 3));
  return g;
}
function climber(n, least, more) {
  const m = maker();
  let k = .37;
  const rnd = () => { k = Math.sin(k * 91.7 + 12.9898) * 43758.5453; k -= Math.floor(k); return k; };
  for (let i = 0; i < n; i++) {
    // 沿六條藤分布。先平均鋪開，再加少許偏移。
    const stem = i % 6, t = ((Math.floor(i / 6) + rnd()) / Math.ceil(n / 6)) ** 1.2, y = t * [3.6, 4.7, 3.1, 5, 4.2, 2.7][stem], size = (least + rnd() * more) * (1.12 - .35 * t);
    const x = (stem / 5 - .5) * 1.5 * (.4 + .6 * t) + Math.sin(t * 8 + stem * 2) * .2 + (rnd() - .5) * (.52 - .30 * t);
    m.add(leafShape(size), ['#4f8040', '#3f6c34', '#649347', '#48773a'][Math.floor(rnd() * 4)], { x, y:y + .08, z:.05 + rnd() * .11, rx:-.1 - rnd() * .35, ry:(rnd() - .5) * .6, rz:Math.PI + (rnd() - .5) * 1.5 });
  }
  return m.finish();
}

export const PARTS = {
  // 寬 1、高 1.2 的窗，原點在窗台中央
  window() {
    const m = maker(), D = .24;
    reveal(m, 1.02, 1.21, D, '#c9c5bb');
    m.quad([-.5, 0, -.19], [.5, 0, -.19], [.5, 1.2, -.19], [-.5, 1.2, -.19], GLASS, { gloss:1, glow:1 });
    for (const s of [1, -1]) {
      const a = s * .44, b = s * .2, l = Math.min(a, b), r = Math.max(a, b);
      m.quad([l, .06, -.186], [r, .06, -.186], [s > 0 ? r : r + .06, 1.14, -.186], [s > 0 ? l - .06 : l, 1.14, -.186], '#c4c6bd', { tint:2, gloss:.6, glow:.45 });
      m.box(s * .47, .6, -.15, .07, 1.2, .09, WOOD);
    }
    m.box(0, 1.165, -.15, .9, .07, .09, WOOD); m.box(0, .035, -.15, .9, .07, .09, WOOD);
    m.box(0, .6, -.155, .055, 1.1, .07, WOOD); m.box(0, .78, -.16, .9, .04, .05, WOOD, { skip:'bs' });
    m.box(0, -.05, .02, 1.26, .1, .2, STONE, { rx:.06 });
    m.box(0, 1.27, .012, 1.22, .14, .07, STONE);
    return m.finish();
  },
  shutters() {
    const m = maker();
    for (const s of [1, -1]) {
      const x = s * .76;
      m.box(x, .6, .03, .47, 1.2, .045, '#ffffff', { tint:1 });
      for (const y of [.16, 1.04]) m.box(x, y, .062, .43, .08, .025, '#cdcdcd', { tint:1, skip:'bs' });
      for (const q of [-.1, .1]) m.box(x + q, .6, .054, .014, 1.12, .006, '#777777', { tint:1, skip:'bdts' });
      for (const y of [.26, .94]) m.box(s * .56, y, .064, .14, .035, .03, IRON, { skip:'bs' });
    }
    return m.finish();
  },
  hood() {
    const m = maker(), g = new THREE.Shape([[-.68, 0], [.68, 0], [.68, .08], [0, .36], [-.68, .08]].map(p => new THREE.Vector2(...p)));
    m.add(new THREE.ExtrudeGeometry(g, { depth:.15, bevelEnabled:false }), '#ffffff', { tint:1 });
    for (const s of [1, -1]) m.box(s * .56, -.1, .05, .1, .2, .1, '#eeeeee', { tint:1 });
    return m.finish();
  },
  // 寬 1.1、高 2.1 的門
  door() {
    const m = maker(), D = .26;
    reveal(m, 1.12, 2.11, D, '#c4bfb3', false);
    for (let i = 0; i < 5; i++) m.box((i - 2) * .212, 1.02, -.2, .2, 2.04, .06 + (i % 2) * .012, ['#ffffff', '#e2e2e2', '#f3f3f3', '#dadada', '#eeeeee'][i], { tint:1 });
    for (const y of [.42, 1.62]) m.box(-.08, y, -.155, .84, .07, .03, IRON);
    m.add(new THREE.TorusGeometry(.055, .013, 4, 8), '#b98f4a', { x:.36, y:1.02, z:-.14, gloss:.7 });
    for (const s of [1, -1]) {
      m.box(s * .66, 1.02, .03, .2, 2.14, .12, '#e2ddd2', { tint:2, gloss:-1 });
      m.box(s * .66, .17, .045, .25, .34, .16, '#d8d2c6', { tint:2, gloss:-1 });
    }
    m.box(0, 2.2, .035, 1.62, .22, .14, '#e2ddd2', { tint:2, gloss:-1 }); m.box(0, 2.34, .07, 1.74, .07, .24, '#dcd6ca', { tint:2, gloss:-1 });
    m.box(0, .045, .05, 1.5, .15, .66, '#a89d88'); m.box(0, .02, .32, 1.8, .1, .6, '#a0957f');
    return m.finish();
  },
  // 寬 2.4 的店面，貼在牆外
  shop() {
    const m = maker();
    m.box(0, .42, .1, 2.3, .84, .2, '#e6e6e6', { tint:1 });
    m.quad([-1.05, .86, .06], [1.05, .86, .06], [1.05, 2.05, .06], [-1.05, 2.05, .06], '#33475a', { gloss:1, glow:.8 });
    m.quad([-1, .9, .066], [1, .9, .066], [1, 1.2, .066], [-1, 1.2, .066], '#b99058', { gloss:.4, glow:.5 });
    for (const x of [-1.1, -.37, .37, 1.1]) m.box(x, 1.45, .12, Math.abs(x) > 1 ? .13 : .06, 1.26, .16, '#ffffff', { tint:1 });
    m.box(0, 1.7, .1, 2.1, .05, .09, '#ffffff', { tint:1, skip:'bs' });
    m.box(0, .89, .24, 2.4, .08, .42, WOOD); m.box(0, 2.2, .12, 2.4, .3, .22, '#ffffff', { tint:1 });
    m.box(0, 2.2, .235, 1.7, .19, .03, '#f1e3c0');
    for (let i = 0; i < 4; i++) m.box(-.78 + i * .52, .42, .205, .4, .58, .03, '#cfcfcf', { tint:1 });
    for (let i = 0; i < 7; i++) m.add(new THREE.OctahedronGeometry(.075), ['#d9543a', '#e8a63a', '#7fae48'][i % 3], { x:-.9 + i * .3, y:.99, z:.28 + (i % 2) * .08, ry:i });
    return m.finish();
  },
  // 寬 2.4、伸出 1.35 的布簷，原點在上緣
  awning() {
    const m = maker(), n = 8, w = 2.5 / n;
    for (let i = 0; i < n; i++) {
      const a = -1.25 + i * w, b = a + w, hex = i % 2 ? '#ffffff' : '#fdf6e6', o = i % 2 ? { tint:1 } : {};
      m.both([a, -.42, 1.35], [b, -.42, 1.35], [b, .1, 0], [a, .1, 0], hex, o);
      m.both([a + w * .12, -.66, 1.36], [b - w * .12, -.66, 1.36], [b, -.42, 1.352], [a, -.42, 1.352], hex, o);
    }
    for (const s of [1, -1]) m.box(s * 1.2, -.42, .67, .03, .03, 1.34, IRON, { skip:'' });
    m.box(0, -.43, 1.33, 2.5, .035, .035, IRON, { skip:'' });
    return m.finish();
  },
  balcony() {
    const m = maker();
    m.box(0, -.07, .42, 2, .14, .84, STONE); m.box(0, .02, .44, 2.1, .05, .9, '#d3c8b2');
    for (const s of [-.75, .75]) { m.box(s, -.24, .2, .16, .24, .4, STONE); m.box(s, -.4, .1, .16, .14, .2, STONE); }
    for (let i = 0; i <= 10; i++) m.box(-.96 + i * .192, .45, .83, .026, .84, .026, IRON, { skip:'dt' });
    for (const s of [1, -1]) { for (let i = 0; i < 4; i++) m.box(s * .96, .45, .14 + i * .19, .026, .84, .026, IRON, { skip:'dt' }); m.box(s * .96, .88, .42, .05, .045, .84, IRON); }
    m.box(0, .88, .83, 1.97, .045, .05, IRON, { skip:'' });
    m.box(0, .17, .69, 1.5, .2, .2, '#b9734a', { skip:'' });
    m.bush(0, .28, .7, .74, .14, .1, 14, '#5d9a48', 1.3); m.bush(0, .38, .72, .74, .1, .1, 9, '#ffffff', 2.7, { tint:1, size:.065 });
    return m.finish();
  },
  hatch() {
    const m = maker();
    m.box(0, .52, .03, .96, 1.12, .06, STONE);
    for (const s of [1, -1]) { m.box(s * .2, .52, .07, .37, .9, .05, '#ffffff', { tint:1 }); for (const y of [.2, .84]) m.box(s * .22, y, .1, .3, .04, .02, IRON); }
    m.box(0, -.06, .07, 1.1, .08, .16, STONE);
    return m.finish();
  },
  chimney() {
    const m = maker();
    m.box(0, .75, 0, .78, 1.7, .62, '#f2f2f2', { tint:1, skip:'d' });
    m.box(0, 1.35, 0, .86, .08, .7, STONE, { skip:'' }); m.box(0, 1.64, 0, .94, .13, .78, STONE, { skip:'' });
    for (const s of [1, -1]) m.drum(s * .19, 1.7, 0, .13, .34, '#c86f43', 6, .1);
    return m.finish();
  },
  dormer() {
    const m = maker(), D = 1.5;
    m.box(0, .25, -.55, 1.3, 1.5, D, '#ffffff', { tint:1, skip:'bdt' });
    m.quad([-.33, .15, .206], [.33, .15, .206], [.33, .85, .206], [-.33, .85, .206], GLASS, { gloss:1 });
    m.box(0, .5, .215, .05, .7, .03, STONE); m.box(0, .1, .24, .84, .08, .14, STONE); m.box(0, .89, .22, .8, .08, .08, STONE);
    for (const s of [1, -1]) m.box(s * .37, .5, .22, .08, .74, .06, STONE);
    m.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-.65, 1, .2, .65, 1, .2, 0, 1.5, .2], 3)), '#ffffff', { tint:1 });
    for (const s of [1, -1]) {
      const e = [s * .84, .9], a = [0, 1.55];
      const q = [[e[0], e[1], .38], [e[0], e[1], -2.1], [a[0], a[1], -2.1], [a[0], a[1], .38]];
      s > 0 ? m.quad(...q, '#ffffff', { tint:2 }) : m.quad(...q.reverse(), '#ffffff', { tint:2 });
      const f = [[e[0], e[1] - .1, .38], [a[0], a[1] - .1, .38], [a[0], a[1], .38], [e[0], e[1], .38]];
      s < 0 ? m.quad(...f, '#d8d8d8', { tint:2 }) : m.quad(...f.reverse(), '#d8d8d8', { tint:2 });
    }
    return m.finish();
  },
  pergola() {
    const m = maker();
    for (const x of [-1.5, 1.5]) for (const z of [-1.15, 1.15]) m.box(x, 1.1, z, .12, 2.2, .12, WOOD, { skip:'dt' });
    for (const z of [-1.15, 1.15]) m.box(0, 2.24, z, 3.5, .13, .12, WOOD, { skip:'' });
    for (let i = 0; i < 7; i++) m.box(-1.5 + i * .5, 2.35, 0, .08, .09, 2.8, WOOD, { skip:'' });
    m.both([-1.6, 2.42, 1.3], [.4, 2.42, 1.3], [.4, 2.42, -1.3], [-1.6, 2.42, -1.3], '#ffffff', { tint:1 });
    // 葉片只畫正面，所以一半朝上，一半朝下
    for (let i = 0; i < 69; i++) {
      const u = (i * .618) % 1, v = (i + .5) / 69, w = (i * .371) % 1;
      m.add(leafShape(.34 + w * .16), ['#5f9a46', '#6aa54c', '#78ad50'][i % 3], { x:.35 + u * 1.3, y:2.42 + w * .2, z:-1.25 + v * 2.5, rx:(i % 2 ? 1.57 : -1.57) + (w - .5) * 1.1, ry:(u - .5) * .8, rz:i * 2.4 });
    }
    m.box(-.4, .72, 0, 1.3, .06, .7, WOOD, { skip:'' }); for (const s of [1, -1]) { m.box(-.4 + s * .5, .35, 0, .08, .7, .5, DARK, { skip:'dt' }); m.box(-.4, .42, s * .62, 1.2, .05, .26, WOOD, { skip:'' }); m.box(-.4, .2, s * .62, .9, .4, .08, DARK, { skip:'' }); }
    return m.finish();
  },
  laundry() {
    const m = maker();
    for (const x of [-1.55, 1.55]) { m.box(x, .95, 0, .08, 1.9, .08, WOOD, { skip:'d' }); m.box(x, 1.8, 0, .06, .06, .7, WOOD, { skip:'' }); }
    for (const z of [-.28, .28]) {
      m.box(0, 1.82, z, 3.1, .015, .015, '#d8d2c2', { skip:'s' });
      let x = -1.35;
      [[.5, .8, 1], [.36, .55, 0], [.62, .95, 0], [.42, .6, 2], [.5, .75, 0]].forEach(([w, h, tint], i) => {
        const k = z > 0 ? 1 : .85, b = .05 * (i % 2 ? 1 : -1);
        m.both([x, 1.81 - h * k, z + b], [x + w * .96, 1.81 - h * k, z - b], [x + w, 1.81, z], [x, 1.81, z], '#f6f4ee', { tint });
        x += w + .07;
      });
    }
    return m.finish();
  },
  pots() {
    const m = maker();
    m.box(0, .19, 0, .98, .36, .42, '#c07a52', { skip:'' }); m.box(0, .37, 0, 1.06, .07, .5, '#cf8a5f', { skip:'d' });
    m.bush(0, .42, 0, .46, .26, .2, 10, '#5f9d49', 7.7, { size:.15 }); m.bush(0, .56, .03, .46, .16, .2, 7, '#ffffff', 5.2, { tint:1, size:.07 });
    return m.finish();
  },
  crates() {
    const m = maker();
    const crate = (x, y, z, s, ry) => {
      m.box(x, y + s / 2, z, s, s, s, '#846545', { skip:'d', ry });
      for (const q of [.1, .9]) m.box(x, y + s * q, z, s * 1.05, s * .13, s * 1.05, '#6e5035', { skip:'', ry });
    };
    crate(-.42, 0, 0, .62, .1); crate(-.36, .62, .02, .46, .5);
    m.drum(.36, 0, .05, .25, .4, '#765537', 9, .31); m.drum(.36, .4, .05, .31, .4, '#765537', 9, .25);
    for (const y of [.12, .62]) m.drum(.36, y, .05, .3, .06, IRON, 9, .3);
    m.drum(.36, .8, .05, .22, .012, '#4c3827', 9);
    m.drum(.02, 0, .55, .2, .3, '#a1875f', 7, .26); m.bush(.02, .32, .55, .19, .08, .19, 9, '#ffffff', 3.3, { tint:2, size:.075 });
    return m.finish();
  },
  lantern() {
    const m = maker();
    m.box(0, .3, .02, .1, .34, .04, IRON); m.box(0, .42, .2, .03, .03, .38, IRON);
    m.drum(0, .02, .36, .07, .26, '#ffe2a0', 6, .1, { gloss:.8, glow:1 }); m.drum(0, .28, .36, .14, .1, IRON, 6, .02); m.drum(0, -.02, .36, .06, .05, IRON, 6, .08);
    for (let i = 0; i < 3; i++) m.box(Math.cos(i * 2.1) * .09, .15, .36 + Math.sin(i * 2.1) * .09, .018, .27, .018, IRON, { skip:'dt' });
    return m.finish();
  },
  ivy:() => climber(200, .25, .13),
  band() { const m = maker(); m.box(0, .06, .02, 1, .13, .1, '#f2f2f2', { tint:1 }); m.box(0, .145, .035, 1, .045, .15, '#ffffff', { tint:1 }); return m.finish(); },
  pipe() {
    const m = maker();
    m.drum(0, .12, .1, .05, 2.9, IRON, 6, .05, { open:true }); m.box(0, 2.98, .1, .2, .1, .18, IRON); m.box(0, .08, .16, .1, .08, .22, IRON, { rx:.5 });
    for (const y of [.7, 1.7, 2.6]) m.box(0, y, .08, .15, .035, .16, IRON);
    return m.finish();
  },
  // 長 1.5 的路緣石，沿 X
  kerb() {
    const m = maker(), s = new THREE.Shape([[-.13, -.06], [.13, -.06], [.13, .1], [.09, .14], [-.09, .14], [-.13, .1]].map(p => new THREE.Vector2(...p)));
    m.add(new THREE.ExtrudeGeometry(s, { depth:1.47, bevelEnabled:false }).translate(0, 0, -.735).rotateY(Math.PI / 2), '#cfc5b0', { tint:1 });
    return m.finish();
  },
  // 枝幹和枝葉取自公園的橡樹中級形狀，樹冠按中心取法線，明暗才像一團。
  tree() {
    const m = maker();
    for (let i = 0; i < 10; i++) { const t = i * .628; m.box(Math.cos(t) * .8, .1, Math.sin(t) * .8, .58, .24, .2, '#cbbfa8', { skip:'ds', ry:-t + Math.PI / 2 }); }
    m.drum(0, .12, 0, .74, .03, '#7a6248', 10);
    const oak = townOak(0, 1).toNonIndexed(), p = oak.attributes.position, n = oak.attributes.normal, u = oak.attributes.uv, k = .86, wide = .92, wood = [], leaf = [];
    for (let i = 0; i < p.count; i += 3) (u.getX(i) < .05 && u.getX(i + 1) < .05 && u.getX(i + 2) < .05 ? wood : leaf).push(i);
    const take = (list, way) => {
      const g = new THREE.BufferGeometry(), at = [], face = [], map = [];
      for (const f of list) for (let i = f; i < f + 3; i++) { const x = p.getX(i) * k * wide, y = p.getY(i) * k, z = p.getZ(i) * k * wide; at.push(x, y, z); face.push(...way(x, y, z, i)); map.push(u.getX(i), u.getY(i)); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(face, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(map, 2));
      return g;
    };
    m.add(take(wood, (x, y, z, i) => [n.getX(i), n.getY(i), n.getZ(i)]), '#80634a', { smooth:true });
    // 每一簇葉有自己的深淺和冷暖
    for (const f of leaf) {
      const x = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3 * k, y = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3 * k, z = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3 * k, out = Math.hypot(x, (y - 2.8) * 1.1, z);
      const deep = clump(x, y, z) * (.58 + .20 * Math.min(1, out / 1.7)), warm = .06 * Math.sin(x * 2.3 + z * 1.9 + y);
      m.add(take([f], roundOut), new THREE.Color(deep * (1.16 + warm), deep * 1.03, deep * (.74 - warm)), { tint:1, smooth:true, spray:true });
    }
    return m.finish(true);
  },
  well() {
    const m = maker();
    for (let j = 0; j < 3; j++) for (let i = 0; i < 10; i++) { const t = (i + j * .5) * .628; m.box(Math.cos(t) * .82, .14 + j * .27, Math.sin(t) * .82, .5, .25, .27, ['#d9cfba', '#cabfa8', '#e2d8c4'][(i + j) % 3], { skip:'', ry:-t + Math.PI / 2 }); }
    m.drum(0, .3, 0, .7, .02, '#3e6b7c', 12, .7, { gloss:.9 });
    for (const s of [1, -1]) m.box(s * .85, 1.2, 0, .13, 2.4, .13, WOOD, { skip:'d' });
    m.box(0, 1.75, 0, 1.7, .1, .1, WOOD, { skip:'' }); m.box(0, 1.25, 0, .02, 1, .02, '#d2c29a', { skip:'dt' }); m.drum(0, .62, 0, .13, .24, '#8d653e', 8, .17);
    for (const s of [1, -1]) m.box(0, 2.46, s * .36, 2.3, .07, .95, '#cf6c3f', { skip:'', rx:s * .55 });
    return m.finish();
  },
};

// 遠處的簡化版，和近版共用同一份資料。每類由近到遠列出 [改用的距離, 形狀]。
export const PLAIN = {
  door:[[46, () => {
    const m = maker();
    reveal(m, 1.12, 2.11, .2, '#c4bfb3', false);
    m.quad([-.55, 0, -.16], [.55, 0, -.16], [.55, 2.1, -.16], [-.55, 2.1, -.16], '#e6e6e6', { tint:1 });
    for (const s of [1, -1]) m.box(s * .66, 1.02, .03, .2, 2.14, .12, '#ddd7cb', { tint:2, gloss:-1, skip:'bdt' });
    m.box(0, 2.24, .05, 1.7, .26, .18, '#ddd7cb', { tint:2, gloss:-1 }); m.box(0, .04, .2, 1.6, .14, .8, '#a49985', { skip:'bd' });
    return m.finish();
  }]],
  shop:[[52, () => {
    const m = maker();
    m.box(0, .42, .1, 2.3, .84, .2, '#dedede', { tint:1, skip:'bd' });
    m.quad([-1.05, .86, .06], [1.05, .86, .06], [1.05, 2.05, .06], [-1.05, 2.05, .06], '#4a4a4c', { gloss:1, glow:.8 });
    for (const x of [-1.1, 0, 1.1]) m.box(x, 1.45, .12, x ? .13 : .08, 1.26, .16, '#ffffff', { tint:1, skip:'bdt' });
    m.box(0, .89, .24, 2.4, .08, .42, WOOD); m.box(0, 2.2, .12, 2.4, .3, .22, '#ffffff', { tint:1 });
    return m.finish();
  }]],
  pergola:[[60, () => {
    const m = maker();
    for (const x of [-1.5, 1.5]) for (const z of [-1.15, 1.15]) m.box(x, 1.1, z, .12, 2.2, .12, WOOD, { skip:'dtb' });
    m.both([-1.6, 2.42, 1.3], [.4, 2.42, 1.3], [.4, 2.42, -1.3], [-1.6, 2.42, -1.3], '#ffffff', { tint:1 });
    m.box(1, 2.45, 0, 1.3, .25, 2.3, '#5f9a46', { skip:'' }); m.box(-.4, .5, 0, 1.2, .5, 1.2, DARK, { skip:'d' });
    return m.finish();
  }]],
  hood:[[55, () => {
    const m = maker();
    m.box(0, .13, .07, 1.36, .24, .15, '#f0f0f0', { tint:1 });
    return m.finish();
  }]],
  ivy:[[42, () => climber(80, .42, .16)]],
  dormer:[[120, () => {
    const m = maker();
    m.box(0, .3, -.5, 1.3, 1.4, 1.4, '#ffffff', { tint:1, skip:'bdt' });
    m.quad([-.33, .15, .206], [.33, .15, .206], [.33, .85, .206], [-.33, .85, .206], GLASS, { gloss:1 });
    for (const s of [1, -1]) { const q = [[s * .84, .88, .38], [s * .84, .88, -2.1], [0, 1.55, -2.1], [0, 1.55, .38]]; m.quad(...(s > 0 ? q : q.reverse()), '#ffffff', { tint:2 }); }
    return m.finish();
  }]],
  window:[[44, () => {
    const m = maker();
    reveal(m, 1.02, 1.21, .24, '#c9c5bb', false);
    m.quad([-.5, 0, -.15], [.5, 0, -.15], [.5, 1.2, -.15], [-.5, 1.2, -.15], WOOD);
    for (const s of [1, -1]) {
      const l = s > 0 ? .03 : -.44, r = l + .41, c = s > 0 ? .22 : -.44;
      m.quad([l, .07, -.14], [r, .07, -.14], [r, 1.13, -.14], [l, 1.13, -.14], GLASS, { gloss:1, glow:1 });
      m.quad([c, .07, -.134], [c + .22, .07, -.134], [c + .22, 1.13, -.134], [c, 1.13, -.134], '#c4c6bd', { tint:2, gloss:.6, glow:.45 });
    }
    m.box(0, -.05, .02, 1.26, .1, .2, STONE, { skip:'bs' }); m.box(0, 1.27, .012, 1.22, .14, .07, STONE, { skip:'bst' });
    return m.finish();
  }], [74, () => {
    const m = maker();
    reveal(m, 1.02, 1.21, .16, '#c9c5bb', false);
    m.quad([-.5, 0, -.15], [.5, 0, -.15], [.5, 1.2, -.15], [-.5, 1.2, -.15], GLASS, { gloss:1, glow:.8 });
    m.quad([-.035, 0, -.14], [.035, 0, -.14], [.035, 1.2, -.14], [-.035, 1.2, -.14], WOOD);
    m.quad([-.62, -.1, .06], [.62, -.1, .06], [.62, 0, .06], [-.62, 0, .06], STONE);
    return m.finish();
  }]],
  shutters:[[44, () => {
    const m = maker();
    for (const s of [1, -1]) m.box(s * .76, .6, .03, .47, 1.2, .045, '#f2f2f2', { tint:1, skip:'bd' });
    return m.finish();
  }]],
  pots:[[34, () => {
    const m = maker();
    m.box(0, .19, 0, .98, .36, .42, '#c07a52', { skip:'d' });
    m.bush(0, .46, 0, .36, .16, .12, 4, '#5f9d49', 7.7, { size:.27 }); m.bush(0, .64, .03, .42, .08, .14, 4, '#ffffff', 5.2, { tint:1, size:.09 });
    return m.finish();
  }]],
  crates:[[45, () => {
    const m = maker();
    m.box(-.42, .31, 0, .64, .62, .64, '#7f6242', { skip:'d', ry:.1 }); m.box(-.36, .85, .02, .47, .46, .47, '#7f6242', { skip:'d', ry:.5 });
    m.drum(.36, 0, .05, .28, .8, '#6f5035', 6, .28); m.drum(.02, 0, .55, .2, .34, '#a1875f', 5, .24);
    return m.finish();
  }]],
  balcony:[[62, () => {
    const m = maker();
    m.box(0, -.05, .42, 2, .2, .86, STONE);
    for (let i = 0; i <= 5; i++) { const x = -.96 + i * .384; m.both([x - .022, 0, .83], [x + .022, 0, .83], [x + .022, .88, .83], [x - .022, .88, .83], IRON); }
    m.box(0, .88, .83, 1.97, .05, .05, IRON, { skip:'' }); for (const s of [1, -1]) m.box(s * .96, .88, .42, .05, .05, .84, IRON);
    m.box(0, .2, .69, 1.5, .24, .2, '#8f8a4c', { skip:'d' });
    return m.finish();
  }]],
  tree:[[70, () => {
    const m = maker();
    m.drum(0, 0, 0, .22, 2.3, '#80634a', 5, .13, { open:true });
    for (const [t, l] of [[.4, 1.0], [2.6, 1.0], [4.5, .9]]) m.add(new THREE.CylinderGeometry(.045, .09, l, 3, 1, true).translate(0, l / 2, 0), '#80634a', { x:0, y:1.55, z:0, rz:-.75, ry:t });
    crown(m, PUFFS, 150, .44);
    return m.finish();
  }], [110, () => {
    const m = maker();
    m.drum(0, 0, 0, .2, 2.4, '#80634a', 3, .13, { open:true });
    crown(m, PUFFS.slice(0, 3), 18, .93, .94);
    return m.finish();
  }], [215, () => {
    const m = maker();
    crown(m, [[.1, 2.95, .1, 1.45, 1.15]], 3, .9, 1);
    m.quad([-.14, 0, 0], [.14, 0, 0], [.14, 2.2, 0], [-.14, 2.2, 0], '#80634a');
    return m.finish();
  }], [380, () => {
    // 畫面上只有十個像素高，一塊十二個三角形就夠
    const m = maker();
    crown(m, [[.1, 2.95, .1, 1.45, 1.15]], 1, 1.3, 1);
    m.quad([-.14, 0, 0], [.14, 0, 0], [.14, 2.2, 0], [-.14, 2.2, 0], '#80634a');
    return m.finish();
  }]],
  chimney:[[105, () => {
    const m = maker();
    m.box(0, .75, 0, .78, 1.7, .62, '#f2f2f2', { tint:1, skip:'d' }); m.box(0, 1.64, 0, .94, .13, .78, STONE, { skip:'d' });
    for (const s of [1, -1]) m.drum(s * .19, 1.7, 0, .13, .34, '#c86f43', 3, .1, { open:true });
    return m.finish();
  }], [150, () => {
    const m = maker();
    m.box(0, .95, 0, .84, 2, .68, '#e6e2da', { tint:1, skip:'db' });
    return m.finish();
  }]],
  pots:[[38, () => {
    const m = maker();
    m.box(0, .20, 0, 1.0, .40, .46, '#94603f', { skip:'d' }); m.bush(0, .46, 0, .40, .16, .16, 3, '#53803f', 7.7, { size:.24 }); m.bush(0, .60, .03, .42, .1, .16, 3, '#ffffff', 5.2, { tint:1, size:.10 });
    return m.finish();
  }]],
  crates:[[34, () => {
    const m = maker();
    m.box(-.42, .31, 0, .64, .62, .64, '#846545', { skip:'d', ry:.1 }); m.box(-.36, .85, .02, .48, .46, .48, '#846545', { skip:'d', ry:.5 });
    m.drum(.36, 0, .05, .28, .8, '#765537', 6, .28); m.drum(.02, 0, .55, .2, .36, '#a1875f', 5, .24, { open:true });
    return m.finish();
  }]],
  awning:[[48, () => {
    const m = maker();
    for (let i = 0; i < 4; i++) { const a = -1.25 + i * .625, b = a + .625, o = i % 2 ? { tint:1 } : {}, h = i % 2 ? '#ffffff' : '#fdf6e6'; m.quad([a, -.6, 1.35], [b, -.6, 1.35], [b, .1, 0], [a, .1, 0], h, o); }
    m.quad([-1.25, .1, 0], [1.25, .1, 0], [1.25, -.6, 1.35], [-1.25, -.6, 1.35], '#e0e0e0', { tint:1 });
    return m.finish();
  }], [330, () => {
    const m = maker();
    m.quad([-1.25, -.5, 1.35], [1.25, -.5, 1.35], [1.25, .1, 0], [-1.25, .1, 0], '#ffffff', { tint:1 });
    return m.finish();
  }]],
};

// ---- 合併。所有零件切成固定大小的小塊，存進一張頂點貼圖，一次畫完全部種類。
export const CHUNK = 12 * 3;
// swap：名稱對換級記號，寫在 mark.x。2 倍距離為近形，加 1 為遠形
export function pool(shapes, swap = {}) {
  const texels = [], chunks = {}, c = new THREE.Color();
  let next = 0;
  const seven = v => Math.round((v * .5 + .5) * 255);
  for (const [name, { at, normal, colour, mark }] of Object.entries(shapes)) {
    const n = at.length / 3, count = Math.ceil(n / CHUNK);
    chunks[name] = { from:next, count };
    next += count;
    for (let i = 0; i < count * CHUNK; i++) {
      // 不足一塊的部分縮成一點
      const j = Math.min(i, n - 1);
      c.setRGB(colour[j * 3], colour[j * 3 + 1], colour[j * 3 + 2]);
      texels.push(at[j * 3], at[j * 3 + 1], at[j * 3 + 2], seven(normal[j * 3]) * 65536 + seven(normal[j * 3 + 1]) * 256 + seven(normal[j * 3 + 2]),
        c.getHex(), mark[j * 3] + 4 * (swap[name] ?? 0), mark[j * 3 + 1], mark[j * 3 + 2]);
    }
  }
  return { texels, chunks };
}
