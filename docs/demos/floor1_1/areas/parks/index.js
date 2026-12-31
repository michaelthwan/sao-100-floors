// 城內七塊綠地的樹，和東面的教堂。
import * as THREE from 'three';
import { createPlanting } from '../../shared/buildings/garden-trees.js';
import { buildChurch } from './parks-church.js';
import { furnish } from './parks-interior.js';

const { hypot, max, min, cos, sin, sqrt, PI } = Math;

// 離路邊和房屋最少的距離。太近時先推開，仍然不合便不種。
function clearance(town) {
  const roads = [...town.streets, [0, -town.radius, 0, -town.plaza, town.aveN * 2], [0, town.plaza, 0, town.radius, town.aveS * 2]];
  const houses = town.houses.map(([x, z, w, d, deg]) => { const t = -deg * PI / 180; return [x, z, w / 2, d / 2, cos(t), sin(t)]; });
  const toRoad = ([a, b, c, d, w], x, z) => {
    const u = c - a, v = d - b, t = max(0, min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v))), px = x - a - u * t, pz = z - b - v * t, far = hypot(px, pz);
    return [far - w / 2, far > .01 ? px / far : -v / hypot(u, v), far > .01 ? pz / far : u / hypot(u, v)];
  };
  const free = (x, z, gap, wall) => roads.every(r => toRoad(r, x, z)[0] >= gap - .001)
    && houses.every(([a, b, w, d, c, s]) => { const p = x - a, q = z - b; return hypot(max(0, Math.abs(p * c - q * s) - w), max(0, Math.abs(p * s + q * c) - d)) >= wall; });
  return {
    free,
    move(x, z, gap, wall) {
      for (let pass = 0; pass < 4; pass++) for (const r of roads) { const [far, a, b] = toRoad(r, x, z); if (far < gap) { x += a * (gap - far); z += b * (gap - far); } }
      return free(x, z, gap, wall) ? [x, z] : null;
    },
  };
}

export async function build(kit) {
  const { town } = kit, group = kit.townGroup(), plants = createPlanting(kit.detail, kit.aim, kit.lamp, kit.warm), kept = [], solids = [], clear = clearance(town);
  const inPatch = (x, z, k) => town.patches.some(([a, b, p, q]) => ((x - a) / p) ** 2 + ((z - b) / q) ** 2 < k);
  for (const [x, z, r] of town.trees) {
    if (!inPatch(x, z, 1.4)) continue;
    const size = r * .44, at = clear.move(x, z, 2, 1.6);
    // 規劃圖的樹冠互相重疊，樹幹之間至少留 4.2 公尺
    if (at && inPatch(...at, 1.6) && kept.every(k => hypot(k[0] - at[0], k[1] - at[1]) > 4.2)) kept.push([...at, size]);
  }
  for (const [x, z, size] of kept) { plants.plant('oak', x, 0, z, size); solids.push({ kind:'drum', x, z, r:.22 * sqrt(max(1, size)), y0:0, y1:4 }); }
  const random = kit.randomizer(73);
  let shrubs = 0;
  // 綠地邊緣的灌木
  for (const [x, z, a, b] of town.patches) for (let i = 0; i < 14; i++) {
    const t = i * 2.4, at = clear.move(x + cos(t) * a * .86, z + sin(t) * b * .8, 2.2, 1.2), size = .6 + .4 * random();
    if (at && kept.every(k => hypot(k[0] - at[0], k[1] - at[1]) > 1.6)) { plants.plant(i % 5 ? 'shrub' : 'broom', at[0], .02, at[1], size); shrubs++; }
  }

  const [CX, CZ] = town.church, church = buildChurch(kit), inside = furnish(kit, church), holder = new THREE.Group();
  holder.position.set(CX, 0, CZ);
  holder.add(church.shell.finish('church'), inside.group);
  group.add(plants.finish(), holder);
  for (const s of [...church.solids, ...inside.solids]) solids.push({ ...s, x:s.x + CX, z:s.z + CZ });
  for (const s of [1, -1]) kit.addLamp(CX - 20.2, CZ + s * 2.95, { y:3.2, radius:9, power:.9 });
  kit.addLamp(CX - 18, CZ, { y:2.2, radius:8, power:.7 });

  // 中殿和橫翼各一個範圍，合成十字形
  const lights = inside.lights.map(l => ({ ...l, x:l.x + CX, z:l.z + CZ })), day = lights.map(l => l.power);
  const room = (x, z, w, d) => ({ name:'教堂', x:CX + x, z:CZ + z, w, d, turn:0, y0:0, y1:14, lights, hide:['garden', 'gate'] });
  const rooms = [room(0, 0, 37, 11), room(9, 0, 9, 25)];
  const eye = new THREE.Vector3();
  return {
    group, solids, rooms, facts:{ trees:kept.length, shrubs },
    update(dt, elapsed, camera) {
      eye.set(camera.position.x - kit.TX, camera.position.y, camera.position.z - kit.TZ);
      plants.update(eye);
      const x = eye.x - CX, z = eye.z - CZ, away = hypot(x + 19, eye.y - 1.7, z), before = -18.4 - x;
      // 室外只有在門前才看得進去
      inside.group.visible = Math.abs(x) < 23.5 && Math.abs(z) < 12.6 && eye.y < 15 || before > 0 && away < 60 * kit.detail.value && Math.abs(z) < 3 + before * 6;
      if (!inside.group.visible) return;
      const lamp = kit.lamp.value;
      lights.forEach((l, i) => { l.power = day[i] * (.8 + .2 * lamp); });
      inside.update(elapsed);
    },
  };
}

export default { name:'parks', group:'town', priority:7, visible:distance => distance < 2, space:'town', build };
