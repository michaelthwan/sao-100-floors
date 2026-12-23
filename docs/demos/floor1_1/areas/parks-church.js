// 教堂。中殿長 38、闊 12 公尺，正門朝西面向街道，東端為半圓後殿，十字交點上有鐘塔。
import * as THREE from 'three';

const { PI, atan2, hypot } = Math;
const HALF = 6, WALL = 9, RISE = 5.2, WEST = -19, EAST = 19, CROSS = 9, ARM = 13, WING = 5;

export function buildChurch(kit) {
  const set = kit.masonry(), { plaster, tileOrange, glass, wood, brass } = kit.mats;
  const M = { wall:plaster(), roof:tileOrange(), glass:glass(), wood:wood(), brass:brass(), trim:kit.limewash('#e3d6bb'), base:kit.ashlar('#cdbf9f', .8, .8) };
  // 以牆面為準：u 沿牆，out 向外。yaw 0 朝南，PI/2 朝東。
  const face = (x, z, yaw) => {
    const put = (mat, g, u, y, out) => set.add(M[mat], g.translate(u, y, out), x, 0, z, 0, yaw);
    put.box = (mat, u, y, out, w, h, d) => put(mat, new THREE.BoxGeometry(w, h, d), u, y + h / 2, out);
    return put;
  };
  const arch = (r, spring, wide = 0) => { const s = kit.roundHead(r + wide, spring + (wide ? .2 : 0)); return s; };
  function frame(put, u, y, r, spring, wide, depth, mat = 'trim') {
    const s = arch(r, spring, wide);
    s.holes.push(new THREE.Path(kit.roundHead(r, spring).getPoints(8)));
    put(mat, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled:false, curveSegments:8 }), u, y, 0);
  }
  function window_(put, u, y, r, spring) {
    put('glass', new THREE.ShapeGeometry(kit.roundHead(r, spring), 8), u, y, .03);
    frame(put, u, y, r, spring, .2, .26);
    put.box('trim', u, y, .08, .08, spring + r, .08);
    for (let h = 1; h < spring; h += 1.1) put.box('trim', u, y + h, .08, r * 2, .07, .07);
    put.box('trim', u, y - .22, .2, r * 2 + .7, .24, .44);
  }
  function rose(put, y, r) {
    put('glass', new THREE.CircleGeometry(r, 24), 0, y, .03);
    put('trim', new THREE.TorusGeometry(r, .17, 6, 28), 0, y, .1);
    put('trim', new THREE.TorusGeometry(r * .3, .08, 5, 14), 0, y, .08);
    for (let i = 0; i < 4; i++) put('trim', new THREE.BoxGeometry(r * 2, .1, .1).rotateZ(i * PI / 4), 0, y, .08);
  }
  const tri = (half, rise) => new THREE.Shape([[-half, 0], [half, 0], [0, rise]].map(p => new THREE.Vector2(...p)));
  // 兩坡屋頂和厚簷口，脊線沿本身的 Z 方向
  function roof(x, z, yaw, half, length) {
    const put = face(x, z, yaw), e = half + .7, slope = atan2(RISE, half), run = hypot(half, RISE) + .7 / Math.cos(slope);
    for (const s of [1, -1]) put('roof', new THREE.BoxGeometry(run, .28, length).translate(-run / 2, 0, 0).rotateZ(s > 0 ? -slope : slope).translate(0, 0, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(s > 0 ? e : 0, s > 0 ? WALL - .7 * RISE / half : WALL + RISE, 0)), 0, .16, 0);
    put('roof', new THREE.CylinderGeometry(.26, .26, length, 6).rotateX(PI / 2), 0, WALL + RISE + .16, 0);
  }
  // 山牆端：三角牆、壓頂石和尖頂飾
  function gable(put, half) {
    put('wall', new THREE.ExtrudeGeometry(tri(half, RISE), { depth:.5, bevelEnabled:false }), 0, WALL, -.5);
    const l = hypot(half + .8, RISE + .7), a = atan2(RISE + .7, half + .8);
    for (const s of [1, -1]) put('trim', new THREE.BoxGeometry(l, .42, .8).rotateZ(-s * a), s * (half + .8) / 2, WALL + (RISE + .7) / 2 - .1, -.2);
    for (const s of [1, -1]) put.box('trim', s * (half + .55), WALL - .55, -.2, .9, .8, .9);
    put.box('trim', 0, WALL + RISE + .4, -.2, .7, .5, .8);
    put('brass', new THREE.SphereGeometry(.3, 10, 6), 0, WALL + RISE + 1.25, -.2);
    put('brass', new THREE.ConeGeometry(.12, 1.1, 6), 0, WALL + RISE + 1.95, -.2);
  }
  function buttress(put, u) {
    put.box('base', u, 0, .5, 1, 1.4, 1.3); put.box('trim', u, 1.4, .4, .8, 4.2, 1);
    put('trim', new THREE.BoxGeometry(.9, .24, 1.35).rotateX(.6), u, 5.75, .42);
    put.box('trim', u, 5.6, .16, .7, 2, .5);
  }
  const strip = (put, w, u = 0) => { put.box('base', u, 0, .1, w, 1.2, .3); put.box('trim', u, 1.2, .08, w, .18, .4); put.box('trim', u, WALL - .5, .1, w, .5, .36); };

  // ---- 牆身
  set.box(M.wall, 0, WALL / 2, 0, EAST - WEST, WALL, HALF * 2); set.box(M.wall, CROSS, WALL / 2, 0, WING * 2, WALL, ARM * 2);
  roof(0, 0, PI / 2, HALF, EAST - WEST - .6); roof(CROSS, 0, 0, WING, ARM * 2 - .6);
  // ---- 中殿兩側：五格長窗和扶壁
  for (const s of [1, -1]) {
    const put = face(0, s * HALF, s > 0 ? 0 : PI), g = x => x * s, length = CROSS - WING - WEST;
    strip(put, length, g(WEST + length / 2)); strip(put, EAST - CROSS - WING, g((EAST + CROSS + WING) / 2));
    for (let i = 0; i < 5; i++) window_(put, g(WEST + 2.7 + i * 4.45), 2.7, .75, 3.6);
    for (let i = 0; i < 5; i++) buttress(put, g(WEST + .5 + i * 4.45));
    window_(put, g(16.5), 2.7, .75, 3.6);
    // ---- 橫翼：山牆、玫瑰窗和側窗
    const end = face(CROSS, s * ARM, s > 0 ? 0 : PI);
    strip(end, WING * 2); gable(end, WING); rose(end, 9.1, 1.5);
    for (const u of [-2, 2]) window_(end, u, 2.6, .7, 3);
    for (const u of [-WING + .4, WING - .4]) buttress(end, u);
    for (const q of [1, -1]) { const side = face(CROSS + q * WING, s * (ARM + HALF) / 2, q * PI / 2); strip(side, ARM - HALF); window_(side, 0, 2.7, .75, 3.6); }
  }
  // ---- 西面正門
  const front = face(WEST, 0, -PI / 2);
  gable(front, HALF); rose(front, 9.4, 1.9);
  for (const s of [1, -1]) { strip(front, 3.1, s * 4.45); buttress(front, s * (HALF - .45)); window_(front, s * 3.95, 2.8, .5, 2.6); }
  for (const [i, wide, depth] of [[0, .95, .5], [1, .55, .95], [2, .22, 1.35]]) frame(front, 0, .3, 1.55 + i * .22, 2.7, wide, depth, i % 2 ? 'base' : 'trim');
  front('wood', new THREE.ShapeGeometry(kit.roundHead(1.6, 2.7), 10), 0, .3, .06);
  for (const s of [1, -1]) {
    for (let i = 0; i < 3; i++) front.box('wood', s * (.4 + i * .42), .35, .1, .36, 3.1, .07);
    for (const y of [.9, 2.4]) front.box('brass', s * .75, y, .15, 1.2, .1, .04);
    front('brass', new THREE.TorusGeometry(.12, .025, 5, 12), s * .2, 1.6, .18);
  }
  for (let i = 0; i < 2; i++) front.box('trim', 0, 0, .9 - i * .25, 5.6 - i * .7, .16 + i * .16, 2.4 - i * .7);
  // ---- 東端半圓後殿
  set.add(M.wall, kit.faceted(new THREE.CylinderGeometry(4.4, 4.4, 7.2, 12, 1, false, 0, PI)), EAST, 3.6, 0);
  set.add(M.base, kit.faceted(new THREE.CylinderGeometry(4.65, 4.65, 1.2, 12, 1, false, 0, PI)), EAST, .6, 0);
  set.add(M.trim, kit.faceted(new THREE.CylinderGeometry(4.75, 4.6, .5, 12, 1, false, 0, PI)), EAST, 7.1, 0);
  set.add(M.roof, kit.faceted(new THREE.ConeGeometry(5, 3.4, 12, 1, false, 0, PI)), EAST, 9.05, 0);
  for (const a of [PI / 4, PI / 2, PI * 3 / 4]) window_(face(EAST + Math.sin(a) * 4.27, Math.cos(a) * 4.27, a), 0, 2.4, .55, 2.6);
  const end = face(EAST, 0, PI / 2);
  gable(end, HALF);
  // ---- 鐘塔，邊長 7 公尺，塔身高 26 公尺，連尖頂 38 公尺
  const T = 3.5, H = 26;
  set.box(M.wall, CROSS, H / 2 - 2.6, 0, T * 2, H - 5.2, T * 2);
  for (let k = 0; k < 4; k++) {
    const put = face(CROSS + Math.sin(k * PI / 2) * T, Math.cos(k * PI / 2) * T, k * PI / 2);
    for (const s of [1, -1]) put.box('trim', s * (T - .3), 11, .02, .8, H - 11, .3);
    put.box('trim', 0, 15.4, .12, T * 2 + .5, .34, .5); put.box('trim', 0, 20.3, .16, T * 2 + .6, .5, .6);
    window_(put, 0, 16.4, .5, 1.9);
    // 鐘室：每面兩個拱洞
    const s = new THREE.Shape([[-T, 0], [T, 0], [T, 5.2], [-T, 5.2]].map(p => new THREE.Vector2(...p)));
    for (const x of [-1.45, 1.45]) s.holes.push(new THREE.Path(kit.roundHead(.95, 2.6).getPoints(8).map(p => p.add(new THREE.Vector2(x, .5)))));
    put('wall', new THREE.ExtrudeGeometry(s, { depth:.6, bevelEnabled:false }), 0, H - 5.2, -.6);
    for (const x of [-1.45, 1.45]) frame(put, x, H - 4.7, .95, 2.6, .18, .14);
    put.box('trim', 0, H, .1, T * 2 + 1.1, .5, 1.1);
  }
  set.box(M.wall, CROSS, H + .2, 0, T * 2, .4, T * 2);
  set.add(M.brass, new THREE.LatheGeometry([[.08, 1.9], [.5, 1.8], [.72, 1.2], [.85, .5], [1.15, 0]].map(p => new THREE.Vector2(...p)), 16), CROSS, H - 4, 0);
  set.add(M.roof, kit.turned([[5.5, 0], [4.7, .7], [3.4, 3.2], [1.6, 7.6], [.02, 11.4]], 4), CROSS, H + .5, 0, 0, PI / 4);
  set.add(M.brass, new THREE.SphereGeometry(.34, 10, 8), CROSS, H + 12, 0); set.add(M.brass, new THREE.ConeGeometry(.12, 1.5, 6), CROSS, H + 13, 0);

  const group = set.finish('church');
  group.position.set(kit.town.church[0], 0, kit.town.church[1]);
  return group;
}
