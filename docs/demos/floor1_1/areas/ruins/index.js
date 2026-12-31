// 遺跡群、兩處小發現點和城外各路的擺設。世界座標。
// 模型收進一個 BatchedMesh，逐件剔除，分近、中、遠三級；離開 700 公尺或在城內時只剩遠景剪影，一次繪製。
import * as THREE from 'three';
import { builder, makeMaterial } from '../../shared/routes/wayside-kit.js';
import * as way from '../../shared/routes/wayside-shapes.js';
import { AQUA, CIRCLE, COURT, KEEP, LANDMARKS, SITE, TEMPLE, WATCH, aquaX, faceX, furniture, site } from '../../shared/routes/ruins-plan.js';
import * as shape from './ruins-shapes.js';
import * as mark from '../../shared/routes/road-shapes.js';
import { buildTowers } from '../../shared/routes/towers.js';
import { pools, runes, shaft, signs as buildSigns } from './ruins-glow.js';

export { KEEP };
const { sin, cos, PI, hypot, max, min } = Math, TAU = PI * 2, SLOTS = 12;

export async function build(kit) {
  const { height, play } = kit, random = kit.randomizer(935), clock = { value:0 }, kinds = {}, items = [], solids = [], fires = [], letters = [], marks = runes(kit);
  let seed = 9000;
  // steps：近版和中版的最遠距離。far 為遠景剪影；沒有時超出第二個距離便隱藏。rad 為物件半徑，由邊緣起計距離
  const kind = (name, steps, make, far = null, rad = 0) => { const s = seed += 11; kinds[name] = { steps, rad, make:l => { if (l === 2 && !far) return null; const p = builder(kit, s, l === 0 ? 1 : 0); (l === 2 ? far : make)(p); return p.finish(); } }; };
  const up = new THREE.Vector3(0, 1, 0), spin = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  // at 為計算距離的中心，預設為原點
  function put(name, x, z, turn = 0, { y = height(x, z), size = 1, slope = 0, tilt = null, at = null } = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), spin.setFromAxisAngle(up, turn), one.setScalar(size));
    if (slope) m.elements[1] = slope;
    if (tilt) m.multiply(tilt);
    items.push({ kind:name, x:at?.[0] ?? x, y, z:at?.[1] ?? z, m });
    return { x, y, z, turn, m };
  }
  const local = (o, dx, dz) => [o.x + dx * cos(o.turn) + dz * sin(o.turn), o.z - dx * sin(o.turn) + dz * cos(o.turn)];
  const block = (o, w, d, y1, dx = 0, dz = 0, turn = 0, y0 = -1) => { const [x, z] = local(o, dx, dz); solids.push({ kind:'box', x, z, w, d, turn:o.turn + turn, y0:o.y + y0, y1:o.y + y1 }); };
  const drum = (o, r, y1, dx = 0, dz = 0, y0 = -1) => { const [x, z] = local(o, dx, dz); solids.push({ kind:'drum', x, z, r, y0:o.y + y0, y1:o.y + y1 }); };
  const light = (o, dx, y, dz, r, floor, cold) => { const [x, z] = local(o, dx, dz); fires.push([x, o.y + y, z, r, floor, cold]); };
  const read = (id, x, z, prompt, text, range = 2.8, y) => play?.target({ id:'ruins.' + id, x, z, ...(y === undefined ? {} : { y }), range, prompt, use:() => play.notice(text) });
  const put2 = (name, u, v, turn = 0, more) => put(name, ...site(u, v), SITE.turn + turn, more);

  // ================= 遺跡群
  // ---- 神殿。造型以原尺寸製作，放置時放大
  const H = shape.HALL, Z = 1.3, hall = { x:site(TEMPLE, 0)[0], z:site(TEMPLE, 0)[1], turn:SITE.turn }, FLOOR = H.floor * Z; hall.y = height(hall.x, hall.z);
  const big = (dx, dz) => local(hall, dx * Z, dz * Z), piece = (name, at) => put(name, hall.x, hall.z, hall.turn, { size:Z, at });
  kind('steps', [14, 420], shape.steps, null, 20); kind('templefar', [1, 420], () => {}, shape.farTemple); piece('steps'); piece('templefar');
  for (let i = 0; i < 6; i++) { const a0 = i / 6 * TAU, a = a0 + PI / 6; kind('cella' + i, [19, 420], shape.cella(a0, a0 + PI / 3), null, 6); piece('cella' + i, big(9 * cos(a), 9 * sin(a))); }
  kind('dome', [24, 420], shape.dome, null, 13); piece('dome'); kind('altar', [18, 90], shape.altar, null, 5); put('altar', hall.x, hall.z, hall.turn, { y:hall.y + FLOOR - 1 });
  kind('debris', [24, 200], shape.debris, null, 3);
  for (const [r, y] of [[6.9, FLOOR], [19.4, 0]]) { const [x, z] = big(r * cos(PI - .85), r * sin(PI - .85)), o = put('debris', x, z, hall.turn + r, { y:hall.y + y }); drum(o, 2.5, 1.3); }
  for (const [i, r] of [17.2, 16.4, 15.6].entries()) drum(hall, r * Z, .333 * (i + 1) * Z);
  for (let i = 0; i < 36; i++) { const a = (i + .5) / 36 * TAU; if (!shape.doorway(a, 1.5)) block(hall, (H.r * TAU / 36 + .14) * Z, 1.2 * Z, shape.wallTop(a) * Z, H.r * Z * cos(a), H.r * Z * sin(a), PI / 2 - a); }
  { const o = { ...hall, y:hall.y + FLOOR - 1 }; drum(o, 2.7, 1.26); drum(o, 2.05, 1.54); block(o, 1.5, 2.5, 2.53); block(o, .5, 1.9, 4.5, 1.5, 0); }
  const heights = [...new Set(shape.PERI.filter(Boolean))]; for (const h of heights) kind('peri' + h, [15, 420], shape.pillar(h, .62), null, 1);
  const ends = i => { const a = (i + .5) / 16 * TAU; return [H.columns * cos(a), H.columns * sin(a), a]; };
  kind('lintel', [30, 420], shape.lintel(5.36), null, 3);
  shape.PERI.forEach((h, i) => {
    if (!h) return;
    const [dx, dz, a] = ends(i), o = put('peri' + h, ...big(dx, dz), hall.turn - a + PI / 2, { y:hall.y + FLOOR, size:Z }); drum(o, .78 * Z, h * Z);
    const j = (i + 1) % 16; if (h > 7 && shape.PERI[j] > 7) { const q = ends(j), b = (i + 1) / 16 * TAU; put('lintel', ...big((dx + q[0]) / 2, (dz + q[1]) / 2), hall.turn + PI / 2 - b, { y:hall.y + FLOOR + h * Z, size:Z }); }
  });
  marks.ring(hall.x, hall.z, 6.45, 44, .62, () => hall.y + FLOOR + .07);
  { const y0 = hall.y + FLOOR - 1, turn = hall.turn - PI / 2, face = new THREE.Matrix4().makeRotationY(turn), [x, z] = local(hall, 1.27, 0); face.setPosition(x, y0, z); for (const y of [4, 3.55, 3.1]) marks.line(face, 5, .32, y, .28); const [u, w] = local(hall, -.57, 0), low = new THREE.Matrix4().makeRotationY(turn).setPosition(u, y0, w); marks.line(low, 6, .4, 1.95, .3); }
  light(hall, -.4, 3.5, 0, 8, hall.y + FLOOR, true);
  read('altar', ...local(hall, -1.9, 0), '讀祭壇', '微光的刻文寫著：「天空未崩之前，此城曾立於大地。」', 3.2);

  // ---- 殘門、列柱、庭院
  kind('gate', [36, 420], shape.gate, shape.farGate, 5);
  { const o = put2('gate', 18, 0, PI / 2); block(o, 3.5, 2.5, 11, -4.75, 0); block(o, 3.5, 2.5, 6, 4.75, 0); block(o, 6.4, 2.3, 11, 0, 0, 0, 8.4); for (const s of [1, -1]) for (const z of [1, -1]) drum(o, .5, 5, s * 4.7, z * 1.45); read('gate', o.x, o.z, '看殘門', '門楣上只剩兩個字認得出：「遷都」。', 3.4); }
  kind('paves', [24, 110], p => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (p.random() > .1 + .1 * Math.abs(j)) p.paver(p.random() < .7 ? shape.T.pale : shape.T.grey, i, .03, j, .97, .97, { moss:.7, ry:p.spread(-.04, .04), rz:p.spread(-.012, .012) }); for (let i = 0; i < 4; i++) p.leaves(way && '#5f9440', p.spread(-2.4, 2.4), .03, p.spread(-2.6, 2.6), .5, .02, .5, 9, .2, [0, 1, 0], { sway:.02 }); }, null, 3);
  for (const u of [5.5, 10.5, 15.5, 20.5, 25.5, 30.5, 35.5, 83.5]) put2('paves', u, .15 * sin(u), sin(u) > 0 ? 0 : PI);
  for (const [h, r] of [[7, .56], [3.2, .56], [1.5, .56], [6, .5], [2, .5]]) kind(`col${h}`, [25, 420], shape.pillar(h, r), h > 5 ? shape.farPillar(h, r) : null);
  const column = (h, u, v, y = 0) => { const [x, z] = site(u, v), o = put('col' + h, x, z, SITE.turn + (u * 1.7 + v) % 3, { y:height(x, z) + y }); drum(o, .68, h); };
  for (const [u, a, b] of [[25, 7, 7], [30.5, 7, 1.5], [36, 3.2, 7]]) { column(a, u, -5.6); column(b, u, 5.6); }
  kind('fallen', [22, 120], shape.fallen(.55, [1.7, 1.4, 1.5, 1.1]), null, 3);
  const lay = (u, v, turn, y = 0) => { const o = put2('fallen', u, v, turn); block(o, 6.6, 1.05, 1, 3.4, 0); };
  lay(31, 7.4, -.35); lay(39, -16, .5); lay(83, 18, -.9);
  kind('terraceA', [15, 260], shape.terrace(5.2), null, 3); kind('terraceB', [15, 260], shape.terrace(5.2), null, 3); kind('stairs', [26, 260], shape.stairs, null, 3); kind('tablet', [26, 420], shape.lintel(5.2));
  const c0 = put2('steps', 1e4, 0); items.pop(); c0.y = height(...site(61, 0)); [c0.x, c0.z] = site(61, 0);
  const slab = (u, v, turn, i) => put2(i % 2 ? 'terraceA' : 'terraceB', u, v, turn + (i % 3 ? 0 : PI), { y:c0.y });
  for (let i = 0; i < 5; i++) for (const s of [1, -1]) slab(50.6 + i * 5.2, s * 12.6, 0, i + s);
  for (let i = 0; i < 6; i++) for (const u of [45, 77]) slab(u, -13 + i * 5.2, PI / 2, i + u);
  for (const s of [1, -1]) { block(c0, 26.1, 6, COURT.y, 0, s * 12.6); block(c0, 6, 31.2, COURT.y, s * 16, 0); }
  for (const [u, out] of [[42, -1], [48, 1], [74, -1], [80, 1]]) { const o = put2('stairs', u, 0, out * PI / 2, { y:c0.y }); for (let i = 0; i < 3; i++) block(o, 8, .5, (3 - i) * .32, 0, .2 + i * .44); for (const s of [1, -1]) block(o, .8, 1.7, 1.3, s * 4.4, .6); }
  [[6, 6, 6, 2, 6, 6], [6, 2, 0, 6, 6, 6]].forEach((row, k) => row.forEach((h, i) => { const u = 48 + i * 5.2, v = k ? 12.6 : -12.6; if (h) column(h, u, v, COURT.y); if (h > 5 && row[i + 1] > 5) put2('tablet', u + 2.6, v, 0, { y:c0.y + COURT.y + 6 }); }));
  kind('mosaic', [30, 160], p => { shape.mosaic(p, 6.4, .05, .42); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; if (p.random() > .12) p.stone(shape.T.pale, 6.95 * cos(a), .1, 6.95 * sin(a), 1.42, .32, .5, { ry:PI / 2 - a, moss:.8 }); } }, null, 5);
  put2('mosaic', 61, 0); kind('floor', [26, 100], way.floor, null, 3); for (const [u, v] of [[52.5, -6], [52.5, 6], [69.5, -6], [69.5, 6]]) put2('floor', u, v, u + v);

  // ---- 高牆、民居牆基、倒下的紀念柱
  const slope = (a, b) => t => a + (b - a) * t + .35 * sin(t * 17), tops = [slope(9.6, 8.2), slope(8, 7.3), slope(7.2, 4), slope(3.2, 1.6)];
  tops.forEach((t, i) => { kind('bay' + i, [24, 420], shape.bay(t, i === 1), shape.farBay(t), 3); const o = put2('bay' + i, 73 - i * 7, -31, PI); const h = min(t(0), t(1)); if (i !== 1) block(o, 7, 1.3, min(1.7, h)); for (const s of [1, -1]) block(o, 2.1, 1.3, h, s * 2.45, 0); block(o, 1, 1.1, min(h, 5), -3.5, .75); });
  kind('low0', [18, 100], shape.lowwall, null, 2); kind('low1', [18, 100], shape.lowwall, null, 2); kind('ruinwall', [22, 100], way.ruinwall, null, 3);
  const low = (u, v, turn, i = 0) => { const o = put2('low' + i, u, v, turn); block(o, 5, .8, 1); };
  for (const [u, v, t, i] of [[48.5, 25, 0, 0], [53.5, 25, 0, 1], [46, 27.6, PI / 2, 1], [46, 32.6, PI / 2, 0], [48.5, 35.2, 0, 1], [56, 32.6, PI / 2, 1], [62, 27.4, PI / 2, 0], [64.6, 37.4, 0, 1], [69.6, 37.4, 0, 0], [72.2, 34.8, PI / 2, 1]]) low(u, v, t, i);
  for (const [u, v, t] of [[66, 24.4, 0], [56, 41, .2], [90, 28, -.6]]) { const o = put2('ruinwall', u, v, t); block(o, 1.8, .9, 1, -2.5, 0); block(o, .8, .9, .85, -1.15, 0); block(o, 3.9, .9, 2.4, 1.2, 0); }
  put2('floor', 51, 30, .2); put2('floor', 67, 31, 0);
  kind('giant', [34, 420], shape.fallen(1.45, [3.4, 3, 3.2, 2.6]), null, 7); kind('base', [34, 420], shape.pillar(4.4, 1.45, false), null, 2);
  { const x = 962, z = -285, o = put('base', x, z, .4), q = put('giant', x - 3.4, z + 1.6, PI - .42, { at:[x - 10, z + 6] }); block(o, 3.9, 3.9, .4); drum(o, 1.6, 4.4); block(q, 13.4, 2.7, 2.7, 6.8, 0); block(q, 3.4, 3.2, 1.8, 15.6, 0); read('pillar', x - 1, z + 3.4, '看石柱', '柱身刻著一座座城的名字，全都被劃去了。', 4); }

  // ---- 水道，道路由完整的一拱下通過
  const states = ['whole', 'whole', 'half', 'pier', 'whole', 'whole', 'half', 'stub', 'pier', 'whole', 'pier'];
  for (const s of ['whole', 'half', 'pier', 'stub']) kind('arch-' + s, [28, 420], shape.arch(s), shape.farArch(s), 5);
  states.forEach((s, i) => {
    const x = aquaX(i + AQUA.from), o = put('arch-' + s, x, AQUA.z, 0, { at:[x + 3, AQUA.z] }), h = { whole:12.5, half:9.4, pier:9.4, stub:3.6 }[s];
    block(o, 2.5, 3.1, h); if (s === 'whole') block(o, 8.4, 2.6, 13, 5.4, 0, 0, 10.9);
  });

  // ---- 方尖碑和路旁殘柱
  const plan = furniture(kit), east = plan.roads.east;
  const nearest = z => { let best = 0, d = 1e9; for (let s = 1000; s < 1440; s += 2) { const q = east.at(s), g = hypot(q.z - z, max(0, 840 - q.x)); if (g < d) { d = g; best = s; } } return best; };
  kind('obelisk9', [32, 420], shape.obelisk(9), p => p.add(new THREE.CylinderGeometry(.35, .85, 10, 4, 1, true), shape.T.pale, 0, 5, 0, { surf:2 }), 1); kind('obelisk5', [32, 420], shape.obelisk(5), null, 1);
  for (const [z, s, h] of [[-250, 1, 9], [-250, -1, 5], [-404, 1, 5], [-404, -1, 9]]) {
    const t = east.at(nearest(z), s, 8.4), turn = faceX(t.fx, t.fz), o = put('obelisk' + h, t.x, t.z, turn); block(o, 2.3, 2.3, .55); block(o, 1.7, 1.7, h);
    for (const f of [1, -1]) { const m = new THREE.Matrix4().makeRotationY(turn + f * PI / 2), [x, y] = local(o, f * .635, 0); m.setPosition(x, o.y, y); marks.column(m, h > 8 ? 4 : 2, .5, 1.9, .72); }
  }
  for (const [z, s, off, h] of [[-226, -1, 6.4, 3.2], [-272, 1, 7, 7], [-292, -1, 7.4, 1.5], [-300, 1, 8, 3.2], [-352, -1, 7, 7], [-362, 1, 7, 3.2], [-378, -1, 7.4, 1.5], [-436, 1, 6.6, 7], [-452, -1, 7, 3.2], [-478, 1, 7, 1.5], [-498, -1, 7.4, 7]]) { const t = east.at(nearest(z), s, off), o = put('col' + h, t.x, t.z, z); drum(o, .72, h); }
  // 隘口中央的舊街：由高牆通往水道的殘柱、鋪石和兩段牆
  for (const [x, z, h] of [[938, -240, 7], [951, -241, 3.2], [937, -252, 1.5], [950, -253, 7], [936, -264, 7], [935, -290, 3.2], [948, -302, 7], [934, -303, 7], [947, -314, 1.5], [972, -306, 3.2], [981, -262, 7], [984, -276, 2]]) { const o = put('col' + h, x, z, x); drum(o, .72, h); }
  for (let i = 0; i < 13; i++) if (i !== 4) put('paves', 944.6 - i * .22, -236 - i * 6.3, i * 1.57 + .03);
  for (const [x, z, t] of [[926, -270, 1.4], [974, -246, .3], [958, -308, -.2]]) { const o = put('ruinwall', x, z, t); block(o, 1.8, .9, 1, -2.5, 0); block(o, .8, .9, .85, -1.15, 0); block(o, 3.9, .9, 2.4, 1.2, 0); }
  { const o = put('fallen', 953, -262, .5); block(o, 6.6, 1.05, 1, 3.4, 0); }
  kind('rubbleA', [18, 90], shape.rubble, null, 1); kind('rubbleB', [18, 90], shape.rubble, null, 1);
  for (const [x, z, t] of [...[[20, -9.5, 0], [17, 9.6, 1], [34, -8.4, 2], [44, 18, 3], [60, 17.6, 1], [72, -18, 2], [83, -9, 0], [84, 9, 1], [50, -34, 2], [58, -28, 0], [78, -33, 1], [58, 30, 2], [94, 23, 1], [97, -25, 0], [121, 25, 2]].map(([u, v, t]) => [...site(u, v), t]), [aquaX(-1) - 5, -322, 1], [aquaX(3) - 3, -330, 2], [aquaX(4) - 4, -321, 0], [aquaX(3) + 3, -323, 1], [952, -268, 2], [aquaX(2) + 6, -331, 0], [927, -286, 1], [893, -300, 2], [885, -350, 0], [946, -356, 1], [941, -246, 0], [930, -297, 1], [976, -266, 1], [951, -318, 0], [966, -250, 1]]) put(t % 2 ? 'rubbleA' : 'rubbleB', x, z, t * 2.1 + x);

  // ================= 西北森林的立石圈
  {
    const n = 9, sizes = [[3.6, 1.5, .02], [2.8, 1.35, -.07], [4.3, 1.6, .03]]; sizes.forEach((s, i) => kind('menhir' + i, [30, 260], shape.menhir(...s), i === 2 ? p => p.add(new THREE.BoxGeometry(1.4, 4.2, .7), shape.T.dark, 0, 2.1, 0, { surf:2, moss:1 }) : null, 1));
    kind('slab', [26, 160], shape.slab, null, 1);
    kind('felled', [26, 200], shape.felled, null, 2); kind('fern', [16, 80], shape.fern); kind('pebbles', [16, 70], shape.pebbles); [[1.5, 1], [1, .75], [2.1, 1.2]].forEach((v, i) => kind('moss' + i, [18, 110], shape.mossmat(...v), null, 1));
    // 地面：苔、碎石和蕨成群長在石腳和背光一側，中央刻文環（半徑 3.6）留空。[離中心, 方位, 種類]
    const grow = kit.randomizer(765), floor = (r, a, name, size = 1) => put(name, CIRCLE.x + r * sin(a), CIRCLE.z + r * cos(a), grow() * TAU, { size });
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + .2, side = i % 2 ? 1 : -1;
      floor(CIRCLE.r - .5, a + side * .06, 'moss' + i % 3, .8 + .4 * grow()); floor(CIRCLE.r + 1, a + side * .15, 'fern', .8 + .5 * grow());
      if (i % 3 !== 1) { floor(CIRCLE.r + 1.7, a + side * .24, 'fern', .7 + .4 * grow()); floor(CIRCLE.r + .3, a - side * .17, 'pebbles', .8 + .5 * grow()); }
      if (i % 3 === 0) floor(CIRCLE.r + 1.9, a - side * .2, 'moss2');
    }
    for (const [r, a, name, size] of [[5.4, .7, 'moss2', 1], [6.1, 1, 'pebbles', .8], [5.7, 2.3, 'moss0', 1], [5.3, 3.7, 'moss2', .8], [6.2, 4, 'fern', .7], [5.6, 5.2, 'moss1', 1.2], [6.3, 5.5, 'pebbles', 1], [1.7, .9, 'moss1', .8], [1.9, 3.4, 'moss0', .6], [2, 4.5, 'fern', .55], [10.9, .9, 'moss2', 1.3], [11.4, 2.6, 'pebbles', 1.2], [11, 4.1, 'moss2', 1.2], [11.6, 5.6, 'fern', 1.1]]) floor(r, a, name, size);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + .2, x = CIRCLE.x + CIRCLE.r * sin(a), z = CIRCLE.z + CIRCLE.r * cos(a), k = i % 3, [h, w] = sizes[k], turn = a + PI + .12 * sin(i * 5);
      // 第 4 塊向外倒下，橫臥在原位之外
      if (i === 4) { const t = a + .45, o = put('felled', x + 1.7 * sin(t), z + 1.7 * cos(t), t - PI / 2); block(o, 3.8, 1.15, .55); continue; }
      const o = put('menhir' + k, x, z, turn); block(o, w * .92, w * .5, h);
      const m = new THREE.Matrix4().makeRotationY(turn), [u, v] = local(o, 0, w * .3 + .03); m.setPosition(u, o.y, v); marks.column(m, k === 1 ? 3 : 4, .42, 1.05, .52);
    }
    const o = put('slab', CIRCLE.x, CIRCLE.z, .5); block(o, 2.9, 1.7, .83); marks.ring(CIRCLE.x, CIRCLE.z, 3.6, 22, .62, (x, z) => height(x, z) + .12);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-PI / 2, .5, 0, 'YXZ')).setPosition(o.x, o.y + .86, o.z); for (const y of [.35, -.25]) marks.line(m, 5, .46, y, .44);
    light(o, 0, 1.2, 0, 10, undefined, true); read('circle', o.x, o.z, '摸石桌', '石面微溫。刻文隨呼吸般一明一暗。', 3.4);
  }
  // ================= 東南河邊的舊瞭望塔
  {
    const R = shape.TOWER, face = PI / 5; kind('tower', [30, 460], shape.tower, shape.farTower, 4);
    const o = put('tower', WATCH.x, WATCH.z, face); let base = 1e9; for (let i = 0; i < 12; i++) base = min(base, height(...local(o, 4 * cos(i), 4 * sin(i))));
    for (let i = 0; i < 24; i++) { const a = (i + .5) / 24 * TAU; if (!shape.towerDoor(a, 1)) block(o, .98, .9, shape.towerTop(a), R.r * cos(a), R.r * sin(a), PI / 2 - a); }
    for (let i = 0; i < R.steps; i++) { const a = shape.stepAt(i), y = (i + 1) * R.floor / R.steps; block(o, .98, 1.75, y, 2.2 * cos(a), 2.2 * sin(a), PI / 2 - a, y - .36); }
    block(o, 5.6, 1.5, R.floor, 0, .8, 0, R.floor - .3); block(o, 4, 1.1, R.floor, 0, 2.05, 0, R.floor - .3); block(o, 1.4, .6, R.floor, -1.95, -.15, 0, R.floor - .3); drum(o, .4, R.floor + 1.1, 1.5, .9, R.floor);
    light(o, 1.5, 7.2, .9, 9, o.y + R.floor); light(o, -4.6, 2.2, 0, 7);
    const q = put('rubbleA', ...local(o, 5.4, 3), 1), b = local(o, -7, 3.4); void q; kind('rest', [24, 180], way.rest); const c = put('rest', ...b, face - PI / 2 + .3); block(c, 1.95, .6, .46, 0, -.02); drum(c, .3, .5, 1.6, .35); drum(c, .4, .45, -1.5, -.1);
    read('watch', ...local(o, 0, 1.9), '眺望', '河水由湖邊一路向南，流出樓層邊緣。', 2.6, o.y + R.floor);
  }

  // ================= 路旁擺設
  const far = 1.35;
  for (const { name, t, arms } of plan.signs) {
    const turn = Math.atan2(t.fz * t.side, -t.fx * t.side), o = { x:t.x, z:t.z, y:height(t.x, t.z), turn }, inward = [t.fz * t.side, -t.fx * t.side];
    const placed = arms.map(([text, dirn, dir], i) => { let dx = dir ? dir[0] : t.fx * dirn, dz = dir ? dir[1] : t.fz * dirn; if (!dir) { const c = cos(.66), k = sin(.66); dx = dx * c + inward[0] * k; dz = dz * c + inward[1] * k; } return { text, y:2.3 - i * .5, turn:faceX(dx, dz) - turn }; });
    kind('sign-' + name, [24, 170], p => way.signpost(p, { arms:placed })); const { m } = put('sign-' + name, t.x, t.z, turn);
    placed.forEach((a, i) => letters.push({ text:a.text, with:i > 0, matrix:m.clone().multiply(new THREE.Matrix4().makeRotationY(a.turn).setPosition(0, a.y, 0)), at:t }));
    drum(o, .16, 2.9); light(o, 0, 2.36, -.43, 3.6); read('sign-' + name, t.x, t.z, '看路牌', placed.map(a => a.text).join('；'));
  }
  kind('lantern', [20, 160 * far], way.lantern); kind('milestone', [18, 90], shape.milestone); kind('haycart', [24, 220], way.haycart); kind('brokencart', [24, 180], way.brokencart); kind('shrine', [26, 200], way.shrine);
  for (let i = 0; i < 3; i++) { kind('drywall' + i, [22, 150], shape.drywall); kind('fence' + i, [24, 140], way.fence(i)); }
  const bodies = {
    lantern(o) { block(o, .7, .66, 1.8); light(o, 0, 1.35, 0, 4.5); }, milestone(o) { block(o, .5, .4, 1.1); },
    haycart(o) { block(o, 2.7, 1.9, 1.7); block(o, 1.5, 1.1, .75, 1.9); }, brokencart(o) { block(o, 2.6, 1.7, 1.3); block(o, .7, .6, .5, 1.35, 1.35); },
    rest(o) { block(o, 1.95, .6, .46, 0, -.02); block(o, 1.95, .1, 1, 0, -.3); drum(o, .3, .5, 1.6, .35); drum(o, .4, .45, -1.5, -.1); },
    shrine(o) { block(o, 1.9, 1.6, .47); block(o, 1.5, 1.2, 2.6, 0, -.1); light(o, 0, 1.15, .3, 5); },
  };
  for (const t of plan.items) bodies[t.kind](put(t.kind, t.x, t.z, t.turn));
  for (const w of plan.walls) { const l = hypot(w.b.x - w.a.x, w.b.z - w.a.z), ya = height(w.a.x, w.a.z), yb = height(w.b.x, w.b.z), turn = faceX((w.b.x - w.a.x) / l, (w.b.z - w.a.z) / l); put(w.kind + w.i % 3, w.x, w.z, turn, { y:(ya + yb) / 2, slope:(yb - ya) / l }); solids.push({ kind:'box', x:w.x, z:w.z, w:l + .1, d:w.kind === 'fence' ? .16 : .5, turn, y0:min(ya, yb) - .3, y1:max(ya, yb) + 1.05 }); }

  // ================= 五段長路的地標，位置見 road-marks.js
  const spinning = [];
  {
    const rocks = [[9, 7, 7, 1], [7.4, 10.4, 6.6, -1], [8.5, 4.8, 8, .5]];
    kind('windpump', [26, 460], mark.windpump, mark.farPump, 3); kind('windrotor', [26, 460], mark.windrotor, null, 3); rocks.forEach((v, i) => kind('redrock' + i, [30, 420], mark.redrock(...v), mark.farRock(...v), 3));
    kind('roadgate', [30, 460], mark.roadgate, mark.farGate, 8); kind('dovecote', [28, 460], mark.dovecote, mark.farCote, 3); kind('hives', [18, 120], mark.hives, null, 1); kind('scarecrow', [18, 170], mark.scarecrow);
    kind('trunk', [26, 420], mark.trunk, mark.farTrunk, 12); kind('shelter', [22, 260], mark.shelter, mark.farShelter, 2); kind('woodpile', [18, 130], mark.woodpile, null, 1); kind('pennon', [24, 260], way.pennon);
    const bodies = {
      windpump(o) { for (const s of [1, -1]) for (const t of [1, -1]) drum(o, .34, 3, s * 1.7, t * 1.7); block(o, 3.1, 3.1, 3); block(o, 3, 1.7, .64, 3.3, .25); put('windrotor', ...local(o, 0, mark.PUMP.front), o.turn, { y:o.y + mark.PUMP.hub }); spinning.push({ t:items.at(-1), m:items.at(-1).m.clone(), k:.5 + .2 * random() }); read('pump' + spinning.length, ...local(o, 3.3, 1.6), '看水槽', spinning.length > 1 ? '槽邊刻着深淺不一的橫線，記着每個旱季的水位。' : '井水很涼。木牌寫着：先給馱獸喝，再給自己。'); },
      roadgate(o) { const G = mark.GATE; for (const s of [1, -1]) { block(o, G.half - G.r + .5, 2.6, 8, s * (G.r + G.half + .3) / 2, 0); block(o, 6.4, 1.2, 2.9, s * 10.2, 0); } read('roadgate', ...local(o, 4.2, 1.9), '看石門', '拱石內側刻着一行小字：「回頭看得見鐘塔，便不算走遠。」', 3); },
      dovecote(o) { drum(o, 2.75, 7.6); read('cote', ...local(o, 0, 3.5), '看鴿塔', '門上釘着紙條：「鴿子認得路。借問方向，請先撒一把麥。」'); },
      hives(o) { block(o, 5, 1.3, 1.9); read('hives', ...local(o, 0, 1.3), '看蜂箱', '蜂群進進出出。箱底刻着「花田歸蜂，蜜歸冬天」。'); }, scarecrow(o) { drum(o, .18, 2.2); }, pennon(o) { drum(o, .1, 5.4); }, woodpile(o) { block(o, 3.9, 1.3, 1.9); drum(o, .42, .5, 2.9, .4); },
      trunk(o) { for (let i = 0; i < 15; i++) { const x = -18 + i * 2.15, u = min(1, max(0, (x + 19) / 31.5)), y = 4 + 1.75 * sin(min(1, u * 1.4) * PI / 2) - .7 * max(0, u - .75) * 4, r = 1.4 - .45 * u; block(o, 2.2, r * 1.7, y + r * .8, x, 0, 0, y - r * .8); } drum(o, 1.9, 4, 10.6, .3); drum(o, 1.4, 1.8, 12.7, -1.6); drum(o, .9, 1, 8.8, 1.9); block(o, 1.6, 4, 6, -19.4, .8); read('trunk', ...local(o, 7.6, 3), '看倒樹', '樹身的年輪數到一半便數不下去。有人在樹皮刻了箭頭，指着避雨的地方。', 3); },
      shelter(o) { for (const x of [-2.1, 2.1]) for (const z of [-1.4, 1.4]) drum(o, .18, 2.8, x, z); block(o, 3.9, .55, .52, 0, -1.15); block(o, 3.9, .12, 1.15, 0, -1.42); for (const s of [1, -1]) block(o, .48, 1.7, .52, s * 1.9, -.1); light(o, 0, 2.2, .2, 7); read('shelter', ...local(o, .8, -.2), '看留言', '柱上刻滿名字和日期。最新一行寫着：「雨停了，我們先走。柴夠你燒一晚。」'); },
    };
    LANDMARKS.forEach(({ kind:name, x, z, turn, base }) => {
      const y = base ? height(...base) : name === 'roadgate' || name === 'trunk' ? height(x, z) : undefined, o = put(name, x, z, turn, y === undefined ? {} : { y });
      if (name.startsWith('arch-')) { const s = name.slice(5), h = { whole:12.5, half:9.4, pier:9.4, stub:3.6 }[s]; block(o, 2.5, 3.1, h); if (s === 'whole') block(o, 8.4, 2.6, 13, 5.4, 0, 0, 10.9); }
      else if (name.startsWith('redrock')) { const [w, h, d] = rocks[+name.at(-1)]; block(o, w * .5, d * .52, h); block(o, w * .36, d * .5, h * .62, w * .34, -d * .12); block(o, w * .34, d * .5, h * .4, -w * .33, d * .1); } else bodies[name](o);
    });
  }

  // ================= 組成網格
  const group = new THREE.Group(), slots = Array.from({ length:SLOTS }, () => [0, -1e4, 0, 1]), { material, uniforms } = makeMaterial(kit, slots);
  const used = Object.values(kinds), tris = g => g ? g.attributes.position.count / 3 : 0; let slice = performance.now();
  for (const k of used) {
    if (performance.now() - slice > 60) { await kit.pause(); slice = performance.now(); }
    k.shapes = [0, 1, 2].map(l => { const g = k.make(l); return g?.attributes.position.count ? g : null; });
  }
  const mesh = new THREE.BatchedMesh(items.length, used.reduce((n, k) => n + k.shapes.reduce((m, g) => m + (g?.attributes.position.count ?? 0), 0), 0), 0, material);
  mesh.name = 'ruins-stone'; mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  for (const k of used) { k.ids = k.shapes.map(g => g ? mesh.addGeometry(g) : -1); k.triangles = k.shapes.map(tris); k.shapes = null; }
  for (const t of items) { const { ids } = kinds[t.kind]; t.id = mesh.addInstance(ids.find(i => i >= 0)); t.level = -1; mesh.setMatrixAt(t.id, t.m); mesh.setVisibleAt(t.id, false); t.shown = false; }
  const words = buildSigns(kit, letters, way.SIGN_FACE), rune = marks.finish(clock), pool = pools(kit, fires, clock), S = (r, y, a) => { const [x, z] = big(r * cos(a), r * sin(a)); return new THREE.Vector3(x, hall.y + y * Z, z); };
  const beam = shaft(kit, S(8, 16, PI - .85), S(1, 1.1, .4), 3.4, 3.1);
  await kit.pause();
  const watch = buildTowers(kit); solids.push(...watch.solids);
  group.add(watch.group, mesh, rune, pool, beam, ...words.map(w => w.mesh));

  const turning = new THREE.Matrix4(), seen = new THREE.Vector3(1e9, 0, 0), order = fires.map((f, i) => ({ f, d:i })), heart = [935, -240]; let scale = 0;
  function update(dt, elapsed, camera) {
    const p = camera.position, k = kit.detail.value * (kit.phone ? .7 : 1), town = hypot(p.x - kit.TX, p.z - kit.TZ) < 520;
    watch.update(elapsed); clock.value = elapsed; uniforms.wayClock.value = elapsed; uniforms.wayFlicker.value = .94 + .05 * sin(elapsed * 9.1) + .03 * sin(elapsed * 14.7 + 1.3);
    pool.visible = !town && kit.lamp.value > .01 && p.y < 160;
    for (const w of spinning) if (w.t.shown && w.t.level < 2) mesh.setMatrixAt(w.t.id, turning.makeRotationZ(-elapsed * w.k).premultiply(w.m));
    if (k === scale && p.distanceToSquared(seen) < 1) return;
    scale = k; seen.copy(p);
    for (const t of items) {
      const { steps, ids, rad } = kinds[t.kind], d = hypot(t.x - p.x, t.y - p.y, t.z - p.z) - rad;
      let level = town ? 2 : 0;
      while (level < 2 && d > steps[level] * k + (t.level > level ? -1 : 1)) level++;
      if (level === t.level) continue;
      t.level = level; const id = ids[level], shown = id >= 0;
      if (shown) mesh.setGeometryIdAt(t.id, id);
      if (shown !== t.shown) { mesh.setVisibleAt(t.id, shown); t.shown = shown; }
    }
    const here = hypot(p.x - heart[0], p.z - heart[1]);
    beam.visible = hypot(p.x - hall.x, p.z - hall.z) < 160; rune.visible = here < 330 || hypot(p.x - CIRCLE.x, p.z - CIRCLE.z) < 150;
    for (const w of words) { let near = 1e9; for (const a of w.at) near = min(near, hypot(a.x - p.x, a.z - p.z)); w.mesh.visible = !town && near < 70 * max(1, k); }
    // 夜裡只有最近的幾盞燈照亮石面
    for (const o of order) o.d = hypot(o.f[0] - p.x, o.f[2] - p.z);
    order.sort((a, b) => a.d - b.d);
    for (let i = 0; i < SLOTS; i++) { const f = order[i]?.f, v = uniforms.wayFires.value[i]; if (f && !f[5]) v.set(f[0], f[1], f[2], f[3]); else v.set(0, -1e4, 0, 1); }
  }
  return { group, world:true, update, solids, keep:KEEP, info:{ kinds, items, fires, plan } };
}

export default { name:'ruins', group:'outer', priority:30, visible:distance => true, space:'world', build };
