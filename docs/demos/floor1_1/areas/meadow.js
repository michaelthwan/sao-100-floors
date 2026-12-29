// 城外的草、花、蝴蝶。以 4 公尺的塊鋪在鏡頭四周，每幀只交出看得見的塊。
import { createField, CELL } from './meadow-field.js?v=10';
import { groundColour } from './terrain-colour.js?v=4';
import { bed, BEDS } from './meadow-lands.js?v=4';
import { along } from '../terrain.js?v=5';
import { createPlants } from './meadow-plants.js?v=11';

const { hypot, floor, ceil, sqrt, min, max } = Math;

export async function build(kit) {
  const { THREE, TX, TZ, height } = kit, solidsOf = ['hamlets', 'ruins', 'tolbana', 'labyrinth', 'water', 'cliffs', 'rim', 'forest'];
  const field = await createField(kit, groundColour(kit)), plants = createPlants(kit, field), { shared } = plants;
  const group = new THREE.Group(), REACH = 88;
  // 每層：形狀、材質、塊數上限、最遠距離
  const layer = (geometry, material, most) => {
    const cell = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('cell', cell);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false;
    group.add(mesh);
    return { mesh, geometry, cell, most, count:0 };
  };
  const grass = [layer(plants.bladeShape(plants.BLADES, [0, .36, .72, 1]), plants.blade, 90), layer(plants.bladeShape(330, [0, .5, 1]), plants.blade, 330), layer(plants.bladeShape(90, [0, 1]), plants.blade, 1500)];
  const flowers = [layer(plants.flowerShape(plants.FLOWERS, 7, true), plants.flower, 220), layer(plants.flowerShape(25, 4, false), plants.flower, 900)];
  const ferns = layer(plants.fernShape(7), plants.fern, 160), sheet = plants.sheet(), MOTES = 136;
  group.add(sheet);
  // 0 為蝴蝶，1 為草絮，2 為湖邊的蜻蜓，3 為樹林和水邊夜裡的螢火
  const motes = layer(plants.wings, plants.mote, MOTES);
  for (let i = 0; i < MOTES; i++) motes.cell.setXYZW(i, field.hash(i, 1), field.hash(i, 2), field.hash(i, 3), i < 20 ? 0 : i < 70 ? 1 : i < 92 ? 2 : 3);
  motes.cell.needsUpdate = true; motes.geometry.instanceCount = MOTES;
  const layers = [...grass, ...flowers, ferns];

  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 3.2);
  const put = (l, x, z, seed, born) => { if (l.count < l.most) { const a = l.cell.array, i = l.count++ * 4; a[i] = x; a[i + 1] = z; a[i + 2] = seed; a[i + 3] = born; } };
  function hide() { for (const l of layers) l.mesh.visible = false; motes.mesh.visible = false; }
  const ease = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };
  const rough = (x, z) => { const i = floor(x), j = floor(z), a = ease(x - i), b = ease(z - j), h = field.hash; return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  // 等全部區載入後，讀取建築的位置並避開
  const known = new Set();
  let asked = 0, boxes = null;
  function learn(elapsed) {
    const areas = kit.areas ?? globalThis.floor1_1?.areas;
    if (elapsed < asked || !areas) return;
    asked = elapsed + (known.size < solidsOf.length ? 2 : 1e9);
    const found = solidsOf.filter(n => areas[n] && !known.has(n));
    for (const n of found) known.add(n);
    const solids = found.filter(n => n !== 'forest').flatMap(n => areas[n].solids ?? []);
    const extra = found.map(n => areas[n].bare).filter(Boolean), rock = found.includes('cliffs') && areas.cliffs.plan?.inner;
    // 崖腳由輪廓向外伸出約 8 公尺
    // 查詢較慢，每 2 公尺算一次並記住
    const kept = new Map();
    if (rock) extra.push((px, pz) => {
      if (Math.abs(pz + 300) > 130) return 0;
      const u = floor(px / 2), v = floor(pz / 2), id = u * 4096 + v;
      let k = kept.get(id);
      if (k === undefined) { if (kept.size > 30000) kept.clear(); kept.set(id, k = 1 - min(1, max(0, (-rock(u * 2 + 1, v * 2 + 1) - 7) / 5))); }
      return k;
    });
    if (solids.length || extra.length) field.avoid(solids, extra);
    // 樹林區已算好配置，這裡只取用結果
    if (found.includes('forest')) import('./forest-plan.js?v=4').then(({ forestPlan }) => { const plan = forestPlan(kit); field.useWoods(plan); out.trail = plan.trail; }).catch(() => {});
    // 兩村的小路和田
    const { medai, raizel } = kit.terrain.PADS;
    if (found.includes('hamlets') && !areas.hamlets.bare) for (const [file, [u, v]] of [['medai', medai], ['raizel', raizel]]) import(`./hamlets-${file}.js?v=1`).then(({ paint }) => field.avoid([], [(px, pz) => {
      if (hypot(px - u, pz - v) > 88) return 0;
      const p = paint(px - u, pz - v);
      return p ? min(1, 1.25 * max(p[0], p[1], p[2])) : 0;
    }])).catch(() => {});
    // 湖邊小徑兩側 3 公尺、小屋和碼頭
    if (found.includes('water')) import('./water-plan.js?v=2').then(({ TRAILS = [], KEEP = [] }) => field.avoid([], [(px, pz) => {
      let k = 0;
      // 先看外框，多數地點不必逐段計算
      for (const [line, x0, x1, z0, z1] of boxes ??= TRAILS.map(l => [l, min(...l.map(p => p[0])) - 4, max(...l.map(p => p[0])) + 4, min(...l.map(p => p[1])) - 4, max(...l.map(p => p[1])) + 4])) if (px > x0 && px < x1 && pz > z0 && pz < z1) k = max(k, 1 - min(1, max(0, (along(line, px, pz) - 1.3 - 2.2 * rough(px / 3.4, pz / 3.4)) / 1.7)));
      for (const [u, v, r] of KEEP) {
        const d = hypot(px - u, pz - v) / r; if (d > 1.3) continue;
        // 屋旁被踩短的草：由中央向外漸密，外圍彎曲，夾著零星草叢
        const worn = 1 - ease((d + .55 * (rough(px / 6.5, pz / 6.5) - .5) - .35) / .7);
        k = max(k, ease((worn + .7 * (rough(px / 1.9 + 9, pz / 1.9) - .5) - .18) / .62));
      }
      return k;
    }])).catch(() => {});
    if (found.includes('ruins') && !areas.ruins.bare) import('./ruins-plan.js?v=2').then(({ KEEP }) => field.avoid([], [(px, pz) => KEEP.some(([u, v, r]) => hypot(px - u, pz - v) < r) ? .7 : 0])).catch(() => {});
  }
  function update(dt, elapsed, camera) {
    learn(elapsed);
    const { x, y, z } = camera.position;
    // 鎮內不畫。離地太高或離開起伏範圍也不畫
    const town = hypot(x - TX, z - TZ), away = min(1, max(0, (town - 520) / 25)), reach = 56 + (REACH - 56) * away, lift = y - height(x, z);
    // 花田的底色只在城外 700 公尺內顯示
    sheet.visible = town > 545 && BEDS.some(f => hypot(x - f.x, y, z - f.z) < 700 * min(1.5, sqrt(kit.detail.value)));
    if (!camera.isPerspectiveCamera || town < 470 || lift > reach || hypot(x, z) > kit.plan.radius + reach) return hide();
    shared.mTime.value = elapsed; shared.mEye.value.copy(camera.position);
    const detail = kit.detail.value, dense = min(1.7, max(.45, sqrt(detail)));
    // 鎮旁沿用鎮的預算，只留稀疏的草
    const thick = min(dense, 1 + away) * (.32 + .68 * away);
    shared.mThick.value = thick; shared.mReach.value = reach; shared.mBloom.value = away;
    shared.mLake.value = 1 - min(1, max(0, (kit.terrain.wetland(x, z) - 14) / 30));
    field.follow(x, z, reach, elapsed, 2.5);
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(view);
    for (const l of layers) l.count = 0;
    const a = floor((x - reach) / CELL), b = ceil((x + reach) / CELL), c = floor((z - reach) / CELL), d = ceil((z + reach) / CELL);
    for (let j = c; j < d; j++) for (let i = a; i < b; i++) {
      const born = field.age(i, j);
      if (born < 0) continue;
      const k = field.index(i, j), cover = field.cover[k], bloom = field.bloom[k];
      if (cover < .02) continue;
      const px = (i + .5) * CELL, pz = (j + .5) * CELL, py = field.level[k], far = max(0, sqrt((px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2) - 2.9);
      if (far > reach) continue;
      ball.center.set(px, py + .4, pz);
      if (!frustum.intersectsSphere(ball)) continue;
      const seed = field.hash(i, j), planted = bloom > .8 && far < 46 && BEDS.some((f, n) => bed(n, px, pz) > .6), at = keepAt(far) * thick * (planted ? .46 : field.fern[k] > .1 ? .8 : 1);
      put(grass[at > .365 ? 0 : at > .10 ? 1 : 2], i * CELL, j * CELL, seed, born);
      if (bloom > 0 && away > 0 && far < 60) put(flowers[far < 15.2 && thick > .4 ? 0 : 1], i * CELL, j * CELL, seed, born);
      // 花田多疊兩塊，用另外的種子錯開位置
      if (planted && away > 0) for (let n = 1; n < (far < 22 ? 3 : 2); n++) put(flowers[1], i * CELL, j * CELL, (seed + n * .271) % 1, born);
      if (field.fern[k] > .1 && far < 40) put(ferns, i * CELL, j * CELL, seed, born);
    }
    for (const l of layers) {
      l.mesh.visible = l.count > 0; l.geometry.instanceCount = l.count;
      l.cell.clearUpdateRanges(); l.cell.addUpdateRange(0, l.count * 4); l.cell.needsUpdate = l.count > 0;
    }
    // 蜻蜓和水邊的螢火只在水邊和樹林才需要
    motes.geometry.instanceCount = shared.mLake.value > 0 || z < -340 ? MOTES : 70;
    motes.mesh.visible = lift < 14 && town > 545;
  }
  // 與著色器的 keep 相同：這個距離還看得見的葉片比例
  const keepAt = far => Math.pow(min(1, 6 / max(far, .1)), 1.44) * 1.22;
  const out = { group, world:true, update, layers, field };
  return out;
}
