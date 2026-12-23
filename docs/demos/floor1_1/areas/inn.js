// 旅館「床與酒杯」。佔北門大路西側近水池花園的一棟，正門向東，對著大路。
// 局部座標：+X 向東為正面，+Z 向南，原點在佔地中心。樓下為酒館，樓上有過道和一間客房。
import * as THREE from 'three';
import { CLOTH, GLAZE, METAL, PAINT, PLANK, PLASTER, STONE, TILE, WOOD, flame, innSkin, maker } from './inn-kit.js?v=5';

const FLOOR = .12, UP = 3.2, CEIL = 2.95, TOP = 5.75;
const OAK = '#8a6440', DARK = '#54391f', PALE = '#b58c5a', IRON = '#3f464c', BRASS = '#c1934a', CREAM = '#eadbbb', ROCK = '#a89a82';
// 開口：[中心, 寬, 底, 頂]
const DOOR = [.2, 1.7, 0, 2.55];
const EAST = [[-2.65, 1.1, 1, 2.3], DOOR, [2.8, 1.1, 1, 2.3]], EAST2 = [[-1.8, 1.5, 4.05, 5.35], [1.7, 1, 4.05, 5.35]];
const SOUTH = [[-3.9, 1.3, 1, 2.3], [4.35, 1, 1, 2.3]], SOUTH2 = [[-3.9, 1, 4.05, 5.35], [.7, 1, 4.05, 5.35], [4.3, 1, 4.05, 5.35]];
const NORTH = [[4.3, 1.1, 1, 2.3]], NORTH2 = [[-3.2, 1, 4.05, 5.35], [1, 1, 4.05, 5.35], [3.9, 1, 4.05, 5.35]];

export function buildInn(kit, v, limestone) {
  const { w, d, h:EAVE, rise:RISE } = v, X = w / 2, Z = d / 2, ix = X - .4, iz = Z - .4, slope = Math.hypot(1, RISE / Z);
  const group = new THREE.Group(), inner = new THREE.Group();
  group.name = 'inn'; group.position.set(v.x, 0, v.z); group.rotation.y = -v.a;
  const lights = [];
  for (const [list, x, z] of [[[...EAST, ...EAST2], X, null], [[...SOUTH, ...SOUTH2], null, Z], [[...NORTH, ...NORTH2], null, -Z]]) for (const [u, wide, a, b] of list) if (!(z === -Z && u === -3.2)) lights.push([x ?? u, (a + b) / 2, z ?? u, wide > 1.6 ? .75 : .52]);
  const skin = innSkin(kit, limestone, lights), solids = [];
  const world = (x, z) => [v.x + x * v.c - z * v.s, v.z + x * v.s + z * v.c];
  const block = (x, z, bw, bd, y0, y1, ry = 0) => { const [a, b] = world(x, z); solids.push({ kind:'box', x:a, z:b, w:bw, d:bd, turn:-v.a + ry, y0, y1 }); };

  // ================ 外觀
  const o = maker(false), shade = maker(false);
  const outer = '#e4cc9c', white = '#efe8d8';
  function shell(m, t, off, lowTone, highTone, y0, y1, y2) {
    const a = X - off, b = Z - off;
    m.wall('z', a, -b, b, y0, y1, t, EAST, lowTone); m.wall('z', a, -b, b, y1, y2, t, EAST2, highTone);
    m.wall('z', -a, -b, b, y0, y1, t, [], lowTone); m.wall('z', -a, -b, b, y1, y2, t, [], highTone);
    for (const [s, list, list2] of [[1, SOUTH, SOUTH2], [-1, NORTH, NORTH2]]) { m.wall('x', s * b, -a, a, y0, y1, t, list, lowTone); m.wall('x', s * b, -a, a, y1, y2, t, list2, highTone); }
  }
  shell(o, .22, .11, outer, white, -.15, 3.02, EAVE);
  // 石基座、轉角石
  for (const s of [1, -1]) {
    o.wall('x', s * (Z + .02), -X - .06, X + .06, -.15, .86, .14, [], ROCK, { surf:STONE });
    o.wall('x', s * (Z + .03), -X - .1, X + .1, .86, .94, .2, [], '#c7b99e', { surf:STONE });
    for (const x of [1, -1]) for (let i = 0; i < 6; i++) { const l = i % 2; o.box(x * (X - .13 + .0), 1.11 + i * .34, s * (Z - (l ? .2 : .13)), l ? .32 : .48, .31, l ? .5 : .32, ['#b8a98e', '#c6b89d', '#a99a80'][i % 3], { surf:STONE }); }
  }
  const step = DOOR[1] / 2;
  for (const [a, b] of [[-Z, DOOR[0] - step], [DOOR[0] + step, Z]]) { o.box(X + .02, .355, (a + b) / 2, .14, 1.01, b - a, ROCK, { surf:STONE }); o.box(X + .03, .9, (a + b) / 2, .2, .08, b - a, '#c7b99e', { surf:STONE }); }
  o.box(-X - .02, .355, 0, .14, 1.01, d, ROCK, { surf:STONE });
  // 樓上木構架：樑、柱、斜撐
  for (const s of [1, -1]) {
    o.beam(0, 3.06, s * (Z + .03), w + .3, .24, .2, DARK); o.beam(0, EAVE - .1, s * (Z + .02), w + .1, .2, .16, DARK); o.beam(0, 3.93, s * (Z + .02), w, .13, .1, OAK);
    o.beam(s * (X + .03), 3.06, 0, .2, .24, d + .3, DARK); o.beam(s * (X + .02), EAVE - .06, 0, .16, .22, d + .1, DARK); o.beam(s * (X + .02), 3.93, 0, .1, .13, d, OAK);
    for (let i = 0; i < 15; i++) o.box(-5.6 + i * .8, 2.86, s * (Z + .1), .13, .16, .34, DARK);
  }
  for (const s of [1, -1]) for (const x of [-X + .06, -2.5, -1.2, 2.5, X - .06]) o.beam(x, 4.5, s * (Z + .02), .17, 2.7, .1, DARK);
  o.fine(() => { for (const s of [1, -1]) for (const [x, k] of [[-4.95, 1], [5.1, -1], [-1.85, 1], [2.05 + .8, 1]]) if (!(k === 1 && x > 2)) o.beam(x, 3.5, s * (Z + .02), .1, .95, .09, OAK, { rz:k * .75 });
  for (const z of [-Z + .06, -2.75, -.85, .95, 2.45, Z - .06]) o.beam(X + .02, 4.5, z, .1, 2.7, .17, DARK);
  for (const [z, k] of [[.05, 1], [.05, -1], [3.45, 1], [-3.6, -1]]) o.beam(X + .025, 4.9, z, .09, 1.75, .12, OAK, { rx:k * .43 }); });
  // 山牆
  for (const s of [1, -1]) {
    const tri = new THREE.Shape([[-Z, 0], [Z, 0], [0, RISE]].map(p => new THREE.Vector2(...p)));
    o.add(new THREE.ExtrudeGeometry(tri, { depth:.22, bevelEnabled:false }).rotateY(Math.PI / 2), white, { surf:PLASTER, x:s > 0 ? X - .22 : -X, y:EAVE });
    o.beam(s * (X + .02), EAVE + 1.1, 0, .1, 2, .18, DARK); o.beam(s * (X + .02), EAVE + 1.15, 0, .1, .16, 4.6, DARK);
    for (const k of [1, -1]) o.beam(s * (X + .02), EAVE + .62, k * 1.15, .09, 1.35, .13, OAK, { rx:k * .7 });
    for (const k of [1, -1]) { o.box(s * (X + .06), EAVE + 1.62, k * .34, .08, .52, .3, '#4f7466'); }
  }
  // 屋頂：瓦面、簷口、椽、脊瓦
  const ex = .5, ez = .5, th = .15, low = EAVE - ez * RISE / Z, high = EAVE + RISE;
  for (const s of [1, -1]) {
    const n = (Z + ez) * slope, a = [-X - ex, low + th, s * (Z + ez)], b = [X + ex, low + th, s * (Z + ez)], c = [X + ex, high + th, 0], e = [-X - ex, high + th, 0], uv = [[a[0], 0], [b[0], 0], [b[0], n], [a[0], n]];
    const face = (p, hex, more) => s > 0 ? o.quad(...p, hex, more) : o.quad(p[1], p[0], p[3], p[2], hex, { ...more, uv:more.uv && [more.uv[1], more.uv[0], more.uv[3], more.uv[2]] });
    face([a, b, c, e], '#c2552b', { surf:TILE, uv });
    const down = p => [p[0], p[1] - th, p[2]];
    face([down(b), down(a), down(e), down(c)], DARK, { surf:WOOD });
    face([down(a), down(b), b, a], '#a5482a', {});
    o.fine(() => { for (let i = 0; i < 44; i++) { const x = -X - ex + .13 + i * .286; if (x < X + ex) o.add(new THREE.CylinderGeometry(.115, .125, .2, 7, 1, false, 0, Math.PI), ['#c9602f', '#b54d28', '#d0693a'][i % 3], { rx:Math.PI / 2 - s * .54, ry:0, rz:0, x, y:low + th - .01, z:s * (Z + ez - .05), along:1 }); }
    for (let i = 0; i < 16; i++) o.beam(-X - .1 + i * .795, low + .10, s * (Z + .22), .11, .13, .62, DARK, { rx:s * Math.atan(RISE / Z) }); });
    for (const x of [1, -1]) o.beam(x * (X + ex - .04), (low + high) / 2 + .01, s * (Z + ez) / 2, .09, .24, n, OAK, { rx:s * Math.atan(RISE / Z) });
  }
  for (let i = 0; i < 26; i++) o.add(new THREE.CylinderGeometry(.17, .2, .52, 8), i % 3 ? '#b9512c' : '#cd6636', { rz:Math.PI / 2, x:-X - ex + .25 + i * .487, y:high + th - .02 });
  // 煙囪
  o.box(-X + .62, 7.4, 0, 1, 4.6, 1.5, '#b3a489', { surf:STONE }); o.box(-X + .62, 9.72, 0, 1.24, .2, 1.74, '#c9bca2', { surf:STONE });
  for (const z of [-.4, .4]) o.lathe(-X + .62, 9.8, z, [[.21, 0], [.17, .42], [.2, .46], [.14, .47], [.12, .2]], '#b9603a', 10);
  // 窗：外框、窗櫺、窗台、花槽和百葉
  function casement(axis, off, s, [u, wide, a, b], upper) {
    const turn = axis === 'z' ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI, hi = b - a, wood = '#6d4a2e';
    o.group(axis === 'z' ? s * off : u, a, axis === 'z' ? u : s * off, turn, () => {
      for (const k of [1, -1]) o.box(k * (wide / 2 - .04), hi / 2, -.16, .08, hi, .1, wood);
      for (const y of [.04, hi - .04]) o.box(0, y, -.16, wide, .08, .1, wood);
      o.box(0, hi / 2, -.16, .06, hi, .08, wood); o.box(0, hi * .66, -.16, wide, .045, .07, wood);
      if (upper) for (let i = 1; i < 4; i++) o.box(0, hi * i / 4 + (i > 2 ? .03 : 0), -.16, wide, .018, .03, IRON, { surf:METAL });
      o.box(0, -.07, .04, wide + .26, .12, .3, upper ? OAK : '#cbbda2', { surf:upper ? WOOD : STONE });
      o.box(0, hi + .1, .02, wide + .3, .2, .12, upper ? DARK : '#cbbda2', { surf:upper ? WOOD : STONE });
      if (!upper) for (const k of [1, -1]) o.box(k * (wide / 2 + .1), hi / 2, .01, .2, hi, .1, '#cbbda2', { surf:STONE });
      const leaf = wide * .48;
      if (upper) for (const k of [1, -1]) {
        o.box(k * (wide / 2 + leaf / 2 + .05), hi / 2, .06, leaf, hi, .045, '#4f7466', { along:1 });
        for (const y of [.14, hi - .14]) o.box(k * (wide / 2 + leaf / 2 + .05), y, .09, leaf * .92, .08, .03, '#456759');
      }
      if (upper || axis === 'x') {
        o.box(0, -.2, .26, wide * .96, .2, .24, '#8a5a38');
        for (let i = 0; i < 22; i++) { const x = (i / 21 - .5) * wide * .88, r = Math.sin(i * 12.98 + u * 7) * .5 + .5; o.add(new THREE.IcosahedronGeometry(.075 + r * .04, 0), ['#4d8a3c', '#5f9a46', '#74a84f'][i % 3], { x, y:-.06 + r * .1, z:.22 + (i % 3) * .05, rx:i, ry:i * 2 }); if (i % 2) o.add(new THREE.IcosahedronGeometry(.048, 0), ['#d8455a', '#f0c24c', '#f4ede2'][i % 5 % 3], { x:x + .02, y:.06 + r * .09, z:.28, ry:i }); }
      }
    });
    // 遠處或室內隱藏時，用一片暗色封住開口；夜裡透出燈光
    shade.group(axis === 'z' ? s * off : u, a, axis === 'z' ? u : s * off, turn, () => shade.quad([-wide / 2, 0, -.24], [wide / 2, 0, -.24], [wide / 2, hi, -.24], [-wide / 2, hi, -.24], '#2a2219', {}));
  }
  o.fine(() => {
  for (const e of EAST) if (e !== DOOR) casement('z', X, 1, e, false);
  for (const e of EAST2) casement('z', X, 1, e, true);
  for (const [s, list, list2] of [[1, SOUTH, SOUTH2], [-1, NORTH, NORTH2]]) { for (const e of list) casement('x', Z, s, e, false); for (const e of list2) casement('x', Z, s, e, true); }
  o.box(-3.2, 4.7, -Z + .3, 1.1, 1.4, .03, '#5d4a34', { surf:CLOTH });   // 另一間客房，窗簾拉上
  });
  shade.group(X, 0, DOOR[0], Math.PI / 2, () => shade.quad([-step, 0, -.3], [step, 0, -.3], [step, 2.55, -.3], [-step, 2.55, -.3], '#2b2017', {}));
  // 以下到室內之前都是細節
  o.fine(() => {
  // 正門：石框、門額、門階、雨篷和兩扇敞開的門
  for (const s of [1, -1]) { for (let i = 0; i < 6; i++) o.box(X + .03, .22 + i * .43, DOOR[0] + s * (step + .13 + (i % 2) * .05), .2, .41, .26 + (i % 2) * .1, ['#c9bca2', '#bbad92', '#d3c7ae'][i % 3], { surf:STONE }); }
  o.box(X + .04, 2.7, DOOR[0], .26, .32, DOOR[1] + .8, '#8a6440'); o.box(X - .2, 2.56, DOOR[0], .4, .04, DOOR[1], DARK);
  o.box(X + .12, .05, DOOR[0], .75, .14, 2.3, '#bfb29a', { surf:STONE });
  for (const s of [1, -1]) o.group(ix - .02, FLOOR, DOOR[0] + s * (step - .05), 0, () => {
    for (let i = 0; i < 4; i++) o.box(-.1 - i * .2, 1.2, 0, .192, 2.36, .06, ['#466f63', '#4d786b', '#426a5e', '#4a7467'][i], { along:1 });
    for (const y of [.35, 2]) { o.box(-.42, y, -s * .045, .76, .07, .02, IRON, { surf:METAL }); o.box(-.42, y - .09, s * .04, .78, .13, .04, '#3d6156'); }
    o.add(new THREE.TorusGeometry(.07, .014, 6, 12), BRASS, { surf:METAL, x:-.72, y:1.08, z:-s * .06 });
  });
  // 招牌：床和酒杯
  const sz = -1.62, sy = 2.62;
  o.beam(X + .46, sy + .62, sz, .92, .06, .06, IRON, { surf:METAL }); o.beam(X + .28, sy + .4, sz, .05, .62, .05, IRON, { surf:METAL, rz:-.85 }); o.box(X + .04, sy + .45, sz, .05, .6, .14, IRON, { surf:METAL });
  for (const x of [.22, .74]) o.box(X + x, sy + .52, sz, .02, .18, .02, IRON, { surf:METAL });
  const board = new THREE.Shape([[-.42, -.34], [-.34, -.42], [.34, -.42], [.42, -.34], [.42, .3], [.3, .36], [0, .42], [-.3, .36], [-.42, .3]].map(p => new THREE.Vector2(...p)));
  o.add(new THREE.ExtrudeGeometry(board, { depth:.07, bevelEnabled:false }).translate(0, 0, -.035), '#7a4f2e', { surf:WOOD, x:X + .48, y:sy, z:sz });
  o.add(new THREE.ExtrudeGeometry(board, { depth:.09, bevelEnabled:false }).translate(0, 0, -.045).scale(.88, .88, 1), '#2f5a55', { x:X + .48, y:sy, z:sz });
  const gold = { surf:PAINT, glow:-.25 };
  for (const s of [1, -1]) o.group(X + .48, sy, sz + s * .055, s > 0 ? 0 : Math.PI, () => {
    o.box(-.02, -.15, 0, .5, .05, .02, '#e6b65a', gold); o.box(-.26, -.09, 0, .035, .28, .02, '#e6b65a', gold); o.box(.22, -.14, 0, .035, .16, .02, '#e6b65a', gold);
    o.box(-.17, -.09, 0, .12, .06, .02, '#fbf3dc', gold); o.box(.04, -.09, 0, .3, .07, .02, '#c8553d', gold);
    o.box(.06, .13, 0, .17, .2, .02, '#e6b65a', gold); o.box(.06, .25, 0, .2, .06, .025, '#fbf3dc', gold); o.add(new THREE.TorusGeometry(.055, .014, 5, 10), '#e6b65a', { ...gold, x:.17, y:.13 });
  });
  // 門旁兩盞燈
  });
  const lantern = (m, x, y, z, s, glow) => {
    m.drum(x, y, z, .075 * s, .2 * s, '#ffb868', 6, .095 * s, { glow, surf:PAINT }); m.drum(x, y + .2 * s, z, .14 * s, .11 * s, IRON, 6, .02, { surf:METAL }); m.drum(x, y - .04 * s, z, .06 * s, .045 * s, IRON, 6, .09 * s, { surf:METAL });
    for (let i = 0; i < 6; i++) m.box(x + Math.cos(i * 1.047) * .088 * s, y + .1 * s, z + Math.sin(i * 1.047) * .088 * s, .012, .21 * s, .012, IRON, { surf:METAL });
  };
  o.fine(() => { for (const s of [1, -1]) { const z = DOOR[0] + s * 1.42; o.box(X + .16, 2.33, z, .3, .04, .04, IRON, { surf:METAL }); o.box(X + .04, 2.2, z, .04, .32, .1, IRON, { surf:METAL }); lantern(o, X + .3, 2, z, 1, -3.4); kit.addLamp(...world(X + .35, z), { y:2.1, radius:8, power:.9 }); } });
  // 北側巷內的長凳、木桶
  const barrel = (m, x, y, z, r, h, ry = 0, lying = false) => {
    const profile = [[r * .8, -h / 2], [r * .95, -h * .25], [r, 0], [r * .95, h * .25], [r * .8, h / 2]], turn = lying ? { rx:Math.PI / 2 } : { ry };
    const spin = (g, hex, more) => m.group(x, y + (lying ? 0 : h / 2), z, lying ? ry : 0, () => m.add(g, hex, { along:1, ...turn, ...more }));
    spin(new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 14), '#9a6d42', { surf:WOOD, smooth:true });
    for (const s of [1, -1]) spin(new THREE.CylinderGeometry(r * .79, r * .79, .02, 14).translate(0, s * (h / 2 - .03), 0), '#815a35', { surf:WOOD });
    for (const k of [-.4, -.22, .22, .4]) { const q = r * (Math.abs(k) > .3 ? .885 : .968); spin(new THREE.CylinderGeometry(q, q, h * .055, 14, 1, true).translate(0, k * h, 0), IRON, { surf:METAL }); }
  };
  o.fine(() => { barrel(o, 2.6, .02, -Z - .42, .31, .86); barrel(o, 3.3, .02, -Z - .4, .29, .8);
  o.beam(-1.2, .47, -Z - .38, 1.8, .07, .36, OAK); for (const x of [-1.9, -.5]) o.box(x, .23, -Z - .38, .08, .44, .32, DARK); });
  block(2.95, -Z - .4, 1.4, .62, 0, .86); block(-1.2, -Z - .38, 1.8, .36, 0, .5);

  // ================ 室內
  const n = maker(true), plaster = '#dcc7a0';
  n.box(0, FLOOR / 2 - .02, 0, w - .42, FLOOR + .04, d - .42, '#9a7048', { surf:PLANK });
  n.box(ix + .2, FLOOR / 2 - .02, DOOR[0], .42, FLOOR + .04, DOOR[1], '#8d6742', { surf:PLANK });
  shell(n, .18, .31, plaster, '#e9dcc3', FLOOR, UP - .02, TOP + .05);
  // 樓板，樓梯上方留空
  const hole = [-1.8, 3.2, 2.8, iz], slab = (x0, x1, z0, z1) => { n.box((x0 + x1) / 2, UP - .04, (z0 + z1) / 2, x1 - x0, .08, z1 - z0, '#a57a50', { surf:PLANK }); n.box((x0 + x1) / 2, UP - .165, (z0 + z1) / 2, x1 - x0, .17, z1 - z0, '#c9b48e', { surf:PLASTER }); block((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, CEIL, UP); };
  slab(-ix, ix, -iz, hole[2]); slab(-ix, hole[0], hole[2], iz); slab(hole[1], ix, hole[2], iz);
  for (let i = 0; i < 8; i++) { const x = -4.7 + i * 1.35, cut = x > hole[0] && x < hole[1]; n.beam(x, CEIL - .1, (cut ? hole[2] - iz : 0) / 2, .17, .2, cut ? hole[2] + iz : iz * 2, DARK); }
  n.beam(0, CEIL - .17, hole[2] - .02, ix * 2, .28, .2, '#4a321b'); n.beam(0, CEIL - .16, -1.05, ix * 2, .26, .2, '#4a321b');
  for (const x of hole.slice(0, 2)) { n.beam(x, (CEIL + FLOOR) / 2, hole[2], .19, CEIL - FLOOR, .19, DARK); n.box(x, FLOOR + .1, hole[2], .27, .2, .27, ROCK, { surf:STONE }); block(x, hole[2], .22, .22, 0, CEIL); }
  block(0, 0, ix * 2, iz * 2, 0, FLOOR); block(ix + .3, DOOR[0], .8, DOOR[1], 0, FLOOR);
  // 牆裙
  const skirt = (axis, off, a, b) => axis === 'x' ? (n.box((a + b) / 2, .55, off, b - a, .86, .05, '#75512f', { along:1 }), n.box((a + b) / 2, 1, off, b - a, .06, .1, OAK)) : (n.box(off, .55, (a + b) / 2, .05, .86, b - a, '#75512f', { along:1 }), n.box(off, 1, (a + b) / 2, .1, .06, b - a, OAK));
  skirt('x', iz - .03, -ix, ix); skirt('x', -iz + .03, -ix, ix); skirt('z', ix - .03, -iz, DOOR[0] - step - .02); skirt('z', ix - .03, DOOR[0] + step + .02, iz); skirt('z', -ix + .03, -iz, -1.35); skirt('z', -ix + .03, 1.35, iz);

  // ---- 壁爐，正對大門
  const hx = -ix, fire = flame(kit);
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) n.box(hx + .36, FLOOR + .15 + i * .29, s * (1 + (i % 2) * .03), .74 + (i % 2) * .06, .28, .52 + (i % 2) * .08, ['#b0a188', '#9f9078', '#bdae95'][(i + (s > 0 ? 1 : 0)) % 3], { surf:STONE });
  n.box(hx + .05, FLOOR + .7, 0, .1, 1.4, 1.5, '#4a4038', { surf:STONE }); n.box(hx + .37, FLOOR + 1.56, 0, .8, .26, 2.6, '#a99a80', { surf:STONE });
  n.beam(hx + .42, FLOOR + 1.76, 0, .96, .16, 2.9, '#5f4024');
  n.add(new THREE.CylinderGeometry(.52, 1.18, 1.05, 4, 1).rotateY(Math.PI / 4).scale(.52, 1, 1.5), '#b7a88e', { surf:STONE, x:hx + .32, y:FLOOR + 2.36 });
  n.box(hx + .62, FLOOR + .05, 0, 1.4, .12, 2.7, '#93866f', { surf:STONE }); block(hx + .4, 0, .85, 2.6, 0, 2.9); 
  for (const s of [1, -1]) { n.box(hx + .5, FLOOR + .3, s * .42, .05, .36, .05, IRON, { surf:METAL }); n.box(hx + .38, FLOOR + .2, s * .42, .5, .04, .05, IRON, { surf:METAL }); }
  for (const [x, y, z, ry] of [[.3, .27, 0, .1], [.44, .27, .05, -.12], [.36, .41, 0, .28]]) n.add(new THREE.CylinderGeometry(.075, .09, .95, 8), '#3a2416', { surf:WOOD, rx:Math.PI / 2, ry, x:hx + x, y:FLOOR + y, z });
  for (let i = 0; i < 16; i++) n.add(new THREE.IcosahedronGeometry(.045 + (i % 4) * .014, 0), i % 3 ? '#ff5a1c' : '#3b2a22', { glow:i % 3 ? 2.6 : 0, x:hx + .2 + (i * .37 % 1) * .42, y:FLOOR + .13, z:-.45 + i * .06, ry:i });
  fire.put(hx + .37, FLOOR + .24, 0, 1.02, 1.05, [[Math.PI / 2, 0, 0, 1], [Math.PI / 2 + .55, .05, -.18, .78], [Math.PI / 2 - .6, .04, .2, .84], [.2, 0, 0, .62]]);
  n.lathe(hx + .4, FLOOR + 1.02, .02, [[.03, -.17], [.19, -.14], [.23, 0], [.19, .13], [.17, .15]], '#2f3337', 14, { surf:METAL }); n.box(hx + .4, FLOOR + 1.3, .02, .02, .32, .02, IRON, { surf:METAL });
  // 爐架上：盤、燭台、小船
  for (const [z, r, hex] of [[-1.1, .17, '#c9d4d2'], [-.72, .14, '#b9895a'], [1.12, .17, '#d9cfae']]) n.add(new THREE.CylinderGeometry(r, r * .7, .03, 18), hex, { surf:GLAZE, rz:-Math.PI / 2 + .22, x:hx + .24, y:FLOOR + 1.84 + r, z });
  const candle = (m, x, y, z, hi = .16) => { m.drum(x, y, z, .06, .02, BRASS, 10, .07, { surf:METAL }); m.drum(x, y + .02, z, .022, hi, '#f3e6c6', 8, .02); m.lathe(x, y + hi + .02, z, [[.004, 0], [.013, .025], [.008, .05], [.001, .075]], '#ffb050', 6, { glow:5 }); };
  candle(n, hx + .5, FLOOR + 1.84, -.35); candle(n, hx + .5, FLOOR + 1.84, .5, .22);
  n.add(new THREE.CylinderGeometry(.1, .05, .5, 8).scale(1, 1, .5), '#75512f', { surf:WOOD, rx:Math.PI / 2, x:hx + .42, y:FLOOR + 1.9, z:.02 }); n.box(hx + .42, FLOOR + 2.14, .02, .015, .4, .015, DARK); n.quad([hx + .42, FLOOR + 2, -.12], [hx + .42, FLOOR + 2, .18], [hx + .42, FLOOR + 2.32, .02], [hx + .42, FLOOR + 2.32, .01], '#efe6d0', { surf:CLOTH });
  // 爐前地毯和兩張扶手椅
  n.box(-3.55, FLOOR + .008, .1, 1.5, .016, 2.3, '#7e2f2c', { surf:CLOTH }); n.box(-3.55, FLOOR + .014, .1, 1.24, .012, 2.04, '#c49a55', { surf:CLOTH }); n.box(-3.55, FLOOR + .02, .1, 1.1, .01, 1.9, '#8d3a33', { surf:CLOTH });
  for (const s of [1, -1]) {
    n.group(-3.5, FLOOR, .1 + s * 1.42, s > 0 ? Math.PI + .55 : -.55, () => {
      n.box(0, .33, 0, .72, .2, .66, '#4c6a62', { surf:CLOTH }); n.box(0, .46, .04, .56, .12, .56, '#5d7d73', { surf:CLOTH }); n.box(0, .8, -.32, .74, .78, .14, '#4c6a62', { surf:CLOTH, rx:-.14 });
      for (const k of [1, -1]) { n.beam(k * .39, .62, .02, .1, .08, .7, OAK); for (const z of [-.28, .3]) n.beam(k * .36, .3, z, .07, .6, .07, OAK); }
    });
    block(-3.5, .1 + s * 1.42, .8, .8, 0, .75, .5 * s);
  }
  // ---- 吧台
  const bz = -2.12, b0 = -2.5, b1 = 2.7, bl = b1 - b0, bm = (b0 + b1) / 2;
  n.box(bm, FLOOR + .5, bz, bl, 1, .5, '#6d4828', { along:1 }); n.beam(bm, FLOOR + 1.05, bz + .06, bl + .16, .09, .78, '#9c6d3f'); n.box(b1 - .25, FLOOR + .5, -2.95, .5, 1, 1.2, '#6d4828', { along:1 });
  for (let i = 0; i < 7; i++) { const x = b0 + .38 + i * .74; n.box(x, FLOOR + .52, bz + .265, .56, .66, .03, '#845a35', { along:1 }); n.box(x, FLOOR + .52, bz + .285, .4, .5, .02, '#75502e', { along:1 }); }
  n.add(new THREE.CylinderGeometry(.025, .025, bl, 8), BRASS, { surf:METAL, rz:Math.PI / 2, x:bm, y:FLOOR + .2, z:bz + .42 });
  block(bm, bz + .04, bl, .72, 0, FLOOR + 1.1); block(b1 - .25, -2.95, .5, 1.2, 0, FLOOR + 1.05);
  for (let i = 0; i < 5; i++) { const x = b0 + .5 + i * 1.02 + (i % 2) * .08, z = bz + .84 + (i % 3) * .05; n.drum(x, FLOOR + .66, z, .185, .06, OAK, 14, .19, { surf:WOOD }); for (let k = 0; k < 4; k++) { const t = k * 1.571 + .5; n.beam(x + Math.cos(t) * .13, FLOOR + .33, z + Math.sin(t) * .13, .04, .68, .04, DARK, { rz:-Math.cos(t) * .1, rx:Math.sin(t) * .1 }); } n.add(new THREE.TorusGeometry(.14, .013, 5, 12), IRON, { surf:METAL, rx:Math.PI / 2, x, y:FLOOR + .26, z }); block(x, z, .34, .34, 0, FLOOR + .7); }
  // 酒架：瓶、杯、盤
  const sh = -iz + .2;
  for (const x of [b0 - .1, -.75, .95, b1 - .02]) n.beam(x, FLOOR + 1.25, sh, .08, 2.45, .4, DARK);
  for (const y of [.5, .95, 1.42, 1.86, 2.28]) n.box(bm, FLOOR + y, sh, bl, .05, .4, '#7d5633'); n.beam(bm, FLOOR + 2.5, sh + .03, bl + .2, .12, .5, OAK);
  const glassTone = ['#3f6b4a', '#7a3f2c', '#33596e', '#8c6a2b', '#5b2f3b', '#c9b98d'];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 27; i++) {
    const x = b0 + .1 + i * .19, y = FLOOR + [.525, .975, 1.445, 1.885][j], r = Math.abs(Math.sin(i * 78.2 + j * 37.7)), z = sh + .02 + (r - .5) * .12;
    if (Math.min(...[-.75, .95].map(q => Math.abs(q - x))) < .08 || r < .1 || x > b1 - .1) continue;
    const kind = (Math.floor(i / 5) + j * 2) % 4;
    if (kind < 2) n.lathe(x, y, z, [[.055, 0], [.06, .02], [.06, .17], [.022, .24], [.02, .31], [.027, .32]], glassTone[Math.floor(r * 53) % 6], 8, { surf:GLAZE });
    else if (kind === 2) { n.lathe(x, y, z, [[.055, 0], [.062, .06], [.055, .14], [.045, .14], [.045, .03]], '#c9a06a', 9, { surf:GLAZE }); n.add(new THREE.TorusGeometry(.035, .009, 4, 8), '#c9a06a', { surf:GLAZE, x:x + .07, y:y + .07, z }); }
    else n.add(new THREE.CylinderGeometry(.13, .09, .02, 14), ['#dcd3bc', '#a9bcc0', '#c98f63'][i % 3], { surf:GLAZE, rx:Math.PI / 2 - .2, x, y:y + .13, z:z - .02 });
  }
  // 酒桶架
  for (const [x, y] of [[-4.65, .46], [-3.7, .46], [-4.17, 1.2]]) { barrel(n, x, FLOOR + y, -iz + .5, .42, .86, 0, true); n.box(x, FLOOR + y - .16, -iz + .96, .05, .05, .12, BRASS, { surf:METAL }); }
  for (const z of [-iz + .24, -iz + .78]) n.beam(-4.17, FLOOR + .06, z, 2, .12, .12, DARK);
  block(-4.17, -iz + .5, 1.95, 1, 0, 1.75);
  // 吧台上：杯、麵包、帳簿、燭
  const mug = (m, x, y, z, hex = '#b98a55') => { m.lathe(x, y, z, [[.052, 0], [.058, .05], [.052, .125], [.043, .125], [.043, .1]], hex, 10, { surf:WOOD }); m.drum(x, y + .098, z, .043, .012, '#fbf1d8', 10); m.add(new THREE.TorusGeometry(.036, .009, 5, 9), hex, { x:x + .072, y:y + .065, z }); };
  const loaf = (m, x, y, z, s = 1, ry = 0) => m.add(new THREE.SphereGeometry(.13 * s, 12, 8), '#c4823f', { smooth:true, x, y:y + .06 * s, z, ry, surf:PAINT });
  const plate = (m, x, y, z, r = .13) => m.lathe(x, y, z, [[r * .55, 0], [r, .02], [r * .94, .026], [r * .5, .012], [.001, .012]], '#ddd2b8', 16, { surf:GLAZE });
  const by = FLOOR + 1.1;
  mug(n, -1.7, by, bz + .2); mug(n, -.2, by, bz + .25); mug(n, .15, by, bz + .12); candle(n, 1, by, bz); candle(n, -2.2, by, bz - .05); plate(n, 1.55, by, bz + .12, .17); loaf(n, 1.55, by + .02, bz + .12);
  n.box(2.45, by + .03, bz + .05, .34, .05, .26, '#8d3a33', { ry:.2, surf:CLOTH }); n.box(2.45, by + .062, bz + .05, .31, .02, .24, '#efe4c8', { ry:.2 });
  // ---- 餐桌
  const bowl = (m, x, y, z, hex) => { m.lathe(x, y, z, [[.05, 0], [.1, .05], [.115, .075], [.1, .07], [.05, .03]], '#a9774a', 14, { surf:WOOD }); m.drum(x, y + .05, z, .095, .01, hex, 14); };
  function longTable(x, z, ry) {
    n.group(x, FLOOR, z, ry, () => {
      for (let i = 0; i < 3; i++) n.beam(0, .76, (i - 1) * .27, 1.75, .07, .262, ['#9f7143', '#93683c', '#a87a4a'][i]);
      for (const s of [1, -1]) { n.beam(s * .66, .37, 0, .1, .72, .12, DARK); n.beam(s * .66, .06, 0, .11, .1, .74, DARK); n.beam(s * .66, .68, 0, .1, .09, .7, DARK); n.beam(0, .45, s * .66, 1.6, .06, .27, '#8d6339'); for (const k of [1, -1]) n.box(k * .62, .22, s * .66, .07, .43, .22, DARK); }
      n.beam(0, .24, 0, 1.4, .1, .07, DARK);
      candle(n, 0, .795, 0); n.box(.35, .81, .02, .4, .03, .24, '#c79a62'); loaf(n, .3, .825, .02, .85); n.box(.48, .85, .02, .08, .06, .12, '#e8c06a');
      for (const [a, b, t] of [[-.55, .2, '#a8542c'], [-.4, -.22, '#b98b3d'], [.6, -.2, '#a8542c']]) { plate(n, a, .797, b, .15); bowl(n, a, .81, b, t); n.box(a + .19, .803, b, .02, .008, .16, '#b9bec0', { surf:METAL }); }
      mug(n, -.2, .797, .24); mug(n, .72, .797, .16); mug(n, -.72, .797, -.05);
    });
    block(x, z, 1.75, .82, 0, FLOOR + .8, ry); for (const s of [1, -1]) block(x + Math.sin(ry) * s * .66, z + Math.cos(ry) * s * .66, 1.6, .27, 0, FLOOR + .48, ry);
  }
  longTable(1.35, 1.72, 0); 
  function roundTable(x, z) {
    n.drum(x, FLOOR + .72, z, .54, .06, '#99693c', 22, .54, { surf:WOOD, along:0 }); n.lathe(x, FLOOR, z, [[.3, 0], [.28, .06], [.08, .12], [.07, .4], [.11, .55], [.09, .72]], DARK, 10, { surf:WOOD });
    candle(n, x, FLOOR + .78, z); plate(n, x + .27, FLOOR + .782, z + .12); loaf(n, x + .27, FLOOR + .79, z + .12, .6); mug(n, x - .26, FLOOR + .782, z - .14); mug(n, x + .1, FLOOR + .782, z - .32); bowl(n, x - .16, FLOOR + .782, z + .28, '#8f3f2a');
    for (const t of [.6, 2.6, 4.5]) { const cx = x + Math.cos(t) * .82, cz = z + Math.sin(t) * .82; chair(cx, cz, Math.PI * 1.5 - t, FLOOR); }
    const [a, b] = world(x, z); solids.push({ kind:'drum', x:a, z:b, r:.54, y0:0, y1:FLOOR + .78 });
  }
  function chair(x, z, ry, y) {
    n.group(x, y, z, ry, () => { n.beam(0, .45, 0, .42, .05, .4, '#8d6339'); for (const k of [1, -1]) { n.beam(k * .17, .22, .16, .045, .44, .045, DARK); n.beam(k * .17, .46, -.17, .045, .92, .045, DARK); } for (const h of [.62, .84]) n.box(0, h, -.17, .32, .09, .025, '#8d6339'); });
    block(x, z, .42, .42, 0, y + .5, ry);
  }
  roundTable(-3.75, 3); roundTable(4.25, -1.75);
  // 牆上：告示、斗篷、畫、花環
  n.group(ix - .01, 0, 0, -Math.PI / 2, () => { for (let i = 0; i < 4; i++) { n.box(1.55 + i * .2, 1.92, .03, .04, .04, .1, BRASS, { surf:METAL }); } });
  const picture = (x, y, z, ry, pw, ph, a, b) => n.group(x, y, z, ry, () => { n.box(0, 0, .02, pw + .1, ph + .1, .04, '#a07a3d'); n.box(0, 0, .035, pw, ph, .03, a, { surf:CLOTH }); n.box(0, -ph * .22, .044, pw, ph * .55, .02, b, { surf:CLOTH }); n.box(pw * .18, .02, .05, pw * .12, ph * .35, .02, '#e9dcc0', { surf:CLOTH }); n.box(pw * .18, ph * .24, .05, pw * .2, ph * .1, .02, '#b9512c', { surf:CLOTH }); });
  picture(-ix + .01, 1.85, -2.05, Math.PI / 2, .6, .44, '#8fb4c4', '#5c7d48'); picture(-ix + .01, 1.85, 2.05, Math.PI / 2, .6, .44, '#d9b981', '#7a6a42');
  n.group(3.35, 1.72, -iz + .01, 0, () => { n.box(-.02, 0, .03, .72, .86, .05, '#8a6237'); n.box(-.02, 0, .058, .62, .76, .02, '#c7a673'); for (const [x, y, s, r] of [[-.17, .2, .17, .06], [.1, .22, .2, -.05], [-.12, -.08, .22, -.03], [.14, -.14, .18, .08]]) n.box(x, y, .075, s, s * 1.25, .008, '#f1e7cc', { rz:r, surf:PAINT }); });
  // 樓梯：16 級，向西上
  const S0 = 3.2, run = 5, count = 16, sw = iz - hole[2], zs = (iz + hole[2]) / 2;
  for (let i = 0; i < count; i++) {
    const x = S0 - (i + .5) * run / count, y = FLOOR + (i + 1) * (UP - FLOOR) / count;
    n.beam(x - .01, y - .025, zs, run / count + .05, .05, sw - .02, '#9c7045'); n.box(x + run / count / 2 - .01, y - .12, zs, .025, .16, sw - .04, '#75512f');
    if (y - .1 < 2.3) n.box(x, (y + FLOOR) / 2 - .03, hole[2] + .06, run / count, y - FLOOR - .05, .05, '#6d4a2c', { along:1 });
    if (y > .7) block(x, zs, run / count, sw, 0, y - .3);
    if (i % 2 === 0) n.beam(x, y + .42, hole[2] + .07, .045, .84, .045, OAK);
  }
  const tilt = Math.atan((UP - FLOOR) / run);
  n.beam(S0 - run / 2, FLOOR + (UP - FLOOR) / 2 + .93, hole[2] + .07, Math.hypot(run, UP - FLOOR), .08, .09, '#8a5f38', { rz:-tilt });
  n.beam(S0 - run / 2, FLOOR + (UP - FLOOR) / 2 - .06, hole[2] + .05, Math.hypot(run, UP - FLOOR), .26, .07, DARK, { rz:-tilt });
  { const [a, b] = world(S0 - run / 2, zs); solids.push({ kind:'ramp', x:a, z:b, w:sw, d:run, turn:Math.PI / 2 - v.a, y0:FLOOR, y1:UP }); }
  barrel(n, 2.75, FLOOR, 2.42, .2, .5);
  // 吊燈
  const hang = (x, y, z, ceil) => { n.box(x, (y + .3 + ceil) / 2, z, .015, ceil - y - .3, .015, IRON, { surf:METAL }); lantern(n, x, y, z, 1.25, 3.2); };
  hang(-.9, 2.15, .45, CEIL); hang(2, 2.15, .2, CEIL); hang(-1.4, 2.2, -2.9, CEIL); hang(1.4, 2.2, -2.9, CEIL); hang(-3.2, 5.05, 2, TOP); hang(3, 5.05, 1.6, TOP);

  // ---- 樓上
  n.box(0, TOP + .06, 0, ix * 2, .12, iz * 2, '#d9c7a3', { surf:PLASTER });
  for (let i = 0; i < 8; i++) n.beam(-4.7 + i * 1.35, TOP - .06, 0, .15, .18, iz * 2, DARK);
  const mid = .6, side = -.3, gd = [3.6, 1.2, UP, 5.3], cd = [-3.4, 1, UP, 5.25], part = (axis, off, a, b, open) => n.wall(axis, off, a, b, UP, TOP, .14, open, '#e2d3b4');
  part('x', mid, -ix, ix, [cd, gd]); part('z', side, -iz, mid, []);
  block(side, (mid - iz) / 2, .14, mid + iz, UP, TOP);
  for (const [a, b] of [[-ix, gd[0] - .6], [gd[0] + .6, ix]]) block((a + b) / 2, mid, b - a, .14, UP, TOP);
  for (const [u, wide, , top] of [cd, gd]) { for (const s of [1, -1]) n.beam(u + s * (wide / 2 + .04), (UP + top) / 2, mid, .12, top - UP, .24, DARK); n.beam(u, top + .06, mid, wide + .3, .14, .26, DARK); }
  for (let i = 0; i < 5; i++) n.box(cd[0] - .4 + i * .2, UP + 1.02, mid, .194, 2.04, .06, i % 2 ? '#7d5633' : '#875e38', { along:1 });
  n.add(new THREE.SphereGeometry(.035, 8, 6), BRASS, { surf:METAL, x:cd[0] + .38, y:UP + 1, z:mid + .07 });
  n.group(gd[0] + .58, UP, mid - .1, Math.PI / 2 + .12, () => { for (let i = 0; i < 5; i++) n.box(.12 + i * .22, 1.02, 0, .214, 2.04, .055, i % 2 ? '#7d5633' : '#875e38', { along:1 }); for (const y of [.4, 1.65]) n.box(.56, y, .035, 1, .1, .03, DARK); });
  // 欄杆圍住樓梯口
  const rail = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0), k = Math.round(l / .2); n.group((x0 + x1) / 2, UP, (z0 + z1) / 2, ry, () => { n.beam(0, .96, 0, l, .08, .1, '#8a5f38'); n.beam(0, .1, 0, l, .07, .07, DARK); for (let i = 0; i <= k; i++) n.beam((i / k - .5) * l, .52, 0, i % k ? .04 : .11, i % k ? .82 : 1.08, i % k ? .04 : .11, i % k ? OAK : DARK); }); block((x0 + x1) / 2, (z0 + z1) / 2, l, .1, UP, UP + 1, ry); };
  rail(hole[0], hole[2] - .06, hole[1] + .06, hole[2] - .06); rail(hole[1] + .06, hole[2] - .06, hole[1] + .06, iz);
  // 過道：長地毯、長凳、櫃、盆栽
  n.box(1.2, UP + .008, 1.7, 7.6, .016, 1, '#7e2f2c', { surf:CLOTH }); n.box(1.2, UP + .014, 1.7, 7.4, .012, .8, '#a4553c', { surf:CLOTH });
  n.beam(-4.6, UP + .46, iz - .24, 1.4, .07, .38, OAK); for (const x of [-5.1, -4.1]) n.box(x, UP + .22, iz - .24, .07, .44, .32, DARK); block(-4.6, iz - .24, 1.4, .4, UP, UP + .5);
  n.box(-ix + .3, UP + .5, 1.5, .5, 1, 1.1, '#75512f', { along:1 }); n.beam(-ix + .32, UP + 1.03, 1.5, .6, .06, 1.2, OAK); for (const z of [1.24, 1.76]) { n.box(-ix + .56, UP + .5, z, .03, .8, .46, '#8a6239', { along:1 }); n.add(new THREE.SphereGeometry(.022, 6, 5), BRASS, { surf:METAL, x:-ix + .59, y:UP + .55, z:z + (z < 1.5 ? .17 : -.17) }); }
  block(-ix + .3, 1.5, .6, 1.1, UP, UP + 1.05); candle(n, -ix + .3, UP + 1.06, 1.25); plate(n, -ix + .3, UP + 1.06, 1.75);
  const plant = (x, y, z) => { n.lathe(x, y, z, [[.12, 0], [.18, .3], [.2, .32], [.16, .32], [.15, .27]], '#b8683f', 12); n.drum(x, y + .25, z, .15, .02, '#4a3624', 10); for (let i = 0; i < 22; i++) { const t = i * 2.4, r = .06 + (i % 5) * .035; n.add(new THREE.OctahedronGeometry(.1, 0).scale(.5, 1.7, .22), ['#4d8a3c', '#629a48', '#3f7634'][i % 3], { x:x + Math.cos(t) * r, y:y + .42 + (i % 7) * .055, z:z + Math.sin(t) * r, ry:-t, rz:.55 }); } };
  plant(ix - .35, UP, 2.5); picture(-.6, UP + 1.45, mid + .08, 0, .8, .5, '#9ebfca', '#4f7a5a'); picture(1.5, UP + 1.45, mid + .08, 0, .6, .5, '#e0c08a', '#8a5a3c');
  // ---- 客房：床、床頭几、書桌、衣櫃、箱、地毯
  const bx = 1.05, bw = 1.5, bzz = -iz + 1.12;
  n.group(bx, UP, bzz, 0, () => {
    for (const x of [-bw / 2, bw / 2]) for (const z of [-1.04, 1.04]) { n.beam(x, z < 0 ? .72 : .5, z, .1, z < 0 ? 1.44 : 1, .1, DARK); n.add(new THREE.SphereGeometry(.07, 10, 8), OAK, { surf:WOOD, x, y:(z < 0 ? 1.44 : 1) + .05, z }); }
    n.box(0, .95, -1.04, bw - .1, .72, .06, '#8a5f38', { along:0 }); n.box(0, .55, 1.04, bw - .1, .5, .06, '#8a5f38'); for (const x of [1, -1]) n.beam(x * bw / 2, .34, 0, .07, .2, 2, OAK);
    const soft = (y, h, dd, z, hex, ww = bw - .08) => n.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-ww / 2 + .05, 0], [ww / 2 - .05, 0], [ww / 2, h * .4], [ww / 2 - .06, h], [-ww / 2 + .06, h], [-ww / 2, h * .4]].map(p => new THREE.Vector2(...p))), { depth:dd, bevelEnabled:false }), hex, { surf:CLOTH, y, z });
    soft(.4, .22, 1.98, -.99, '#efe7d5'); soft(.56, .12, 1.3, -.28, '#a8483a', bw + .1); soft(.64, .06, .34, -.36, '#f4ecda', bw + .11); soft(.67, .03, .3, .5, '#d9a94e', bw + .12);
    for (const x of [-.34, .34]) n.add(new THREE.SphereGeometry(.3, 14, 10).scale(1.05, .34, .62), '#f8f2e4', { surf:CLOTH, smooth:true, x, y:.71, z:-.7, rx:.18 });
  });
  block(bx, bzz, bw + .1, 2.2, UP, UP + .7);
  n.box(2.2, UP + .3, -iz + .3, .5, .6, .46, '#7d5633', { along:0 }); n.beam(2.2, UP + .62, -iz + .3, .58, .05, .54, OAK); n.box(2.2, UP + .4, -iz + .54, .38, .2, .02, '#8f673c'); candle(n, 2.12, UP + .645, -iz + .28, .14); n.box(2.32, UP + .67, -iz + .34, .16, .05, .22, '#3f5d6b', { surf:CLOTH, ry:.3 }); block(2.2, -iz + .3, .55, .5, UP, UP + .65);
  n.group(ix - .42, UP, -1.8, -Math.PI / 2, () => {
    n.beam(0, .75, 0, 1.35, .06, .62, '#9f7143'); for (const x of [-.6, .6]) for (const z of [-.24, .24]) n.beam(x, .37, z, .07, .74, .07, DARK); n.box(.3, .64, .02, .6, .16, .54, '#7d5633');
    n.box(-.1, .795, .04, .42, .025, .3, '#efe4c8', { ry:.12 }); n.box(-.1, .785, .04, .46, .02, .34, '#5b3a2a', { ry:.12, surf:CLOTH }); n.lathe(.35, .78, -.1, [[.04, 0], [.05, .05], [.02, .07], [.025, .08]], '#2d3b4a', 10, { surf:GLAZE }); n.box(.38, .93, -.09, .012, .26, .012, '#f4efe2', { rz:-.35 }); candle(n, -.5, .78, -.14); mug(n, .5, .78, .12, '#a9bcc0');
  });
  block(ix - .42, -1.8, .62, 1.35, UP, UP + .8); chair(ix - 1.05, -1.75, Math.PI / 2 + .3, UP);
  n.box(1.6, UP + 1, mid - .36, 1.2, 2, .54, '#6d4828', { along:1 }); n.beam(1.6, UP + 2.04, mid - .37, 1.34, .1, .66, OAK); for (const s of [1, -1]) { n.box(1.6 + s * .29, UP + 1.05, mid - .638, .52, 1.7, .03, '#845a35', { along:1 }); n.box(1.6 + s * .29, UP + 1.42, mid - .665, .36, .7, .02, '#75502e', { along:1 }); n.add(new THREE.SphereGeometry(.025, 8, 6), BRASS, { surf:METAL, x:1.6 + s * .07, y:UP + 1.05, z:mid - .68 }); } block(1.6, mid - .36, 1.2, .56, UP, UP + 2.1);
  n.box(bx, UP + .24, -iz + 2.55, 1, .4, .46, '#7a5230'); n.add(new THREE.CylinderGeometry(.23, .23, 1, 12, 1, false, 0, Math.PI), '#85592f', { surf:WOOD, rz:Math.PI / 2, x:bx, y:UP + .44, z:-iz + 2.55, rx:0 }); for (const x of [-.36, .36]) n.box(bx + x, UP + .26, -iz + 2.55, .05, .42, .49, IRON, { surf:METAL }); block(bx, -iz + 2.55, 1, .48, UP, UP + .62);
  n.box(3.2, UP + .008, -1.75, 1.9, .016, 2.2, '#3f5d6b', { surf:CLOTH }); n.box(3.2, UP + .014, -1.75, 1.66, .012, 1.96, '#d3b274', { surf:CLOTH }); n.box(3.2, UP + .02, -1.75, 1.5, .01, 1.8, '#4b6d7c', { surf:CLOTH });
  picture(side + .08, UP + 1.6, -1.1, Math.PI / 2, .5, .7, '#c8d6cf', '#6d8a58');
  // 窗簾
  const drape = (x, z, ry, wide, hex) => n.group(x, 4.02, z, ry, () => { n.add(new THREE.CylinderGeometry(.018, .018, wide + .7, 8), BRASS, { surf:METAL, rz:Math.PI / 2, y:1.5, z:.1 }); for (const s of [1, -1]) for (let i = 0; i < 6; i++) { const a = s * (wide / 2 + .3 - i * .075), b = a - s * .075, za = .08 + (i % 2) * .05, zb = .08 + ((i + 1) % 2) * .05, p = [[a, -.12, za], [b, -.12, zb], [b, 1.48, zb], [a, 1.48, za]]; n.quad(...(s > 0 ? [p[1], p[0], p[3], p[2]] : p), hex, { surf:CLOTH }); } });
  drape(ix, -1.8, -Math.PI / 2, 1.5, '#a8483a'); drape(1, -iz, 0, 1, '#a8483a'); drape(3.9, -iz, 0, 1, '#a8483a'); drape(ix, 1.7, -Math.PI / 2, 1, '#c79a50'); drape(4.3, iz, Math.PI, 1, '#c79a50'); drape(-3.9, iz, Math.PI, 1, '#c79a50');

  // 外牆的碰撞。門洞留空。
  block(-X + .2, 0, .4, d, 0, EAVE); for (const s of [1, -1]) block(0, s * (Z - .2), w, .4, 0, EAVE);
  block(X - .2, (-Z + DOOR[0] - step) / 2, .4, Z + DOOR[0] - step, 0, EAVE); block(X - .2, (Z + DOOR[0] + step) / 2, .4, Z - DOOR[0] - step, 0, EAVE); block(X - .2, DOOR[0], .4, DOOR[1], 2.55, EAVE);
  for (const s of [1, -1]) block(ix - .42, DOOR[0] + s * (step - .05), .82, .08, 0, 2.4);
  // 屋頂兩面斜坡可以站人，走過簷口便落到街上。煙囪擋人
  for (const s of [1, -1]) { const [a, b] = world(0, s * (Z + ez) / 2); solids.push({ kind:'ramp', x:a, z:b, w:w + 2 * ex, d:Z + ez, turn:-v.a + (s > 0 ? 0 : Math.PI), y0:low + th, y1:high + th }); }
  block(-X + .62, 0, 1.24, 1.74, high - 1.2, 9.82);
  // 樓上關着門的客房沒有出口，整間當作實體，飛進去也不會困住
  block((side - ix) / 2, (mid - iz) / 2, ix + side, iz + mid, UP, EAVE);

  // ================ 組合
  const facade = new THREE.Mesh(o.finish(), skin), inside = new THREE.Mesh(n.finish(), skin), blind = new THREE.Mesh(shade.finish(), skin), flames = fire.finish();
  facade.castShadow = facade.receiveShadow = inside.receiveShadow = blind.receiveShadow = true;
  facade.name = 'inn-outside'; inside.name = 'inn-inside'; blind.name = 'inn-shade'; flames.name = 'inn-fire';
  // 遮光片夜裡發亮
  const info = blind.geometry.attributes.aInfo, tone = blind.geometry.attributes.color;
  for (let i = 0; i < info.count; i++) info.setY(i, -(i >= info.count - 6 ? 3.5 : [6, 4, 8, 5][Math.floor(i / 6) % 4]));
  for (let i = 0; i < tone.count; i++) tone.setXYZ(i, .13, .043, .010);
  inner.add(inside, flames); inner.visible = false;
  group.add(facade, blind, inner);

  const at = (x, y, z, color, power, distance) => { const [a, b] = world(x, z); return { x:a, y, z:b, color, power, distance }; };
  const room = { name:'旅館', x:v.x, z:v.z, w:w - .9, d:d - .5, turn:-v.a, y0:0, y1:TOP + .3,
    lights:[at(-ix + 1.05, 1.15, .1, '#ff8a3c', 26, 11), at(.6, 2.25, -.9, '#ffb060', 15, 9), at(3, 4.95, 1.2, '#ffb466', 11, 8)] };
  let far = false;
  const FULL = room.lights.map(l => l.power);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), door = world(X, DOOR[0]);
  // dt、elapsed、eye（鎮座標）
  function update(elapsed, eye, detail) {
    const away = Math.hypot(eye.x - door[0], eye.z - door[1], eye.y - 2), near = away < 40 || kit.inside === room.name;
    const plain = away > 170 * detail;
    if (far !== plain) { far = plain; facade.geometry.setDrawRange(0, plain ? facade.geometry.userData.core : Infinity); }
    if (inner.visible !== near) { inner.visible = near; blind.visible = !near; }
    if (!near) return;
    const t = calm.matches ? 3 : elapsed;
    fire.clock.value = t;
    // 共用燈光會隨距離減弱。在看得見室內的範圍內補回，窗戶才不會忽然變暗。
    const dx = eye.x - v.x, dz = eye.z - v.z, gap = Math.hypot(Math.max(0, Math.abs(dx * v.c + dz * v.s) - room.w / 2), Math.max(0, Math.abs(dz * v.c - dx * v.s) - room.d / 2)), full = 1 / Math.max(.08, 1 - gap / 45);
    room.lights.forEach((l, i) => { l.power = FULL[i] * full; });
    room.lights[0].power *= (1 + .10 * Math.sin(t * 9.1) * Math.sin(t * 5.3) + .06 * Math.sin(t * 17.7));
  }
  return { group, solids, rooms:[room], update, facts:{ outside:o.triangles, inside:n.triangles } };
}
