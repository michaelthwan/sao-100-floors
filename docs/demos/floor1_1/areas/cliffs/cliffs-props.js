// 地壘上由人建造的部分：北之洞窟的石砌門面、山谷的界石、歇腳處和瞭望台，以及崖上的鳥巢。
import * as THREE from 'three';
import { builder, makeMaterial, C as SHARED } from '../../shared/routes/wayside-kit.js';
import { buildLetters } from '../../shared/routes/wayside-letters.js';
import { MOUTH } from '../../shared/terrain/cliffs-plan.js';
import { ARCH } from '../../shared/terrain/cliffs-rock.js';

const { sin, cos, PI, hypot, max } = Math;
// 門面整天背光，石色調亮，和崖面相近
const C = { ...SHARED, stone:'#f2e4c6', stoneWarm:'#fff0cf', stoneDark:'#c2b496', slate:'#6e675c' };

// 門面。原點在洞口中央的地面，向外為 +Z
function portal(b) {
  const { half, spring } = MOUTH, side = (z, d) => ({ z, d, course:.78, long:[.8, 1.5] });
  for (const s of [-1, 1]) {
    const lo = (a, c) => s > 0 ? { x0:a, x1:c } : { x0:-c, x1:-a };
    b.wall({ ...lo(half, half + 2.1), y0:-.6, top:() => spring + .1, ...side(.5, 4.4) });
    b.wall({ ...lo(half + 2.1, half + 5.4), y0:-.6, top:x => 12.4 + .5 * sin(x), ...side(.2, 3.6), hex:C.stoneWarm });
    // 扶柱逐級收窄
    b.wall({ ...lo(half + 2.7, half + 4.8), y0:-.6, top:() => 3.2, ...side(2.3, 1.6), hex:C.stoneDark });
    b.wall({ ...lo(half + 3, half + 4.5), y0:3.1, top:() => 9.6, ...side(2, 1.1) });
    b.stone(C.stoneWarm, s * (half + 3.75), 3.3, 2.3, 2.5, .36, 1.9); b.stone(C.stoneWarm, s * (half + 3.75), 9.9, 1.9, 2, .4, 1.5); b.stone(C.stoneWarm, s * (half + 3.75), 12.7, .4, 3.9, .55, 4.2);
    b.turned(C.stone, [[.9, 13], [.5, 13.3], [.75, 13.8], [.5, 14.5], [.01, 15.4]], 8, s * (half + 3.75), 0, .6, { surf:2, moss:.6 });
    // 火盆
    b.turned(C.stoneDark, [[.62, -.2], [.55, .2], [.26, .4], [.24, 1.1], [.62, 1.35], [.66, 1.6], [.5, 1.6], [.45, 1.45], [.01, 1.42]], 12, s * (half + 1.2), 0, 4.6, { surf:2, moss:.3 });
    for (let i = 0; i < 5; i++) b.add(new THREE.ConeGeometry(.17, .55 + .25 * b.random(), 5), '#ff9a3c', s * (half + 1.2) + .2 * cos(i * 2.5), 1.7, 4.6 + .2 * sin(i * 2.5), { glow:1.7, sway:.05 });
  }
  b.ring({ cy:spring, r:half, t:1.75, a0:-PI / 2, a1:PI / 2, count:21, z:.7, d:4.6 });
  b.ring({ cy:spring, r:half + 1.8, t:.55, a0:-PI / 2 * .94, a1:PI / 2 * .94, count:27, z:.4, d:3.2, hex:C.stoneDark });
  // 拱頂的石匾，下有托石
  b.wall({ x0:-5.4, x1:5.4, y0:16.3, top:() => 19.6, z:.1, d:2.6, course:.8, long:[1, 1.8], hex:C.stone });
  b.stone(C.stoneWarm, 0, 18, 1.38, 8, 2.2, .3, { moss:.1 }); b.add(new THREE.BoxGeometry(7.3, 1.7, .1), C.slate, 0, 18, 1.56, { surf:0 }); b.stone(C.stoneWarm, 0, 19.9, .3, 12, .6, 3.4);
  for (const x of [-4.6, 4.6]) b.stone(C.stoneWarm, x, 16.2, 1.2, .8, 1.1, 1);
  // 門前鋪石，只在路的兩旁
  for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * b.spread(3.6, 7), z = 1.5 + (i >> 1) * .62; b.paver(C.stoneWarm, x, .07, z, b.spread(.8, 1.3), .58, { ry:b.spread(-.12, .12) }); }
}
// 界石：直立的大石板。向 ±Z
function marker(b) {
  b.stone(C.stoneDark, 0, .1, 0, 3, .7, 1.5); b.stone(C.stone, 0, 2.3, 0, 2.1, 4.1, .62); b.stone(C.stoneWarm, 0, 4.45, 0, 2.4, .4, .9);
  // 嵌入的深色石板，日間也看得清字
  for (const z of [-1, 1]) b.add(new THREE.BoxGeometry(1.78, 2.2, .06), C.slate, 0, 2.66, z * .32, { surf:0 });
  for (let i = 0; i < 5; i++) b.rock(C.stoneDark, b.spread(-1.8, 1.8), 0, b.spread(.7, 1.2) * (i % 2 ? 1 : -1), .5, .4, .5);
  b.leaves(C.leafDark, -.9, 1.3, .33, .25, 1.1, .05, 40, .26, [0, .2, 1]); b.leaves(C.leaf, 1, .5, 0, .3, .4, .5, 30, .28);
}
function lantern(b) {
  b.stone(C.stoneDark, 0, .2, 0, .8, .5, .8); b.stone(C.stone, 0, 1.05, 0, .36, 1.4, .36); b.stone(C.stoneWarm, 0, 1.8, 0, .72, .16, .72);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.stone(C.stone, x * .24, 2.12, z * .24, .12, .5, .12);
  b.add(new THREE.BoxGeometry(.3, .38, .3), C.glow, 0, 2.1, 0, { glow:.95 }); b.stone(C.stoneWarm, 0, 2.45, 0, .95, .2, .95); b.stone(C.stone, 0, 2.64, 0, .45, .22, .45);
}
function bench(b) { b.stone(C.stoneWarm, 0, .47, 0, 2.3, .2, .62); for (const s of [-1, 1]) b.stone(C.stoneDark, s * .8, .16, 0, .4, .46, .5); }
// 瞭望台：沿崖而上的石階和平台。平台中心為原點，石階在 +Z 一端
export const LOOK = { w:6, d:6, h:5.4, steps:15, run:.62, wide:2.3 };
function lookout(b) {
  const { w, d, h, steps, run, wide } = LOOK, x0 = -w / 2;
  for (const z of [-d / 2 + .4, d / 2 - .4]) b.wall({ x0, x1:w / 2 + 3, y0:-.8, top:() => h - .25, z, d:.8, course:.6, long:[.7, 1.3] });
  b.within(new THREE.Matrix4().makeRotationY(PI / 2).setPosition(x0 + .4, 0, 0), () => b.wall({ x0:-d / 2 + .5, x1:d / 2 - .5, y0:-.8, top:() => h - .25, d:.8, course:.6, long:[.7, 1.3] }));
  for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) b.paver(C.stoneWarm, x0 + .5 + i, h, -d / 2 + .5 + j, .98, .98);
  for (let i = 0; i < steps; i++) { const y = h * (i + 1) / (steps + 1), z = d / 2 + run * (steps - i - .5); b.stone(i % 3 ? C.stone : C.stoneWarm, x0 + wide / 2, y / 2 - .4, z, wide, y + .8, run + .04); }
  // 矮牆只留石階口
  b.wall({ x0, x1:w / 2, y0:h - .1, top:() => h + .85, z:-d / 2 + .25, d:.45, course:.45 });
  b.within(new THREE.Matrix4().makeRotationY(PI / 2).setPosition(x0 + .25, 0, 0), () => b.wall({ x0:-d / 2 + .4, x1:d / 2 - .2, y0:h - .1, top:() => h + .85, d:.45, course:.45 }));
  b.wall({ x0:x0 + wide + .2, x1:w / 2, y0:h - .1, top:() => h + .85, z:d / 2 - .25, d:.45, course:.45 });
  b.leaves(C.leaf, x0 - .05, h * .6, 0, .05, h * .35, d * .3, 90, .34, [-1, .1, 0]);
}
function nest(b) {
  for (let i = 0; i < 46; i++) { const a = i * 2.4, r = .75 + .25 * b.random(), y = .1 + .45 * b.random(); b.log(i % 3 ? C.woodDark : C.strawDark, [r * cos(a), y, r * sin(a)], [r * cos(a + .9), y + .1, r * sin(a + .9)], .04); }
  b.turned(C.straw, [[.01, .12], [.5, .16], [.8, .38]], 10, 0, 0, 0, {}); for (let i = 0; i < 3; i++) b.add(new THREE.SphereGeometry(.15, 7, 5), '#e8efe6', .2 * cos(i * 2.1), .3, .2 * sin(i * 2.1), {});
}

export function build(kit, P, solids) {
  const items = [], kinds = {}, letters = [], g = P.ground, one = new THREE.Vector3(1, 1, 1);
  const kind = (name, far, draw) => { kinds[name] = { far, shapes:[1, 0].map(f => { const b = builder(kit, 700 + name.length * 31 + name.charCodeAt(0), f); draw(b); return b.finish(); }) }; };
  const matrix = (x, y, z, turn, k = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), one.clone().multiplyScalar(k));
  const put = (name, x, z, turn = 0, y = g(x, z)) => { items.push({ kind:name, x, y, z, m:matrix(x, y, z, turn) }); return { x, y, z, turn }; };
  const block = (o, w, d, h, dx = 0, dz = 0, low = -1) => solids.push({ kind:'box', x:o.x + dx * cos(o.turn) + dz * sin(o.turn), z:o.z - dx * sin(o.turn) + dz * cos(o.turn), w, d, turn:o.turn, y0:o.y + low, y1:o.y + h });
  const write = (o, text, y, z, size) => letters.push({ text, at:o, matrix:new THREE.Matrix4().compose(new THREE.Vector3(o.x + z * sin(o.turn), o.y + y, o.z + z * cos(o.turn)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.turn), new THREE.Vector3(size, size, 1)) });
  const read = (id, x, z, prompt, text, range = 2.8) => kit.play?.target?.({ id:'cliffs.' + id, x, z, y:g(x, z), range, prompt, use:() => kit.play.notice(text) });
  const fires = []; let view = null;

  kind('portal', [90, 520], portal); kind('marker', [40, 300], marker); kind('lantern', [30, 180], lantern); kind('bench', [30, 160], bench); kind('lookout', [55, 420], lookout); kind('nest', [30, 140], nest);
  for (const s of [1, -1]) {
    const x = P.mouthX(s), o = put('portal', x, s > 0 ? MOUTH.south : MOUTH.north, s > 0 ? 0 : PI);
    for (const q of [-1, 1]) {
      block(o, 2.1, 4.4, 9, q * (MOUTH.half + 1.05), .5); block(o, 3.4, 4, 12.6, q * (MOUTH.half + 3.75), .2); block(o, 2.1, 1.6, 3.3, q * (MOUTH.half + 3.75), 2.3);
      const fx = o.x + q * (MOUTH.half + 1.2) * cos(o.turn), fz = o.z + 4.6 * s; solids.push({ kind:'drum', x:fx, z:fz, r:.62, y0:o.y - 1, y1:o.y + 1.6 }); fires.push([fx, o.y + 2.4, fz, 13]);
    }
    write(o, '北之洞窟', 18.02, 1.63, 5); read('mouth' + s, x - s * 5, o.z + s * 4, '看石匾', s > 0 ? '北之洞窟。穿過達爾哈里地壘，便是北面的森林。' : '北之洞窟。向南穿過地壘，可到霍倫卡和起點之鎮。', 3.4);
  }
  // 山谷：界石、燈、歇腳處
  {
    const z = -287, x = P.main(z) + 6.4, o = put('marker', x, z); block(o, 2.6, 1.1, 4.4); write(o, '達爾哈里 山谷', 3.35, .37, 1.25); write(o, '起點之鎮 南', 2.55, .37, 1.15); write(o, '托爾巴納 北', 1.95, .37, 1.15);
    read('border', x - 2, z, '看界石', '南面是草原，北面是森林。前往托爾巴納的人都會在這裡歇腳。', 3.2);
    const q = put('marker', P.main(-326) - 6.6, -326); block(q, 2.6, 1.1, 4.4); write(q, '達爾哈里 山谷', 3.35, .37, 1.25);
    for (const [u, v] of [[-232, -1], [-252, 1], [-270, -1], [-298, 1], [-318, 1], [-340, -1], [-364, 1]]) { const l = put('lantern', P.main(u) + v * 5.4, u); solids.push({ kind:'drum', x:l.x, z:l.z, r:.45, y0:l.y - 1, y1:l.y + 2.7 }); fires.push([l.x, l.y + 2.1, l.z, 10]); }
    for (const [dx, u, t] of [[12, -268, .1], [15, -272, -1.2], [10.5, -273, 1.4]]) block(put('bench', P.main(u) + dx, u, t), 2.3, .62, .57);
    // 瞭望台靠着東壁
    const lz = -254, wall = P.main(lz) + P.half(lz, 1) + 3 - 9.5, e = put('lookout', wall - LOOK.w / 2, lz), { w, d, h, steps, run, wide } = LOOK;
    block(e, w + 4, d, h, 2, 0); block(e, w, .5, h + .85, 0, -d / 2 + .25); block(e, .5, d, h + .85, -w / 2 + .25, 0); block(e, w - wide - .2, .5, h + .85, wide / 2 + .1, d / 2 - .25);
    solids.push({ kind:'ramp', x:e.x - w / 2 + wide / 2, z:e.z + d / 2 + steps * run / 2, w:wide, d:steps * run + .1, turn:0, y0:e.y, y1:e.y + h });
    view = { x:e.x - w / 2 + wide / 2, z0:e.z + d / 2 + steps * run + 1.5, z1:e.z + d / 2 - 1, y:e.y + h, cx:e.x + 1, cz:e.z };
    kit.play?.target?.({ id:'cliffs.look', x:e.x, z:e.z, y:e.y + h, range:2.6, prompt:'眺望', use:() => kit.play.notice('谷風由北面吹來，帶着松木的氣味。崖上的鳥正在築巢。') });
  }
  // 鳥巢：放在向外伸出的層面上
  for (const [x, z] of [[62, -240], [126, -300], [-135, -232], [-98, -232], [-664, -232], [-712, -232], [860, -290]]) {
    const q = P.nearest(x, z), c = P.column(q.o, (q.o.buts.find(b => b.b > q.s).a + q.o.buts.find(b => b.b > q.s).b) / 2); let best = null;
    for (let k = 2; k < 7; k++) { const gap = P.out(c, k, .95) - P.out(c, k + 1, .3); if (!best || gap > best[1]) best = [k, gap]; }
    if (best[1] > 1.4) { const [u, y, v] = P.spot(c, best[0], 1, -.95); put('nest', u, v, x, y - .08); }
  }

  const { material, uniforms } = makeMaterial(kit, fires.slice(0, 11)), all = Object.values(kinds);
  const mesh = new THREE.BatchedMesh(items.length, all.reduce((n, k) => n + k.shapes.reduce((m, q) => m + q.attributes.position.count, 0), 0), 0, material);
  mesh.name = 'cliffs-props'; mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  for (const k of all) k.ids = k.shapes.map(q => mesh.addGeometry(q));
  for (const t of items) { t.id = mesh.addInstance(kinds[t.kind].ids[1]); t.level = 1; t.shown = true; mesh.setMatrixAt(t.id, t.m); }
  const words = buildLetters(kit, letters, { x:0, front:0, back:-.74 }); words.mesh.name = 'cliffs-letters';
  return { parts:[mesh, words.mesh], items, view, update(elapsed, camera, k, town) {
    const p = camera.position; uniforms.wayClock.value = elapsed; uniforms.wayFlicker.value = .92 + .07 * sin(elapsed * 9.1);
    let close = 1e9; for (const l of letters) close = Math.min(close, hypot(l.at.x - p.x, l.at.z - p.z)); words.mesh.visible = close < 120 && !town;
    let any = false;
    for (const t of items) {
      const f = kinds[t.kind].far, d = hypot(t.x - p.x, t.y - p.y, t.z - p.z) / k; let level = 0; while (level < 2 && d > f[level] + (t.level > level ? -1 : 1)) level++;
      any ||= level < 2; if (level === t.level) continue;
      if (level < 2) mesh.setGeometryIdAt(t.id, kinds[t.kind].ids[level]);
      if ((level < 2) !== t.shown) { t.shown = level < 2; mesh.setVisibleAt(t.id, t.shown); }
      t.level = level;
    }
    mesh.visible = any;
  } };
}
