// 路旁以小段合批。與村落共用材質，座標以各村為原點。
import * as THREE from 'three';
import { maker, STONE, LEAF, WOOD } from '../../shared/villages/horunka-tools.js';
import { leaf } from '../../shared/villages/horunka-house.js';

const { sin, cos, PI } = Math;
const stone = new THREE.IcosahedronGeometry(1, 0);
export function vergeKit(kit, skin, ground, seed) {
  const meshes = [], solids = [], rng = kit.randomizer(seed);
  function section(build, reach = 145) {
    const m = maker(kit.randomizer(seed + meshes.length + 1));
    const pick = list => list[Math.floor(rng() * list.length)];
    const solid = (x, z, r, h, lo = -.3) => {
      const y = ground(x, z);
      solids.push({ kind:'drum', x, z, r, y0:y + lo, y1:y + h });
    };
    const pebble = (x, z, w, h, d, a) => {
      m.add(stone.clone().scale(w, h, d), pick(['#928771', '#b9ab8c', '#807965', '#999483']), { surf:STONE, x, y:ground(x, z) - .02, z, ry:a, rz:.16 * (rng() - .5), tone:.28 });
    };
    // 石埂中段壓實，末端逐漸散開成碎石。高度在一步之內。
    function edge(x, z, a, n) {
      for (let i = 0; i < n; i++) {
        const s = .36 + .64 * sin(PI * (i + .5) / n), t = (rng() - .5) * .23;
        const u = x + t * sin(a), v = z + t * cos(a);
        pebble(u, v, (.36 + .26 * rng()) * s, (.15 + rng() * .2) * s, .36 * s, a + .4 * (rng() - .5));
        for (let j = 0; j < 2; j++) pebble(u + rng() - .5, v + rng() - .5, .08 + .14 * rng(), .06 + .07 * rng(), .13, a + rng());
        x += .72 * cos(a); z -= .72 * sin(a);
      }
    }
    // 一簇由中心往外逐漸矮化。穗梗分段彎向光源。
    function patch(x, z, r, high, colour, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = i * 2.4 + rng(), t = Math.sqrt(rng()), u = x + r * t * sin(a), v = z + r * t * cos(a);
        const y = ground(u, v), h = high * (1.12 - .56 * t) * (.72 + rng() * .55), dx = .18 * h * sin(a), dz = .18 * h * cos(a);
        const light = pick(['#74983f', '#a1ac41', '#658236', '#617736']);
        for (let j = 0; j < 5; j++) {
          const k = a + j * 2.39;
          leaf(m, u, y - .035, v, h * (.44 + rng() * .4), .08 + .10 * h, k, .6 + rng() * .7, light, { extra:.018 });
        }
        if (!colour || rng() < .23) continue;
        m.rod([u, y, v], [u + dx, y + h, v + dz], .018, .018, '#738334', { surf:LEAF });
        for (let j = 0; j < 4; j++) {
          const k = 1 - .075 * j, w = h * (.052 + j * .019);
          const px = u + dx * k + w * .66 * sin(j * 2), pz = v + dz * k + w * .66 * cos(j * 2);
          for (let l = 0; l < 5; l++) leaf(m, px, y + k * h, pz, w * 1.18, w * .83, l * 1.257 + j, .55 + rng() * .54, j ? colour : '#ffe7af', { extra:.012 });
          leaf(m, px, y + k * h, pz, w * .57, w * .56, a, 1.28, '#ffcc50');
        }
      }
    }
    const post = (x, z, h, r, colour) => {
      const y = ground(x, z);
      m.drum(x, y - .22, z, r, h + .22, colour, 8, r * .84, { surf:WOOD });
      solid(x, z, r, h);
      return y + h;
    };
    build({ m, solid, edge, pebble, patch, post, rng, pick });
    const geo = m.finish(), mesh = new THREE.Mesh(geo, skin);
    geo.computeBoundingSphere(); mesh.name = 'village-verge'; mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.reach = reach; meshes.push(mesh);
  }
  const q = new THREE.Vector3();
  function update(x, z, y, town) {
    q.set(x, y, z);
    for (const mesh of meshes) {
      const g = mesh.geometry, d = g.boundingSphere.distanceToPoint(q);
      mesh.visible = !town && d < mesh.userData.reach;
      if (mesh.visible) g.setDrawRange(0, g.userData.steps[d < 42 ? 2 : 1]);
    }
  }
  return { section, meshes, solids, update };
}
