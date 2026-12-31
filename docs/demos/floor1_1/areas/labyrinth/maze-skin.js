// 迷宮第一層的材質。火光先在平面圖上算好（牆會擋光），著色時每點只讀一次圖，所以幾十個火盆也不加重負擔。
import * as THREE from 'three';
import { noiseGLSL } from '../../shared/buildings/houses-skin.js';
import { CARVED, BLOCK, SLAB, METAL, IVY, RUNE } from './labyrinth-tools.js';
import { ROOMS, FIRES, PILLARS } from './maze-plan.js';
import { LAND } from './labyrinth-hall.js';

export const CLOTH = 7, WOOD = 8, ROCK = 9;
export const HUES = { sky:[.98, 1.06, .84], blue:[.47, .72, 1.0], teal:[.26, 1.0, .74], amber:[1.18, .66, .28], red:[1.28, .46, .17] };
const CELL = .5, X0 = -62, Z0 = -120, W = 256, H = 456, SCALE = 2.6, { hypot, min, max, floor, sqrt } = Math;

// 火光平面圖：RGB 為開方後的火光，A 為潮濕的程度
export function plan() {
  const open = new Uint8Array(W * H), sum = new Float32Array(W * H * 4), at = (x, z) => floor((x - X0) / CELL) + floor((z - Z0) / CELL) * W;
  for (const r of ROOMS) for (let z = r.z0 + CELL / 2; z < r.z1; z += CELL) for (let x = r.x0 + CELL / 2; x < r.x1; x += CELL) open[at(x, z)] = 1;
  for (const list of Object.values(PILLARS)) for (const [x, z, rad] of list) for (let a = -rad; a <= rad; a += .25) for (let b = -rad; b <= rad; b += .25) if (hypot(a, b) < rad * .8) open[at(x + a, z + b)] = 2;
  for (const [fx, , fz, c, k] of FIRES) {
    const hue = HUES[c], R = 13 + 7 * k, i0 = max(0, floor((fx - R - X0) / CELL)), i1 = min(W - 1, floor((fx + R - X0) / CELL)), j0 = max(0, floor((fz - R - Z0) / CELL)), j1 = min(H - 1, floor((fz + R - Z0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (!open[j * W + i]) continue; const x = X0 + (i + .5) * CELL, z = Z0 + (j + .5) * CELL, d = hypot(x - fx, z - fz); if (d > R) continue;
      // 沿路有幾格被擋，邊緣自然變柔
      let hid = 0; const n = Math.ceil(d / CELL); for (let s = 1; s < n - 1; s++) { const t = s / n, o = open[at(fx + (x - fx) * t, fz + (z - fz) * t)]; if (o === 0) { hid = 9; break; } if (o === 2) hid += .55; }
      if (hid >= 2.2) continue; const e = 1 - d / R, v = k * (1 - hid / 2.2) * e * e * (1.9 / (1 + d * d * .055)), o = (j * W + i) * 4; for (let q = 0; q < 3; q++) sum[o + q] += hue[q] * v;
    }
  }
  // 稍為暈開，再把光推進牆內幾格，牆面取樣時才不會變暗
  let a = sum; for (let pass = 0; pass < 4; pass++) {
    const b = new Float32Array(a.length);
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const o = j * W + i, own = open[o] > 0; if (own && pass > 1) { for (let q = 0; q < 3; q++) b[o * 4 + q] = a[o * 4 + q]; continue; }
      let n = 0; for (const p of [o, o - 1, o + 1, o - W, o + W, o - W - 1, o - W + 1, o + W - 1, o + W + 1]) { if (own ? !open[p] : !(a[p * 4] + a[p * 4 + 1] + a[p * 4 + 2])) continue; const w = p === o ? 2 : 1; n += w; for (let q = 0; q < 3; q++) b[o * 4 + q] += a[p * 4 + q] * w; }
      if (n) for (let q = 0; q < 3; q++) b[o * 4 + q] /= n;
    } a = b;
  }
  const out = new Uint8Array(W * H * 4), wet = { gallery:1, branch:.62, vault:.35, pass:.55, restIn:.5, west:.2, restOut:.15 };
  for (let i = 0; i < W * H; i++) for (let q = 0; q < 3; q++) out[i * 4 + q] = min(255, sqrt(max(0, a[i * 4 + q]) / SCALE) * 255);
  for (const r of ROOMS) if (wet[r.id]) for (let z = r.z0 - 1; z < r.z1 + 1; z += CELL) for (let x = r.x0 - 1; x < r.x1 + 1; x += CELL) { const o = at(x, z) * 4 + 3; out[o] = max(out[o], wet[r.id] * 255); }
  const map = new THREE.DataTexture(out, W, H); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true; return map;
}

export function mazeSkin(clock) {
  const m = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.9, side:THREE.DoubleSide }), map = plan();
  m.customProgramCacheKey = () => 'maze-first';
  m.onBeforeCompile = s => {
    s.uniforms.uPlan = { value:map }; s.uniforms.uClock = clock;
    s.vertexShader = 'attribute vec4 aInfo; attribute vec2 aFlat; varying vec3 vAt, vFacing; varying vec2 vFlat; flat varying vec2 vInfo; varying float vShut;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAt=position; vFacing=normal; vFlat=aFlat; vInfo=aInfo.xy; vShut=aInfo.w;
      if(int(aInfo.x+.5)==${CLOTH}) transformed+=normal*sin(uClock*1.3+position.y*1.7+position.x)*.06*aInfo.w;`).replace('void main() {', 'uniform float uClock;\nvoid main() {');
    s.fragmentShader = `varying vec3 vAt, vFacing; varying vec2 vFlat; flat varying vec2 vInfo; varying float vShut; uniform float uClock; uniform sampler2D uPlan;
      ${noiseGLSL}
      float tidy(float w){ return 1.-smoothstep(.22,.8,w); }
      vec4 lit(vec2 p){ vec4 c=texture2D(uPlan,(p-vec2(${X0}.,${Z0}.))/vec2(${W * CELL}.,${H * CELL}.)); c.rgb*=c.rgb*${SCALE}; return c; }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        int surf=int(vInfo.x+.5); float relief=0., rough=.9, metal=0., away=length(vViewPosition), close=1.-smoothstep(10.,40.,away);
        vec3 face=normalize(vFacing), side=abs(face); bool top=side.y>.72; vec3 tint=diffuseColor.rgb;
        vec2 q=top?vAt.xz:vec2(side.x>side.z?vAt.z:vAt.x,vAt.y); float px=length(fwidth(q));
        float ground=${LAND.toFixed(1)}+4.*step(vAt.z,-41.9)*step(vAt.x,32.05)*clamp((32.-vAt.x)/22.,0.,1.), up=vAt.y-ground;
        vec4 here=lit(vAt.xz); float wetness=here.a, puddle=0.;
        if(surf==${CARVED}||surf==${BLOCK}||surf==${SLAB}||surf==${ROCK}){
          float wide=fabNoise(q*.07+face.xz*7.), mid=fabNoise(q*.31+9.), small=fabNoise(q*1.3+3.);
          diffuseColor.rgb*=.58+.42*wide+.30*mid+.14*small*tidy(px);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.17,1.03,.84),smoothstep(.5,.8,fabNoise(q*.11+31.))*.6);
          if(surf==${BLOCK}||surf==${SLAB}&&top){
            // 牆磚一行一行錯開；地面是大小不一的石板
            bool slab=surf==${SLAB}; float course=slab?1.55:.92, row=floor(q.y/course), shift=fabHash(vec2(row,7.)), len=slab?1.5+1.1*fabHash(vec2(row,3.)):1.5+1.*fabHash(vec2(row,3.));
            float along=q.x/len+shift*5., col=floor(along); vec2 u=vec2(fract(along)*len,fract(q.y/course)*course); float id=fabHash(vec2(col,row)+vec2(3.,9.));
            float edge=min(min(u.x,len-u.x),min(u.y,course-u.y)), soft=tidy(px*.8), chip=(fabNoise(q*3.1)-.5)*.08;
            float seam=smoothstep(.008+px*.2,.055+px*.9,edge+chip*close);
            diffuseColor.rgb*=mix(1.,.74+.46*id,soft)*mix(1.,mix(.42,1.,seam),soft);
            relief=(.055*smoothstep(0.,.12,edge+chip)+.02*id)*soft*close;
            float vein=abs(fabNoise(q*.23+fabNoise(q*.9)*.35+50.)-.5), broken=smoothstep(.56,.72,fabNoise(q*.08+77.));
            diffuseColor.rgb*=1.-.6*broken*(1.-smoothstep(.004,.012+px*.05,vein))*tidy(px*1.4);
          }
          if(surf==${ROCK}) relief=.16*fabNoise(q*.9)*close;
          float grit=fabNoise(q*5.7)*.55+fabNoise(q*15.)*.45*tidy(px*15.);
          diffuseColor.rgb*=mix(1.,.78+.42*grit,1.-smoothstep(10.,46.,away)); relief+=(.012*fabNoise(q*3.1+8.)+.018*small)*close;
          // 牆腳的塵、火把上方的煙灰和水痕
          if(!top){ diffuseColor.rgb*=mix(.58,1.,smoothstep(0.,1.1,up+.5*fabNoise(q*1.1))); float drip=smoothstep(.46,.84,fabNoise(vec2(q.x*.9,q.y*.07))*.75+fabNoise(vec2(q.x*3.1,q.y*.16))*.25); diffuseColor.rgb*=1.-.45*drip*(.35+wetness); }
          float damp=fabNoise(q*.37+20.)*.6+fabNoise(q*1.9+5.)*.4, moss=wetness*smoothstep(.66-.20*wetness,.80-.14*wetness,damp+(top?.10:.16*(1.-smoothstep(0.,4.5,up)))+.03);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.135,.045)*(.6+1.1*fabNoise(q*4.3)*tidy(px*3.)+.25),moss*.86); relief+=moss*.05*fabNoise(q*7.)*close;
          if(top&&up<.4&&up>-.4){ puddle=smoothstep(.60,.66,fabNoise(q*.17+13.)+.10*wetness-.05)*smoothstep(.2,.7,wetness+.25)*(1.-moss*.7); diffuseColor.rgb*=mix(1.,.42,puddle); rough=mix(.74,.08,puddle); relief*=1.-puddle*.92; }
          diffuseColor.rgb*=1.-.75*max(vShut,0.);
        } else if(surf==${METAL}){ metal=.72; float patina=smoothstep(.50,.74,fabNoise(q*1.1+4.)*.7+fabNoise(q*5.)*.3); rough=.36+.35*patina; diffuseColor.rgb*=.62+.6*fabNoise(q*2.3); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.23,.19),patina*vShut); relief=.012*fabNoise(q*9.)*close; }
        else if(surf==${WOOD}){ float grain=fabNoise(vec2(vFlat.x*.7,vFlat.y*13.)); diffuseColor.rgb*=.55+.7*grain; relief=.01*grain*close; }
        else if(surf==${CLOTH}){ float wv=fabNoise(q*vec2(2.,.7)), torn=.05+.42*fabNoise(vec2(vFlat.x*6.,vAt.x+vAt.z))*fabNoise(vec2(vFlat.x*17.,3.)); if(vShut>.45&&vFlat.y<torn*vShut) discard; diffuseColor.rgb*=.55+.65*wv; }
        else if(surf==${IVY}){
          float lump=fabNoise(vFlat*.9)*.6+fabNoise(vFlat*2.2)*.4, hit=0., shade=1.;
          for(int k=0;k<4;k++){ float e=float(k); vec2 g=vFlat*(2.3+.55*e)+e*3.7, c=floor(g); float h=fabHash(c+e*11.), a=h*6.28; vec2 o=g-c-.5-.12*vec2(cos(a*3.),sin(a*5.)); o=mat2(cos(a),sin(a),-sin(a),cos(a))*o;
            float leaf=length(o*vec2(1.,1.55-.5*o.x))-.45; if(leaf<0.&&h>vShut*.6-.1){ hit=1.; shade=(.42+.19*e)*(.75+.45*h); } }
          if(hit<.5||lump<.18+.35*vShut) discard; diffuseColor.rgb*=shade; }
        diffuseColor.rgb=max(diffuseColor.rgb,vec3(.004));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(close>0.&&relief>0.) normal=fabBump(-vViewPosition,normal,relief,vec2(0.));')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(surf==${RUNE}) totalEmissiveRadiance+=tint*tint*vInfo.y*(.84+.16*sin(uClock*1.1+vAt.y*.8+vAt.x));`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        // 只用平面圖的火光。方向由圖的斜度推算，所以磚縫和雕刻也有受光面
        vec3 way=face*(gl_FrontFacing?1.:-1.), bent=inverseTransformDirection(normal,viewMatrix); vec2 spot=vAt.xz+way.xz*.85;
        vec3 flame=lit(spot).rgb; const vec3 luma=vec3(.35,.45,.2);
        vec2 slope=vec2(dot(lit(spot+vec2(.9,0.)).rgb-lit(spot-vec2(.9,0.)).rgb,luma),dot(lit(spot+vec2(0.,.9)).rgb-lit(spot-vec2(0.,.9)).rgb,luma));
        float power=dot(flame,luma)+.02; vec3 toward=normalize(vec3(slope.x/power*.95+way.x*.35,clamp((2.6-up)*.30,-1.1,.9),slope.y/power*.95+way.z*.35)+vec3(0.,.12,0.));
        float lean=max(0.,dot(bent,toward)), fall=exp(-max(0.,up-3.)*.21), pulse=1.+.05*sin(uClock*8.3+vAt.x*.21)*sin(uClock*5.1+vAt.z*.17);
        vec3 glow=flame*fall*pulse;
        reflectedLight.directDiffuse*=.10; reflectedLight.directSpecular*=puddle*.6+metal*.5;
        reflectedLight.indirectDiffuse=diffuseColor.rgb*(glow*(.30+1.75*lean)+vec3(.030,.040,.058)*(1.+.5*bent.y));
        vec3 seen=normalize(vViewPosition), mirror=inverseTransformDirection(reflect(-seen,normal),viewMatrix); float shine=pow(max(0.,dot(mirror,toward)),mix(5.,26.,1.-rough)), rim=pow(1.-max(0.,dot(normal,seen)),4.);
        reflectedLight.indirectSpecular=glow*(metal*(.35+2.2*shine)*mix(vec3(1.),diffuseColor.rgb*3.,.8)+puddle*(.10+1.5*shine+.6*rim)+(1.-metal)*.05*shine);
        if(puddle>0.) reflectedLight.indirectSpecular+=lit(vAt.xz+mirror.xz*5.).rgb*puddle*(.08+.5*rim);`);
  };
  return m;
}
