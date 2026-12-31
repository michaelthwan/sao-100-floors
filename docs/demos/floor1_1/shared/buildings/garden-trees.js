// 鎮上的植物。花園、公園、廣場樹壇和宮殿前庭的喬木、灌木、花叢和草合成一個 BatchedMesh，只需一次繪製。
import * as THREE from 'three';
import { treeLibrary, shrubBase } from '../../../floor-001/vegetation/trees.js';
import { fader, fadeSkin, moonlit } from '../plants/tree-fade.js';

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

// 橡樹主幹原為數段互相交疊的圓柱，接口會斷開。這裡沿同一組節點改成一條連續的管。
const SEGMENTS = [4, 6, 4, 4], ROOTS = 6 * 18 + 3 * 55, SIDES = 11, RINGS = 5;
function joints(near, form) {   // 每段首尾兩圈的中心就是節點
  const p = near.attributes.position, out = [];
  const centre = at => { const c = new THREE.Vector3(); for (let k = 0; k < SIDES; k++) c.add(new THREE.Vector3().fromBufferAttribute(p, at + k)); return c.divideScalar(SIDES); };
  for (let i = 0; i < SEGMENTS[form]; i++) out.push(centre(ROOTS + i * SIDES * RINGS));
  out.push(centre(ROOTS + SEGMENTS[form] * SIDES * RINGS - SIDES));
  return out;
}
function trunk(points) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'), n = points.length - 1, up = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion();
  return (s, a) => {   // s 為節點編號，可有小數
    const t = s / n, y = Math.max(0, points[0].y + (curve.getPoint(t).y - points[0].y));
    const r = (.292 - .175 * t) * (1 + .07 * sin(5 * a + 1.5 * s) + .05 * sin(2 * a - s * 1.9)) * (1 + .55 * Math.max(0, 1 - y / .55) ** 3 * (.8 + .4 * sin(3 * a)));
    turn.setFromUnitVectors(up, curve.getTangent(t));
    return new THREE.Vector3(r * cos(a), 0, r * sin(a)).applyQuaternion(turn).add(curve.getPoint(t));
  };
}
const isWood = (c, u, i) => u.getX(i) < .05 && c.getX(i) > c.getY(i) * 1.08;
function mend(g, kind, form, lod, nodes) {
  if (kind === 'oak' && lod < 2) {
    const at = trunk(nodes), n = SEGMENTS[form], p = g.attributes.position;
    if (lod === 0) {
      // 三條大根的頂端收細，藏入樹幹
      for (let b = 0; b < 3; b++) for (const [j, k] of [[0, .15], [1, .5], [2, .85]]) { const o = 108 + b * 55 + j * SIDES, m = new THREE.Vector3(), q = new THREE.Vector3(); for (let i = 0; i < SIDES; i++) m.add(q.fromBufferAttribute(p, o + i)); m.divideScalar(SIDES); for (let i = 0; i < SIDES; i++) { q.fromBufferAttribute(p, o + i).lerp(m, 1 - k); p.setXYZ(o + i, q.x, q.y, q.z); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < RINGS; j++) for (let k = 0; k < SIDES; k++) { const s = i + j / (RINGS - 1), v = at(s, k / SIDES * PI * 2 + .16 * s); p.setXYZ(ROOTS + (i * RINGS + j) * SIDES + k, v.x, v.y, v.z); }
    } else {
      // 原本每段十個頂點、八個三角形，排在最前。換成六邊的管
      const sides = 6, names = ['position', 'color', 'uv'], data = names.map(k => [...g.attributes[k].array]), index = [...g.index.array].slice(n * 24), base = p.count;
      for (let i = 0; i <= n; i++) for (let k = 0; k < sides; k++) { const v = at(i, k / sides * PI * 2 + .16 * i); data[0].push(v.x, v.y, v.z); data[1].push(.133, .064, .036); data[2].push(.01, .97); }
      for (let i = 0; i < n; i++) for (let k = 0; k < sides; k++) { const a = base + i * sides + k, b = base + i * sides + (k + 1) % sides, c = a + sides, d = b + sides; index.push(a, c, d, d, b, a); }
      g = new THREE.BufferGeometry(); names.forEach((k, i) => g.setAttribute(k, new THREE.Float32BufferAttribute(data[i], i === 2 ? 2 : 3))); g.setIndex(index);
    }
    g.computeVertexNormals();
    // 相鄰兩段在接口共用法線
    if (lod === 0) { const m = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 1; i < n; i++) for (let k = 0; k < SIDES; k++) { const u = ROOTS + i * RINGS * SIDES - SIDES + k, v = u + SIDES; a.fromBufferAttribute(m, u).add(b.fromBufferAttribute(m, v)).normalize(); m.setXYZ(u, a.x, a.y, a.z); m.setXYZ(v, a.x, a.y, a.z); } }
  }
  // 樹皮提亮，偏灰褐。u 小於 .012 的樹皮在 v 記下沿圓周的位置，由一側到另一側來回，接縫處也連續
  // 主幹約五十條裂脊，枝條按粗細減少
  const around = (k, sides, wide = sides === 11 ? .04 : .016) => { const top = Math.ceil(sides / 2); return .955 + wide * (k <= top ? k / top : (sides - k) / (sides - top)); };
  let ringAt = () => null;
  if (kind === 'oak') {
    const n = SEGMENTS[form], thick = ROOTS - 6 * 18 + n * 55;
    if (lod === 0) ringAt = i => i < 108 ? around(i % 6, 6) : i < 108 + thick ? around((i - 108) % 11, 11) : around((i - 108 - thick) % 6, 6);
    else if (lod === 1) { const base = g.attributes.position.count - (n + 1) * 6; ringAt = i => i >= base ? around((i - base) % 6, 6, .04) : around(i % 5, 4); }
    else ringAt = i => around(i % 4, 3);
  }
  const c = g.attributes.color, u = g.attributes.uv;
  for (let i = 0; i < c.count; i++) if (isWood(c, u, i)) {
    const v = ringAt(i);
    c.setXYZ(i, c.getX(i) * 1.4, c.getY(i) * 1.95, c.getZ(i) * 3.1); u.setXY(i, v === null ? .015 : .01, v ?? .97);
  }
  return g;
}

// 形狀庫。樹皮已修整，全鎮只建一次。
let library;
function shapes() {
  if (library) return library;
  const raw = treeLibrary(false), { material } = raw('oak', 0, 3), mended = new Map();
  const known = new Map(), nodes = (kind, form) => {   // 要在改動主幹之前讀取
    if (kind !== 'oak') return null;
    if (!known.has(form)) known.set(form, joints(raw('oak', form, 0).geometry, form));
    return known.get(form);
  };
  const get = (kind, form, lod) => {
    const key = [kind, form, lod].join('/');
    if (!mended.has(key)) mended.set(key, mend(raw(kind, form, lod).geometry, kind, form, lod, nodes(kind, form)));
    return { geometry:mended.get(key) };
  };
  return library = { get, material };
}
export const townOak = (form, lod) => shapes().get('oak', form, lod).geometry;

// 全鎮共用的一批。每一區各自種植，藏起某區時只藏起它的樹。
const groves = new WeakMap(), SPARE = 28;
function grove(detail, sun, lamp, warm) {
  if (groves.has(detail)) return groves.get(detail);
  const { get, material } = shapes();
  // 原材質只認得 InstancedMesh。改用批次矩陣後，風和樹冠受光才會正確。
  const before = material.onBeforeCompile;   // 原有的樹皮紋由下面的裂脊取代
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    fadeSkin(shader);
    moonlit(shader, lamp);
    shader.vertexShader = shader.vertexShader.replaceAll('#ifdef USE_INSTANCING', '#ifdef USE_BATCHING').replaceAll('instanceMatrix', 'batchingMatrix');
    shader.fragmentShader = shader.fragmentShader.replace('if(vMapUv.x<.02){', 'if(false){').replace('if (vMapUv.x > 0.06) {', `if (vMapUv.x > .02 && vMapUv.x < .06) normal = normalize(mat3(viewMatrix) * vec3(0., 1., 0.));
      if (vMapUv.x > 0.06) {`);
    shader.fragmentShader = shader.fragmentShader
      // 樹皮：直向的裂脊，凹凸由高度的變化率算出
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (vMapUv.x < .02) {
        // 圓周座標；柏樹沿用水平位置
        float turn = (vMapUv.x < .012 ? (vMapUv.y - .955) * 620. : (barkPoint.x + .71 * barkPoint.z) * 13.), y = barkPoint.y;
        turn += .55 * sin(y * 4.3 + turn * .37) + .34 * sin(y * 11.7 - turn * .83) + .14 * sin(y * 29. + turn * 1.7);
        float ridge = abs(fract(turn) - .5) * 2., plate = smoothstep(-.7, -.2, sin(y * (14. + 5. * sin(floor(turn + .5) * 1.7)) + floor(turn + .5) * 2.4)), near = 1. - smoothstep(.15, .6, fwidth(turn));
        ridge = min(ridge, 1.);
        float body = smoothstep(.08, .6, ridge), high = body * (.55 + .45 * plate) * .012 * near;
        vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
        float det = dot(px, r1);
        normal = normalize(abs(det) * normal + sign(det) * (dFdx(high) * r1 + dFdy(high) * r2));
        diffuseColor.rgb *= mix(1., .60 + .48 * body * (.80 + .20 * plate), near) * (.90 + .2 * sin(y * 1.7 + turn * .11) * sin(y * .6 + 2.));
      }`)
      // 陽光由草地反射到樹幹下段，偏黃綠；天光也較易到達樹幹
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      if (vMapUv.x < .02) {
        float low = 1. - smoothstep(.2, 3.6, barkPoint.y);
        reflectedLight.indirectDiffuse *= 1.35;
        reflectedLight.indirectDiffuse += directionalLights[0].color * vec3(.20, .19, .14) * (.35 + .65 * low) * BRDF_Lambert(diffuseColor.rgb);
      }
      #endif`);
  };
  material.customProgramCacheKey = () => 'garden-batched-leaf';
  // 樹影中的光斑。沿太陽方向找出落點，落點在亮斑內的葉便不擋光，各層樹葉的洞因此對齊。
  const shade = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking }), toSun = { value:sun ?? new THREE.Vector3(.4, .8, .4) };
  shade.customProgramCacheKey = () => 'garden-fleck-shadow';
  shade.onBeforeCompile = shader => {
    shader.uniforms.toSun = toSun;
    shader.vertexShader = 'uniform vec3 toSun; varying vec2 landing;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 spot = vec4(transformed, 1.);
      #ifdef USE_BATCHING
        spot = batchingMatrix * spot;
      #endif
      landing = spot.xz - toSun.xz / max(toSun.y, .25) * spot.y;`);
    shader.fragmentShader = `varying vec2 landing;
      float fleckHash(vec2 p) { vec3 q = fract(vec3(mod(p, 509.).xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float fleck(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(fleckHash(i), fleckHash(i + vec2(1, 0)), f.x), mix(fleckHash(i + vec2(0, 1)), fleckHash(i + 1.), f.x), f.y); }
    ` + shader.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      if (vMapUv.x > .06 && fleck(landing * 1.15) * .68 + fleck(landing * 2.7 + 9.) * .32 > .60) discard;`);
  };

  // 按遠近排名分配層級，任何角度的三角形都有上限。eye 為鎮座標。
  const RANK = { oak:[3, 28], cypress:[3, 18], shrub:[2, 30] }, REACH = { oak:[36, 130, 1100], cypress:[22, 150, 1100], shrub:[12, 70, 330] };
  const all = [], owners = [], ids = new Map(), last = new THREE.Vector3(Infinity, 0, 0);
  let batch, blend, used = 0, room = [0, 0, 0], filled = [0, 0], stale = true;
  function join(owner) {
    const fresh = new Map(), want = (kind, form, lod, make) => { const key = [kind, form, lod].join('/'); if (!ids.has(key) && !fresh.has(key)) fresh.set(key, make()); };
    for (const { kind, form } of owner.list) {
      if (kind === 'flower') for (const l of [0, 1]) want(kind, form, l, () => flowerClump(BLOOMS[form], l));
      else if (kind === 'tuft') want(kind, form, 0, tuft);
      else for (let l = 0; l < 4; l++) want(kind, form, l, () => get(kind, form, l).geometry);
    }
    let vertices = filled[0], indices = filled[1];
    for (const g of fresh.values()) { vertices += g.attributes.position.count; indices += g.index.count; }
    const count = all.length + owner.list.length + SPARE, first = !batch;
    if (first) { batch = new THREE.BatchedMesh(count, vertices, indices, material); room = [count, vertices, indices]; }
    else {
      // 後來的區加入時才擴大
      blend.stop();
      if (count > room[0]) batch.setInstanceCount(room[0] = count);
      if (vertices > room[1] || indices > room[2]) batch.setGeometrySize(room[1] = Math.max(room[1], vertices), room[2] = Math.max(room[2], indices));
    }
    filled = [vertices, indices];
    for (const [key, g] of fresh) ids.set(key, batch.addGeometry(g));
    for (const p of owner.list) {
      p.owner = owner; p.shown = true;
      p.id = batch.addInstance(ids.get([p.kind, p.form, 0].join('/')));
      batch.setMatrixAt(p.id, p.matrix);
      batch.setColorAt(p.id, p.tint);
      all.push(p);
    }
    if (first) {
      batch.castShadow = batch.receiveShadow = true;
      batch.customDepthMaterial = shade;
      batch.frustumCulled = false; // 每棵分開剔除
      batch.name = 'garden-plants';
      const any = ids.values().next().value;
      blend = fader(batch, Array.from({ length:SPARE }, () => { const id = batch.addInstance(any); batch.setColorAt(id, new THREE.Color(1, 1, 1)); return id; }));
    }
    owners.push(owner);
    stale = true;
    // 立刻補上夜燈和雲影。網格可能在別區上場前換了容器，等各區自行處理便會漏掉
    if (!batch.parent) { owner.holder.add(batch); warm?.(owner.holder); }
  }
  // 網格掛在其中一個看得見的區。各區的位移相同，換區掛載不會移動。
  const onStage = o => { for (; o; o = o.parent) { if (!o.visible) return false; if (o.isScene) return true; } return false; };
  function settle() {
    let host = null;
    for (const o of owners) {
      const on = onStage(o.holder);
      if (on && (!host || batch.parent === o.holder)) host = o;
      if (on !== o.on) { o.on = on; stale = true; }
    }
    if (host && batch.parent !== host.holder) host.holder.add(batch);
  }
  function update(eye) {
    if (!batch) return;
    const m = detail.value;
    settle();
    blend.tick();
    if (!stale && m === used && eye.distanceToSquared(last) < 2.2) return;
    const hard = stale || m !== used || eye.distanceToSquared(last) > 400;
    stale = false; used = m;
    last.copy(eye);
    for (const p of all) p.far = Math.hypot(p.x - eye.x, p.y + 2 - eye.y, p.z - eye.z);
    all.sort((a, b) => a.far - b.far);
    const seen = { oak:0, cypress:0, shrub:0 };
    for (const p of all) {
      const on = p.owner.on !== false && (p.kind !== 'tuft' || p.far < 32 * m);
      if (on !== p.shown) { p.shown = on; batch.setVisibleAt(p.id, on); }
      if (!on || p.kind === 'tuft') continue;
      let lod;
      if (p.kind === 'flower') lod = p.far < 26 * m ? 0 : 1;
      else {
        // 已在較細一級的，多留一點距離才換，免得來回跳
        const k = p.kind === 'broom' ? 'shrub' : p.kind, n = seen[k]++, [a, b] = RANK[k], [c, d, e] = REACH[k], keep = l => p.lod >= 0 && p.lod <= l ? 1.06 : 1;
        lod = n < a * m && p.far < c * m * keep(0) ? 0 : n < b * m && p.far < d * m * keep(1) ? 1 : p.far < e * m ? 2 : 3;
      }
      if (lod !== p.lod) {
        const to = ids.get([p.kind, p.form, lod].join('/')), from = ids.get([p.kind, p.form, Math.max(0, p.lod)].join('/'));
        blend.swap(p.id, from, to, p.matrix, p.tint, hard || p.lod < 0 || p.kind === 'flower');
        p.lod = lod;
      }
    }
  }
  const made = { join, update, get, material };
  groves.set(detail, made);
  return made;
}

export function createPlanting(detail, sun, lamp, warm) {
  const { join, update, get, material } = grove(detail, sun, lamp, warm), list = [], holder = new THREE.Group();
  function plant(kind, x, y, z, scale, tone) {
    const seed = abs(sin(13.37 * x + 52.71 * z) * 4123.6), form = tone ?? floor(seed) % (kind === 'shrub' || kind === 'broom' ? 2 : 4);
    const shrub = kind === 'shrub' || kind === 'broom';
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, shrub ? y - shrubBase * scale * .88 : y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), seed),
      new THREE.Vector3(scale, scale * (shrub ? .88 : 1), scale));
    const tint = new THREE.Color().setHSL(.30 + .06 * sin(seed), .6, .84 + .08 * cos(seed)).multiplyScalar(1.45);
    list.push({ kind, form, x, y, z, matrix, tint:kind === 'flower' ? new THREE.Color(1, 1, 1) : tint, lod:-1, far:0 });
  }

  // 交出一個空的容器。共用的網格會掛在其中一區的容器裡。
  function finish() {
    holder.name = 'plants';
    join({ list:[...list], holder });
    return holder;
  }
  // 倒影用的簡化樹群
  function proxy() {
    const parts = [];
    for (const { kind, form, matrix } of list) if (kind === 'oak' || kind === 'cypress') parts.push(get(kind, form, kind === 'oak' ? 3 : 2).geometry.clone().applyMatrix4(matrix));
    return { parts, map:material.map };
  }
  return { plant, finish, update, proxy, list };
}
