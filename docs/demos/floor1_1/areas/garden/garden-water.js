// 花園水池。水面用共用水面材質，倒影另以小圖繪製別墅和樹，只在鏡頭移動時更新。
import * as THREE from 'three';
import { createWaterMaterial } from '../../../../shared/water/water-material.js';
import { fillDepth } from '../../../../shared/water/water-core.js';

export const LEVEL = -.28;

export function createPool({ kit, shoreDistance, box, still }) {
  const step = kit.phone ? 2.4 : 1.5, w = box.max.x - box.min.x, d = box.max.y - box.min.y;
  const geometry = new THREE.PlaneGeometry(w, d, Math.ceil(w / step), Math.ceil(d / step)).rotateX(-Math.PI / 2).translate((box.min.x + box.max.x) / 2, LEVEL, (box.min.y + box.max.y) / 2);
  geometry.setAttribute('depth', new THREE.BufferAttribute(fillDepth(geometry.attributes.position.array, LEVEL, (x, z) => LEVEL - THREE.MathUtils.clamp(shoreDistance(x, z) * .42, .06, 1.6)), 1));
  const water = createWaterMaterial(THREE, { preset:'grotto', phone:kit.phone, deep:[.010, .27, .31], shallow:[.07, .47, .45], foam:[.55, .80, .78], sky:[.40, .72, .82],
    depthFull:1.6, foamDepth:.17, waveScale:.62, waveSpeed:still ? 0 : .75, ripple:.034, fresnel:.62, glint:420, alpha:[.62, .93] });

  // ---- 倒影
  const size = kit.phone ? [384, 216] : [896, 504];
  const target = new THREE.WebGLRenderTarget(...size, { type:THREE.HalfFloatType, samples:0 });
  const mirror = new THREE.Scene(), eye = new THREE.PerspectiveCamera(), toScreen = new THREE.Matrix4(), seen = new THREE.Matrix4(), now = new THREE.Matrix4();
  mirror.position.set(kit.TX, 0, kit.TZ);
  const sun = new THREE.DirectionalLight('#ffefd2', 3.4);
  const air = new THREE.HemisphereLight('#d3e8fb', '#9a8f72', 2), airDay = [air.color.clone(), air.groundColor.clone()];
  mirror.add(sun, sun.target, air);
  Object.assign(water.uniforms, { uMirror:{ value:target.texture }, uToScreen:{ value:toScreen }, uMirrorOn:{ value:0 }, uDaylight:kit.daylight });
  const swap = (key, from, to) => {
    if (!water.material[key].includes(from)) throw new Error('共用水面的著色器已改動：' + from);
    water.material[key] = water.material[key].replace(from, to);
  };
  swap('fragmentShader', 'varying float vDepth;', 'uniform sampler2D uMirror; uniform mat4 uToScreen; uniform float uMirrorOn; uniform vec3 uDaylight;\nvarying float vDepth;');
  swap('fragmentShader', '  c += pow(max(dot(reflect(-uSun', `  vec4 onScreen = uToScreen * vec4(vWorld, 1.0);
  vec4 image = texture2D(uMirror, onScreen.xy / onScreen.w + n.xz * vec2(.16, .34) / (1. + .07 * length(cameraPosition - vWorld)));
  c = mix(c, image.rgb / max(image.a, .001) * vec3(.80, .97, .98), image.a * uMirrorOn * (.30 + .62 * fr));
  c += uDaylight * pow(max(dot(reflect(-uSun`);
  const mesh = new THREE.Mesh(geometry, water.material);
  mesh.name = 'garden-water';

  const up = new THREE.Vector3(), aim = new THREE.Vector3(), centre = new THREE.Vector3(kit.TX, 4, kit.TZ + (kit.poolN + kit.poolS) / 2), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  const frustum = new THREE.Frustum(), ball = new THREE.Sphere(centre, 64), clear = new THREE.Color();
  // 水色、天色和鏡中的光都跟隨時間
  const tints = ['uDeep', 'uShallow', 'uFoam', 'uSky'].map(name => [water.uniforms[name].value, water.uniforms[name].value.clone()]), toSun = new THREE.Vector3();
  let light = '';
  function relight() {
    const { sun:real, daylight:{ value:day }, lamp } = kit, now = [real.intensity, ...real.color.toArray(), ...day.toArray(), lamp.value, real.position.x - real.target.position.x, real.position.y - real.target.position.y].map(v => v.toFixed(2)).join();
    if (now === light) return false;
    light = now;
    for (const [c, noon] of tints) c.copy(noon).multiply(day);
    toSun.copy(real.position).sub(real.target.position);
    if (toSun.lengthSq() < 1) toSun.copy(kit.aim);
    sun.position.copy(toSun); sun.color.copy(real.color); sun.intensity = real.intensity;
    air.color.copy(airDay[0]).multiply(day); air.groundColor.copy(airDay[1]).multiply(day);
    return true;
  }
  function reflect(camera) {
    camera.updateMatrixWorld();
    now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (now.equals(seen) && !relight()) return;
    seen.copy(now);
    const on = camera.position.y > LEVEL + .2 && camera.position.distanceTo(centre) < 1200 && frustum.setFromProjectionMatrix(now).intersectsSphere(ball);
    water.uniforms.uMirrorOn.value = on ? 1 : 0;
    if (!on) return;
    camera.getWorldDirection(aim);
    eye.position.copy(camera.position); eye.position.y = 2 * LEVEL - camera.position.y;
    aim.y *= -1; aim.add(eye.position);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion); up.y *= -1;
    eye.up.copy(up);
    eye.lookAt(aim);
    eye.near = camera.near; eye.far = camera.far;
    eye.projectionMatrix.copy(camera.projectionMatrix);
    eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    eye.updateMatrixWorld();
    toScreen.multiplyMatrices(bias, eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    const r = kit.renderer, old = r.getRenderTarget(), alpha = r.getClearAlpha();
    r.getClearColor(clear);
    r.setRenderTarget(target);
    r.setClearColor(0, 0);
    r.clear();
    r.render(mirror, eye);
    r.setRenderTarget(old);
    r.setClearColor(clear, alpha);
  }
  return { mesh, mirror, update(dt, camera) { relight() && seen.makeScale(0, 0, 0); water.update(dt, { sun:toSun }); reflect(camera); } };
}
