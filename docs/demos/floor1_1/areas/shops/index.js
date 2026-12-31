// 廣場上三個有名字的攤位：麵包、雜貨、藥草。造型在 shops-stands.js，買賣和背包在 play/shop.js、play/bag.js。
import * as THREE from 'three';
import { STANDS } from '../../play/cast.js';
import { createParts } from './shops-parts.js';
import { buildStand, buildFar, BLOCKS, STYLE, SIGN } from './shops-stands.js';
import { createShops } from '../../play/shop.js';
import { createBag } from '../../play/bag.js';

const { sin, cos, PI, hypot } = Math;
const NEAR = 26, FAR = 230;   // 換細模和顯示的距離，再乘細節倍數

// 三塊招牌的字和一塊白底，同一張圖
function signs(renderer) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), names = Object.keys(STYLE), h = 256;
  c.width = c.height = 1024;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  names.forEach((who, i) => {
    const { name, paint, trim } = STYLE[who];
    g.fillStyle = paint; g.fillRect(0, i * h, 1024, h);
    g.strokeStyle = trim; g.lineWidth = 7; g.strokeRect(20, i * h + 20, 984, h - 40);
    g.save(); g.translate(512, i * h + h / 2 + 5); g.scale(1024 / h * SIGN.h / SIGN.w, 1);
    g.font = '900 148px "Microsoft JhengHei","PingFang TC","Noto Sans TC",sans-serif'; g.letterSpacing = '10px';
    g.fillStyle = '#fff4d8'; g.fillText(name, 5, 0, 960); g.restore();
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return map;
}

export async function build(kit) {
  // 背包會把提燈的光源加進場景，盡早加入可減少重新編譯
  const bag = createBag(kit); kit.trade = createShops(kit);
  const group = new THREE.Group(), clock = { value:0 }, random = kit.randomizer(4127), solids = [], stands = [];
  const material = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.86, map:signs(kit.renderer), side:THREE.DoubleSide });
  material.customProgramCacheKey = () => 'shops';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uClock:clock, uLamp:kit.lamp });
    shader.vertexShader = ('attribute vec3 fx; varying vec2 vFx; uniform float uClock;\n' + shader.vertexShader).replace('#include <begin_vertex>', `#include <begin_vertex>
      vFx=fx.xy; transformed.z+=fx.z*sin(uClock*1.9+position.x*2.3); transformed.x+=fx.z*.4*sin(uClock*1.3+position.y*5.);`);
    shader.fragmentShader = ('varying vec2 vFx; uniform float uLamp;\n' + shader.fragmentShader)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.2,vFx.y);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.434,.133)*vFx.x*uLamp;');
  };
  for (const [who, { at:[x, z], turn }] of Object.entries(STANDS)) {
    const a = -turn * PI / 180, y = kit.height(x, z), fine = buildStand(createParts(random), who), far = buildFar(createParts(random), who);
    const mesh = new THREE.Mesh(far, material), world = (u, v) => [x + u * cos(a) + v * sin(a), z - u * sin(a) + v * cos(a)];
    mesh.position.set(x, y, z); mesh.rotation.y = a; mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh); stands.push({ mesh, fine, far, x, z });
    for (const [u, v, w, d, h] of BLOCKS) { const [X, Z] = world(u, v); solids.push({ kind:'box', x:X, z:Z, w, d, turn:a, y0:y, y1:y + h }); }
    for (const [u, v, radius, power] of [[-1.42, .5, 6, .5], [1.42, .5, 6, .5], [0, -1.7, 5, .5]]) { const [X, Z] = world(u, v); kit.addLamp(X - kit.TX, Z - kit.TZ, { y:2, radius, power }); }
  }
  return { group, world:true, solids, update(dt, elapsed, camera) {
    clock.value = elapsed;
    bag.update(dt, camera);
    const p = camera.position, k = kit.detail.value;
    for (const s of stands) {
      const d = hypot(p.x - s.x, p.y - 1.7, p.z - s.z);
      s.mesh.visible = d < FAR * Math.max(1, k);
      const want = d < NEAR * k * (s.mesh.geometry === s.fine ? 1.06 : 1) ? s.fine : s.far;
      if (s.mesh.geometry !== want) s.mesh.geometry = want;
    }
  } };
}

export default { name:'shops', group:'town', priority:9, visible:distance => distance < 1, space:'world', build };
