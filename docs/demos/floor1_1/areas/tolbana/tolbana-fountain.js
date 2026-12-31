// 托爾巴納廣場的噴水池：八瓣石池、兩層貝殼紋水盤、銅風車。水是一個透明網格，水柱、水花和漣漪由著色器推動。
import * as THREE from 'three';
import { CARVE, METAL, PAINT, GOLD } from './tolbana-kit.js';
import { noiseGLSL } from '../../shared/buildings/houses-skin.js';

const { sin, cos, PI, abs, max, min, pow, hypot } = Math, TAU = PI * 2;
const LEVEL = .93, LOW = { r:2.02, y:2.42 }, HIGH = { r:.98, y:3.86 };
// 水柱：由盤邊的水嘴 r0、y0 落到 r1、y1
const JETS = [];
for (let i = 0; i < 8; i++) JETS.push({ a:(i + .5) / 8 * TAU, r0:LOW.r + .16, y0:LOW.y + .02, r1:3.02, y1:LEVEL, w:.15 });
for (let i = 0; i < 8; i++) JETS.push({ a:i / 8 * TAU, r0:HIGH.r + .12, y0:HIGH.y + .02, r1:1.50, y1:LOW.y, w:.085 });
const STONE = '#cbbda0', PALE = '#ddd1b6', DARK = '#a99c83';

export function fountain(m, X, Z) {
  // 成圈的石塊。profile 由外下到內下，每塊兩端略收，形成真的石縫；tone 逐塊不同
  const ring = (profile, blocks, hex, { wide = 5, seam = .022, wave = null, turn = 0, tone = .16, ...more } = {}) => {
    const run = [0]; for (let i = 1; i < profile.length; i++) run.push(run[i - 1] + hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
    for (let b = 0; b < blocks; b++) m.sheet(wide, profile.length - 1, (u, v) => {
      const i = Math.round(v * (profile.length - 1)), c = Math.round(u * wide), t = c === 0 ? 0 : c === wide ? 1 : c === 1 ? .035 : c === wide - 1 ? .965 : (c - 1) / (wide - 2) * .93 + .035, a = turn + (b + t) / blocks * TAU, [r, y] = profile[i], end = c === 0 || c === wide, out = wave ? wave(a, i) : 0, q = r + out - (end ? seam : 0);
      return [sin(a) * q, y - (end && i > 0 && i < profile.length - 1 ? seam * .35 : 0), cos(a) * q, a * r, run[i]];
    }, hex, { surf:CARVE, tone, ...more });
  };
  const turned = (profile, sides, hex, wave = null, more = {}) => { const run = [0]; for (let i = 1; i < profile.length; i++) run.push(run[i - 1] + hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1])); m.sheet(sides, profile.length - 1, (u, v) => { const i = Math.round(v * (profile.length - 1)), a = u * TAU, r = profile[i][0] * (1 + (wave ? wave(a, i / (profile.length - 1)) : 0)); return [sin(a) * r, profile[i][1], cos(a) * r, a * profile[i][0], run[i]]; }, hex, { surf:CARVE, tone:.05, ...more }); };
  m.group(X, 0, Z, PI / 8, () => {
    m.far(() => {
      // 兩級圓台階，踏面中間略磨低
      ring([[5.32, -.05], [5.34, .12], [5.30, .165], [5.25, .18], [4.7, .172]], 28, '#b9aa8c'); ring([[4.86, .15], [4.88, .29], [4.84, .335], [4.79, .35], [4.2, .342]], 24, PALE, { turn:.1 });
      // 池壁：底座、凹線腳、微鼓的壁身、外翻的壓頂，內壁直落池底
      ring([[4.50, .33], [4.50, .42], [4.46, .46], [4.36, .50], [4.29, .56], [4.31, .66], [4.33, .78], [4.31, .88], [4.27, .94]], 16, STONE, { wide:7 });
      ring([[4.26, .93], [4.36, .965], [4.46, 1.0], [4.50, 1.05], [4.50, 1.12], [4.46, 1.175], [4.38, 1.20], [3.92, 1.205], [3.84, 1.18], [3.80, 1.13], [3.80, 1.0], [3.86, .96], [3.86, .5]], 16, PALE, { wide:7, turn:PI / 16, seam:.016 });
      // 池底：由深到淺的同心石片
      for (const [r0, r1, n, hex] of [[2.9, 3.9, 24, '#6f9a94'], [1.9, 2.9, 16, '#83aca3'], [.8, 1.9, 12, '#5f8c8a']]) ring([[r1, .50], [r0, .505]], n, hex, { wide:3, seam:0, tone:.28 });
    });
    // 八根壁柱和石球：球坐在頸圈上
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.group(0, 0, 0, a, () => {
      m.far(() => { m.box(0, .69, 4.32, .50, .74, .34, STONE, { surf:CARVE }); m.beam(0, 1.13, 4.22, .64, .19, .66, PALE, { surf:CARVE }); m.box(0, .40, 4.36, .60, .16, .40, STONE, { surf:CARVE }); });
      // 壁柱正面的垂直凹線
      m.fine(() => { for (const x of [-.13, 0, .13]) m.box(x, .70, 4.497, .055, .44, .02, DARK, { surf:CARVE }); });
      m.lathe(0, 1.22, 4.20, [[.21, 0], [.215, .025], [.17, .05], [.13, .075], [.15, .11], [.10, .13]], PALE, 20, { surf:CARVE });
      m.far(() => m.add(new THREE.SphereGeometry(.235, 28, 18), PALE, { surf:CARVE, smooth:true, x:0, y:1.52, z:4.20, ry:i * 1.7 }));
      // 壁面的浮雕：風車的四片翼
      m.group(0, 0, 0, PI / 8, () => { m.add(new THREE.TorusGeometry(.225, .022, 5, 24), PALE, { surf:CARVE, smooth:true, y:.72, z:4.33 }); for (let k = 0; k < 4; k++) { const b = k * PI / 2 + PI / 4; m.hewn(.115 * cos(b), .72 + .115 * sin(b), 4.315, .16, .062, .045, PALE, { surf:CARVE, rz:b }); } m.add(new THREE.SphereGeometry(.04, 10, 6), PALE, { surf:CARVE, smooth:true, y:.72, z:4.345 }); });
    }); }
    m.far(() => {
      // 中柱：腳、束腰和葉飾
      turned([[1.02, .48], [1.04, .62], [.96, .70], [.78, .76], [.66, .86], [.60, 1.0]], 32, STONE);
      turned([[.60, 1.0], [.54, 1.12], [.46, 1.34], [.42, 1.52], [.44, 1.64], [.52, 1.72], [.50, 1.78], [.44, 1.80]], 48, PALE, (a, v) => .045 * cos(a * 12) * sin(min(1, v * 1.25) * PI));
      // 貝殼紋水盤：瓣紋由盤底放大到盤邊，盤口有圓邊
      const shell = (n, k) => (a, v) => k * abs(cos(a * n / 2)) ** .7 * sin(min(1, v * 1.02) * PI * .62) - k * .5;
      turned([[.40, 1.78], [.62, 1.80], [1.02, 1.87], [1.44, 1.99], [1.76, 2.13], [1.97, 2.29], [2.03, 2.36]], 128, STONE, shell(32, .11));
      turned([[1.98, 2.34], [2.08, 2.36], [2.14, 2.41], [2.14, 2.46], [2.09, 2.50], [2.01, 2.51], [1.95, 2.48], [1.90, 2.42], [1.6, 2.28], [.9, 2.2], [.3, 2.2]], 64, PALE, null);
      turned([[.40, 2.2], [.42, 2.34], [.34, 2.46], [.25, 2.62], [.21, 2.88], [.23, 3.10], [.31, 3.22], [.33, 3.28], [.25, 3.32]], 40, PALE, (a, v) => .05 * cos(a * 10) * sin(min(1, max(0, v - .25) * 1.6) * PI));
      turned([[.22, 3.30], [.40, 3.33], [.64, 3.43], [.84, 3.59], [.97, 3.77], [.99, 3.81]], 96, STONE, shell(24, .12));
      turned([[.96, 3.79], [1.03, 3.81], [1.06, 3.85], [1.06, 3.89], [1.02, 3.92], [.96, 3.92], [.91, 3.88], [.7, 3.76], [.2, 3.7]], 48, PALE);
    });
    // 水嘴：盤邊突出的石舌
    for (const J of JETS) m.group(0, 0, 0, J.a, () => { const big = J.r0 > 1.5, k = big ? 1 : .6; m.box(0, J.y0 - .03, J.r0 - .06 * k, .26 * k, .10 * k, .24 * k, PALE, { surf:CARVE }); for (const s of [1, -1]) m.box(s * .11 * k, J.y0 + .045 * k, J.r0 - .06 * k, .05 * k, .09 * k, .25 * k, PALE, { surf:CARVE }); });
    // 頂上的銅風車
    m.far(() => { m.lathe(0, 3.72, 0, [[.2, 0], [.17, .12], [.10, .20], [.085, .5], [.12, .62], [.17, .68], [.16, .75], [.08, .82], [.06, 1.0]], '#9c7638', 20, { surf:METAL }); m.group(0, 5, 0, -PI / 8, () => {
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; m.sheet(2, 3, (u, v) => { const r = .08 + v * .62, w = u * (.20 + .24 * v); return [sin(a + w) * r, cos(a + w) * r, .10 * u * v + .015, u, v]; }, GOLD, { surf:METAL }); m.rod([0, 0, .01], [sin(a) * .72, cos(a) * .72, .01], .022, .022, '#9c7638', { surf:METAL }); }
      m.add(new THREE.TorusGeometry(.46, .012, 5, 32), '#9c7638', { surf:METAL, smooth:true }); m.add(new THREE.SphereGeometry(.095, 16, 10), GOLD, { surf:METAL, smooth:true, z:.05 }); }); });
  });
}

// 水面、水柱、水花。kind：0 池水，1 水柱，2 水花，3 上層盤的水
export function water(kit, clock, X, Z) {
  const at = [], normal = [], info = [], spot = [];
  const tri = (list, n, k) => { for (const [x, y, z, a, b, c, d] of list) { at.push(x, y, z); normal.push(...n); info.push(k, a, b, c); spot.push(d ?? 0); } };
  const disc = (r, y, k, rings, sides) => { for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const p = (q, t) => { const a = t / sides * TAU, s = r * q / rings; return [sin(a) * s, y, cos(a) * s, s / r, 0, 0]; }; tri([p(i, j), p(i + 1, j), p(i + 1, j + 1)], [0, 1, 0], k); if (i) tri([p(i, j), p(i + 1, j + 1), p(i, j + 1)], [0, 1, 0], k); } };
  disc(3.87, LEVEL, 0, 6, 40); disc(1.93, LOW.y + .02, 3, 3, 28); disc(.94, HIGH.y + .01, 3, 2, 20);
  JETS.forEach((J, id) => {
    // 水柱：兩片交叉的弧面，向下變寬、變薄、散開
    const n = 14, fall = v => [J.r0 + (J.r1 - J.r0) * v, J.y0 + .06 * sin(v * PI) * (1 - v) + (J.y1 - J.y0) * v * v], C = cos(J.a), S = sin(J.a);
    for (const side of [0, 1]) for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) {
      const p = (cc, ii) => { const v = ii / n, u = cc / 4 - .5, [r, y] = fall(v), w = J.w * (1.15 - .25 * v + .55 * v * v), bow = (.25 - u * u) * w * 1.4 * (side ? -1 : 1), q = r + bow; return [S * q + C * u * w, y, C * q - S * u * w, u + .5, v, id + side * .5]; };
      const N = [S * (side ? -1 : 1), .25, C * (side ? -1 : 1)]; tri([p(c, i), p(c, i + 1), p(c + 1, i + 1)], N, 1); tri([p(c, i), p(c + 1, i + 1), p(c + 1, i)], N, 1);
    }
    // 落點的水珠。位置和初速在此決定，拋物線由著色器計算
    for (let i = 0, many = id < 8 ? 20 : 10; i < many; i++) { const h = (i * .618 + id * .37) % 1, a = i * 2.399 + id, l = (.10 + .30 * h) * (id < 8 ? 1 : .55), x = S * J.r1, z = C * J.r1; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { at.push(x, J.y1, z); normal.push(sin(a) * l, .9 + .9 * h, cos(a) * l); info.push(2, u, v, h + i); spot.push(id < 8 ? 1 : .6); } }
  });
  const g = new THREE.BufferGeometry(); for (const [name, list, n] of [['position', at, 3], ['normal', normal, 3], ['aWet', info, 4], ['aSpot', spot, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  const m = new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.10, metalness:0, transparent:true, depthWrite:false, side:THREE.DoubleSide }), hits = JETS.map(J => `vec3(${[sin(J.a) * J.r1, cos(J.a) * J.r1, J.y1 > 2 ? 1 : 0].map(v => v.toFixed(3)).join()})`);
  m.customProgramCacheKey = () => 'tolbana-water';
  m.onBeforeCompile = s => {
    s.uniforms.uT = clock; s.uniforms.uDay = kit.daylight; s.uniforms.uLamp = kit.lamp;
    s.vertexShader = 'attribute vec4 aWet; attribute float aSpot; uniform float uT; varying vec4 vWet; varying vec3 vIn; varying float vLife;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=aWet.x>1.5&&aWet.x<2.5?vec3(0.,1.,0.):normal;')
      .replace('#include <begin_vertex>', `vec3 transformed=position; vWet=aWet; vIn=position; vLife=0.;
        if(aWet.x>.5&&aWet.x<1.5){ float v=aWet.z; transformed+=vec3(sin(uT*7.+v*9.+aWet.w*2.),0.,cos(uT*6.1+v*8.+aWet.w*3.))*.016*v; }
        if(aWet.x>1.5&&aWet.x<2.5){ float t=fract(uT*1.55+aWet.w*.618); vLife=t; float T=t*.62; transformed+=vec3(normal.x*T*2.2,normal.y*T*1.25-4.9*T*T,normal.z*T*2.2)*aSpot; transformed.y=max(transformed.y,position.y-.01); }`)
      .replace('#include <project_vertex>', `vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
        if(aWet.x>1.5&&aWet.x<2.5) mvPosition.xy+=aWet.yz*(.005+.010*fract(aWet.w*7.3))*vec2(1.,1.6)*aSpot*(1.-vLife*.5);
        gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = `varying vec4 vWet; varying vec3 vIn; varying float vLife; uniform float uT,uLamp; uniform vec3 uDay;
      ${noiseGLSL}
      const vec3 hits[${hits.length}]=vec3[${hits.length}](${hits.join()});
      vec2 swell(vec2 p,float upper){ vec2 g=vec2(0.); for(int i=0;i<${hits.length};i++){ if(abs(hits[i].z-upper)>.5) continue; vec2 d=p-hits[i].xy; float r=length(d)+.001; g+=d/r*cos(r*24.-uT*9.+float(i))*exp(-r*2.6)*.34; }
        return g+vec2(fabNoise(p*3.+uT*.5)-fabNoise(p*3.+vec2(.35,0.)+uT*.5),fabNoise(p*3.+uT*.5)-fabNoise(p*3.+vec2(0.,.35)+uT*.5))*.34; }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `float kindW=floor(vWet.x+.5), alphaW=1., foam=0.; vec2 tilt=vec2(0.); vec3 sheen=vec3(0.);
        if(kindW<.5||kindW>2.5){
          vec2 p=vIn.xz; float upper=vIn.y>3.?2.:step(1.5,vIn.y); tilt=swell(p,upper);
          for(int i=0;i<${hits.length};i++){ if(abs(hits[i].z-upper)>.5) continue; float r=length(p-hits[i].xy); foam+=smoothstep(.34,.05,r+(fabNoise(p*13.-uT*1.6)-.5)*.30); }
          float rim=kindW<.5?smoothstep(3.62,3.86,length(p)):0.;
          // 池底的光紋
          vec2 c=p*2.3+vec2(fabNoise(p*1.7+uT*.35),fabNoise(p*1.7+9.-uT*.3))*1.3; float web=pow(1.-abs(fabNoise(c)-.5)*2.,7.);
          diffuseColor.rgb=mix(vec3(.045,.23,.25),vec3(.10,.38,.38),web*.8+rim*.4); alphaW=kindW<.5?mix(.62,.50,rim):.60; sheen=vec3(.55,.80,.74)*web*.12;
          foam=clamp(foam,0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.94,.95),foam); alphaW=mix(alphaW,.86,foam);
        } else if(kindW<1.5){
          float v=vWet.z, u=vWet.y, k=vWet.w*5.; float run=v*3.2-uT*2.1*(1.+0.*v), strand=fabNoise(vec2(u*11.+k,run*1.5))*.6+fabNoise(vec2(u*24.+k,run*3.6))*.4, edgeW=smoothstep(0.,.22,u)*smoothstep(1.,.78,u);
          float tear=smoothstep(.22+.30*v,.50+.24*v,strand); alphaW=edgeW*mix(.30+.45*strand,tear*.85,smoothstep(.15,.95,v)); diffuseColor.rgb=mix(vec3(.42,.66,.72),vec3(.92,.97,.98),smoothstep(.42,.72,strand)+.25*v); tilt=vec2(strand-.5)*1.1; foam=v*.5;
        } else {
          float r=length(vWet.yz); alphaW=(1.-smoothstep(.45,1.,r))*.85*(1.-vLife*vLife)*smoothstep(0.,.08,vLife); diffuseColor.rgb=vec3(.90,.96,.98); foam=1.; }
        float grazing=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),3.);
        if(kindW<.5||kindW>2.5) alphaW=mix(alphaW,.93,grazing*.9);
        diffuseColor.a=alphaW; if(alphaW<.01) discard;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.08,.75,foam);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(tilt.x,0.,tilt.y,0.)).xyz*.55);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // 天光映在水面，水柱透光
        float mirror=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.); totalEmissiveRadiance+=(kindW<.5||kindW>2.5?vec3(.34,.52,.68)*mirror*.5*(1.-foam):diffuseColor.rgb*.16)*uDay+sheen*uDay*(1.-uLamp);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.32)*uLamp*.20;`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.name = 'tolbana-water'; mesh.position.set(X, 0, Z); mesh.rotation.y = PI / 8; mesh.receiveShadow = true; mesh.renderOrder = 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 5);
  return mesh;
}
