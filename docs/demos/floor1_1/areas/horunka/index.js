// 霍倫卡村：木架灰泥農舍、井邊廣場、菜田、風車和一間可進入的村屋。
import * as THREE from 'three';
import { flame } from '../../shared/buildings/inn-kit.js';
import { maker, WOOD } from '../../shared/villages/horunka-tools.js';
import { groundSkin, smoke, villageSkin } from '../../shared/villages/horunka-skin.js';
import { BARN, CENTRE, GROUND, HOME, HOUSES, MILL, SPAN } from '../../shared/villages/horunka-plan.js';
import { house, roof } from '../../shared/villages/horunka-house.js';
import { away } from '../../shared/buildings/houses-away.js';
import { sails, yard } from './horunka-yard.js';
import { approach } from './horunka-verge.js';
import { crowns } from '../../shared/villages/horunka-crown.js';
import { IX, IZ, home } from './horunka-home.js';
import { villagers } from '../../shared/villages/villagers.js';
import { useGround } from '../../shared/terrain/terrain-colour.js';

const { sin, cos, PI, hypot, max, abs } = Math;
const DOOR = [0, 1.35];   // 村屋正門：在東牆的位置、寬

// 主體保留原本遠景。中近景共用同一批頂點，只在街區切換時重排索引。
function blocks(shell) {
  const g = shell.geometry, { steps } = g.userData, p = g.attributes.position, bins = new Map();
  const q = new THREE.Vector3(), view = new THREE.Frustum(), matrix = new THREE.Matrix4();
  for (let i = steps[0]; i < steps[2]; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3;
    const id = Math.floor(x / 12) + Math.floor(z / 12) * 32;
    if (!bins.has(id)) bins.set(id, { index:[], count:0, box:new THREE.Box3(), n:-1 });
    const b = bins.get(id);
    b.index.push(i, i + 1, i + 2); if (i < steps[1]) b.count += 3;
    for (let j = i; j < i + 3; j++) b.box.expandByPoint(q.fromBufferAttribute(p, j));
  }
  for (const b of bins.values()) b.index = new Uint32Array(b.index);
  const index = new THREE.BufferAttribute(new Uint32Array(steps[2]), 1).setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < steps[0]; i++) index.array[i] = i;
  g.setIndex(index);
  const local = new THREE.Matrix4().makeTranslation(CENTRE[0], GROUND, CENTRE[1]);
  return (camera, x, y, z, k) => {
    if (Math.hypot(x, z, y) > 100 + 110 * k && g.drawRange.count === steps[0]) return false;
    q.set(x, y, z); let changed = false;
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(local));
    for (const b of bins.values()) {
      const d = b.box.distanceToPoint(q);
      // 身邊的街區保留投影，遠處的菜葉和麥穗只在田邊細畫。
      const field = b.box.min.x > 34 || b.box.max.x < -34;
      const n = d < 20 * k ? b.index.length : d < (field ? 36 : 110) * k && (d < 28 || view.intersectsBox(b.box)) ? b.count : 0;
      if (b.n !== n) { b.n = n; changed = true; }
    }
    if (!changed) return;
    let end = steps[0];
    for (const b of bins.values()) if (b.n) { index.array.set(b.index.subarray(0, b.n), end); end += b.n; }
    if (end > steps[0]) {
      index.clearUpdateRanges(); index.addUpdateRange(steps[0], end - steps[0]); index.needsUpdate = true;
    }
    g.setDrawRange(0, end); return true;
  };
}

export async function build(kit) {
  const group = new THREE.Group(), clock = { value:0 }, [CX, CZ] = CENTRE;
  group.name = 'horunka'; group.position.set(CX, GROUND, CZ);
  const g = (x, z) => kit.height(x + CX, z + CZ) - GROUND;
  const skin = villageSkin(kit, clock, [[HOME.x + 5.4, 1.2, 0], [HOME.x + 2.4, 1.6, 3.8], [HOME.x - 2, 1.6, 3.8], [HOME.x + 1.2, 1.6, -3.8], [HOME.x + 5.4, 1.6, 2.5]], 1);
  const solids = [], tops = [], lamps = [];
  const place = (h, x, z) => { const c = cos(h.turn ?? 0), s = sin(h.turn ?? 0); return [h.x + x * c + z * s, h.z - x * s + z * c]; };
  // 屋頂的兩面斜坡可站人，由飛行落下時不會陷進屋內
  const ramps = (h, R) => { const over = R.up; for (const s of [1, -1]) { const [x, z] = place(h, 0, s * R.W / 2); solids.push({ kind:'ramp', x, z, w:R.L * 2, d:R.W, turn:(h.turn ?? 0) + (s > 0 ? 0 : PI), y0:R.low + over, y1:R.top + over }); } };

  // ---- 農舍。地面遮罩在背景執行緒計算
  const size = 512, painted = away('paintGround', size);
  const o = maker(kit.randomizer(4104));
  for (const h of HOUSES) {
    const random = kit.randomizer(700 + h.seed * 31);
    let made; o.group(h.x, 0, h.z, h.turn, () => { made = house(o, h, random); });
    for (const p of made.smoke) { const [x, z] = place(h, p[0], p[2]); tops.push([x, p[1], z]); }
    const [lx, lz] = place(h, ...made.lamp); lamps.push([lx, lz, 6.5, .8]);
    solids.push({ kind:'box', x:h.x, z:h.z, w:h.w + .1, d:h.d + .1, turn:h.turn, y0:-.5, y1:h.h }); ramps(h, made.roof);
    if (h.porch) { const u = h.front.find(q => q[2])[0], a = 1.36; for (const s of [1, -1]) { const [x, z] = place(h, u + s * a, h.d / 2 + 1.75); solids.push({ kind:'drum', x, z, r:.13, y0:-.5, y1:2.5 }); } }
    if (h.shed) { const [x, z] = place(h, h.shed * (h.w / 2 + 1), 0); solids.push({ kind:'box', x, z, w:2, d:h.d * .72, turn:h.turn, y0:-.5, y1:2.2 }); }
  }
  // 可進入的村屋：正門在東面山牆
  {
    let made; const h = { ...HOME, turn:0, roof:'thatch', wall:'#dcb984', shutter:'#3f6b5c', hole:DOOR, chimney:-4.45, seed:12, front:[[-2, 1.1], [2.4, 1.1]], back:[[-1.2, 1.1], [3.4, .9]], right:[[-2.55, .95], [DOOR[0], DOOR[1], 'door'], [2.55, .95]], left:[[2.2, .9]] };
    o.group(h.x, 0, h.z, 0, () => { made = house(o, h, kit.randomizer(931)); });
    for (const p of made.smoke) tops.push([h.x + p[0], p[1], h.z + p[2]]);
    lamps.push([h.x + 5.9, -1, 7, .9]); ramps(h, made.roof);
    const wall = (x, z, w, d, y0 = -.5, y1 = h.h) => solids.push({ kind:'box', x:h.x + x, z, w, d, y0, y1 });
    for (const s of [1, -1]) { wall(0, s * (h.d / 2 - .1), h.w + .1, .32); wall(h.w / 2 - .1, s * (DOOR[1] / 2 + h.d / 2) / 2, .32, h.d / 2 - DOOR[1] / 2); }
    wall(-h.w / 2 + .1, 0, .32, h.d); wall(h.w / 2 - .1, 0, .32, DOOR[1], 2.12); wall(0, 0, h.w, h.d, 2.72, 2.85);
  }
  await kit.pause();
  // 穀倉：木板牆，大門半開
  o.group(BARN.x, 0, BARN.z, BARN.turn, () => {
    const { w, d, h } = BARN, X = w / 2, Z = d / 2, random = kit.randomizer(77), OAK = '#6b4a2e', R = roof(o, { ...BARN, kind:'thatch' }, random), top = Math.min(BARN.rise, R.cut - h), half = Z * (1 - top / BARN.rise);
    o.far(() => { o.box(0, h / 2, 0, w, h, d, '#7f6145', { along:1, tone:0 }); const s = new THREE.Shape([[-Z, 0], [Z, 0], [half, top], [-half, top]].map(p => new THREE.Vector2(...p))); for (const e of [1, -1]) o.add(new THREE.ExtrudeGeometry(s, { depth:.2, bevelEnabled:false }).rotateY(PI / 2), '#7f6145', { surf:WOOD, along:1, x:e > 0 ? X - .2 : -X, y:h - .02 }); });
    for (const s of [1, -1]) { o.box(0, .16, s * (Z + .02), w + .1, .56, .14, '#9c9180', { surf:2 }); o.box(s * (X + .02), .16, 0, .14, .56, d + .1, '#9c9180', { surf:2 });
      for (const x of [-X + .1, -1.9, 1.9, X - .1]) o.beam(x, h / 2 + .1, s * (Z + .05), .22, h - .1, .18, OAK); for (const z of [-Z + .1, 0, Z - .1]) o.beam(s * (X + .05), h / 2 + .1, z, .18, h - .1, .22, OAK); o.beam(0, h - .1, s * (Z + .06), w + .2, .22, .18, OAK); o.beam(s * (X + .06), h, 0, .16, .22, d + .2, OAK);
      o.fine(() => { for (let i = 0; i < 38; i++) o.box(-X + .2 + i * (w - .4) / 37, h / 2 + .2, s * (Z + .012), .035, h - .5, .03, '#5d4631'); for (let i = 0; i < 26; i++) o.box(s * (X + .012), h / 2 + .2, -Z + .2 + i * (d - .4) / 25, .03, h - .5, .035, '#5d4631'); }); }
    for (const s of [1, -1]) o.group(s * 1.75, 0, Z + .12, s * .16, () => { o.box(-s * .85, 1.45, .04, 1.68, 2.7, .08, '#6a4329', { along:1 }); for (const y of [.4, 2.5]) o.beam(-s * .85, y, .1, 1.62, .16, .07, OAK); o.rod([-s * .12, .45, .1], [-s * 1.58, 2.45, .1], .14, .06, OAK); });
    o.beam(0, 2.95, Z + .12, 4.2, .24, .24, OAK);
  });
  { const R = { L:BARN.w / 2 + .75, W:BARN.d / 2 + .7, up:.42 * hypot(1, BARN.rise / BARN.d * 2), low:BARN.h - .7 * BARN.rise / BARN.d * 2, top:BARN.h + BARN.rise }; solids.push({ kind:'box', x:BARN.x, z:BARN.z, w:BARN.w + .1, d:BARN.d + .3, turn:BARN.turn, y0:-.5, y1:BARN.h }); ramps(BARN, R); }

  await kit.pause();
  const made = yard(o, g, kit.randomizer(2024));
  solids.push(...made.solids); lamps.push(...made.lamps);
  const shell = new THREE.Mesh(o.finish(), skin), steps = shell.geometry.userData.steps;
  shell.name = 'horunka-village'; shell.castShadow = shell.receiveShadow = true;

  // ---- 地面
  const mask = new THREE.DataTexture(await painted, size, size); mask.minFilter = THREE.LinearMipmapLinearFilter; mask.magFilter = THREE.LinearFilter; mask.generateMipmaps = true; mask.anisotropy = 4; mask.needsUpdate = true;
  const plate = new THREE.PlaneGeometry(SPAN, SPAN, 40, 40).rotateX(-PI / 2), pp = plate.attributes.position;
  for (let i = 0; i < pp.count; i++) pp.setY(i, g(pp.getX(i), pp.getZ(i)) + .015);
  plate.computeVertexNormals();
  const ground = new THREE.Mesh(plate, groundSkin(mask, SPAN, { uniforms:useGround(kit).uniforms, half:kit.plan.radius, x:kit.terrain.VILLAGE.x, z:kit.terrain.VILLAGE.z })); ground.name = 'horunka-ground'; ground.receiveShadow = true; ground.renderOrder = -1;

  // ---- 風車翼
  const w = maker(kit.randomizer(5)); sails(w);
  const wheel = new THREE.Mesh(w.finish(), skin), arm = new THREE.Group(); wheel.name = 'horunka-sails'; wheel.receiveShadow = true;
  arm.position.set(MILL.x, 0, MILL.z); arm.rotation.y = MILL.turn; wheel.position.set(0, MILL.h + .45, 3.45); arm.add(wheel);

  // ---- 村屋內部。頂點以村中心為準，材質的窗光才對位
  const n = maker(kit.randomizer(88), true), fire = flame(kit); let furniture;
  n.group(HOME.x, 0, HOME.z, 0, () => { furniture = home(n, kit.randomizer(89), fire, DOOR); });
  for (const s of furniture) solids.push({ kind:'box', ...s, x:s.x + HOME.x, z:s.z + HOME.z });
  const inner = new THREE.Group(), inside = new THREE.Mesh(n.finish(), skin), flames = fire.finish();
  inside.name = 'horunka-inside'; inside.receiveShadow = true; flames.name = 'horunka-fire'; flames.position.set(HOME.x, 0, HOME.z);
  inner.add(inside, flames); inner.visible = false;

  const plume = smoke(kit, clock, tops); plume.name = 'horunka-smoke'; plume.renderOrder = 3;
  const crown = crowns(made.clumps, clock, kit.randomizer(61));
  const folk = villagers(kit, 'horunka', CENTRE); folk.group.position.set(-CX, -GROUND, -CZ);
  group.add(ground, shell, crown, arm, inner, plume, folk.group);
  for (const [x, z, radius, power] of lamps) kit.addWorldLamp(x + CX, z + CZ, { y:2.6, radius, power });

  const lit = (x, y, z, color, power, distance) => ({ x:CX + HOME.x + x, y:GROUND + y, z:CZ + HOME.z + z, color, power, distance });
  const room = { name:'horunka-house', x:CX + HOME.x, z:CZ + HOME.z, w:IX * 2, d:IZ * 2, turn:0, y0:GROUND - .2, y1:GROUND + 2.72, hide:[],
    lights:[lit(-IX + 1.15, .95, 1.5, '#ff8a3c', 15, 9), lit(1.9, 1.75, -1.9, '#ffb060', 6, 7), lit(-2.4, 1.5, -2.4, '#ffb466', 3.5, 5)] };
  const full = room.lights.map(l => l.power), calm = matchMedia('(prefers-reduced-motion: reduce)');

  const detail = blocks(shell), verge = approach(kit, skin, g);
  group.add(...verge.meshes); solids.push(...verge.solids);
  function update(dt, elapsed, camera) {
    const p = camera.position, x = p.x - CX, z = p.z - CZ, away = max(0, hypot(x, z) - 45), k = kit.detail.value, high = max(0, p.y - GROUND);
    const gap = hypot(away, high);
    verge.update(x, z, p.y - GROUND, false);
    if (detail(camera, x, p.y - GROUND, z, k)) kit.refreshShadow();
    const mid = gap < 380 * k; ground.visible = gap < 420; arm.visible = mid; plume.visible = mid; crown.visible = gap < 260 * k;
    const near = kit.inside === room.name || hypot(max(0, abs(x - HOME.x) - 5.5), max(0, abs(z - HOME.z) - 4), max(0, high - 6)) < 34;
    inner.visible = near; folk.update(dt, elapsed, camera, gap < 130 * k);
    if (mid && !calm.matches) { clock.value = elapsed; wheel.rotation.z = -elapsed * .32; }
    if (!near) return;
    const t = calm.matches ? 3 : elapsed; fire.clock.value = t;
    room.lights[0].power = full[0] * (1 + .10 * sin(t * 9.1) * sin(t * 5.3) + .06 * sin(t * 17.7));
  }
  const world = solids.map(s => ({ ...s, x:s.x + CX, z:s.z + CZ, y0:s.y0 + GROUND, y1:s.y1 + GROUND }));
  return { group, world:true, solids:world, rooms:[room], movers:folk.movers, folk:folk.people, update, facts:{ steps:steps.map(v => v / 3), inside:inside.geometry.userData.steps[2] / 3 } };
}

export default { name:'horunka', group:'outer', priority:30, visible:distance => true, space:'world', build };
