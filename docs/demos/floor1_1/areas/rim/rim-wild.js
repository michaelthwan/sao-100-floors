// 外緣的岩石、雲杉、灌木和草叢。樹形和灌木沿用西北樹林，全部收進一個 BatchedMesh，一次繪製。
import * as THREE from 'three';
import { leafMaterial, foliageLight } from '../../../floor-001/vegetation/leaves.js';
import { KINDS } from '../../shared/plants/woods-shapes.js';

const { sin, cos, PI, hypot, min, max, abs, sqrt } = Math, TAU = PI * 2, GOLD = 2.39996;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = v => min(1, max(0, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const wave = (x, y, z) => sin(x * 1.7 + z * 2.3) * .5 + sin(y * 2.9 - x * 2.1 + 1.3) * .3 + sin(z * 4.7 + y * 3.1 + x * 3.7) * .2;
const STONE = ['#8d877b', '#a69e8e', '#bfb5a0'].map(c => new THREE.Color(c)), MOSS = new THREE.Color('#6f8f3c');
export const ROCK_V = .99;          // uv.y 高於 .985 的是岩石，著色器據此畫石面

function sink() {
  const pos = [], nor = [], col = [], uv = [], index = [];
  return { index, point(p, n, c, u, v) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); col.push(c.r, c.g, c.b); uv.push(u, v); return pos.length / 3 - 1; },
    finish() { const g = new THREE.BufferGeometry(); for (const [k, d, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, n)); g.setIndex(index); return g; } };
}

// 一塊岩石：球面以多個平面切出稜角，再加細微起伏。size 為三軸半徑，foot 為地面的局部高度，只用來算根部的暗位
const spheres = new Map();
function stone(b, at, size, turn, form, detail, foot = 0) {
  if (!spheres.has(detail)) {
    const raw = new THREE.IcosahedronGeometry(1, detail).attributes.position, pts = [], faces = [], seen = new Map();
    for (let i = 0; i < raw.count; i++) { const p = V().fromBufferAttribute(raw, i).normalize(), k = [p.x, p.y, p.z].map(v => Math.round(v * 4000)).join(); if (!seen.has(k)) { seen.set(k, pts.length); pts.push(p); } faces.push(seen.get(k)); }
    spheres.set(detail, { pts, faces });
  }
  const { pts, faces } = spheres.get(detail), planes = Array.from({ length:11 }, (_, i) => { const y = 1 - 2 * (i + .5) / 11, a = i * GOLD + form * 1.9, l = sqrt(1 - y * y); return [V(l * cos(a), y, l * sin(a)), .66 + .17 * sin(i * 4.7 + form * 3)]; });
  const c = new THREE.Color(), ct = cos(turn), st = sin(turn);
  const place = pts.map(q => {
    const p = q.clone(); let k = 1; for (const [d, far] of planes) { const e = d.dot(p); if (e > .01) k = min(k, far / e); }
    p.multiplyScalar(k * .93 + .07 + (detail > 1 ? .022 * wave(p.x * 4, p.y * 4 + form, p.z * 4) : 0)).multiply(size);
    return p.set(p.x * ct + p.z * st + at.x, p.y + at.y, p.z * ct - p.x * st + at.z);
  });
  const normal = place.map(() => V()), u = V(), v = V();
  for (let i = 0; i < faces.length; i += 3) { const [p, q, r] = [faces[i], faces[i + 1], faces[i + 2]]; u.subVectors(place[q], place[p]); v.subVectors(place[r], place[p]); u.cross(v); normal[p].add(u); normal[q].add(u); normal[r].add(u); }
  const base = place.map((p, i) => {
    const n = normal[i].normalize(), w = wave(p.x * 1.6 + form, p.y * 1.9, p.z * 1.6);
    c.copy(STONE[1]).lerp(STONE[w > 0 ? 2 : 0], min(1, abs(w) * 1.2));
    c.lerp(MOSS, .85 * smooth(.5, .92, n.y + .26 * wave(p.x * 2.6, p.y * 2, p.z * 2.7 + form)));
    c.multiplyScalar(.45 + .55 * smooth(foot - .05, foot + .7, p.y));
    return b.point(p, n, c, .02, ROCK_V);
  });
  for (const f of faces) b.index.push(base[f]);
}
const DETAIL = [[5, 3, 1, 0], [3, 2, 1, 0]];     // [大石, 小石] 各級的細分
const put = (b, big, l, x, y, z, sx, sy, sz, form, foot) => stone(b, V(x, y, z), V(sx, sy, sz), form * 2.4, form, DETAIL[big ? 0 : 1][l], foot);
const roll = seed => { let s = seed; return (a, b) => { s = (s * 16807 + 11) % 2147483647; return a + (b - a) * (s / 2147483647); }; };

// 一段連續的岩牆，長 L，沿 X。大石互相嵌入，前後用小石收邊
const wall = (L, form) => l => {
  const b = sink(), r = roll(911 + form * 77);
  for (let x = -L / 2, i = 0; x < L / 2 - .3; i++) {
    const w = r(2, 3.5), h = r(1.35, 1.95) * (i % 3 === form ? 1.35 : 1), z = r(-.15, .35), d = r(1.05, 1.5), s1 = r(0, 9), s2 = r(0, 9), a = r(-.4, .4), e = r(.35, .75), f = r(.3, .6), q = r(-.2, .2);
    put(b, 1, l, x + w / 2, h * .28, z, w * .86, h * .96, d * 1.1, form * 5 + i, 0);
    if (l < 3) put(b, 0, l, x + w * .5 + a, e * .15, -d - e * .3, e * 1.25, e * .8, e, form * 3 + i * 2 + 1, 0);
    if (l < 2) put(b, 0, l, x + w * .95, f * .1, -d - .1 + q, f * 1.1, f * .8, f, s1, 0);
    if (i % 2 === 0 && l < 3) put(b, 1, l, x + w * .95, h * .2, 1.45, w * .5, h * .7, 1.1, s2, 0);
    x += w * .80;
  }
  return b.finish();
};
// 河口的石堤，長 7 公尺，沿 X
const levee = form => l => {
  const b = sink(), r = roll(431 + form * 91);
  for (let i = 0; i < 4; i++) {
    const x = -2.8 + i * 1.95;
    for (const [z, y, h, d] of [[-3.2, .35, 1.35, 1.35], [-.9, .6, 1.9, 1.8], [1.9, .15, 1.5, 1.8]]) put(b, 1, l, x + r(-.4, .4), y, z + r(-.4, .4), r(1.35, 1.75), h * r(.85, 1.1), d * r(.85, 1.1), i * 3 + form + z, -.2);
    if (i % 2 && l < 3) put(b, 0, l, x, .1, 3.7, r(.7, 1.1), r(.5, .8), r(.7, 1), i + form * 4, -.2);
  }
  return b.finish();
};
// 單塊大石，旁邊有碎石
const boulder = form => l => {
  const b = sink(), [x, y, z] = [[1.15, .8, .95], [.95, .95, 1.05], [1.35, .6, 1]][form];
  put(b, 1, l, 0, y * .22, 0, x, y, z, form * 2 + .5, 0);
  if (l < 2) { put(b, 0, l, x * 1.05, .06, .35, .42, .30, .38, form + 4, 0); put(b, 0, l, x * .7, .02, -.85, .26, .2, .24, form + 7, 0); }
  return b.finish();
};
// 草叢：彎的長葉
const tuft = form => l => {
  const b = sink(), r = roll(77 + form * 13), n = [46, 20][l], dark = new THREE.Color('#5d8f3a'), pale = new THREE.Color('#c3dc6c'), c = new THREE.Color(), up = V(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const a = r(0, TAU), far = .5 * sqrt(r(0, 1)), h = r(.28, .62) * (1.1 - far * .7), lean = r(.10, .30), w = [.022, .045][l], q = r(0, TAU), x = far * cos(a), z = far * sin(a), sx = cos(q) * w, sz = sin(q) * w, tone = r(.35, 1);
    const N = up.clone().add(V(cos(a) * .3, 0, sin(a) * .3)).normalize(), P = (t, s) => { c.copy(dark).lerp(pale, t * tone).multiplyScalar(.7 + .3 * t); return b.point(V(x + cos(a) * lean * t * t + sx * s, -.05 + h * t, z + sin(a) * lean * t * t + sz * s), N, c, .02, .965); };
    const p = [P(0, -1), P(0, 1), P(.55, -.8), P(.55, .8), P(1, 0)];
    b.index.push(p[0], p[1], p[3], p[0], p[3], p[2], p[2], p[3], p[4]);
  }
  return b.finish();
};

const wood = (kind, form) => l => { const g = KINDS[kind].make(form, l).finish(0, 1); g.deleteAttribute('span'); return g; };
const many = (n, f) => Array.from({ length:n }, (_, i) => f(i));

export function createWild(kit, span) {
  // 各級的 [造型級別, 最遠距離]
  const TREE = [[1, 42], [2, 90], [3, 180], [4, 330], [5, 620]], kinds = {
    wall:{ far:[[0, 13], [1, 40], [2, 120], [3, 400]], forms:many(3, i => wall(span, i)) }, levee:{ far:[[0, 16], [1, 45], [2, 130], [3, 440]], forms:many(2, levee) },
    boulder:{ far:[[0, 12], [1, 36], [2, 110], [3, 240]], forms:many(3, boulder) }, tuft:{ far:[[0, 14], [1, 46]], forms:many(2, tuft) },
    spruce:{ far:TREE, forms:[wood('spruce', 0)] }, bush:{ far:[[0, 11], [1, 48], [2, 210]], forms:many(2, i => wood('bush', i)) }, fern:{ far:[[0, 12], [1, 44]], forms:many(2, i => wood('fern', i)) },
  };
  const items = [], E = new THREE.Euler(), Q = new THREE.Quaternion();
  return {
    items,
    put(kind, form, x, y, z, turn, { size = 1, high = 1, lean = 0, tint = [1, 1, 1] } = {}) {
      items.push({ kind, form:form % kinds[kind].forms.length, x, y, z, tint, level:-1, m:new THREE.Matrix4().compose(V(x, y, z), Q.setFromEuler(E.set(lean, turn, 0, 'YXZ')), V(size, size * high, size)) });
    },
    async finish(rest) {
      const geos = new Map(); let nv = 0, ni = 0;
      for (const [k, { far, forms }] of Object.entries(kinds)) for (let f = 0; f < forms.length; f++) { for (const [l] of far) { const g = forms[f](l); geos.set(`${k}/${f}/${l}`, g); nv += g.attributes.position.count; ni += g.index.count; } await rest(); }
      const clock = { value:0 }, m = new THREE.MeshLambertMaterial({ map:leafMaterial(false).map, vertexColors:true, side:THREE.DoubleSide, alphaTest:.4 }); m.map.anisotropy = 4;
      m.onBeforeCompile = s => {
        foliageLight(s, true); s.uniforms.wildClock = clock; s.uniforms.wildDay = kit.daylight;
        s.vertexShader = 'uniform float wildClock; varying vec3 wildAt;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          wildAt=(batchingMatrix*vec4(position,1.)).xyz;
          if(uv.x>.06||(uv.y<.968&&uv.y>.96)){ float own=batchingMatrix[3].x*.7+batchingMatrix[3].z*.4; transformed+=(.015+.012*abs(position.y))*step(.02,position.y)*vec3(sin(wildClock*1.4+own+position.y),0.,cos(wildClock*1.1+own+position.x)); }`);
        s.fragmentShader = `uniform vec3 wildDay; varying vec3 wildAt;
          float wildHash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          // 平滑雜訊和它的斜率，近看也不出現方格
          vec4 wildNoise(vec3 x){
            vec3 p=floor(x), w=fract(x), u=w*w*w*(w*(w*6.-15.)+10.), du=30.*w*w*(w*(w-2.)+1.);
            float a=wildHash(p), b=wildHash(p+vec3(1,0,0)), c=wildHash(p+vec3(0,1,0)), d=wildHash(p+vec3(1,1,0)), e=wildHash(p+vec3(0,0,1)), f=wildHash(p+vec3(1,0,1)), g=wildHash(p+vec3(0,1,1)), h=wildHash(p+vec3(1));
            float k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+g,k6=a-b-e+f,k7=-a+b+c-d+e-f-g+h;
            return vec4(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z, du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y));
          }
        ` + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n if(vMapUv.x>.06) diffuseColor.a*=1.+.9*smoothstep(12.,110.,length(vViewPosition));')
          .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          if(vMapUv.x>.028) normal=normalize(vNormal);
          if(vMapUv.y>.985&&vMapUv.x<.03){
            float eye=length(vViewPosition), near=1.-smoothstep(14.,42.,eye), mid=1.-smoothstep(60.,190.,eye);
            if(mid>0.){
              vec4 a=wildNoise(wildAt*vec3(1.5,3.1,1.5)), b=near>0.?wildNoise(wildAt*vec3(5.3,8.7,5.3)+7.):vec4(.5,0.,0.,0.), c=near>0.?wildNoise(wildAt*23.):vec4(.5,0.,0.,0.);
              float cut=1.-smoothstep(.0,.07,abs(b.x*.35+a.x*.65-.47));
              diffuseColor.rgb*=1.+mid*(.55*(a.x-.5)+near*(.36*(b.x-.5)+.28*(c.x-.5)-.13*cut));
              vec3 slope=a.yzw*vec3(1.5,3.1,1.5)*.055+near*(b.yzw*vec3(5.3,8.7,5.3)*.022+c.yzw*23.*.0045);
              normal=normalize(normal-mid*(viewMatrix*vec4(slope,0.)).xyz);
            }
          }`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          // 背光面補上天空和草原的反射光
          totalEmissiveRadiance+=diffuseColor.rgb*wildDay*(vMapUv.x>.06?.20+.16*max(0.,vMapUv.y):.10);`);
      };
      m.customProgramCacheKey = () => 'rim-wild';
      const mesh = new THREE.BatchedMesh(items.length, nv, ni, m), ids = new Map(), one = new THREE.Color(), triangles = {};
      for (const [k, g] of geos) { ids.set(k, mesh.addGeometry(g)); triangles[k] = g.index.count / 3; g.dispose(); }
      mesh.name = 'rim-wild'; mesh.castShadow = mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
      for (const o of items) { const { far } = kinds[o.kind]; o.far = far.map(f => f[1]); o.ids = far.map(([l]) => ids.get(`${o.kind}/${o.form}/${l}`)); o.id = mesh.addInstance(o.ids.at(-1)); mesh.setMatrixAt(o.id, o.m); mesh.setColorAt(o.id, one.setRGB(...o.tint)); mesh.setVisibleAt(o.id, false); }
      const seen = V(1e9); let scale = 0;
      return { mesh, triangles, update(elapsed, camera) {
        const p = camera.position, k = kit.detail.value * (kit.phone ? .7 : 1); clock.value = elapsed;
        if (k === scale && p.distanceToSquared(seen) < 3) return;
        scale = k; seen.copy(p); let shown = 0;
        for (const o of items) {
          const d = hypot(o.x - p.x, o.y - p.y, o.z - p.z) / k, n = o.far.length; let l = 0;
          while (l < n && d > o.far[l] * (o.level > l || o.level < 0 ? .97 : 1)) l++;
          if (l < n) shown++;
          if (l === o.level) continue;
          if (l < n) mesh.setGeometryIdAt(o.id, o.ids[l]);
          mesh.setVisibleAt(o.id, l < n); o.level = l;
        }
        mesh.visible = shown > 0;
      } };
    },
  };
}
