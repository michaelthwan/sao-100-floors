// 彩窗的色塊。每塊玻璃是一個小面，顏色寫在頂點上。內層隨天光亮，外層入夜亮。
import * as THREE from 'three';

const { PI, sin, cos, sqrt, floor, max } = Math;
const TONES = [['#2458c8', '#4aa0e6', '#f3c04a', '#e9e2b8', '#d2485c'], ['#1f7f86', '#58b8a0', '#f0a93c', '#f2e6c0', '#3a66cf'], ['#8f3c9a', '#d2566e', '#f3c04a', '#f5e2cc', '#3f78d6']];
const LEAD = '#22262c';

function sheet(inside) {
  const position = [], normal = [], uv = [], color = [], finish = [], glow = [], cell = [], c = new THREE.Color();
  return {
    // 凸多邊形。lit 為發光強度，0 為鉛條底板
    face(points, hex, z, lit) {
      const ring = inside ? [...points].reverse() : points;
      c.set(hex);
      for (let i = 2; i < ring.length; i++) for (const k of [0, i - 1, i]) {
        position.push(ring[k][0], ring[k][1], inside ? -z : z); normal.push(0, 0, inside ? -1 : 1); uv.push(0, 0);
        const dark = !lit ? 1 : inside ? .12 : .3, warm = inside ? [1, 1, 1] : [1.1, .86, .62];   // 夜裏由燭光照亮，偏暖
        color.push(c.r * dark, c.g * dark, c.b * dark); finish.push(.3, .1, inside ? 1 : 0);
        glow.push(c.r * lit * warm[0], c.g * lit * warm[1], c.b * lit * warm[2]); cell.push(lit ? 1 : 0);
      }
    },
    done() {
      const g = new THREE.BufferGeometry();
      for (const [name, data, n] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', color, 3], ['finish', finish, 3], ['glow', glow, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, n));
      g.userData.cell = cell;
      return g;
    },
  };
}
// 每塊向中心收縮，露出鉛條
const shrink = (points, by) => {
  const x = points.reduce((s, p) => s + p[0], 0) / points.length, y = points.reduce((s, p) => s + p[1], 0) / points.length;
  return points.map(p => { const d = Math.hypot(p[0] - x, p[1] - y) || 1, k = max(.2, 1 - by / d); return [x + (p[0] - x) * k, y + (p[1] - y) * k]; });
};

// 圓頭長窗：四行，每格斜分兩塊，中央連成菱形
export function arched(r, spring, seed, inside) {
  const set = sheet(inside), tones = TONES[seed % 3], rows = max(5, floor((spring + r) / .42)), lit = inside ? 1.5 : 2.3;
  const at = (i, j) => { const x = r * (i / 2 - 1) * .995; return [x, j / rows * (spring + sqrt(max(0, r * r - x * x)))]; };
  const edge = Array.from({ length:13 }, (_, i) => [r * cos(i / 12 * PI), spring + r * sin(i / 12 * PI)]);
  set.face([[-r, 0], [r, 0], ...edge], LEAD, 0, 0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < rows; j++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1), flip = (i + j) % 2, rim = i === 0 || i === 3;
    const two = flip ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
    two.forEach((t, k) => {
      const outer = rim && (i === 0) === (flip ? k === 1 : k === 0), pick = outer ? (j % 3 ? 0 : 4) : [2, 3, 1, 3][(j + k + (rim ? 1 : 0)) % 4];
      set.face(shrink(t, .035), tones[pick], .02, lit * (.8 + .35 * sin(j * 5.1 + i * 2.7 + k + seed) ** 2));
    });
  }
  return set.done();
}
// 玫瑰窗；half 為門上的半圓
export function wheel(r, inside, half = false) {
  const set = sheet(inside), sweep = half ? PI : PI * 2, n = half ? 8 : 16, lit = inside ? 1.6 : 2.4, tones = TONES[0];
  const at = (q, i) => [r * q * cos(i / n * sweep), r * q * sin(i / n * sweep)];
  set.face([...(half ? [[0, 0]] : []), ...Array.from({ length:n + (half ? 1 : 0) }, (_, i) => at(1, i))], LEAD, 0, 0);
  for (let i = 0; i < n; i++) {
    set.face(shrink([[0, 0], at(.3, i), at(.3, i + 1)], .02), tones[2], .02, lit);
    const mid = at(.62, i + .5), low = at(.3, i), low2 = at(.3, i + 1), top = at(.72, i), top2 = at(.72, i + 1);
    set.face(shrink([low, mid, low2], .03), tones[i % 2 ? 4 : 1], .02, lit);
    set.face(shrink([low, top, mid], .03), tones[0], .02, lit * .9); set.face(shrink([low2, mid, top2], .03), tones[0], .02, lit * .9);
    set.face(shrink([mid, top, at(.97, i + .5), top2], .035), tones[i % 2 ? 3 : 2], .02, lit);
    set.face(shrink([top, at(.985, i), at(.985, i + .5)], .03), tones[1], .02, lit); set.face(shrink([top2, at(.985, i + .5), at(.985, i + 1)], .03), tones[4], .02, lit);
  }
  return set.done();
}

// 日光穿過彩窗落在地面和對面的牆。頂點沿太陽方向投射，不需貼圖。
export function sunPatches(kit, panes, { floor:low, west, east, half }) {
  const position = [], tint = [], out = [];
  for (const { geometry:g, normal } of panes) {
    const p = g.attributes.position.array, c = g.attributes.glow.array, cell = g.userData.cell;
    cell.forEach((on, i) => { if (on) { position.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); tint.push(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]); out.push(...normal); } });
  }
  const g = new THREE.BufferGeometry();
  for (const [name, data] of [['position', position], ['tint', tint], ['outward', out]]) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3));
  const beam = { value:new THREE.Vector3() }, strength = { value:0 };
  const mat = new THREE.ShaderMaterial({
    uniforms:{ beam, strength, day:kit.daylight }, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide,
    vertexShader:`uniform vec3 beam; attribute vec3 tint, outward; varying vec3 vTint; varying float vFade;
      void main() {
        vec3 d = -beam; float t = (position.y - ${low.toFixed(3)}) / max(beam.y, .02);
        float side = d.z > 0. ? (${half.toFixed(2)} - position.z) / max(d.z, .001) : (-${half.toFixed(2)} - position.z) / min(d.z, -.001);
        float along = d.x > 0. ? (${east.toFixed(2)} - position.x) / max(d.x, .001) : (${west.toFixed(2)} - position.x) / min(d.x, -.001);
        float reach = min(t, min(abs(position.z) > ${half.toFixed(2)} + .1 ? t : side, along));
        vec3 at = position + d * reach; at.y = max(at.y, ${low.toFixed(3)});
        vTint = tint; vFade = smoothstep(.05, .5, dot(outward, beam));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.);
      }`,
    fragmentShader:`uniform float strength; uniform vec3 day; varying vec3 vTint; varying float vFade;
      void main() { gl_FragColor = vec4(vTint * day * strength * vFade, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'church-sunlight'; mesh.frustumCulled = false; mesh.renderOrder = 2;
  return { mesh, aim(direction, power) { beam.value.copy(direction); strength.value = power; mesh.visible = power > .01; } };
}
