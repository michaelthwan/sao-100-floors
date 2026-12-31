// 近處地面的細節：草葉、泥土、落葉、小石、車轍、水窪和濕岸。
// 全部由世界座標算出，不用新貼圖。每種細節小於幾個像素時就淡出，遠看不閃爍。
import * as THREE from 'three';

// 形狀函式，不需要貼圖。鎮內的地面也用
export const shapesGLSL = `
  vec2 dtHash(vec2 c){ vec3 q=fract(c.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
  float dtSee(float size,float px){ return 1.-smoothstep(size*.22,size*.8,px); }
  // 貼地的草葉。每格一片，疊兩層。x：有葉，y：深淺，z：由根至尖
  vec3 dtBlades(vec2 p,float px,float bend){
    vec2 c=floor(p), f=p-c; vec3 best=vec3(0.); float top=-1.;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
      vec2 o=vec2(i,j), h=dtHash(c+o), g=dtHash(c+o+37.); float a=bend+(h.x-.5)*3.6; vec2 d=vec2(cos(a),sin(a)), q=f-o-g; float len=.75+.55*h.y;
      float t=clamp(dot(q,d)/len,0.,1.), off=length(q-d*t*len), w=.115*(1.-t*.92);
      float m=1.-smoothstep(max(0.,w-px*.7),w+px*.7,off), rank=h.y+t*.35;
      if(m>.25&&rank>top){ top=rank; best=vec3(m,g.x,t); }
    }
    return best;
  }
  // 石子。x：由邊到中心的高度，yz：該顆的色號。share 為有石的格的比例
  vec3 dtStones(vec2 p,float share,float px){
    vec2 c=floor(p), f=p-c; float one=9., big=0.; vec2 who=c;
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
      vec2 o=vec2(i,j), h=dtHash(c+o), g=dtHash(c+o+11.); if(g.x>share) continue;
      vec2 r=f-o-.2-.6*h; float a=h.x*6.28, s=.20+.24*g.y*g.y; r=mat2(cos(a),sin(a),-sin(a),cos(a))*r; r.y*=1.25+.5*h.y;
      // 削去兩個角，不是正圓
      float d=max(length(r),max(dot(r,vec2(.80,.60))*1.18,dot(r,vec2(-.45,.89))*1.22))/s; if(d<one){ one=d; who=c+o; big=s; }
    }
    return vec3(1.-smoothstep(.55,1.+px/max(big,.1),one),dtHash(who+7.));
  }
  // 落葉。x：有葉，y：色號，z：葉脈
  vec3 dtLeaves(vec2 p,float share,float px){
    vec2 c=floor(p), f=p-c; vec3 best=vec3(0.);
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
      vec2 o=vec2(i,j), h=dtHash(c+o+3.), g=dtHash(c+o+19.); if(g.x>share) continue;
      vec2 r=f-o-h; float a=g.y*6.28, l=.34+.20*h.x; r=mat2(cos(a),sin(a),-sin(a),cos(a))*r; r.y+=.10*sin(r.x*5.+h.y*6.);
      float t=r.x/l, w=.50*l*(1.-t*t)*(1.-.35*t); if(abs(t)>1.) continue;
      float m=1.-smoothstep(w-px,w+px*.5,abs(r.y)); if(m>best.x) best=vec3(m,h.y,1.-smoothstep(.0,.035+px,abs(r.y)));
    }
    return best;
  }
  vec3 dtLeafTone(float k){ return k<.34?mix(vec3(.36,.20,.055),vec3(.50,.30,.08),k*3.):k<.7?mix(vec3(.22,.115,.05),vec3(.33,.16,.055),(k-.34)*2.8):mix(vec3(.24,.26,.07),vec3(.45,.40,.12),(k-.7)*3.3); }
`;
// 加上雜訊取樣。需要 sampler2D gr_Noise（32 格可重複的平滑雜訊），cell 為格寬（公尺），四格各自獨立
export const detailGLSL = `
  vec4 dtN(vec2 p,float cell){ return texture2D(gr_Noise,p/(32.*cell)); }${shapesGLSL}`;
// 由相鄰像素的高低求法線，單位為公尺
export const reliefGLSL = `
  vec3 dtRelief(vec3 at,vec3 n,float h,float most){
    vec3 dx=dFdx(at), dy=dFdy(at), rx=cross(dy,n), ry=cross(n,dx); float det=dot(dx,rx);
    vec3 slope=sign(det)*(dFdx(h)*rx+dFdy(h)*ry); float l=length(slope), cap=abs(det)*most;
    return normalize(abs(det)*n-slope*min(1.,cap/max(l,1e-9)));
  }`;

// ---- 城外地面
const LAND = plan => `
        float dtHigh=0., dtFlat=0., dtOn=(1.-smoothstep(20.,42.,landFar))*(1.-landRock)*(1.-landStone);
        if(dtOn>.004){
          float px=max(length(dFdx(landAt)),length(dFdy(landAt)));
          vec4 big=dtN(landAt,2.3), mid=dtN(landAt+17.,.62), low=dtN(landAt,.21);
          float lakeOff=texture2D(gr_Wide,landAt/${(plan.radius * 2).toFixed(1)}+.5).r*63.75-13.2, shoreNear=1.-smoothstep(6.,10.,lakeOff);
          float above=landIn.y-1.+(mid.r-.5)*.07, grassy=land.a, road=max(gr_Track,0.);
          vec3 soil=mix(vec3(.145,.105,.060),vec3(.29,.225,.135),big.g*.45+low.b*.6)*(.74+.5*low.r);
          // 草已被別的地面取代時，另一種地面的原色
          vec3 bareTone=mix(mix(soil,vec3(.60,.47,.28),clamp(road*1.6,0.,1.)),vec3(.52,.47,.37),clamp(gr_Stony*1.5,0.,1.));
          vec3 turfTone=mix(land.rgb,vec3(.20,.42,.075),(1.-grassy)*step(.02,grassy));

          // 露出泥土的小塊，草叢之間
          float patchy=smoothstep(.60,.80,big.r*.50+mid.g*.34+low.g*.16+.10*(1.-smoothstep(3.5,9.,gr_Road)))*smoothstep(.25,.6,grassy)*(1.-smoothstep(.0,.4,gr_Sand));
          patchy=max(patchy,smoothstep(.02,.30,above)*(1.-smoothstep(.34,.62,above+.16*mid.b))*shoreNear*.9);
          vec3 crumb=patchy>.02?dtStones(landAt*8.3,.5,px*8.3):vec3(0.); soil=mix(soil,soil*mix(vec3(.62),vec3(1.75,1.68,1.55),crumb.y)*(.7+.4*crumb.x),crumb.x*dtSee(.08,px)); dtHigh+=crumb.x*.012*patchy*dtSee(.08,px);
          vec3 base=mix(land.rgb,soil,patchy);
          float cover=grassy*(1.-patchy*.74);

          // 泥路：車轍、壓實的輪痕、路邊碎石和水窪
          float puddle=0.;
          if(road>.02){
            float rut=exp(-pow((gr_Road-.95-.10*(mid.a-.5))/.27,2.)), crown=exp(-pow(gr_Road/.42,2.)), lip=exp(-pow((gr_Road-1.42)/.16,2.));
            // 谷道只在較深的車轍積水，乾沙吸去淺水。邊沿由碎石打斷。
            float gorge=1.-smoothstep(72.,135.,length((landAt-vec2(91.,-300.))*vec2(1.7,.72)));
            float basin=big.b*.66+mid.b*.20+rut*.16+gorge*((low.g-.5)*.10-.075*(1.-rut));
            float hollow=smoothstep(.60,.66,basin)*smoothstep(.5,.9,road)*(1.-smoothstep(.3,.8,gr_Sand));
            // 西南商道由濕草地轉為紅土，再被風沙覆蓋。車轍內留較深的土色。
            vec2 rz=landAt-vec2(-640.,470.);
            float along=dot(rz,vec2(-.707,.707)), verge=1.-smoothstep(10.,22.,abs(rz.x+rz.y));
            float red=verge*smoothstep(36.,127.,along+28.*(big.b-.5))*(1.-smoothstep(255.,368.,along));
            float blow=verge*smoothstep(216.,371.,along)*smoothstep(.26,.69,.6*big.g+.3*mid.g+.18*low.r-.23*rut);
            hollow*=1.-verge*smoothstep(28.,197.,along)*(.82+.18*crown);
            base=mix(base,base*vec3(1.19,.77,.59),road*red*(.52+.65*big.r));
            base=mix(base,vec3(.78,.57,.29)*(.68+.55*low.r),blow*road*.65);
            // 西路：橋頭濕泥帶灰，北坡露出乾赭土。只有溪畔留下連續的積水。
            float west=(1.-smoothstep(34.,57.,abs(landAt.x+713.)))*smoothstep(156.,189.,landAt.y)*(1.-smoothstep(398.,428.,landAt.y));
            float bank=1.-smoothstep(7.,50.,abs(landAt.y-322.+12.*(big.g-.5)));
            hollow*=1.-west*(1.-bank)*(.84-.48*rut);
            base=mix(base,base*mix(vec3(1.03,.82,.66),vec3(.63,.70,.81),bank),west*road*(.53+.47*mid.g));
            float seam=smoothstep(.50,.62,hollow);
            puddle=smoothstep(.72,.90,hollow)*(1.-crown);
            base*=mix(1.,.70+.42*low.g,road)*(1.-.26*rut*road);
            base=mix(base,base*vec3(1.13,1.10,1.02),(lip+.5*crown)*road*.6);
            base=mix(base,base*vec3(.50,.47,.45),max(seam*.75,smoothstep(.1,.6,hollow)*.5)*road);
            dtHigh+=(-.055*rut+.022*lip+.018*crown-.03*hollow+.020*mid.r+.004*low.r)*road;
            // 靠路邊的碎石較密
            float side=smoothstep(1.5,2.7,gr_Road), k1=dtSee(.11,px), k2=dtSee(.055,px);
            vec3 g1=dtStones(landAt*4.4+3.,.10+.42*side,px*4.4), g2=dtStones(landAt*10.5,.22+.40*side,px*10.5);
            float s1=g1.x*k1*road*(1.-puddle), s2=g2.x*k2*road*(1.-puddle)*(1.-s1);
            base=mix(base,mix(vec3(.30,.27,.23),vec3(.62,.56,.46),g2.y)*(.62+.5*g2.x),min(1.,s2*1.4)); base=mix(base,mix(vec3(.33,.31,.29),vec3(.66,.61,.52),g1.y)*(.55+.55*g1.x),min(1.,s1*1.6));
            dtHigh+=s1*.030+s2*.011;
          }

          // 落葉：林下很密，草地和路邊零星成群
          float k3=dtSee(.10,px), drift=smoothstep(.52,.72,dtN(landAt+91.,3.4).a), leafy=max(gr_Litter*.62,(.02+.09*drift*(1.-.75*road))*(1.-puddle)*(1.-gr_Stony)*(1.-gr_Sand));
          // 草葉：近看一片片，稍遠合成葉叢。邊緣的草零落地伸進泥路
          float k4=dtSee(.05,px), k5=dtSee(.16,px), edgeBlades=0.;
          if(cover>.02){
            float lie=big.a*6.;
            vec3 b1=k5>0.?dtBlades(landAt*5.2,px*5.2,lie):vec3(0.), b2=k4>0.?dtBlades(landAt*13.+5.,px*13.,lie+.8):vec3(0.);
            float in1=step(b1.y*.92,cover)*b1.x*k5, in2=step(b2.y*.92,cover)*b2.x*k4;
            float clump=.80+.34*mid.r, held=smoothstep(.30,.72,cover+.5*(low.r-.5));
            vec3 under=mix(base,mix(bareTone,turfTone*.62*clump,held),mix(.0,1.,max(k5,k4)));
            // 遠處回到原來的平均色
            under=mix(base,under,smoothstep(.02,.30,cover));
            vec3 t1=turfTone*mix(vec3(.72,.86,.66),vec3(1.32,1.26,1.02),b1.y)*(.74+.52*b1.z), t2=turfTone*mix(vec3(.70,.84,.70),vec3(1.42,1.30,.92),b2.y)*(.70+.62*b2.z);
            base=mix(mix(under,t1,in1),t2,in2);
            dtHigh*=1.-.8*max(in1,in2);
          }
          if(k3>0.){
            vec3 lf=dtLeaves(landAt*mat2(5.6,2.1,-2.1,5.6),leafy,px*6.); base=mix(base,dtLeafTone(lf.y)*(.86+.34*low.g)*(1.-.28*lf.z),lf.x*k3); dtHigh+=lf.x*.012*k3;
            if(gr_Litter>.1){ vec3 l2=dtLeaves(landAt*mat2(8.3,-4.,4.,8.3)+9.,gr_Litter*.75,px*9.2); base=mix(base,dtLeafTone(fract(l2.y*1.7))*.78,l2.x*k3*(1.-lf.x*.9)); dtHigh+=l2.x*.007*k3; }
          }
          // 草地上的小石
          { vec3 g3=dtStones(landAt*2.3+31.,.10*(1.-road)*(1.-gr_Stony)*step(.4,big.b),px*2.3); float s=g3.x*dtSee(.18,px); base=mix(base,mix(vec3(.24,.24,.22),vec3(.44,.42,.36),g3.y)*(.55+.5*g3.x)*(.8+.4*low.b),min(1.,s*1.5)); dtHigh+=s*.03; }

          // 湖河岸：乾石、濕石、水邊的泥，和一條浪痕
          if(shoreNear>.01&&above<.9){
            float damp=1.-smoothstep(.13,.36,above+.12*(low.a-.5)+.10*(mid.b-.5)), sand=smoothstep(.46,.60,big.g*.7+mid.a*.3)*gr_Stony;
            vec3 mud=mix(vec3(.50,.42,.29),vec3(.62,.54,.39),mid.b)*(.86+.22*low.r);
            base=mix(base,mud,sand*.8*shoreNear);
            vec3 g4=dtStones(landAt*3.1+7.,.46*(1.-sand*.8)*gr_Stony,px*3.1); float s=g4.x*dtSee(.15,px)*shoreNear;
            base=mix(base,mix(vec3(.25,.255,.26),vec3(.60,.54,.44),g4.y)*(.50+.62*g4.x)*(.88+.24*low.b)*mix(vec3(1.),vec3(1.05,.95,.86),g4.z),min(1.,s*2.2)); dtHigh+=s*.010;
            float line=exp(-pow((above-.27-.09*(big.r-.5)-.04*(low.r-.5))/.011,2.))*smoothstep(.42,.6,mid.g)*smoothstep(.35,.6,low.b);
            base=mix(base,vec3(.16,.13,.075),line*.75*shoreNear);
            base*=mix(vec3(1.),vec3(.47,.49,.52),damp*shoreNear); dtFlat=max(dtFlat,damp*shoreNear*.30*step(-.02,above));
          }
          base=mix(base,vec3(.085,.075,.060),puddle*.9); dtFlat=max(dtFlat,puddle);
          land.rgb=mix(land.rgb,base,dtOn);
          dtHigh*=dtOn*(1.-puddle); dtShade=dtFlat*dtOn;
        }`;

export function refineGround(material, ground, kit) {
  if (material.userData.refined) return; material.userData.refined = true;
  const before = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'land-detail';
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r);
    let f = s.fragmentShader;
    const swap = (from, to) => { if (!f.includes(from)) { console.warn('[terrain-detail] 地面著色器已改動：' + String(from).slice(0, 40)); return; } f = f.replace(from, () => to); };
    swap('void main() {', `${detailGLSL}${reliefGLSL}\nfloat dtShade=0.;\nvoid main() {`);
    // 林下的圓點改為有葉形的落葉
    f = f.replace(/if\(landClose>0\.&&gr_Litter>\.02\)\{.*\}\n/, '\n');
    swap('diffuseColor=vec4(land.rgb,landShow);', LAND(kit.plan) + '\ndiffuseColor=vec4(land.rgb,landShow);');
    swap('float landNear=1.-smoothstep(18.,70.,landFar);', 'if(dtOn>.004) normal=normalize(mix(dtRelief(-vViewPosition,normal,dtHigh,.9),normal,dtShade));\n          float landNear=(1.-smoothstep(18.,70.,landFar))*(1.-dtShade);');
    // 水窪和濕石映着天空
    swap('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(dtShade>.0){ float up=max(0.,dot(normal,normalize(vViewPosition))), fr=.09+.78*pow(1.-up,3.); totalEmissiveRadiance+=landDay*mix(vec3(.30,.50,.72),vec3(.72,.82,.88),fr)*fr*dtShade; }`);
    s.fragmentShader = f;
  };
  material.needsUpdate = true;
}

// ---- 踩出來的小徑：頂點色帶子的材質。中間踩實，兩邊碎石，邊緣參差，露出下面的草
export function trailMaterial(ground, kit) {
  const m = new THREE.MeshLambertMaterial({ vertexColors:true, transparent:true, depthWrite:false, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-6 });
  m.customProgramCacheKey = () => 'trail-detail';
  m.onBeforeCompile = s => {
    s.uniforms.gr_Noise = ground.uniforms.gr_Noise;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 dtAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\ndtAt=position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 dtAt; uniform sampler2D gr_Noise; ${detailGLSL}${reliefGLSL}`)
      .replace('#include <color_fragment>', `
        float dtHigh=0., dtFar=length(vViewPosition);
        {
          float px=max(length(dFdx(dtAt)),length(dFdy(dtAt))), near=1.-smoothstep(22.,48.,dtFar), body=vColor.a;
          vec4 big=dtN(dtAt,1.9), mid=dtN(dtAt+17.,.55), low=dtN(dtAt,.19);
          // 邊緣：先是零星的土塊，再到踩實的中間
          float ragged=smoothstep(.30,.56,body+.50*(mid.r-.5)+.26*(low.g-.5)+.24*(big.r-.5)), solid=smoothstep(.55,.95,body);
          vec3 c=vColor.rgb*(.78+.26*big.g+.24*low.r); c=mix(c,c*vec3(.70,.66,.62),smoothstep(.52,.74,big.b*.6+mid.b*.4)*.75);
          if(near>0.){
            vec3 a=dtStones(dtAt*5.1,mix(.46,.13,solid),px*5.1), b=dtStones(dtAt*12.+5.,mix(.55,.28,solid),px*12.), l=dtLeaves(dtAt*mat2(5.,2.3,-2.3,5.),.10,px*5.5);
            float s1=a.x*near*dtSee(.10,px), s2=b.x*near*dtSee(.05,px)*(1.-s1), s3=l.x*near*dtSee(.10,px);
            c=mix(c,mix(vec3(.30,.27,.23),vec3(.64,.58,.47),b.y)*(.6+.5*b.x),min(1.,s2*1.3)); c=mix(c,mix(vec3(.34,.32,.29),vec3(.68,.62,.53),a.y)*(.55+.55*a.x),min(1.,s1*1.5)); c=mix(c,dtLeafTone(l.y)*(1.-.28*l.z),s3);
            dtHigh=(ragged*.030-.022*solid+.022*mid.r+.010*low.r+s1*.028+s2*.010+s3*.010)*near;
          }
          diffuseColor.rgb*=c; diffuseColor.a*=mix(body,ragged,near)*smoothstep(0.,.08,body);
        }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(dtHigh!=0.) normal=dtRelief(-vViewPosition,normal,dtHigh,.8);');
  };
  return m;
}
