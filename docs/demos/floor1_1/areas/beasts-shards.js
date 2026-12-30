// 死亡時的光片。一個實例網格，只在有光片時繪製，不加燈光。
import * as THREE from 'three';

const { sin, cos, min, max, PI, sqrt } = Math, EACH = 64, POOL = EACH * 4, LIFE = 1.15;

export function createShards(random) {
  // 不規則的四邊形薄片，兩個三角形
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.32, 0, .38, -.5, 0, .5, .22, 0, -.2, .5, 0], 3)); shape.setIndex([0, 1, 2, 0, 2, 3]);
  const shine = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 2), 2).setUsage(THREE.DynamicDrawUsage); shape.setAttribute('shine', shine);
  const mesh = new THREE.InstancedMesh(shape, new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending,
    vertexShader:'attribute vec2 shine;varying vec2 k;varying vec2 at;void main(){k=shine;at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    // 邊緣較亮，像薄玻璃
    fragmentShader:'varying vec2 k;varying vec2 at;void main(){float e=smoothstep(.16,.42,max(abs(at.x),abs(at.y)));vec3 c=mix(vec3(.05,.34,1.),vec3(.45,.85,1.),k.y);gl_FragColor=vec4(c*(.45+.75*e),k.x);}' }), POOL);
  mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const bits = Array.from({ length:POOL }, () => ({ t:9, x:0, y:0, z:0, u:0, v:0, w:0, size:0, ax:0, ay:0, az:0, spin:0, tone:0 })), at = new THREE.Vector3(), big = new THREE.Vector3(), quat = new THREE.Quaternion(), axis = new THREE.Vector3(), m4 = new THREE.Matrix4();
  let next = 0;
  return {
    mesh, get alive() { return mesh.count; },
    // 由身體的位置散開。a 為動物
    burst(a) {
      const s = sin(a.yaw), c = cos(a.yaw), g = a.size;
      for (let i = 0; i < EACH; i++) {
        const b = bits[next++ % POOL], l = (random() * 1.7 - .72), t = random() * 2 * PI, r = (.12 + .2 * sqrt(random())) * (l > .6 ? .55 : 1), side = cos(t) * r, up = .62 + sin(t) * r * 1.1 - (l > .7 ? .08 : 0);
        b.t = 0; b.x = a.x + (side * c + l * s) * g; b.z = a.z + (-side * s + l * c) * g; b.y = a.y + up * g;
        const out = 1.1 + random() * 1.9; b.u = (cos(t) * c + l * .7 * s) * out; b.w = (-cos(t) * s + l * .7 * c) * out; b.v = .5 + random() * 2.1 + sin(t) * .5;
        b.size = .07 + .17 * random() ** 2; b.ax = random() * 2 - 1; b.ay = random() * 2 - 1; b.az = random() * 2 - 1; b.spin = 2 + random() * 6; b.tone = random();
      }
    },
    update(dt) {
      let n = 0; const drag = Math.exp(-dt * 2.4);
      for (const b of bits) {
        if (b.t > LIFE) continue; b.t += dt; if (b.t > LIFE) continue;
        b.x += b.u * dt; b.y += b.v * dt; b.z += b.w * dt; b.u *= drag; b.w *= drag; b.v = b.v * drag + .55 * dt;
        const u = b.t / LIFE, k = min(1, (1 - u) * 1.7);
        mesh.setMatrixAt(n, m4.compose(at.set(b.x, b.y, b.z), quat.setFromAxisAngle(axis.set(b.ax, b.ay, b.az).normalize(), b.tone * 6 + b.spin * b.t), big.setScalar(b.size * (.35 + .65 * k)))); shine.setXY(n++, k * k, max(0, 1 - u * 1.5) * .7 + .3 * b.tone);
      }
      mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = shine.needsUpdate = true;
    },
  };
}
