// 托爾巴納：兩座高台上的風車鎮。離迷宮塔最近，攻略會議在圓形劇場舉行。
import * as THREE from 'three';
import { BLOCK, groundMaps, groundSkin, maker, skin, spot, STONE } from './tolbana-kit.js';
import { DECKS, FOLD, HOUSES, MILLS, ORIGIN, SHEEP, SPOTS, SQUARE, edge } from '../../shared/villages/tolbana-plan.js';
import { house, roofY } from './tolbana-house.js';
import { walls } from './tolbana-wall.js';
import { girth, hub, mill, sails } from './tolbana-mill.js';
import { theatre } from './tolbana-stage.js';
import { yard } from './tolbana-yard.js';
import { water } from './tolbana-fountain.js';
import { millroom, tavern } from './tolbana-inside.js';
import { distant } from './tolbana-far.js';
import { smoke } from '../../shared/villages/horunka-skin.js';
import { crowns } from '../../shared/villages/horunka-crown.js';
import { stepped } from './tolbana-lod.js';
import { flame } from '../../shared/buildings/inn-kit.js';
import { flock } from '../../shared/villages/hamlets-beasts.js';
import { villagers } from '../../shared/villages/villagers.js';

const { sin, cos, PI, hypot, max, min, abs } = Math;
// 雜項分區塊收集，再由 tolbana-lod.js 切成小格。[中心 x, z, 半寬, 半深]
const PARTS = [[-34, -58, 32, 50], [30, -58, 32, 50], [-34, 12, 32, 22], [30, 12, 32, 22], [0, 70, 66, 38], [112, -46, 42, 56], [112, 46, 42, 56]];
const rest = () => new Promise(done => setTimeout(done));

export async function build(kit) {
  const [OX, OY, OZ] = ORIGIN, group = new THREE.Group(), clock = { value:0 }; group.position.set(OX, OY, OZ);
  const g = (x, z) => kit.height(x + OX, z + OZ) - OY, solids = [], lamps = [], tops = [], tufts = [];
  const makers = PARTS.map((p, i) => maker(kit.randomizer(3300 + i * 17)));
  const pick = (x, z) => { let best = 0, low = 1e9; PARTS.forEach(([a, b, w, d], i) => { const l = max(abs(x - a) / w, abs(z - b) / d); if (l < low) { low = l; best = i; } }); return makers[best]; };
  const lay = (h, list) => { for (const s of list) { const [x, z] = spot(h, s.x, s.z); solids.push({ ...s, x, z, turn:(s.turn ?? 0) + (h.turn ?? 0) }); } };

  // ---- 房屋。屋頂的斜坡可站人
  let bar;
  const homes = [];
  for (const h of HOUSES) {
    if (homes.length % 4 === 3) await rest();
    const m = maker(kit.randomizer(3300 + h.seed * 17)), random = kit.randomizer(900 + h.seed * 37); let made; m.group(h.x, 0, h.z, h.turn, () => { made = house(m, h, random); });
    homes.push([m, false]);
    for (const [x, y, z] of made.smoke) { const c = h.ridge === 'x' ? [x, z] : [z, -x], [a, b] = spot(h, ...c); if (h.seed % 2 || h.sign) tops.push([a, y, b]); }
    for (const [x, z, r, a] of made.lamps) lamps.push([...spot(h, x, z), r, a]);
    lay(h, made.solids); const R = made.R, y = made.H, up = h.up ? .3 : 0;
    if (h.hollow) { bar = { h, door:made.door }; const X = h.w / 2, Z = h.d / 2, a = made.door - .65, b = made.door + .65, w = (x, z, ww, d, y0 = -.5, y1 = y) => lay(h, [{ kind:'box', x, z, w:ww, d, y0, y1 }]); w(0, -Z + .15, h.w, .34); for (const s of [1, -1]) w(s * (X - .15), 0, .34, h.d); w((a - X) / 2, Z - .15, a + X, .34); w((b + X) / 2, Z - .15, X - b, .34); w(made.door, Z - .15, 1.3, .34, 2.2); w(0, 0, h.w, h.d + up * 2, 2.85, y); }
    else lay(h, [{ kind:'box', x:0, z:0, w:h.w + .1, d:h.d + .1, y0:-.5, y1:y }, ...(h.up ? [{ kind:'box', x:0, z:0, w:h.w + .3, d:h.d + .6, y0:2.95, y1:y }] : [])]);
    for (const s of [0, 1]) { const t = (h.ridge === 'x' ? 0 : PI / 2) + s * PI, [x, z] = [sin(t) * R.W / 2, cos(t) * R.W / 2]; lay(h, [{ kind:'ramp', x, z, w:R.L * 2, d:R.W, turn:t, y0:R.low + .17, y1:R.top }]); }
  }
  await rest();
  // ---- 外牆、城門和吊橋。每件按位置分到區塊
  {
    const decks = [maker(kit.randomizer(4411)), maker(kit.randomizer(4412))]; makers.push(...decks); const made = walls(decks, g, kit.randomizer(4410), tufts); solids.push(...made.solids); lamps.push(...made.lamps);
  }
  for (const M of MILLS) { const m = pick(M.x, M.z); let made; m.group(M.x, 0, M.z, 0, () => { made = mill(m, M, kit.randomizer(610 + M.id)); }); solids.push(...made.solids); lamps.push(...made.lamps); }
  { const made = theatre(pick(-4, -68), kit.randomizer(808)); solids.push(...made.solids); lamps.push(...made.lamps); }
  await rest();
  const made = yard(pick, kit.randomizer(5522), tufts); solids.push(...made.solids); lamps.push(...made.lamps);
  await rest();

  // ---- 材質和地面
  const { map, lit, bare:mask } = groundMaps(SPOTS.plots, lamps), B = bar.h, mainMill = MILLS[0], windows = [[-3, 1.6, 4], [3.5, 1.6, 4], [-5.7, 1.6, -1.5], [-5.7, 1.6, 2]].map(([x, y, z]) => { const [a, b] = spot(B, x, z); return [a, y, b]; });
  const look = skin(kit, clock, [...windows, [mainMill.x, 1.3, mainMill.z - 4.4], [mainMill.x + 3.6, 2, mainMill.z + 2]], lit);
  // 陰影深度略為後移，避免石面出現條紋
  const depth = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:5, polygonOffsetUnits:6 });
  const near = new THREE.Group(), shells = stepped([...homes, ...makers.map(m => [m, true])], look); { const o = shells.mesh; o.name = 'tolbana-near'; o.castShadow = o.receiveShadow = true; o.customDepthMaterial = depth; near.add(o); }
  const plate = maker(kit.randomizer(1)); for (const D of DECKS) plate.sheet(D.n, 3, (u, v) => { const e = edge(D, u, .1); return [D.x + (e[0] - D.x) * v, .05, D.z + (e[1] - D.z) * v, 0, 0]; }, '#ffffff', { tone:0 });
  const pg = plate.finish(); for (const n of ['color', 'aInfo', 'aFlat']) pg.deleteAttribute(n); const pn = pg.attributes.normal; for (let i = 0; i < pn.count; i++) pn.setXYZ(i, 0, 1, 0);
  // 圓盤由中心展開，面朝上
  const pp = pg.attributes.position; for (let i = 0; i < pp.count; i += 3) { const x = j => pp.getX(i + j), z = j => pp.getZ(i + j); if ((x(1) - x(0)) * (z(2) - z(0)) - (z(1) - z(0)) * (x(2) - x(0)) > 0) { const a = x(1), b = z(1); pp.setXYZ(i + 1, x(2), .05, z(2)); pp.setXYZ(i + 2, a, .05, b); } }
  const ground = new THREE.Mesh(pg, groundSkin(kit, map, lit)); ground.name = 'tolbana-ground'; ground.receiveShadow = true;
  const crown = crowns(made.clumps, clock, kit.randomizer(62)); crown.name = 'tolbana-crowns';
  const plume = smoke(kit, clock, tops); plume.name = 'tolbana-smoke'; plume.renderOrder = 3; plume.boundingSphere = plume.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(43, 14, 0), 150);
  const pool = water(kit, clock, SQUARE.x, SQUARE.z); near.add(ground, crown, plume, pool);

  // ---- 風車翼：六個實例，遠近共用
  const w = maker(kit.randomizer(9)); sails(w); const wheel = new THREE.InstancedMesh(w.finish(), look, MILLS.length); wheel.name = 'tolbana-sails'; wheel.castShadow = true; wheel.customDepthMaterial = depth; wheel.receiveShadow = true; wheel.frustumCulled = false;
  const frames = MILLS.map((M, i) => { const H = hub(M); wheel.setColorAt(i, new THREE.Color(M.cloth)); return new THREE.Matrix4().makeRotationY(M.turn).setPosition(M.x + sin(M.turn) * H.out, H.y, M.z + cos(M.turn) * H.out); }), spin = new THREE.Matrix4(), scale = new THREE.Matrix4();
  const turnSails = t => { for (let i = 0; i < MILLS.length; i++) { const M = MILLS[i]; spin.makeRotationZ(-t * (.30 + .03 * (i % 3)) + i * .7); scale.makeScale(M.sail, M.sail, M.sail * .8); wheel.setMatrixAt(i, spin.premultiply(frames[i]).multiply(scale)); } wheel.instanceMatrix.needsUpdate = true; };
  turnSails(0);
  const far = new THREE.Mesh(distant(kit, g), look); far.name = 'tolbana-far'; far.castShadow = far.receiveShadow = true; far.visible = false; far.customDepthMaterial = depth;
  await rest();

  // ---- 室內
  const fire = flame(kit), inner = new THREE.Group(), n = maker(kit.randomizer(71), true), q = maker(kit.randomizer(72), true); let set;
  n.group(B.x, 0, B.z, B.turn, () => { set = tavern(n, B, bar.door, kit.randomizer(73), fire); }); lay(B, set);
  q.group(mainMill.x, 0, mainMill.z, PI, () => { set = millroom(q, mainMill, kit.randomizer(74)); }); lay({ x:mainMill.x, z:mainMill.z, turn:PI }, set);
  const barMesh = new THREE.Mesh(n.finish(), look), millMesh = new THREE.Mesh(q.finish(), look), flames = fire.finish(); barMesh.name = 'tolbana-tavern'; millMesh.name = 'tolbana-millroom'; flames.name = 'tolbana-fire'; flames.position.set(B.x, 0, B.z); flames.rotation.y = B.turn; for (const o of [barMesh, millMesh]) o.receiveShadow = true;
  inner.add(barMesh, millMesh, flames); group.add(near, wheel, far, inner);
  const lit3 = (h, x, y, z, color, power, distance) => { const [a, b] = spot(h, x, z); return { x:OX + a, y:OY + y, z:OZ + b, color, power, distance }; }, MH = { x:mainMill.x, z:mainMill.z, turn:PI };
  const rooms = [
    { name:'tolbana-tavern', x:OX + B.x, z:OZ + B.z, w:B.w - .6, d:B.d - .6, turn:B.turn, y0:OY - .3, y1:OY + 2.85, hide:[], lights:[lit3(B, 4.3, .8, -.9, '#ff8a3c', 16, 10), lit3(B, .1, 1.9, 1.6, '#ffb060', 12, 10), lit3(B, -2.5, 1.9, -2.6, '#ffb466', 7, 7)] },
    { name:'tolbana-mill', x:OX + MH.x, z:OZ + MH.z, w:6.6, d:6.6, turn:PI, y0:OY - .3, y1:OY + 3.2, hide:[], lights:[lit3(MH, 0, 1.7, 1.8, '#ffb060', 6, 10), lit3(MH, 0, 1.6, 4, '#ffe6c0', 3, 6)] },
  ];
  // ---- 鎮民和東面台地的羊
  const folk = villagers(kit, 'tolbana', [OX, OZ]), flockmates = flock(kit, [OX, OZ, OY], [['sheep', SHEEP]], [FOLD], clock, 'tolbana'); folk.group.position.set(-OX, -OY, -OZ); group.add(folk.group); near.add(...flockmates.meshes);
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), sailSteps = wheel.geometry.userData.steps; let state = -1, sailLevel = -1;
  function update(dt, elapsed, camera) {
    const p = camera.position, x = p.x - OX, z = p.z - OZ, y = max(0, p.y - OY - 12), k = kit.detail.value, away = hypot(max(0, abs(x - 43) - 105), max(0, abs(z) - 105), y), next = away > 330 * k ? 1 : 0;
    if (next !== state) { state = next; near.visible = !next; far.visible = !!next; kit.refreshShadow(); }
    const s = away > 330 * k ? 0 : away > 70 * k ? 1 : 2; if (s !== sailLevel) { sailLevel = s; wheel.geometry.setDrawRange(0, sailSteps[s]); }
    // 在起點之鎮和極遠處不需要動畫
    if (!calm.matches && away < 1300) { clock.value = elapsed; turnSails(elapsed); }
    folk.update(dt, elapsed, camera, away < 130 * k);
    if (state) { inner.visible = false; return; }
    flockmates.hold(calm.matches); flockmates.update(dt, p, hypot(x - FOLD.at[0], z - FOLD.at[1], y) < 170 * k);
    shells.update(x, p.y - OY, z, k);
    plume.visible = away < 220 * k; pool.visible = hypot(x - SQUARE.x, z - SQUARE.z, y) < 150 * k;
    const a = hypot(x - B.x, z - B.z) < 26 && p.y < OY + 12, b = hypot(x - mainMill.x, z - mainMill.z) < 24 && p.y < OY + 12; inner.visible = a || b; barMesh.visible = flames.visible = a; millMesh.visible = b; if (a) fire.clock.value = calm.matches ? 3 : elapsed;
  }
  const world = solids.map(s => ({ ...s, x:s.x + OX, z:s.z + OZ, y0:s.y0 + OY, y1:s.y1 + OY }));
  // 草由 meadow.js 鋪，這裡交出不長草的地方
  const bare = Object.assign((x, z) => abs(x - OX - 43) > 132 || abs(z - OZ) > 132 ? 0 : mask(x - OX, z - OZ), { deck:true });
  return { bare, group, world:true, solids:world, rooms, movers:[...folk.movers, ...flockmates.movers], folk:folk.people, herd:flockmates.list, update, facts:{ near:shells.tris, cells:shells.cells, far:far.geometry.userData.steps[2] / 3, sail:sailSteps.map(v => v / 3), lamps:lamps.length, solids:solids.length } };
}

export default { name:'tolbana', group:'outer', priority:30, visible:distance => true, space:'world', build };
