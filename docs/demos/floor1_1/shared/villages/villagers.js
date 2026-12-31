// 三個村鎮的村民：沿固定的路來回，在門前、井邊、攤位停留，入夜回家。走近會停步轉頭，可以打招呼。
// 一村一次繪製，影子一次。步伐由實際走過的距離推動，所以腳不會滑。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVELS, extras } from '../routes/folk-cast.js';
import { S, P, figure } from '../buildings/street-body.js';
import { WIDE, folkMaterial, shadeMaterial } from '../routes/folk-skin.js';
import { PEOPLE } from './villagers-plan.js';
import { ROUTES } from './villagers-routes.js';

const { sin, cos, PI, hypot, min, max, abs, atan2, round } = Math;
const linear = hex => new THREE.Color('#' + hex).toArray();
// 手勢：[左臂抬, 左肘, 右臂抬, 右肘, 左外張, 左內轉, 右外張, 右內轉]，數值沿用 street-people.js
const HOLD = {
  walk:[0, .22, 0, .22, .02, .10, .02, .10], rest:[.02, .20, .03, .24, .02, .15, .02, .15], both:[-.28, 1.62, -.28, 1.62, .62, 1.25, .62, 1.25], crossed:[.42, 1.62, .52, 1.66, .10, 1.12, .10, 1.10], clasp:[.10, 1.02, .12, 1.05, .00, .60, .00, .60],
  think:[.42, 1.60, .55, 2.18, .06, 1.12, .02, .42], tell:[.10, .60, .22, 1.10, .04, .25, .10, .15], look:[.12, .95, .30, 1.15, .02, .5, .08, .3], sell:[.35, .85, .40, .95, .10, .15, .12, .15],
  spear:[.02, .20, .10, 1.00, .02, .15, .00, .00], cane:[.04, .30, .10, .62, .03, .2, .00, .00], hang:[.02, .20, .02, .10, .02, .15, .09, .02], hug:[.34, 1.42, .34, 1.42, .06, .62, .06, .62],
};
// 隨身物。hold 為拿着時右手（或雙手）的姿勢，swing 為走路時手臂擺動的程度
const PROPS = {
  basket:{ hold:'hang', swing:.25, make(k) { if (k.level > 2) return; const x = -.215, y = .50; k.add(S.STRAW, P.ARM, new THREE.LatheGeometry([[.001, 0], [.115, 0], [.155, .15], [.145, .15], [.105, .03]].map(p => new THREE.Vector2(...p)), k.seg(14, 9, 6)).scale(.86, 1, 1.15).translate(x, y, 0), .85); if (k.level > 1) return; k.add(S.WOOD, P.ARM, new THREE.TorusGeometry(.135, .008, k.seg(5, 4), k.seg(14, 8), PI).scale(1, 1.0, 1).rotateY(PI / 2).translate(x, y + .14, 0), 1.6); k.add(S.LINEN, P.ARM, new THREE.SphereGeometry(.125, k.seg(10, 7), k.seg(5, 4), 0, PI * 2, 0, PI / 2).scale(.86, .42, 1.1).translate(x, y + .13, 0), 1.0); } },
  pail:{ hold:'hang', swing:.2, make(k) { if (k.level > 2) return; const x = -.215, y = .44; k.add(S.WOOD, P.ARM, new THREE.LatheGeometry([[.001, .01], [.105, .01], [.132, .24], [.120, .24], [.114, .20], [.001, .20]].map(p => new THREE.Vector2(...p)), k.seg(14, 9, 6)).translate(x, y, 0), 1.7); if (k.level > 1) return; for (const v of [.05, .19]) k.ring(S.METAL, P.ARM, x, y + v, 0, .110 + v * .12, .006, [PI / 2, 0, 0], .8); k.add(S.METAL, P.ARM, new THREE.TorusGeometry(.128, .005, 4, k.seg(14, 8), PI).scale(1, .66, 1).rotateY(PI / 2).translate(x, y + .235, 0), .9); } },
  jar:{ hold:'hug', swing:0, make(k) { if (k.level > 2) return; k.add(S.STRAW, P.BODY, new THREE.LatheGeometry([[.001, 0], [.07, 0], [.135, .12], [.125, .22], [.06, .30], [.075, .35], [.055, .35]].map(p => new THREE.Vector2(...p)), k.seg(16, 10, 7)).rotateX(.12).translate(0, .98, .255), .62); if (k.level < 2) k.ring(S.TRIM, P.BODY, 0, 1.12, .27, .134, .006, [PI / 2 + .12, 0, 0], 1.1); } },
  sack:{ hold:'rest', swing:.7, make(k) { if (k.level > 3) return; k.add(S.LINEN, P.BODY, new THREE.SphereGeometry(1, k.seg(12, 8, 6), k.seg(8, 6, 4)).scale(.15, .115, .29).rotateX(-.25).translate(.150, 1.515, -.125), .92); if (k.level < 2) k.add(S.LINEN, P.BODY, new THREE.ConeGeometry(.06, .10, k.seg(8, 5)).rotateX(PI / 2 - .25).translate(.150, 1.59, .18), .8); } },
  staff:{ hold:'spear', swing:.15, steady:true, make(k) { if (k.level > 4) return; const x = -.189, z = .262; k.rod(S.WOOD, P.BODY, [x, .02, z], [x + .01, 1.72, z], .015, 1.5); if (k.level < 2) k.add(S.WOOD, P.BODY, new THREE.TorusGeometry(.075, .013, k.seg(6, 4), k.seg(14, 8), PI * 1.25).rotateY(PI / 2).translate(x + .01, 1.72, z + .075), 1.5); } },
  hoe:{ hold:'spear', swing:.15, steady:true, make(k) { if (k.level > 4) return; const x = -.189, z = .262; k.rod(S.WOOD, P.BODY, [x, .02, z], [x, 1.62, z], .0145, 1.55); if (k.level < 4) k.add(S.METAL, P.BODY, new THREE.BoxGeometry(.15, .012, .17).rotateX(.35).translate(x, 1.60, z + .09), .8); } },
};
const REACH = [3.8, 7, 15, 30, 55], SIGHT = 140, BED = 20.2, DAWN = 6.2;
const limit = (v, k) => max(-k, min(k, v)), wrap = a => a - PI * 2 * round(a / (PI * 2)), smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function shape(q, level) {
  const base = figure(q.type, level), parts = q.prop ? extras(level, PROPS[q.prop].make) : [];
  if (!parts.length) return base;
  const all = mergeGeometries([base, ...parts]); base.dispose(); parts.forEach(g => g.dispose()); return all;
}

export function villagers(kit, name, [OX, OZ]) {
  const group = new THREE.Group(), random = kit.randomizer(9100 + name.length * 17), n = PEOPLE[name].length, data = new Float32Array(n * WIDE * 4);
  group.name = name + '-folk';
  const floor = (x, z, y) => kit.walk ? kit.walk.ground(x - kit.TX, z - kit.TZ, y) : kit.height(x, z);
  const people = PEOPLE[name].map((q, i) => {
    const { type } = q, prop = PROPS[q.prop], colours = q.colours.map(linear), carry = type.spear ? 'spear' : type.cane ? 'cane' : prop?.hold;
    // 每段路的累計長度
    const legs = ROUTES[name][i].map(line => { const at = line.map(([x, z]) => [x + OX, z + OZ]), sum = [0]; for (let k = 1; k < at.length; k++) sum.push(sum[k - 1] + hypot(at[k][0] - at[k - 1][0], at[k][1] - at[k - 1][1])); return { at, sum, long:sum.at(-1) }; });
    const steady = !!(type.spear || type.cane || prop?.steady), wide = type.child ? 1.02 : 1;
    const p = { i, q, legs, late:!!q.late, carry, steady, size:q.size, wide, leg:0, s:0, v:0, x:0, z:0, y:0, turn:0, phase:random() * 6, pace:0, mind:0, gaze:0, talk:0, mouth:0, speech:0, wait:0, held:0, side:.2, state:'stay', home:false, seen:false, level:LEVELS - 1, line:0, hands:HOLD.rest.slice(), at:i * WIDE * 4, off:false,
      swing:type.spear || type.cane ? .15 : prop?.swing ?? 1, beat:PI * 2 / (1.1667 * q.size * wide) };
    const [top, low, vest, cloak, trim] = colours;
    data.set([...top, i * 1.7 + n, ...low, 0, ...cloak, 0, ...linear(q.hair), 0, ...linear(q.skin), 0, ...HOLD.rest, ...linear(q.eyes), type.old ? 3 : type.child ? 2 : type.girl ? 1 : 0, ...vest, 0, ...trim, 0, 0, 0, 0, 0, 0, .5, 0, q.fill ?? 0], p.at);
    return p;
  });
  const texture = new THREE.DataTexture(data, WIDE, n, THREE.RGBAFormat, THREE.FloatType); texture.needsUpdate = true;
  const uniforms = { folk:{ value:texture }, beat:{ value:0 }, going:{ value:1 } }, shapes = people.map(p => Array.from({ length:LEVELS }, (_, l) => shape(p.q, l))), all = shapes.flat();
  const mesh = new THREE.BatchedMesh(n, all.reduce((s, g) => s + g.attributes.position.count, 0), all.reduce((s, g) => s + g.index.count, 0), folkMaterial(uniforms));
  mesh.name = name + '-people'; mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  const forms = shapes.map(l => l.map(g => mesh.addGeometry(g))), facts = shapes.map(l => l.map(g => g.index.count / 3)); all.forEach(g => g.dispose());
  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.25).rotateX(-PI / 2).translate(0, 0, .5), shadeMaterial(), n);
  shadows.name = name + '-people-shade'; shadows.receiveShadow = true; shadows.frustumCulled = false; shadows.renderOrder = 2; group.add(mesh, shadows);
  const matrix = new THREE.Matrix4(), spin = new THREE.Quaternion(), slant = new THREE.Quaternion(), lean = new THREE.Quaternion(), place = new THREE.Vector3(), scale = new THREE.Vector3(), up = THREE.Object3D.DEFAULT_UP, normal = new THREE.Vector3(), facing = new THREE.Vector3(9, 9, 9);
  let stretch = 1, clock = 0, wait = 0, hour = -99;
  function stand(p) {
    mesh.setMatrixAt(p.i, matrix.compose(place.set(p.x, p.y + .005, p.z), spin.setFromAxisAngle(up, p.turn), scale.set(p.size * p.wide, p.size, p.size * p.wide)));
    // 橋面和石階平放，草地跟著斜
    if (p.y - kit.height(p.x, p.z) > .06) lean.identity(); else lean.setFromUnitVectors(up, kit.terrain.normal(p.x, p.z, normal));
    shadows.setMatrixAt(p.i, matrix.compose(place.set(p.x, p.y + .028, p.z), lean.multiply(slant), scale.set(p.seen ? 1 : 0, 1, p.seen ? p.size * 1.73 * stretch : 0))); shadows.instanceMatrix.needsUpdate = true;
  }
  // 路上某處的位置和方向。靠右走，兩端收回中線
  const spotAt = [0, 0, 0];
  function along({ at, sum, long }, s, side) {
    s = min(long, max(0, s)); let k = 1; while (k < sum.length - 1 && sum[k] < s) k++;
    const [ax, az] = at[k - 1], [bx, bz] = at[k] ?? at[k - 1], l = sum[k] - sum[k - 1] || 1, t = (s - sum[k - 1]) / l, way = atan2(bx - ax, bz - az), o = side * smooth(0, 1.6, s) * smooth(0, 1.6, long - s);
    spotAt[0] = ax + (bx - ax) * t - cos(way) * o; spotAt[1] = az + (bz - az) * t + sin(way) * o; spotAt[2] = way; return spotAt;
  }
  const stopOf = p => p.q.stops[p.leg], face = p => { const [, , x, z] = stopOf(p), [a, b] = p.legs[p.leg].at[0]; return atan2(x + OX - a, z + OZ - b); };
  const night = () => { const h = kit.hour.value; return h > BED || h < DAWN; };
  function arrive(p, wait, put = true) { p.state = 'stay'; p.s = 0; p.v = 0; p.wait = wait ?? stopOf(p)[4] * (.8 + random() * .4); if (put) [p.x, p.z] = p.legs[p.leg].at[0]; }
  // 直接放到該時刻應在的地方，用於首次出現和改時間
  function settle(p) {
    p.home = night() && !p.late; p.leg = p.home || night() ? 0 : random() * p.legs.length | 0; p.held = 0;
    if (!p.home && !night() && random() < .45) { p.state = 'walk'; p.s = p.legs[p.leg].long * random(); [p.x, p.z, p.turn] = along(p.legs[p.leg], p.s, .2); }
    else { arrive(p); p.wait *= random(); p.turn = face(p); }
    p.y = floor(p.x, p.z, kit.height(p.x, p.z) + .4);
  }
  for (const p of people) { mesh.addInstance(forms[p.i][LEVELS - 1]); mesh.setVisibleAt(p.i, false); settle(p); stand(p); }

  // ---- 打招呼
  for (const p of people) kit.play?.target({ id:`villager-${name}-${p.i}`, get x() { return p.x; }, get z() { return p.z; }, get y() { return p.y; }, range:2.5, prompt:`向${p.q.name}打招呼`, available:() => p.seen && !p.home && !kit.inside,
    use() { const list = night() ? p.q.night : p.q.day; kit.play.notice(`${p.q.name}：「${list[p.line++ % list.length]}」`); p.speech = 3.2; } });
  const movers = people.map(p => ({ get x() { return p.x; }, get z() { return p.z; }, get y() { return p.y; }, r:.25, tall:1.7 * p.size, get off() { return p.home || p.held > 6; } }));

  function sort(eye, ahead) {
    const k = kit.detail.value; let any = false;
    for (const p of people) {
      const d = hypot(p.x - eye.x, p.y + 1 - eye.y, p.z - eye.z), hidden = (p.x - eye.x) * ahead.x + (p.z - eye.z) * ahead.z < -2 || d > 45;
      // 只在看不到門口時進出
      if (!p.home && night() && !p.late && p.leg === 0 && p.state === 'stay' && hidden) p.home = true;
      else if (p.home && !night() && hidden) { p.home = false; arrive(p, 2 + random() * 40); p.turn = face(p); p.y = floor(p.x, p.z, p.y + .4); }
      const seen = !p.home && d < SIGHT * min(k, 2) + (p.seen ? 3 : 0);
      if (seen !== p.seen) { p.seen = seen; mesh.setVisibleAt(p.i, seen); stand(p); }
      if (!seen) continue; any = true;
      let level = 0; while (level < LEVELS - 1 && d - (p.level > level ? 0 : .8) > REACH[level] * k) level++;
      if (level !== p.level) { p.level = level; mesh.setGeometryIdAt(p.i, forms[p.i][level]); }
    }
    mesh.visible = shadows.visible = any;
  }
  function live(p, dt, eye) {
    const dx = eye.x - p.x, dz = eye.z - p.z, d = hypot(dx, dz), level = abs(eye.y - 1.7 - p.y) < 2.2 && !kit.inside, toward = atan2(dx, dz), speaking = p.speech > 0, road = p.legs[p.leg], late = night();
    if (speaking) p.speech -= dt;
    const px = p.x, pz = p.z; let goal = p.turn, want = 0;
    if (p.state === 'stay') {
      goal = face(p);
      if (!speaking && !(level && d < 2.2)) p.wait -= dt;
      // 入夜後沿路回家，不再停留；守夜的人留在第一處
      if (late && p.leg === 0) p.wait = max(p.wait, 1); else if (late) p.wait = min(p.wait, 1);
      if (p.wait <= 0) { p.state = 'walk'; p.s = 0; p.v = 0; p.held = 0; }
    }
    if (p.state === 'walk') {
      // 前面有人時多讓一點
      let room = .2, slow = 1;
      for (const b of people) { if (b === p || b.home) continue; const u = b.x - p.x, v = b.z - p.z, q = u * u + v * v; if (q > 6 || u * sin(p.turn) + v * cos(p.turn) < 0 && (q > .2 || b.i > p.i)) continue; room = .36; if (q < 1.7 && b.state === 'walk' && cos(b.turn - p.turn) > .5) slow = .5; }
      const next = along(road, p.s + .6, p.side + .05); if (kit.walk?.blocked(next[0] - kit.TX, next[1] - kit.TZ, p.y)) room = 0;
      p.side += limit(room - p.side, (room ? .35 : 1) * dt);
      const way = along(road, p.s + .45, p.side), ahead = atan2(way[0] - p.x, way[1] - p.z), close = road.long - p.s; goal = close < .3 ? p.turn : ahead;
      const turnFirst = abs(wrap(goal - p.turn)), block = level && d < 1.5 && cos(toward - p.turn) > .45;
      p.held = block ? p.held + dt : max(0, p.held - dt * 2);
      want = speaking || block && p.held < 6 ? 0 : p.q.speed * (turnFirst > .9 ? 0 : 1 - turnFirst * .7) * (late ? 1.15 : 1) * slow;
      want = min(want, .16 + close * 1.1);
      p.v += limit(want - p.v, (want < p.v ? 2.6 : 1.3) * dt);
      if (p.v > 0) { p.s += p.v * dt; const now = along(road, p.s, p.side), k = min(1, 9 * dt); p.x += (now[0] - p.x) * k; p.z += (now[1] - p.z) * k; }
      if (p.s >= road.long - .02) { p.leg = (p.leg + 1) % p.legs.length; arrive(p, undefined, false); }
    }
    if (speaking || p.state === 'stay' && level && d < 2.4) { const off = wrap(toward - goal); goal = speaking ? toward : goal + off - limit(off, .7); }
    const swing = limit(wrap(goal - p.turn) * min(1, 6 * dt), (p.v > .1 ? 3.4 : 2.6) * dt); p.turn = wrap(p.turn + swing);
    const moved = hypot(p.x - px, p.z - pz), rate = dt > 0 ? abs(swing) / dt : 0, step = p.state === 'walk' ? min(1, p.v / (p.q.speed * .8)) : 0, target = max(step, min(.42, rate * .17));
    p.pace += limit(target - p.pace, 4 * dt); if (p.pace < .004) p.pace = 0;
    p.phase = (p.phase + moved * p.beat / max(.3, p.pace) + (moved ? 0 : abs(swing) * 1.6)) % (PI * 2);
    if (moved) { const y = floor(p.x, p.z, p.y); p.y += (y - p.y) * min(1, 14 * dt); }
    if (moved || abs(swing) > 1e-5) stand(p);
    // 望向走近的人
    const near = level && d < 5 && abs(wrap(toward - p.turn)) < 1.7;
    p.mind += ((near ? 1 : 0) - p.mind) * min(1, 4 * dt); if (p.mind < .002) p.mind = 0;
    p.gaze += ((near ? limit(wrap(toward - p.turn), .95) : 0) - p.gaze) * min(1, 7 * dt);
    p.talk += ((speaking && !p.steady && !p.carry ? .75 : 0) - p.talk) * min(1, 4 * dt); if (p.talk < .002) p.talk = 0;
    const tone = clock * 9 + p.i; p.mouth += ((speaking ? max(0, .35 + .4 * sin(tone) + .35 * sin(tone * 1.73 + 1)) : 0) - p.mouth) * min(1, 18 * dt); if (p.mouth < .004) p.mouth = 0;
    const o = p.at, walking = p.state === 'walk' || p.pace > .3, stopHold = stopOf(p)[5], hold = HOLD[p.carry ?? (walking ? 'walk' : stopHold ?? 'rest')];
    for (let j = 0; j < 8; j++) data[o + 20 + j] = p.hands[j] += (hold[j] - p.hands[j]) * min(1, 5 * dt);
    data[o + 15] = p.talk; data[o + 35] = p.swing * (walking ? 1 : 0); data[o + 39] = !walking && stopHold === 'look' ? .28 : 0;
    data[o + 40] = p.pace; data[o + 41] = p.phase; data[o + 42] = p.mind; data[o + 43] = p.gaze; data[o + 44] = p.mouth;
  }
  const look = new THREE.Vector3();
  function update(dt, elapsed, camera, shown) {
    group.visible = shown; const eye = camera.position, still = calm.matches, h = kit.hour.value, jump = abs(h - hour); hour = h;
    if (jump > .3 && jump < 23.5) { for (const p of people) { settle(p); stand(p); } wait = 0; }
    if (!shown) { if (people[0].seen || mesh.visible) for (const p of people) if (p.seen) { p.seen = false; mesh.setVisibleAt(p.i, false); } mesh.visible = shadows.visible = false; return; }
    uniforms.going.value = still ? 0 : 1; if (!still) { clock += dt; uniforms.beat.value = clock; }
    if (facing.distanceToSquared(kit.aim) > 1e-5) { facing.copy(kit.aim); stretch = min(3.2, hypot(facing.x, facing.z) / max(.05, facing.y)); slant.setFromAxisAngle(up, atan2(-facing.x, -facing.z)); people.forEach(stand); }
    if ((wait -= dt) <= 0) { wait = .2; camera.getWorldDirection(look); sort(eye, look); }
    // 減少動態時各人停在原處，仍可打招呼
    if (!still) for (const p of people) if (!p.home) live(p, min(dt, .1), eye);
    texture.needsUpdate = true;
  }
  return { group, movers, update, facts, people };
}
