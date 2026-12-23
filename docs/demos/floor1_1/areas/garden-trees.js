// 花園植物。喬木、柏樹、灌木、花叢和草合成一個 BatchedMesh，只需一次繪製。
import * as THREE from 'three';
import { treeLibrary, shrubBase } from '../../floor-001/vegetation/trees.js';

const { sin, cos, PI, floor, abs, min } = Math;
const BLOOMS = ['#fffaf0', '#f39ab4', '#ffd24d', '#a98be0', '#ee5f4c'];

// 花瓣和草葉用貼圖左下角的白色區，樹葉鏤空和樹皮紋都不會套用。
function leaflets() {
  const xyz = [], colors = [], index = [], c = new THREE.Color();
  return {
    face(points, hex, light = 1) {
      const n = xyz.length / 3;
      c.set(hex).multiplyScalar(light);
      for (const p of points) { xyz.push(...p); colors.push(c.r, c.g, c.b); }
      for (let i = 2; i < points.length; i++) index.push(n, n + i - 1, n + i);
    },
    geometry() {
      const g = new THREE.BufferGeometry(), n = xyz.length / 3;
      g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length:n * 2 }, (_, i) => i % 2 ? .975 : .027), 2));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length:n * 3 }, (_, i) => i % 3 === 1 ? 1 : 0), 3));
      g.setIndex(index);
      return g;
    },
  };
}
function blade(set, x, z, a, h, lean, w, hex, light) {
  const dx = cos(a), dz = sin(a);
  set.face([[x - dz * w, 0, z + dx * w], [x + dz * w, 0, z - dx * w], [x + dx * lean, h, z + dz * lean]], hex, light);
}
function flowerClump(hex, far) {
  const set = leaflets(), heads = far ? 9 : 26, r = far ? .15 : .072;
  for (let i = 0; i < (far ? 8 : 34); i++) {
    const a = i * 2.4, q = .44 * Math.sqrt((i + .5) / (far ? 8 : 34));
    blade(set, q * cos(a), q * sin(a), a * 1.7, .2 + .12 * sin(i * 3.1) ** 2, .13, far ? .1 : .035, '#5c9a3a', .75 + .4 * sin(i * 5.3) ** 2);
  }
  for (let i = 0; i < heads; i++) {
    const a = i * 2.4 + .8, q = .46 * Math.sqrt((i + .4) / heads), x = q * cos(a), z = q * sin(a), y = .27 + .13 * sin(i * 4.7) ** 2, tip = .35 * sin(i * 2.3);
    set.face(Array.from({ length:5 }, (_, k) => { const t = k * PI * .4 + i; return [x + r * cos(t), y + r * tip * cos(t + 1), z + r * sin(t)]; }), hex, .82 + .22 * sin(i * 7.1) ** 2);
  }
  return set.geometry();
}
function tuft() {
  const set = leaflets();
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4, q = .62 * Math.sqrt((i + .5) / 46);
    blade(set, q * cos(a), q * sin(a), a * 2.3, .09 + .13 * sin(i * 3.7) ** 2, .07, .012, '#79b84a', .72 + .5 * sin(i * 5.9) ** 2);
  }
  return set.geometry();
}

export function createPlanting() {
  const get = treeLibrary(false), { material } = get('oak', 0, 3), list = [];
  // 原材質只認得 InstancedMesh。改用批次矩陣後，風和樹冠受光才會正確。
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replaceAll('#ifdef USE_INSTANCING', '#ifdef USE_BATCHING').replaceAll('instanceMatrix', 'batchingMatrix');
    shader.fragmentShader = shader.fragmentShader.replace('if (vMapUv.x > 0.06) {', `if (vMapUv.x > .02 && vMapUv.x < .06) normal = normalize(mat3(viewMatrix) * vec3(0., 1., 0.));
      if (vMapUv.x > 0.06) {`);
  };
  material.customProgramCacheKey = () => 'garden-batched-leaf';

  function plant(kind, x, y, z, scale, tone) {
    const seed = abs(sin(13.37 * x + 52.71 * z) * 4123.6), form = tone ?? floor(seed) % (kind === 'shrub' || kind === 'broom' ? 2 : 4);
    const shrub = kind === 'shrub' || kind === 'broom';
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, shrub ? y - shrubBase * scale * .88 : y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), seed),
      new THREE.Vector3(scale, scale * (shrub ? .88 : 1), scale));
    const tint = new THREE.Color().setHSL(.30 + .06 * sin(seed), .6, .84 + .08 * cos(seed)).multiplyScalar(1.45);
    list.push({ kind, form, x, y, z, matrix, tint:kind === 'flower' ? new THREE.Color(1, 1, 1) : tint, lod:-1, far:0 });
  }

  let batch, ids;
  const last = new THREE.Vector3(Infinity, 0, 0);
  function finish() {
    const shapes = new Map(), want = (kind, form, lod, g) => shapes.set([kind, form, lod].join('/'), g);
    for (const { kind, form } of list) {
      if (shapes.has(kind + '/' + form + '/0')) continue;
      if (kind === 'flower') for (const l of [0, 1]) want(kind, form, l, flowerClump(BLOOMS[form], l));
      else if (kind === 'tuft') want(kind, form, 0, tuft());
      else for (let l = 0; l < 4; l++) want(kind, form, l, get(kind, form, l).geometry);
    }
    let vertices = 0, indices = 0;
    for (const g of shapes.values()) { vertices += g.attributes.position.count; indices += g.index.count; }
    batch = new THREE.BatchedMesh(list.length, vertices, indices, material);
    ids = new Map([...shapes].map(([key, g]) => [key, batch.addGeometry(g)]));
    for (const p of list) {
      p.id = batch.addInstance(ids.get([p.kind, p.form, 0].join('/')));
      batch.setMatrixAt(p.id, p.matrix);
      batch.setColorAt(p.id, p.tint);
    }
    batch.castShadow = batch.receiveShadow = true;
    batch.frustumCulled = false; // 每棵分開剔除
    batch.name = 'garden-plants';
    return batch;
  }
  // 按遠近排名分配層級，任何角度的三角形都有上限。eye 為鎮座標。
  const RANK = { oak:[3, 32], cypress:[3, 18], shrub:[2, 30] }, REACH = { oak:[36, 130, 1100], cypress:[22, 150, 1100], shrub:[12, 70, 330] };
  function update(eye) {
    if (eye.distanceToSquared(last) < 2.2) return;
    last.copy(eye);
    for (const p of list) p.far = Math.hypot(p.x - eye.x, p.y + 2 - eye.y, p.z - eye.z);
    list.sort((a, b) => a.far - b.far);
    const seen = { oak:0, cypress:0, shrub:0 };
    for (const p of list) {
      let lod;
      if (p.kind === 'tuft') { batch.setVisibleAt(p.id, p.far < 32); continue; }
      if (p.kind === 'flower') lod = p.far < 26 ? 0 : 1;
      else {
        const k = p.kind === 'broom' ? 'shrub' : p.kind, n = seen[k]++, [a, b] = RANK[k], [c, d, e] = REACH[k];
        lod = n < a && p.far < c ? 0 : n < b && p.far < d ? 1 : p.far < e ? 2 : 3;
      }
      if (lod !== p.lod) { p.lod = lod; batch.setGeometryIdAt(p.id, ids.get([p.kind, p.form, lod].join('/'))); }
    }
  }
  // 倒影用的簡化樹群
  function proxy() {
    const parts = [];
    for (const { kind, form, matrix } of list) if (kind === 'oak' || kind === 'cypress') parts.push(get(kind, form, kind === 'oak' ? 3 : 2).geometry.clone().applyMatrix4(matrix));
    return { parts, map:material.map };
  }
  return { plant, finish, update, proxy, list };
}
