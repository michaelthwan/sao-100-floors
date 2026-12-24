// 霍倫卡村的建模工具。全村外觀是一個網格、一個材質；頂點依遠、中、近三段存放，距離遠時只畫前段。
import * as THREE from 'three';

// 表面種類。LEAF 和 CLOTH 的 extra 為隨風擺動的幅度，PLASTER 的 extra 為簷口高度
export const PAINT = 0, PLASTER = 1, STONE = 2, TILE = 3, THATCH = 4, WOOD = 5, METAL = 6, GLAZE = 7, CLOTH = 8, LEAF = 9, SOIL = 10;

export function maker(random, inside = false) {
  const stores = [0, 1, 2].map(() => ({ at:[], normal:[], colour:[], info:[], flat:[] })), frames = [];
  let into = stores[1];
  const c = new THREE.Color(), m = new THREE.Matrix4(), e = new THREE.Euler();
  const tier = (i, run) => { const old = into; into = stores[i]; run(); into = old; };
  const far = run => tier(0, run), fine = run => tier(2, run);
  // keep：保留幾何自帶的法線；uv 為每個頂點的表面座標
  function add(geo, hex, { surf = PAINT, glow = 0, extra = 0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, smooth = false, along = null, uv = null, tone = 0, matrix = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, { at, normal, colour, info, flat } = into;
    if (!smooth) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, own = [], seed = random() * 9;
    if (along === null) { g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()); along = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2; }
    const guv = uv === true ? g.attributes.uv : null;
    for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; guv ? own.push(guv.getX(i), guv.getY(i)) : own.push(v[along] + seed, v[(along + 1) % 3] + v[(along + 2) % 3] + seed * 2); }
    g.applyMatrix4(matrix ?? m.makeRotationFromEuler(e.set(rx, ry, rz)).setPosition(x, y, z));
    for (let i = frames.length; i--;) g.applyMatrix4(frames[i]);
    c.set(hex); if (tone) c.multiplyScalar(1 + (random() - .5) * tone);
    for (let i = 0; i < p.count; i++) { at.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); colour.push(c.r, c.g, c.b); info.push(surf, glow, inside ? 1 : 0, typeof extra === 'function' ? extra(own[i * 2 + 1]) : extra); }
    for (const v of own) flat.push(v);
  }
  const box = (x, y, z, w, h, d, hex, more = {}) => add(new THREE.BoxGeometry(w, h, d), hex, { surf:WOOD, tone:.16, ...more, x, y, z });
  // 兩點之間的木料。round 為邊數，不填為方料
  const A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
  function rod(a, b, w, h, hex, { round = 0, end = 1, ...more } = {}) {
    A.set(...a); B.set(...b); Z.subVectors(B, A); const l = Z.length(); Z.normalize();
    X.set(0, 1, 0).cross(Z); if (X.lengthSq() < .001) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X);
    const g = round ? new THREE.CylinderGeometry(w / 2 * end, w / 2, l, round, 1).rotateX(Math.PI / 2) : new THREE.BoxGeometry(w, h, l);
    add(g, hex, { surf:WOOD, tone:.18, along:2, ...more, matrix:new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(A.add(B).multiplyScalar(.5)) });
  }
  // 倒角木料，近看邊緣有受光。長邊由尺寸決定
  function beam(x, y, z, w, h, d, hex, more = {}) {
    const s = [w, h, d], l = s.indexOf(Math.max(...s)), [a, b] = l === 0 ? [d / 2, h / 2] : l === 1 ? [w / 2, d / 2] : [w / 2, h / 2], k = Math.min(a, b) * .3;
    const shape = new THREE.Shape([[-a + k, -b], [a - k, -b], [a, -b + k], [a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(shape, { depth:s[l], bevelEnabled:false }).translate(0, 0, -s[l] / 2);
    if (l === 0) g.rotateY(Math.PI / 2); else if (l === 1) g.rotateX(-Math.PI / 2);
    add(g, hex, { surf:WOOD, tone:.18, along:l, ...more, x, y, z });
  }
  const drum = (x, y, z, r, h, hex, sides = 12, top = r, more = {}) => add(new THREE.CylinderGeometry(top, r, h, sides), hex, { along:1, tone:.12, ...more, x, y:y + h / 2, z });
  const lathe = (x, y, z, profile, hex, sides = 12, more = {}) => add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(Math.max(r, .001), h)), sides), hex, { along:1, smooth:true, ...more, x, y, z });
  // 曲面。fn(u, v) 傳回 [x, y, z, 表面 u, 表面 v]，u、v 為 0 至 1。u 向右、v 向上時正面朝自己
  function sheet(nu, nv, fn, hex, { flip = false, ...more } = {}) {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, t = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const [x, y, z, a = 0, b = 0] = fn(t.getX(i), t.getY(i)); p.setXYZ(i, x, y, z); t.setXY(i, a, b); }
    if (flip) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const k = q[i]; q[i] = q[i + 1]; q[i + 1] = k; } }
    g.computeVertexNormals();
    add(g, hex, { smooth:true, uv:true, ...more });
  }
  function group(x, y, z, ry, run) { frames.push(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); run(); frames.pop(); }
  function finish() {
    const g = new THREE.BufferGeometry(), size = stores.map(s => s.at.length / 3);
    for (const [name, list, n] of [['position', 'at', 3], ['normal', 'normal', 3], ['color', 'colour', 3], ['aInfo', 'info', 4], ['aFlat', 'flat', 2]]) {
      const all = new Float32Array((size[0] + size[1] + size[2]) * n); let o = 0;
      for (const s of stores) { all.set(s[list], o); o += s[list].length; }
      g.setAttribute(name, new THREE.BufferAttribute(all, n));
    }
    // 三段的頂點數累計，供 setDrawRange 使用
    g.userData.steps = [size[0], size[0] + size[1], size[0] + size[1] + size[2]];
    return g;
  }
  return { add, box, beam, rod, drum, lathe, sheet, group, far, fine, finish };
}
