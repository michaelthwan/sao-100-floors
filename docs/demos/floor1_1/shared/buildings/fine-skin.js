// 精細店鋪的材質。頂點資料帶著遮蔽、燈光、磨損和露底程度，像素端再加石紋、木紋、污漬和細部起伏。
// 貼圖全部沿用：floor-090 的石面和橡木（CC0）、floor-001 的灰泥法線。
// 頂點資料經抗鋸齒內插後可能略小於零，用前一律先夾住，否則會出現白斑。
import * as THREE from 'three';
import { relief } from './fine-relief.js';
const NOISE = `
varying vec3 vP; varying vec3 vON; varying vec4 vDat; varying vec3 vEx; uniform float uLamp, uTime; uniform vec3 uDay; uniform sampler2D tN; uniform sampler2D tC;
float hh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fb(vec3 p){ return vn(p)*.5+vn(p*2.13+3.1)*.3+vn(p*4.7+9.)*.2; }
uniform sampler2D tR, tRN; float px;
vec3 rock(vec3 p){ vec3 w=pow(abs(vON),vec3(5.)); w/=max(w.x+w.y+w.z,1e-4); vec3 t=texture2D(tR,p.zy).rgb*w.x+texture2D(tR,p.xz).rgb*w.y+texture2D(tR,p.xy).rgb*w.z; return t/vec3(.105,.081,.056); }
vec2 rockN(vec3 p,float k){ vec3 an=abs(vON); vec2 u=an.x>max(an.y,an.z)?p.zy:an.y>an.z?p.xz:p.xy; vec2 t=texture2D(tRN,u).xy*2.-1.; vec3 X=dFdx(p),Y=dFdy(p); vec2 a=an.x>max(an.y,an.z)?X.zy:an.y>an.z?X.xz:X.xy,b=an.x>max(an.y,an.z)?Y.zy:an.y>an.z?Y.xz:Y.xy; return vec2(dot(t,a),dot(t,b))*-1./k; }
float oct(float f){ return 1.-smoothstep(.25,.8,px*f); }
#if KIND==1
float coat(vec3 p){ return smoothstep(-.012,.012,-vEx.z+(fb(p*7.)-.5)*.17+(vn(p*31.)-.5)*.035); }
#endif
float H(vec3 p){
#if KIND==0
  float s=vDat.w*37.; vec3 q=p+s;
  return fb(q*4.)*.020 + vn(q*13.)*.004 + vn(q*37.)*.0016*oct(37.);
#elif KIND==1
  float c=coat(p); return c*.020 + mix(fb(p*14.)*.016+vn(p*60.)*.003*oct(60.), fb(p*vec3(2.6,2.2,2.6))*.026+vn(p*vec3(9.,26.,9.))*.0028*oct(26.)+vn(p*70.)*.0006*oct(70.), c);
#elif KIND==3
  vec3 q=p+vDat.w*31.; return vn(q*14.)*.004+vn(q*48.)*.0016*oct(48.)+vn(q*110.)*.0006*oct(110.);
#elif KIND==4
  return vn(p*38.)*.003*oct(38.)+vn(p*90.)*.0008*oct(90.);
#else
  return 0.;
#endif
}
#if KIND==2
// 木紋：貼圖亮度加上順紋裂縫
float HW(vec2 u){ float g=dot(texture2D(map,u).rgb,vec3(.4,.4,.2)); vec3 q=vec3(u.x*2.2,u.y*34.,vDat.w*50.); float gr=vn(q)*.6+vn(q*vec3(2.,2.7,1.))*.4*oct(70.); float cr=smoothstep(.70,.80,vn(vec3(u.x*1.1,u.y*17.,vDat.w*91.+3.)))*smoothstep(.35,.6,vn(vec3(u*2.,vDat.w*9.))); return min(g/.054,2.)*.0022+gr*.0065-cr*.012; }
float CR(vec2 u){ return smoothstep(.70,.80,vn(vec3(u.x*1.1,u.y*17.,vDat.w*91.+3.)))*smoothstep(.35,.6,vn(vec3(u*2.,vDat.w*9.))); }
#endif
vec3 bend(vec3 sp,vec3 N,vec2 dH,float fd){ vec3 a=dFdx(sp),b=dFdy(sp),r1=cross(b,N),r2=cross(N,a); float d=dot(a,r1)*fd; return normalize(abs(d)*N-sign(d)*(dH.x*r1+dH.y*r2)); }
`;
const COLOR = {
0:`{ float s=vDat.w*37.; vec3 q=vP+s; float a=fb(q*2.3),b=fb(q*9.); vec3 k=rock(q*.36); float br=vn(q*1.1+s); vec3 c=diffuseColor.rgb*(.70+.40*a+.20*b)*mix(vec3(1.),min(k,vec3(1.5)),.55)*mix(vec3(.92,.95,1.02),vec3(1.10,1.,.88),smoothstep(.3,.7,br))*1.12;
  c=mix(c,c*vec3(1.12,.92,.70),smoothstep(.48,.7,vn(q*2.6))*.5); c=mix(c,vec3(dot(c,vec3(.34)))*vec3(1.02,.98,.90)*.86,smoothstep(.42,.72,fb(q*3.+7.))*.26);
  float e=smoothstep(.35,.95,vDat.z*.85+b*.6-.22); c=mix(c,c*1.28+.03,e*.6);
  c=mix(c,vec3(.13,.105,.075),(1.-smoothstep(.10,.66,vDat.x))*.62);
  float damp=(1.-smoothstep(.0,.8,vP.y+(fb(vP*3.)-.5)*.9))*(1.-uIn); c=mix(c,c*vec3(.50,.50,.40),damp*.62); float li=smoothstep(.62,.70,fb(vP*5.5+3.)*.7+vn(vP*40.)*.3)*(1.-uIn); c=mix(c,vec3(.30,.27,.15),li*.45); diffuseColor.rgb=c; }`,
1:`{ float c=coat(vP); float a=fb(vP*1.3),b=fb(vP*vec3(5.,3.,5.)); vec3 k=rock(vP*.33); vec3 w=diffuseColor.rgb*(.88+.22*a+.12*b)*mix(vec3(1.),k,.30); float ck=abs(fb(vP*1.9+11.)-.5)+abs(vn(vP*13.)-.5)*.03; w*=1.-.42*(1.-smoothstep(.0,.010,ck))*smoothstep(.45,.6,vn(vP*.8+5.));
  float rain=vn(vec3(vP.x*9.,vP.y*.7,vP.z*9.))*vn(vec3(vP.x*23.,vP.y*1.1,vP.z*23.)); w=mix(w,w*vec3(.70,.60,.46),smoothstep(.28,.62,rain)*.42*(1.-uIn*.6));
  w=mix(w,w*vec3(.98,.84,.62),smoothstep(.5,.72,fb(vP*.9+4.))*.55);
  float base=(1.-smoothstep(.2,1.5,vP.y+(b-.5)*1.4)); w=mix(w,w*vec3(.66,.57,.45),base*.6);
  w=mix(w,w*vec3(.74,.62,.46),(1.-smoothstep(.02,.2,-vEx.z+(b-.5)*.1))*.55); w*=mix(.80,1.,smoothstep(.2,.75,vDat.x));
  vec3 m=vec3(.235,.185,.13)*(.5+.8*fb(vP*11.))*k*mix(.35,1.,smoothstep(.1,.6,vDat.x)); diffuseColor.rgb=mix(m,w,c); }`,
2:`{ float g=dot(texture2D(map,vMapUv).rgb,vec3(.4,.4,.2)); float gr=vn(vec3(vMapUv.x*2.2,vMapUv.y*34.,vDat.w*50.)),n=fb(vP*4.+vDat.w*9.);
  vec3 tint=mix(pow(vColor.rgb,vec3(.80)),vColor.rgb,uIn);   // 屋外的深木提亮，看得見木紋
  vec3 c=tint*(.30+.62*pow(g/.054,1.25)*.8+.42*gr)*(.66+.62*n); c*=1.-.72*CR(vMapUv);
  #ifdef PAINT
  float worn=smoothstep(.50,.62,vDat.z*.34+gr*.32+fb(vP*7.)*.42); vec3 wd=vec3(.24,.18,.125)*(.4+.7*g/.054); c=mix(vColor.rgb*(.72+.4*n+.2*gr)*(1.-.5*CR(vMapUv)),wd,worn);
  #else
  c=mix(c,c*1.75+vec3(.022,.016,.010),smoothstep(.35,.95,vDat.z*.85+n*.5-.2)*.6); c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.12,1.,.86)*1.15,(1.-uIn)*.34*n);
  #endif
  diffuseColor.rgb=c; }`,
3:`{ vec3 q=vP+vDat.w*31.; float a=fb(q*5.),b=fb(q*16.); vec3 k=rock(q*.8); vec3 c=diffuseColor.rgb*(.50+.50*a+.34*b)*mix(vec3(1.),k*k,.75); c=mix(c,c*1.35+.03,smoothstep(.4,1.,vDat.z)*.5*b);
  float li=smoothstep(.60,.70,fb(vP*3.6)*.6+vn(vP*22.)*.4); c=mix(c,vec3(.36,.31,.20),li*.62); c=mix(c,c*vec3(.42,.36,.34),smoothstep(.46,.68,fb(vP*1.5+8.))*.62); c=mix(c,c*.33,1.-smoothstep(.08,.6,vDat.x)); c*=mix(.34,1.,smoothstep(-.01,.10,vEx.z)); diffuseColor.rgb=c; }`,
4:`{ float r=smoothstep(.55,.75,fb(vP*13.)); diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.6*vn(vP*30.)),vec3(.17,.075,.035),r*.45)+vDat.z*.025; }`,
5:`{ diffuseColor.rgb*=(.74+.5*fb(vP*18.+vDat.w*9.)); }` };
// 遊戲的陰影面比試作台暗，各材質提亮一些，並略減彩度
const GAIN = ['1.35', '1.25', '1.7', '1.45', '1.6', '1.2'], HUE = ['.85', '.9', '.85', '.88', '1.', '1.'];
const FADE = `float grain=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(uFade>=0.?grain>=uFade:grain<-uFade) discard;`;
// 換級時以細點交替淡入淡出。fade.value 1 為完整，0..1 淡入，-0..-1 淡出
// 合批的店鋪（fine-batch.js）一件網格內有多間店，頂點的 slot 指出屬於哪一件：uAt 為店的位置和朝向，uItem 為淡化值和室內。
// 旅館和別墅沒有 slot，讀到 0，照用 uFade 和 uIn。兩者共用同一支程式，載入時不必多編譯一套
export const SLOTS = 24;
const ALONE = { uAt:{ value:new Float32Array(SLOTS * 4) }, uItem:{ value:new Float32Array(SLOTS * 2) } };
const PLACE = `attribute float slot; uniform vec4 uAt[${SLOTS}]; uniform vec2 uItem[${SLOTS}]; uniform float uFade, uIn; flat varying vec2 vItem;
vec3 turnIn(vec3 v,float a){ float c=cos(a),s=sin(a); return vec3(v.x*c-v.z*s,v.y,v.x*s+v.z*c); }
void main() {
int item=int(slot+.5); vec4 spot=uAt[item]; vItem=item==0?vec2(uFade,uIn):uItem[item];
vec3 homeP=item==0?position:turnIn(position-spot.xyz,spot.w);`;
function dither(m, fade, key, table) {
  const patch = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    patch?.call(m, s, r); s.uniforms.uFade = fade; s.uniforms.uIn ??= { value:0 }; Object.assign(s.uniforms, table ?? ALONE);
    s.vertexShader = s.vertexShader.replace('void main() {', PLACE);
    s.fragmentShader = '#define uFade vItem.x\n#define uIn vItem.y\nflat varying vec2 vItem;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + FADE);
  };
  m.customProgramCacheKey = () => 'fine-' + key; return m;
}
// 每個 kit 只載入一次貼圖。skins(kit).make(材質名, 室內, fade, 合批用的 table) 傳回新的材質
const shelf = new WeakMap();
// 店鋪、旅館和別墅的著色器最慢，載入一開始就在背景編譯。lit 為接上全鎮光照的一套，plain 為旅館外觀所用的原樣
export function rehearse(kit) {
  const skin = skins(kit), dummy = new THREE.BufferGeometry();
  for (const [name, n] of Object.entries({ position:3, normal:3, uv:2, color:3, dat:4, ex:3, rel:4 })) dummy.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * 3), n));
  const set = () => new THREE.Group().add(...['plaster', 'stone', 'tile', 'paint', 'wood', 'iron', 'plain', 'leaf', 'glass'].map(kind => new THREE.Mesh(dummy, skin.make(kind))));
  return { lit:set(), plain:set() };
}
export function skins(kit) { if (!shelf.has(kit)) shelf.set(kit, create(kit)); return shelf.get(kit); }
function create(kit) {
  const R = relief(THREE, kit.renderer);
  const T = (n, srgb) => { const t = new THREE.TextureLoader().load(new URL(n, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const rockT = T('../../../floor-090/textures/stone_detail_2k_diff.webp', true), rockN = T('../../../floor-090/textures/stone_detail_2k_nor.webp'), plaster = T('../../../floor-001/textures/pbr/plaster_nor.webp'), oak = T('../../../floor-090/textures/pbr_2k/oak_wood_diff.webp', true), time = { value:0 };
  const base = { stone:[0, .9], plaster:[1, .93], wood:[2, .74], paint:[2, .62], tile:[3, .84], iron:[4, .5], plain:[5, .8], leaf:[5, .75] };
  const solid = (name, inside, fade, table) => {
    const [K, rough] = base[name], m = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:rough, metalness:K === 4 ? .65 : 0, map:K === 2 ? oak : null, side:name === 'leaf' ? THREE.DoubleSide : THREE.FrontSide });
    m.defines = { ...m.defines, KIND:K, FIRE:'1.15', ...(name === 'paint' ? { PAINT:1 } : {}) };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uLamp:kit.lamp, uTime:time, uIn:{ value:inside ? 1 : 0 }, uDay:kit.daylight, tN:{ value:plaster }, tR:{ value:rockT }, tRN:{ value:rockN } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 dat; attribute vec3 ex; varying vec3 vP; varying vec3 vON; varying vec4 vDat; varying vec3 vEx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=homeP; vON=item==0?normal:turnIn(normal,spot.w); vDat=dat; vEx=ex;');
      s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\n' + NOISE.replace('uniform sampler2D tC;', ''))
        .replace('#include <map_fragment>', 'px=length(fwidth(vP));').replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR[K] + `diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.55,.15))),diffuseColor.rgb,mix(${(HUE[K])},.80,uIn))*mix(${GAIN[K]},1.4,uIn);`)
        .replace('#include <normal_fragment_maps>', K === 5 ? '' : `{ vec3 X=dFdx(vP),Y=dFdy(vP);
          #if KIND==2
          float h=HW(vMapUv); vec2 dh=vec2(HW(vMapUv+dFdx(vMapUv))-h,HW(vMapUv+dFdy(vMapUv))-h);
          #else
          float h=H(vP); vec2 dh=vec2(H(vP+X)-h,H(vP+Y)-h);
          #if KIND<2
          { vec3 an=abs(vON); vec2 u=an.x>max(an.y,an.z)?vP.zy:an.y>an.z?vP.xz:vP.xy; vec2 t=texture2D(tN,u*.9+vDat.w).xy*2.-1.; vec2 a=an.x>max(an.y,an.z)?X.zy:an.y>an.z?X.xz:X.xy,b=an.x>max(an.y,an.z)?Y.zy:an.y>an.z?Y.xz:Y.xy; dh+=vec2(dot(t,a),dot(t,b))*-.35; }
          dh+=rockN(vP*(KIND==0?.36:.5)+vDat.w*37.*(KIND==0?.36:0.),KIND==0?.36:.62)*(KIND==0?.42:.35);
          #endif
          #endif
          normal=bend(-vViewPosition,normal,dh,faceDirection); }`)
        .replace('#include <aomap_fragment>', `{ float ao=mix(pow(clamp(vDat.x,0.,1.),.85),1.,mix(.10,.30,uIn)); vec3 amb=mix(vec3(1.),vec3(1.,.95,.88),uIn);
          reflectedLight.indirectDiffuse*=ao*amb; reflectedLight.indirectSpecular*=ao*ao*amb*mix(1.,.5,uIn); reflectedLight.directDiffuse*=mix(ao,1.,.5); reflectedLight.directSpecular*=ao;
          float fl=.92+.08*sin(uTime*9.)*sin(uTime*5.3+1.); float ly=max(vDat.y,0.); ly/=1.+1.15*ly;   // 貼近燈處收斂，石紋才不會過亮
          vec3 L=vec3(1.,.54,.21)*ly*uLamp*uLamp*.95+vec3(1.,.52,.24)*max(vEx.y,0.)*fl*FIRE+vec3(1.,.93,.80)*max(vEx.x,0.)*uDay*7.; reflectedLight.indirectDiffuse+=diffuseColor.rgb*L*mix(.45,1.,ao); }`);
      R.dress(s);
    };
    // 室內和室外的程式碼相同，只有 uIn 的數值不同，共用一支程式。這些程式每支要編譯一至四秒
    return dither(m, fade, name + R.key, table);
  };
  const glow = () => { const m = new THREE.MeshBasicMaterial({ transparent:true, opacity:.96, side:THREE.DoubleSide, forceSinglePass:true }); m.onBeforeCompile = s => { s.uniforms.uLamp = kit.lamp; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; uniform float uLamp;').replace('#include <color_fragment>', 'float d=length((vec2(fract(vG.x*6.),vG.y)-vec2(.5,.42))*vec2(.7,1.)); float k=.25+.75*uLamp; diffuseColor.rgb=mix(vec3(4.2,2.3,.75),vec3(1.05,.34,.05),smoothstep(.02,.55,d))*k;'); }; return m; };
  // 鉛條玻璃：每格菱形亮度不同。鉛條也畫在玻璃上，中、遠級沒有立體鉛條時仍看得到
  const glass = () => { const glass = new THREE.MeshStandardMaterial({ color:'#2a2a26', roughness:.18, metalness:0, transparent:true, opacity:.97, envMapIntensity:1.4 });
  glass.onBeforeCompile = s => { s.uniforms.uLamp = kit.lamp; s.uniforms.uDay = kit.daylight; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; varying vec4 vC;attribute vec4 dat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=uv; vC=dat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; varying vec4 vC; uniform float uLamp; uniform vec3 uDay; float h2(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <normal_fragment_maps>', '{ vec2 k=floor(vec2(vG.x/.075+vG.y/.105,vG.x/.075-vG.y/.105)*.5); normal=normalize(normal+.13*vec3(h2(k)-.5,h2(k+7.)-.5,0.)); }')
      .replace('#include <emissivemap_fragment>', 'vec2 kk=floor(vec2(vG.x/.075+vG.y/.105,vG.x/.075-vG.y/.105)*.5); float w=(.34+.62*vn2(vG*2.6+vC.w*40.))*(.62+.62*h2(kk)); w*=mix(1.15,.62,smoothstep(-.6,.7,vG.y)); totalEmissiveRadiance+=mix(vec3(1.,.24,.03),vec3(1.,.50,.13),clamp(w*w*1.3,0.,1.))*w*1.75*uLamp*mix(.62,1.,uLamp); { vec3 rd=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix); float up=smoothstep(-.05,.55,rd.y+.10*(h2(kk+3.)-.5)), fr=.10+.55*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.); vec3 sky=mix(vec3(.30,.27,.22),vec3(.42,.58,.80),up), room=vec3(.13,.080,.040)*(.15+1.5*vn2(vG*vec2(3.1,2.3)+vC.w*17.))*(.7+.5*h2(kk)); totalEmissiveRadiance+=(room+sky*fr)*uDay*(1.-uLamp); diffuseColor.a=mix(.80,.97,uLamp); } { vec2 q=vec2(vG.x/.075+vG.y/.105,vG.x/.075-vG.y/.105)*.5, e=max(fwidth(q),vec2(1e-4)), g=abs(fract(q+.5)-.5), m2=clamp((max(vec2(.057),e*.45)-g)/e+.5,0.,1.)*min(vec2(1.),.21/e); float m=max(m2.x,m2.y); totalEmissiveRadiance*=1.-m; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02),m); diffuseColor.a=mix(diffuseColor.a,1.,m); }'); };
    return glass; };
  // 由室內看出去的窗：天空、街屋和樹的模糊影子，按視線方向取，每格玻璃略有折射
  const pane = () => { const m = new THREE.MeshBasicMaterial({ color:'#ffffff', transparent:true, opacity:.97 });
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; varying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvG=uv; vW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; varying vec3 vW; float h2(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}')
        .replace('#include <color_fragment>', `{ vec2 k=floor(vec2(vG.x/.075+vG.y/.105,vG.x/.075-vG.y/.105)*.5); vec3 rd=normalize(vW-cameraPosition); rd.xy+=(vec2(h2(k),h2(k+7.))-.5)*.05; vec3 far=vW+rd*14./max(.35,length(rd.xz)); float a=(abs(rd.x)>abs(rd.z)?far.z:far.x), y=rd.y/max(.2,length(rd.xz));
          vec3 sky=mix(vec3(.60,.68,.74),vec3(.36,.52,.74),smoothstep(.05,.6,y)); float roof=.03+.16*vn2(vec2(a*.22,3.))+.04*vn2(vec2(a*.9,9.)), leaf=-.09+.20*smoothstep(.45,.8,vn2(vec2(a*.30,21.)));
          vec3 wall=mix(vec3(.46,.38,.28),vec3(.52,.46,.38),vn2(vec2(a*.3,5.))); wall=mix(wall,vec3(.40,.17,.10),smoothstep(-.09,-.05,y-roof)); vec3 c=mix(wall,sky,smoothstep(-.035,.035,y-roof)); c=mix(vec3(.27,.35,.18)*(.75+.5*vn2(vec2(a*1.3,y*9.))),c,smoothstep(-.03,.03,y-leaf)); c=mix(vec3(.44,.40,.33),c,smoothstep(-.20,-.11,y));
          diffuseColor.rgb*=c*(.86+.22*h2(k+3.)); }`); }; return m; };
  // 火焰：邊緣透明、中心亮，隨時間搖動；重疊的幾片相加，看不出剪影
  const burn = (core, rim, power) => { const m = new THREE.MeshBasicMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending });
    m.onBeforeCompile = s => { s.uniforms.uTime = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vNo, vTo; varying float vHi;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHi=uv.y; float sw=uv.y*uv.y; transformed+=turnIn(vec3(sw*.028*sin(uTime*7.+homeP.x*31.+homeP.y*9.),0.,sw*.018*sin(uTime*5.3+homeP.x*47.)),-spot.w); vNo=normalize(normalMatrix*normal); vTo=-(modelViewMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vNo, vTo; varying float vHi;').replace('#include <color_fragment>', `float body=pow(clamp(abs(dot(normalize(vNo),normalize(vTo))),0.,1.),1.6); diffuseColor.rgb=mix(vec3(${rim}),vec3(${core}),body*(1.-vHi*.55))*${power}; diffuseColor.a=body*(1.-smoothstep(.55,1.,vHi)*.8);`); }; return m; };
  const flame = () => burn('1.,.74,.34', '1.,.36,.06', '1.5'), fire = () => burn('1.,.52,.12', '.9,.16,.02', '1.0');
  const extra = { glass, pane, glow, flame, fire };
  // carve 在第一幀後叫一次：建浮雕圖集，每幀幾毫秒
  return { time, carve:() => R.bake(), relief:R, make:(name, inside = false, fade = { value:1 }, table) => extra[name] ? dither(extra[name](), fade, name, table) : solid(name, inside, fade, table) };
}
