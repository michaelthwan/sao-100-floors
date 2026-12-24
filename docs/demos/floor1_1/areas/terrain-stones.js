// 溪岸和池邊的石。只畫鏡頭附近的，移動一段距離才更新。
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildScatter } from './terrain-scatter.js?v=1';

const { sin, cos, PI, hypot, max, min } = Math;

export function buildStones(kit) {
  const T = kit.terrain, { BROOK, POND, BRIDGE } = T, random = kit.randomizer(733), list = [];
  const shape = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute('uv').deleteAttribute('normal')), p = shape.attributes.position;
  // 切出幾個平面，石頭才有稜角
  const cuts = [[.8, .5, .3, .78], [-.6, .3, .7, .74], [.1, .95, -.2, .7], [-.3, .4, -.85, .8], [.7, -.2, -.7, .82]].map(([x, y, z, d]) => [new THREE.Vector3(x, y, z).normalize(), d]), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over); } p.setXYZ(i, v.x, v.y, v.z); }
  const geometry = shape.toNonIndexed(); geometry.computeVertexNormals();
  const dummy = new THREE.Object3D(), colour = new THREE.Color(), light = new THREE.Color('#ddd6c4'), dark = new THREE.Color('#a09c90');
  function add(x, z, size) {
    if (hypot(x - BRIDGE.x, z - BRIDGE.z) < 9 || T.road(x, z) < 4.5) return;
    dummy.position.set(x, T.height(x, z) + size * .12, z); dummy.rotation.set(random() * .5, random() * PI * 2, random() * .5);
    dummy.scale.set(size * (.8 + random() * .6), size * (.5 + random() * .3), size * (.8 + random() * .4)); dummy.updateMatrix();
    const wet = T.water(x, z) - dummy.position.y - size * .2 > 0 ? .72 : 1;
    colour.copy(dark).lerp(light, random()).multiplyScalar(wet);
    list.push({ x, z, m:dummy.matrix.clone(), c:[colour.r, colour.g, colour.b] });
  }
  // 石頭成群，彎位外側較大
  for (let n = 1; n < BROOK.length; n++) {
    const [ax, az] = BROOK[n - 1], [bx, bz] = BROOK[n], l = hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    for (let s = 0; s < l; s += 3 + random() * 5) for (const side of [1, -1]) {
      if (random() < .12) continue;
      const big = random() ** 3 * .75 + .2, d = 3.4 + (random() - .4) * 1.4, x = ax + ux * s - uz * d * side, z = az + uz * s + ux * d * side;
      add(x, z, big);
      for (let k = 0, m = 3 + random() * 5; k < m; k++) { const t = random() * PI * 2, r = big * 1.1 + random() * 1.1; add(x + cos(t) * r, z + sin(t) * r * .8, .07 + random() * .16); }
    }
  }
  for (let i = 0; i < 80; i++) {
    const t = i / 80 * PI * 2 + random() * .1, k = .86 + random() * .09, x = POND.x + cos(t) * POND.a * k, z = POND.z + sin(t) * POND.b * k, big = random() ** 2 * .8 + .18;
    if (random() < .3 || T.brook(x, z) < 4) continue;
    add(x, z, big);
    for (let n = 0, m = 2 + random() * 5; n < m; n++) { const a = random() * PI * 2, r = big * 1.1 + random() * 1.6; add(x + cos(a) * r, z + sin(a) * r, .07 + random() * .18); }
  }
  // 溪源：石堆圍住起點
  for (let i = 0; i < 26; i++) { const t = PI * (.35 + 1.3 * random()) + .27, r = 2.2 + random() * 3.2; add(BROOK[0][0] + cos(t) * r, BROOK[0][1] + sin(t) * r, .25 + random() ** 2 * 1.1); }
  const ROOM = 560, mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial(), ROOM);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 3), 3);
  const scatter = buildScatter(kit), group = new THREE.Group(); group.add(mesh, ...scatter.meshes);
  mesh.name = 'wild-stones'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.count = 0; mesh.visible = false;
  let lastX = 1e9, lastZ = 1e9, lastR = 0;
  return {
    mesh:group, total:list.length, triangles:geometry.attributes.position.count / 3,
    update(camera, detail) {
      scatter.update(camera, detail);
      const { x, y, z } = camera.position, reach = y > 90 ? 0 : 110 * min(1.6, detail);
      if (hypot(x - lastX, z - lastZ) < 8 && reach === lastR) return;
      lastX = x; lastZ = z; lastR = reach;
      let n = 0;
      for (const s of list) if (n < ROOM && hypot(s.x - x, s.z - z) < reach) { s.m.toArray(mesh.instanceMatrix.array, n * 16); mesh.instanceColor.array.set(s.c, n * 3); n++; }
      mesh.count = n; mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
  };
}
