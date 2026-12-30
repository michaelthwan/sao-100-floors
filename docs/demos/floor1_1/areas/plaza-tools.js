// 合併同一材質的零件，逐頂點上色。圖案由世界位置計算，不需要 UV。
import * as THREE from 'three';

// 圖案座標 fab：平面沿面投影，圓柱沿圓周展開。第三個值為 1 時整塊只取一塊石面，不會出現橫過石塊的灰縫。
const FACES = [[66, 10, 556, 144], [804, 12, 1214, 144], [475, 167, 975, 265], [124, 294, 599, 405], [647, 293, 1055, 408], [245, 435, 664, 522], [30, 551, 516, 655], [180, 678, 639, 775], [748, 801, 1212, 892]];
const SPAN = [4.2 * 1.2, 10 * .55];
export function collector() {
  const position = [], normal = [], color = [], fab = [], c = new THREE.Color();
  let count = 0;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), U = new THREE.Vector3();
  // 三個頂點在自身平面上的座標
  function project(p) {
    A.set(p[3] - p[0], p[4] - p[1], p[5] - p[2]); B.set(p[6] - p[0], p[7] - p[1], p[8] - p[2]);
    N.crossVectors(A, B).normalize();
    if (Math.abs(N.y) > .96) U.set(1, 0, 0); else U.set(N.z, 0, -N.x).normalize();
    const V = B.crossVectors(N, U), out = [];
    for (let i = 0; i < 9; i += 3) out.push(p[i] * U.x + p[i + 1] * U.y + p[i + 2] * U.z, p[i] * V.x + p[i + 1] * V.y + p[i + 2] * V.z);
    return { out, axis:Math.abs(N.y) > .7 ? 1 : Math.abs(N.x) > .7 ? 0 : 2 };
  }
  // shade(y, x, z) 傳回明暗倍數，用於接地和簷下的柔和暗部。single 表示一件獨立石塊。
  function add(geometry, hex = '#ffffff', place, shade, single = false) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, given = g.attributes.fab, local = g.attributes.position.array;
    const lift = place ? place.elements[13] : 0, slip = given || !place ? 0 : ++count * 2.618 % 1 * 5;
    if (given && !single) for (let i = 0; i < given.count; i++) fab.push(given.getX(i), given.getY(i) + (given.getZ(i) ? 0 : lift), given.getZ(i));
    else {
      const all = [], range = [0, 1, 2].map(() => [1e9, -1e9, 1e9, -1e9]);
      for (let i = 0; i < local.length; i += 9) {
        const t = project(local.slice(i, i + 9)), r = range[t.axis];
        all.push(t);
        for (let k = 0; k < 6; k += 2) { r[0] = Math.min(r[0], t.out[k]); r[1] = Math.max(r[1], t.out[k]); r[2] = Math.min(r[2], t.out[k + 1]); r[3] = Math.max(r[3], t.out[k + 1]); }
      }
      const f = FACES[(++count * 5) % FACES.length];
      for (const { out, axis } of all) for (let k = 0; k < 6; k += 2) {
        if (!single) { fab.push(out[k] + slip, out[k + 1] + (axis === 1 ? 0 : lift), 0); continue; }
        const r = range[axis], u = (out[k] - r[0]) / Math.max(r[1] - r[0], 1e-6), v = (out[k + 1] - r[2]) / Math.max(r[3] - r[2], 1e-6);
        fab.push((f[0] + (f[2] - f[0]) * u) / 1254 * SPAN[0], (1 - (f[3] + (f[1] - f[3]) * v) / 1254) * SPAN[1], 1);
      }
    }
    if (place) g.applyMatrix4(place);
    const p = g.attributes.position, n = g.attributes.normal, own = g.attributes.color;
    c.set(hex);
    for (let i = 0; i < p.count; i++) {
      const k = shade ? shade(p.getY(i), p.getX(i), p.getZ(i)) : 1;
      position.push(p.getX(i), p.getY(i), p.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      color.push(c.r * k * (own ? own.getX(i) : 1), c.g * k * (own ? own.getY(i) : 1), c.b * k * (own ? own.getZ(i) : 1));
    }
  }
  function tri(a, b, d, hex, uv) {
    const { out } = project([...a, ...b, ...d]);
    c.set(hex ?? '#ffffff');
    [a, b, d].forEach((v, i) => {
      position.push(...v); normal.push(N.x, N.y, N.z); color.push(c.r, c.g, c.b);
      fab.push(...(uv ? uv[i] : [out[i * 2], out[i * 2 + 1]]), 0);
    });
  }
  const quad = (a, b, d, e, hex, uv) => { tri(a, b, d, hex, uv && [uv[0], uv[1], uv[2]]); tri(a, d, e, hex, uv && [uv[0], uv[2], uv[3]]); };
  // 水平面。points 為 [x, z]
  function flat(points, y, hole) {
    const make = list => list.map(([x, z]) => new THREE.Vector2(x, -z));
    const outer = make(points), inner = hole && make(hole);
    if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse();
    if (inner && !THREE.ShapeUtils.isClockWise(inner)) inner.reverse();
    const all = inner ? [...outer, ...inner] : outer;
    for (const f of THREE.ShapeUtils.triangulateShape(outer, inner ? [inner] : [])) tri(...f.map(i => [all[i].x, y, -all[i].y]));
  }
  function geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, list] of Object.entries({ position, normal, color, fab })) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    return g;
  }
  return { add, tri, quad, flat, geometry, lists:{ position, normal, color, fab } };
}
// 把數組零件合成一個網格。trait 為 [金屬感, 發光強度, 種類]，只在有提供時寫入。
export function join(groups) {
  const out = { position:[], normal:[], color:[], fab:[], trait:[] };
  for (const { set, trait, tint, mark } of groups) {
    const l = set.lists, n = l.position.length / 3;
    for (const name of ['position', 'normal']) for (const v of l[name]) out[name].push(v);
    for (let i = 0; i < n * 3; i++) { out.color.push(l.color[i] * (tint ? tint[i % 3] : 1)); out.fab.push(mark && i % 3 === 2 ? mark : l.fab[i]); }
    if (trait) for (let i = 0; i < n; i++) out.trait.push(...trait);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries(out)) if (list.length && (name !== 'fab' || !out.trait.length)) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return g;
}

// 長方體，可略去看不見的面。keep 由 x X y Y z Z 組成，小寫為負向。
export function slab(w, h, d, keep = 'xXyZ') {
  const g = new THREE.BoxGeometry(w, h, d), index = g.index.array;
  g.setIndex([...'XxYyZz'].flatMap((name, i) => keep.includes(name) ? [...index.slice(i * 6, i * 6 + 6)] : []));
  return g;
}
export const at = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
// 旋轉體。圖案沿圓周展開。
export function lathe(profile, sides, turn = 0) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, .001), y)), sides).rotateY(turn);
  const uv = g.attributes.uv, wide = Math.max(...profile.map(p => p[0])), run = [0], fab = [];
  for (let i = 1; i < profile.length; i++) run.push(run[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  for (let i = 0; i < uv.count; i++) fab.push(uv.getX(i) * wide * Math.PI * 2, profile[0][1] + run[i % profile.length], 0);
  g.setAttribute('fab', new THREE.Float32BufferAttribute(fab, 3));
  return g;
}
// 平直的線腳：截面為 [外伸, 高度]，由下而上，沿 X 方向伸展，朝 +Z。
export function moulding(profile, width) {
  const set = collector(), w = width / 2;
  for (let i = 1; i < profile.length; i++) {
    const [a, y] = profile[i - 1], [b, v] = profile[i];
    set.quad([-w, y, a], [w, y, a], [w, v, b], [-w, v, b]);
  }
  return set.geometry();
}
// 四邊形平面的線腳，方塔用。半徑為面到中心的距離。
export const square = profile => {
  const g = lathe(profile.map(([r, y]) => [r * Math.SQRT2, y]), 4, Math.PI / 4).toNonIndexed();
  g.deleteAttribute('fab');
  g.computeVertexNormals();
  return g;
};
// 拱形開口的牆板。openings 為 [中心 x, 半徑, 起拱高度, 底部高度]。
export function pierced(x0, x1, y0, y1, depth, openings, segments = 10) {
  const s = new THREE.Shape([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(p => new THREE.Vector2(...p)));
  for (const [x, r, spring, base] of openings) {
    const h = new THREE.Path();
    h.moveTo(x - r, base); h.lineTo(x + r, base); h.lineTo(x + r, spring);
    h.absarc(x, spring, r, 0, Math.PI, false);
    h.closePath();
    s.holes.push(h);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled:false, curveSegments:segments }).translate(0, 0, -depth / 2);
}
// 拱石：由內半徑到外半徑的楔形，逐塊略有出入。
export function voussoirs(set, { r, thick, depth, n, y, x = 0, z = 0, turn = 0, hex, random, from = 0, to = Math.PI, key = 0 }) {
  for (let i = 0; i < n; i++) {
    const gap = .006, a = from + (to - from) * i / n + gap, b = from + (to - from) * (i + 1) / n - gap;
    const middle = key && i === (n - 1) / 2, R = r + thick + (middle ? key : 0), d = depth * (middle ? 1.5 : .88 + random() * .24);
    const s = new THREE.Shape([[a, r], [a, R], [b, R], [b, r]].map(([t, q]) => new THREE.Vector2(Math.cos(t) * q, Math.sin(t) * q)));
    if (THREE.ShapeUtils.area(s.getPoints()) < 0) s.curves.reverse();
    const g = new THREE.ExtrudeGeometry(s, { depth:d, bevelEnabled:false });
    const k = .93 + random() * .12;
    set.add(g, new THREE.Color(hex).multiplyScalar(middle ? 1.06 : k), new THREE.Matrix4().makeRotationY(turn).multiply(new THREE.Matrix4().makeTranslation(x, y, z)), null, true);
  }
}
