// 起點之鎮的 3,374 棟房屋和屋間地面。
// 每棟的資料只算一次。每幀按鏡頭挑出要畫的編號，形狀由著色器展開，移動再快也不必重建幾何。
import * as THREE from 'three';
import { KINDS, NEAR, planTown } from '../../shared/buildings/houses-plan.js';
import { CHUNK, PARTS, PLAIN, flatHouse, gableHouse, pool } from '../../shared/buildings/houses-shapes.js';
import { detail, bodyDepth, bodySkin, partDepth, partSkin, partTable, shapeTable, volumeTable } from '../../shared/buildings/houses-skin.js';
import { EXTRA, FINE, NEARER } from './houses-fine.js';
import { ground, measure } from './houses-ground.js';
import { buildInn } from './inn.js';
import { lands, onShadow } from './shadow-pass.js';
import { leafMaterial } from '../../../floor-001/vegetation/leaves.js';
import { MARKET } from '../../market-plan.js';

const MIDDLE = 300, BLEND = 14, CAST = new Set(['awning', 'tree', 'dormer', 'chimney', 'pergola', 'laundry', 'balcony', 'shop', 'well', 'crates', 'pots', 'hood', 'bracket', 'deck', 'sign', 'sill', 'stair', 'oriel']);
// 細小零件的投影距離，再遠時影子小於一格
const TRIFLE = { sill:30, bracket:30, oriel:50, sign:40, pots:26, crates:26, hood:40, deck:45, laundry:70, shop:50, stair:60, pergola:80, balcony:80, chimney:80, awning:70, dormer:70 };
// 貼在牆上的零件，站在牆後便看不見，不必畫
// 零件高出原點多少，用來估計整棟的最高點
const TALL = { tree:7.2, chimney:2.4, dormer:1.8, pergola:2.9, laundry:2.1, ivy:5.5, well:3, gate:3, door:3, shop:2.8, stair:4, deck:1.4, balcony:1.4, truss:1.2, post:1.1, brace:1.1, quoin:2.9, window:1.6, arch:1.6, lintel:1.7, crates:1.7, pipe:3.2, tiles:.5 };
// 掛在牆外的大件。從街上看，牆背對玩家時，整件都在自己的房屋後面
const HUNG = new Set(['awning', 'oriel', 'balcony', 'deck', 'sign']);
// 這幾類換級時，遠近兩形在三公尺內逐點交替
const SWAP = new Set(['shop', 'niche', 'crates', 'oriel', 'stair', 'deck', 'sign']), SPAN = 3;
const FLUSH = new Set(['window', 'niche', 'door', 'gate', 'shutters', 'blinds', 'arch', 'lintel', 'hood', 'footing', 'patch', 'scar', 'gash', 'damp', 'nook', 'post', 'brace', 'truss', 'band', 'sill', 'hatch', 'shop', 'ivy', 'pipe', 'lantern']);

export async function build(kit) {
  const plan = planTown(kit.town, kit.randomizer), group = kit.townGroup(), eye = new THREE.Vector3(1e6, 0, 0), high = { value:0 };
  // market: list the shopfronts on the lane, and hide their bright awnings and ring signs there (market.js hangs its own)
  kit.laneFronts = [];
  for (const q of plan.parts) if (['shop', 'awning', 'sign', 'door', 'crates', 'pots', 'balcony', 'lantern'].includes(q.kind)) { const x = q.x + kit.TX, z = q.z + kit.TZ; if (x > -63 && x < -39 && z > 796 && z < 868) { kit.laneFronts.push({ kind:q.kind, x, y:q.y, z, turn:q.turn, sx:q.sx, sy:q.sy, sz:q.sz }); if (['awning', 'sign', 'crates'].includes(q.kind)) q.sx = q.sy = q.sz = 1e-4; } }
  // 從空中看時布簷略為放大，巷道才看得見色點
  const cloth = { value:1 };
  const chart = measure(kit.town, plan);
  const [limestone, stone] = await Promise.all(['floor-001/textures/hewn-limestone.jpg', 'floor-090/textures/stone_detail_2k_diff.webp'].map(path => new THREE.TextureLoader().loadAsync(new URL('../../../' + path, import.meta.url).href)));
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
  const map = volumeTable(plan.volumes), depth = bodyDepth(map), painted = bodySkin(map, false, stone, high, kit.lamp), carved = bodySkin(map, true, stone, high, kit.lamp);
  const count = [0, 0];
  plan.volumes.forEach((v, i) => { v.id = i; if (!v.inn) count[v.pitched = v.rise ? 1 : 0]++; });
  // bodies[級別][屋頂]，級別 2 為近、1 為中、0 為遠
  const bodies = [0, 1, 2].map(level => [flatHouse, gableHouse].map((shape, p) => batch(`${p ? 'gable' : 'flat'}-${level}`, shape(level), level > 1 ? carved : painted, count[p])));
  // 平頂屋只投一個方盒，斜頂屋要有出簷，用中級外形
  const casts = [flatHouse, gableHouse].map((shape, p) => batch((p ? 'gable' : 'flat') + '-cast', shape(p), painted, count[p], depth));
  // 全部零件合併成兩次繪製：會投影的和不投影的。樹有葉片貼圖，另作一批。
  const shapes = {}, levels = {}, swap = {};
  for (const kind in plan.counts) {
    const list = EXTRA[kind] ?? [...FINE[kind] ? [[0, FINE[kind]], [NEARER[kind], PARTS[kind]]] : [[0, PARTS[kind]]], ...PLAIN[kind] ?? []];
    levels[kind] = list.map(([from, shape], i) => {
      if (kind === 'tree' && !i) return { from, tree:true };
      shapes[kind + i] = shape();
      if (SWAP.has(kind) && i < 2) swap[kind + i] = i ? from * 2 + 1 : list[1][0] * 2;
      return { from, name:kind + i };
    });
  }
  // the same shopfront with an empty sill, for market shops that do not sell food (market.js lays out their goods)
  const bare = new Set(plan.parts.filter(p => p.kind === 'shop' && MARKET.some(m => m.sill && Math.hypot(m.front - p.x - kit.TX, m.z - p.z - kit.TZ) < .3)));
  if (bare.size) { shapes.bare0 = FINE.shop(true); shapes.bare1 = PLAIN.shop[0][1](); const far = PLAIN.shop[0][0]; swap.bare0 = far * 2; swap.bare1 = far * 2 + 1; levels.bare = [{ from:0, name:'bare0' }, { from:far, name:'bare1' }]; }
  const pooled = pool(shapes, swap), shared = { eye, cloth, lamp:kit.lamp, shapes:shapeTable(pooled.texels), leaves:leafMaterial().map, stone }, data = partTable(plan.parts, KINDS);
  const blank = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(CHUNK * 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(CHUNK * 3), 3)); g.instanceCount = 0; return g; };
  const skin = partSkin(data, shared), shade = partDepth(data, shared), ROOM = 220000;
  const solid = batch('parts', blank(), skin, ROOM), dark = batch('parts-cast', blank(), skin, ROOM, shade);
  const leafy = partSkin(data, shared, true), crown = batch('tree', PARTS.tree(), leafy, plan.counts.tree), canopy = batch('tree-cast', PARTS.tree(), leafy, plan.counts.tree, partDepth(data, shared, true));
  for (const kind in levels) for (const l of levels[kind]) { l.batch = l.tree ? crown : solid; l.start = l.tree ? 0 : pooled.chunks[l.name].from; l.count = l.tree ? 1 : pooled.chunks[l.name].count; }
  for (const o of plan.owners) for (const s of o.spans) { s.reach = KINDS[s.kind]; s.levels = levels[bare.has(plan.parts[s.from]) ? 'bare' : s.kind]; s.flush = FLUSH.has(s.kind); s.hung = HUNG.has(s.kind); s.swap = SWAP.has(s.kind); s.cast = CAST.has(s.kind); }
  // 每個零件的位置和朝向：[x, y, z, 法線 x, y, z]。瓦片的法線垂直於斜面。
  const lay = new Float32Array(plan.parts.length * 6);
  plan.parts.forEach((p, i) => { const k = p.lit < 0 ? -p.lit : 0, n = k ? 1 / Math.hypot(1, k) : 1; lay.set([p.x, p.y, p.z, Math.sin(p.turn) * (k || 1) * n, k ? n : 0, Math.cos(p.turn) * (k || 1) * n], i * 6); });

  // 腰線和橫樑長過六公尺，畫面外的餘量要按長度
  const span = new Float32Array(plan.parts.length).fill(3.2); plan.parts.forEach((p, i) => { if (p.kind === 'band' || p.kind === 'sill') span[i] = Math.max(3.2, Math.abs(p.sx) / 2 + .5); });

  const inn = buildInn(kit, plan.inn, limestone), spot = new THREE.Vector3();
  group.add(inn.group);

  // 街上的視線多半被前排房屋擋住。horizon 記下每個方位被牆擋到多高（仰角的正切），整棟藏在後面的房屋不畫。
  // 只取完全在前面的牆，高度取最遠的一角，所以露出一點的房屋一定會畫。
  const SKY = 1440, RING = 4, RINGS = 480, horizon = new Float32Array(SKY), queue = new Int32Array(plan.owners.length), walls = [], place = new Int32Array(RINGS + 1), wallPlace = new Int32Array(RINGS + 1);
  for (const o of plan.owners) {
    let top = 0; for (const v of o.volumes) top = Math.max(top, v.y0 + v.h + (v.rise ? v.rise + .4 : 0));
    for (const s of o.spans) for (let i = s.from; i < s.from + s.count; i++) top = Math.max(top, plan.parts[i].y + (TALL[s.kind] ?? .6) * plan.parts[i].sy);
    o.top = top; o.far = o.reach + 2.5;
    for (const v of o.volumes) if (!v.y0 && !v.inn && !v.shed) walls.push({ x:v.x, z:v.z, a:v.c * v.w / 2, b:v.s * v.w / 2, c:-v.s * v.d / 2, d:v.c * v.d / 2, half:Math.hypot(v.w, v.d) / 2, top:v.h - (v.rise ? 0 : .5) });
  }
  const seenOwner = new Uint8Array(plan.owners.length), wallRing = new Int32Array(walls.length), ownRing = new Int32Array(plan.owners.length), wallQueue = new Int32Array(walls.length), bin = SKY / (Math.PI * 2);
  // 每走半公尺才重算一次。STEP 為留給這半公尺的餘量，兩次之間也不會錯藏房屋
  const STEP = .5, stood = new THREE.Vector3(1e6, 0, 0); let stoodOpen = false;
  function shade1(w) {
    const x = w.x - eye.x, z = w.z - eye.z, mid = Math.atan2(z, x); let lo = 0, hi = 0, far = 0;
    for (let k = 0; k < 4; k++) {
      const p = k & 1 ? 1 : -1, q = k & 2 ? 1 : -1, cx = x + p * w.a + q * w.c, cz = z + p * w.b + q * w.d; let t = Math.atan2(cz, cx) - mid;
      if (t > Math.PI) t -= Math.PI * 2; else if (t < -Math.PI) t += Math.PI * 2;
      lo = Math.min(lo, t); hi = Math.max(hi, t); far = Math.max(far, cx * cx + cz * cz);
    }
    const slip = STEP / Math.max(STEP, Math.hypot(x, z) - w.half), tall = (w.top - eye.y - .1) / (Math.sqrt(far) + STEP), b = Math.floor((mid + hi - slip) * bin);
    for (let i = Math.ceil((mid + lo + slip) * bin); i < b; i++) { const j = (i + SKY * 2) % SKY; if (horizon[j] < tall) horizon[j] = tall; }
  }
  function overlook(open) {
    const { owners } = plan; if (open === stoodOpen && Math.hypot(eye.x - stood.x, eye.z - stood.z) < STEP && Math.abs(eye.y - stood.y) < .1) return;
    stood.copy(eye); stoodOpen = open; seenOwner.fill(1); if (!open) return;
    horizon.fill(-9); place.fill(0); wallPlace.fill(0);
    for (let i = 0; i < walls.length; i++) { const w = walls[i], d = Math.hypot(w.x - eye.x, w.z - eye.z), k = wallRing[i] = d > w.half + .5 && d < 620 ? Math.min(RINGS - 1, Math.ceil((d + w.half + STEP) / RING)) : -1; if (k >= 0) wallPlace[k + 1]++; }
    for (let i = 0; i < owners.length; i++) { const o = owners[i], k = ownRing[i] = Math.min(RINGS - 1, Math.max(0, Math.floor((Math.hypot(o.x - eye.x, o.z - eye.z) - o.far) / RING))); place[k + 1]++; }
    for (let k = 0; k < RINGS; k++) { place[k + 1] += place[k]; wallPlace[k + 1] += wallPlace[k]; }
    for (let i = 0; i < walls.length; i++) if (wallRing[i] >= 0) wallQueue[wallPlace[wallRing[i]]++] = i;
    for (let i = 0; i < owners.length; i++) queue[place[ownRing[i]]++] = i;
    const n = wallPlace[RINGS - 1]; let w = 0;
    for (let q = 0; q < owners.length; q++) {
      const i = queue[q], k = ownRing[i]; while (w < n && wallRing[wallQueue[w]] <= k) shade1(walls[wallQueue[w++]]);
      if (!k) continue;
      const o = owners[i], x = o.x - eye.x, z = o.z - eye.z, d = Math.hypot(x, z), tall = (o.top - eye.y + .1) / (d - o.far - STEP), mid = Math.atan2(z, x), half = Math.asin(Math.min(1, (o.far + STEP) / d)), b = Math.ceil((mid + half) * bin); let hid = true;
      for (let j = Math.floor((mid - half) * bin); j <= b; j++) if (horizon[(j + SKY * 2) % SKY] <= tall) { hid = false; break; }
      if (hid) seenOwner[i] = 0;
    }
  }

  const view = new THREE.Matrix4(), last = new THREE.Matrix4().multiplyScalar(0), frustum = new THREE.Frustum(), { owners } = plan;
  const ahead = new THREE.Vector3();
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
        if (k <= 1 && list[0].tree && n && away > 25) n = Math.max(n, Math.min(3, n + (away > 80 ? 2 : 1)));
        for (let i = s.from; i < s.from + s.count; i++) {
          // 影子每走三十六公尺才重畫一次。前方七十公尺內的樹遲早走到面前，一律用細葉影；身後的樹用簡形
          const px = lay[i * 6] - eye.x, pz = lay[i * 6 + 2] - eye.z, off = k <= 1 && list[0].tree ? Math.hypot(px, pz) : 0;
          const l = off > 25 && px * ahead.x + pz * ahead.z < -8 ? list[Math.max(n, off > 50 ? 2 : 1)] : list[n];
          lay1(l, i, l.tree ? canopy : dark);
        }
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
    camera.getWorldDirection(ahead);
    const low = eye.y < 11; overlook(low);
    for (let n = 0; n < owners.length; n++) {
      if (!seenOwner[n]) continue;
      const o = owners[n], dx = o.x - eye.x, dz = o.z - eye.z, away = Math.sqrt(dx * dx + dz * dz + Math.max(0, eye.y - 7) ** 2), r = o.reach + 5;
      let seen = true;
      for (const p of planes) if (p[0] * o.x + p[1] * 4 + p[2] * o.z + p[3] < -r) { seen = false; break; }
      if (!seen) continue;
      const level = away < NEAR * k ? 2 : away < MIDDLE * k && !low ? 1 : 0;   // 街上看遠屋，壓頂石不足一個像素，直接用最簡的外形
      for (const v of o.volumes) push(bodies[level][v.pitched], v.id);
      const size = o.reach + 2.5, close = away < 60 * k;
      for (const s of o.spans) {
        if (away - (close || s.reach < 120 ? size : 0) > s.reach * k) { if (s.reach < 120) continue; break; }
        const list = s.levels, end = s.from + s.count;
        if (!close && !s.flush && s.kind !== 'tiles') {
          let n = list.length - 1;
          while (n && away <= list[n].from * k) n--;
          const under = list[n].tree && away + size > (list[1].from - BLEND) * k;
          for (let i = s.from; i < end; i++) {
            if (low && s.hung) { const q = i * 6, x = lay[q] - eye.x, z = lay[q + 2] - eye.z; if (x * lay[q + 3] + z * lay[q + 5] > .35 * Math.sqrt(x * x + z * z)) continue; }
            lay1(list[n], i); if (under) lay1(list[1], i);
          }
          continue;
        }
        // 近處逐件挑選：太遠、背向、畫面外的都不畫
        for (let i = s.from; i < end; i++) {
          const q = i * 6, x = lay[q] - eye.x, y = lay[q + 1] - eye.y, z = lay[q + 2] - eye.z, far = Math.sqrt(x * x + y * y + z * z);
          if (far > s.reach * k * .97) continue;
          if ((s.flush || s.kind === 'tiles') && x * lay[q + 3] + y * lay[q + 4] + z * lay[q + 5] > .25) continue;
          let show = true;
          if (close) for (const p of planes) if (p[0] * lay[q] + p[1] * lay[q + 1] + p[2] * lay[q + 2] + p[3] < -span[i]) { show = false; break; }
          if (!show) continue;
          let n = list.length - 1;
          while (n && far <= list[n].from * k) n--;
          lay1(list[n], i);
          if (s.swap && !n && far > (list[1].from - SPAN) * k) lay1(list[1], i);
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

export default { name:'houses', group:'town', priority:2, visible:distance => distance < 2, space:'town', build };
