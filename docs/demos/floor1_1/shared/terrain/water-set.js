// 水邊和樓層外緣共用的小物組。零件用 wayside-kit 的工具，全部收進一個 BatchedMesh，逐件換級和剔除。
import * as THREE from 'three';
import { builder, makeMaterial } from '../routes/wayside-kit.js';

const { sin, cos, hypot, max } = Math;

export function createSet(kit, name, seed) {
  const kinds = {}, items = [], solids = [], fires = [], glows = [], up = new THREE.Vector3(0, 1, 0), spin = new THREE.Quaternion(), tilt = new THREE.Quaternion(), side = new THREE.Vector3(1, 0, 0);
  const local = (o, dx, dz) => [o.x + dx * cos(o.turn) + dz * sin(o.turn), o.z - dx * sin(o.turn) + dz * cos(o.turn)];
  const set = {
    kinds, items, solids, fires, glows, local,
    // steps 為換粗版和隱藏的距離
    kind(id, steps, make) { const s = seed += 7; kinds[id] = { steps, make:fine => { const p = builder(kit, s, fine); make(p); return p.finish(); } }; },
    put(id, x, z, turn = 0, { y = kit.height(x, z), size = 1, high = 1, lean = 0 } = {}) {
      spin.setFromAxisAngle(up, turn); if (lean) spin.multiply(tilt.setFromAxisAngle(side, lean));
      items.push({ kind:id, x, y, z, m:new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), spin, new THREE.Vector3(size, size * high, size)) });
      return { x, y, z, turn };
    },
    // y0、y1 為世界高度
    block(o, w, d, y0, y1, dx = 0, dz = 0, turn = 0) { const [x, z] = local(o, dx, dz); solids.push({ kind:'box', x, z, w, d, turn:o.turn + turn, y0, y1 }); },
    ramp(o, w, d, y0, y1, dx = 0, dz = 0, turn = 0) { const [x, z] = local(o, dx, dz); solids.push({ kind:'ramp', x, z, w, d, turn:o.turn + turn, y0, y1 }); },
    drum(o, r, y0, y1, dx = 0, dz = 0) { const [x, z] = local(o, dx, dz); solids.push({ kind:'drum', x, z, r, y0, y1 }); },
    // y 為燈的高度，ground 為光圈落點的高度
    light(o, dx, y, dz, r, ground) { const [x, z] = local(o, dx, dz); fires.push([x, y, z, r]); if (ground !== undefined) glows.push([x, ground, z, r * .9]); },
    finish() {
      const { material, uniforms } = makeMaterial(kit, fires.length ? fires : [[0, -99, 0, 1]]), used = Object.values(kinds);
      for (const k of used) k.shapes = [k.make(1), k.make(0)];
      const mesh = new THREE.BatchedMesh(items.length, used.reduce((n, k) => n + k.shapes.reduce((m, g) => m + g.attributes.position.count, 0), 0), 0, material);
      mesh.name = name; mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
      for (const k of used) { k.ids = k.shapes.map(g => mesh.addGeometry(g)); k.triangles = k.shapes.map(g => g.attributes.position.count / 3); for (const g of k.shapes) g.dispose(); delete k.shapes; }
      for (const t of items) { t.id = mesh.addInstance(kinds[t.kind].ids[0]); t.level = 2; mesh.setMatrixAt(t.id, t.m); mesh.setVisibleAt(t.id, false); }
      const seen = new THREE.Vector3(1e9, 0, 0); let scale = 0;
      return { mesh, update(elapsed, camera) {
        const p = camera.position, k = kit.detail.value * (kit.phone ? .7 : 1);
        uniforms.wayClock.value = elapsed; uniforms.wayFlicker.value = .95 + .05 * sin(elapsed * 7.3);
        if (k === scale && p.distanceToSquared(seen) < 2) return;
        scale = k; seen.copy(p);
        let shown = 0;
        for (const t of items) {
          const { steps, ids } = kinds[t.kind], d = hypot(t.x - p.x, t.y - p.y, t.z - p.z);
          let level = 0;
          while (level < 2 && d > steps[level] * k * (t.level > level ? .97 : 1)) level++;
          if (level < 2) shown++;
          if (level === t.level) continue;
          if (level < 2) mesh.setGeometryIdAt(t.id, ids[level]);
          if ((level < 2) !== (t.level < 2)) mesh.setVisibleAt(t.id, level < 2);
          t.level = level;
        }
        mesh.visible = shown > 0;
      } };
    },
  };
  return set;
}

// 燈下的光圈，全部合成一次繪製
export function glowMesh(kit, spots) {
  const pos = [], uv = [], index = [];
  spots.forEach(([x, y, z, r], i) => { for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) { pos.push(x + a * r, max(y, kit.height(x + a * r * .6, z + b * r * .6)) + .07, z + b * r); uv.push(a, b); } const k = i * 4; index.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms:{ lamp:kit.lamp }, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, fog:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-6,
    vertexShader:'varying vec2 at; void main(){ at=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform float lamp; varying vec2 at; void main(){ float k=max(0.,1.-length(at)); gl_FragColor=vec4(vec3(1.,.43,.13)*k*k*.34*lamp,1.); }' }));
  m.renderOrder = 3; m.name = 'water-glow'; m.frustumCulled = false;
  return m;
}
