// 村內樹木的葉。沿用第 1 層已有的葉片貼圖，全部合成一個網格。
import * as THREE from 'three';
import { foliageLight, leafMaterial } from '../../../floor-001/vegetation/leaves.js';

const { sin, cos, sqrt, max, min } = Math;
// clumps：[中心 x, y, z, 半徑, 樹冠中心 x, y, z, 樹冠半徑]
export function crowns(clumps, clock, random) {
  const at = [], normal = [], colour = [], uv = [], index = [], V = () => new THREE.Vector3(), n = V(), s = V(), v = V(), p = V(), o = V(), UP = new THREE.Vector3(0, 1, 0);
  const deep = new THREE.Color('#2c6a30'), mid = new THREE.Color('#5fa23a'), bright = new THREE.Color('#bcdb5e'), c = new THREE.Color();
  for (const [cx, cy, cz, R, tx, ty, tz, TR] of clumps) {
    const count = R > 1.4 ? 22 : 17, turn = random() * 6.3;
    for (let i = 0; i < count; i++) {
      const y = 1 - 1.75 * (i + .5) / count, a = turn + i * 2.39996, l = sqrt(max(0, 1 - y * y)), k = R * (.74 + random() * .24), hx = cx + sin(a) * l * k, hy = cy + y * k * .9, hz = cz + cos(a) * l * k;
      n.set(sin(a) * l + (random() - .5) * .9, y + .35 + (random() - .5) * .5, cos(a) * l + (random() - .5) * .9).normalize();
      s.set(random() - .5, 1, random() - .5).cross(n).normalize(); v.crossVectors(n, s);
      const w = R * (.50 + random() * .16), base = at.length / 3, warm = random();
      for (const [q, r, lift] of [[-1, -1, -.14], [1, -1, -.14], [1, 1, -.14], [-1, 1, -.14], [0, 0, .28]]) {
        p.set(hx, hy, hz).addScaledVector(s, q * w).addScaledVector(v, r * w * 1.08).addScaledVector(n, lift * w); at.push(p.x, p.y, p.z);
        o.set(p.x - tx, p.y - ty, p.z - tz).multiplyScalar(1 / TR); const out = min(1, o.length()), high = min(1, max(0, .5 + .5 * o.y));
        v.clone(); const m = o.normalize().multiplyScalar(.7).add(p.clone().set(p.x - cx, p.y - cy, p.z - cz).normalize().multiplyScalar(.65)).addScaledVector(UP, .38).normalize(); normal.push(m.x, m.y, m.z);
        const t = min(1, max(0, .14 + .5 * high + .22 * warm + .08 * r)); c.copy(t < .5 ? deep : mid).lerp(t < .5 ? mid : bright, t < .5 ? t * 2 : t * 2 - 1).multiplyScalar((.62 + .38 * out) * (.82 + .22 * high)); colour.push(c.r, c.g, c.b);
        uv.push(.525 + .462 * q, .5 + .488 * r);
      }
      for (const [d, e] of [[0, 1], [1, 2], [2, 3], [3, 0]]) index.push(base + d, base + e, base + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['normal', normal, 3], ['color', colour, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  g.setIndex(index);
  const map = leafMaterial(false).map; map.anisotropy = 4;
  const m = new THREE.MeshLambertMaterial({ map, vertexColors:true, side:THREE.DoubleSide, alphaTest:.42 });
  m.customProgramCacheKey = () => 'horunka-crown';
  m.onBeforeCompile = shader => {
    foliageLight(shader, true); shader.uniforms.uWind = clock;
    shader.vertexShader = 'uniform float uWind; varying float vFar;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float t=uWind*1.3+dot(position,vec3(.7,.3,.9)), gust=.6+.4*sin(uWind*.5+position.x*.09); transformed+=vec3(sin(t),.5*sin(t*1.7+1.),.8*cos(t*.83))*.035*gust; }`).replace('#include <project_vertex>', '#include <project_vertex>\nvFar=-mvPosition.z;');
    shader.fragmentShader = 'varying float vFar;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a*=1.+.9*smoothstep(12.,110.,vFar);')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        reflectedLight.indirectDiffuse+=(directionalLights[0].color*vec3(.075,.10,.045)+reflectedLight.indirectDiffuse*.25)*BRDF_Lambert(diffuseColor.rgb)*3.;
        #endif`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.name = 'horunka-crowns'; mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
