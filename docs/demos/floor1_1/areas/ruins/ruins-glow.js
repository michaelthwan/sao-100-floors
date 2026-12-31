// 遺跡的發光刻文、入夜後地上的燈光、神殿圓頂缺口射入的光，以及路牌文字。
import * as THREE from 'three';
import { buildLetters } from '../../shared/routes/wayside-letters.js';

const { sin, cos, PI, hypot, max } = Math, TAU = PI * 2;
// 自創的直線刻文。每筆為 x0, y0, x1, y1，範圍 0 至 1
const GLYPHS = [[.5, 0, .5, 1, .1, .8, .9, .8, .3, .35, .7, .35], [.1, 1, .5, .55, .9, 1, .5, .55, .5, .55, .5, 0, .2, .2, .8, .2], [.5, 0, .5, 1, .1, .35, .5, .6, .9, .35, .5, .6, .1, .75, .5, 1, .9, .75, .5, 1], [.1, .15, .5, .95, .5, .95, .9, .15, .5, .5, .5, 0],
  [.15, 0, .15, .7, .15, .7, .5, 1, .5, 1, .85, .7, .85, .7, .85, 0, .5, .25, .5, .65], [.1, .5, .5, .85, .5, .85, .9, .5, .9, .5, .5, .15, .5, .15, .1, .5, .5, .85, .5, 1, .5, .15, .5, 0], [.1, .9, .9, .9, .5, .9, .5, .3, .5, .3, .1, 0, .5, .3, .9, 0], [.2, 0, .8, .35, .8, .35, .2, .65, .2, .65, .8, 1], [.1, .1, .9, .1, .3, .1, .3, .9, .7, .1, .7, .6, .1, .9, .9, .9]];

export function runes(kit) {
  const random = kit.randomizer(4711), pos = [], life = [], at = [], v = new THREE.Vector3();
  let group = 0;
  // m 把字面的 x、y 平面（置中）放到世界，size 為字高
  function glyph(m, size, x = 0, y = 0) {
    const g = GLYPHS[random() * GLYPHS.length | 0], k = random(), w = .045;
    for (let i = 0; i < g.length; i += 4) {
      const [a, b, c, d] = [(g[i] - .5) * .7, g[i + 1] - .5, (g[i + 2] - .5) * .7, g[i + 3] - .5], l = hypot(c - a, d - b), nx = -(d - b) / l * w, ny = (c - a) / l * w;
      const q = [[a + nx, b + ny], [a - nx, b - ny], [c - nx, d - ny], [c + nx, d + ny]];
      for (const j of [0, 1, 2, 0, 2, 3]) { v.set(x + q[j][0] * size, y + q[j][1] * size, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); life.push(k); at.push(group); }
    }
  }
  const flat = (x, y, z, turn) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-PI / 2, turn, 0, 'YXZ')).setPosition(x, y, z);
  return {
    glyph,
    // 地上的一圈字，y(x, z) 為高度
    ring(x, z, r, n, size, y) { for (let i = 0; i < n; i++) { const a = i / n * TAU, u = x + r * sin(a), w = z + r * cos(a); glyph(flat(u, y(u, w), w, a), size); } },
    column(m, n, size, y0, step) { for (let i = 0; i < n; i++) glyph(m, size, 0, y0 + i * step); },
    line(m, n, size, y, step) { for (let i = 0; i < n; i++) glyph(m, size, (i - (n - 1) / 2) * step, y); },
    finish(clock) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('life', new THREE.Float32BufferAttribute(life, 1));
      const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-6, uniforms:{ clock, lamp:kit.lamp },
        vertexShader:'attribute float life; varying float k,far; void main(){ k=life; vec4 p=modelViewMatrix*vec4(position,1.); far=length(p.xyz); gl_Position=projectionMatrix*p; }',
        fragmentShader:'uniform float clock,lamp; varying float k,far; void main(){ float beat=.72+.28*sin(clock*.9+k*6.28); gl_FragColor=vec4(mix(vec3(.10,.62,.66),vec3(.22,1.5,1.7),lamp)*beat,(1.-smoothstep(90.,150.,far))*mix(.8,.95,lamp)); }' }));
      mesh.name = 'ruins-runes'; mesh.renderOrder = 2; return mesh;
    },
  };
}

// 圓片貼著地面。y 可指定（室內、平台），否則跟地形
export function pools(kit, fires, clock) {
  const pos = [], fall = [], tint = [], index = [], around = 14, rings = 3;
  for (const [x, , z, r, y, cold] of fires) {
    const start = pos.length / 3, h = (u, w) => (y ?? kit.height(u, w)) + .07, add = (u, w, f) => { pos.push(u, h(u, w), w); fall.push(f); tint.push(cold ? 1 : 0); };
    add(x, z, 1);
    for (let i = 1; i <= rings; i++) for (let j = 0; j < around; j++) { const e = i / rings, a = j / around * TAU; add(x + r * e * sin(a), z + r * e * cos(a), 1 - e); }
    for (let j = 0; j < around; j++) { const k = (j + 1) % around; index.push(start, start + 1 + j, start + 1 + k); for (let i = 0; i < rings - 1; i++) { const a = start + 1 + i * around + j, b = start + 1 + i * around + k; index.push(a, a + around, b, b, a + around, b + around); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('fall', new THREE.Float32BufferAttribute(fall, 1)); g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 1)); g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-4, uniforms:{ clock, lamp:kit.lamp },
    vertexShader:'attribute float fall,tint; varying float f,t; void main(){ f=fall; t=tint; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform float clock,lamp; varying float f,t; void main(){ gl_FragColor=vec4(mix(vec3(.30,.135,.035),vec3(.02,.13,.15),t)*f*f*lamp*(.94+.05*sin(clock*7.1)),1.); }' }));
  mesh.name = 'ruins-pools'; mesh.renderOrder = 2; return mesh;
}

// 由缺口斜入的光柱，只在白天
export function shaft(kit, from, to, r0, r1) {
  const n = 18, pos = [], uv = [], index = [], up = new THREE.Vector3().subVectors(from, to).normalize(), a = new THREE.Vector3(1, 0, 0).cross(up).normalize(), b = up.clone().cross(a);
  for (let i = 0; i <= n; i++) for (const [c, r, v] of [[from, r0, 1], [to, r1, 0]]) { const t = i / n * TAU; pos.push(c.x + r * (cos(t) * a.x + sin(t) * b.x), c.y + r * (cos(t) * a.y + sin(t) * b.y), c.z + r * (cos(t) * a.z + sin(t) * b.z)); uv.push(i / n, v); }
  for (let i = 0; i < n; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, uniforms:{ lamp:kit.lamp, daylight:kit.daylight },
    vertexShader:'varying vec2 at; varying float face; void main(){ at=uv; vec4 p=modelViewMatrix*vec4(position,1.); face=abs(dot(normalize(normalMatrix*normal),normalize(p.xyz))); gl_Position=projectionMatrix*p; }',
    fragmentShader:'uniform float lamp; uniform vec3 daylight; varying vec2 at; varying float face; void main(){ gl_FragColor=vec4(vec3(1.,.9,.66)*daylight*.13*face*face*(1.-lamp)*smoothstep(0.,.25,at.y)*smoothstep(1.,.6,at.y),1.); }' }));
  mesh.name = 'ruins-shaft'; mesh.renderOrder = 3; return mesh;
}

// buildLetters 每張最多 16 種文字，超過便另開一張。每張記住自己的路牌，遠離時隱藏
export function signs(kit, letters, face) {
  const packs = []; let now, names;
  for (const l of letters) { const fresh = !now || !l.with && names.size > 13; if (fresh) { packs.push(now = []); names = new Set(); } now.push(l); names.add(l.text); }
  return packs.map(p => { const { mesh } = buildLetters(kit, p, face); mesh.name = 'ruins-letters'; mesh.visible = false; return { mesh, at:p.map(l => l.at) }; });
}
