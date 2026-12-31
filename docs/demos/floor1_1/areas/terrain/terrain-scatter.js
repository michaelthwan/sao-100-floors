// 腳邊的立體小物：路邊、小徑旁、岸邊和踏平草地上的短草叢與碎石。
// 位置由座標的雜湊決定，每 8 公尺一塊，只算鏡頭附近的塊。兩次繪製。
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { useGround } from '../../shared/terrain/terrain-colour.js';
import { TRAILS as SHORE } from '../../shared/terrain/water-plan.js';
import { TRAILS as WOODS } from '../../shared/plants/forest-plan.js';
import { along } from '../../terrain.js';

const { floor, hypot, sin, cos, PI, min, max, imul, abs } = Math, TILE = 8, REACH = 30, TRIES = 74;
const LAWNS = [[876, 1188, 40]];   // 沒有長草的草坪：雲瀑台下。[x, z, 半徑]
const hash = (i, j, n) => { let h = imul(i, 374761393) ^ imul(j, 668265263) ^ imul(n + 1, 1274126177); h = imul(h ^ h >>> 13, 1103515245); h ^= h >>> 15; h = imul(h, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296; };

function tuftShape(random) {
  const pos = [], colour = [], index = [];
  for (let i = 0; i < 13; i++) {
    const a = random() * PI * 2, r = .10 * Math.sqrt(random()), x = r * cos(a), z = r * sin(a), h = .55 + .45 * random(), out = (.18 + .55 * random()) * h, b = a + (random() - .5) * 1.4, dx = cos(b), dz = sin(b), w = .013 + .010 * random(), k = .82 + .36 * random(), base = pos.length / 3;
    for (const [t, s] of [[0, 1], [.55, .8], [1, 0]]) for (const e of s ? [-1, 1] : [0]) {
      const q = out * t * t; pos.push(x + dx * q - dz * w * s * e, h * t * (1 - .18 * t), z + dz * q + dx * w * s * e);
      const v = (.46 + .72 * t) * k; colour.push(v * (1 + .10 * t), v, v * (1 - .16 * t));
    }
    index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3, base + 2, base + 3, base + 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(index);
  return g;
}
function stoneShape(random) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 0).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = .78 + .34 * random(); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .62, p.getZ(i) * k); }
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
}
// 遠處縮小到沒有，不會突然出現
function material(shared, grass) {
  const m = new THREE.MeshLambertMaterial({ vertexColors:grass, side:grass ? THREE.DoubleSide : THREE.FrontSide });
  m.customProgramCacheKey = () => 'scatter' + grass;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float scReach, scClock;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 home=instanceMatrix[3].xyz; float far=distance(cameraPosition.xz,home.xz); transformed*=1.-smoothstep(scReach*.62,scReach,far);
        ${grass ? 'float sway=sin(scClock*1.7+home.x*.7+home.z*.5)*.07*position.y*position.y; transformed.x+=sway; transformed.z+=sway*.6;' : ''} }`);
    // 草葉兩面都當作朝上受光
    if (grass) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal*=faceDirection;\n#endif');
  };
  return m;
}

export function buildScatter(kit) {
  const T = kit.terrain, ground = useGround(kit), random = kit.randomizer(5077), colour = new THREE.Color(), fresh = new THREE.Color('#79b045'), dry = new THREE.Color('#b9b45c'), rock = [new THREE.Color('#8d877a'), new THREE.Color('#c3b9a4')];
  const shared = { scReach:{ value:REACH }, scClock:{ value:0 } }, ROOM = kit.phone ? [500, 260] : [1500, 700];
  const meshes = [[tuftShape(random), true], [stoneShape(random), false]].map(([g, grass], n) => {
    const m = new THREE.InstancedMesh(g, material(shared, grass), ROOM[n]);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(ROOM[n] * 3), 3);
    m.name = grass ? 'ground-tufts' : 'ground-pebbles'; m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false; return m;
  });
  const ways = [...SHORE.map(l => [l, 1.5, 5.2]), ...WOODS.map(l => [l, 1.4, 2.8])].map(([l, a, b]) => [l, a, b, min(...l.map(p => p[0])) - 6, max(...l.map(p => p[0])) + 6, min(...l.map(p => p[1])) - 6, max(...l.map(p => p[1])) + 6]);
  let boxes = [], known = -1, tiles = new Map();
  // 建築載入後才知道位置，重新算一次
  function learn() {
    const areas = kit.areas ?? {}, n = Object.keys(areas).length;
    if (n === known) return false;
    known = n; tiles = new Map(); boxes = [];
    for (const a in areas) if (areas[a].world) for (const s of areas[a].solids ?? []) boxes.push([s.x, s.z, s.r ? s.r : hypot(s.w, s.d) / 2, s]);
    return true;
  }
  const taken = (list, x, z, r) => list.some(([u, v, reach, s]) => {
    const a = x - u, b = z - v; if (hypot(a, b) > reach + r) return false; if (s.r) return true;
    const c = cos(s.turn ?? 0), k = sin(s.turn ?? 0); return abs(a * c - b * k) < s.w / 2 + r && abs(a * k + b * c) < s.d / 2 + r;
  });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), at = new THREE.Vector3(), size = new THREE.Vector3();
  function fill(i, j) {
    const x0 = i * TILE, z0 = j * TILE, cx = x0 + TILE / 2, cz = z0 + TILE / 2, out = [[], []];
    if (hypot(cx, cz) > kit.plan.radius - 24 || hypot(cx - kit.TX, cz - kit.TZ) < kit.R + 46) return out;
    const road = T.roadAll(cx, cz), wet = T.wetland(cx, cz), lines = ways.filter(w => cx > w[3] && cx < w[4] && cz > w[5] && cz < w[6]), lawn = LAWNS.some(l => hypot(cx - l[0], cz - l[1]) < l[2] + 6), brook = T.brook(cx, cz) < 16 || T.pond(cx, cz) < 1.3;
    if (road > 13 && (wet > 14 || wet < -12) && !lines.length && !lawn && !brook) return out;
    const near = boxes.filter(b => hypot(b[0] - cx, b[1] - cz) < b[2] + 7);
    for (let n = 0; n < (lawn ? TRIES * 3 : TRIES); n++) {
      const x = x0 + TILE * hash(i, j, n * 7), z = z0 + TILE * hash(i, j, n * 7 + 1), r1 = hash(i, j, n * 7 + 2), r2 = hash(i, j, n * 7 + 3), r3 = hash(i, j, n * 7 + 4), a = ground.colour(x, z, colour), y = T.height(x, z), d = T.roadAll(x, z), w = T.wetland(x, z), bank = w < 10 && y > .5;
      let way = 0; for (const [l, inner, outer] of lines) { const v = along(l, x, z); if (v < inner) { way = -1; break; } if (v < outer) way = 1; }
      const kind = n % 3 === 2 ? 1 : 0; let k = 0, tall = 1;
      if (kind) k = bank && y < 1.7 ? .75 : d > 2.1 && d < 4.8 ? .34 : way > 0 ? .22 : lawn ? .10 : brook && a < .6 ? .3 : 0;
      else if (way >= 0 && a > .10) { if (d < 6.5) k = .72 * (a < .92 || d < 5.4); if (way > 0) k = .62; if (lawn && hypot(x - LAWNS[0][0], z - LAWNS[0][1]) < LAWNS[0][2]) k = .9; }
      if (!kind && bank && y > 1.16 && y < 1.75 && w > -2.6) { k = .60; tall = 1.7; }
      if (way < 0 && !kind || r1 > k || taken(near, x, z, .15)) continue;
      T.normal(x, z, at); const lean = .5;
      if (kind) { const s = bank ? .05 + .17 * r2 * r2 : .03 + .09 * r2 * r2; e.set(r3 * .5, r2 * 40, r1 * .5); q.setFromEuler(e); size.set(s * (1 + r3 * .5), s, s); colour.copy(rock[0]).lerp(rock[1], r3).multiplyScalar(bank && y < 1.14 ? .58 : 1); }
      else { const s = (.15 + .20 * r2) * (lawn ? 1.6 : tall); e.set(at.z * lean, r3 * 40, -at.x * lean); q.setFromEuler(e); size.set(s * 1.15, s, s * 1.15); colour.lerp(fresh, .35 + .65 * (1 - a)).lerp(dry, .30 * r3 * r3); }
      m4.compose(at.set(x, y - (kind ? size.y * .15 : .012), z), q, size);
      out[kind].push(m4.toArray(), [colour.r, colour.g, colour.b]);
    }
    return out;
  }
  let lx = 1e9, lz = 1e9, pending = true, asked = 0;
  return {
    meshes,
    update(camera, detail) {
      const { x, y, z } = camera.position, reach = REACH * min(1.35, max(.6, detail)), lift = y - T.height(x, z), off = lift > 16 || hypot(x - kit.TX, z - kit.TZ) < kit.R + 14;
      shared.scReach.value = reach; shared.scClock.value = performance.now() / 1000;
      if (off) { for (const m of meshes) m.visible = false; lx = 1e9; return; }
      if (--asked < 0) { asked = 60; if (learn()) pending = true; }
      const moved = hypot(x - lx, z - lz) > 3;
      if (!moved && !pending) return;
      lx = x; lz = z; pending = false;
      // 每幀最多算三塊；剛到新地點時由近至遠補上
      const want = [], r = Math.ceil(reach / TILE), ci = floor(x / TILE), cj = floor(z / TILE);
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) { const d = hypot((i + .5) * TILE - x, (j + .5) * TILE - z); if (d < reach + 5) want.push([d, i, j]); }
      want.sort((a, b) => a[0] - b[0]);
      let made = 0; const count = [0, 0];
      for (const [, i, j] of want) {
        const id = i + '/' + j; let t = tiles.get(id);
        if (!t) { if (made >= 3) { pending = true; continue; } made++; tiles.set(id, t = fill(i, j)); }
        t.forEach((list, k) => { for (let n = 0; n < list.length && count[k] < ROOM[k]; n += 2) { meshes[k].instanceMatrix.array.set(list[n], count[k] * 16); meshes[k].instanceColor.array.set(list[n + 1], count[k] * 3); count[k]++; } });
      }
      if (tiles.size > 500) for (const id of [...tiles.keys()].slice(0, 200)) tiles.delete(id);
      meshes.forEach((m, k) => { m.count = count[k]; m.visible = count[k] > 0; for (const b of [m.instanceMatrix, m.instanceColor]) { b.clearUpdateRanges(); b.addUpdateRange(0, count[k] * b.itemSize); b.needsUpdate = true; } });
    },
  };
}
