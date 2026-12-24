// 起點之鎮的 3,374 棟房屋和屋間地面。
// 每棟的資料只算一次。每幀按鏡頭挑出要畫的編號，形狀由著色器展開，移動再快也不必重建幾何。
import * as THREE from 'three';
import { KINDS, NEAR, planTown } from './houses-plan.js?v=7';
import { CHUNK, PARTS, PLAIN, flatHouse, gableHouse, pool } from './houses-shapes.js?v=7';
import { detail, bodyDepth, bodySkin, partDepth, partSkin, partTable, shapeTable, volumeTable } from './houses-skin.js?v=9';
import { EXTRA, FINE, NEARER } from './houses-fine.js?v=8';
import { ground, measure } from './houses-ground.js?v=6';
import { buildInn } from './inn.js?v=6';
import { lands, onShadow } from './shadow-pass.js?v=1';
import { leafMaterial } from '../../floor-001/vegetation/leaves.js';

const MIDDLE = 300, BLEND = 14, CAST = new Set(['awning', 'tree', 'dormer', 'chimney', 'pergola', 'laundry', 'balcony', 'shop', 'well', 'crates', 'pots', 'hood', 'bracket', 'deck', 'sign', 'sill', 'stair']);
// 細小零件的投影距離，再遠時影子小於一格
const TRIFLE = { sill:30, bracket:30, sign:40, pots:26, crates:36, hood:40, deck:60, laundry:70, shop:50, stair:60, pergola:80, balcony:80 };
// 貼在牆上的零件，站在牆後便看不見，不必畫
const FLUSH = new Set(['window', 'door', 'gate', 'shutters', 'blinds', 'arch', 'lintel', 'hood', 'footing', 'patch', 'scar', 'gash', 'damp', 'nook', 'post', 'brace', 'truss', 'band', 'sill', 'hatch', 'shop', 'ivy', 'pipe', 'lantern']);

export async function build(kit) {
  const plan = planTown(kit.town, kit.randomizer), group = kit.townGroup(), eye = new THREE.Vector3(1e6, 0, 0), high = { value:0 };
  // 從空中看時布簷略為放大，巷道才看得見色點
  const cloth = { value:1 };
  const chart = measure(kit.town, plan);
  const [limestone, stone] = await Promise.all(['floor-001/textures/hewn-limestone.jpg', 'floor-090/textures/stone_detail_2k_diff.webp'].map(path => new THREE.TextureLoader().loadAsync(new URL('../../' + path, import.meta.url).href)));
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping; stone.colorSpace = THREE.SRGBColorSpace; stone.anisotropy = 4;
  limestone.wrapS = THREE.MirroredRepeatWrapping; limestone.wrapT = THREE.RepeatWrapping; limestone.anisotropy = 4;
  group.add(ground(kit.town, plan, high, await chart, stone));

  // 一批同形狀的東西。只投影的批次另外挑選，陰影重算時才填入，平日數量為零。
  const batches = [], casters = [];
  function batch(name, geometry, skin, room, depth) {
    const ids = new THREE.InstancedBufferAttribute(new Uint32Array(Math.max(1, room)), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aId', ids); geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, skin), b = { ids, list:ids.array, shown:0, mesh };
    mesh.name = 'house-' + name;
    mesh.frustumCulled = false;
    mesh.castShadow = !!depth; mesh.receiveShadow = !depth;
    if (depth) {
      mesh.customDepthMaterial = depth;
      mesh.onBeforeShadow = () => { geometry.instanceCount = b.shown; };
      mesh.onAfterShadow = () => { geometry.instanceCount = 0; };
    }
    group.add(mesh);
    (depth ? casters : batches).push(b);
    return b;
  }
  const map = volumeTable(plan.volumes), depth = bodyDepth(map), painted = bodySkin(map, false, limestone, high, kit.lamp), carved = bodySkin(map, true, limestone, high, kit.lamp);
  const count = [0, 0];
  plan.volumes.forEach((v, i) => { v.id = i; if (!v.inn) count[v.pitched = v.rise ? 1 : 0]++; });
  // bodies[級別][屋頂]，級別 2 為近、1 為中、0 為遠
  const bodies = [0, 1, 2].map(level => [flatHouse, gableHouse].map((shape, p) => batch(`${p ? 'gable' : 'flat'}-${level}`, shape(level), level > 1 ? carved : painted, count[p])));
  // 平頂屋只投一個方盒，斜頂屋要有出簷，用中級外形
  const casts = [flatHouse, gableHouse].map((shape, p) => batch((p ? 'gable' : 'flat') + '-cast', shape(p), painted, count[p], depth));
  // 全部零件合併成兩次繪製：會投影的和不投影的。樹有葉片貼圖，另作一批。
  const shapes = {}, levels = {};
  for (const kind in plan.counts) {
    const list = EXTRA[kind] ?? [...FINE[kind] ? [[0, FINE[kind]], [NEARER[kind], PARTS[kind]]] : [[0, PARTS[kind]]], ...PLAIN[kind] ?? []];
    levels[kind] = list.map(([from, shape], i) => {
      if (kind === 'tree' && !i) return { from, tree:true };
      shapes[kind + i] = shape();
      return { from, name:kind + i };
    });
  }
  const pooled = pool(shapes), shared = { eye, cloth, lamp:kit.lamp, shapes:shapeTable(pooled.texels), leaves:leafMaterial().map, stone }, data = partTable(plan.parts, KINDS);
  const blank = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(CHUNK * 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(CHUNK * 3), 3)); g.instanceCount = 0; return g; };
  const skin = partSkin(data, shared), shade = partDepth(data, shared), ROOM = 160000;
  const solid = batch('parts', blank(), skin, ROOM), thin = batch('thin', blank(), skin, ROOM), dark = batch('parts-cast', blank(), skin, ROOM, shade);
  const leafy = partSkin(data, shared, true), crown = batch('tree', PARTS.tree(), leafy, plan.counts.tree), canopy = batch('tree-cast', PARTS.tree(), leafy, plan.counts.tree, partDepth(data, shared, true));
  for (const kind in levels) for (const l of levels[kind]) { l.batch = l.tree ? crown : CAST.has(kind) ? solid : thin; l.start = l.tree ? 0 : pooled.chunks[l.name].from; l.count = l.tree ? 1 : pooled.chunks[l.name].count; }
  for (const o of plan.owners) for (const s of o.spans) { s.reach = KINDS[s.kind]; s.levels = levels[s.kind]; s.flush = FLUSH.has(s.kind); s.cast = CAST.has(s.kind); }
  // 每個零件的位置和朝向：[x, y, z, 法線 x, y, z]。瓦片的法線垂直於斜面。
  const lay = new Float32Array(plan.parts.length * 6);
  plan.parts.forEach((p, i) => { const k = p.lit < 0 ? -p.lit : 0, n = k ? 1 / Math.hypot(1, k) : 1; lay.set([p.x, p.y, p.z, Math.sin(p.turn) * (k || 1) * n, k ? n : 0, Math.cos(p.turn) * (k || 1) * n], i * 6); });

  const inn = buildInn(kit, plan.inn, limestone), spot = new THREE.Vector3();
  group.add(inn.group);

  const view = new THREE.Matrix4(), last = new THREE.Matrix4().multiplyScalar(0), frustum = new THREE.Frustum(), { owners } = plan;
  const push = (b, id) => { b.list[b.shown++] = id; };
  function lay1(l, i, b = l.batch) {
    if (l.tree) { push(b, i); return; }
    if (b.shown + l.count > b.list.length) return;
    for (let c = 0; c < l.count; c++) push(b, i * 4096 + l.start + c);
  }
  function send(b) {
    if (!b.shown) return;
    b.ids.clearUpdateRanges(); b.ids.addUpdateRange(0, b.shown); b.ids.needsUpdate = true;
  }
  // 影子圖一格約十二公分。只收影子落在圖內的房屋，零件用簡形，細小的雜物遠處不投影。
  onShadow(kit, planes => {
    const k = kit.detail.value;
    for (const b of casters) b.shown = 0;
    for (const o of owners) {
      if (!lands(planes, o.x + kit.TX, 7, o.z + kit.TZ, Math.hypot(o.reach + 3, 8))) continue;
      const away = Math.hypot(o.x - eye.x, o.z - eye.z, Math.max(0, eye.y - 7));
      for (const v of o.volumes) push(casts[v.pitched], v.id);
      for (const s of o.spans) {
        if (!s.cast || away > (TRIFLE[s.kind] ?? s.reach) * k + (s.reach < 120 ? o.reach : 0)) continue;
        const list = s.levels;
        let n = list.length - 1;
        // 樹影看得見葉隙，用原來的級別；廿五公尺外低一級
        if (k > 1 || list[0].tree) while (n && away <= list[n].from * k) n--;
        if (k <= 1 && list[0].tree && n && away > 25) n = Math.min(list.length - 1, n + (away > 80 ? 2 : 1));
        for (let i = s.from; i < s.from + s.count; i++) lay1(list[n], i, list[n].tree ? canopy : dark);
      }
    }
    casters.forEach(send);
  });
  function update(dt, elapsed, camera) {
    camera.updateMatrixWorld();
    inn.update(elapsed, spot.set(camera.position.x - kit.TX, camera.position.y, camera.position.z - kit.TZ), kit.detail.value);
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const k = kit.detail.value;
    if (view.equals(last) && detail.value === k) return;
    detail.value = k;
    last.copy(view);
    frustum.setFromProjectionMatrix(view);
    eye.set(camera.position.x - kit.TX, camera.position.y, camera.position.z - kit.TZ);
    high.value = THREE.MathUtils.smoothstep(eye.y, 14, 95);
    cloth.value = 1 + .7 * THREE.MathUtils.smoothstep(eye.y, 60, 240);
    const planes = frustum.planes.slice(0, 4).map(p => [p.normal.x, p.normal.y, p.normal.z, p.constant + p.normal.x * kit.TX + p.normal.z * kit.TZ]);
    for (const b of batches) b.shown = 0;
    for (const o of owners) {
      const dx = o.x - eye.x, dz = o.z - eye.z, away = Math.sqrt(dx * dx + dz * dz + Math.max(0, eye.y - 7) ** 2), r = o.reach + 5;
      let seen = true;
      for (const p of planes) if (p[0] * o.x + p[1] * 4 + p[2] * o.z + p[3] < -r) { seen = false; break; }
      if (!seen) continue;
      const level = away < NEAR * k ? 2 : away < MIDDLE * k ? 1 : 0;
      for (const v of o.volumes) push(bodies[level][v.pitched], v.id);
      const size = o.reach + 2.5, close = away < 60 * k;
      for (const s of o.spans) {
        if (away - (close || s.reach < 120 ? size : 0) > s.reach * k) { if (s.reach < 120) continue; break; }
        const list = s.levels, end = s.from + s.count;
        if (!close && !s.flush && s.kind !== 'tiles') {
          let n = list.length - 1;
          while (n && away <= list[n].from * k) n--;
          const under = list[n].tree && away + size > (list[1].from - BLEND) * k;
          for (let i = s.from; i < end; i++) { lay1(list[n], i); if (under) lay1(list[1], i); }
          continue;
        }
        // 近處逐件挑選：太遠、背向、畫面外的都不畫
        for (let i = s.from; i < end; i++) {
          const q = i * 6, x = lay[q] - eye.x, y = lay[q + 1] - eye.y, z = lay[q + 2] - eye.z, far = Math.sqrt(x * x + y * y + z * z);
          if (far > s.reach * k * .97) continue;
          if ((s.flush || s.kind === 'tiles') && x * lay[q + 3] + y * lay[q + 4] + z * lay[q + 5] > .25) continue;
          let show = true;
          if (close) for (const p of planes) if (p[0] * lay[q] + p[1] * lay[q + 1] + p[2] * lay[q + 2] + p[3] < -3.2) { show = false; break; }
          if (!show) continue;
          let n = list.length - 1;
          while (n && far <= list[n].from * k) n--;
          lay1(list[n], i);
          // 樹換形狀前，較遠的形狀先墊在裡面，葉片再逐點淡去
          if (list[n].tree && far > (list[1].from - BLEND) * k) lay1(list[1], i);
        }
      }
    }
    for (const b of batches) { b.mesh.geometry.instanceCount = b.shown; send(b); }
  }
  for (const [x, z, lamp] of plan.lamps) kit.addLamp(x, z, lamp);
  return { group, update, solids:[...plan.solids, ...inn.solids], rooms:inn.rooms, facts:{ inn:inn.facts, fronts:plan.fronts, pitched:plan.pitched, lamps:plan.lamps.length, solids:plan.solids.length, chunks:Object.values(pooled.chunks).reduce((n, c) => n + c.count, 0), houses:kit.town.houses.length, volumes:plan.volumes.length, sealed:plan.sealed, yards:plan.yards, parts:plan.counts } };
}
