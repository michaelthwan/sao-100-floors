// 路旁景物的零件工具和材質。全部零件共用一個頂點上色的材質，收進一個 BatchedMesh。
// traits = 表面（0 布、1 木、2 石、3 葉）、青苔、發光、擺動。發光小於 1 只在入夜後亮，大於 1 的部分白天也微亮。
import * as THREE from 'three';

const { sin, cos, PI, abs, min, max, hypot } = Math, TAU = PI * 2;
export const C = {
  stone:'#c9c0ac', stoneWarm:'#d6c7a6', stoneDark:'#8f8a7e', core:'#9a9384', wood:'#b58c62', woodPale:'#cfae7f', woodDark:'#856547', board:'#5f4530', bark:'#8a7058', cut:'#dcbc8c',
  iron:'#3b434b', brass:'#c79a4b', canvas:'#e9dcbd', red:'#a8483a', blue:'#3f6fa8', straw:'#d9b863', strawDark:'#b8924a', rope:'#b99c6c', leaf:'#5f9440', leafDark:'#41752f', cream:'#f4ead0', ash:'#3a3532', glow:'#ffd08a',
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3();

// fine 為近看的版本。粗版用同樣的位置，只換成簡單的形狀，切換時輪廓不變
export function builder(kit, seed, fine = 0) {
  const random = kit.randomizer(seed), cut = kit.stoneCutter(seed), list = [], tone = new THREE.Color();
  const spread = (a, b) => a + (b - a) * random();
  let base = null;
  function add(geometry, hex, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, surf = 0, moss = 0, glow = 0, sway = 0, tint = 1, up = 0 } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, n = g.attributes.position.count;
    g.applyMatrix4(M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(1, 1, 1)));
    if (base) g.applyMatrix4(base);
    const p = g.attributes.position, q = g.attributes.normal, colour = new Float32Array(n * 3), traits = new Float32Array(n * 4);
    tone.set(hex);
    for (let i = 0; i < n; i++) {
      colour[i * 3] = tone.r * tint; colour[i * 3 + 1] = tone.g * tint; colour[i * 3 + 2] = tone.b * tint;
      traits[i * 4] = surf; traits[i * 4 + 1] = moss; traits[i * 4 + 2] = glow; traits[i * 4 + 3] = typeof sway === 'function' ? sway(p.getX(i), p.getY(i), p.getZ(i)) : sway;
      if (up) { V.fromBufferAttribute(q, i); V.lerp(P.set(0, 1, 0), up).normalize(); q.setXYZ(i, V.x, V.y, V.z); }
    }
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    list.push([p.array, q.array, g.attributes.uv.array, colour, traits]);
  }
  // 木紋沿最長的一邊，uv 以公尺計
  function grain(g) {
    g.computeBoundingBox();
    const s = g.boundingBox.getSize(V), long = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2, p = g.attributes.position, o = random() * 9, w = random() * 20;
    for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; g.attributes.uv.setXY(i, o + v[(long + 1) % 3] + v[(long + 2) % 3], w + v[long]); }
    return g;
  }
  // 手工木料：削角、兩端略有大小
  function beam(hex, x, y, z, w, h, d, more = {}) {
    const small = min(w, h, d), b = small * .14, taper = spread(-.035, .035), skew = spread(-.012, .012);
    let g;
    if (fine && small > .03) {
      // 沿最長邊擠出，截面削角
      const long = w >= h && w >= d ? 0 : h >= d ? 1 : 2, L = [w, h, d][long], u = (long ? w : d) / 2, v = (long === 1 ? d : h) / 2;
      const s = new THREE.Shape([[-u + b, -v], [u - b, -v], [u, -v + b], [u, v - b], [u - b, v], [-u + b, v], [-u, v - b], [-u, -v + b]].map(p => new THREE.Vector2(...p)));
      g = new THREE.ExtrudeGeometry(s, { depth:L, bevelEnabled:false }).translate(0, 0, -L / 2);
      if (long === 0) g.rotateY(PI / 2); else if (long === 1) g.rotateX(-PI / 2);
    } else g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    const p = g.attributes.position, m = max(w, h, d);
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), c = p.getY(i), e = p.getZ(i), along = (m === w ? a : m === h ? c : e) / m, k = 1 + taper * along; p.setXYZ(i, m === w ? a : a * k + skew * along, m === h ? c : c * k + skew * along * 2, m === d ? e : e * k); }
    g.computeVertexNormals();
    add(grain(g), hex, x, y, z, { surf:1, tint:spread(.84, 1.12), ...more });
  }
  // 由 a 到 b 的圓木
  function log(hex, a, b, r0, r1 = r0, more = {}) {
    const dir = V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = dir.length(), sides = fine ? 8 : 4, g = new THREE.CylinderGeometry(r1, r0, L, sides, fine && L > .8 ? 3 : 1), p = g.attributes.position, k = random() * 9;
    if (fine) for (let i = 0; i < p.count; i++) { const h = p.getY(i) / L, t = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .07 * sin(t * 3 + k + h * 4); p.setXYZ(i, p.getX(i) * f + .22 * r0 * sin(h * 5 + k), p.getY(i), p.getZ(i) * f + .18 * r0 * cos(h * 4 + k)); }
    g.computeVertexNormals();
    const o = random() * 9;
    for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, o + g.attributes.uv.getX(i) * r0 * TAU, o + p.getY(i));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    g.applyQuaternion(q);
    add(g, hex, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { surf:1, tint:spread(.88, 1.1), ...more });
  }
  // 粗石：近看為切角石塊，遠看為方塊
  function stone(hex, x, y, z, w, h, d, more = {}) {
    let g;
    if (fine) g = cut(w, h, d);
    else { g = new THREE.BoxGeometry(w, h, d); const uv = g.attributes.uv, u = random() * .4, v = random() * .4; for (let i = 0; i < uv.count; i++) uv.setXY(i, u + uv.getX(i) * .4, v + uv.getY(i) * .09); }
    add(g, hex, x, y, z, { surf:2, moss:.6, tint:spread(.84, 1.12), ...more });
  }
  // 鋪面石：只有頂面和斜邊
  function paver(hex, x, y, z, w, d, more = {}) {
    const b = min(w, d) * .09, u = random(), v = random(), a = [[-w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2]], t = a.map(([i, j]) => [i - Math.sign(i) * b * spread(.8, 1.3), spread(-.008, .008), j - Math.sign(j) * b * spread(.8, 1.3)]), pos = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, p = [a[i][0], -.05, a[i][1]], q = [a[j][0], -.05, a[j][1]]; if (fine) pos.push(...p, ...q, ...t[j], ...p, ...t[j], ...t[i]); }
    pos.push(...t[0], ...t[1], ...t[2], ...t[0], ...t[2], ...t[3]);
    const g = new THREE.BufferGeometry(), uv = [];
    for (let i = 0; i < pos.length; i += 3) uv.push(u + pos[i] * .07, v + pos[i + 2] * .07);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    add(g, hex, x, y, z, { surf:2, moss:.25, tint:spread(.84, 1.1), ...more });
  }
  function turned(hex, profile, sides, x = 0, y = 0, z = 0, more = {}) {
    const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(max(p[0], .001), p[1])), fine ? sides : max(5, sides >> 1)), uv = g.attributes.uv, o = random();
    const r = max(...profile.map(p => p[0])), h = profile[profile.length - 1][1] - profile[0][1];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, o + uv.getX(i) * r * TAU * (more.surf === 1 ? 1 : .3), o + uv.getY(i) * h * (more.surf === 1 ? 1 : .3));
    add(g, hex, x, y, z, more);
  }
  // 三角形和四邊形組成的面，points 為多個四點
  function quads(hex, faces, more = {}) {
    const v = [], uv = [];
    for (const f of faces) for (const i of f.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { v.push(...f[i]); uv.push(f[i][0] * .5, f[i][1] * .5); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    add(g, hex, 0, 0, 0, more);
  }
  // 不規則的石頭
  function rock(hex, x, y, z, w, h, d, more = {}) {
    const g = new THREE.IcosahedronGeometry(.5, fine), p = g.attributes.position, k = random() * 30;
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), f = 1 + .16 * sin(a * 7 + k) * cos(c * 6 + k) + .1 * sin(b * 9 + k * 2); p.setXYZ(i, a * f * w, max(-.38, b * f) * h, c * f * d); }
    g.computeVertexNormals();
    for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, k + p.getX(i) * .3 + p.getZ(i) * .3, k + p.getY(i) * .3);
    add(g, hex, x, y, z, { surf:2, moss:.7, tint:spread(.85, 1.1), ry:random() * TAU, ...more });
  }
  // 一叢葉：中心、範圍、片數、葉長；out 為朝外的方向
  function leaves(hex, x, y, z, rx, ry, rz, count, size, out = [0, 1, 0], more = {}) {
    const n = fine ? count : max(3, Math.round(count * .3)), k = size * (fine ? 1 : 1.75), v = [], c = [];
    for (let i = 0; i < n; i++) {
      const o = [x + spread(-rx, rx), y + spread(-ry, ry), z + spread(-rz, rz)], t = random() * TAU, tilt = spread(.2, .9), L = k * spread(.7, 1.3);
      const side = new THREE.Vector3(...out), a = abs(side.y) > .8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = a.cross(side).normalize(), w = side.clone().cross(u), d = u.multiplyScalar(cos(t)).addScaledVector(w, sin(t)), e = d.clone().cross(side), tip = d.clone().multiplyScalar(L).addScaledVector(side, L * tilt * .7);
      const m = [o[0] + tip.x * .45 + side.x * L * .12, o[1] + tip.y * .45 + side.y * L * .12, o[2] + tip.z * .45 + side.z * L * .12], q = L * .33;
      const l = [m[0] - e.x * q, m[1] - e.y * q, m[2] - e.z * q], r = [m[0] + e.x * q, m[1] + e.y * q, m[2] + e.z * q], end = [o[0] + tip.x, o[1] + tip.y, o[2] + tip.z];
      v.push(...o, ...r, ...end, ...o, ...end, ...l); c.push(...side.toArray(), ...side.toArray(), ...side.toArray(), ...side.toArray(), ...side.toArray(), ...side.toArray());
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c, 3));
    add(g, hex, 0, 0, 0, { surf:3, sway:.012, up:.4, tint:spread(.85, 1.15), ...more });
  }
  // 一段砌石牆，沿 X。top(x) 為牆頂；hole(y0, y1) 傳回不砌的 [a, b]。內芯較窄，封住石縫
  function wall({ x0, x1, y0, z = 0, d, top, hole, course = .42, long = [.55, 1.05], hex = C.stone, core = true, faces }) {
    let y = y0, highest = -1e9;
    for (let x = x0; x <= x1; x += .2) highest = max(highest, top(x));
    for (let row = 0; y < highest; row++) {
      const h = course * spread(.86, 1.16), gap = hole?.(y, y + h), runs = gap ? [[x0, gap[0]], [gap[1], x1]] : [[x0, x1]];
      for (const [a, b] of runs) {
        if (b - a < .12) continue;
        let x = a;
        const cuts = []; { let c = a + (row % 2 ? .5 : 1) * spread(...long); while (c < b - long[0] * .6) { cuts.push(c); c += spread(...long); } cuts.push(b); }
        for (const c of cuts) {
          const mid = (x + c) / 2, w = c - x;
          if (y + h * .45 < top(mid)) {
            // 內芯不高過牆頂
            const lid = min(y + h * 1.02, top(x + .02) - .05, top(c - .02) - .05);
            if (core && lid > y + .05) add(new THREE.BoxGeometry(w - (x === a || c === b ? .05 : -.01), lid - y, d - .16), C.core, mid, (y + lid) / 2, z, { surf:2, moss:.2 });
            for (const [fz, fd] of faces ?? [[z, d]]) stone(hex, mid, y + h / 2, fz + spread(-.025, .025), w - .018, h - .014, fd + spread(-.05, .05), { moss:.55 + .4 * random() });
          }
          x = c;
        }
      }
      y += h;
    }
  }
  // 拱石。圓心 (0, cy)，內半徑 r，厚 t，角度由 a0 到 a1（0 為頂），第 i 塊由 keepIt 決定
  function ring({ cy, r, t, a0, a1, count, z = 0, d, keepIt = () => true, hex = C.stoneWarm }) {
    for (let i = 0; i < count; i++) {
      if (!keepIt(i)) continue;
      const a = a0 + (a1 - a0) * (i + .5) / count, half = (a1 - a0) / count / 2, key = count % 2 && i === count >> 1 ? 1.16 : spread(.97, 1.05), rr = r + t * key / 2;
      const g = fine ? cut(1, 1, 1) : new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position;
      if (!fine) { const uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, .1 + uv.getX(j) * .3, .1 + uv.getY(j) * .09); }
      const dd = d * spread(.98, 1.04);
      for (let j = 0; j < p.count; j++) { const v = r + (p.getY(j) + .5) * t * key; p.setXYZ(j, p.getX(j) * 2 * v * sin(half) * .985, v - rr, p.getZ(j) * dd); }
      g.computeVertexNormals();
      add(g, hex, rr * sin(a), cy + rr * cos(a), z, { rz:-a, surf:2, moss:.5, tint:spread(.88, 1.1) });
    }
  }
  function finish() {
    const g = new THREE.BufferGeometry(), size = [3, 3, 2, 3, 4];
    ['position', 'normal', 'uv', 'color', 'traits'].forEach((name, k) => {
      const all = new Float32Array(list.reduce((n, p) => n + p[k].length, 0));
      let at = 0;
      for (const p of list) { all.set(p[k], at); at += p[k].length; }
      g.setAttribute(name, new THREE.BufferAttribute(all, size[k]));
    });
    return g;
  }
  return { fine, random, spread, add, beam, log, stone, paver, turned, quads, rock, leaves, wall, ring, finish, within(matrix, run) { const was = base; base = matrix; run(); base = was; } };
}

// 石面沿用城鎮的石材掃描圖。由 cutStone 取得同一張貼圖，不另佔顯示記憶體
function sharedStone(kit) {
  const probe = { uniforms:{}, vertexShader:'', fragmentShader:'' };
  try { kit.cutStone('#ffffff').onBeforeCompile(probe); } catch { /* 取不到便自行載入 */ }
  if (probe.uniforms.hewnMap) return probe.uniforms.hewnMap.value;
  const map = new THREE.TextureLoader().load(new URL('../../../floor-001/textures/hewn-limestone.jpg', import.meta.url).href);
  map.wrapS = THREE.MirroredRepeatWrapping; map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  return map;
}

// fires：[x, y, z, 半徑] 的陣列。夜間在頂點計算暖光，不用 THREE 燈
export function makeMaterial(kit, fires) {
  const uniforms = { wayClock:{ value:0 }, wayLamp:kit.lamp, wayFlicker:{ value:1 }, wayStone:{ value:sharedStone(kit) }, wayFires:{ value:fires.map(f => new THREE.Vector4(...f)) } };
  const material = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.88, side:THREE.DoubleSide });
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = `uniform float wayClock; uniform vec4 wayFires[${fires.length}]; attribute vec4 traits; varying vec4 vTraits; varying vec3 vWorld, vUpAt; varying vec2 vMetre; varying float vFire;\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTraits=traits; vMetre=uv;
      vec3 home=batchingMatrix[3].xyz; float own=home.x*.35+home.z*.23;
      transformed.x+=traits.w*(.7*sin(wayClock*1.7+own+position.y*2.1+position.x*2.6)+.3*sin(wayClock*3.9+position.x*5.));
      transformed.z+=traits.w*(.7*sin(wayClock*1.4+own+position.x*3.1-position.y*1.6)+.3*sin(wayClock*3.3+position.x*4.));
      vWorld=(batchingMatrix*vec4(transformed,1.)).xyz; vUpAt=normalize(mat3(batchingMatrix)*normal);
      vFire=0.;
      for(int i=0;i<${fires.length};i++){ vec3 to=wayFires[i].xyz-vWorld; float far=length(to), k=max(0.,1.-far/wayFires[i].w); vFire+=k*k*(.35+.65*max(0.,dot(to/max(far,.01),vUpAt))); }`);
    s.fragmentShader = `uniform float wayLamp,wayFlicker; uniform sampler2D wayStone; varying vec4 vTraits; varying vec3 vWorld, vUpAt; varying vec2 vMetre; varying float vFire;
      float wayHash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      float wayNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wayHash(i),wayHash(i+vec2(1.,0.)),f.x),mix(wayHash(i+vec2(0.,1.)),wayHash(i+vec2(1.)),f.x),f.y);}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float eye=length(vViewPosition), close=1.-smoothstep(9.,26.,eye), mid=1.-smoothstep(40.,110.,eye), kind=vTraits.x;
        if(kind>1.5&&kind<2.5){
          vec3 mineral=texture2D(wayStone,vMetre).rgb/vec3(.63,.58,.52); float level=dot(mineral,vec3(.3,.6,.1));
          diffuseColor.rgb*=pow(max(mix(vec3(level),mineral,.6),vec3(.1)),vec3(1.25))*1.2;
        } else if(kind>.5&&kind<1.5){
          float line=wayNoise(vec2(vMetre.x*34.,vMetre.y*1.3))*.65+wayNoise(vec2(vMetre.x*90.,vMetre.y*3.))*.35;
          diffuseColor.rgb*=mix(1.,.62+.7*line,close)*(.9+.2*wayNoise(vMetre*vec2(5.,.7)));
          diffuseColor.rgb*=1.-.5*close*smoothstep(.80,.90,wayNoise(vec2(vMetre.x*22.+7.,vMetre.y*.9)));
        } else if(kind<.5) diffuseColor.rgb*=.93+.14*wayNoise(vWorld.xy*2.3+vWorld.z);
        // 青苔長在朝上和背光的面
        float damp=wayNoise(vWorld.xz*1.1+vWorld.y*.7)*.65+wayNoise(vWorld.xz*4.3-vWorld.y*3.1)*.35;
        float grown=vTraits.y*smoothstep(.42,.70,damp+.34*vUpAt.y-.10*vUpAt.z-.08);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.155,.25,.05)*(.65+.8*wayNoise(vWorld.xz*9.+vWorld.y*9.)*mid+.4*(1.-mid)),grown*.85);
      }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(vTraits.x>2.5)normal=normalize(vNormal);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=min(vTraits.z,1.)*wayLamp*vec3(4.6,2.15,.72)+max(vTraits.z-1.,0.)*wayFlicker*vec3(2.2,.62,.12);
      totalEmissiveRadiance+=diffuseColor.rgb*vFire*wayLamp*wayFlicker*vec3(1.9,.86,.30);`);
  };
  material.customProgramCacheKey = () => 'wayside' + fires.length;
  return { material, uniforms };
}
