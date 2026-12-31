// 教堂外殼。中殿長 38、闊 12 公尺，西門敞開面向街道，東端為五面後殿，十字交點上有鐘塔。
// 牆厚 0.6 公尺，窗洞和門洞都是真的開口。陳設在 parks-interior.js。
import * as THREE from 'three';
import { palette } from '../../shared/buildings/garden-paint.js';
import { arched, wheel } from './parks-glass.js';

const { PI, atan2, hypot, sin, cos } = Math;
export const HALF = 6, WALL = 9, RISE = 5.2, WEST = -19, EAST = 19, CROSS = 9, ARM = 13, WING = 5, THICK = .6, FLOOR = .32;
export const BAYS = [0, 1, 2, 3, 4].map(i => WEST + 2.7 + i * 4.45);
const DOOR = { r:1.6, spring:2.7, y:.3 }, SKIRT = .28, T = 3.5, H = 26, APSE = 4.4, FLAT = APSE * cos(PI / 10);
const vec = p => new THREE.Vector2(...p);

// shell 為外殼的收集器。陳設的石材和灰泥也放進去，不另佔繪製次數。
export function buildChurch(kit) {
  const P = palette(kit), set = P.collect(), solids = [], panes = [];
  const M = { wall:P.lime('#f1eee6'), trim:P.lime('#e3d6bb'), base:P.block('#cdbf9f'), roof:kit.mats.tileOrange(), wood:P.wood, dark:P.woodDark, brass:P.brass, iron:P.iron, board:P.paint('#8a6544', .88), lamp:P.paint('#ffdca0', .4, 0, 3.2) };
  const solid = (x, z, w, d, y0, y1, turn = 0) => solids.push({ kind:'box', x, z, w, d, turn, y0, y1 });
  // 外牆的碰撞伸到牆腳線最外的面（SKIRT）
  // 以牆面為準：u 沿牆，out 向外。yaw 0 朝南，PI/2 朝東。
  const face = (x, z, yaw) => {
    const put = (mat, g, u, y, out) => set.add(M[mat], g.translate(u, y, out), x, 0, z, 0, yaw);
    put.box = (mat, u, y, out, w, h, d) => put(mat, new THREE.BoxGeometry(w, h, d), u, y + h / 2, out);
    // 帶洞的牆。holes 為 [Shape, u, y]
    put.wall = (points, holes, thick = THICK, mat = 'wall') => {
      const s = new THREE.Shape(points.map(vec));
      for (const [hole, u, y] of holes) s.holes.push(new THREE.Path(hole.getPoints(8).map(p => p.clone().add(new THREE.Vector2(u, y)))));
      put(mat, new THREE.ExtrudeGeometry(s, { depth:thick, bevelEnabled:false, curveSegments:8 }), 0, 0, -thick);
    };
    // 彩窗分內外兩層：外層入夜亮，內層隨天光亮
    put.glass = (make, y, u) => {
      const place = (g, back) => { g.translate(u, y, back ? -.36 : -.28).rotateY(yaw).translate(x, 0, z); return g; };
      set.add(P.base.paint, place(make(false), false), 0, 0, 0);
      panes.push({ geometry:place(make(true), true), normal:[sin(yaw), 0, cos(yaw)] });
    };
    return put;
  };
  const rect = (a, b, h) => [[a, 0], [b, 0], [b, h], [a, h]];
  const pentagon = half => [[-half, 0], [half, 0], [half, WALL], [0, WALL + RISE], [-half, WALL]];
  const round = r => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, PI * 2, false); return s; };

  function frame(put, u, y, r, spring, wide, depth, mat = 'trim') {
    const s = kit.roundHead(r + wide, spring + .2);
    s.holes.push(new THREE.Path(kit.roundHead(r, spring).getPoints(8)));
    put(mat, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled:false, curveSegments:8 }), u, y, 0);
  }
  let seed = 0;
  // 傳回牆洞，並加上窗框、窗台和玻璃
  function window_(put, u, y, r, spring) {
    const tone = seed++;
    put.glass(inside => arched(r, spring, tone, inside), y, u);
    frame(put, u, y, r, spring, .2, .16);
    put.box('trim', u, y, -.2, .08, spring + r, .1);
    for (let h = 1.1; h < spring; h += 1.1) put.box('trim', u, y + h, -.2, r * 2, .07, .09);
    put.box('trim', u, y - .22, .14, r * 2 + .7, .24, .44);
    put.box('trim', u, y - .16, -THICK - .06, r * 2 + .4, .16, .3);
    return [kit.roundHead(r, spring), u, y];
  }
  function rose(put, y, r) {
    put.glass(inside => wheel(r, inside), y, 0);
    for (const out of [.06, -THICK - .02]) put('trim', new THREE.TorusGeometry(r + .06, .16, 6, 28), 0, y, out);
    put('trim', new THREE.TorusGeometry(r * .3, .08, 5, 14), 0, y, -.2);
    for (let i = 0; i < 4; i++) put('trim', new THREE.BoxGeometry(r * 2, .1, .1).rotateZ(i * PI / 4), 0, y, -.2);
    return [round(r), 0, y];
  }
  function gable(put, half) {
    const l = hypot(half + .8, RISE + .7), a = atan2(RISE + .7, half + .8);
    for (const s of [1, -1]) put('trim', new THREE.BoxGeometry(l, .42, .8).rotateZ(-s * a), s * (half + .8) / 2, WALL + (RISE + .7) / 2 - .1, -.2);
    for (const s of [1, -1]) put.box('trim', s * (half + .55), WALL - .55, -.2, .9, .8, .9);
    put.box('trim', 0, WALL + RISE + .4, -.2, .7, .5, .8);
    put('brass', new THREE.SphereGeometry(.3, 10, 6), 0, WALL + RISE + 1.25, -.2);
    put('brass', new THREE.ConeGeometry(.12, 1.1, 6), 0, WALL + RISE + 1.95, -.2);
  }
  function buttress(put, u, x, z, yaw) {
    put.box('base', u, 0, .5, 1, 1.4, 1.3); put.box('trim', u, 1.4, .4, .8, 4.2, 1);
    put('trim', new THREE.BoxGeometry(.9, .24, 1.35).rotateX(.6), u, 5.75, .42);
    put.box('trim', u, 5.6, .16, .7, 2, .5);
    solid(x + u * cos(yaw) + .5 * sin(yaw), z - u * sin(yaw) + .5 * cos(yaw), 1, 1.3, 0, 5.6, yaw);
  }
  const strip = (put, w, u = 0) => { put.box('base', u, 0, .1, w, 1.2, .3); put.box('trim', u, 1.2, .08, w, .18, .4); put.box('trim', u, WALL - .5, .1, w, .5, .36); };

  // ---- 屋頂。沿屋谷剪裁，十字交點留給鐘塔。底面為木板，室內可見。
  const height = (x, z, nave) => WALL + RISE - RISE * (nave ? Math.abs(z) / HALF : Math.abs(x - CROSS) / WING);
  function slab(points, nave) {
    const area = points.reduce((s, [x, z], i) => { const [a, b] = points[(i + 1) % points.length]; return s + x * b - a * z; }, 0);
    const ring = area > 0 ? [...points].reverse() : points;   // 由上方看為逆時針
    const skin = (mat, lift, down) => {
      const g = new THREE.BufferGeometry(), xyz = [];
      for (const t of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, -z)), [])) for (const i of down ? [t[2], t[1], t[0]] : t) { const [x, z] = ring[i]; xyz.push(x, height(x, z, nave) + lift, z); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(xyz.length / 3 * 2), 2));
      g.computeVertexNormals();
      set.add(M[mat], g, 0, 0, 0);
    };
    skin('roof', .3, false); skin('board', -.02, true);
    const g = new THREE.BufferGeometry(), xyz = [];
    ring.forEach(([x, z], i) => {
      const [a, b] = ring[(i + 1) % ring.length], p = height(x, z, nave), q = height(a, b, nave);
      xyz.push(x, p - .02, z, a, q - .02, b, a, q + .3, b, x, p - .02, z, a, q + .3, b, x, p + .3, z);
    });
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(xyz.length / 3 * 2), 2));
    g.computeVertexNormals();
    set.add(M.roof, g, 0, 0, 0);
  }
  const E = HALF + .7, EV = E * WING / HALF, V = T * WING / HALF, end = .3;
  for (const s of [1, -1]) {
    slab([[WEST + end, 0], [CROSS - T, 0], [CROSS - T, s * T], [CROSS - V, s * T], [CROSS - EV, s * E], [WEST + end, s * E]], true);
    slab([[EAST - end, 0], [CROSS + T, 0], [CROSS + T, s * T], [CROSS + V, s * T], [CROSS + EV, s * E], [EAST - end, s * E]], true);
    for (const q of [1, -1]) slab([[CROSS, s * T], [CROSS + q * V, s * T], [CROSS + q * EV, s * E], [CROSS + q * EV, s * (ARM - end)], [CROSS, s * (ARM - end)]], false);
    set.add(M.roof, new THREE.CylinderGeometry(.26, .26, ARM - T, 6).rotateX(PI / 2), CROSS, WALL + RISE + .26, s * (ARM + T) / 2);
  }
  set.add(M.roof, new THREE.CylinderGeometry(.26, .26, CROSS - T - WEST, 6).rotateZ(PI / 2), (WEST + CROSS - T) / 2, WALL + RISE + .26, 0);
  set.add(M.roof, new THREE.CylinderGeometry(.26, .26, EAST - CROSS - T, 6).rotateZ(PI / 2), (EAST + CROSS + T) / 2, WALL + RISE + .26, 0);

  // ---- 中殿兩側：五格長窗和扶壁
  for (const s of [1, -1]) {
    const yaw = s > 0 ? 0 : PI, put = face(0, s * HALF, yaw), g = x => x * s, span = (a, b, h) => rect(Math.min(g(a), g(b)), Math.max(g(a), g(b)), h);
    strip(put, CROSS - WING - WEST, g((WEST + CROSS - WING) / 2)); strip(put, EAST - CROSS - WING, g((EAST + CROSS + WING) / 2));
    put.wall(span(WEST + THICK, CROSS - WING + THICK, WALL), BAYS.map(x => window_(put, g(x), 2.7, .75, 3.6)));
    put.wall(span(CROSS + WING - THICK, EAST - THICK, WALL), [window_(put, g(16.5), 2.7, .75, 3.6)]);
    for (let i = 0; i < 5; i++) buttress(put, g(WEST + .5 + i * 4.45), 0, s * HALF, yaw);
    solid((WEST + CROSS - WING + THICK) / 2, s * (HALF - THICK / 2 + SKIRT / 2), CROSS - WING + THICK - WEST, THICK + SKIRT, 0, WALL);
    solid((EAST + CROSS + WING - THICK + SKIRT) / 2, s * (HALF - THICK / 2 + SKIRT / 2), EAST - CROSS - WING + THICK + SKIRT, THICK + SKIRT, 0, WALL);
    // ---- 橫翼：山牆、玫瑰窗和側窗
    const gap = face(CROSS, s * ARM, yaw);
    strip(gap, WING * 2); gable(gap, WING);
    gap.wall(pentagon(WING), [rose(gap, 9.1, 1.5), window_(gap, -2, 2.6, .7, 3), window_(gap, 2, 2.6, .7, 3)]);
    solid(CROSS, s * (ARM - THICK / 2 + SKIRT / 2), (WING + SKIRT) * 2, THICK + SKIRT, 0, WALL);
    for (const u of [-WING + .4, WING - .4]) buttress(gap, u, CROSS, s * ARM, yaw);
    for (const q of [1, -1]) {
      const side = face(CROSS + q * WING, s * (ARM + HALF) / 2, q * PI / 2), l = ARM - HALF, sign = -q * s;   // 局部 u 的正向為 -q·Z
      strip(side, l);
      side.wall(sign > 0 ? rect(-l / 2, l / 2 - THICK, WALL) : rect(-l / 2 + THICK, l / 2, WALL), [window_(side, 0, 2.7, .75, 3.6)]);
      solid(CROSS + q * (WING - THICK / 2 + SKIRT / 2), s * (ARM + HALF) / 2, THICK + SKIRT, l, 0, WALL);
    }
  }
  // ---- 西面正門
  const front = face(WEST, 0, -PI / 2);
  gable(front, HALF);
  front.wall(pentagon(HALF), [rose(front, 9.4, 1.9), window_(front, -3.95, 2.8, .5, 2.6), window_(front, 3.95, 2.8, .5, 2.6), [kit.roundHead(DOOR.r, DOOR.spring), 0, DOOR.y]]);
  for (const s of [1, -1]) { strip(front, 3.1, s * 4.45); buttress(front, s * (HALF - .45), WEST, 0, -PI / 2); 
    solid(WEST + THICK / 2, s * (DOOR.r + HALF) / 2, THICK, HALF - DOOR.r, 0, WALL); solid(WEST - SKIRT / 2, s * (2.55 + HALF + SKIRT) / 2, SKIRT, HALF + SKIRT - 2.55, 0, WALL);
    // 門拱三層側柱
    for (const [a, b, out] of [[1.6, 2.55, .5], [1.82, 2.37, .95], [2.04, 2.26, 1.35]]) solid(WEST - out / 2, s * (a + b) / 2, out, b - a, 0, 5);
  }
  for (const [i, wide, depth] of [[0, .95, .5], [1, .55, .95], [2, .22, 1.35]]) frame(front, 0, DOOR.y, 1.6 + i * .22, DOOR.spring, wide, depth, i % 2 ? 'base' : 'trim');
  // 門楣上的扇形彩窗，下面兩扇門向內開着
  front.glass(inside => wheel(1.5, inside, true), DOOR.y + DOOR.spring + .08, 0);
  front.box('dark', 0, DOOR.y + DOOR.spring - .12, -.3, 3.2, .2, .3);
  for (const s of [1, -1]) {
    const hinge = s * (DOOR.r + .04), x = WEST + THICK + .78, z = hinge;
    set.box(M.wood, x, FLOOR + 1.3, z, 1.5, 2.6, .09);
    for (let i = 0; i < 4; i++) set.box(M.dark, x - .56 + i * .375, FLOOR + 1.3, z - s * .06, .03, 2.5, .04);
    for (const y of [.5, 2.1]) set.box(M.iron, x - .1, FLOOR + y, z - s * .07, 1.25, .1, .04);
    set.add(M.brass, new THREE.TorusGeometry(.12, .025, 5, 12), x + .55, FLOOR + 1.15, z - s * .1);
    solid(x, z, 1.5, .1, 0, 3);
    // 門側的燈
    front.box('iron', s * 2.95, 3.55, .5, .06, .06, 1); front.box('iron', s * 2.95, 3.4, .95, .34, .06, .34);
    front.box('lamp', s * 2.95, 2.96, .95, .22, .42, .22); front.box('iron', s * 2.95, 2.88, .95, .3, .08, .3);
    front('iron', new THREE.ConeGeometry(.27, .26, 4).rotateY(PI / 4), s * 2.95, 3.55, .95);
  }
  for (let i = 0; i < 2; i++) { front.box('trim', 0, 0, .9 - i * .25, 5.6 - i * .7, .16 + i * .16, 2.4 - i * .7); solid(WEST - .9 + i * .25, 0, 2.4 - i * .7, 5.6 - i * .7, 0, .16 + i * .16); }
  // ---- 東端：山牆和五面後殿
  const back = face(EAST, 0, PI / 2);
  gable(back, HALF);
  back.wall(pentagon(HALF), [[kit.roundHead(3.6, 3), 0, .3]]);
  for (const s of [1, -1]) { strip(back, 1.5, s * 5.2); solid(EAST - THICK / 2 + SKIRT / 2, s * (3.6 + HALF + SKIRT) / 2, THICK + SKIRT, HALF + SKIRT - 3.6, 0, WALL); }
  const wide = APSE * 2 * sin(PI / 10);
  for (let i = 0; i < 5; i++) {
    const a = (i + .5) * PI / 5, put = face(EAST + sin(a) * FLAT, cos(a) * FLAT, a);
    put.wall(rect(-wide / 2, wide / 2, 7.2), i % 4 ? [window_(put, 0, 2.4, .55, 2.6)] : [], .5);
    solid(EAST + sin(a) * (FLAT - .06), cos(a) * (FLAT - .06), wide + .22, .88, 0, 7.2, a);   // 內面 FLAT-.5，外面到牆腳線 FLAT+.38
  }
  const ring = (mat, r0, r1, h, y) => set.add(M[mat], kit.faceted(new THREE.CylinderGeometry(r0, r1, h, 5, 1, true, 0, PI)), EAST, y, 0);
  ring('base', 4.68, 4.68, 1.2, .6); ring('trim', 4.5, 4.78, .2, 1.3); ring('trim', 4.9, 4.62, .5, 7.1); ring('roof', .02, 5.1, 3.4, 9.05);
  set.add(M.trim, new THREE.RingGeometry(3.9, 5.1, 5, 1, -PI / 2, PI).rotateX(PI / 2), EAST, 7.35, 0);
  // ---- 鐘塔，邊長 7 公尺，塔身高 26 公尺，連尖頂 38 公尺。下段為四個開口的大拱，由四腳承重
  for (let k = 0; k < 4; k++) {
    const yaw = k * PI / 2, put = face(CROSS + sin(yaw) * T, cos(yaw) * T, yaw), half = k % 2 ? T - THICK : T;
    put.wall(rect(-half, half, H - 5.2), [[kit.roundHead(2.6, 4.7), 0, .3], window_(put, 0, 16.4, .5, 1.9)]);
    // 拱線，內外兩面
    for (const out of [0, -THICK - .1]) {
      const r = new THREE.Shape();
      r.absarc(0, 0, 2.86, 0, PI, false); r.absarc(0, 0, 2.6, PI, 0, true);
      put('trim', new THREE.ExtrudeGeometry(r, { depth:.1, bevelEnabled:false, curveSegments:12 }), 0, 5, out);
    }
    for (const s of [1, -1]) {
      put.box('trim', s * 3.02, 4.8, -.3, .94, .26, .82); put.box('base', s * 3.02, .3, -.3, .94, .7, .76);
      put.box('trim', s * (T - .3), 14.4, .02, .8, H - 14.4, .3);
    }
    put.box('trim', 0, 15.4, .12, T * 2 + .5, .34, .5); put.box('trim', 0, 20.3, .16, T * 2 + .6, .5, .6);
    // 鐘室：每面兩個拱洞
    const s = new THREE.Shape(rect(-T, T, 5.2).map(vec));
    for (const x of [-1.45, 1.45]) s.holes.push(new THREE.Path(kit.roundHead(.95, 2.6).getPoints(8).map(p => p.clone().add(new THREE.Vector2(x, .5)))));
    put('wall', new THREE.ExtrudeGeometry(s, { depth:.6, bevelEnabled:false }), 0, H - 5.2, -.6);
    for (const x of [-1.45, 1.45]) frame(put, x, H - 4.7, .95, 2.6, .18, .14);
    put.box('trim', 0, H, .1, T * 2 + 1.1, .5, 1.1);
  }
  for (const a of [1, -1]) for (const b of [1, -1]) solid(CROSS + a * 3.065, b * 3.065, 1.04, 1.04, 0, 20);
  set.box(M.board, CROSS, 20, 0, T * 2 - .8, .3, T * 2 - .8);
  set.box(M.wall, CROSS, H + .2, 0, T * 2, .4, T * 2);
  set.add(M.brass, new THREE.LatheGeometry([[.08, 1.9], [.5, 1.8], [.72, 1.2], [.85, .5], [1.15, 0]].map(vec), 16), CROSS, H - 4, 0);
  set.add(M.roof, kit.turned([[5.5, 0], [4.7, .7], [3.4, 3.2], [1.6, 7.6], [.02, 11.4]], 4), CROSS, H + .5, 0, 0, PI / 4);
  set.add(M.brass, new THREE.SphereGeometry(.34, 10, 8), CROSS, H + 12, 0); set.add(M.brass, new THREE.ConeGeometry(.12, 1.5, 6), CROSS, H + 13, 0);

  return { shell:set, solids, panes };
}
