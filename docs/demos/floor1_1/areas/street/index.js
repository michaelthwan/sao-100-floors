// 北門大路和廣場大路：鋪面、草地、行道樹、綠籬、設施和人群。
// 北段由城門到水池，南段由水池到廣場。中央 8 公尺保持暢通。
import * as THREE from 'three';
import { treeGeometry } from '../../../floor-001/vegetation/trees.js';
import { leafMaterial } from '../../../floor-001/vegetation/leaves.js';
import { windClock } from '../../../floor-001/vegetation/wind.js';
import { buildProps } from './street-props.js';
import { buildPeople } from './street-people.js';
import { createPlanting } from '../../shared/buildings/garden-trees.js';
import { fader, fadeSkin, moonlit } from '../../shared/plants/tree-fade.js';
import { buildRoads, INDOORS } from './street-roads.js';

const { sin, cos, PI } = Math;
const FLOOR = .02, LAWN = .10;

// 草色隨世界位置變化，近看有葉脈般的細紋，遠看只留大片深淺。
function lawnMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color:'#76b04d', roughness:.96 });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vField;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvField=(modelMatrix*vec4(position,1.)).xz;');
    shader.fragmentShader = `varying vec2 vField;
      float lawnHash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      float lawnNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lawnHash(i),lawnHash(i+vec2(1,0)),f.x),mix(lawnHash(i+vec2(0,1)),lawnHash(i+vec2(1)),f.x),f.y);}
      ` + shader.fragmentShader.replace('#include <map_fragment>', `
        float span=fwidth(vField.x)+fwidth(vField.y), close=1.-smoothstep(.01,.07,span), middle=1.-smoothstep(.1,.5,span);
        float broad=lawnNoise(vField*.45), patchy=lawnNoise(vField*2.3), blade=lawnNoise(vField*vec2(46.,19.))*.6+lawnNoise(vField.yx*vec2(61.,23.))*.4;
        diffuseColor.rgb*=(.84+.30*broad)*mix(1.,.86+.26*patchy,middle)*mix(1.,.62+.76*blade,close);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.22,1.08,.66),.45*smoothstep(.55,.85,patchy)*middle);`);
  };
  return mat;
}

function buildGround(kit, paths, panel) {
  const { R, plazaR, poolN, poolS, mats } = kit, sets = new Map();
  function tri(mat, ...points) { if (!sets.has(mat)) sets.set(mat, []); for (const p of points) sets.get(mat).push(...p); }
  // 四點由上方看為逆時針
  const quad = (mat, a, b, c, d) => tri(mat, a, b, c, a, c, d);
  function flat(mat, x0, x1, z0, z1, y = FLOOR, y1 = y) { if (x1 > x0 && z1 > z0) quad(mat, [x0, y, z0], [x0, y, z1], [x1, y1, z1], [x1, y1, z0]); }
  // 左右對稱
  function both(mat, x0, x1, z0, z1, y = FLOOR, y1 = y) { flat(mat, x0, x1, z0, z1, y, y1); flat(mat, -x1, -x0, z0, z1, y1, y); }
  const paving = mats.paving(), trim = kit.ashlar('#cfc2a6', .46, .46), kerb = kit.ashlar('#ddd2ba', .86, .86), drain = kit.ashlar('#aaa598', .3, .3), lawn = lawnMaterial();
  // 有倒角的路緣石，框住一塊草地
  function bed(x0, x1, z0, z1, w = .22) {
    const loop = (i, y) => [[x0 + i, y, z0 + i], [x0 + i, y, z1 - i], [x1 - i, y, z1 - i], [x1 - i, y, z0 + i]];
    const rings = [loop(0, 0), loop(.012, .115), loop(.045, .15), loop(w - .03, .15), loop(w, .125), loop(w, LAWN - .02)];
    for (let j = 1; j < rings.length; j++) for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; quad(kerb, rings[j - 1][k], rings[j - 1][m], rings[j][m], rings[j][k]); }
    flat(lawn, x0 + w, x1 - w, z0 + w, z1 - w, LAWN);
  }
  const mirrored = (x0, x1, z0, z1, w) => { bed(x0, x1, z0, z1, w); bed(-x1, -x0, z0, z1, w); };
  const gutter = (a, b, z0, z1) => { const m = (a + b) / 2; both(drain, a, m, z0, z1, FLOOR, -.03); both(drain, m, b, z0, z1, -.03, FLOOR); };
  // 橫向石帶把長路分成段
  function field(half, z0, z1, bands, w) {
    let z = z0;
    for (const b of [...bands, null]) { const end = b === null ? z1 : b - w / 2; flat(paving, -half, half, z, end); if (b !== null) { flat(trim, -half, half, b - w / 2, b + w / 2); z = b + w / 2; } }
  }
  // ---- 北段
  const n0 = -R + 12, bands = [];
  for (let i = 0; i < 7; i++) { const z = -R + 16 + i * panel; bands.push(z, z + panel - 4); mirrored(4.3, 8.45, z, z + panel - 4); }
  // 守衛前整幅通鋪到第一個樹壇，排水溝從壇邊開始。橫帶不切斷門檻石。
  const apron = bands.shift();
  flat(paving, -4.3, 4.3, n0, apron);
  field(3.45, apron, poolN, bands, .5);
  both(trim, 3.45, 3.9, apron, poolN); gutter(3.9, 4.3, apron, poolN);
  for (let i = 0; i <= 7; i++) both(paving, 4.3, 8.45, i ? -R + 16 + i * panel - 4 : n0, i < 7 ? -R + 16 + i * panel : poolN);
  both(paving, 8.45, 10, n0, poolN);
  // ---- 南段
  const s1 = -96, rows = Array.from({ length:8 }, (_, i) => -239.1 + i * 18 + 9);
  field(3.9, poolS, s1, rows, .5);
  both(trim, 3.9, 4.35, poolS, s1);
  let from = poolS;
  for (const b of [...rows, null]) { const end = b === null ? s1 : b - .25; both(paving, 4.35, 10.2, from, end); if (b !== null) { both(trim, 4.35, 10.2, b - .25, b + .25); from = b + .25; } }
  gutter(10.2, 10.6, poolS, s1);
  from = poolS;
  for (const p of [...paths, null]) { const end = p === null ? s1 : p - 1.6; mirrored(10.6, 15.9, from, end); if (p !== null) { both(paving, 10.6, 15.9, end, p + 1.6); from = p + 1.6; } }
  both(paving, 15.9, 16.9, poolS, s1);
  // 接入廣場
  flat(paving, -16.9, 16.9, s1, -plazaR); flat(paving, -10.9, 10.9, -plazaR, -plazaR + 8);
  return [...sets].map(([material, list]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    return mesh;
  });
}

// 修剪過的綠籬，每段 3 公尺。葉片沿用樹葉貼圖。模型高度按樹冠的受光中心提高 BASE。
const BASE = 1.9;
function hedge(random, level) {
  const xyz = [], colour = [], uv = [], index = [], low = new THREE.Color('#3f7a35'), high = new THREE.Color('#93c257'), tone = new THREE.Color();
  const point = (x, y, z, c, u, v) => { xyz.push(x, y + BASE, z); colour.push(c.r, c.g, c.b); uv.push(u, v); };
  const w = 1.5, h = level === 2 ? .84 : .76, d = level === 2 ? .40 : .33, dark = new THREE.Color(level === 2 ? '#56903d' : '#3f7434'), top = new THREE.Color(level === 2 ? '#7fb04c' : '#5c943f');
  for (const [a, b, c, e, hue] of [[[-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d], dark], [[w, 0, -d], [-w, 0, -d], [-w, h, -d], [w, h, -d], dark], [[-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d], top], [[w, 0, d], [w, 0, -d], [w, h, -d], [w, h, d], dark], [[-w, 0, -d], [-w, 0, d], [-w, h, d], [-w, h, -d], dark]]) {
    const s = xyz.length / 3;
    for (const p of [a, b, c, e]) point(...p, hue, .03, .97);
    index.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  const count = [190, 48, 0][level], size = [.22, .40][level];
  for (let i = 0; i < count; i++) {
    const t = (i + random()) / count, side = i % 5, x = (random() * 2 - 1) * (w - .06);
    const roll = random() * PI * 2, lean = (random() - .5) * .9, up = side > 2;
    const y = up ? h + .01 : .08 + random() * (h - .08), z = up ? (random() * 2 - 1) * d : (side % 2 ? 1 : -1) * (d + .015);
    const n = up ? new THREE.Vector3(lean * .6, 1, (random() - .5) * .7) : new THREE.Vector3(lean, .35, side % 2 ? 1 : -1), a = new THREE.Vector3(cos(roll), up ? 0 : sin(roll), up ? sin(roll) : 0);
    n.normalize(); a.addScaledVector(n, -a.dot(n)).normalize();
    const b = n.clone().cross(a), s = xyz.length / 3, r = size * (.8 + .5 * random());
    tone.lerpColors(low, high, Math.min(1, .15 + .55 * y / h + .35 * random()));
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) point(x + (a.x * u + b.x * v) * r, y + (a.y * u + b.y * v) * r, z + (a.z * u + b.z * v) * r, tone, u < 0 ? .07 : .98, v < 0 ? .02 : .98);
    index.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// 中、遠級的樹葉很少，由上方看會露出空隙。在樹冠內補一個上淺下深的實體，保持飽滿。
// 實體的形狀由該樹的葉片決定：每個方向都縮在葉片以內，不會凸出樹冠。
function filled(kit, tree, inside) {
  const at = tree.attributes.position, map = tree.attributes.uv, face = tree.index, leaves = [], mid = new THREE.Vector3(), way = new THREE.Vector3();
  for (let i = 0; i < face.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => face.getX(i + k));
    if (map.getX(a) === map.getX(b) && map.getX(b) === map.getX(c)) continue;   // 樹幹用單一貼圖座標
    leaves.push(new THREE.Vector3((at.getX(a) + at.getX(b) + at.getX(c)) / 3, (at.getY(a) + at.getY(b) + at.getY(c)) / 3, (at.getZ(a) + at.getZ(b) + at.getZ(c)) / 3));
  }
  for (const p of leaves) mid.addScaledVector(p, 1 / leaves.length);
  const core = new THREE.IcosahedronGeometry(1, 1), p = core.attributes.position, colour = [], uv = [];
  const low = new THREE.Color('#2c4f20'), high = new THREE.Color(inside < .7 ? '#48702f' : '#729f40'), tone = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    way.fromBufferAttribute(p, i);
    const list = leaves.map(q => { const x = q.x - mid.x, y = q.y - mid.y, z = q.z - mid.z, l = Math.hypot(x, y, z) || 1; return [(x * way.x + y * way.y + z * way.z) / l, l]; }).sort((a, b) => b[0] - a[0]).slice(0, Math.max(3, leaves.length * .06 | 0)).map(q => q[1]).sort((a, b) => a - b);
    const r = list[list.length * .3 | 0] * inside * (1 + .10 * sin(way.x * 9 + way.y * 5) * cos(way.z * 8));
    tone.lerpColors(low, high, Math.min(1, Math.max(0, way.y * .5 + .42))).multiplyScalar(.9 + .2 * Math.abs(sin(way.x * 17 + way.z * 23))).toArray(colour, i * 3); uv.push(.03, .97);
    p.setXYZ(i, mid.x + way.x * r, mid.y + way.y * r, mid.z + way.z * r);
  }
  core.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); core.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  core.setIndex(Array.from({ length:p.count }, (_, i) => i));
  return kit.mergeGeometries([tree, core]);
}

function buildGreenery(kit, paths) {
  const { town, poolS, aveS } = kit, random = kit.randomizer(909), spread = (a, b) => a + (b - a) * random(), items = [], solids = [];
  const kinds = {};
  const kind = (name, steps, list) => { kinds[name] = { steps, list }; };
  for (const f of [0, 1, 3]) kind('oak' + f, [16, 56], [1, 2, 3].map(l => l === 1 ? treeGeometry('oak', f, l) : filled(kit, treeGeometry('oak', f, l), l === 2 ? .5 : .85)));
  for (const f of [0, 1]) for (const k of ['shrub', 'broom']) kind(k + f, [12, 45], [1, 2, 3].map(l => treeGeometry(k, f, l)));
  kind('hedge', [8, 30], [0, 1, 2].map(l => hedge(random, l)));
  for (const [x, z, r] of town.trees) {
    if (Math.abs(x) >= aveS + 5 || z <= poolS || z >= 0) continue;
    const size = r / 2.6 * spread(1.14, 1.32), mid = z + 3;
    if (!BARE.some(([s, at]) => s * x > 0 && Math.abs(at - z) < .5)) {
    items.push({ kind:'oak' + [0, 3, 0, 1][random() * 4 | 0], x, y:LAWN - .02, z, size, turn:spread(0, 7), tint:[spread(.22, .30), .35, spread(.86, .97)] });
    solids.push({ kind:'drum', x, z, r:.30 * size, y0:0, y1:3 });
    }
    if (mid < -98 && paths.every(p => Math.abs(p - mid) > 2.5)) { const s = spread(.40, .52); items.push({ kind:(random() < .7 ? 'shrub' : 'broom') + (random() * 2 | 0), x:x + Math.sign(x) * .9, y:LAWN - 1.72 * s, z:mid + spread(-.4, .4), size:s, turn:spread(0, 7), tint:[.25, .3, .93] }); }
  }
  const ends = [poolS + .3, ...paths.flatMap(p => [p - 1.75, p + 1.75]), -96.3];
  for (let i = 0; i < ends.length; i += 2) {
    for (const s of [1, -1]) solids.push({ kind:'box', x:s * 11.78, z:(ends[i] + ends[i + 1]) / 2, w:.72, d:ends[i + 1] - ends[i], turn:0, y0:0, y1:.88 });
    const n = Math.round((ends[i + 1] - ends[i]) / 3), step = (ends[i + 1] - ends[i]) / n;
    for (let k = 0; k < n; k++) for (const s of [1, -1]) items.push({ kind:'hedge', x:s * 11.78, y:LAWN - BASE, z:ends[i] + (k + .5) * step, size:1, long:step / 3, turn:PI / 2 * (random() < .5 ? 1 : -1), tint:[.25, .3, spread(.88, .97)] });
  }
  const material = leafMaterial(), patch = material.onBeforeCompile;
  // 樹葉材質原為 InstancedMesh 而寫，改讀 BatchedMesh 的矩陣。
  material.onBeforeCompile = shader => {
    patch(shader);
    fadeSkin(shader);
    moonlit(shader, kit.lamp);
    shader.vertexShader = shader.vertexShader.replaceAll('#ifdef USE_INSTANCING', '#ifdef USE_BATCHING').replaceAll('instanceMatrix', 'batchingMatrix');
  };
  const all = Object.values(kinds).flatMap(k => k.list), SPARE = 14;
  const mesh = new THREE.BatchedMesh(items.length + SPARE, all.reduce((n, g) => n + g.attributes.position.count, 0), all.reduce((n, g) => n + g.index.count, 0), material);
  mesh.name = 'street-green'; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  for (const k of Object.values(kinds)) k.ids = k.list.map(g => mesh.addGeometry(g));
  const matrix = new THREE.Matrix4(), spin = new THREE.Quaternion(), tint = new THREE.Color();
  items.forEach((t, i) => {
    mesh.addInstance(kinds[t.kind].ids[2]); t.level = 2;
    mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(t.x, t.y, t.z), spin.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.turn), new THREE.Vector3(t.size * (t.long ?? 1), t.size, t.size)));
    mesh.setColorAt(i, t.colour = new THREE.Color().setHSL(...t.tint)); t.matrix = matrix.clone();
  });
  const blend = fader(mesh, Array.from({ length:SPARE }, () => { const id = mesh.addInstance(kinds.hedge.ids[2]); mesh.setColorAt(id, tint); return id; }));
  const seen = new THREE.Vector3(1e9, 0, 0);
  let tight = 0;
  return { mesh, solids, update(camera) {
    blend.tick();
    const k = kit.detail.value * (kit.phone ? .65 : 1);
    if (k === tight && camera.distanceToSquared(seen) < 1) return;
    const hard = k !== tight || camera.distanceToSquared(seen) > 400;
    tight = k;
    seen.copy(camera);
    items.forEach((t, i) => {
      const { steps, ids } = kinds[t.kind], d = Math.hypot(t.x - camera.x, 2 - camera.y, t.z - camera.z);
      let level = 0;
      while (level < 2 && d > steps[level] * tight + (t.level > level ? -.8 : .8)) level++;
      if (level !== t.level) { blend.swap(i, ids[t.level], ids[level], t.matrix, t.colour, hard); t.level = level; }
    });
  } };
}

// 精細店鋪正面讓出的行道樹：[哪一側, z]
const BARE = [[1, -110.1], [1, -104.1], [-1, -110.1], [-1, -104.1], [1, -140.1], [1, -134.1]];

export async function build(kit) {
  const group = kit.townGroup(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const roads = buildRoads(kit), props = buildProps(kit, roads), green = buildGreenery(kit, props.paths), people = buildPeople(kit, props.taken, [...props.solids, ...green.solids], { roads, indoors:INDOORS, lamps:props.lamps });
  // 廣場樹壇的橡樹
  const grove = createPlanting(kit.detail, kit.aim, kit.lamp, kit.warm);
  for (const t of props.trees) grove.plant('oak', ...t);
  group.add(grove.finish(), ...buildGround(kit, props.paths, props.panel), green.mesh, ...props.parts, ...people.parts);
  const local = new THREE.Vector3();
  let wind = 0;
  function update(dt, elapsed, camera) {
    local.copy(camera.position).sub(group.position);
    if (!calm.matches) { wind += dt; windClock.value = elapsed; }
    green.update(local);
    grove.update(local);
    props.update(wind, local);
    people.update(dt, local.x, local.y, local.z, calm.matches);
  }
  // 首次陰影需要正確的精細度
  update(0, 0, kit.camera);
  return { group, update, solids:[...props.solids, ...green.solids], crowd:people };
}

export default { name:'street', group:'town', priority:6, visible:distance => distance < 1, space:'town', build };
