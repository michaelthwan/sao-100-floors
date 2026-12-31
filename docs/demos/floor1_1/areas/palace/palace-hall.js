// 黑鐵宮大殿：門廳、八角圓頂大廳、三面弧龕，南端是生命之碑。座標以宮殿中心為原點，北為 Z 負向。
import * as THREE from 'three';
import { archLine, at, sculptor, side } from '../../shared/buildings/palace-tools.js';
import { palaceRooms } from './palace-rooms.js';
import { hallMaterial, shafts, INSIDE } from './palace-hall-skin.js';

const { sin, cos, tan, abs, hypot, atan2, PI } = Math;
export const FLOOR = 1.2;

export function buildHall(kit, group, Z, state, still) {
  const mat = hallMaterial(state), hex = c => new THREE.Color(c), solids = [];
  const tone = (color, rough, metal, kind) => ({ mat, color:hex(color), plates:true, make:[rough, metal, kind] });
  const S = sculptor({
    stone:tone('#8f9092', .62, 0, INSIDE.stone), blue:tone('#5d6a7c', .55, 0, INSIDE.stone), trim:tone('#c9c3b4', .5, 0, INSIDE.plain), pale:tone('#b7b6b0', .5, 0, INSIDE.plain),
    iron:tone('#42566f', .38, .45, INSIDE.iron), rib:tone('#33445a', .34, .5, INSIDE.plain), dark:tone('#1d2632', .36, .5, INSIDE.plain), shaft:tone('#2c3b50', .2, .25, INSIDE.plain),
    brass:tone('#d9a54e', .3, .8, INSIDE.plain), floor:tone('#465261', .2, 0, INSIDE.floor), stele:tone('#10151d', .12, 0, INSIDE.stele), glass:tone('#ffffff', 1, 0, INSIDE.window),
    flame:tone('#ff8a2c', 1, 0, INSIDE.flame), wax:tone('#e8dcc0', .6, 0, INSIDE.plain), carpet:tone('#7c1a22', .9, 0, INSIDE.carpet), red:tone('#7d1522', .9, 0, INSIDE.banner), navy:tone('#1d3158', .9, 0, INSIDE.banner),
  });
  const { box, lathe, sheet, hoop, wall, pen } = S, home = at(0, 0, 0);
  const on = (m, x, y, z, yaw = 0, pitch = 0) => m.clone().multiply(at(x, y, z, yaw, pitch));
  const solid = (x, z, w, d, turn = 0, y1 = 30, y0 = 0) => solids.push({ kind:'box', x, z:Z + z, w, d, turn, y0, y1 });
  const drum = (x, z, r, y1 = 30, y0 = 0) => solids.push({ kind:'drum', x, z:Z + z, r, y0, y1 });
  const place = (m, x, z) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(m); return [v.x, v.z]; };
  // 自動令四邊形朝向 target
  const ea = new THREE.Vector3(), eb = new THREE.Vector3(), ec = new THREE.Vector3();
  function facing(name, pts, uvs, target) {
    ea.set(...pts[1]).sub(ec.set(...pts[0])); eb.set(...pts[2]).sub(ec); ea.cross(eb);
    const away = ea.dot(eb.set(...target).sub(ec)) < 0;
    S.face(name, home, away ? [...pts].reverse() : pts, away ? [...uvs].reverse() : uvs);
  }
  const jitter = () => { pen.tag = (pen.tag * 7.13 + .2137) % 1; };

  // ---- 零件
  function flame(m, y, k) { jitter(); lathe('flame', m, (k < .5 ? [[.2, 0], [.34, .3], [.001, 1.35]] : [[.16, 0], [.36, .2], [.30, .45], [.15, .8], [.07, 1.1], [.001, 1.4]]).map(([r, h]) => [r * k, y + h * k]), { n:k < .5 ? 4 : 8, soft:true, round:true }); }
  function column(m, r, high, faces = 14) {
    box('dark', m, r * 2.9, .5, r * 2.9, 'fblrt'); box('trim', m, r * 2.6, .22, r * 2.6, 'fblrt', 0, .5);
    lathe('trim', m, [[r * 1.28, .72], [r * 1.34, .9], [r * 1.2, 1.08], [r * 1.08, 1.12], [r * 1.16, 1.3], [r, 1.42]], { n:faces, soft:true });
    lathe('shaft', m, [[r, 1.42], [r * 1.02, high * .4], [r * .88, high - r * 2.4]], { n:faces, soft:true, round:true });
    for (const y of [1.44, high - r * 2.75]) lathe('brass', m, [[r * .9, y], [r * 1.1, y + .06], [r * 1.1, y + .2], [r * .88, y + .26]], { n:faces, soft:true });
    lathe('trim', m, [[r * .9, high - r * 2.4], [r * .98, high - r * 1.8], [r * 1.5, high - r * .7], [r * 1.5, high - r * .5]], { n:faces, soft:true, round:true });
    box('trim', m, r * 3.1, r * .5, r * 3.1, 'fblru', 0, high - r * .5);
  }
  function banner(name, m, x, top, high, z, wide = 1.8) {
    pen.tag = high;
    const cols = 6, X = i => (i / cols - .5) * wide, U = i => (i / cols - .5) * 1.8, deep = i => z + .09 * sin(i * 2.1), end = i => high - .55 * abs(i / cols - .5) * 2;
    for (let i = 0; i < cols; i++) for (let j = 0; j < 3; j++) {
      const P = (a, b) => [x + X(a), top - end(a) * b / 3, deep(a)], Q = (a, b) => [U(a), end(a) * b / 3];
      S.face(name, m, [P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), P(i, j)], [Q(i, j + 1), Q(i + 1, j + 1), Q(i + 1, j), Q(i, j)]);
    }
    box('brass', m, wide + .4, .11, .11, 'fblrtu', x, top, z);
    pen.tag = .31;
  }
  function chandelier(x, y, z, radius, count, top, tiers = 1) {
    const m = at(x, y, z), ring = (r, h, n) => {
      lathe('dark', m, [[r - .11, h - .1], [r + .13, h - .1], [r + .13, h + .16], [r - .11, h + .16], [r - .11, h - .1]], { n:radius > 4 ? 40 : 20, soft:true });
      lathe('brass', m, [[r + .13, h], [r + .19, h + .02], [r + .19, h + .08], [r + .13, h + .1]], { n:radius > 4 ? 40 : 20, soft:true });
      for (let i = 0; i < n; i++) {
        const a = i / n * PI * 2, c = on(m, r * sin(a), h + .16, r * cos(a));
        lathe('brass', c, [[.05, 0], [.17, .12], [.17, .17], [.001, .17]], { n:6 }); lathe('wax', c, [[.075, .15], [.075, .55], [.001, .56]], { n:5 });
        flame(c, .55, .40);
      }
      for (let i = 0; i < 4; i++) { const a = i * PI / 4; box('dark', on(m, 0, h - .04, 0, a), r * 2, .12, .1, 'fbtu'); }
    };
    ring(radius, 0, count);
    if (tiers > 1) ring(radius * .58, radius * .42, Math.round(count * .6));
    const apexY = radius * 1.05 + .8;
    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2 + PI / 4, l = hypot(radius, apexY);
      box('dark', on(m, radius * sin(a), .1, radius * cos(a), a).multiply(at(0, 0, 0, 0, -atan2(radius, apexY))), .09, l, .09, 'fblr');
    }
    lathe('brass', m, [[.001, -.75], [.2, -.45], [.12, -.2], [.12, apexY], [.34, apexY + .1], [.2, apexY + .5], [.06, apexY + .8]], { n:8, soft:true });
    box('dark', m, .1, top - y - apexY - .6, .1, 'fblr', 0, apexY + .6);
  }
  function lantern(m, x, y, z) {
    box('dark', m, .12, .12, z, 'lrtu', x, y + 1.05, z / 2);
    const c = on(m, x, y, z);
    lathe('dark', c, [[.08, -.1], [.3, 0], [.3, .08]], { n:6 }); pen.tag = .4; lathe('flame', c, [[.17, .1], [.23, .68]].map(p => p), { n:6 }); lathe('brass', c, [[.36, .68], [.34, .78], [.08, 1.02], [.001, 1.1]], { n:6 });
  }

  // ---- 地面
  const flat = (name, x0, z0, x1, z1, y) => S.face(name, home, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]);
  flat('floor', -10, -52.9, 10, -29.8, FLOOR); flat('floor', -18, 30.1, 18, 31.25, FLOOR);
  lathe('floor', at(0, FLOOR, 0), [[32.6, 0], [.001, 0]], { n:8, from:PI / 8, to:PI * 2 + PI / 8 });
  for (const s of [1, -1]) lathe('floor', at(s * 32.5, FLOOR - .01, 0), [[16.6, 0], [.001, 0]], { n:18 });
  // 地毯由門口直達碑前
  const strip = (z0, z1, y) => S.face('carpet', home, [[-2, y, z1], [2, y, z1], [2, y, z0], [-2, y, z0]], [[-2, z1], [2, z1], [2, z0], [-2, z0]]);
  strip(-52.4, 30.8, FLOOR + .04);
  for (const s of [1, -1]) box('carpet', at(s * 2, FLOOR, -10.8), .01, .04, 83.2, s > 0 ? 'r' : 'l');

  // ---- 門廳：尖拱長廊
  const VAULT = 9.6, ends = [-52.3, -46.9, -41.5, -36.1, -30.7];
  const curve = archLine(10, VAULT, 7);
  for (let j = 0; j < 4; j++) {
    const z0 = ends[j], z1 = j === 3 ? -29.9 : ends[j + 1];
    let run = 0;
    for (let i = 1; i < curve.length; i++) {
      const [ax, ay] = curve[i - 1], [bx, by] = curve[i], l = hypot(bx - ax, by - ay);
      const upright = i === 1 || i === curve.length - 1;
      facing(upright ? 'stone' : 'iron', [[ax, ay + FLOOR, z0], [ax, ay + FLOOR, z1], [bx, by + FLOOR, z1], [bx, by + FLOOR, z0]], upright ? [[z0, ay], [z1, ay], [z1, by], [z0, by]] : [[z0, run], [z1, run], [z1, run + l], [z0, run + l]], [0, 8, (z0 + z1) / 2]);
      run += l;
    }
    for (const s of [1, -1]) {
      const m = at(s * 10, FLOOR, (z0 + z1) / 2, -s * PI / 2);
      box('dark', m, 5.4, 1.1, .3, 'ft', 0, 0, .15); box('trim', m, 5.4, .16, .4, 'ftu', 0, 1.1, .15);
      hoop('trim', m, { y:1.9, r:1.55, s:4.4, n:5 }, .28, .22, 0); sheet('iron', m, archLine(1.55, 4.4, 5).map(([x, y]) => [x, y + 1.9]), .05);
      if (j % 2) lantern(m, 0, 4.2, .7); else banner(s > 0 ? 'red' : 'navy', m, 0, 7.2, 4.8, .28, 1.9);
    }
  }
  for (const z of ends) {
    for (const yaw of [0, PI]) hoop('rib', at(0, FLOOR, z, yaw), { r:9.35, s:VAULT, n:7 }, .7, .38, 0, 0);
    for (const s of [1, -1]) { column(at(s * 9.25, FLOOR, z), .46, VAULT, 10); drum(s * 9.25, z, .65, 12); }
  }
  for (const s of [1, -1]) solid(s * 10.6, -41, 1.2, 23);
  // 門內牆、門洞、扇形窗和打開的門扇
  const gate = at(0, FLOOR, -52.3);
  sheet('stone', gate, archLine(10, VAULT, 7), 0, [archLine(4.6, 9.2, 8)]);
  hoop('trim', gate, { r:4.6, s:9.2, n:8 }, .55, .25, 0, -.9); hoop('brass', gate, { r:5.15, s:9.2, n:8 }, .12, .3, 0);
  pen.tag = .2; sheet('glass', gate, archLine(4.6, .01, 8).map(([x, y]) => [x, y + 9.2]), -.72);
  box('rib', gate, 9.2, .6, .6, 'fbtu', 0, 8.7, -.4);
  for (let i = 1; i < 8; i++) box('dark', gate.clone().multiply(at(0, 9.2, -.62)).multiply(new THREE.Matrix4().makeRotationZ(i / 8 * PI - PI / 2)), .15, 4.7, .1, 'flr');
  for (const s of [1, -1]) {
    const yaw = -PI / 2 + s * .2, leaf = at(s * 4.5, FLOOR, -52.75, yaw);
    box('dark', leaf, 4.45, 8.65, .22, 'fblrt', 2.22, 0);
    for (const face of [0, PI]) {
      const q = on(leaf, 2.22, 0, 0, face);
      for (let c = 0; c < 2; c++) for (let r = 0; r < 5; r++) { const x = (c - .5) * 2.1, y = .3 + r * 1.66; box('rib', q, 1.8, 1.4, .12, 'flrtu', x, y, .15); box('iron', q, 1.25, .85, .1, 'flrtu', x, y + .27, .25); for (const a of [-1, 1]) for (const b of [0, 1]) box('brass', q, .16, .16, .1, 'flrtu', x + a * .74, y + .1 + b * 1.04, .22); }
      lathe('brass', on(q, face ? -1.95 : 1.95, 3.6, .24, 0, PI / 2), [[.3, 0], [.32, .1], [.18, .17], [.001, .22]], { n:10, soft:true });
    }
    const [x, z] = place(leaf, 2.22, 0); solid(x, z, 4.4, .3, yaw, 10);
  }

  // ---- 大廳八面。正四向開大拱，斜向為兩層拱廊
  const AP = 30, WIDE = side(AP, 8), TOP = 32.4;
  for (let k = 0; k < 8; k++) {
    const a = k * PI / 4, m = at(AP * sin(a), 0, AP * cos(a), a + PI), X = WIDE / 2;
    if (k % 2 === 0) {
      const north = k === 4, r = north ? 9.35 : 10.5, s = north ? VAULT : 12.4, o = { y:FLOOR, r, s, n:9 };
      for (const [q, z] of [[m, 0], [on(m, 0, 0, -1.5, PI), 0]]) sheet('stone', q, [[-X, FLOOR], [X, FLOOR], [X, TOP], [-X, TOP]], z, [archLine(r, s, 9).map(([x, y]) => [x, y + FLOOR])]);
      hoop('trim', m, o, .5, .35, 0, -1.5); hoop('brass', m, { ...o, r:r + .5 }, .14, .42, 0); hoop('rib', m, { ...o, r:r + .64 }, .6, .3, 0);
      for (const q of [1, -1]) { const [x, z] = place(m, q * (X + r) / 2, -.75); solid(x, z, X - r + .1, 1.5, a, 33); }
      // 拱頂徽章
      const y = north ? 26.2 : 28.9, seal = on(m, 0, y, .1, 0, PI / 2);
      lathe('dark', seal, [[1.75, 0], [1.75, .2], [.001, .22]], { n:24 }); lathe('brass', seal, [[1.75, 0], [1.95, .15], [1.75, .34], [1.55, .3]], { n:24, soft:true });
      for (let i = 0; i < 8; i++) { const t = i * PI / 4, l = i % 2 ? .85 : 1.35; S.face('brass', on(m, 0, y, .42), [[-.2 * cos(t), .2 * sin(t), 0], [.2 * cos(t), -.2 * sin(t), 0], [l * sin(t), l * cos(t), 0]]); }
    } else {
      const upper = [-7.4, 0, 7.4].map(x => ({ x, y:17.6, r:2.1, s:8, n:5 }));
      sheet('stone', m, [[-X, FLOOR], [X, FLOOR], [X, TOP], [-X, TOP]], 0, upper.map(o => archLine(o.r, o.s, 5).map(([x, y]) => [x + o.x, y + o.y])));
      for (const o of upper) {
        hoop('trim', m, o, .35, .3, 0, -.9); sheet('iron', m, archLine(o.r, o.s, 5).map(([x, y]) => [x + o.x, y + o.y]), -.9);
        box('trim', m, 4.9, .3, 1.2, 'flrtu', o.x, 17.36, -.3);
        banner(o.x ? 'red' : 'navy', m, o.x, 26, 7.4, -.35, 2.6);
      }
      // 下層拱廊：墩柱、拱、陽台和欄杆
      const arches = [-6.4, 0, 6.4].map(x => ({ x, y:FLOOR, r:2.35, s:8.2, n:6 })), hole = arches.map(o => archLine(o.r, o.s, 6).map(([x, y]) => [x + o.x, y + FLOOR]));
      const face = [[-10.6, FLOOR], [10.6, FLOOR], [10.6, 15.4], [-10.6, 15.4]];
      sheet('blue', on(m, 0, 0, 4.7), face, 0, hole); sheet('blue', on(m, 0, 0, 3.7, PI), face, 0, hole);
      for (const o of arches) {
        hoop('trim', on(m, 0, 0, 4.7), o, .3, .18, 0, -1); lantern(on(m, o.x, 0, 0), 0, 6.2, .8);
        hoop('trim', m, { ...o, r:1.6, s:5.6 }, .25, .22, 0); sheet('iron', m, archLine(1.6, 5.6, 6).map(([x, y]) => [x + o.x, y + FLOOR]), .06);
      }
      for (const x of [-9.7, -3.2, 3.2, 9.7]) { column(on(m, x, FLOOR, 5.25), .42, 13.7, 10); const [u, v] = place(m, x, 4.6); solid(u, v, 1.7, 1.9, a, 15); }
      box('trim', m, 22, .55, 6.2, 'fu', 0, 15.2, 3.1); box('dark', m, 21.8, .25, 6, 't', 0, 15.5, 3); box('trim', m, 21.6, .18, .4, 'fbtu', 0, 16.9, 5.9);
      for (let i = -13; i <= 13; i++) box('dark', m, .16, 1.2, .16, 'fblr', i * .8, 15.72, 5.9);
      const [u, v] = place(m, 0, -.5); solid(u, v, WIDE, 1, a, 33);
    }
    // 牆腳和牆角束柱
    const t = a + PI / 8, c = at(31 * sin(t), FLOOR, 31 * cos(t), t + PI);
    column(on(c, 0, 0, 0), .95, TOP - FLOOR, 16); for (const s of [1, -1]) column(on(c, s * 1.55, 0, .15), .5, TOP - FLOOR, 10);
    drum(31 * sin(t), 31 * cos(t), 1.7, 32);
  }

  // ---- 簷口、鼓座、大圓頂和天眼
  const inner = { n:64, soft:true, inside:true };
  lathe('rib', home, [[33.4, 31.5], [30.2, 31.5], [30, 31.9], [29.3, 32.1]], { ...inner, soft:false }); lathe('trim', home, [[29.3, 32.1], [29.1, 32.3], [29.1, 32.9], [29.5, 33.1], [31.2, 33.1]], { ...inner, soft:false });
  lathe('brass', home, [[29.1, 32.45], [28.95, 32.5], [28.95, 32.7], [29.1, 32.75]], inner);
  for (let k = 0; k < 32; k++) {
    const a = k * PI / 16, open = k % 8 > 2 && k % 8 < 6;
    wall('iron', at(31 * sin(a), 0, 31 * cos(a), a + PI), side(31, 32), 33, 41.6, open ? [{ y:34.6, r:1.5, s:3.4, d:.65, rim:.36 }] : []);
    if (!open) { const m = at(31 * sin(a), 0, 31 * cos(a), a + PI); hoop('trim', m, { y:34.6, r:1.5, s:3.4 }, .36, .2, 0); sheet('dark', m, archLine(1.5, 3.4).map(([x, y]) => [x, y + 34.6]), .04); }
    const b = a + PI / 16, R = 31 / cos(PI / 32);
    box('rib', at(R * sin(b), 33, R * cos(b), b + PI), .8, 8.4, 1, 'flr', 0, 0, .1);
  }
  lathe('rib', home, [[31.3, 41], [30.2, 41.2], [30, 41.5]], { ...inner, soft:false }); lathe('trim', home, [[30, 41.5], [29.9, 41.6], [29.9, 42.1], [31, 42.3]], { ...inner, soft:false });
  const shell = (r, y, rise, rows, last) => Array.from({ length:rows + 1 }, (_, i) => { const t = last * i / rows; return [r * cos(t), y + rise * sin(t)]; });
  function ribs(name, cx, cz, line, angles, wide, deep) {
    const big = line[0][0];
    for (const a of angles) for (let j = 1; j < line.length; j++) {
      const P = ([r, y], s, d) => { const w = wide / 2 * (.3 + .7 * r / big) * s; return [cx + (r - d) * sin(a) + w * cos(a), y - d * .45, cz + (r - d) * cos(a) - w * sin(a)]; };
      const p = line[j - 1], q = line[j], mid = [cx, p[1] - 8, cz], uv = [[0, 0], [0, 0], [0, 0], [0, 0]];
      facing(name, [P(p, -1, deep), P(p, 1, deep), P(q, 1, deep), P(q, -1, deep)], uv, mid);
      for (const s of [1, -1]) { const o = P(p, s * 9, deep); facing(name, [P(p, s, deep), P(p, s, 0), P(q, s, 0), P(q, s, deep)], uv, o); }
    }
  }
  const great = shell(31, 42, 25.6, 14, 1.461), turns = n => Array.from({ length:n }, (_, i) => (i + .5) / n * PI * 2);
  lathe('iron', home, great, { n:64, inside:true, soft:true, round:true, unit:32 * 4.11 });
  ribs('rib', 0, 0, great, turns(16), 1.1, .7); ribs('brass', 0, 0, great, turns(16), .3, .82); ribs('brass', 0, 0, great, turns(16).map(a => a + PI / 16), .28, .22);
  for (const i of [3, 6, 9]) { const [r, y] = great[i]; lathe('brass', home, [[r, y - .16], [r - .3, y - .12], [r - .34, y + .1], [r - .1, y + .2]], inner); }
  lathe('trim', home, [[4.6, 66.9], [3.9, 66.6], [3.4, 66.8], [3.4, 67.6]], { ...inner, soft:false }); lathe('brass', home, [[4.9, 66.75], [4.6, 66.5], [4.2, 66.7]], inner);
  pen.tag = .5; lathe('glass', home, [[3.5, 67.5], [.001, 67.5]], { n:32, inside:true });
  for (let i = 0; i < 4; i++) box('dark', at(0, 67.2, 0, i * PI / 4), 7, .2, .16, 'fbu');
  drum(0, 0, 30.2, FLOOR);

  // ---- 三面弧龕。上兩層窗的位置與外牆相同
  function apse(cx, cz, yaw, ap, n, half, low) {
    const step = PI * 2 / n, C = at(cx, 0, cz, yaw);
    for (let k = -half; k <= half; k++) {
      const m = on(C, ap * sin(k * step), 0, ap * cos(k * step), k * step + PI), lights = [{ y:13.1, r:1.5, s:5.2, bars:3, d:.85 }];
      if (low) lights.push({ y:4.6, r:.95, s:3.3, n:3, bars:1, d:.85 });
      for (const q of [-1.2, 1.2]) lights.push({ x:q, y:23.7, r:.62, s:1.9, n:3, bars:1, rim:.2, d:.85 });
      wall('stone', m, side(ap, n), FLOOR, 28.6, lights);
      box('dark', m, side(ap, n), 1.1, .3, 'ft', 0, FLOOR, .15); box('brass', m, side(ap, n), .2, .3, 'ftu', 0, 11.75, .1); box('trim', m, side(ap, n), .5, .5, 'ftu', 0, 21.8, .15);
    }
    for (let j = -half; j <= half + 1; j++) { const a = (j - .5) * step, R = ap / cos(PI / n); lathe('shaft', on(C, R * sin(a), FLOOR, R * cos(a)), [[.42, 0], [.42, .6], [.3, .75], [.28, 25.6], [.5, 26.6]], { n:8, soft:true }); }
    const span = { n:36, from:-(half + .5) * step, to:(half + .5) * step, soft:true, inside:true };
    lathe('trim', C, [[ap, 28], [ap - .7, 28.3], [ap - .8, 29], [ap, 29.4]], { ...span, soft:false });
    const line = shell(ap, 29.4, ap * .8, 7, 1.5706);
    lathe('iron', C, line, { ...span, round:true, unit:n * 4.11 });
    // 補回龕邊和大拱背後之間的窄縫
    for (const s of [1, -1]) { const a = s * (half + .5) * step, R = ap / cos(PI / n), p = new THREE.Vector3(R * sin(a), 0, R * cos(a)).applyMatrix4(C), q = new THREE.Vector3(R * sin(a), 0, -(hypot(cx, cz) - 31.4)).applyMatrix4(C); facing('stone', [[p.x, FLOOR, p.z], [q.x, FLOOR, q.z], [q.x, 29.4, q.z], [p.x, 29.4, p.z]], [[0, 0], [2, 0], [2, 28], [0, 28]], [cx, 10, cz]); }
    // 拱牆背後：兩側補牆，半圓頂靠大廳的一側封口
    const back = -(hypot(cx, cz) - 31.5), world = pts => pts.map(p => new THREE.Vector3(...p).applyMatrix4(C).toArray()), front = world([[0, 20, ap * .6]])[0];
    const close = (name, pts, uv, target = front) => facing(name, world(pts), uv, target);
    for (const s of [1, -1]) {
      const a = s * (half + .5) * step, R = ap / cos(PI / n), e = R * sin(a), z = R * cos(a), near = s * (WIDE / 2 - .3), rim = [...line, [0, line[line.length - 1][1]]];
      close('stone', [[near, FLOOR, back], [e, FLOOR, back], [e, 29.4, back], [near, 29.4, back]], [[0, 0], [abs(e - near), 0], [abs(e - near), 28], [0, 28]]);
      const [u, v] = place(C, (near + e) / 2, back - .6); solid(u, v, abs(e - near) + .3, 1.2, yaw);
      for (let i = 1; i < rim.length; i++) {
        const [r0, y0] = rim[i - 1], [r1, y1] = rim[i], q = (r, y) => [r * sin(a), y, r * cos(a)];
        close('iron', [q(0, y0), q(r0, y0), q(r1, y1), q(0, y1)], [[0, y0], [r0, y0], [r1, y1], [0, y1]]);
      }
      close('trim', [[0, 29.4, 0], [e, 29.4, z], [e, 29.4, back - .1], [0, 29.4, back - .1]], [[0, 0], [ap, 0], [ap, 2], [0, 2]], [front[0], 0, front[2]]);
    }
  }
  apse(0, 34.8, 0, 17.6, 20, 5, false); apse(32.5, 0, PI / 2, 15.6, 18, 4, true); apse(-32.5, 0, -PI / 2, 15.6, 18, 4, true);
  for (const s of [1, -1]) drum(s * 32.5, 0, 15.6, FLOOR);
  drum(0, 34.8, 17.6, FLOOR); solid(0, -40.2, 20, 25.8, 0, FLOOR);

  // ---- 生命之碑：弧形黑石，腳下有燈槽
  const DAIS = FLOOR + .75, hub = at(0, DAIS, 34.8), arc = { n:44, from:-1.32, to:1.32, soft:true, inside:true };
  for (let i = 0; i < 3; i++) {
    const z = 31.2 + i * .75, y = FLOOR + i * .25, d = 52 - z;
    box('trim', at(0, y, z + d / 2), 36, .25, d, 'bt'); box('brass', at(0, y, z), 36, .05, .04, 'bt', 0, .18, 0);
    solid(0, z + d / 2, 36, d, 0, y + .25);
  }
  for (let i = 0; i < 3; i++) { const z = 31.2 + i * .75, y = FLOOR + (i + 1) * .25 + .03; strip(z, i === 2 ? 40.5 : z + .75, y); S.face('carpet', home, [[-2, y, z - .03], [-2, y - .28, z - .03], [2, y - .28, z - .03], [2, y, z - .03]].reverse(), [[-2, 0], [-2, .3], [2, .3], [2, 0]].reverse()); }
  lathe('floor', at(0, DAIS + .012, 40), [[7.4, 0], [.001, 0]], { n:72 }); strip(33, 40.5, DAIS + .045);
  lathe('stele', hub, [[15.2, 0], [15.2, 10.85]], arc);
  lathe('dark', hub, [[15.2, 10.85], [14.7, 11], [14.7, 11.5], [17.6, 11.6]], { ...arc, soft:false }); lathe('brass', hub, [[14.7, 11.15], [14.6, 11.2], [14.6, 11.32], [14.7, 11.36]], arc);
  lathe('flame', hub, [[14.95, .06], [14.6, .06]], arc); lathe('dark', hub, [[14.15, 0], [14.15, .42], [14.5, .42], [14.5, 0]].map(p => p), arc); lathe('brass', hub, [[14.12, .3], [14.09, .32], [14.09, .4], [14.12, .42]], arc);
  for (const s of [1, -1]) { const a = s * 1.32; column(on(hub, 14.9 * sin(a), 0, 14.9 * cos(a)), .6, 11.4, 12); }
  for (let i = -4; i <= 4; i++) { const a = i * .29; solid(15.2 * sin(a), 34.8 + 15.2 * cos(a), 4.6, 2.2, a, 14); }
  // 碑前獻燭
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
    const x = s * (4.2 + i * 2.1), z = 44.4 - i * 1.1, m = at(x, DAIS, z, -s * i * .16);
    box('dark', m, 1.7, .8, .7, 'fblrt'); box('brass', m, 1.8, .07, .8, 'fblrt', 0, .8);
    for (let j = 0; j < 9; j++) { const c = on(m, (j - 4) * .18, .87, .16 * (j % 3 - 1)), h = .18 + .3 * ((j * 5 % 7) / 7); lathe('wax', c, [[.055, 0], [.055, h], [.001, h]], { n:5 }); flame(c, h, .19); }
    solid(x, z, 1.8, .8, -s * i * .16, DAIS + 1);
  }

  // ---- 燈和陳設
  chandelier(0, 18.5, 0, 6.4, 28, 66.6, 2);
  chandelier(0, 11, -41.5, 2.1, 12, 23.3);
  for (const s of [1, -1]) for (const q of [1, -1]) chandelier(s * 13.6, 21, q * 13.6, 2.7, 12, 60, 1);
  for (const s of [1, -1]) for (const z of [-25.5, -18.5, -11.5, 11.5, 18.5, 25.5]) {
    const m = at(s * 3.5, FLOOR, z);
    lathe('dark', m, [[.5, 0], [.5, .1], [.16, .3], [.07, .5], [.07, 2], [.3, 2.2], [.42, 2.42], [.001, 2.4]], { n:8, soft:true }); lathe('brass', m, [[.07, 1.1], [.14, 1.18], [.14, 1.28], [.07, 1.36]], { n:8, soft:true }); lathe('brass', m, [[.42, 2.36], [.47, 2.4], [.42, 2.46]], { n:8, soft:true });
    flame(m, 2.38, .62); drum(s * 3.5, z, .4, 4);
  }
  for (const s of [1, -1]) {
    // 側龕的大火盆和長凳
    const m = at(s * 37, FLOOR, 0);
    lathe('dark', m, [[2.6, 0], [2.6, .3], [2.2, .35], [2.2, .6], [.9, .8], [.6, 1.6], [.9, 2]], { n:12 }); lathe('brass', m, [[.9, 2], [1.9, 2.5], [2.15, 3.1], [1.95, 3.12], [1.2, 2.7], [.001, 2.6]], { n:24, soft:true, round:true });
    for (const [x, z, k] of [[0, 0, 1.8], [.7, .5, 1.1], [-.6, .6, 1.2], [.1, -.8, 1.15]]) flame(on(m, x, 0, z), 2.7, k);
    drum(s * 37, 0, 2.6, 5);
    for (const a of [-1.05, -.52, .52, 1.05]) {
      const t = s * PI / 2 + a, x = s * 32.5 + 12.6 * sin(t), z = 12.6 * cos(t), b = at(x, FLOOR, z, t);
      box('trim', b, 4.4, .14, .8, 'fblrtu', 0, .46); for (const e of [-1.7, 1.7]) box('dark', b, .35, .46, .7, 'fblr', e); solid(x, z, 4.4, .8, t, FLOOR + .6);
    }
  }

  // ---- 完成
  const hall = new THREE.Group();
  hall.name = 'palace-hall'; hall.position.z = Z; hall.visible = false;
  S.finish(hall);
  for (const mesh of hall.children) { mesh.castShadow = mesh.receiveShadow = false; }
  const u = mat.userData.u, base = u.uTint.value.map(v => v.clone());
  u.uHome.value.set(kit.TX, 0, kit.TZ + Z);
  hall.add(shafts(u, state));
  group.add(hall);
  const from = new THREE.Vector3(), aim = new THREE.Vector3();
  return {
    hall, solids,
    rooms:palaceRooms(Z, FLOOR),
    update(eye, elapsed) {
      const x = eye.x, z = eye.z - Z, within = abs(x) < 48 && abs(z) < 53 && eye.y < 69;
      const show = within || hypot(x, eye.y - 3, z + 53) < 60 * kit.detail.value;
      hall.visible = show; state.hall.value = show ? 1 : 0;
      if (!show) return;
      const day = kit.daylight.value, beat = still.matches ? 1 : 1 + .035 * sin(elapsed * 5.1) * sin(elapsed * 3.3);
      u.uDay.value.copy(day);
      base.forEach((b, i) => mat.userData.day[i] ? u.uTint.value[i].set(b.x * day.r, b.y * day.g, b.z * day.b) : u.uTint.value[i].copy(b).multiplyScalar(beat));
      kit.sun.getWorldPosition(from); kit.sun.target.getWorldPosition(aim);
      u.uSunDir.value.copy(from.sub(aim).normalize());
      u.uSunHue.value.copy(kit.sun.color).multiplyScalar(kit.sun.intensity * .62);
    },
  };
}
