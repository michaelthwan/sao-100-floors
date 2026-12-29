// 房屋的材質。每塊的位置、尺寸、門窗和顏色都放在資料貼圖，頂點著色器按編號讀取。
import * as THREE from 'three';
import { COLS, MARGIN } from './houses-plan.js?v=8';

import { CHUNK } from './houses-shapes.js?v=8';

const WIDE = 1024;
export function table(count, texels, write) {
  const size = count * texels, rows = Math.max(1, Math.ceil(size / WIDE)), data = new Float32Array(WIDE * rows * 4);
  for (let i = 0; i < count; i++) data.set(write(i), i * texels * 4);
  const map = new THREE.DataTexture(data, WIDE, rows, THREE.RGBAFormat, THREE.FloatType);
  map.needsUpdate = true;
  return map;
}
export const volumeTable = volumes => table(volumes.length, 8, i => {
  const v = volumes[i];
  if (v.inn) return new Array(32).fill(0);
  return [v.x, v.z, v.c, v.s, v.w, v.h, v.d, v.y0, v.rise, v.floors, v.cols[0], v.cols[1], ...v.mask, v.ww, v.wh, v.sill, v.fh, v.wall, v.roof, v.house.shutter, v.style + v.seed * .98, ...v.lit, v.house.stone, 0, 0, 0];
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
    #define OWNER int(aId>>12u)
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
// 牆石、牆腳石、角石和窗門石共用同一套石色，近看才像同一批石料
const STONY = `
  uniform sampler2D uStone;
  vec3 stony(vec3 tint,vec2 q,float fine,out float h){
    vec3 k=min(texture2D(uStone,q*.36).rgb/vec3(.105,.081,.056),vec3(1.5)); float a=fabNoise(q*2.3)*.6+fabNoise(q*4.9)*.4, b=fabNoise(q*9.)*.6+fabNoise(q*19.)*.4;
    vec3 c=tint*(.60+.42*a+.26*b)*mix(vec3(1.),k,.55)*mix(vec3(.95,.97,1.01),vec3(1.05,1.,.93),smoothstep(.3,.7,fabNoise(q*1.1+3.)));
    c=mix(c,c*vec3(1.05,.93,.80),smoothstep(.48,.7,fabNoise(q*2.6+8.))*.40);
    c=mix(c,vec3(dot(c,vec3(.34)))*vec3(1.05,.98,.84)*.84,smoothstep(.50,.76,fabNoise(q*3.1+17.))*.22);
    h=(.018*a+.006*b)*fine; return mix(tint*.80,c,.35+.65*fine);
  }
  // 砌石。每行高低、每塊長短都不同。回傳石縫（0 為縫），slope 為圓邊的斜率，id 為每塊的編號
  float ashlar(vec2 p,float px,out vec2 slope,out float id){
    float y=p.y*2.78+.22*sin(p.y*2.1+1.), row=floor(y), f=fract(y), x=p.x*1.55+fabHash(vec2(row,3.))*9., i=floor(x), a=i+(fabHash(vec2(i,row))-.5)*.56, b;
    if(x<a){ b=a; i-=1.; a=i+(fabHash(vec2(i,row))-.5)*.56; } else { b=i+1.+(fabHash(vec2(i+1.,row))-.5)*.56; if(x>b){ a=b; i+=1.; b=i+1.+(fabHash(vec2(i+1.,row))-.5)*.56; } }
    vec2 lo=vec2((x-a)*.645,f*.36), hi=vec2((b-x)*.645,(1.-f)*.36), d=min(lo,hi)+(fabNoise(p*8.)-.5)*vec2(.026)+(fabNoise(p*23.)-.5)*.010;
    id=fabHash(vec2(i+.5,row+.5)); vec2 e=clamp(1.-d/.052,0.,1.);
    slope=e*e*mix(vec2(-1.),vec2(1.),step(lo,hi))*1.15*(1.-smoothstep(.012,.05,px));
    return mix(smoothstep(.001,.013+px,min(d.x,d.y)),.86,smoothstep(.02,.09,px));
  }
`;

// 展開一個體塊。turned 把局部向量轉到城鎮座標。
const grow = `
    vec4 t0=cellAt(0), t1=cellAt(1), t2=cellAt(2);
    vec3 size=t1.xyz;
    vec3 own=vec3(position.x*size.x*.5+aOff.x, position.y*size.y+aOff.y+aTag.x*t2.x+aOff.w*t2.x/(size.z*.5), position.z*size.z*.5+aOff.z);
    // 外挑樓層下方不要壓頂石，上方不要勒腳
    float kind=cellAt(5).w; if(aTag.y==2.&&mod(floor(kind/32.),2.)>.5||aTag.y==7.&&mod(floor(kind/64.),2.)>.5) own=vec3(0.,.5,0.);`;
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
  m.onBeforeCompile = s => patch(s, map, 8, bodyHead, '', bodyPlace);
  m.customProgramCacheKey = () => 'house-body-depth';
  return m;
}

// holes 為真時門窗處挖空，由窗和門的零件補上；否則直接畫出門窗。
export function bodySkin(map, holes, limestone, high, lamp) {
  const m = new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.92 });
  m.customProgramCacheKey = () => 'house-body3-' + (holes ? 'near' : 'far');
  m.onBeforeCompile = s => {
    s.uniforms.uStone = { value:limestone }; s.uniforms.uHigh = high; s.uniforms.uLamp = lamp;
    patch(s, map, 8, bodyHead + `
      varying vec4 vAt; varying vec3 vSpot; flat varying float vSideU;
      flat varying vec4 vFace, vHole, vSize; flat varying vec3 vWall, vRoof, vShut, vStone; flat varying vec2 vLook; flat varying float vLit;`,
    growNormal, bodyPlace + `
      vec4 t3=cellAt(3), t4=cellAt(4), t5=cellAt(5);
      vAt=vec4(own,aTag.y); vSpot=transformed; vSize=vec4(size,t2.x); vHole=t4;
      vSideU=step(.5,abs(normal.x))*(normal.x<0.?2.:1.)-step(.5,-normal.z)*.25; bool deep=abs(normal.x)>.5;
      // 面的門窗記號、欄數、樓層、面長
      vFace=vec4(deep?(normal.x>0.?t3.z:t3.w):(normal.z>0.?t3.x:t3.y), deep?t2.w:t2.z, t2.y, deep?size.z:size.x);
      vec4 t6=cellAt(6); vLit=deep?(normal.x>0.?t6.z:t6.w):(normal.z>0.?t6.x:t6.y);
      vWall=unpackTint(t5.x); vRoof=unpackTint(t5.y); vShut=unpackTint(t5.z); vStone=unpackTint(cellAt(7).x); vLook=vec2(floor(t5.w),fract(t5.w));`);
    s.fragmentShader = `
      varying vec4 vAt; varying vec3 vSpot; flat varying float vSideU;
      flat varying vec4 vFace, vHole, vSize; flat varying vec3 vWall, vRoof, vShut, vStone; flat varying vec2 vLook; flat varying float vLit;
       uniform float uHigh, uDetail, uLamp;
      ${noise}
${STONY}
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
          float fh=vHole.w, story=floor(v/fh), stoneLow=mod(floor(vLook.x/4.),2.)*step(v,fh-.06+.2*mod(floor(vLook.x/32.),2.)+.07*mod(floor(vLook.x/16.),2.))*step(part==3?1.:0.,.5);
          // 剝落的灰泥、石砌底層和轉角石
          // 有木架的樓層不露石。破口邊緣參差，灰泥有厚度
          float framed=mod(floor(vLook.x/16.),2.)*step(.5,step(fh,v)+step(63.9,vLook.x));
          // 三層雜點各轉一個角度，看不出方格。寬度按螢幕像素計，遠近都是平滑的圓邊
          vec2 slant=mat2(.80,.60,-.60,.80)*wallAt, askew=mat2(.47,-.88,.88,.47)*wallAt;
          float ragged=.80*fabNoise(slant*vec2(.62,.74)+vLook.y*50.)+.22*fabNoise(askew*2.3+7.)+.055*fabNoise(slant*6.1+3.), rim=max(fwidth(ragged),.0008);
          float up=v+vSpot.y-vAt.y;
          // 五棟中約一棟失修：由牆腳和轉角剝起，越近邊越多，牆中間保持完整
          float worn=step(.80,fract(vLook.y*7.13)), side0=vFace.w*.5-abs(u);
          float foot=(1.-smoothstep(.45,1.9,up+.9*(fabNoise(vec2(wallAt.x*.7,vLook.y*40.))-.5))), nook=(1.-smoothstep(.35,1.5,side0))*(1.-smoothstep(1.6,4.6,up));
          ragged+=worn*(.31*max(foot,nook)-.10)-(1.-worn)*(.22*smoothstep(.7,2.2,up)+.05)-.16*worn*smoothstep(1.6,4.6,up); float bare=clamp((ragged-.755)/rim+.5,0.,1.)*step(.22,vLook.y)*(1.-far)*(1.-framed);
          float plinth=part==7?1.:part==0&&far>0.?far*step(v+vSpot.y-vAt.y,.52):0.;
          // 下層刷上較深的同色，或上層露出木構
          float lower=mod(floor(vLook.x/8.),2.)*step(v,fh);
          tone*=mix(vec3(1.),vec3(.74,.64,.52),lower);
          if(mod(floor(vLook.x/16.),2.)>.5&&part!=7&&(v>fh||vLook.x>63.9)){
            float run=vFace.w-.24, cell=run/max(2.,floor(run/1.25)), k=abs(fract((u+run*.5)/cell+.5)-.5)*cell, post=1.-smoothstep(.075,.085+pu,k);
            float w=abs(mod(v,fh)-.09), rail=1.-smoothstep(.09,.10+pv,min(w,fh-w));
            float beam=max(post,rail)*(part==3?.9:1.);
            tone=mix(tone,vec3(.27,.165,.088)*(.80+.4*fabNoise(wallAt*vec2(9.,2.))),beam); relief+=.02*beam*close;
          }
          float stone=max(max(stoneLow,bare),plinth);
          if(stone>.01){
            vec2 lean; float id, grit, joint=ashlar(vec2(wallAt.x,up),max(pu,pv),lean,id);
            vec3 rock=stony(vStone*(.76+.40*id)*mix(vec3(1.09,1.,.86),vec3(1.,1.,.97),fract(id*7.3)),wallAt+id*5.,close,grit);
            rock*=mix(.34,1.,joint)*mix(1.,.86,plinth);
            tone=mix(tone,rock,stone);
            // 灰泥有厚度，斷口下緣有影
            tone*=mix(1.,mix(.42,1.,smoothstep(.75,.80,ragged)),bare*close*(1.-stoneLow)); relief=mix(relief,grit-.020*close,max(max(stoneLow,plinth),bare*smoothstep(.75,.79,ragged)));
            if(far<1.) carve=vec2(dot(lean,dFdx(wallAt)),dot(lean,dFdy(wallAt)))*(1.-far)*stone;
          }
          // 角石的底色，和近景的立體角石同樣長短，走近時不會變樣
          if(mod(floor(vLook.x/2.),2.)>.5&&part==0&&!(mod(floor(vLook.x/16.),2.)>.5&&(v>fh||vLook.x>63.9))){
            float row=floor(mod(v,fh)/fh*6.), side=vFace.w*.5-abs(u), first=step(0.,vSideU>.5?(vSideU>1.5?u:-u):(vSideU<-.1?-u:u)), reach=mix(.46,.60,abs(mod(row,2.)-first));
            float q=clamp((reach-side)/pu+.5,0.,1.), edge=fract(mod(v,fh)/fh*6.), seam=smoothstep(0.,.03+pv,min(edge,1.-edge)*fh/6.);
            float grit; vec3 rock=stony(vStone*(.86+.22*fabHash(vec2(row,first+vLook.y*9.))),wallAt,close,grit);
            tone=mix(tone,rock*mix(.45+.55*seam,.92,smoothstep(.02,.09,pv)),q); stone=max(stone,q);
          }
          // 灰泥：大片的赭色舊漬、由上而下的雨痕
          float old=smoothstep(.42,.80,fabNoise(wallAt*.34+vLook.y*70.))*(1.-stone);
          tone=mix(tone,tone*vec3(.93,.84,.68),old*(1.-far*.6));
          tone*=1.+(.24*fabNoise(wallAt*.8+vLook.y*20.)+.14*fabNoise(wallAt*2.6)-.21)*(1.-stone)*(1.-far*.5);
          tone=mix(tone,tone*vec3(.92,.83,.70),smoothstep(.55,.85,fabNoise(wallAt*vec2(.9,.4)+vLook.y*33.))*.55*(1.-stone)*(1.-far));
          tone*=1.-.20*(1.-stone)*close*smoothstep(.55,.85,fabNoise(vec2(wallAt.x*3.7,wallAt.y*.35)+3.))*smoothstep(0.,.6,fabNoise(wallAt*1.3));
          // 抹刀的起伏和細裂紋
          { float coat=(1.-stone)*close, hair=abs(fabNoise(wallAt*1.7+11.)*.7+fabNoise(wallAt*5.3)*.3-.5)+abs(fabNoise(wallAt*13.)-.5)*.03;
            relief+=(.022*fabNoise(wallAt*2.6)+.010*fabNoise(wallAt*vec2(6.,11.))+.0022*fabNoise(wallAt*46.))*coat;
            tone*=1.-.17*coat*(1.-smoothstep(0.,.010+pu*.6,hair))*smoothstep(.42,.60,fabNoise(wallAt*.7+5.));
            tone*=mix(1.22,1.,stone); }
          // 牆腳濺上的泥水
          float mud=(1.-smoothstep(.2,1.5,v+vSpot.y-vAt.y+(fabNoise(wallAt*2.1)-.5)*1.3))*(1.-far)*(1.-stone*.6);
          tone=mix(tone,tone*vec3(.56,.52,.40),mud*.80);
          // 牆腳、簷下和窄巷的暗部
          float top=vSize.y-v+(part==3||vSideU>.5?vSize.w*(1.-abs(vAt.z)/(vSize.z*.5)):0.), under=mod(floor(vLook.x/32.),2.);
          tone*=mix(1.,vSize.w>0.||under>.5?mix(.50,1.,smoothstep(-.05,1.15,top)):mix(.74,1.,smoothstep(.45,1.0,top)),1.-far*.6);
          tone*=.80+.20*smoothstep(-.1,.7,v+vSpot.y-vAt.y);
          if(part==0||part==7){
            float run=vFace.w-${MARGIN.toFixed(2)}, wide=run/vFace.y, slot=clamp(floor((u+run*.5)/wide),0.,vFace.y-1.);
            float du=u-((slot+.5)*wide-run*.5), dv=v-story*fh, bits=mod(vFace.x,262144.), door=floor(vFace.x/262144.)-1.;
            float hit=story>=0.&&story<vFace.z?has(bits,story*${COLS}.+slot):0.;
            vec2 half2=vec2(vHole.x*.5,vHole.y*.5);
            float y0=vHole.z, y1=vHole.z+vHole.y, hw=half2.x;
            bool entry=door==slot&&story==0.;
            if(entry){ hit=1.; hw=.55; y0=-.3; y1=min(2.15,fh-.22); }
            ${holes ? `if(hit>.5){
              if(part==7&&!entry) hw=-9.; if(abs(du)<hw&&dv>y0&&dv<y1) discard;
              // 窗邊的暗部，夜裡則染上窗光
              float q=length(vec2(max(abs(du)-hw,0.),max(max(dv-y1,y0-dv),0.)));
              tone*=1.-.34*exp(-q*7.)*(1.-far);
              if(!entry){ tone*=1.-vec3(.40,.44,.52)*step(dv,y0)*exp(-abs(dv-y0)*1.5)*smoothstep(.30,.72,fabNoise(vec2(wallAt.x*9.,wallAt.y*.45)))*smoothstep(hw+.22,hw+.05,abs(du));
                if(has(vLit,story*6.+slot)>.5){ float s=max(0.,1.-q/.62); glow=tone*vec3(1.,.46,.17)*(.34*s*s*(.3+.7*fract(vLook.y*57.+(story*6.+slot)*.371))); } }
            }` : `
            if(hit>.5){
              float wu=min(1.,hw*2./pu), hole=span(-hw,hw,du,pu)*wu*span(y0,y1,dv,pv);
              float trim=span(-hw-.13,hw+.13,du,pu)*span(y0-.1,y1+.14,dv,pv);
              tone=mix(tone,vec3(.76,.70,.59),trim*.8*min(1.,hw*2./pu));
              if(!entry&&mod(vLook.x,2.)>.5){ float s=span(hw*1.05,hw*2.,abs(du),pu)*span(y0,y1,dv,pv); tone=mix(tone,vShut*.92,s); }
              float bar=max(1.-smoothstep(.03,.03+pu,abs(du)),1.-smoothstep(.03,.03+pu,hw-abs(du)))*(1.-smoothstep(.02,.12,pu));
              vec3 pane=mix(vec3(.13,.17,.21)*(.6+.8*fract(vLook.y*31.+slot*.37+story*.21)),vec3(.20,.13,.075),bar);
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
          float slope=length(vec2(1.,vSize.w/(vSize.z*.5))), s=(vSize.z*.5+.62-abs(vAt.z))*slope;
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
    uniform highp sampler2D uShapes; varying vec2 vGlow; varying vec3 vRay; flat varying float vSwap;
    // 左右反轉的零件要倒過頂點次序，正面才會仍然向外
    vec4 shapeAt(int k){ int c=gl_VertexID%3, id=cellAt(1).x<0.?gl_VertexID-c+(3-c)%3:gl_VertexID, i=(int(aId&4095u)*${CHUNK}+id)*2+k; return texelFetch(uShapes,ivec2(i%${WIDE},i/${WIDE}),0); }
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
    // 瓦片：貼着斜面，由屋面長出來
    if(p2.w<0.){ own=shape*p1.xyz*vec3(1.,swell,1.); own.y+=own.z*p2.w-.05*(1.-swell); }
    vec3 transformed=vec3(own.x*cs+own.z*sn, own.y, -own.x*sn+own.z*cs)+p0.xyz;`;
const partNormal = `
    { vec4 a=cellAt(0), b=cellAt(1);
      #ifdef POOLED
        float w=shapeAt(0).w; vec3 facing=vec3(floor(w/65536.),floor(mod(w,65536.)/256.),mod(w,256.))/127.5-1.;
      #else
        vec3 facing=normal;
      #endif
      vec3 q=facing/b.xyz; float slope=cellAt(2).w; if(slope<0.) q.z-=slope*q.y; q=normalize(q); float cs=cos(a.w), sn=sin(a.w); objectNormal=vec3(q.x*cs+q.z*sn, q.y, -q.x*sn+q.z*cs); }`;
// 石、木、陶的近看質地。光滑度 -1 石，-2 直紋木，-3 橫紋木，-4 陶瓦。
const MATTER = `
        float bump=0.; vec3 mirror=vec3(0.);
        // 灰泥斷口的外緣，按雜點散開
        if(vGloss>.015&&vGloss<.07&&fabNoise(vOwn.xy*13.)*.62+fabNoise(vOwn.xy*41.)*.38<(vGloss-.016)/.036) discard;
        if(vGloss>.005&&vGloss<.07){ float mud=1.-smoothstep(.2,1.5,vSpot.y+(fabNoise(vOwn.xy*2.1+vGlow.y*9.)-.5)*1.3); diffuseColor.rgb*=vec3(1.,.95,.86)*mix(vec3(1.),vec3(.56,.52,.40),mud*.8)*(.88+.24*fabNoise(vOwn.xy*2.6)); }
        if(vGloss>.88){
          // 玻璃：前面映着天空，後面是窗簾和暗暖的房間
          vec3 d=normalize(vRay); float z=max(-d.z,.16), day=1.-clamp(uLamp,0.,1.);
          vec2 cloth=vOwn.xy+d.xy/z*.10, back=vOwn.xy+d.xy/z*1.5;
          vec2 pane=floor(vec2(vOwn.x*6.06+vOwn.y*4.04,vOwn.x*6.06-vOwn.y*4.04)); float tilt=fabHash(pane+floor(vGlow.y*97.))-.5;
          float open=.10+.24*fract(vGlow.y*13.), drape=step(.28,fract(vGlow.y*29.))*smoothstep(open,open+.03,abs(cloth.x)+.05*sin(cloth.y*3.));
          vec3 room=mix(vec3(.08,.05,.032),vec3(.34,.22,.12),smoothstep(-.8,2.,back.y))*(.6+.7*fabNoise(back*1.6+vGlow.y*9.));
          room=mix(room,vec3(.66,.59,.47)*(.60+.40*sin(cloth.x*52.+2.*sin(cloth.y*2.))),drape);
          float up=d.y+tilt*.16;
          vec3 sky=mix(vec3(.62,.72,.80),vec3(.22,.42,.70),smoothstep(0.,.75,up));
          sky=mix(sky,vec3(.95),smoothstep(.45,.75,fabNoise(vec2(d.x*4.+tilt*.6,up*7.)+vGlow.y*5.))*.35);
          sky=mix(vec3(.20,.17,.13),sky,smoothstep(-.05,.10,up+.12*(fabNoise(vec2(d.x*9.,2.))-.5)));
          diffuseColor.rgb=room; mirror=sky*day*(.10+.62*pow(1.-abs(d.z),3.))*(.55+.9*(tilt+.5));
        }
        if(vGloss<-.5){
          int matter=int(.5-vGloss); float fine=1.-smoothstep(9.,34.,length(vViewPosition)/uDetail);
          // 各面用同一條連續的算式取紋，倒角轉面時才不會斷成虛線
          vec2 q=vOwn.xy+vOwn.z*vec2(.71,.53)+vGlow.y*vec2(7.3,3.1);
          if(matter==1){ float grit; diffuseColor.rgb=stony(diffuseColor.rgb,q,fine,grit); bump=grit;
          } else if(matter<4){
            vec2 w=matter==2?q:q.yx; float g=fabNoise(w*vec2(26.,1.3))*.6+fabNoise(w*vec2(80.,4.))*.4, crack=smoothstep(.68,.76,fabNoise(w*vec2(22.,.9)+9.)), worn=smoothstep(.50,.78,fabNoise(w*vec2(7.,1.6)+4.));
            diffuseColor.rgb*=mix(1.,(.62+.76*g)*(1.-.58*crack),fine);
            diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.35+vec3(.045,.038,.028),worn*.6);
            bump=(.004*g-.006*crack)*fine;
          } else {
            float g=fabNoise(vOwn.xz*vec2(24.,14.)+vGlow.y*50.), soot=smoothstep(.52,.8,fabNoise(vSpot.xz*1.1+3.));
            diffuseColor.rgb*=mix(1.,.82+.34*g,fine)*(1.-.30*soot); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.36,.27)*(.6+.6*g),smoothstep(.66,.86,fabNoise(vOwn.xz*5.+vGlow.y*90.))*.35*fine);
            bump=.003*g*fine;
          }
        }`;
// shared：{ eye, cloth, lamp, shapes, leaves }。leafy 為樹，用葉片的鏤空圖。
function dress(m, shared, leafy) {
  m.defines = { ...m.defines, [leafy ? 'LEAFY' : 'POOLED']:1 };
  return s => Object.assign(s.uniforms, { uEye:{ value:shared.eye }, uCloth:shared.cloth, uLamp:shared.lamp, uShapes:{ value:shared.shapes }, uLeaf:{ value:shared.leaves }, uStone:{ value:shared.stone } });
}
export function partSkin(map, shared, leafy) {
  const m = new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.85 }), link = dress(m, shared, leafy);
  if (leafy) { m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide; }
  m.customProgramCacheKey = () => 'house-part' + (leafy ? '-leaf' : '');
  m.onBeforeCompile = s => {
    link(s);
    patch(s, map, 3, partHead + 'varying vec3 vTint, vSpot; varying float vGloss;\n#ifdef POOLED\nvarying vec3 vOwn, vFlat;\n#endif\n', partNormal, partPlace + `
      #ifdef POOLED
        vec3 facingOwn; vec4 look=shapeAt(1); vec3 tint=unpackTint(look.x), mark=look.yzw;
        // 換級的零件：mark.x 另記換級距離，正為近形，負為遠形。兩形在三公尺內逐點交替
        { float code=floor(mark.x/4.); mark.x-=4.*code; float at=floor(code/2.), t=smoothstep(at-3.,at,distance(p0.xyz,uEye)/uDetail); vSwap=code<.5?0.:mod(code,2.)>.5?-1.-t:1.+t; } { float w=shapeAt(0).w; facingOwn=abs(vec3(floor(w/65536.),floor(mod(w,65536.)/256.),mod(w,256.))/127.5-1.); }
        vGlow=vec2(mark.z*max(p2.w,0.),p1.w); vOwn=own; vFlat=facingOwn; { vec3 d=transformed-uEye; vRay=vec3(d.x*cs-d.z*sn,d.y,d.x*sn+d.z*cs); }
      #else
        vec3 tint=aTint, mark=aMark;
      #endif
      vTint=tint*(mark.x>1.5?unpackTint(p2.y):mark.x>.5?unpackTint(p2.x):vec3(1.))*(mark.x>1.5&&mark.y>=0.&&mark.y<.07?1.06:mark.y<-1.5&&mark.y>-3.5?.72+.42*fract(p1.w*7.3):.94+.12*p1.w); vGloss=mark.y; vSpot=transformed;`);
    s.fragmentShader = 'uniform float uDetail, uLamp; varying vec3 vTint, vSpot; varying float vGloss;\n#ifdef LEAFY\nvarying vec2 vLeaf; uniform sampler2D uLeaf; uniform vec3 uEye;\n#else\nvarying vec2 vGlow; varying vec3 vOwn, vFlat, vRay; flat varying float vSwap;\n#endif\n' + noise + (leafy ? '' : STONY) + s.fragmentShader
      .replace('#include <map_fragment>', `
        float close=1.-smoothstep(14.,46.,length(vViewPosition)/uDetail);
        diffuseColor.rgb=vTint*(1.+(fabNoise(vec2(vSpot.x+vSpot.z,vSpot.y*.35)*17.)-.5)*.22*close*(1.-max(vGloss,0.)));
        ${leafy ? '' : `if(vSwap!=0.){ float grain=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), t=abs(vSwap)-1.; if(vSwap>0.?grain<t:grain>=t) discard; }` + MATTER}
        #ifdef LEAFY
        { vec4 leaf=texture2D(uLeaf,vLeaf);
          // 側對鏡頭的葉片會縮成長刺，所以越側越稀疏
          float facing=abs(dot(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),normalize(vViewPosition)));
          float gone=smoothstep(57.,69.,distance(vSpot,uEye)/uDetail); if(gone>0.&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<gone) discard;
          if(leaf.a<(vLeaf.x>.06?mix(1.02,.42,smoothstep(.10,.34,facing)):.42)) discard; if(vLeaf.x>.06) diffuseColor.rgb*=.45+.75*leaf.rgb; }
        #endif`)
      // 窗光由屋內某處的燈照出，靠近燈的一邊較亮
      .replace('#include <emissivemap_fragment>', leafy ? '#include <emissivemap_fragment>' : `#include <emissivemap_fragment>
        totalEmissiveRadiance+=mirror; float carry=${CARRY};
        if(vGlow.x>.001) totalEmissiveRadiance+=${amber}*${GLOW}*uLamp*vGlow.x*carry*mix(1.,.55+.75*fabNoise(vec2(dot(vSpot.xz,vec2(1.)),vSpot.y)*1.7+vGlow.y*40.),close);`)
      // 葉片正反面同樣受光
      .replace('#include <normal_fragment_begin>', leafy ? '#include <normal_fragment_begin>\nif(vLeaf.x>.06) normal*=faceDirection;' : '#include <normal_fragment_begin>')
      .replace('#include <normal_fragment_maps>', leafy ? '#include <normal_fragment_maps>' : '#include <normal_fragment_maps>\nif(bump!=0.) normal=fabBump(-vViewPosition,normal,bump,vec2(0.));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.86,.16,clamp(vGloss,0.,1.));');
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
