// 八角石座、嵌銅石柱和發光晶體。沿用場景光源，九座共用同一組幾何和材質。
// AI 協作，human_reviewed: false。
import * as THREE from 'three';

export const STONES = [
  ['plaza', '轉移門廣場', -108, 887, -112, 886],
  ['west', '西北門', -442, 607, -437, 609],
  ['north', '北門', -116, 484, -120, 484],
  ['east', '東北門', 224, 620, 228, 620],
  ['horunka', '霍倫卡', -686, 131, -682, 131],
  ['medai', '梅達伊', 446, 40, 450, 40],
  ['raizel', '雷傑爾', -972, 794, -976, 794],
  ['tolbana', '托爾巴納', 458, -565, 462, -565],
  ['labyrinth', '迷宮塔營地', 442, -897, 446, -897],
].map(([id, name, x, z, u, v]) => ({ id, name, stone:[x, z], arrive:[u, v], visit:true, open:true }));

export function buildStones(kit) {
  const xyz = [], colors = [], tint = new THREE.Color(), { cos, sin, PI } = Math;
  function face(a, b, c, color, shade) {
    xyz.push(...a, ...b, ...c);
    tint.set(color).multiplyScalar(shade);
    for (let n = 0; n < 3; n++) colors.push(tint.r, tint.g, tint.b);
  }
  // 沿剖面由下往上砌石；每道接縫稍內縮。青色玻璃由內向外發光。
  const brass = '#cc9850', rim = '#f3d692', dark = '#364859', stone = '#82929b', edge = '#bcc4c1', aqua = '#48edff';
  function lathe(n, steps) {
    for (let i = 0; i < n; i++) {
      const point = (k, j) => {
        const [y, r] = steps[k], a = (i + j + .5) * 2 * PI / n;
        return [r * sin(a), y, r * cos(a)];
      };
      for (let k = 1; k < steps.length; k++) {
        const a = point(k - 1, 0), b = point(k - 1, 1), c = point(k, 1), d = point(k, 0);
        const color = steps[k][2], value = .94 + .06 * sin(i * 11 + k * 2);
        if (steps[k - 1][1]) face(a, b, c, color, value);
        if (steps[k][1]) face(a, c, d, color, color === aqua ? value * .62 : value);
      }
    }
  }
  lathe(8, [[-.16,.55],[.1,.55,dark],[.15,.49,stone],[.15,.45,edge],[.18,.45,dark],[.26,.42,stone],[.28,.4,edge],
    [.28,.32,brass],[.34,.32,dark],[.36,.31,rim],[.4,.28,brass],[1.04,.235,stone],[1.07,.26,dark],
    [1.12,.29,brass],[1.15,.29,rim],[1.15,.16,dark],[1.17,.15,aqua],[1.17,0,dark]]);
  lathe(6, [[1.26,0],[1.63,.21,aqua],[1.72,.21,'#abffff'],[2.14,0,aqua]]);
  for (let j = 0; j < 8; j++) {
    const a = j * PI / 4, p = (x, y) => {
      const r = .262 - .065 * (y - .4);
      return [sin(a) * r + x * cos(a), y, cos(a) * r - x * sin(a)];
    };
    for (const [w, h, color] of [[.068,.27,brass],[.04,.195,aqua]]) {
      const u = p(0,.72 - h), v = p(0,.72 + h);
      face(u, p(w,.72), v, color, 1); face(u, v, p(-w,.72), color, .85);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.76 });
  const power = { value:1 };
  mat.onBeforeCompile = shader => {
    shader.uniforms.beacon = power;
    shader.fragmentShader = 'uniform float beacon;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>',
      'totalEmissiveRadiance += beacon * vColor.rgb * smoothstep(.28,.46,vColor.g-vColor.r);');
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'waystone'; mesh.receiveShadow = true; mesh.visible = false;
  const solids = [], places = STONES.map(({ stone:[x, z] }) => {
    const y = kit.height(x, z);
    solids.push({ kind:'drum', x:x - kit.TX, z:z - kit.TZ, y0:y, y1:y + 1.17, r:.34 });
    return new THREE.Vector3(x, y, z);
  });
  kit.walk.add('waystone', solids); kit.scene.add(mesh);
  kit.warm(mesh);
  return (p, visible, time) => {
    mesh.visible = false;
    if (!visible) return;
    for (const v of places) if (v.distanceToSquared(p) < 80 * 80) {
      mesh.position.copy(v); mesh.visible = true; power.value = 1.1 + .14 * sin(time * 2.4); break;
    }
  };
}
