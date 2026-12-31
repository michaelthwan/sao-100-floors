// 城外的五個湖和一條河：水面、蘆葦、睡蓮、岸石、棧橋、小艇、漁屋和木拱橋。世界座標。
import * as THREE from 'three';
import { useGround } from '../../shared/terrain/terrain-colour.js';
import { trailMaterial } from '../../shared/terrain/terrain-detail.js';
import { planWater, BRIDGE, TRAILS, JETTIES, HUTS, LEVEL, WALL } from '../../shared/terrain/water-plan.js';
import { buildSurface } from './water-surface.js';
import { createSet, glowMesh } from '../../shared/terrain/water-set.js';
import * as shape from '../../shared/terrain/water-shapes.js';

const { sin, cos, PI, hypot, atan2, min, max, abs, ceil } = Math, rad = PI / 180;

function trails(kit) {
  const xyz = [], normal = [], colour = [], index = [], n = new THREE.Vector3(), c = new THREE.Color(), tones = ['#93805a', '#b3a074', '#cbb888'].map(h => new THREE.Color(h));
  TRAILS.forEach((line, order) => {
    const curve = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), steps = Math.round(curve.getLength() / 1.5), across = 6;
    for (let i = 0; i <= steps; i++) {
      const p = curve.getPointAt(i / steps), t = curve.getTangentAt(i / steps), end = min(1, .15 + min(i, steps - i) / 3), base = xyz.length / 3, wide = 1.45 + .25 * sin(i * .43 + order * 2) + .16 * sin(i * 1.27);
      for (let k = 0; k <= across; k++) {
        const e = k / across * 2 - 1, s = e * wide * (1 + .14 * sin(i * 2.1 + k * 3.7)), x = p.x - t.z * s, z = p.z + t.x * s, v = .5 + .5 * sin(i * .83 + k * 1.9 + order) * cos(i * .37 - k);
        xyz.push(x, kit.height(x, z) + .06, z); kit.terrain.normal(x, z, n); normal.push(n.x, n.y, n.z);
        c.copy(tones[0]).lerp(tones[1], min(1, v * 1.6)).lerp(tones[2], max(0, 1 - abs(e) * 1.6) * .7);
        colour.push(c.r, c.g, c.b, k === 0 || k === across ? 0 : (abs(e) > .5 ? .55 + .25 * v : .9) * end);
        if (i && k) { const a = base + k, b = a - across - 1; index.push(b - 1, b, a, b - 1, a, a - 1); }
      }
    }
  });
  const g = new THREE.BufferGeometry();
  for (const [name, data, size] of [['position', xyz, 3], ['normal', normal, 3], ['color', colour, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  g.setIndex(index);
  const m = new THREE.Mesh(g, trailMaterial(useGround(kit), kit));
  m.receiveShadow = true; m.name = 'water-trails';
  return m;
}

export async function build(kit) {
  const { height, terrain:T, play } = kit, plan = planWater(kit), set = createSet(kit, 'water-props', 4100), { solids } = set, random = kit.randomizer(907), spread = (a, b) => a + (b - a) * random();
  useGround(kit);
  await kit.pause();
  const read = (id, x, z, prompt, text, range = 2.6, y) => play?.target({ id:'water.' + id, x, z, y, range, prompt, use:() => play.notice(text) });

  // ---- 木拱橋
  const busy = [];   // 不放蘆葦的地方：[x, z, 半徑]
  {
    const { L, W } = BRIDGE, s0 = (() => { let best = 1e9, at = 0; for (let s = plan.from; s < plan.to; s += 1) { const p = plan.at(s), d = hypot(p.x - BRIDGE.x, p.z - BRIDGE.z); if (d < best) { best = d; at = s; } } return plan.at(at); })();
    const turn = atan2(-s0.fx, -s0.fz) , o = { x:BRIDGE.x, z:BRIDGE.z, turn };   // 局部 X 橫過河面
    set.kind('bridge', [60, 620], shape.bridge(BRIDGE)); set.put('bridge', o.x, o.z, turn, { y:0 });
    const n = 20, w = L / n;
    for (let i = 0; i < n; i++) {
      const a = -L / 2 + i * w, y0 = shape.arch(a, L), y1 = shape.arch(a + w, L), rise = y1 >= y0;
      set.ramp(o, W, w + .04, min(y0, y1), max(y0, y1), a + w / 2, 0, rise ? -PI / 2 : PI / 2);
      for (const s of [1, -1]) set.block(o, w + .04, .24, min(y0, y1) - .3, max(y0, y1) + 1.1, a + w / 2, s * (W / 2 - .1));
    }
    for (const e of [1, -1]) set.light(o, e * (L / 2 - .5), 4.35, e * (W / 2 - .12), 7, 2);
    busy.push([o.x, o.z, 5], ...[1, -1].flatMap(e => [.3, .5].map(k => [...set.local(o, e * L * k, 0), 5])));
    const [x, z] = set.local(o, 0, 0); read('bridge', x, z, '看河面', '河水由大湖流出，往南流到樓層的邊緣。', 2.6, shape.arch(0, L));
  }

  // ---- 棧橋、小艇和漁屋
  const docks = JETTIES.map((j, i) => {
    const lake = plan.lakes[j.lake], [x, z] = plan.shore(lake, j.a * rad, 1.4), [ix, iz] = plan.shore(lake, j.a * rad, -14), l = hypot(ix - x, iz - z), o = { x, z, turn:atan2((ix - x) / l, (iz - z) / l) }, L = j.L, y = shape.DECK;
    set.kind('jetty' + i, [42, 420], shape.jetty(L)); set.put('jetty' + i, x, z, o.turn, { y:0 });
    set.block(o, 2, L + 1.6, y - .4, y, 0, L / 2 - .8);
    for (const s of [1, -1]) set.block(o, .16, L - .4, y - .3, y + 1.05, s * 1.04, L / 2 + .1);
    set.block(o, 2.2, .16, y - .3, y + 1.05, 0, L - .15);
    set.light(o, .7, y + 1.6, L - .2, 6.5, LEVEL);
    busy.push([x, z, 5], [...set.local(o, 0, 7), 5], [...set.local(o, 0, L), 6]);
    const b = set.local(o, i % 2 ? 2.15 : -2.15, L - 3.4); set.put('boat', ...b, o.turn + spread(-.08, .08) + (i === 1 ? PI : 0), { y:LEVEL + .02 });
    read('jetty' + i, ...set.local(o, 0, L - 1.2), '看湖面', ['對岸是漁屋。湖水清得看得見水草。', '小艇繫得很牢，主人今天沒有出湖。', '湖心很深，水色由綠轉藍。', '水面上有幾圈漣漪，魚在下面。'][i], 2.4, y);
    return o;
  });
  set.kind('boat', [40, 420], shape.boat);
  { const [x, z] = plan.shore(plan.lakes[0], 35 * rad, -30); set.put('boat', x, z, .8, { y:LEVEL + .02 }); const q = plan.shore(plan.lakes[2], 200 * rad, 2.6); set.put('boat', ...q, 1.2, { y:height(...q) + .16, lean:.06 }); set.block({ x:q[0], z:q[1], turn:1.2 }, 1.4, 4.1, 1, 2.5); busy.push([...q, 5]); }
  HUTS.forEach((h, i) => {
    const d = docks[h.jetty], { w, d:D, floor:f, porch } = shape.HUT, [x, z] = set.local(d, h.dx, -5.4), o = { x, z, turn:d.turn };
    set.kind('hut' + i, [48, 700], shape.hut(i)); set.put('hut' + i, x, z, o.turn, { y:0 });
    set.block(o, w, D, 0, f + 5.2); set.block(o, w, porch, 0, f, 0, D / 2 + porch / 2);
    for (const s of [1, -1]) set.block(o, .14, porch - .2, f - .3, f + .95, s * (w / 2 - .1), D / 2 + porch / 2 - .1);
    set.block(o, 2.1, .14, f - .3, f + .95, -1.55, D / 2 + porch - .25); set.drum(o, .35, 1, f + .85, 2.2, D / 2 + .5);
    set.block(o, 1.7, .5, 1, f - .3, 1.1, D / 2 + porch + .2);
    set.block(o, 2.9, 1, 1, 3.8, -w / 2 - 2.4, .6, .25);
    set.light(o, 1.95, f + 1.6, D / 2 + porch - .3, 7.5, 1.95);
    busy.push([x, z, 9], [...set.local(o, 0, 5), 6]);
    read('hut' + i, ...set.local(o, .9, D / 2 + .7), '敲門', ['屋內沒有人。門上掛着一塊木牌：「出湖，日落前回來。」', '門鎖着。窗邊的魚乾還很新鮮。'][i], 1.9, f);
  });
  const clear = (x, z, r = 0) => busy.every(b => hypot(x - b[0], z - b[1]) > b[2] + r) && T.roadAll(x, z) > 6 + r && hypot(x, z) < 1432;

  // ---- 岸邊的植物和石頭。沿水線成群，疏密不一
  for (const k of [0, 1, 2]) { set.kind('reeds' + k, [38, 190], shape.reeds(k)); set.kind('stones' + k, [40, 210], shape.stones(k)); }
  for (const k of [0, 1]) set.kind('lilies' + k, [40, 170], shape.lilies(k));
  function bank(at, length, seed) {
    for (let s = 0; s < length; s += spread(3.2, 4.8)) {
      const mood = sin(s * .021 + seed) + .7 * sin(s * .057 + seed * 2.3) + .3 * sin(s * .13 + seed), pick = random();
      const at1 = wet => { const [x, z, turn] = at(s, wet); return [x, z, turn]; };
      if (mood > -.1) {
        const [x, z, turn] = at1(spread(-3.6, -2.4)); if (clear(x, z) && height(x, z) < 1.12) set.put('reeds' + (random() * 3 | 0), x, z, turn + spread(-.2, .2), { y:max(.25, height(x, z) - .1), size:spread(.8, 1.2) });
        if (mood > .8) { const [u, v] = at1(spread(-5.4, -4.4)); if (clear(u, v) && random() < .6) set.put('reeds1', u, v, turn + PI, { y:.2, size:spread(.9, 1.15) }); }
      } else if (pick < .62) { const [x, z, turn] = at1(spread(-2.5, 1.5)); if (clear(x, z)) set.put('stones' + (random() * 3 | 0), x, z, turn + spread(-.4, .4), { size:spread(.6, 1.25) }); }
      if (mood > -.2 && random() < .34) { const [x, z] = at1(spread(-13, -7)); if (clear(x, z, 1) && [0, 1, 2, 3].every(q => height(x + 2.4 * cos(q * 1.57), z + 2.4 * sin(q * 1.57)) < .82)) set.put('lilies' + (random() < .35 ? 1 : 0), x, z, random() * 6, { y:LEVEL + .012 }); }
    }
  }
  // 局部 +Z 朝水
  plan.lakes.forEach((lake, n) => { const r = (lake[2] + lake[3]) / 2; bank((s, wet) => { const t = s / r, [x, z] = plan.shore(lake, t, wet); return T.wetland(x, z) < wet - 1.5 ? [0, 9e3, 0] : [x, z, atan2(lake[0] - x, lake[1] - z)]; }, r * PI * 2, n * 1.7); });
  for (const side of [1, -1]) bank((s, wet) => { const p = plan.at(plan.from + s), o = (13 + wet) * side, x = p.x - p.fz * o, z = p.z + p.fx * o; return T.wetland(x, z) < wet - 1.5 ? [0, 9e3, 0] : [x, z, atan2(p.fz * side, -p.fx * side)]; }, plan.to - plan.from, side * 3 + 9);

  // ---- 深水邊界。人可以涉水，水深過膝便走不過去；高 1.5 公尺，不阻棧橋和拱橋
  const wall = (ax, az, bx, bz) => { const x = (ax + bx) / 2, z = (az + bz) / 2, l = hypot(bx - ax, bz - az); if (T.wetland(x, z) < WALL - 1.2) return; solids.push({ kind:'box', x, z, w:l + .3, d:.7, turn:atan2(-(bz - az), bx - ax), y0:-2, y1:1.5 }); };
  for (const lake of plan.lakes) { const n = ceil((lake[2] + lake[3]) * PI / 5); for (let i = 0; i < n; i++) wall(...plan.shore(lake, i / n * PI * 2, WALL), ...plan.shore(lake, (i + 1) / n * PI * 2, WALL)); }
  for (const side of [1, -1]) { const n = ceil((plan.to - plan.from + 40) / 5); let last; for (let i = 0; i <= n; i++) { const p = plan.at(plan.from - 40 + (plan.to - plan.from + 40) * i / n), o = (13 + WALL) * side, q = [p.x - p.fz * o, p.z + p.fx * o]; if (last) wall(...last, ...q); last = q; } }

  const group = new THREE.Group(), surface = buildSurface(kit, plan), props = set.finish(), path = trails(kit), glow = glowMesh(kit, set.glows);
  group.add(surface.mesh, props.mesh, path, glow);
  group.userData.report = { water:surface.triangles, items:set.items.length, solids:solids.length };
  function update(dt, elapsed, camera) {
    const p = camera.position, k = kit.detail.value, town = hypot(p.x - kit.TX, p.z - kit.TZ) < kit.R;
    // 到水域的大約距離
    const d = hypot(max(0, 500 - p.x, p.x - 1390), max(0, -20 - p.z, p.z - 1210), p.y), near = d < 380 * k && !town;
    surface.mesh.visible = !(town && p.y < 22);
    surface.update(dt, camera, near);
    props.update(elapsed, camera); if (d > 700 * max(1, k) || town) props.mesh.visible = false;
    path.visible = near && p.y < 160; glow.visible = near && kit.lamp.value > .02;
  }
  return { group, world:true, solids, update, info:{ plan, docks, kinds:set.kinds, items:set.items } };
}

export default { name:'water', group:'outer', priority:20, visible:distance => true, space:'world', build };
