// 狂暴野豬的網格和材質。骨的位置放在一張小資料圖（不是貼圖畫），一行一隻，所以十隻仍是一次繪製。
import * as THREE from 'three';
import { BONES } from './boar-rig.js?v=1';

export const WIDE = BONES * 3 + 3;   // 每根骨三格，最後三格為發光、毛的擺動、受擊的方向
export async function loadBoar() {
  // 讀不到、太慢或檔案不完整時拋出錯誤，由 beasts.js 改用舊的野豬
  const reply = await fetch(new URL('./boar.bin?v=1', import.meta.url), { signal:AbortSignal.timeout(12000) }); if (!reply.ok) throw new Error('boar.bin ' + reply.status);
  const buffer = await reply.arrayBuffer(), length = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))), base = 4 + length;
  return head.levels.map(l => {
    const g = new THREE.BufferGeometry(), set = (name, Type, at, unit) => g.setAttribute(name, new THREE.BufferAttribute(new Type(buffer, base + at, l.n * 4), 4, unit)), p = new Int16Array(buffer, base + l.pos, l.n * 3), pos = new Float32Array(l.n * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = p[i] / 20000;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); set('normal', Int8Array, l.nor, true); set('dye', Uint8Array, l.col, true); set('bone', Uint8Array, l.bone, false); set('hold', Uint8Array, l.wei, true); set('info', Uint8Array, l.info, true);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, base + l.index, l.m), 1)); return g;
  });
}
export function boarPose(count) {
  const data = new Float32Array(WIDE * 4 * count), map = new THREE.DataTexture(data, WIDE, count, THREE.RGBAFormat, THREE.FloatType); map.needsUpdate = true;
  return { data, map };
}
export function boarMaterial(map, lamp) {
  const material = new THREE.MeshStandardMaterial({ roughness:.84, metalness:0 });
  material.onBeforeCompile = s => {
    s.uniforms.beastLamp = lamp; s.uniforms.uBones = { value:map };
    s.vertexShader = `attribute vec4 dye, bone, hold, info; attribute vec2 slot; uniform highp sampler2D uBones; varying vec3 vDye, vRest, vBurn; varying vec4 vInfo; varying vec2 vRaise; varying float vHit;
      vec4 bT(float x){return texelFetch(uBones,ivec2(int(x+.5),int(slot.x+.5)),0);}
      void boar(inout vec3 p, inout vec3 n){
        vec4 glow=bT(${BONES * 3}.), sway=bT(${BONES * 3 + 1}.); vBurn=glow.xyz; vRaise=vec2(glow.w,slot.y); vHit=dot(normalize(p.xz-vec2(0.,.1)),bT(${BONES * 3 + 2}.).xy); vInfo=info; vRest=p; vDye=dye.rgb*dye.rgb;
        // 發怒時背鬃豎起，毛尖隨身體的加速度遲一步
        float tip=info.y, back=tip*smoothstep(.62,.80,p.y); p+=vec3(p.x*1.1+sign(p.x)*(.02+.012*sway.w),.125,.125)*back*glow.w*(.72+.5*sin(p.z*41.+p.x*67.))+sway.xyz*tip*tip;
        // 發怒時眼睛變大
        vec3 eye=vec3(sign(p.x)*.1165,.668,.800); p=mix(p,eye+(p-eye)*(1.+.95*glow.z)+vec3(sign(p.x)*.012,0.,.010)*glow.z,info.x);
        vec4 a=vec4(0.), b=a, c=a; vec4 k=bone*3.;
        a+=bT(k.x)*hold.x; b+=bT(k.x+1.)*hold.x; c+=bT(k.x+2.)*hold.x; a+=bT(k.y)*hold.y; b+=bT(k.y+1.)*hold.y; c+=bT(k.y+2.)*hold.y; a+=bT(k.z)*hold.z; b+=bT(k.z+1.)*hold.z; c+=bT(k.z+2.)*hold.z; a+=bT(k.w)*hold.w; b+=bT(k.w+1.)*hold.w; c+=bT(k.w+2.)*hold.w;
        vec4 q=vec4(p,1.); p=vec3(dot(a,q),dot(b,q),dot(c,q)); n=normalize(vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n)));
      }
      ` + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 bPos=position; boar(bPos,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=bPos;');
    s.fragmentShader = `varying vec3 vDye, vRest, vBurn; varying vec4 vInfo; varying vec2 vRaise; varying float vHit; uniform float beastLamp; float bLine;
      float bH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float bN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bH(i),bH(i+vec3(1,0,0)),f.x),mix(bH(i+vec3(0,1,0)),bH(i+vec3(1,1,0)),f.x),f.y),mix(mix(bH(i+vec3(0,0,1)),bH(i+vec3(1,0,1)),f.x),mix(bH(i+vec3(0,1,1)),bH(i+vec3(1,1,1)),f.x),f.y),f.z);}
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        // 遠近交替：兩級網格用互補的網點
        if(abs(vRaise.y)<.999){ float g=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(vRaise.y>0.?g>=vRaise.y:g<1.+vRaise.y) discard; }
        { // 毛的筆觸：順着毛流的短線，遠處淡去
          float far=length(vViewPosition), fine=1.-smoothstep(2.,6.,far), wide=1.-smoothstep(7.,20.,far); vec3 q=vRest+vec3(0.,.42*vRest.z,0.);
          float thin=bN(q*vec3(110.,110.,15.))-.5, broad=bN(q*vec3(42.,42.,7.))-.5; bLine=(thin*fine*.35+broad*wide*.6)*vInfo.w;
          diffuseColor.rgb*=vDye*(1.+bLine*.5); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.34,vInfo.z);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 e=normalize(vViewPosition), dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal), r2=cross(normal,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(bLine)*r1+dFdy(bLine)*r2); normal=normalize(abs(det)*normal-g*.0022*vInfo.w); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float eye=vInfo.x, rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          // 毛邊的絨光，用環境光的顏色
          totalEmissiveRadiance+=mix(vDye,vec3(.55,.68,.9),.5)*rim*.26*vInfo.w*(1.-beastLamp*.8);
          totalEmissiveRadiance+=eye*(vDye*(.30+1.0*beastLamp)+vec3(1.,.09,.01)*vBurn.z*(1.5+5.*vDye.g));
          // 受擊時輪廓和被打的一側閃亮，明暗保留；發怒時鬃的毛尖燒成紅色，死亡時全身發藍光
          totalEmissiveRadiance+=(vDye*.67*smoothstep(-.1,.9,vHit)+vec3(1.,.80,.62)*rim*.90)*vBurn.x+mix(vec3(.75,.02,.0),vec3(1.,.16,.02),vInfo.y)*max(vRaise.x,0.)*smoothstep(.02,.95,vInfo.y)*smoothstep(.70,.86,vRest.y)*2.3+mix(vec3(.12,.42,.95),vec3(.65,.95,1.),vBurn.y)*vBurn.y*(.35+.9*rim); }`);
  };
  material.customProgramCacheKey = () => 'beast-boar-rig';
  return material;
}
