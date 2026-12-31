// 崖上的植物：頂部和層面的松樹、崖口和碎石坡的灌木、垂下的藤。一次繪製，樹形沿用西北樹林。
import * as THREE from 'three';
import { leafMaterial, foliageLight } from '../../../floor-001/vegetation/leaves.js';
import { shapeSet } from '../../shared/plants/woods-shapes.js';
import { CARDS, treeCards } from '../../techniques/trees.js';
import { TOWER_KEEP } from '../../shared/routes/towers-plan.js';
import { smooth, noise, LAYERS } from '../../shared/terrain/cliffs-plan.js';

const { sin, cos, PI, hypot, max, min } = Math;

// 藤：由崖口垂下的一片葉帶，長 1，原點在上端，外側為 +Z
function vine(form, level) {
  const pos = [], nor = [], col = [], uv = [], index = [], n = [16, 7, 3][level], strands = [5, 3, 2][level], dark = new THREE.Color('#3c7434'), pale = new THREE.Color('#9cc858'), c = new THREE.Color();
  for (let s = 0; s < strands; s++) {
    const x0 = (s - (strands - 1) / 2) * 1.1 + .4 * sin(s * 5 + form), long = .55 + .45 * Math.abs(sin(s * 2.3 + form * 1.9));
    for (let i = 0; i < n; i++) {
      const t = i / n * long, w = [.42, .62, .95][level] * (1 - .45 * t) * (.8 + .4 * Math.abs(sin(i * 3.1 + s))), x = x0 + .35 * sin(i * .9 + s * 2), y = -t * 7, z = .18 + .16 * sin(i * 2.7 + s), a = sin(i * 4.1 + s) * .7, b = pos.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x + (u * cos(a) - v * sin(a)) * w, y + (u * sin(a) + v * cos(a)) * w * 1.15, z + .12 * u * v + .15 * (v < 0)); nor.push(.25 * u, .45, .85); uv.push(.525 + .462 * u, .5 - .488 * v); c.copy(dark).lerp(pale, .3 + .4 * Math.abs(sin(i * 2.2 + s)) + (v > 0 ? .2 : 0)); col.push(c.r, c.g, c.b); }
      index.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const g = new THREE.BufferGeometry(); for (const [k, d, m] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, m)); g.setIndex(index); return g;
}

export function build(kit, P, solids) {
  const random = kit.randomizer(4417), items = [], spread = (a, b) => a + (b - a) * random(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), Y = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  const put = (kind, x, y, z, k, turn = random() * PI * 2, tall = 1, slope = null) => { const t = random(); items.push({ kind, form:(random() * 2) | 0, x, y, z, k, m:M.compose(new THREE.Vector3(x, y, z), slope ? Q.setFromUnitVectors(UP, slope).multiply(Y.setFromAxisAngle(UP, turn)) : Q.setFromEuler(E.set(0, turn, 0, 'YXZ')), new THREE.Vector3(k, k * tall, k)).clone(), tint:tint.setRGB(.82 + .26 * t, .96 + .12 * random(), .82 + .28 * (1 - t)).clone() }); };
  // 頂部的松林：成群，靠近崖邊較多
  for (let i = 0; i < 5200 && items.length < 560; i++) {
    const x = spread(-1450, 1450), z = -300 + spread(-84, 84), d = P.depth(x, z), grove = noise(x / 58 + 7, z / 40);
    if (d < 5 || grove < (d < 24 ? .52 : .62) || items.some(o => hypot(o.x - x, o.z - z) < 4.2)) continue;
    const pine = noise(x / 90, 3) > .3 || random() < .5, k = spread(.62, 1.08) * (d < 14 ? .82 : 1);
    put(pine ? 'spruce' : 'broad', x, P.top(x, z) - .45, z, k); solids.push({ kind:'drum', x, z, r:.3 * k, y0:P.top(x, z) - 1, y1:P.top(x, z) + 6 });
  }
  for (const list of [items, solids]) for (let i = list.length; i--;) if (TOWER_KEEP.some(k => hypot(list[i].x - k[0], list[i].z - k[1]) < k[2]) && (list === items || Math.abs(list[i].y1 - list[i].y0 - 7) < .01 && list[i].r < .4)) list.splice(i, 1);
  for (const o of P.loops) for (let s = 0; s < o.total; s += 2.6 + 3.4 * random()) {
    const c = P.column(o, s); if (c.fall > .3) continue;
    const at = (k, f, more) => P.spot(c, k, f, more), thick = noise(s / 21 + o.id * 5, 2.7);
    if (c.crack < .3 && thick > .42) {
      // 崖口的灌木和藤
      const [x, y, z] = at(8, 1, -.7); if (random() < .6) put('bush', x, y + .05, z, spread(.6, 1.25));
      if (random() < .38) { const [u, v, w] = at(8, 1, .1); put('vine', u, v + .2, w, spread(.8, 1.3), Math.atan2(c.nx, c.nz), spread(.7, 1.6)); }
    }
    // 層面
    for (const k of [0, 2, 4, 6]) {
      const gap = P.out(c, k, .95) - P.out(c, k + 1, .4) + (k === 4 ? c.tier * .5 : 0); if (gap < 1.7 || random() > .5) continue;
      const deep = min(gap * .5, 4), [x, y, z] = at(k, 1, -deep), r = random();
      if (c.near && k < 4) continue;
      if (gap > 3 && r < .42) put('spruce', x, y - .3, z, spread(.28, .55)); else if (r < .8) put('bush', x, y - .05, z, spread(.45, .95));
      if (random() < .42) { const [u, v, w] = at(k, 1, .1); put('vine', u, v + .1, w, spread(.6, 1), Math.atan2(c.nx, c.nz), spread(.4, .9)); }
    }
    // 崖腳
    const [, run] = P.talus(c); if (!c.near && random() < .5) {
      const f = random(), d = P.APRON + run * f, x = c.x + c.nx * d, z = c.z + c.nz * d, y = P.scree(c, d), fall = (P.scree(c, d - .5) - P.scree(c, d + .5)), up = new THREE.Vector3(c.nx * fall, 1, c.nz * fall).normalize();
      // 依坡面傾斜，根部貼地
      if (kit.terrain.roadAll(x, z) > 6) { const bush = random() < .6; put(bush ? 'bush' : 'fern', x, P.ground(x, z) + y + (bush ? -.02 : .06), z, bush ? spread(.55, 1.1) : spread(1, 1.6), undefined, 1, up); }
    }
  }
  // 天然拱上垂下的藤
  { const cx = P.main(-309); for (let i = 0; i < 11; i++) { const u = spread(-.62, .62), s = i % 2 ? 1 : -1; put('vine', cx + u * 26, 27 + 6.5 * (1 - u * u) + 2.6, -309 + s * 5.7, spread(.7, 1), s > 0 ? 0 : PI, spread(.8, 1.7)); } }

  const NEAR = 92, eye = { value:new THREE.Vector3(1e6, 0, 0) }, detail = { value:1 }, turnOf = new THREE.Euler();
  const shapes = shapeSet(), KIND = {
    spruce:[[1, 34], [2, 90], [3, 190], [4, 430], [5, 1e9]], broad:[[1, 34], [2, 90], [3, 190], [4, 430], [5, 1e9]], bush:[[0, 12], [1, 55], [2, 230]], fern:[[0, 14], [1, 50]],
  };
  // trees further away are cards made from the same models
  if (CARDS) KIND.spruce = KIND.broad = [[1, 34], [2, NEAR]];
  const geos = new Map();
  for (const [kind, list] of Object.entries(KIND)) for (const form of [0, 1]) for (const [l] of list) { const g = shapes.get(`${kind}/${form}/${l}`).clone(); g.deleteAttribute('span'); geos.set(`${kind}/${form}/${l}`, g); }
  KIND.vine = [[0, 40], [1, 130], [2, 330]]; for (const form of [0, 1]) for (const l of [0, 1, 2]) geos.set(`vine/${form}/${l}`, vine(form, l));
  let nv = 0, ni = 0; for (const g of geos.values()) { nv += g.attributes.position.count; ni += g.index.count; }
  const m = new THREE.MeshLambertMaterial({ map:leafMaterial(false).map, vertexColors:true, side:THREE.DoubleSide, alphaTest:.4 }), clock = { value:0 }; m.map.anisotropy = 4;
  m.onBeforeCompile = s => {
    foliageLight(s, true); s.uniforms.cliffClock = clock; s.uniforms.cliffDay = kit.daylight;
    s.vertexShader = 'uniform float cliffClock;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n if(uv.x<.012) vColor=color;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n if(uv.x>.06){ vec3 home=batchingMatrix[3].xyz; float own=home.x*.7+home.z*.4; transformed+=(.02+.012*abs(position.y))*vec3(sin(cliffClock*1.4+own+position.y),0.,cos(cliffClock*1.1+own+position.x)); }');
    s.fragmentShader = 'uniform vec3 cliffDay;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n // 和崖面一樣，補上背光面的反射光\n if(vMapUv.x>.06) totalEmissiveRadiance+=diffuseColor.rgb*cliffDay*(.20+.16*max(0.,vMapUv.y));').replace('#include <map_fragment>', '#include <map_fragment>\n if(vMapUv.x>.06) diffuseColor.a*=1.+.9*smoothstep(12.,110.,length(vViewPosition));').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n if(vMapUv.x>.028) normal=normalize(vNormal);');
  };
  m.customProgramCacheKey = () => 'cliffs-plants';
  const mesh = new THREE.BatchedMesh(items.length, nv, ni, m), ids = new Map([...geos].map(([k, g]) => [k, mesh.addGeometry(g)]));
  mesh.name = 'cliffs-plants'; mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  items.forEach((o, i) => { const list = KIND[o.kind]; o.far = list.map(l => l[1] * (o.kind === 'spruce' || o.kind === 'broad' ? 1 : max(.7, o.k))); o.ids = list.map(([l]) => ids.get(`${o.kind}/${o.form}/${l}`)); o.id = mesh.addInstance(o.ids.at(-1)); o.level = -1; o.tree = !CARDS && list.length === 5; o.odd = i % 2; mesh.setMatrixAt(o.id, o.m); mesh.setColorAt(o.id, o.tint); mesh.setVisibleAt(o.id, false); });
  const far = CARDS ? treeCards(kit, items.filter(o => o.kind === 'spruce' || o.kind === 'broad').map(o => ({ kind:o.kind, form:o.form, x:o.x, y:o.y, z:o.z, turn:turnOf.setFromRotationMatrix(o.m, 'YXZ').y, wide:o.k, tall:o.k, from:NEAR, tint:o.tint.toArray() })), eye, detail, 'cliffs-cards') : null;
  const seen = new THREE.Vector3(1e9, 0, 0); let scale = 0, wasTown = null;
  return { parts:far ? [mesh, far] : [mesh], count:items.length, update(elapsed, camera, k, town) {
    const p = camera.position; clock.value = elapsed; mesh.visible = !kit.inside; if (far) { far.visible = mesh.visible; eye.value.copy(p); detail.value = k; }
    if (k === scale && town === wasTown && p.distanceToSquared(seen) < 6) return;
    scale = k; wasTown = town; seen.copy(p);
    for (const o of items) {
      const d = hypot(o.x - p.x, o.y - p.y, o.z - p.z) / k; let l = 0;
      while (l < o.far.length && d > o.far[l] + (o.level > l ? -1 : 1)) l++;
      // 很遠時只留一半的樹
      if (o.tree && (d > 760 || town ? o.id % 3 : d > 560 && o.odd)) l = o.far.length;
      if (l === o.level) continue;
      const show = l < o.far.length; if (show) mesh.setGeometryIdAt(o.id, o.ids[l]);
      mesh.setVisibleAt(o.id, show); o.level = l;
    }
  } };
}
