// 野豬和狼的材質：毛的明暗、眼睛發光、受擊閃白、發怒的紅光、死亡的藍光，以及頂點的腿、頭、尾動作。
// 頂點屬性：foot0 至 foot3 為各腳離原位多少，pose 為 [低頭, 轉頭, 搖尾, 提尾]，burn 為 [閃白, 死亡, 發怒]。
import * as THREE from 'three';

// shape 為 beast() 的結果，name 分開不同支點的著色器，lamp 為 kit.lamp
export function furry(shape, name, lamp) {
  const material = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.86, metalness:0 }), [hy, hz] = shape.pivot;
  material.onBeforeCompile = s => {
    s.uniforms.beastLamp = lamp;
    s.vertexShader = `attribute vec4 rig, pose; attribute vec3 foot0, foot1, foot2, foot3, burn; varying vec3 vBurn; varying float vEye; varying vec3 vRest;
      void beast(inout vec3 p, inout vec3 n){
        float L=rig.x, t=rig.y; vec3 f=L<.5?vec3(0.):L<1.5?foot0:L<2.5?foot1:L<3.5?foot2:foot3;
        // 腿：腳掌準確落在 CPU 給的位置，膝在提腳時彎起
        p+=f*t; p.z+=(L<2.5?1.:-1.)*4.*t*(1.-t)*max(f.y,0.)*.55; n.y+=dot(f.xz,n.xz)*2.*step(.02,t);
        float w=rig.z; if(w>0.){ float a=pose.x*w, b=pose.y*w, c=cos(a), d=sin(a); vec3 q=p-vec3(0.,${hy.toFixed(3)},${hz.toFixed(3)});
          q.yz=vec2(q.y*c-q.z*d,q.y*d+q.z*c); n.yz=vec2(n.y*c-n.z*d,n.y*d+n.z*c); c=cos(b); d=sin(b);
          q.xz=vec2(q.x*c+q.z*d,q.z*c-q.x*d); n.xz=vec2(n.x*c+n.z*d,n.z*c-n.x*d); p=q+vec3(0.,${hy.toFixed(3)},${hz.toFixed(3)}); }
        float k=max(rig.w,0.); p.x+=pose.z*k; p.y+=pose.w*k*.25; vEye=max(-rig.w,0.); vBurn=burn;
      }
      ` + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 bPos=position; vRest=position; beast(bPos,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=bPos;');
    s.fragmentShader = `varying float vEye; varying vec3 vRest, vBurn; uniform float beastLamp;
      float bH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float bN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bH(i),bH(i+vec3(1,0,0)),f.x),mix(bH(i+vec3(0,1,0)),bH(i+vec3(1,1,0)),f.x),f.y),mix(mix(bH(i+vec3(0,0,1)),bH(i+vec3(1,0,1)),f.x),mix(bH(i+vec3(0,1,1)),bH(i+vec3(1,1,1)),f.x),f.y),f.z);}
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { // 毛的明暗，順着身體方向；遠處淡去
          float far=length(vViewPosition), fine=1.-smoothstep(1.8,4.,far), near=1.-smoothstep(4.,10.,far); vec3 q=vRest+vec3(0.,.25*vRest.z,0.);
          float fur=mix(.5,bN(q*vec3(95.,95.,17.)),fine)*.6+bN(q*vec3(38.,38.,8.))*.4; diffuseColor.rgb*=mix(1.,.62+.76*fur,near*(1.-min(vEye,1.))); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*min(vEye,1.)*(.22+1.2*beastLamp+2.6*vBurn.z);\n// 受擊閃白，發怒時背鬃發紅光，死亡時全身發藍光\ntotalEmissiveRadiance+=vec3(1.,.62,.5)*vBurn.x*.55+vec3(1.,.09,.03)*vBurn.z*.8*(1.-min(vEye,1.))*smoothstep(.70,.98,vRest.y)*smoothstep(-.6,.1,vRest.z)+mix(vec3(.12,.42,.95),vec3(.65,.95,1.),vBurn.y)*vBurn.y*.8;');
  };
  material.customProgramCacheKey = () => 'beast-fight-' + name;
  return material;
}
