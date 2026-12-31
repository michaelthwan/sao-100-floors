// 小溪和池塘的水面。用共用水面材質，天色和水色跟隨時間。
import * as THREE from 'three';
import { createWaterMaterial } from '../../../../shared/water/water-material.js';

const { floor, ceil, min, max } = Math;

export function buildWater(kit, ground) {
  const T = kit.terrain, { BROOK, POND } = T;
  const near = (x, z) => T.brook(x, z) < 6.2 || T.pond(x, z) < 1.08;
  function sheet(S) {
    const x0 = floor((BROOK[0][0] - 8) / S) * S, x1 = POND.x + POND.a + 6, z0 = POND.z - POND.b - 6, z1 = BROOK[0][1] + 8, nx = ceil((x1 - x0) / S), nz = ceil((z1 - z0) / S);
    const pos = [], depth = [], index = [], ids = new Map();
    const put = (i, j) => {
      const k = j * (nx + 1) + i;
      if (!ids.has(k)) { const x = x0 + i * S, z = z0 + j * S, y = T.water(x, z); ids.set(k, pos.length / 3); pos.push(x, y, z); depth.push(y - T.height(x, z)); }
      return ids.get(k);
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (!near(x0 + (i + .5) * S, z0 + (j + .5) * S)) continue;
      const a = put(i, j), b = put(i + 1, j), c = put(i, j + 1), d = put(i + 1, j + 1);
      if (max(depth[a], depth[b], depth[c], depth[d]) > -.02) index.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1)); g.setIndex(index);
    g.computeBoundingSphere();
    return g;
  }
  const fine = sheet(1.25), coarse = sheet(4);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const water = createWaterMaterial(THREE, { preset:'grotto', phone:kit.phone, deep:[.015, .17, .19], shallow:[.10, .34, .27], foam:[.70, .84, .78], sky:[.62, .86, 1.0],
    depthFull:.8, foamDepth:.10, waveScale:.55, waveHeight:.012, waveSpeed:still ? 0 : .8, ripple:.045, fresnel:.85, glint:240, alpha:[.16, .72] });
  // 波紋改取雜訊圖，有 mipmap，遠看不會出現格紋。兩層順流而下，速度不同
  const swap = (from, to) => { if (!water.material.fragmentShader.includes(from)) throw new Error('共用水面的著色器已改動：' + from); water.material.fragmentShader = water.material.fragmentShader.replace(from, to); };
  Object.assign(water.uniforms, { gr_Noise:ground.uniforms.gr_Noise });
  swap('varying float vDepth;', 'uniform sampler2D gr_Noise;\nvarying float vDepth;');
  swap('  vec3 n = normalize(', `  { vec2 q=vWorld.xz*mat2(.94,.34,-.34,.94), a=q/vec2(46.,20.)-vec2(t*.016,0.), b=q/vec2(17.,9.)-vec2(t*.05,t*.004); float e=.006;
    g=vec2(texture2D(gr_Noise,a+vec2(e,0.)).r-texture2D(gr_Noise,a-vec2(e,0.)).r,texture2D(gr_Noise,a+vec2(0.,e)).r-texture2D(gr_Noise,a-vec2(0.,e)).r)*7.
     +vec2(texture2D(gr_Noise,b+vec2(e,0.)).g-texture2D(gr_Noise,b-vec2(e,0.)).g,texture2D(gr_Noise,b+vec2(0.,e)).g-texture2D(gr_Noise,b-vec2(0.,e)).g)*4.; }
  vec3 n = normalize(`);
  // 斜看時水面較不透明，反映天空；波峰帶亮紋
  swap('mix(uAlpha.x, uAlpha.y, k)', 'clamp(mix(uAlpha.x, uAlpha.y, k) + fr * .75 + foam * .4 + gleam * .16, 0., .96)');
  swap('  float scum =', '  float gleam; { vec2 q=vWorld.xz*mat2(.94,.34,-.34,.94); float a=texture2D(gr_Noise,q/vec2(70.,26.)-vec2(t*.011,0.)).b, b=texture2D(gr_Noise,q/vec2(52.,22.)-vec2(t*.019,-t*.002)).a; gleam=(1.-smoothstep(.0,.045,abs(a-b)))*smoothstep(.35,.7,a); } c += uSky * gleam * .20;\n  float scum =');
  const u = water.uniforms, tints = ['uDeep', 'uShallow', 'uFoam', 'uSky'].map(k => [u[k].value, u[k].value.clone()]), sun = new THREE.Vector3();
  const mesh = new THREE.Mesh(fine, water.material);
  mesh.name = 'wild-water';
  return {
    mesh, triangles:[fine.index.count / 3, coarse.index.count / 3],
    update(dt, camera, detail) {
      const p = camera.position, d = Math.hypot(max(0, BROOK[0][0] - p.x, p.x - POND.x - POND.a), max(0, 190 - p.z, p.z - 372), p.y);
      mesh.geometry = d < 260 * detail ? fine : coarse;
      if (kit.sun) { sun.copy(kit.sun.position).sub(kit.sun.target.position); if (sun.lengthSq() < 1) sun.copy(kit.aim); }
      for (const [now, noon] of tints) now.copy(noon).multiply(kit.daylight.value);
      water.update(dt, { sun, night:0 });
    },
  };
}
