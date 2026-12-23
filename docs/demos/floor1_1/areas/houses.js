// 起點之鎮的 3,374 棟房屋和屋間地面。
// 每棟的資料只算一次。每幀按鏡頭挑出要畫的編號，形狀由著色器展開，移動再快也不必重建幾何。
import * as THREE from 'three';
import { KINDS, NEAR, planTown } from './houses-plan.js?v=2';
import { PARTS, PLAIN, flatHouse, gableHouse } from './houses-shapes.js?v=2';
import { bodyDepth, bodySkin, partDepth, partSkin, partTable, volumeTable } from './houses-skin.js?v=2';
import { ground } from './houses-ground.js?v=2';
import { leafMaterial } from '../../floor-001/vegetation/leaves.js';

const MIDDLE = 430, CAST = new Set(['awning', 'tree', 'dormer', 'chimney', 'pergola', 'laundry', 'balcony', 'shop', 'well', 'crates', 'pots', 'hood']);

export async function build(kit) {
  const plan = planTown(kit.town, kit.randomizer), group = kit.townGroup(), eye = new THREE.Vector3(1e6, 0, 0), high = { value:0 };
  // 從空中看時布簷略為放大，巷道才看得見色點
  const same = { value:1 }, cloth = { value:1 };
  const limestone = await new THREE.TextureLoader().loadAsync(new URL('../../floor-001/textures/hewn-limestone.jpg', import.meta.url).href);
  limestone.wrapS = THREE.MirroredRepeatWrapping; limestone.wrapT = THREE.RepeatWrapping; limestone.anisotropy = 4;
  group.add(ground(kit.town, plan, high));

  // 一批同形狀的東西。前段為畫面內，後段只投影，陰影重算時才一併繪製。
  const batches = [];
  function batch(name, geometry, skin, depth, room, cast) {
    const ids = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, room)), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aId', ids);
    const mesh = new THREE.Mesh(geometry, skin), b = { ids, list:ids.array, shown:0, hidden:new Float32Array(cast ? room : 0), kept:0, mesh };
    mesh.name = 'house-' + name;
    mesh.frustumCulled = false;
    mesh.castShadow = cast; mesh.receiveShadow = true;
    if (cast) {
      mesh.customDepthMaterial = depth;
      mesh.onBeforeShadow = () => { geometry.instanceCount = b.shown + b.kept; };
      mesh.onAfterShadow = () => { geometry.instanceCount = b.shown; };
    }
    group.add(mesh);
    batches.push(b);
    return b;
  }
  const map = volumeTable(plan.volumes), depth = bodyDepth(map), painted = bodySkin(map, false, limestone, high), carved = bodySkin(map, true, limestone, high);
  const count = [0, 0];
  plan.volumes.forEach((v, i) => { v.id = i; count[v.pitched = v.rise ? 1 : 0]++; });
  // bodies[級別][屋頂]，級別 2 為近、1 為中、0 為遠
  const bodies = [0, 1, 2].map(level => [flatHouse, gableHouse].map((shape, p) => batch(`${p ? 'gable' : 'flat'}-${level}`, shape(level), level > 1 ? carved : painted, depth, count[p], true)));
  const parts = {}, plain = {}, leaves = leafMaterial().map;
  for (const [kind, list] of Object.entries(plan.byKind)) {
    if (!list.length) continue;
    const data = partTable(list), cast = CAST.has(kind);
    const make = (name, shape, spray, grow = same) => batch(name, shape(), partSkin(data, eye, KINDS[kind], spray, grow), cast ? partDepth(data, eye, KINDS[kind], spray, grow) : null, list.length, cast);
    parts[kind] = make(kind, PARTS[kind], kind === 'tree' ? leaves : null);
    if (PLAIN[kind]) plain[kind] = make(kind + '-far', PLAIN[kind][1], null, kind === 'awning' ? cloth : same);
  }
  for (const o of plan.owners) for (const s of o.spans) { s.batch = parts[s.kind]; s.reach = KINDS[s.kind]; s.plain = plain[s.kind]; s.turnover = PLAIN[s.kind]?.[0] ?? Infinity; }

  const view = new THREE.Matrix4(), last = new THREE.Matrix4().multiplyScalar(0), frustum = new THREE.Frustum(), { owners } = plan;
  function push(b, id, seen) { if (seen) b.list[b.shown++] = id; else if (b.hidden.length) b.hidden[b.kept++] = id; }
  function update(dt, elapsed, camera) {
    camera.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (view.equals(last)) return;
    last.copy(view);
    frustum.setFromProjectionMatrix(view);
    eye.set(camera.position.x - kit.TX, camera.position.y, camera.position.z - kit.TZ);
    high.value = THREE.MathUtils.smoothstep(eye.y, 14, 95);
    cloth.value = 1 + .7 * THREE.MathUtils.smoothstep(eye.y, 60, 240);
    const planes = frustum.planes.slice(0, 4).map(p => [p.normal.x, p.normal.y, p.normal.z, p.constant + p.normal.x * kit.TX + p.normal.z * kit.TZ]);
    for (const b of batches) b.shown = b.kept = 0;
    const cast = eye.y < 30 ? 360 : eye.y < 120 ? 820 : 1500;
    for (const o of owners) {
      const dx = o.x - eye.x, dz = o.z - eye.z, away = Math.sqrt(dx * dx + dz * dz + Math.max(0, eye.y - 7) ** 2), r = o.reach + 5;
      let seen = true;
      for (const p of planes) if (p[0] * o.x + p[1] * 4 + p[2] * o.z + p[3] < -r) { seen = false; break; }
      if (!seen && away > cast) continue;
      const level = away < NEAR ? 2 : away < MIDDLE ? 1 : 0;
      for (const v of o.volumes) push(bodies[level][v.pitched], v.id, seen);
      for (const s of o.spans) {
        if (away > s.reach) break;
        for (let i = s.from, end = s.from + s.count; i < end; i++) push(away > s.turnover ? s.plain : s.batch, i, seen);
      }
    }
    for (const b of batches) {
      if (b.kept) b.list.set(b.hidden.subarray(0, b.kept), b.shown);
      const used = b.shown + b.kept;
      b.mesh.geometry.instanceCount = b.shown;
      if (!used) continue;
      b.ids.clearUpdateRanges(); b.ids.addUpdateRange(0, used); b.ids.needsUpdate = true;
    }
  }
  return { group, update, facts:{ houses:kit.town.houses.length, volumes:plan.volumes.length, sealed:plan.sealed, yards:plan.yards, parts:Object.fromEntries(Object.entries(plan.byKind).map(([k, l]) => [k, l.length])) } };
}
