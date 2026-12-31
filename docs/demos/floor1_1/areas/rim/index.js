// 樓層的外緣：岩石斷口、石環、六根巨柱、欄杆、雲瀑台，以及河水落入雲海的瀑布。世界座標。
import * as THREE from 'three';
import { planRim, polar, PILLARS, RAIL } from './rim-plan.js';
import { buildBody, seat } from './rim-body.js';
import { createWild } from './rim-wild.js';
import { buildFalls } from './rim-falls.js';
import { createSet } from '../../shared/terrain/water-set.js';
import * as shape from './rim-shapes.js';

const { sin, cos, PI, hypot, abs, min, max, atan2 } = Math, TAU = PI * 2;

export async function build(kit) {
  const { height, play } = kit, plan = planRim(kit), set = createSet(kit, 'rim-props', 7300), random = kit.randomizer(1500), spread = (a, b) => a + (b - a) * random(), out = t => PI - t;
  const wild = createWild(kit, shape.SPAN), land = (x, z, r) => max(r < 1489 ? height(x, z) : -9, r > 1484 ? seat(kit, plan, (atan2(x, -z) + TAU) % TAU, r) : -9), earth = () => { const v = random(); return [.92 + .16 * v, .92 + .13 * v, .94 + .08 * v]; }, leaf = () => { const v = random(); return [.82 + .26 * v, .96 + .12 * random(), .82 + .28 * (1 - v)]; };
  for (const k of [0, 1, 2]) { set.kind('rail' + k, [34, 330], shape.rail(k)); }

  // ---- 欄杆和岩石圍住整個外緣
  const { VIEW } = plan, N = 1080, S = shape.SPAN;
  for (let i = 0; i < N; i++) {
    const t = (i + .5) / N * TAU, [x, z] = polar(t, RAIL), d = abs(plan.off(x, z)), view = abs(plan.arc(t) - plan.arc(VIEW.t)), o = { x, z, turn:out(t) };
    let low = 1e9, high = -1e9; for (const e of [-1, 0, 1]) { const h = height(x + cos(o.turn) * e * S / 2, z - sin(o.turn) * e * S / 2); low = min(low, h); high = max(high, h); }
    const rough = plan.crag(t) > .30 || plan.ring(t, 34, 12) > .66;
    // 岩牆較厚，人停在石前，鏡頭不會進入石內
    if (rough) set.block(o, S + .1, 2.7, low - 3, high + 1.35, 0, -.9); else set.block(o, S + .1, .9, low - 3, high + 1.35);
    // 欄外的窄帶整條封住，由空中落下的人會被推回欄內
    if (view > shape.DECK.w / 2 + 5) set.block(o, S + .3, 12.4, low - 3, high + 4.2, 0, 6.6);
    if (d < 16 || view < shape.DECK.w / 2 + 1) continue;
    if (rough) wild.put('wall', i, x, low - .08, z, o.turn, { high:.94 + .2 * random(), tint:earth() }); else set.put('rail' + (i % 7 === 3 ? 1 : random() < .07 ? 2 : 0), x, z, o.turn, { y:(low + high) / 2 - .02 });
    // 腳下的草叢，內外兩側都有
    for (let k = 0; k < 5; k++) { const r = RAIL + (k < 3 ? (rough ? -1.9 : -.45) - .5 * random() : (rough ? 2.2 : .5) + random()), a = t + (random() - .5) * S / RAIL, [u, v] = polar(a, r); wild.put('tuft', k, u, land(u, v, r), v, random() * TAU, { size:spread(.7, 1.25), tint:leaf() }); }
  }
  // ---- 欄外的植物和散石，種在岩丘上。樹成群，迎風面稍斜
  const clear = (t, r, gap) => { const [x, z] = polar(t, r); return abs(plan.off(x, z)) > 14 + gap && abs(plan.arc(t) - plan.arc(VIEW.t)) > 6 + gap && plan.nearPillar(t) > 14 + gap && r < plan.edge(t) - 1.2; };
  const trees = []; for (let i = 0; i < 900 && trees.length < 230; i++) {
    const t = random() * TAU, r = 1490.5 + random() * 11, [x, z] = polar(t, r); if (plan.crag(t) < .22 || plan.ring(t, 31, 15) < .46 || abs(plan.arc(t)) < 70 || !clear(t, r, 2) || trees.some(o => hypot(o.x - x, o.z - z) < 3.4)) continue;
    const size = spread(.34, .68) * (r > 1498 ? .8 : 1); trees.push({ x, z }); wild.put('spruce', i, x, seat(kit, plan, t, r) - .18, z, out(t) + (random() - .5) * .8, { size, high:spread(.86, 1.1), lean:-spread(.02, .10), tint:leaf() });
    for (let k = 0; k < 2; k++) { const a = t + (random() - .5) * 3.4 / 1490, q = r + (random() - .5) * 3, [u, v] = polar(a, q); if (clear(a, q, 0) && q > 1489.6) wild.put(k ? 'fern' : 'bush', i, u, seat(kit, plan, a, q) - .06, v, random() * TAU, { size:spread(.45, .9), tint:leaf() }); }
  }
  for (let i = 0; i < 1500; i++) {
    const t = random() * TAU, r = 1489.8 + random() * 13; if (!clear(t, r, 0)) continue;
    const [x, z] = polar(t, r), y = seat(kit, plan, t, r), pick = random();
    if (pick < .24) { const size = .3 + 1.15 * random() ** 2; wild.put('boulder', i, x, y - .12 * size, z, random() * TAU, { size, tint:earth() }); }
    else if (pick < .46) wild.put('bush', i, x, y - .06, z, random() * TAU, { size:spread(.45, 1), tint:leaf() });
    else wild.put('tuft', i, x, y, z, random() * TAU, { size:spread(.8, 1.5), tint:leaf() });
  }
  // ---- 河口的石堤。地面在此低於水面，由石堤擋水
  const W = plan.water, from = (() => { for (let s = W.from; s < W.to; s += 1) { const p = W.at(s); if (hypot(p.x, p.z) > 1440) return s; } })();
  for (const side of [1, -1]) for (let s = from, i = 0; s < W.to + 3; s += 5.4, i++) {
    const p = W.at(s), q = 14.4 * side, x = p.x - p.fz * q, z = p.z + p.fx * q, r = hypot(x, z); if (r > 1501) continue;
    const o = { x, z, turn:atan2(-p.fz * side, p.fx * side) }, y = r > 1488 ? 0 : height(x, z) * .5;
    wild.put('levee', i, x, y - .15, z, o.turn, { size:spread(.96, 1.1), high:.72 + .3 * min(1, i / 5), tint:earth() });
    set.block(o, 5.6, 8.4, -2, 3.4, 0, .2);
  }
  for (let i = 0; i < 17; i++) { const s = from + 8 + random() * (W.to - from - 9), p = W.at(s), q = spread(-9.5, 9.5), x = p.x - p.fz * q, z = p.z + p.fx * q; wild.put('boulder', i, x, W.fall(x, z) - .35, z, random() * TAU, { size:spread(.7, 1.5), tint:earth() }); }

  // ---- 雲瀑台
  {
    const { w, y, back, front, run } = shape.DECK, S = w / 2, [x, z] = polar(VIEW.t, 1489), o = { x, z, turn:out(VIEW.t) }, foot = height(...set.local(o, 0, back - run)) + .02;
    set.kind('terrace', [70, 620], shape.terrace(foot)); set.put('terrace', x, z, o.turn, { y:0 });
    set.block(o, w, front - back, -3, y, 0, (front + back) / 2);
    set.ramp(o, 3.6, run + .1, foot, y, 0, back - run / 2, PI);
    for (const s of [1, -1]) { set.block(o, .6, run, -1, y + .6, s * 2.05, back - run / 2); set.block(o, .5, front - back, y - .4, y + 1.15, s * (S - .3), (front + back) / 2); set.block(o, S - 2.1, .5, y - .4, y + 1.15, s * (S + 2.1) / 2, back + .3); set.block(o, 2.3, .7, y - .1, y + .54, s * 2.6, -1.6, s * .35); }
    set.block(o, w, .5, y - .4, y + 1.15, 0, front - .3); set.drum(o, .36, y - .1, y + 1.1, 0, 6.4);
    for (const s of [1, -1]) { set.light(o, s * (S - .3), y + 1.6, front - .3, 6); set.light(o, s * 2.1, y + 1.6, back + .3, 7); }
    play?.target({ id:'rim.view', x:set.local(o, 0, 5.4)[0], z:set.local(o, 0, 5.4)[1], y, range:2.8, prompt:'眺望', use:() => play.notice('河水在這裡離開第 1 層，落入雲海。沒有人聽過水聲到底。') });
  }
  // 巨柱前的鐵門
  PILLARS.forEach((t, i) => { const [x, z] = polar(t, RAIL - 1.6); play?.target({ id:'rim.pillar' + i, x, z, range:3, prompt:'看巨柱', use:() => play.notice('這根柱承托着第 2 層。柱腳的鐵門沒有鎖孔，也推不開。') }); });

  const group = new THREE.Group(), body = await buildBody(kit, plan), falls = buildFalls(kit, plan), props = set.finish(), wilds = await wild.finish(() => new Promise(done => setTimeout(done)));
  group.add(body.mesh, props.mesh, wilds.mesh, falls.mesh);
  group.userData.report = { body:body.triangles, falls:falls.triangles, items:set.items.length, wild:wild.items.length, shapes:wilds.triangles };
  function update(dt, elapsed, camera) {
    const p = camera.position, k = kit.detail.value, r = hypot(p.x, p.z), town = hypot(p.x - kit.TX, p.z - kit.TZ) < kit.R;
    body.update(camera, k);
    if (r > 1500 - 620 * max(1, k)) { props.update(elapsed, camera); wilds.update(elapsed, camera); } else props.mesh.visible = wilds.mesh.visible = false;
    falls.update(dt, camera, k); if (town && p.y < 60) falls.mesh.visible = false;
  }
  update(0, 0, kit.camera);
  return { group, world:true, solids:set.solids, update, info:{ plan, items:set.items, kinds:set.kinds } };
}

export default { name:'rim', group:'outer', priority:30, visible:distance => true, space:'world', build };
