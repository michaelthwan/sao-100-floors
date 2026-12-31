// 城外路旁的景物：石橋、路牌、木欄、營地、遺跡、石龕、貨車和觀景台。世界座標。
// 模型收進一個 BatchedMesh，逐件剔除和換級；另有文字、火焰、煙和地上的燈光各一次繪製。
import * as THREE from 'three';
import { builder, makeMaterial } from '../../shared/routes/wayside-kit.js';
import * as shape from '../../shared/routes/wayside-shapes.js';
import { route, faceX, faceZ, toRoad, ruinTurn, WEST, MAIN } from '../../shared/routes/wayside-spots.js';
import { buildFire } from './wayside-fire.js';
import { buildLetters } from '../../shared/routes/wayside-letters.js';

const { sin, cos, PI, hypot, max, min, round } = Math;

export async function build(kit) {
  const { height, terrain, plan, play } = kit, random = kit.randomizer(613), spread = (a, b) => a + (b - a) * random();
  const roads = { west:route(plan.roads.west), main:route(plan.roads.main), raizel:route(plan.roads.raizel), last:route(plan.roads.last) };
  const kinds = {}, items = [], solids = [], fires = [], letters = [], spots = [];
  // steps 為換粗版和隱藏的距離
  let seed = 100;
  const kind = (name, steps, make) => { const s = seed += 7; kinds[name] = { steps, make:fine => { const p = builder(kit, s, fine); make(p); return p.finish(); } }; };
  const up = new THREE.Vector3(0, 1, 0), spin = new THREE.Quaternion();
  function put(name, x, z, turn = 0, { y = height(x, z), size = 1, slope = 0 } = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), spin.setFromAxisAngle(up, turn), new THREE.Vector3(size, size, size));
    // 沿局部 X 隨地勢傾斜，直柱保持垂直
    if (slope) m.elements[1] = slope;
    items.push({ kind:name, x, y, z, m });
    return m;
  }
  const local = (o, dx, dz) => [o.x + dx * cos(o.turn) + dz * sin(o.turn), o.z - dx * sin(o.turn) + dz * cos(o.turn)];
  const block = (o, w, d, y1, dx = 0, dz = 0, turn = 0, y0 = -1) => { const [x, z] = local(o, dx, dz), y = o.y ?? height(o.x, o.z); solids.push({ kind:'box', x, z, w, d, turn:o.turn + turn, y0:y + y0, y1:y + y1 }); };
  const drum = (o, r, y1, dx = 0, dz = 0) => { const [x, z] = local(o, dx, dz), y = o.y ?? height(o.x, o.z); solids.push({ kind:'drum', x, z, r, y0:y - 1, y1:y + y1 }); };
  const light = (o, dx, y, dz, r) => { const [x, z] = local(o, dx, dz); fires.push([x, (o.y ?? height(o.x, o.z)) + y, z, r]); };
  const read = (id, x, z, prompt, text, range = 2.8) => play?.target({ id:'wayside.' + id, x, z, range, prompt, use:() => play.notice(text) });
  const near = (o, dx, dz, turn = 0) => { const [x, z] = local(o, dx, dz); return { x, z, turn:o.turn + turn }; };

  // ---- 石橋
  {
    const B = terrain.BRIDGE, t = roads.west.at(350), turn = faceX(t.fx, t.fz), L = 13.4, W = 6.6;
    const a = height(B.x - t.fx * L / 2, B.z - t.fz * L / 2), b = height(B.x + t.fx * L / 2, B.z + t.fz * L / 2);
    const deck = x => { const u = min(1, max(0, x / L + .5)); return a + (b - a) * u + .04 + .78 * sin(u * PI) ** 2; };
    kind('bridge', [48, 420], p => shape.bridge(p, { deck, L, W }));
    put('bridge', B.x, B.z, turn, { y:0 });
    const o = { x:B.x, z:B.z, turn, y:0 }, n = 14, w = L / n;
    for (let i = 0; i < n; i++) {
      const x0 = -L / 2 + i * w, x1 = x0 + w, y0 = deck(x0), y1 = deck(x1), rise = y1 >= y0, [x, z] = local(o, (x0 + x1) / 2, 0);
      solids.push({ kind:'ramp', x, z, w:W - .8, d:w + .02, turn:faceZ(rise ? -t.fx : t.fx, rise ? -t.fz : t.fz), y0:min(y0, y1), y1:max(y0, y1) });
      solids.push({ kind:'box', x, z, w:w + .02, d:W, turn, y0:0, y1:min(y0, y1) - .03 });
      for (const s of [1, -1]) block(o, w + .02, .46, max(y0, y1) + .74, (x0 + x1) / 2, s * (W / 2 - .2), 0, 0);
    }
    for (const s of [1, -1]) { for (const e of [1, -1]) block(o, .84, .84, deck(e * L / 2) + 1.3, e * (L / 2 - .1), s * (W / 2 - .16), 0, 0); light(o, s * (L / 2 - .1), deck(s * L / 2) + 1.55, s * (W / 2 - .16), 5.5); }
  }

  // ---- 路牌。箭頭依道路方向，板面向路心轉 38 度，走近時看得見字
  const far = m => `${max(10, round(m / 10) * 10)} 公尺`, TOWN = '起點之鎮', V = terrain.VILLAGE;
  let mid = 0; { let best = 1e9; for (let s = 400; s < 700; s += 2) { const q = roads.west.at(s), d = hypot(q.x - V.x, q.z - V.z); if (d < best) { best = d; mid = s; } } }
  const tol = roads.main.total + 60, tower = roads.main.total + roads.last.total + 260;
  function sign(name, road, spot, arms) {
    const t = road.at(spot.s, spot.side, spot.off), turn = toRoad(t), o = { x:t.x, z:t.z, turn }, inward = [t.fz * spot.side, -t.fx * spot.side];
    const placed = arms.map(([text, way, dir], i) => {
      let dx = dir ? dir[0] : t.fx * way, dz = dir ? dir[1] : t.fz * way;
      if (!dir) { const c = cos(.66), k = sin(.66); dx = dx * c + inward[0] * k; dz = dz * c + inward[1] * k; }
      return { text, y:2.3 - i * .5, turn:faceX(dx, dz) - turn };
    });
    kind('sign-' + name, [24, 170], p => shape.signpost(p, { arms:placed }));
    const m = put('sign-' + name, t.x, t.z, turn);
    for (const arm of placed) letters.push({ text:arm.text, matrix:m.clone().multiply(new THREE.Matrix4().makeRotationY(arm.turn).setPosition(0, arm.y, 0)), at:t });
    drum(o, .16, 2.9); light(o, 0, 2.36, -.43, 3.6);
    read(name, t.x, t.z, '看路牌', placed.map(a => a.text).join('；'));
  }
  const [w0, w1, w2] = WEST.signs, [m0, m1] = MAIN.signs;
  sign('gate', roads.west, w0, [[`霍倫卡村 ${far(mid - w0.s)}`, 1], [`${TOWN} ${far(w0.s + 10)}`, -1]]);
  { const r = roads.raizel.at(12), l = hypot(r.fx, r.fz); sign('fork', roads.west, w1, [[`霍倫卡村 ${far(mid - w1.s)}`, 1], [`雷傑爾 ${far(roads.raizel.total + 60)}`, 0, [r.fx / l, r.fz / l]], [`${TOWN} ${far(w1.s)}`, -1]]); }
  sign('village', roads.west, w2, [[`霍倫卡村 ${far(mid - w2.s)}`, 1], [`${TOWN} ${far(w2.s)}`, -1]]);
  sign('north', roads.main, m0, [[`托爾巴納 ${far(tol - m0.s)}`, 1], [`${TOWN} ${far(m0.s + 40)}`, -1]]);
  sign('hill', roads.main, m1, [[`托爾巴納 ${far(tol - m1.s)}`, 1], [`迷宮塔 ${far(tower - m1.s)}`, 1], [`${TOWN} ${far(m1.s + 40)}`, -1]]);

  // ---- 木欄
  for (let i = 0; i < 4; i++) kind('fence' + i, [26, 150], shape.fence(i));
  for (const [name, set] of [['west', WEST], ['main', MAIN]]) for (const f of set.fences) {
    const road = roads[name], n = round((f.to - f.from) / shape.FENCE), sway = random() * 6, at = i => { const s = f.from + (f.to - f.from) * i / n; return road.at(s, f.side, f.off + .45 * sin(s * .13 + sway)); };
    for (let i = 0; i < n; i++) {
      if (i && random() < .07) continue;
      const a = at(i), b = at(i + 1), l = hypot(b.x - a.x, b.z - a.z), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, ya = height(a.x, a.z), yb = height(b.x, b.z), turn = faceX((b.x - a.x) / l, (b.z - a.z) / l);
      put('fence' + (random() < .5 ? 0 : 1 + (random() * 3 | 0)), x, z, turn, { y:(ya + yb) / 2, slope:(yb - ya) / l });
      solids.push({ kind:'box', x, z, w:l + .1, d:.16, turn, y0:min(ya, yb) - .3, y1:max(ya, yb) + 1.05 });
    }
  }

  // ---- 石燈、貨車、歇腳處
  kind('lantern', [22, 200], shape.lantern);
  for (const [road, set] of [[roads.west, WEST], [roads.main, MAIN]]) for (const s of set.lanterns) { const t = road.at(s.s, s.side, s.off), o = { x:t.x, z:t.z, turn:toRoad(t, spread(-.2, .2)) }; put('lantern', o.x, o.z, o.turn); block(o, .7, .66, 1.8); light(o, 0, 1.35, 0, 4.5); }
  kind('haycart', [26, 240], shape.haycart); kind('brokencart', [26, 200], shape.brokencart); kind('rest', [24, 180], shape.rest);
  for (const [road, set] of [[roads.west, WEST], [roads.main, MAIN]]) {
    const t = road.at(set.hay.s, set.hay.side, set.hay.off), o = { x:t.x, z:t.z, turn:faceX(t.fx, t.fz) + .5 * set.hay.side };
    put('haycart', o.x, o.z, o.turn); block(o, 2.7, 1.9, 1.7); block(o, 1.5, 1.1, .75, 1.9);
    const r = road.at(set.rest.s, set.rest.side, set.rest.off), q = { x:r.x, z:r.z, turn:toRoad(r, .12) };
    put('rest', q.x, q.z, q.turn); block(q, 1.95, .6, .46, 0, -.02); block(q, 1.95, .1, 1, 0, -.3); drum(q, .3, .5, 1.6, .35); drum(q, .4, .45, -1.5, -.1);
  }
  { const t = roads.west.at(WEST.broken.s, WEST.broken.side, WEST.broken.off), o = { x:t.x, z:t.z, turn:faceX(t.fx, t.fz) + .35 }; put('brokencart', o.x, o.z, o.turn); block(o, 2.6, 1.7, 1.3); block(o, .7, .6, .5, 1.35, 1.35); read('cart', ...near2(o, .4, 1.4), '看貨車', '輪子掉了。車主大概走去村裡找人幫忙。'); }
  function near2(o, dx, dz) { return local(o, dx, dz); }

  // ---- 石龕
  {
    const t = roads.west.at(WEST.shrine.s, WEST.shrine.side, WEST.shrine.off), o = { x:t.x, z:t.z, turn:toRoad(t, .15) };
    kind('shrine', [28, 220], shape.shrine); put('shrine', o.x, o.z, o.turn);
    block(o, 1.9, 1.6, .47, 0, 0); block(o, 1.5, 1.2, 2.6, 0, -.1); light(o, 0, 1.15, .3, 5);
    const [x, z] = local(o, 0, 1.5); read('shrine', x, z, '看石龕', '石座上刻著：願遠行的人平安歸來。', 2.4);
  }

  // ---- 遺跡
  kind('ruinarch', [42, 480], shape.ruinarch); kind('ruinwall', [34, 300], shape.ruinwall); kind('tall', [30, 420], shape.column(5.2)); kind('short', [28, 260], shape.column(2.3)); kind('drums', [28, 220], shape.drums); kind('floor', [30, 90], shape.floor);
  const pillar = (name, q, h) => { put(name, q.x, q.z, q.turn); block(q, 1.3, 1.3, .3); drum(q, .46, h); };
  const fallen = q => { put('drums', q.x, q.z, q.turn); block(q, 4, .8, .72, 1.5, 0); block(q, 1.1, 1, .5, 4, .3); };
  const remains = q => { put('ruinwall', q.x, q.z, q.turn); block(q, 1.8, .9, 1, -2.5, 0); block(q, .8, .9, .85, -1.15, 0); block(q, 3.9, .9, 2.4, 1.2, 0); };
  {
    // 拱門斜對來路，由城門方向走來時正好看見拱洞
    const t = roads.west.at(WEST.ruins.s, 1, WEST.ruins.off), o = { x:t.x, z:t.z, turn:ruinTurn(t) };
    put('ruinarch', o.x, o.z, o.turn); block(o, 4.2, 1.3, 5, -4.15, 0); block(o, 3, 1.3, 2.4, 3.5, 0);
    for (const s of [1, -1]) drum(o, .3, 3.2, s * 2.1, .72);
    put('floor', ...local(o, 0, 3), o.turn); put('floor', ...local(o, .6, -4.4), o.turn + .1);
    pillar('tall', near(o, -4.6, -6.2), 5.6); pillar('short', near(o, 4.4, -6.8, .5), 2.4); pillar('short', near(o, 5.4, 6, 1.1), 2.4); fallen(near(o, -7.6, 4.6, .5)); remains(near(o, 7.8, -2.4, -1.25));
    const [x, z] = local(o, 0, 1.4); read('ruins', x, z, '看拱門', '拱石上有磨平的字跡，只認得出「王」和「浮空」。', 3);
  }
  {
    const t = roads.main.at(MAIN.columns.s, MAIN.columns.side, MAIN.columns.off), o = { x:t.x, z:t.z, turn:toRoad(t, .5) };
    pillar('tall', near(o, -3.4, 0), 5.6); pillar('tall', near(o, .4, -.6, .3), 5.6); pillar('short', near(o, 4, -.2, .8), 2.4); fallen(near(o, -1.4, 4.6, -.3)); remains(near(o, .6, -4.6, .06)); put('floor', ...local(o, .4, 1.6), o.turn);
  }

  // ---- 營地。帳篷和木座圍著火，開口向路
  let camp;
  {
    const t = roads.west.at(WEST.camp.s, WEST.camp.side, WEST.camp.off), o = { x:t.x, z:t.z, turn:toRoad(t) };
    kind('tent', [30, 260], shape.tent); kind('firepit', [24, 160], shape.firepit); kind('tripod', [24, 160], shape.tripod); kind('logseat', [24, 160], shape.logseat); kind('stores', [24, 180], shape.stores); kind('pennon', [30, 420], shape.pennon);
    const a = near(o, -3.5, -2.5, .75), b = near(o, 2.6, -4, -.35);
    for (const q of [a, b]) { put('tent', q.x, q.z, q.turn); for (const s of [1, -1]) block(q, .5, 2.9, 1, s * 1.05, 0); block(q, 2.4, .3, 1.8, 0, -1.5); }
    put('firepit', o.x, o.z, o.turn); put('tripod', o.x, o.z, o.turn); drum(o, .72, .4);
    for (const [dx, dz, r] of [[-2.1, .9, 1.25], [2.1, .7, -1.2], [.3, 2.5, .05]]) { const q = near(o, dx, dz, r); put('logseat', q.x, q.z, q.turn); block(q, 1.9, .46, .43); }
    const s = near(o, 5, -1.4, -.6); put('stores', s.x, s.z, s.turn); block(s, 1.5, .7, .55, .3, 0); drum(s, .33, .84, -.75, .05);
    const f = near(o, -5.6, .4); put('pennon', f.x, f.z, f.turn); drum(f, .1, 5.4);
    light(o, 0, .75, 0, 9); camp = { x:o.x, y:height(o.x, o.z), z:o.z };
    read('camp', o.x, o.z, '烤火', '火堆還暖著。旅人習慣留下柴火給下一位。', 2.4);
  }

  // ---- 觀景台。西路的一座沿小溪望向池塘，主街道的一座回望起點之鎮
  kind('lookout', [32, 260], shape.lookout);
  const views = [[roads.west, WEST.lookout, terrain.POND.x, terrain.POND.z, '小溪由這裡流向東面的池塘。'], [roads.main, MAIN.lookout, kit.TX, kit.TZ, '城牆之內是起點之鎮，鐘塔在正中央。']];
  views.forEach(([road, s, vx, vz, text], i) => {
    const t = road.at(s.s, s.side, s.off), l = hypot(vx - t.x, vz - t.z), turn = faceZ((vx - t.x) / l, (vz - t.z) / l), { r, back } = shape.LOOKOUT;
    let y = -1e9; for (let k = 0; k < 40; k++) for (const e of [.35, .7, 1]) { const [x, z] = local({ x:t.x, z:t.z, turn }, r * e * sin(k / 40 * PI * 2), max(back, r * e * cos(k / 40 * PI * 2))); y = max(y, height(x, z)); }
    y += .05;
    const o = { x:t.x, z:t.z, turn, y };
    put('lookout', o.x, o.z, turn, { y });
    const n = 10, a1 = Math.acos(back / r);
    for (let k = 0; k < 7; k++) { const z = back + (r - back) * (k + .5) / 7; block(o, 2 * Math.sqrt(r * r - z * z), (r - back) / 7 + .02, 0, 0, z, 0, -2); }
    for (let k = 0; k < n; k++) { const a = -a1 * .9 + 1.8 * a1 * (k + .5) / n; block(o, 1.8 * a1 * r / n + .05, .5, .86, r * sin(a), r * cos(a), a, -2); }
    block(o, 3, .62, -.13, 0, back - .56, 0, -2); block(o, 1.95, .6, .46, 0, .08); block(o, 1.95, .1, 1, 0, -.18); drum(o, .4, .92, 1.9, .95);
    const f = near(o, -3.9, -1.2); if (i) { put('pennon', f.x, f.z, faceX(t.fx, t.fz)); drum(f, .1, 5.4); }
    play?.target({ id:'wayside.view' + i, x:o.x, z:o.z, y, range:2.6, prompt:'眺望', use:() => play.notice(text) });
    spots.push({ x:o.x, y, z:o.z, turn, lowest:min(...[-1, 0, 1].map(k => { const [x, z] = local(o, k, back - .95); return height(x, z) - y; })) });
  });

  // ================= 組成網格
  const group = new THREE.Group(), { material, uniforms } = makeMaterial(kit, fires);
  const used = Object.values(kinds); for (const k of used) k.shapes = [k.make(1), k.make(0)];
  const mesh = new THREE.BatchedMesh(items.length, used.reduce((n, k) => n + k.shapes.reduce((m, g) => m + g.attributes.position.count, 0), 0), 0, material);
  mesh.name = 'wayside-props'; mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  for (const k of used) { k.ids = k.shapes.map(g => mesh.addGeometry(g)); k.triangles = k.shapes.map(g => g.attributes.position.count / 3); }
  for (const t of items) { t.id = mesh.addInstance(kinds[t.kind].ids[0]); t.level = 0; t.shown = true; mesh.setMatrixAt(t.id, t.m); }
  const words = buildLetters(kit, letters, shape.SIGN_FACE), fire = buildFire(kit, camp, fires);
  group.add(mesh, words.mesh, ...fire.parts);

  const seen = new THREE.Vector3(1e9, 0, 0); let scale = 0;
  function update(dt, elapsed, camera) {
    const p = camera.position;
    uniforms.wayClock.value = elapsed;
    uniforms.wayFlicker.value = .9 + .07 * sin(elapsed * 9.1) + .05 * sin(elapsed * 14.7 + 1.3);
    // 人在城內時只留最近的粗版，省下繪製量
    const town = hypot(p.x - kit.TX, p.z - kit.TZ) < 520, k = kit.detail.value * (kit.phone ? .7 : 1) * (town ? .45 : 1);
    fire.update(elapsed, camera, k); 
    if (k === scale && p.distanceToSquared(seen) < 1) return;
    scale = k; seen.copy(p);
    let close = 1e9; for (const l of letters) close = min(close, hypot(l.at.x - p.x, l.at.z - p.z));
    words.mesh.visible = close < 70 * max(1, k) && !town;
    for (const t of items) {
      const { steps, ids } = kinds[t.kind], d = hypot(t.x - p.x, t.y - p.y, t.z - p.z);
      let level = town ? 1 : 0;
      while (level < 2 && d > steps[level] * k + (t.level > level ? -1 : 1)) level++;
      if (level === t.level) continue;
      const shown = level < 2;
      if (shown) mesh.setGeometryIdAt(t.id, ids[level]);
      if (shown !== t.shown) { mesh.setVisibleAt(t.id, shown); t.shown = shown; }
      t.level = level;
    }
  }
  return { group, world:true, update, solids, info:{ kinds, items, fires, spots, camp } };
}

export default { name:'wayside', group:'outer', priority:20, visible:distance => true, space:'world', build };
