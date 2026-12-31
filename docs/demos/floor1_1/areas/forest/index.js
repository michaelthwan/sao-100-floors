// 橢圓草原以外的樹林。近處（212 公尺內）逐棵繪製，中距離為簡單樹，遠處為連成一片的樹冠。
// 近處和遠處各為一個 BatchedMesh，各一次繪製。灌木和蕨在鏡頭走近時才按格算出。
import * as THREE from 'three';
import { shadowBeds } from '../../shared/plants/forest-shadow.js';
import { forestPlan, TRAILS, GLADES, GIANT, trail } from '../../shared/plants/forest-plan.js';
import { FOREST, REACH, FADE, HOLES, forestShapes } from '../../shared/plants/forest-shapes.js';
import { forestSkin } from './forest-skin.js';
import { CARDS, isCard, treeCards } from '../../techniques/trees.js';
import { buildFar } from './forest-far.js';
import { createAir } from './forest-air.js';

export { forestPlan, TRAILS, GLADES, GIANT, trail };
const { hypot, floor, min, max, abs, sin, cos } = Math;
const SINK = { bush:.2, dry:.1 };   // 灌木底部的葉略埋入土
const NEAR3 = {};   // with cards only the three detailed levels remain
const CELL = 64, UNDER = 32, SEE = 176, POOL = 9000;

// 巨木：兩側的牆、樹身頂部和樹上的小樹
function giant(kit, plan) {
  const { x, z, turn, long, r, inner } = GIANT, C = cos(turn), S = sin(turn), at = (u, v = 0) => [x + u * C + v * S, z - u * S + v * C];
  const a = kit.height(...at(-14)), b = kit.height(...at(14)), tilt = Math.atan2(b - a, 28), base = min(kit.height(x, z), (a + b) / 2) - .08, solids = [];
  plan.props.push({ kind:'giant', form:0, x, z, y:base, scale:1, turn, tilt, tone:.5, wide:1, tall:1 });
  for (let i = 0; i < 8; i++) {
    const u = (i + .5) / 8 * long - long / 2, y = base + u * Math.tan(tilt), k = 1 - .16 * u / long, mid = (r + inner) / 2 * k;
    for (const s of [-1, 1]) { const [px, pz] = at(u, s * (mid - .05)); solids.push({ kind:'box', x:px, z:pz, w:long / 8 + .02, d:(r - inner) * k + .1, turn, y0:y - 1.5, y1:y + 1.12 + r * k * .8 }); }
    const [cx, cz] = at(u); solids.push({ kind:'box', x:cx, z:cz, w:long / 8, d:inner * 1.7, turn, y0:y + 1.12 + inner * k * .93, y1:y + 1.12 + r * k });
  }
  const rnd = kit.randomizer(19);
  for (let i = 0; i < 30; i++) {
    const u = -15 + 29 * rnd(), v = (rnd() - .5) * 2.6; if (HOLES.some(([h, w]) => abs(u - h) < w * 1.2 + .9)) continue;
    const [px, pz] = at(u, v), k = r * (1 - .16 * u / long), y = base + u * Math.tan(tilt) + 1.12 + Math.sqrt(k * k - v * v) - .14, roll = rnd();
    plan.props.push({ kind:roll < .72 ? 'fern' : roll < .86 ? 'cap' : 'bush', form:i % 2, x:px, z:pz, y, scale:roll < .72 ? 1.2 : .8 + .5 * rnd(), turn:rnd() * 6.3, tone:rnd(), wide:1, tall:1 });
  }
  // 樹身上長出的小杉
  for (const [u, s] of [[-13.2, .34], [-5.4, .42], [2.7, .3], [10.6, .38]]) { const [px, pz] = at(u, .3); plan.props.push({ kind:'spruce', form:1, x:px, z:pz, y:base + u * Math.tan(tilt) + 1.12 + r * (1 - .16 * u / long) - .15, scale:s, turn:u, tone:.6, wide:1, tall:1 }); }
  return solids;
}

export async function build(kit) {
  const plan = forestPlan(kit), scale = { value:1 }, eye = { value:new THREE.Vector3(1e6, 0, 0) }, extra = giant(kit, plan);
  const { material, depth } = forestSkin(kit, eye, scale), shapes = forestShapes();
  let vertices = 0, indices = 0;
  for (const g of shapes.values()) { vertices += g.attributes.position.count; indices += g.index.count; }
  const batch = new THREE.BatchedMesh(POOL, vertices, indices, material), ids = new Map();
  for (const [k, g] of shapes) { ids.set(k, batch.addGeometry(g)); g.dispose(); }
  batch.name = 'forest-trees'; batch.frustumCulled = false; batch.castShadow = batch.receiveShadow = true; batch.customDepthMaterial = depth;
  shadowBeds(batch, ids, eye, scale, FADE);
  for (let i = 0; i < POOL; i++) { batch.addInstance(0); batch.setVisibleAt(i, false); batch.setColorAt(i, new THREE.Color(1, 1, 1)); }
  const spare = Array.from({ length:POOL }, (_, i) => POOL - 1 - i);

  const cells = new Map(), name = (i, j) => (i + 512) * 2048 + j + 512;
  for (const o of [...plan.items, ...plan.props]) { const k = name(floor(o.x / CELL), floor(o.z / CELL)); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o); }
  const lowCells = new Map();
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), roll = new THREE.Quaternion(), size = new THREE.Vector3(), at = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(0, 0, 1), tint = new THREE.Color();
  // 顯示一件：a 為目前一級的實例，b 為漸變時的下一級
  function take(o, level) {
    const id = spare.pop(); if (id === undefined) return -1;
    turn.setFromAxisAngle(up, o.turn); if (o.tilt) turn.multiply(roll.setFromAxisAngle(axis, o.tilt));
    matrix.compose(at.set(o.x, o.y - (o.sink ?? (SINK[o.kind] ?? 0) * o.scale), o.z), turn, size.set(o.scale * o.wide, o.scale * o.tall, o.scale * o.wide));
    if (o.kind === 'rock' || o.kind === 'cap' || o.kind === 'log' || o.kind === 'stump' || o.kind === 'giant') tint.setScalar(.9 + .2 * o.tone); else tint.setRGB(.84 + .24 * o.tone, .98 + .12 * (o.tone * 3 % 1), .84 + .30 * (1 - o.tone));
    batch.setMatrixAt(id, matrix); batch.setColorAt(id, tint); batch.setGeometryIdAt(id, ids.get(`${o.kind}/${o.form}/${level}`)); batch.setVisibleAt(id, true);
    return id;
  }
  const drop = id => { batch.setVisibleAt(id, false); spare.push(id); };
  function hide(o) { if (o.a >= 0) drop(o.a); if (o.b >= 0) drop(o.b); o.a = o.b = o.level = -1; }
  let live = new Set(), detail = 0, busy = true;
  function tend(list, p, m) {
    for (const o of list) {
      if (o.level === undefined) o.a = o.b = o.level = -1;
      const far = isCard(o.kind) && o.far ? NEAR3[o.kind] ??= FOREST[o.kind].far.slice(0, 3) : FOREST[o.kind].far, d = hypot(o.x - p.x, o.y - p.y, o.z - p.z) / m;
      let l = 0; while (l < far.length && d - .8 / m >= far[l]) l++;
      if (l === far.length) { if (o.level >= 0) hide(o); continue; }
      const blend = l < far.length - 1 && d + .8 / m > far[l] * (1 - FADE);
      if (l !== o.level) { if (o.a < 0) o.a = take(o, l); else batch.setGeometryIdAt(o.a, ids.get(`${o.kind}/${o.form}/${l}`)); if (o.b >= 0) { drop(o.b); o.b = -1; } o.level = o.a < 0 ? -1 : l; }
      if (blend && o.b < 0) o.b = take(o, l + 1); else if (!blend && o.b >= 0) { drop(o.b); o.b = -1; }
    }
  }
  const far = CARDS ? { mesh:treeCards(kit, plan.items.filter(o => o.far).map(o => ({ kind:o.kind, form:o.form, x:o.x, y:o.y - (o.sink ?? 0), z:o.z, turn:o.turn, wide:o.scale * o.wide, tall:o.scale * o.tall, from:FOREST[o.kind].far[2], tint:[.84 + .24 * o.tone, .98 + .12 * (o.tone * 3 % 1), .84 + .30 * (1 - o.tone)] })), eye, scale, 'forest-cards'), update() {} } : await buildFar(kit, plan, eye, scale), air = createAir(kit), last = new THREE.Vector3(1e6, 0, 0);
  function update(dt, elapsed, camera) {
    const p = camera.position, town = min(1, max(0, (hypot(p.x - kit.TX, p.z - kit.TZ) - 522) / 120));
    // 高畫質時近處範圍最多加大四成，超出的由中距離的樹補上
    const m = scale.value = min(kit.detail.value, 1.4) * (.42 + .58 * town);
    eye.value.copy(p); air.update(elapsed, camera);
    if (!busy && m === detail && p.distanceToSquared(last) < .5) return;
    detail = m; last.copy(p); busy = false;
    far.update(p, m);
    const next = new Set(), r = REACH * m, visit = (map, key, cell, reach, make) => {
      if (p.y > reach + 95) return;
      for (let i = floor((p.x - reach) / cell); i <= floor((p.x + reach) / cell); i++) for (let j = floor((p.z - reach) / cell); j <= floor((p.z + reach) / cell); j++) {
        const dx = max(i * cell - p.x, 0, p.x - (i + 1) * cell), dz = max(j * cell - p.z, 0, p.z - (j + 1) * cell); if (dx * dx + dz * dz > reach * reach) continue;
        const list = map.get(key(i, j)) ?? make?.(i, j, dx * dx + dz * dz); if (list?.length) next.add(list);
      }
    };
    visit(cells, name, CELL, r);
    // 每次最多算一格，由近至遠，其餘下一幀再算
    let made = 0;
    for (const reach of [40, SEE * m]) visit(lowCells, name, UNDER, reach, (i, j) => { if (made >= 1) { busy = true; return null; } made++; const list = plan.under(i, j, UNDER); lowCells.set(name(i, j), list); return list; });
    if (lowCells.size > 1600) for (const [k, list] of lowCells) if (!next.has(list) && !live.has(list)) { lowCells.delete(k); if (lowCells.size < 900) break; }
    for (const list of live) if (!next.has(list)) for (const o of list) if (o.level >= 0) hide(o);
    for (const list of next) tend(list, p, m);
    live = next;
  }
  const group = new THREE.Group().add(batch, far.mesh, ...air.parts);
  return { group, world:true, solids:[...plan.solids, ...extra], update, plan, trees:plan.trees, nearTree:plan.nearTree, trail, spare:() => spare.length };
}

export default { name:'forest', group:'outer', priority:30, visible:distance => true, space:'world', build };
