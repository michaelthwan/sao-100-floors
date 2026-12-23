// 城內七塊綠地的樹，和東面的教堂。
import * as THREE from 'three';
import { createPlanting } from './garden-trees.js?v=2';
import { buildChurch } from './parks-church.js?v=2';

const { hypot } = Math;

export async function build(kit) {
  const { town } = kit, group = kit.townGroup(), plants = createPlanting(), kept = [];
  for (const [x, z, r] of town.trees) {
    if (!town.patches.some(([a, b, p, q]) => ((x - a) / p) ** 2 + ((z - b) / q) ** 2 < 1.4)) continue;
    // 規劃圖的樹冠互相重疊，樹幹之間至少留 4.2 公尺
    if (kept.every(k => hypot(k[0] - x, k[1] - z) > 4.2)) kept.push([x, z, r]);
  }
  for (const [x, z, r] of kept) plants.plant('oak', x, 0, z, r * .44);
  const random = kit.randomizer(73);
  // 綠地邊緣的灌木
  for (const [x, z, a, b] of town.patches) for (let i = 0; i < 14; i++) {
    const t = i * 2.4, u = x + Math.cos(t) * a * .86, v = z + Math.sin(t) * b * .8;
    if (kept.every(k => hypot(k[0] - u, k[1] - v) > 1.6)) plants.plant(i % 5 ? 'shrub' : 'broom', u, .02, v, .6 + .4 * random());
  }
  group.add(plants.finish(), buildChurch(kit));
  const eye = new THREE.Vector3();
  return {
    group, facts:{ trees:kept.length },
    update(dt, elapsed, camera) { plants.update(eye.set(camera.position.x - kit.TX, camera.position.y, camera.position.z - kit.TZ)); },
  };
}
