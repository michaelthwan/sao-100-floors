// 有名字的人物的著色器。姿勢、五官、衣摺和明暗沿用 street-people.js 的寫法，另加說話的嘴、微笑和雀斑。
// 該檔沒有匯出這些字串，所以在此保留一份；若整合者改為匯出，可刪去重複部分。
import * as THREE from 'three';

export const WIDE = 12;   // 每人在貼圖的欄數

const pose = `
  uniform highp sampler2D folk; uniform float beat, going;
  attribute vec3 look; attribute vec2 mark;
  varying vec3 vCloth; varying vec2 vMark; flat varying float vSlot; flat varying vec4 vEye; flat varying vec4 vHair; varying vec4 vRest; flat varying vec2 vPull; flat varying float vNear; flat varying vec4 vSelf;
  void bend(inout vec3 p,inout vec3 n,vec2 pivot,float a){
    float s=sin(a),c=cos(a); vec2 q=p.yz-pivot;
    p.yz=pivot+vec2(q.x*c+q.y*s,q.y*c-q.x*s); n.yz=vec2(n.y*c+n.z*s,n.z*c-n.y*s);
  }
  void tilt(inout vec3 p,inout vec3 n,vec2 pivot,float a){
    float s=sin(a),c=cos(a); vec2 q=p.xy-pivot;
    p.xy=pivot+vec2(q.x*c-q.y*s,q.x*s+q.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);
  }
  void spin(inout vec3 p,inout vec3 n,vec2 pivot,float a){
    float s=sin(a),c=cos(a); vec2 q=p.xz-pivot;
    p.xz=pivot+vec2(q.x*c+q.y*s,q.y*c-q.x*s); n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);
  }
  // 一隻腳在步態中的位置：腳踝的前後、高度和腳掌角度。踏地期間相對地面不動。
  vec3 footing(float u){
    if(u<.6){
      float s=u/.6, z=.29-.70*s, up=.32*(1.-smoothstep(0.,.16,s)), off=.85*smoothstep(.62,1.,s);
      if(s<.2) return vec3(z-.05+.05*cos(up)-.085*sin(up)+.0,.085*cos(up)+.05*sin(up),up);
      return vec3(z+.10-.10*cos(off)+.085*sin(off),.085*cos(off)+.10*sin(off),-off);
    }
    float q=(u-.6)/.4, e=q*q*(3.-2.*q);
    return vec3(mix(-.312,.2607,e),mix(.131,.0964,e)+.075*sin(q*3.14159),mix(-.85,.32,smoothstep(.0,.75,q)));
  }
  // 由髖到腳踝求大腿和小腿的角度
  vec2 limb(float z,float drop){
    float d=clamp(length(vec2(z,drop)),.2,.794), at=atan(z,drop);
    float hip=acos(clamp((.1681+d*d-.148225)/(.82*d),-1.,1.)), knee=3.14159-acos(clamp((.316325-d*d)/.3157,-1.,1.));
    return vec2(at+hip,knee);
  }`;
const posing = `
  int who=int(getIndirectIndex(gl_DrawID));
  #define FOLK(k) texelFetch(folk,ivec2(k,who),0)
  vec4 top=FOLK(0), low=FOLK(1), mantle=FOLK(2), hairs=FOLK(3), skin=FOLK(4), arms=FOLK(5), more=FOLK(6), eyes=FOLK(7), vest=FOLK(8), trim=FOLK(9), ext=FOLK(10); vSelf=FOLK(11);   // ext：步伐幅度、步態相位、望向鏡頭的程度和角度
  int slot=int(look.x+.5), part=int(look.y+.5);
  vCloth=(slot==0||slot==14?skin.rgb:slot==1?top.rgb:slot==2?low.rgb:slot==3?mantle.rgb:slot==4?hairs.rgb:slot==5?vec3(.135,.066,.034)
    :slot==6?vec3(.46,.51,.58):slot==7?vec3(.76,.71,.61):slot==8?vec3(.030,.034,.055):slot==9?vec3(.62,.42,.17):slot==10?trim.rgb:slot==11?vest.rgb:slot==12?vec3(.62,.38,.12):vec3(.20,.115,.06))*look.z;
  vMark=mark; vSlot=look.x; vHair=vec4(hairs.rgb,0.);
  vec3 posed=position, objectNormal=normal;
  // 鏡頭到身體中軸的距離。少於 0.55 公尺時全身隱去，看不到頭內。
  mat4 stand=modelMatrix*batchingMatrix; vec3 apart=cameraPosition-stand[3].xyz;
  apart.y-=clamp(apart.y,0.,(mantle.w>.5?1.36:1.74)*length(stand[1].xyz)); vNear=smoothstep(.56,.84,length(apart));
  float gait=low.w*going, pace=ext.x*going, t=beat+top.w*7., sit=mantle.w, side=position.x>0.?1.:-1.;
  // 眨眼：每隔數秒合上一瞬
  float wink=fract(t*.23+top.w); vEye=vec4(eyes.rgb,eyes.w+.5*smoothstep(.0,.012,wink)*(1.-smoothstep(.022,.036,wink)));
  float cyc=(top.w+beat*gait+ext.y)/6.28318, uL=fract(cyc), uR=fract(cyc+.5);
  float sway=.020*sin(t*.42)*(1.-pace)*(1.-sit);
  float hipY=mix(.868-.004*abs(sin(t*.42)),.853-.016*cos(12.56637*(uL-.05)),pace);
  vec3 fL=mix(vec3(.035,.085,0.),footing(uL),pace), fR=mix(vec3(-.030,.085,0.),footing(uR),pace);
  vec2 aL=limb(fL.x,hipY-fL.y), aR=limb(fR.x,hipY-fR.y);
  aL=mix(aL,vec2(1.42,1.50),sit); aR=mix(aR,vec2(1.40,1.38),sit); hipY=mix(hipY,.52,sit);
  vec2 leg=side>0.?aL:aR; vec3 foot=side>0.?fL:fR;
  float stride=cos(6.28318*(uL-.06))*pace, raise=hipY-.88;
  // 摺痕用未擺姿勢的座標；手臂抬起或邁步時，拉扯較明顯
  vRest=vec4(position,float(part)); vPull=vec2(arms.x-.4*stride*vest.w,arms.z+.4*stride*vest.w);
  if(part==1){
    bend(posed,objectNormal,vec2(.085,0.),(foot.z*(1.-sit)-leg.x+leg.y)*(1.-smoothstep(.075,.15,position.y)));
    bend(posed,objectNormal,vec2(.47,0.),-leg.y*(1.-smoothstep(.41,.53,position.y)));
    bend(posed,objectNormal,vec2(.88,0.),leg.x*(1.-smoothstep(.80,.95,position.y)));
    posed.y=max(posed.y+raise,.002); posed.x+=sway*smoothstep(.1,.88,position.y);
  }else{
    float drop=max(0.,.90-position.y);
    // 兩腿在這個高度的前後位置，用來推開裙襬和披風
    vec2 line=vec2(sin(aL.x),sin(aR.x))*min(drop,.41)+vec2(sin(aL.x-aL.y),sin(aR.x-aR.y))*max(0.,drop-.41);
    if(part==5){
      if(sit>.5){
        float both=mix(aR.x,aL.x,smoothstep(-.13,.13,position.x)), below=1.-smoothstep(.40,.54,position.y);
        bend(posed,objectNormal,vec2(.47,0.),-1.40*below);
        bend(posed,objectNormal,vec2(.90,0.),both*(1.-smoothstep(.72,.98,position.y)));
      }else{
        float own=mix(line.y,line.x,smoothstep(-.10,.10,position.x)), front=smoothstep(-.06,.10,position.z), high=max(line.x,line.y), back=min(line.x,line.y);
        posed.z+=mix(min(0.,mix(own,back,.45)),max(0.,mix(own,high,.45)),front)*.92;
        posed.x+=drop*(.022*stride+.012*sin(t*1.1+position.y*4.));
        posed.y+=.03*drop*abs(stride);
      }
    }else if(part==2){
      bool left=side>0.;
      float wave=left?sin(t*1.7)+.4*sin(t*2.9):sin(t*1.35+2.)+.4*sin(t*2.3+1.), talk=hairs.w*(1.-pace)*(left?.45:1.), free=vest.w;
      float lift=(left?arms.x:arms.z)-side*.40*stride*free+talk*(.10+.10*wave)+.012*sin(t*1.1);
      float fold=(left?arms.y:arms.w)+pace*free*(.16+.20*max(0.,-side*stride))+talk*(.45+.22*wave);
      float inward=(left?more.y:more.w)-talk*.22*(1.+wave*.5), open=(left?more.x:more.z);
      bend(posed,objectNormal,vec2(1.095,-.004),fold*(1.-smoothstep(1.03,1.16,position.y)));
      spin(posed,objectNormal,vec2(side*.158,0.),-side*inward*(1.-smoothstep(1.05,1.25,position.y)));
      bend(posed,objectNormal,vec2(1.345,0.),lift);
      tilt(posed,objectNormal,vec2(side*.150,1.345),side*(open+.05));
    }else if(part==3){
      float fall=max(0.,1.40-position.y), rear=1.-smoothstep(-.02,.10,position.z);
      posed.z+=min(0.,min(line.x,line.y))*.85*rear-fall*rear*(.02+.10*pace)+max(0.,max(line.x,line.y))*.8*(1.-rear);
      posed.z-=fall*rear*.030*sin(t*1.7+position.y*5.+position.x*4.)*(.4+pace); posed.x+=fall*(.016*sin(t*1.2+position.y*5.)+.02*stride);
    }else if(part==4||part==6){
      float keep=part==6?smoothstep(1.12,1.45,position.y):slot==0?smoothstep(1.425,1.485,position.y):1.;   // 頸根留在領內
      float turn=skin.w+(.34*sin(t*.31)*smoothstep(.2,.8,abs(sin(t*.17)))+.05*sin(t*.9+1.))*(1.-pace*.6), nod=trim.w*(1.-ext.z)+.05*sin(t*.53)*(1.-pace)+.06*hairs.w*sin(t*2.1);
      turn=mix(turn,ext.w,ext.z);
      if(part==6){ float hang=max(0.,1.46-position.y); posed.z-=hang*(.10*pace+.03*sin(t*1.5+position.x*5.)); posed.x+=hang*(.05*stride+.02*sin(t*1.1+position.y*6.)); }
      bend(posed,objectNormal,vec2(1.45,-.01),-nod*keep);
      spin(posed,objectNormal,vec2(0.,-.012),turn*keep);
    }
    // 肩膀與腿反向轉動，胸口隨呼吸起伏
    float chest=smoothstep(1.0,1.33,position.y);
    if(part==2) chest=1.;
    spin(posed,objectNormal,vec2(0.),-.15*stride*vest.w*chest*(part==4||part==6?.25:1.)+.04*sin(t*.42)*(1.-pace)*chest);
    float above=max(0.,posed.y-.95);
    posed.z+=above*(more_lean+.045*pace)+.004*sin(t*1.5)*step(.03,position.z)*smoothstep(1.1,1.25,position.y)*(1.-smoothstep(1.33,1.4,position.y))*(part==0?1.:0.);
    posed.x+=sway*(1.-above*1.1);
    posed.y+=raise+.003*sin(t*1.5)*chest;
  }`.replace('more_lean', '(sit*.05)');

// 五官。座標為下巴起計的公尺，左右對稱；髮色決定眉色。
const painting = `
  float inkLine(float d,float w,float e){return 1.-smoothstep(w-e,w+e,abs(d));}
  // self：說話、微笑、雀斑、眼鏡
  vec3 paintFace(vec3 base,vec2 m,vec4 eye,vec3 hair,vec4 self){
    float kind=floor(eye.w+.01), shut=clamp((eye.w-kind)*2.,0.,1.), e=max(.00025,.75*(abs(dFdx(m.y))+abs(dFdy(m.y))));
    vec3 c=base, shadow=base*vec3(.80,.60,.56), dark=mix(hair*.30,vec3(.030,.016,.014),.55);
    bool female=kind>.5&&kind<1.5, child=kind>1.5&&kind<2.5, old=kind>2.5;
    // 瀏海落在額上的影
    c=mix(c,shadow,.62*smoothstep(.128,.150,m.y+.004*sin(m.x*230.)));
    if(m.x>6.){ // 鼻尖：底面深一點
      return m.x<8.?mix(c,shadow,.55*(1.-smoothstep(.0625,.0675,m.y))):c;
    }
    float s=m.x>0.?1.:-1., x=abs(m.x);
    float wide=child?.0175:female?.0168:old?.0140:.0152, tall=child?.0168:female?.0152:old?.0082:.0112, cy=child?.092:.096;
    vec2 q=vec2((x-.0325)/wide,(m.y-cy)/tall);
    float open=1.-shut*.97, up=(1.-.62*pow(abs(q.x+.08),2.4))*mix(-.55,1.,open), down=-.95+.55*q.x*q.x, k=e/tall;
    if(female||child) up+=.10*q.x; else up-=.10*q.x*(old?2.:1.);
    // 頰紅和眼窩
    c=mix(c,base*vec3(1.02,.66,.62),(female?.42:child?.55:.20)*(1.-smoothstep(.3,1.,length((m-vec2(s*.047,.064))/vec2(.017,.0105)))));
    if(abs(q.x)<1.25&&abs(q.y)<2.6){
      float inside=smoothstep(-k,k,up-q.y)*smoothstep(-k,k,q.y-down)*smoothstep(0.,.10,1.02-abs(q.x));
      vec3 white=mix(vec3(.86,.87,.90),vec3(.50,.52,.62),smoothstep(.15,.85,q.y+.25));
      vec2 p=vec2((m.x-s*.0318)/(wide*(old?.50:.60)),(q.y+.02)/(old?1.02:1.0)); float r=length(p);
      vec3 iris=mix(eye.rgb*1.9+.05,eye.rgb*.35,smoothstep(-.75,.55,p.y));
      iris=mix(iris,eye.rgb*.12,smoothstep(.74,.95,r)); iris=mix(iris,vec3(.010,.009,.014),1.-smoothstep(.30,.42,length(p*vec2(1.15,.85)-vec2(0.,.08))));
      iris+=eye.rgb*1.1*(1.-smoothstep(.1,.42,length((p-vec2(.05,-.62))/vec2(1.3,.7))));
      white=mix(white,iris,1.-smoothstep(1.-k,1.+k,r));
      white=mix(white,vec3(1.35),1.-smoothstep(.20,.30,length((p-vec2(-.32,.42))*vec2(1.,.85)))); white=mix(white,vec3(1.1),.8*(1.-smoothstep(.09,.16,length(p-vec2(.34,-.40)))));
      c=mix(c,white,inside);
      float lash=female?.30:child?.26:.24, outer=smoothstep(-1.,1.1,q.x), over=q.y-up;
      float lid=smoothstep(-k-.06,k-.06,over)*(1.-smoothstep(lash*(.55+.75*outer)-k,lash*(.55+.75*outer)+k,over))*(1.-smoothstep(female?1.10:1.0,female?1.2:1.08,abs(q.x)));
      c=mix(c,dark,lid);
      c=mix(c,shadow*.62,.55*inkLine(over-(old?.85:.66),.05,k)*(1.-smoothstep(.55,.95,abs(q.x))));
      c=mix(c,shadow*.45,.60*inkLine(q.y-down+.04,.055,k)*smoothstep(-.35,.35,q.x)*(1.-smoothstep(.85,1.,abs(q.x))));
    }
    // 眉
    float bx=(x-.034)/.0175, by=cy+tall+(female?.0115:child?.0125:.0088)+(female?.0030:.0012)*(1.-bx*bx)+(female||child?0.:.0016*bx);
    c=mix(c,mix(hair*.55,dark,.35),(old?.7:.92)*inkLine(m.y-by,(female?.00105:child?.0010:.0018)*(1.15-.45*bx),e)*(1.-smoothstep(.9,1.05,abs(bx))));
    // 嘴：上揚的細線，下唇一抹淡影
    float w=child?.0095:female?.0108:.0135, mx=m.x/w, my=.0365+(.0022+.0016*self.y)*mx*mx-(old?.0014*mx*mx:0.);
    if(female) c=mix(c,base*vec3(.93,.42,.40),.60*(1.-smoothstep(.7,1.15,length(vec2(mx*1.1,(m.y-.0352)/.0036)))));
    c=mix(c,vec3(.25,.055,.045)*(.4+base),.90*inkLine(m.y-my,.00085*(1.2-.6*mx*mx),e)*(1.-smoothstep(.88,1.05,abs(mx))));
    c=mix(c,shadow,.38*(1.-smoothstep(.3,1.,length(vec2(mx*1.5,(m.y-.0265)/.0028)))));
    // 說話時嘴開合
    if(self.x>.02){
      vec2 o=vec2(m.x/(w*.62),(m.y-.0350)/(.0008+.0044*self.x)); float r=length(o), edge=e/(.0008+.0044*self.x);
      c=mix(c,mix(vec3(.16,.035,.035),vec3(.62,.25,.22),1.-smoothstep(-.7,-.1,o.y)),(1.-smoothstep(1.-edge,1.+edge,r))*smoothstep(.02,.2,self.x));
    }
    if(self.z>0.){ // 鼻樑和臉頰的雀斑
      vec2 g=vec2(m.x,m.y)/.0066, n=floor(g); float h=fract(sin(dot(n,vec2(41.3,289.1)))*43758.5), k2=fract(h*57.3);
      float dot_=1.-smoothstep(.10,.24,length(fract(g)-.5-vec2(h-.5,k2-.5)*.5)), zone=(1.-smoothstep(.5,1.,length((vec2(x,m.y)-vec2(.030,.0665))/vec2(.030,.0125))));
      c=mix(c,base*vec3(.72,.50,.38),self.z*dot_*zone*step(.45,h)*(1.-smoothstep(.0011,.0030,e)));
    }
    if(old){ c=mix(c,shadow,.60*inkLine(x-.0225-(.062-m.y)*.42,.0007,e)*smoothstep(.036,.044,m.y)*(1.-smoothstep(.060,.068,m.y)));
      c=mix(c,shadow,.50*inkLine(m.y-cy+tall*1.35+.0022*(1.-q.x*q.x),.0006,e)*(1.-smoothstep(.7,1.,abs(q.x)))); }
    return c;
  }`;
// 衣服的軟摺。傳回高度（公尺），用來擾動法線和加深凹處；遠看自動淡出。
const draping = `
  float drape(vec3 p){
    int part=int(vRest.w+.5); float h=0., x=abs(p.x), side=p.x/sqrt(p.x*p.x+.0012), pull=mix(vPull.y,vPull.x,.5+.5*side);
    if(part==0||part==5&&p.y>.98){
      float a=atan(p.x,p.z), low=smoothstep(1.0,1.05,p.y)*(1.-smoothstep(1.07,1.25,p.y));
      // 由腋下斜向胸前的拉紋
      vec2 d=vec2(.135-x,p.y-1.285); float far=length(d), t=atan(d.y,d.x+.012);
      h=.0050*(.7+1.1*abs(pull))*sin(t*6.5+1.4)*smoothstep(.012,.045,far)*exp(-far*13.);
      // 腰帶上鬆身的布，左右略為不同
      h+=.0040*low*sin(a*6.+side*(p.y-1.05)*13.+vPull.x*1.5+.6)*smoothstep(.0,.05,3.1-abs(a));
      // 前襟一道柔和的垂紋
      float g=(p.x-.050-.18*(p.y-1.15)+.03*vPull.y)/.024;
      h+=.0024*exp(-g*g)*smoothstep(0.,.05,p.z)*smoothstep(1.02,1.10,p.y)*(1.-smoothstep(1.22,1.33,p.y));
    }else if(part==2){
      float b=atan(p.z,x-.155), e=(p.y-1.09)/.085, c=(p.y-1.20)/.06;
      h=.0036*(.8+.7*abs(pull))*sin(p.y*78.+1.7*sin(b+.6))*exp(-e*e)+.0018*sin(p.y*46.+1.2*sin(b))*exp(-c*c);
    }else if(part==1){
      float b=atan(p.z,x-.085), e=(p.y-.47)/.08, c=(p.y-.80)/.07;
      h=.0034*sin(p.y*72.+1.6*sin(b))*exp(-e*e)+.0030*sin((p.y+x*.8)*52.)*exp(-c*c);
    }
    return h;
  }`;
// 動畫式明暗：一條柔和的分界，皮膚分界略帶暖紅。保留陰影、環境光和燈火圖。
const shading = `
  vec3 animeWarm=vec3(0.);
  void RE_Direct_Anime(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
    float n=dot(geometryNormal,directLight.direction), lit=.74*smoothstep(-.04,.34,n)+.26*saturate(n), rim=pow(1.-saturate(dot(geometryNormal,geometryViewDir)),3.)*smoothstep(-.1,.5,n);
    reflectedLight.directDiffuse+=directLight.color*(lit*.88+.35*rim+lit*(1.-lit)*animeWarm)*BRDF_Lambert(material.diffuseColor);
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Anime`;

// 人物的材質。folk 為每人的配色和姿勢，beat 為時鐘，going 為是否播放動作
export function folkMaterial(uniforms) {
  const material = new THREE.MeshStandardMaterial({ roughness:.86, side:THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + pose)
      .replace('#include <beginnormal_vertex>', posing).replace('#include <begin_vertex>', 'vec3 transformed=posed;');
    shader.fragmentShader = 'varying vec3 vCloth; varying vec2 vMark; flat varying float vSlot; flat varying vec4 vEye; flat varying vec4 vHair; varying vec4 vRest; flat varying vec2 vPull; flat varying float vNear; flat varying vec4 vSelf;\n' + shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + painting + draping).replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + shading)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(woven&&fine>0.){
          vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx);
          float turn=dot(sx,r1); vec2 slope=vec2(drape(vRest.xyz+dFdx(vRest.xyz)),drape(vRest.xyz+dFdy(vRest.xyz)))-fold;
          normal=normalize(abs(turn)*normal-1.5*fine*sign(turn)*(slope.x*r1+slope.y*r2));
        }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        // 背光面補一點柔光，膚色和衣色在陰影下仍清楚
        reflectedLight.indirectDiffuse*=(slot==14||slot==0?1.75:1.4)*(1.+vSelf.w);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // 貼近鏡頭的部分以網點淡出，不用透明排序
        float shown=min(vNear,smoothstep(.12,.32,length(vViewPosition)));
        if(shown<1.&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=shown) discard;
        vec3 cloth=vCloth; int slot=int(vSlot+.5);
        float fine=1.-smoothstep(.006,.016,length(fwidth(vRest.xyz))), fold=0.;
        bool woven=slot==1||slot==2||slot==11||slot==7;
        if(woven&&fine>0.){ fold=drape(vRest.xyz); cloth*=1.+fine*clamp(fold*34.,-.17,.08); }
        // 胸下和脅側略深，腰身才有轉折
        if(woven&&vRest.w<.5) cloth*=1.-.13*smoothstep(.085,.145,abs(vRest.x))*smoothstep(1.02,1.12,vRest.y)*(1.-smoothstep(1.24,1.33,vRest.y));
        if(slot==14) cloth=paintFace(cloth,vMark,vEye,vHair.rgb,vSelf);
        else if(slot==4&&fine>0.){ // 頭髮：髮絲明暗和一圈鋸齒形的光環
          float strand=.5+.5*sin(vMark.x*9.+sin(vMark.x*23.)), ring=vMark.y-.168-.010*abs(fract(vMark.x*1.6)-.5)*2.;
          cloth*=.86+.20*strand; cloth+=(cloth*1.1+.05)*smoothstep(-.013,-.004,ring)*(1.-smoothstep(.004,.012,ring));
        }
        animeWarm=slot==14||slot==0?vec3(.55,.16,.08):vec3(.10,.05,.03);
        diffuseColor.rgb*=cloth;`);
  };
  material.customProgramCacheKey = () => 'folk-1';
  return material;
}

// 腳下的影子。陰影貼圖不會每幀重算，改用貼地的影形
export function shadeMaterial() {
  const shade = new THREE.MeshLambertMaterial({ color:'#fff', transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 });
  Object.assign(shade, { blending:THREE.CustomBlending, blendSrc:THREE.DstColorFactor, blendDst:THREE.OneMinusSrcAlphaFactor, blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor });
  shade.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vAt;flat varying float vNear;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAt=vec2(position.x,position.z); vec3 apart=cameraPosition-(modelMatrix*instanceMatrix[3]).xyz; apart.y-=clamp(apart.y,0.,1.74); vNear=smoothstep(.56,.84,length(apart));`);
    // 已在建築陰影內的地面沒有直射光，影形自動消失
    shader.fragmentShader = 'varying vec2 vAt;flat varying float vNear;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float soft=.05+.10*vAt.y, u=abs(vAt.x), v=vAt.y;
      float legs=(1.-smoothstep(.13-soft*.5,.13+soft,u))*smoothstep(-.06,.03,v)*(1.-smoothstep(.45,.62,v));
      float body=1.-smoothstep(.75,1.25,length(vec2(u/.235,(v-.65)/.26)));
      float head=1.-smoothstep(.7,1.35,length(vec2(u/.115,(v-.905)/.09)));
      float shape=max(max(legs,body),head)+.5*(1.-smoothstep(.1,.32,length(vec2(u,v*1.8))));
      float lit=clamp(reflectedLight.directDiffuse.g*1.6,0.,1.);
      // 腳邊的接觸影不靠直射光，室內和夜間也有
      float touch=.34*(1.-smoothstep(.06,.30,length(vec2(u,v))));
      diffuseColor.a=max(min(shape,1.)*.50*lit,touch)*vNear;
      outgoingLight=vec3(.13,.145,.21)*diffuseColor.a;
      #include <opaque_fragment>`);
  };
  shade.customProgramCacheKey = () => 'folk-shade-1';
  return shade;
}
