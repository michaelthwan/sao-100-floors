// 房屋的材質。每塊的位置、尺寸、門窗和顏色都放在資料貼圖，頂點著色器按編號讀取。
import * as THREE from 'three';
import { COLS, MARGIN } from './houses-plan.js?v=4';

import { CHUNK } from './houses-shapes.js?v=5';

const WIDE = 1024;
export function table(count, texels, write) {
  const size = count * texels, rows = Math.max(1, Math.ceil(size / WIDE)), data = new Float32Array(WIDE * rows * 4);
  for (let i = 0; i < count; i++) data.set(write(i), i * texels * 4);
  const map = new THREE.DataTexture(data, WIDE, rows, THREE.RGBAFormat, THREE.FloatType);
  map.needsUpdate = true;
  return map;
}
export const volumeTable = volumes => table(volumes.length, 7, i => {
  const v = volumes[i];
  if (v.inn) return new Array(28).fill(0);
  return [v.x, v.z, v.c, v.s, v.w, v.h, v.d, v.y0, v.rise, v.floors, v.cols[0], v.cols[1], ...v.mask, v.ww, v.wh, v.sill, v.fh, v.wall, v.roof, v.house.shutter, v.style + v.seed * .98, ...v.lit];
});
// 第三格的後兩項：可見距離、燈火亮度
export const partTable = (parts, reach) => table(parts.length, 3, i => {
  const p = parts[i];
  return [p.x, p.y, p.z, p.turn, p.sx, p.sy, p.sz, p.seed, p.a, p.b, reach[p.kind] * (p.kind === 'awning' ? -1 : 1), p.lit];
});
export const shapeTable = texels => {
  const rows = Math.ceil(texels.length / 4 / WIDE), data = new Float32Array(WIDE * rows * 4);
  data.set(texels);
  const map = new THREE.DataTexture(data, WIDE, rows, THREE.RGBAFormat, THREE.FloatType);
  map.needsUpdate = true;
  return map;
};
// 燈火的顏色和強度，夜裡超過 1，由後期製作柔光。與 kit.lamp 同一物件。
const amber = 'vec3(1.,.30,.055)', GLOW = 1.9;
// 窗小於一個像素時，亮度會被平均掉，所以按像素的實際大小補回，最多到 4。
const CARRY = '(1.+1.1*smoothstep(.12,.70,length(dFdx(vViewPosition.xy))))';

const read = `
  uniform highp sampler2D uTable;
  attribute uint aId;
  #ifdef POOLED
    #define OWNER int(aId>>9u)
  #else
    #define OWNER int(aId)
  #endif
  vec4 cellAt(int k){ int i=OWNER*TEXELS+k; return texelFetch(uTable,ivec2(i%${WIDE},i/${WIDE}),0); }
  vec3 unpackTint(float v){ vec3 c=vec3(floor(v/65536.),floor(mod(v,65536.)/256.),mod(v,256.))/255.; return pow(c,vec3(2.2)); }`;
const noise = `
  float fabHash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
  float fabNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(fabHash(i),fabHash(i+vec2(1.,0.)),f.x),mix(fabHash(i+vec2(0.,1.)),fabHash(i+vec2(1.)),f.x),f.y);}
  // 石紋的斜率。直接對貼圖結果用 dFdx 會每兩像素跳動，近看成雜點。
  float hewn(sampler2D m,vec2 p,vec2 gx,vec2 gy){ return smoothstep(.38,1.28,dot(textureGrad(m,p,gx,gy).rgb/vec3(.63,.58,.52),vec3(.3,.6,.1))); }
  vec2 hewnSlope(sampler2D m,vec2 p){ vec2 gx=dFdx(p),gy=dFdy(p); return .5*vec2(hewn(m,p+gx,gx,gy)-hewn(m,p-gx,gx,gy),hewn(m,p+gy,gx,gy)-hewn(m,p-gy,gx,gy)); }
  vec3 fabBump(vec3 at,vec3 n,float h,vec2 more){
    vec3 sx=dFdx(at),sy=dFdy(at),r1=cross(sy,n),r2=cross(n,sx);
    float det=dot(sx,r1);
    return normalize(abs(det)*n-sign(det)*((dFdx(h)+more.x)*r1+(dFdy(h)+more.y)*r2)+1e-9*n);
  }
`;
export const noiseGLSL = noise;

// 展開一個體塊。turned 把局部向量轉到城鎮座標。
const grow = `
    vec4 t0=cellAt(0), t1=cellAt(1), t2=cellAt(2);
    vec3 size=t1.xyz;
    vec3 own=vec3(position.x*size.x*.5+aOff.x, position.y*size.y+aOff.y+aTag.x*t2.x+aOff.w*t2.x/(size.z*.5), position.z*size.z*.5+aOff.z);`;
const growNormal = `
    vec3 on=normal; { vec4 q=cellAt(1), r=cellAt(2); if(aTag.z>.5) on*=vec3(1.,q.z*.5,r.x); vec4 c=cellAt(0); vec3 ownNormal=normalize(on); objectNormal=vec3(ownNormal.x*c.z-ownNormal.z*c.w, ownNormal.y, ownNormal.x*c.w+ownNormal.z*c.z); }`;

// 與 kit.detail 同值，由 houses.js 更新
export const detail = { value:1 };
function patch(shader, map, texels, head, normalCode, beginCode) {
  shader.uniforms.uDetail = detail;
  shader.uniforms.uTable = { value:map };
  shader.vertexShader = `#define TEXELS ${texels}\n` + read + head + '\n' + shader.vertexShader
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${normalCode}`)
    .replace('#include <begin_vertex>', beginCode);
}
const bodyHead = '\nattribute vec4 aOff; attribute vec3 aTag;\n';
const bodyPlace = `${grow}
    vec3 transformed=vec3(t0.x+own.x*t0.z-own.z*t0.w, t1.w+own.y, t0.y+own.x*t0.w+own.z*t0.z);`;

export function bodyDepth(map) {
  const m = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking });
  m.onBeforeCompile = s => patch(s, map, 7, bodyHead, '', bodyPlace);
  m.customProgramCacheKey = () => 'house-body-depth';
  return m;
}

// holes 為真時門窗處挖空，由窗和門的零件補上；否則直接畫出門窗。
export function bodySkin(map, holes, limestone, high, lamp) {
  const m = new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.92 });
  m.customProgramCacheKey = () => 'house-body-' + (holes ? 'near' : 'far');
  m.onBeforeCompile = s => {
    s.uniforms.hewnMap = { value:limestone }; s.uniforms.uHigh = high; s.uniforms.uLamp = lamp;
    patch(s, map, 7, bodyHead + `
      varying vec4 vAt; varying vec3 vSpot; flat varying float vSideU;
      flat varying vec4 vFace, vHole, vSize; flat varying vec3 vWall, vRoof, vShut; flat varying vec2 vLook; flat varying float vLit;`,
    growNormal, bodyPlace + `
      vec4 t3=cellAt(3), t4=cellAt(4), t5=cellAt(5);
      vAt=vec4(own,aTag.y); vSpot=transformed; vSize=vec4(size,t2.x); vHole=t4;
      vSideU=step(.5,abs(normal.x)); bool deep=abs(normal.x)>.5;
      // 面的門窗記號、欄數、樓層、面長
      vFace=vec4(deep?(normal.x>0.?t3.z:t3.w):(normal.z>0.?t3.x:t3.y), deep?t2.w:t2.z, t2.y, deep?size.z:size.x);
      vec4 t6=cellAt(6); vLit=deep?(normal.x>0.?t6.z:t6.w):(normal.z>0.?t6.x:t6.y);
      vWall=unpackTint(t5.x); vRoof=unpackTint(t5.y); vShut=unpackTint(t5.z); vLook=vec2(floor(t5.w),fract(t5.w));`);
    s.fragmentShader = `
      varying vec4 vAt; varying vec3 vSpot; flat varying float vSideU;
      flat varying vec4 vFace, vHole, vSize; flat varying vec3 vWall, vRoof, vShut; flat varying vec2 vLook; flat varying float vLit;
      uniform sampler2D hewnMap; uniform float uHigh, uDetail, uLamp;
      ${noise}
      float has(float bits,float k){ return mod(floor(bits/exp2(k)+.0001),2.); }
      float span(float a,float b,float x,float px){ return clamp((x-a)/px+.5,0.,1.)*clamp((b-x)/px+.5,0.,1.); }
      ` + s.fragmentShader.replace('#include <map_fragment>', `
        float relief=0., shine=0.; vec2 carve=vec2(0.); vec3 glow=vec3(0.);
        float far=smoothstep(70.,260.,length(vViewPosition)/uDetail), close=1.-smoothstep(22.,64.,length(vViewPosition)/uDetail);
        int part=int(vAt.w+.5);
        vec3 tone=vWall;
        if(part==0||part==3||part==7){
          float u=vSideU>.5?vAt.z:vAt.x, v=vAt.y;
          vec2 wallAt=vec2(u+vLook.y*37.,v+vSpot.y-vAt.y);
          float pu=max(fwidth(u),.001), pv=max(fwidth(v),.001);
          float broad=fabNoise(wallAt*.55), grain=fabNoise(wallAt*3.1)*.6+fabNoise(wallAt*11.)*.4;
          tone*=.93+.09*broad+.07*(grain-.4)*close;
          tone*=.93+.07*smoothstep(.15,.6,fabNoise(vec2(wallAt.x*2.3,wallAt.y*.22)));
          relief=.010*grain*close;
          float fh=vHole.w, story=floor(v/fh), stoneLow=mod(floor(vLook.x/4.),2.)*step(v,fh-.06)*step(part==3?1.:0.,.5);
          // 剝落的灰泥、石砌底層和轉角石
          float bare=smoothstep(.70,.74,fabNoise(wallAt*.62+vLook.y*50.)+.10*fabNoise(wallAt*5.))*step(.45,vLook.y)*(1.-far);
          float plinth=part==7?1.:part==0&&far>0.?far*step(v+vSpot.y-vAt.y,.42):0.;
          // 下層刷上較深的同色，或上層露出木構
          float lower=mod(floor(vLook.x/8.),2.)*step(v,fh);
          tone*=mix(vec3(1.),vec3(.74,.64,.52),lower);
          if(vLook.x>15.9&&part!=7&&v>fh){
            float run=vFace.w-.24, cell=run/max(2.,floor(run/1.25)), k=abs(fract((u+run*.5)/cell+.5)-.5)*cell, post=1.-smoothstep(.075,.085+pu,k);
            float w=abs(mod(v,fh)-.09), rail=1.-smoothstep(.09,.10+pv,min(w,fh-w));
            float beam=max(post,rail)*(part==3?.9:1.);
            tone=mix(tone,vec3(.235,.145,.085)*(.85+.3*fabNoise(wallAt*vec2(9.,2.))),beam); relief+=.02*beam*close;
          }
          float stone=max(max(stoneLow,bare),plinth);
          if(stone>.01){
            vec2 q=wallAt/vec2(3.1,3.3);
            vec3 rock=texture2D(hewnMap,q).rgb/vec3(.63,.58,.52);
            float level=dot(rock,vec3(.3,.6,.1));
            tone=mix(tone,mix(vec3(.62,.55,.44),vec3(.36,.31,.25)*(.8+.5*fract(vLook.y*13.)),plinth)*mix(1.,pow(max(level,.1),1.25),1.-far*.7),stone);
            relief=mix(relief,.006*(1.-far)-.012*(1.-stone),stone); if(far<1.) carve=hewnSlope(hewnMap,q)*.012*(1.-far)*stone;
          }
          if(mod(floor(vLook.x/2.),2.)>.5&&part==0){
            float row=floor(v/.36), side=vFace.w*.5-abs(u), reach=.34+.17*mod(row+step(.5,vSideU),2.);
            float q=clamp((reach-side)/pu+.5,0.,1.)*(1.-stoneLow), seam=smoothstep(.0,.03+pv,min(fract(v/.36),1.-fract(v/.36))*.36);
            tone=mix(tone,vec3(.66,.58,.46)*(.9+.2*fabHash(vec2(row,vLook.y*9.)))*mix(1.,.62+.38*seam,1.-far),q);
            relief+=q*.022*seam*close;
          }
          // 牆腳、簷下和窄巷的暗部
          tone*=.80+.20*smoothstep(-.1,.7,v+vSpot.y-vAt.y);
          if(part==0){
            float run=vFace.w-${MARGIN.toFixed(2)}, wide=run/vFace.y, slot=clamp(floor((u+run*.5)/wide),0.,vFace.y-1.);
            float du=u-((slot+.5)*wide-run*.5), dv=v-story*fh, bits=mod(vFace.x,262144.), door=floor(vFace.x/262144.)-1.;
            float hit=story>=0.&&story<vFace.z?has(bits,story*${COLS}.+slot):0.;
            vec2 half2=vec2(vHole.x*.5,vHole.y*.5);
            float y0=vHole.z, y1=vHole.z+vHole.y, hw=half2.x;
            bool entry=door==slot&&story==0.;
            if(entry){ hit=1.; hw=.55; y0=-.3; y1=min(2.15,fh-.22); }
            ${holes ? `if(hit>.5&&abs(du)<hw&&dv>y0&&dv<y1) discard;` : `
            if(hit>.5){
              float wu=min(1.,hw*2./pu), hole=span(-hw,hw,du,pu)*wu*span(y0,y1,dv,pv);
              float trim=span(-hw-.13,hw+.13,du,pu)*span(y0-.1,y1+.14,dv,pv);
              tone=mix(tone,vec3(.76,.70,.59),trim*.8*min(1.,hw*2./pu));
              if(!entry&&mod(vLook.x,2.)>.5){ float s=span(hw*1.05,hw*2.,abs(du),pu)*span(y0,y1,dv,pv); tone=mix(tone,vShut*.92,s); }
              float bar=max(1.-smoothstep(.03,.03+pu,abs(du)),1.-smoothstep(.03,.03+pu,hw-abs(du)))*(1.-smoothstep(.02,.12,pu));
              vec3 pane=mix(vec3(.030,.055,.085),vec3(.14,.09,.055),bar);
              tone=mix(tone,entry?vShut*.42+vec3(.03,.02,.01):pane,hole*.94);
              shine=hole*(1.-bar);
              if(!entry&&has(vLit,story*6.+slot)>.5){
                float level=.3+.7*fract(vLook.y*57.+(story*6.+slot)*.371);
                glow=${amber}*${GLOW}*hole*(1.-bar*.8)*level*mix(.62,1.,fract(level*7.));
              }
            }`}
          }
          // 從空中看時，牆面和窄巷偏冷偏暗，屋頂保持明亮
          float deepness=1.-smoothstep(.0,5.6,vSpot.y);
          tone*=mix(vec3(1.),mix(vec3(.48,.54,.62),vec3(.20,.25,.34),deepness),far*uHigh);
        } else if(part==1){
          tone=vRoof*(.93+.10*fabNoise(vSpot.xz*.5));
          // 近看有石灰板縫和雨漬
          vec2 q=vAt.xz/1.45+vLook.y*7.; vec2 g=.5-abs(fract(q)-.5); float px=max(fwidth(q.x),fwidth(q.y));
          float seam=smoothstep(.004,.018+px,min(g.x,g.y)), worn=fabNoise(vSpot.xz*1.3)*.6+fabNoise(vSpot.xz*5.)*.4;
          tone*=mix((.70+.10*fabHash(floor(q))+.12*worn)*mix(.80,1.,seam),1.,far*max(uHigh,.35));
          float rim=min(vSize.x*.5-abs(vAt.x),vSize.z*.5-abs(vAt.z));
          tone*=mix(1.,.80,1.-smoothstep(.3,.75,rim));
          relief=.008*fabNoise(vSpot.xz*7.)*close;
        } else if(part==2){
          vec2 q=vec2(abs(vAt.x)>vSize.x*.5-.35&&abs(vAt.z)<vSize.z*.5-.3?vAt.z:vAt.x,vAt.y);
          float block=floor(q.x/.92+vLook.y*9.), gap=abs(fract(q.x/.92+vLook.y*9.)-.5);
          tone=mix(vec3(.78,.71,.59),vWall,.5)*(.95+.10*fabHash(vec2(block,vLook.y)));
          tone*=mix(1.,.72+.28*smoothstep(.0,.012+fwidth(q.x),.5-gap),close);
          tone=mix(tone,vRoof*1.03,far*.7);
        } else if(part==4){
          // 筒瓦：直行圓拱，每列下緣壓住下一列
          float slope=length(vec2(1.,vSize.w/(vSize.z*.5))), s=(vSize.z*.5+.42-abs(vAt.z))*slope;
          float cw=.27, ch=.40, along=vAt.x/cw, col=floor(along), k=fract(along)-.5, row=floor(s/ch+.13*fabHash(vec2(col,3.))), t=fract(s/ch+.13*fabHash(vec2(col,3.)));
          float px=max(fwidth(vAt.x)/cw,fwidth(s)/ch), sharp=1.-smoothstep(.25,.9,px), hump=sqrt(max(0.,1.-3.4*k*k));
          float id=fabHash(vec2(col,row+vLook.y*31.));
          tone=vRoof*(.80+.30*fabNoise(vAt.xz*.6+vLook.y*20.))*(.88+.24*fract(vLook.y*31.))*mix(1.,.78+.42*id,.2+.8*sharp);
          tone=mix(tone,tone*vec3(1.16,1.10,.92),step(.86,id)*sharp*.7);
          tone*=mix(1.,(.50+.50*smoothstep(.0,.55,hump))*(1.-.34*smoothstep(.86,1.,t)),sharp);
          relief=(.055*hump+.022*(1.-t))*sharp;
        } else if(part==5) tone=vec3(.20,.13,.085);
        else tone=vec3(.25,.155,.09);
        diffuseColor.rgb=tone;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(part==4?.74:.92,.22,shine);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=glow*uLamp*${CARRY};`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(relief!=0.||carve!=vec2(0.)) normal=fabBump(-vViewPosition,normal,relief,carve);');
  };
  return m;
}

// ---- 零件。POOLED 為合併後的零件：aId 含零件編號和小塊編號，頂點由貼圖讀取。
const partHead = `
  uniform vec3 uEye; uniform float uCloth, uDetail;
  #ifdef POOLED
    uniform highp sampler2D uShapes; varying vec2 vGlow;
    vec4 shapeAt(int k){ int i=(int(aId&511u)*${CHUNK}+gl_VertexID)*2+k; return texelFetch(uShapes,ivec2(i%${WIDE},i/${WIDE}),0); }
  #else
    attribute vec3 aTint, aMark; attribute vec2 aLeaf; varying vec2 vLeaf;
  #endif
`;
const partPlace = `
    #ifdef POOLED
      vec3 shape=shapeAt(0).xyz;
    #else
      vec3 shape=position; vLeaf=aLeaf;
    #endif
    vec4 p0=cellAt(0), p1=cellAt(1), p2=cellAt(2);
    float cs=cos(p0.w), sn=sin(p0.w), reach=abs(p2.z)*uDetail;
    // 到達可見距離前由零長出來，不會突然彈現
    float swell=1.-smoothstep(reach*.84,reach*.97,distance(p0.xyz,uEye));
    vec3 own=shape*p1.xyz*vec3(mix(.6,1.,swell),mix(.6,1.,swell),swell)*(p2.z<0.?uCloth:1.);
    vec3 transformed=vec3(own.x*cs+own.z*sn, own.y, -own.x*sn+own.z*cs)+p0.xyz;`;
const partNormal = `
    { vec4 a=cellAt(0), b=cellAt(1);
      #ifdef POOLED
        float w=shapeAt(0).w; vec3 facing=vec3(floor(w/65536.),floor(mod(w,65536.)/256.),mod(w,256.))/127.5-1.;
      #else
        vec3 facing=normal;
      #endif
      vec3 q=normalize(facing/b.xyz); float cs=cos(a.w), sn=sin(a.w); objectNormal=vec3(q.x*cs+q.z*sn, q.y, -q.x*sn+q.z*cs); }`;
// shared：{ eye, cloth, lamp, shapes, leaves }。leafy 為樹，用葉片的鏤空圖。
function dress(m, shared, leafy) {
  m.defines = { ...m.defines, [leafy ? 'LEAFY' : 'POOLED']:1 };
  return s => Object.assign(s.uniforms, { uEye:{ value:shared.eye }, uCloth:shared.cloth, uLamp:shared.lamp, uShapes:{ value:shared.shapes }, uLeaf:{ value:shared.leaves } });
}
export function partSkin(map, shared, leafy) {
  const m = new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.85 }), link = dress(m, shared, leafy);
  if (leafy) { m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide; }
  m.customProgramCacheKey = () => 'house-part' + (leafy ? '-leaf' : '');
  m.onBeforeCompile = s => {
    link(s);
    patch(s, map, 3, partHead + 'varying vec3 vTint, vSpot; varying float vGloss;\n', partNormal, partPlace + `
      #ifdef POOLED
        vec4 look=shapeAt(1); vec3 tint=unpackTint(look.x), mark=look.yzw;
        vGlow=vec2(mark.z*p2.w,p1.w);
      #else
        vec3 tint=aTint, mark=aMark;
      #endif
      vTint=tint*(mark.x>1.5?unpackTint(p2.y):mark.x>.5?unpackTint(p2.x):vec3(1.))*(.94+.12*p1.w); vGloss=mark.y; vSpot=transformed;`);
    s.fragmentShader = 'uniform float uDetail, uLamp; varying vec3 vTint, vSpot; varying float vGloss;\n#ifdef LEAFY\nvarying vec2 vLeaf; uniform sampler2D uLeaf;\n#else\nvarying vec2 vGlow;\n#endif\n' + noise + s.fragmentShader
      .replace('#include <map_fragment>', `
        float close=1.-smoothstep(14.,46.,length(vViewPosition)/uDetail);
        diffuseColor.rgb=vTint*(1.+(fabNoise(vec2(vSpot.x+vSpot.z,vSpot.y*.35)*17.)-.5)*.22*close*(1.-vGloss));
        #ifdef LEAFY
        { vec4 leaf=texture2D(uLeaf,vLeaf);
          // 側對鏡頭的葉片會縮成長刺，所以越側越稀疏
          float facing=abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition)));
          if(leaf.a<(vLeaf.x>.06?mix(1.02,.42,smoothstep(.10,.34,facing)):.42)) discard; if(vLeaf.x>.06) diffuseColor.rgb*=.45+.75*leaf.rgb; }
        #endif`)
      // 窗光由屋內某處的燈照出，靠近燈的一邊較亮
      .replace('#include <emissivemap_fragment>', leafy ? '#include <emissivemap_fragment>' : `#include <emissivemap_fragment>
        float carry=${CARRY};
        if(vGlow.x>.001) totalEmissiveRadiance+=${amber}*${GLOW}*uLamp*vGlow.x*carry*mix(1.,.55+.75*fabNoise(vec2(dot(vSpot.xz,vec2(1.)),vSpot.y)*1.7+vGlow.y*40.),close);`)
      // 葉片正反面同樣受光
      .replace('#include <normal_fragment_begin>', leafy ? '#include <normal_fragment_begin>\nif(vLeaf.x>.06) normal*=faceDirection;' : '#include <normal_fragment_begin>')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.86,.16,vGloss);');
  };
  return m;
}
export function partDepth(map, shared, leafy) {
  const m = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking }), link = dress(m, shared, leafy);
  m.customProgramCacheKey = () => 'house-part-depth' + (leafy ? '-leaf' : '');
  m.onBeforeCompile = s => {
    link(s);
    patch(s, map, 3, partHead, '', partPlace);
    if (leafy) s.fragmentShader = 'varying vec2 vLeaf; uniform sampler2D uLeaf;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if(texture2D(uLeaf,vLeaf).a<.42) discard;');
  };
  return m;
}
