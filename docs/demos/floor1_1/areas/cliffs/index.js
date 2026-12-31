// 達爾哈里地壘：崖、山谷、北之洞窟、瀑布和崖上的植物。全部以世界座標建造。
import * as THREE from 'three';
import { useGround } from '../../shared/terrain/terrain-colour.js';
import { planCliffs } from '../../shared/terrain/cliffs-plan.js';
import { buildFaces, buildTops, buildArch, buildTowers, boulderShapes, rockSkin } from '../../shared/terrain/cliffs-rock.js';
import { buildSolids, scatterBoulders } from './cliffs-solids.js';

const { hypot, max } = Math;

export async function build(kit) {
  const P = planCliffs(kit), group = new THREE.Group(), solids = buildSolids(kit, P), parts = [];
  await kit.pause();
  const towers = buildTowers(P), arch = buildArch(P), chunks = [...buildFaces(kit, P)];
  await kit.pause();
  chunks.push(...buildTops(kit, P), arch, ...towers);
  const shapes = boulderShapes(), stones = scatterBoulders(kit, P, shapes);
  solids.push(...arch.solids);
  for (const t of towers) solids.push({ kind:'drum', x:t.x, z:t.z, ...t.solid });
  for (const s of stones) if (s.solid) solids.push(s.solid);

  // ---- 岩體。每塊按距離換級，不顯示的不畫
  let nv = 0, ni = 0; const count = g => { nv += g.attributes.position.count; ni += g.index.count; };
  for (const c of chunks) c.levels.forEach(count); shapes.flat().forEach(count);
  const rock = new THREE.BatchedMesh(chunks.length + stones.length, nv, ni, rockSkin(kit, useGround(kit), P)), one = new THREE.Matrix4();
  rock.name = 'cliffs-rock'; rock.frustumCulled = false; rock.sortObjects = false; rock.castShadow = rock.receiveShadow = true;
  for (const c of chunks) { c.ids = c.levels.map(g => rock.addGeometry(g)); c.levels.forEach(g => g.dispose()); c.id = rock.addInstance(c.ids.at(-1)); c.level = c.ids.length - 1; rock.setMatrixAt(c.id, one); }
  const ids = shapes.map(l => l.map(g => rock.addGeometry(g)));
  for (const s of stones) { s.ids = ids[s.form]; s.id = rock.addInstance(s.ids[1]); s.level = 2; s.r = 0; s.far = [s.size < .45 ? 7 : 40 + 22 * s.size, 45 + 200 * s.size]; rock.setMatrixAt(s.id, s.matrix); rock.setVisibleAt(s.id, false); }
  group.add(rock);
  for (const name of ['cave', 'water', 'props', 'plants']) try { const made = await (await import(`./cliffs-${name}.js`)).build(kit, P, solids); group.add(...made.parts); parts.push(made); } catch (e) { console.warn('[cliffs]', name, e.message); }

  const seen = new THREE.Vector3(1e9, 0, 0), all = [...chunks, ...stones]; let scale = 0;
  function update(dt, elapsed, camera) {
    const p = camera.position, k = kit.detail.value, town = hypot(p.x - kit.TX, p.z - kit.TZ) < 540;
    for (const q of parts) q.update?.(elapsed, camera, k, town);
    if (k === scale && p.distanceToSquared(seen) < 4) return;
    scale = k; seen.copy(p);
    for (const c of all) {
      const d = max(0, hypot(c.x - p.x, (c.y - p.y) * .8, c.z - p.z) - c.r) / k; let level = 0;
      while (level < c.far.length && d > c.far[level] + (c.level > level ? -2 : 2)) level++;
      if (town && level < c.far.length - 1) level = c.far.length - 1;
      if (level === c.level) continue;
      const show = level < c.ids.length;
      if (show) rock.setGeometryIdAt(c.id, c.ids[level]);
      rock.setVisibleAt(c.id, show); c.level = level;
    }
  }
  update(0, 0, kit.camera);
  // 不長草的地方，供 meadow 使用：水潭、洞窟和碎石坡。傳回 0 至 1
  const pools = parts.find(p => p.falls)?.falls.map(f => f.pool) ?? [], cave = parts.find(p => p.cave)?.cave, kept = new Map();
  function bare(x, z) {
    if (Math.abs(z + 300) > 125) return 0;
    for (const q of pools) if (hypot(q.x - x, q.z - z) < q.r * 1.22 + .3) return 1;
    if (cave && z < -224 && z > -376) { const q = cave.at(z), u = x - q.x; if (u > -q.west - 2 && u < q.east + q.niche + 2) return 1; }
    const i = Math.floor(x), j = Math.floor(z), id = i * 4096 + j; let k = kept.get(id);
    if (k === undefined) { if (kept.size > 40000) kept.clear(); kept.set(id, k = Math.min(1, P.rise(i + .5, j + .5) * 4)); }
    return k;
  }
  return { bare, pools, group, world:true, solids, rooms:parts.flatMap(p => p.rooms ?? []), update, plan:P, lookout:parts.find(p => p.view)?.view };
}

export default { name:'cliffs', group:'outer', priority:30, visible:distance => true, space:'world', build };
