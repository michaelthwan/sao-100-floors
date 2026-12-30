// 各野怪共用。每級一個 InstancedMesh，沿用野豬 3×4 骨矩陣、網點過渡和毛流光照。
// AI 協作，human_reviewed: false。
import * as THREE from 'three';
async function read(url) {
  const reply = await fetch(url, { signal:AbortSignal.timeout(12000) });
  if (!reply.ok) throw new Error(url.pathname + ' ' + reply.status);
  const buffer = await reply.arrayBuffer(), length = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length))), base = 4 + length;
  return head.levels.map(l => {
    const g = new THREE.BufferGeometry(), set = (name, Type, at, unit) => g.setAttribute(name, new THREE.BufferAttribute(new Type(buffer, base + at, l.n * 4), 4, unit)), p = new Int16Array(buffer, base + l.pos, l.n * 3), pos = new Float32Array(l.n * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = p[i] / 10000;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); set('normal', Int8Array, l.nor, true); set('dye', Uint8Array, l.col, true); set('bone', Uint8Array, l.bone, false); set('hold', Uint8Array, l.wei, true); set('info', Uint8Array, l.info, true);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buffer, base + l.index, l.m), 1)); return g;
  });
}
export function coat(map, lamp, BONES) {
  const material = new THREE.MeshStandardMaterial({ roughness:.84, metalness:0 });
  material.onBeforeCompile = s => {
    s.uniforms.beastLamp = lamp; s.uniforms.uBones = { value:map };
    s.vertexShader = `attribute vec4 dye, bone, hold, info; attribute vec2 slot; uniform highp sampler2D uBones; varying vec3 vDye, vRest, vBurn; varying vec4 vInfo; varying vec2 vRaise; varying float vHit;
      vec4 bT(float x){return texelFetch(uBones,ivec2(int(x+.5),int(slot.x+.5)),0);}
      void pose(inout vec3 p, inout vec3 n){
        vec4 glow=bT(${BONES * 3}.), sway=bT(${BONES * 3 + 1}.); vBurn=glow.xyz; vRaise=vec2(glow.w*(sway.w>.5&&bone.x>21.5?0.:1.),slot.y); vHit=dot(normalize(p.xz-vec2(0.,.1)),bT(${BONES * 3 + 2}.).xy); vInfo=info; vRest=p; vDye=dye.rgb*dye.rgb;

        float tip=info.y;
        p+=tip*tip*sway.xyz;
        p+=vec3(sign(p.x)*.050,.087,.046)*glow.w*tip*smoothstep(.64,.95,p.y);
        vec4 a=vec4(0.), b=a, c=a; vec4 k=bone*3.;
        a+=bT(k.x)*hold.x; b+=bT(k.x+1.)*hold.x; c+=bT(k.x+2.)*hold.x; a+=bT(k.y)*hold.y; b+=bT(k.y+1.)*hold.y; c+=bT(k.y+2.)*hold.y; a+=bT(k.z)*hold.z; b+=bT(k.z+1.)*hold.z; c+=bT(k.z+2.)*hold.z; a+=bT(k.w)*hold.w; b+=bT(k.w+1.)*hold.w; c+=bT(k.w+2.)*hold.w;
        vec4 q=vec4(p,1.); p=vec3(dot(a,q),dot(b,q),dot(c,q)); n=normalize(vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n)));
      }
      ` + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 bPos=position; pose(bPos,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=bPos;');
    s.fragmentShader = `varying vec3 vDye, vRest, vBurn; varying vec4 vInfo; varying vec2 vRaise; varying float vHit; uniform float beastLamp; float bLine;
      float bH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float bN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bH(i),bH(i+vec3(1,0,0)),f.x),mix(bH(i+vec3(0,1,0)),bH(i+vec3(1,1,0)),f.x),f.y),mix(mix(bH(i+vec3(0,0,1)),bH(i+vec3(1,0,1)),f.x),mix(bH(i+vec3(0,1,1)),bH(i+vec3(1,1,1)),f.x),f.y),f.z);}
      ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        // 遠近交替：兩級網格用互補的網點
        if(abs(vRaise.y)<.999){ float g=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(vRaise.y>0.?g>=vRaise.y:g<1.+vRaise.y) discard; }
        { // 毛的筆觸：順着毛流的短線，遠處淡去
          float far=length(vViewPosition), fine=1.-smoothstep(2.,6.,far), wide=1.-smoothstep(7.,20.,far); vec3 q=vRest+vec3(0.,-.47*vRest.z,0.);
          float thin=bN(q*vec3(110.,110.,15.))-.5, broad=bN(q*vec3(42.,42.,7.))-.5; bLine=(thin*fine*.35+broad*wide*.6)*vInfo.w;
          diffuseColor.rgb*=vDye*(1.+bLine*.72); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.34,vInfo.z);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 e=normalize(vViewPosition), dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal), r2=cross(normal,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(bLine)*r1+dFdy(bLine)*r2); normal=normalize(abs(det)*normal-g*.0022*vInfo.w); }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float eye=vInfo.x, rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          // 毛邊的絨光，用環境光的顏色
          totalEmissiveRadiance+=mix(vDye,vec3(.55,.68,.9),.5)*rim*.26*vInfo.w*(1.-beastLamp*.8);
          totalEmissiveRadiance+=eye*(vDye*(.30+1.0*beastLamp)+vec3(1.,.09,.01)*vBurn.z*(1.5+5.*vDye.g));

          totalEmissiveRadiance+=(vDye*.68*smoothstep(-.2,.85,vHit)+vec3(1.,.75,.47)*rim*.88)*vBurn.x;
          totalEmissiveRadiance+=mix(vec3(.95,.04,.006),vec3(1.,.37,.052),vInfo.y)*max(vRaise.x,0.)*smoothstep(.14,.64,vInfo.y)*smoothstep(.58,.89,vRest.y)*3.1;
          totalEmissiveRadiance+=mix(vec3(.12,.42,.95),vec3(.65,.95,1.),vBurn.y)*vBurn.y*(.35+.9*rim); }`);
  };
  material.customProgramCacheKey = () => 'foe-rig-' + BONES;
  return material;
}
const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), at = new THREE.Vector3(), big = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
const SWAP = [.76, .80], FADE = 300;   // 走出第二項（佔 near 的比例）換遠看版，走回第一項換近看版。換的 0.3 秒內兩級以網點互補，所以看不到跳變；其他時間只畫一級


export async function troop(kind, url, bones, animals, parent, kit, random) {
  const list = animals, shapes = await read(url), WIDE = bones * 3 + 3;
  const data = new Float32Array(WIDE * 4 * list.length), map = new THREE.DataTexture(data, WIDE, list.length, THREE.RGBAFormat, THREE.FloatType);
  const material = coat(map, kit.lamp, bones);
  const levels = shapes.map(g => {
    const mesh = new THREE.InstancedMesh(g, material, list.length), slot = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('slot', slot); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = true;
    for (let i = 0; i < list.length; i++) mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    parent.add(mesh); return { mesh, slot, n:0 };
  });
  animals.forEach((a, i) => { a.dye = new THREE.Color().setScalar(.88 + .22 * random()); a.dye.r *= .97 + .08 * random(); a.row = i; });
  // slot：資料圖的第幾行；網點的比例，正數為近看版佔多少，負數為遠看版佔多少
  const put = (l, a, part) => { const i = l.n++; l.mesh.setMatrixAt(i, m4); l.mesh.setColorAt(i, a.dye); l.slot.setXY(i, a.row, part); };
  return {
    kind, levels, animals,
    begin() { for (const l of levels) l.n = 0; },
    draw(a, fine, grow, far = fine ? 0 : 1) {
      m4.compose(at.set(a.x, a.y, a.z), quat.setFromAxisAngle(up, a.yaw + (a.kind === 'wolf' ? a.show ?? 0 : 0)), big.setScalar(grow));
      const now = a.time ?? 0, gone = now - (a.seenAt ?? -1e9); a.seenAt = now;
      a.near1 = a.near1 ? far < SWAP[1] : far < SWAP[0]; const to = a.near1 ? 1 : 0;
      a.blend = gone > 500 || a.blend === undefined ? to : Math.min(1, Math.max(0, a.blend + (to ? 1 : -1) * gone / FADE)); const k = a.blend;
      if (k > 0) put(levels[0], a, k); if (k < 1) put(levels[1], a, k - 1);
      data.set(a.body.out, a.row * WIDE * 4); map.needsUpdate = true;
    },
    end() { for (const l of levels) { l.mesh.count = l.n; l.mesh.visible = l.n > 0; if (l.n) l.mesh.instanceMatrix.needsUpdate = l.mesh.instanceColor.needsUpdate = l.slot.needsUpdate = true; } },
  };
}
