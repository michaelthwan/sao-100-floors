// 遠處的樹林。每格 192 公尺，三種精細度：逐棵的簡單樹、連成一片的樹冠、更遠的粗樹冠。全部一次繪製。
// 樹冠的頂點取自實際的樹，因此和近處的樹位置相同。交界以網點漸變。
import * as THREE from 'three';
import { noise } from '../../shared/plants/forest-plan.js';
import { REACH, FADE, farShape } from '../../shared/plants/forest-shapes.js';

const { floor, hypot, min, max, sin, cos, sqrt } = Math, TILE = 192, STEP = 12;
export const MID = 470, WIDE = 740;   // 簡單樹、細樹冠的最遠距離
const HIGH = { broad:12.6, birch:10.4, spruce:15, lone:13.4 }, clamp = v => min(1, max(0, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const TRUNK = { broad:.5, birch:.28, lone:1 };
const TONE = { broad:['#2d6232', '#5f9f40'], birch:['#4f8037', '#92b94c'], spruce:['#1f5240', '#4b8557'], lone:['#2f6b32', '#66a53c'] };
for (const k in TONE) TONE[k] = TONE[k].map(h => new THREE.Color(h));

function pack() {
  const pos = [], nor = [], col = [], part = [], index = [];
  return {
    index, get count() { return part.length; },
    // 顏色存平方根，暗部才有足夠級數
    point(x, y, z, a, b, c, r, g, l, p) { pos.push(x, y, z); nor.push(a * 127, b * 127, c * 127, 0); col.push(255 * sqrt(clamp(r)), 255 * sqrt(clamp(g)), 255 * sqrt(clamp(l)), 255); part.push(p); return part.length - 1; },
    finish() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(nor), 4, true));
      g.setAttribute('shade', new THREE.BufferAttribute(new Uint8Array(col), 4, true)); g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1)); g.setIndex(index);
      return g;
    },
  };
}

function skin(eye, scale) {
  const m = new THREE.MeshLambertMaterial(), uniforms = { woodEye:eye, woodDetail:scale };
  const F = v => v.toFixed(1), fade = (a, b = a) => `smoothstep(${F(a * (1 - FADE))},${F(b)},far)`;
  // part：0 簡單樹，1 細樹冠，2 粗樹冠，3 獨立的樹，4 遠處抽走的樹，5 只在最遠處出現的樹
  const window = `
    float far=distance(position,woodEye)/woodDetail;
    leafIn=part<.5?${fade(REACH)}:part<1.5||part>2.5&&part<4.5?${fade(MID)}:${fade(WIDE)};
    leafOut=part<.5?${fade(MID)}:part>.5&&part<1.5||part>3.5&&part<4.5?${fade(WIDE)}:0.;`;
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'attribute vec4 shade; attribute float part; uniform vec3 woodEye; uniform float woodDetail; varying vec3 leafTone,leafAt; varying float leafIn,leafOut,leafSheet;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${window}\n leafTone=shade.rgb*shade.rgb; leafAt=position; leafSheet=part>.5&&part<2.5?1.:0.;`);
    shader.fragmentShader = `varying vec3 leafTone,leafAt; varying float leafIn,leafOut,leafSheet; float leafDeep=1.;
      vec2 leafHash(vec2 p){vec3 q=fract(vec3(mod(p,509.).xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
      // 樹冠之間的縫。傳回到最近樹心的方向和距離
      vec3 leafCell(vec2 p){vec2 i=floor(p),f=fract(p),near=vec2(0.);float best=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),d=o+.15+.7*leafHash(i+o)-f;float l=dot(d,d);if(l<best){best=l;near=d;}}return vec3(near,sqrt(best));}
      ` + shader.fragmentShader
      .replace('#include <map_fragment>', `
        float leafDot=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));
        if(leafDot<leafOut||leafDot>=leafIn&&leafIn<1.) discard;
        diffuseColor.rgb=leafTone;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if(leafSheet>.5){
          vec3 cell=leafCell(leafAt.xz/6.2); float seen=1.-smoothstep(1.6,5.5,length(fwidth(leafAt.xz)));
          diffuseColor.rgb*=mix(.86,1.16-.72*smoothstep(.22,.72,cell.z),seen);
          normal=normalize(normal-seen*.85*(viewMatrix*vec4(cell.x,0.,cell.y,0.)).xyz);
        } else {
          // 樹冠上的葉團
          vec2 at=leafAt.xz+leafAt.y*vec2(.83,-.61); vec3 cell=leafCell(at/2.1); float seen=1.-smoothstep(.5,1.7,length(fwidth(at)));
          diffuseColor.rgb*=mix(.94,1.2-.62*smoothstep(.2,.75,cell.z),seen);
          normal=normalize(normal-seen*.5*(viewMatrix*vec4(cell.x,0.,cell.y,0.)).xyz);
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        reflectedLight.indirectDiffuse+=(directionalLights[0].color*vec3(.075,.10,.045)+reflectedLight.indirectDiffuse*.25)*BRDF_Lambert(diffuseColor.rgb)*2.2;
        #endif`);
  };
  m.customProgramCacheKey = () => 'floor1_1-forest-far';
  // 近處的樹自行投影，這裡只由遠處的部分投影
  const depth = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking });
  depth.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'attribute float part; uniform vec3 woodEye; uniform float woodDetail;\n' + shader.vertexShader.replace('#include <project_vertex>', `float leafIn,leafOut; ${window}\n #include <project_vertex>\n if(leafIn<.5||leafOut>=.5) gl_Position=vec4(2.,2.,2.,1.);`);
  };
  depth.customProgramCacheKey = () => 'floor1_1-forest-far-shadow';
  return { material:m, depth };
}

export async function buildFar(kit, plan, eye, scale) {
  const trees = plan.items.filter(o => o.far), tiles = new Map(), shapes = new Map(), rest = () => new Promise(r => setTimeout(r));
  // 四周夠密的樹才併入樹冠
  for (const o of trees) {
    let n = 0; plan.near(o.x, o.z, 15, (q, d) => { if (q.far && d < 15 && d > 0) n++; return false; });
    o.lonely = n < 5 || !HIGH[o.kind];
    const k = floor(o.x / TILE) + '/' + floor(o.z / TILE); if (!tiles.has(k)) tiles.set(k, { i:floor(o.x / TILE), j:floor(o.z / TILE), list:[] }); tiles.get(k).list.push(o);
  }
  // 樹冠的共用頂點。每點移到附近最高的樹頂，沒有樹時落到地面
  const spots = new Map(), c = new THREE.Color();
  function spot(i, j, step) {
    const k = step * 1e8 + (i + 2000) * 4096 + j + 2000; let s = spots.get(k); if (s) return s;
    const x = i * step, z = j * step, r = step * .95; let best = null, lead = -1e9, sum = 0;
    plan.near(x, z, r, (o, d) => { if (o.far && !o.lonely && d < r) { sum++; const h = o.y + HIGH[o.kind] * o.scale * o.tall - d * .7; if (h > lead) { lead = h; best = o; } } return false; });
    if (best) { const d = hypot(best.x - x, best.z - z), pull = min(1, step * .42 / max(d, .01)); s = { x:x + (best.x - x) * pull, z:z + (best.z - z) * pull, y:best.y + HIGH[best.kind] * best.scale * best.tall * (.93 - .2 * clamp(d / step - .42)) - (step === STEP && z > -390 ? 3.2 * best.scale : 0), kind:best.kind, tone:best.tone, full:true }; }
    else {
      // 林邊的裙腳移近樹林，邊緣才會陡直而沒有鋸齒
      let u = 0, v = 0, n = 0; plan.near(x, z, step * 1.9, (o, d) => { if (o.far && !o.lonely && d < step * 1.9) { u += o.x - x; v += o.z - z; n++; } return false; });
      const l = hypot(u, v), k = n && l > .1 ? step * .55 / l : 0, X = x + u * k, Z = z + v * k; s = { x:X, z:Z, y:kit.height(X, Z) - .5, full:false };
    }
    spots.set(k, s); return s;
  }
  function sheet(tile, step, part) {
    const b = pack(), n = TILE / step, ids = new Map(), i0 = tile.i * n, j0 = tile.j * n, a = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
    const vertex = (i, j) => {
      const k = i * 100 + j; if (ids.has(k)) return ids.get(k);
      const s = spot(i0 + i, j0 + j, step), l = spot(i0 + i - 1, j0 + j, step), r = spot(i0 + i + 1, j0 + j, step), t = spot(i0 + i, j0 + j - 1, step), d = spot(i0 + i, j0 + j + 1, step);
      a.crossVectors(u.set(d.x - t.x, d.y - t.y, d.z - t.z), v.set(r.x - l.x, r.y - l.y, r.z - l.z)).normalize(); a.y += .25; a.normalize();
      if (s.full) { const around = (l.y + r.y + t.y + d.y) / 4, lift = clamp(.5 + (s.y - around) / 9), g = noise(s.x / 70, s.z / 70 + 3); c.copy(TONE[s.kind][0]).lerp(TONE[s.kind][1], clamp(.12 + .55 * lift + .35 * (s.tone - .5) + .3 * (g - .5) + (s.z > -390 ? .3 : 0))).multiplyScalar(s.z > -390 ? .92 : .78); }
      else c.set('#2b4a2a').multiplyScalar(.6);
      const id = b.point(s.x, s.y, s.z, a.x, a.y, a.z, c.r, c.g, c.b, part); ids.set(k, id); return id;
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]], full = q.map(([e, f]) => spot(i0 + e, j0 + f, step).full), count = full.filter(Boolean).length;
      if (!count) continue;
      const w = q.map(([e, f]) => vertex(e, f));
      // 只有一角有樹時只補一個三角形，林邊才圓順
      if (count === 1) { const e = full.indexOf(true); b.index.push(w[(e + 3) % 4], w[e], w[(e + 1) % 4]); continue; }
      // 對角線連向較高的一對，樹頂才不會被切平
      if (full[0] && full[2] || !(full[1] && full[3])) b.index.push(w[0], w[1], w[2], w[0], w[2], w[3]); else b.index.push(w[0], w[1], w[3], w[1], w[2], w[3]);
    }
    return b;
  }
  const turn = new THREE.Vector3();
  function plant(b, o, part, level = 5, stem = true) {
    const key = o.kind + '/' + o.form + '/' + level; if (!shapes.has(key)) shapes.set(key, farShape(o.kind, o.form, level));
    const g = shapes.get(key), p = g.attributes.position, n = g.attributes.normal, t = g.attributes.color, base = b.count, C = cos(o.turn), S = sin(o.turn), r = .84 + .24 * o.tone, gr = .98 + .12 * (o.tone * 3 % 1), bl = .84 + .3 * (1 - o.tone), wide = o.scale * o.wide, high = o.scale * o.tall;
    for (let i = 0; i < p.count; i++) {
      // 每棵樹冠的凹凸不同，遠看才不像圓球
      const own = o.tone * 97 + i * 2.7, k = o.kind === 'spruce' ? 1 + .16 * sin(own) : 1 + .24 * sin(own) + .08 * sin(own * 2.3), x = p.getX(i) * wide * k, z = p.getZ(i) * wide * k, a = n.getX(i), e = n.getZ(i);
      turn.set(o.x + x * C + z * S, o.y + p.getY(i) * high, o.z - x * S + z * C);
      b.point(turn.x, turn.y, turn.z, a * C + e * S, n.getY(i), -a * S + e * C, t.getX(i) * r, t.getY(i) * gr, t.getZ(i) * bl, part);
    }
    for (let i = 0; i < g.index.count; i++) b.index.push(base + g.index.getX(i));
    // 獨立的闊葉樹補上樹幹，遠看才不會浮起
    if (stem && level === 5 && part > 2 && TRUNK[o.kind]) for (let i = 0; i < 2; i++) {
      const a = o.turn + i * 1.57, r2 = TRUNK[o.kind] * o.scale, dx = cos(a) * r2, dz = sin(a) * r2, top = HIGH[o.kind] * high * .5, q = [[-1, -.5], [1, -.5], [1, top], [-1, top]].map(([s, y]) => b.point(o.x + s * dx, o.y + y, o.z + s * dz, 0, 1, 0, .11, .085, .055, part));
      b.index.push(q[0], q[1], q[2], q[0], q[2], q[3], q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  // 樹冠可能伸入沒有樹的相鄰格
  for (const t of [...tiles.values()]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (t.i + a) + '/' + (t.j + b); if (!tiles.has(k)) tiles.set(k, { i:t.i + a, j:t.j + b, list:[] }); }
  const made = []; let vertices = 0, indices = 0, step = 0;
  for (const t of tiles.values()) {
    // 南半的樹叢小而分散：中遠處仍逐棵畫三分之二，最遠處在較低的樹冠上留五分之一的樹，輪廓才不像土丘
    const south = t.j * TILE > -390, mid = pack(), wide = south ? pack() : sheet(t, STEP, 1), far = sheet(t, south ? STEP : STEP * 2, 2);
    t.list.forEach((o, i) => { plant(mid, o, 0, o.lonely ? 4 : 5); if (o.lonely) { const keep = o.kind === 'lone' || i % 3 === 0; plant(wide, o, keep ? 3 : 4); if (keep) plant(far, o, 3); } else if (south) { if (i % 3) plant(wide, o, 4, 5, i % 3 === 1); if (i % 5 === 0) plant(far, o, 5, 5, false); } });
    t.levels = [mid, wide, far].map(b => b.index.length ? b.finish() : null);
    if (!t.levels.some(Boolean)) continue;
    const box = new THREE.Box3(); for (const g of t.levels) if (g) { g.computeBoundingBox(); box.union(g.boundingBox); vertices += g.attributes.position.count; indices += g.index.count; }
    t.box = box; made.push(t);
    if (++step % 12 === 0) await rest();
  }
  const { material, depth } = skin(eye, scale), mesh = new THREE.BatchedMesh(made.length * 3, vertices, indices, material);
  mesh.name = 'forest-far'; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = depth; mesh.sortObjects = false;
  for (const t of made) t.ids = t.levels.map(g => { if (!g) return -1; const id = mesh.addInstance(mesh.addGeometry(g)); mesh.setVisibleAt(id, false); g.dispose(); return id; });
  for (const t of made) { t.levels = null; t.on = [false, false, false]; }
  const show = (t, l, on) => { if (t.ids[l] >= 0 && t.on[l] !== on) { t.on[l] = on; mesh.setVisibleAt(t.ids[l], on); } };
  return {
    mesh, tiles:made,
    update(p, m) {
      // 在地壘以北的低處，南半的樹全被地壘擋住，做法同 main.js 隱藏城鎮
      const behind = p.z < -390 && p.y < 34;
      for (const t of made) {
        if (behind && t.j * TILE > -390) { show(t, 0, false); show(t, 1, false); show(t, 2, false); continue; }
        const b = t.box, dx = max(b.min.x - p.x, 0, p.x - b.max.x), dy = max(b.min.y - p.y, 0, p.y - b.max.y), dz = max(b.min.z - p.z, 0, p.z - b.max.z), near = hypot(dx, dy, dz) / m;
        const far = hypot(max(p.x - b.min.x, b.max.x - p.x), max(p.y - b.min.y, b.max.y - p.y), max(p.z - b.min.z, b.max.z - p.z)) / m, first = 1 - FADE;
        show(t, 0, near < MID && far > REACH * first); show(t, 1, near < WIDE && far > MID * first); show(t, 2, far > WIDE * first);
      }
    },
  };
}
