// 大路和廣場的人群。模型在 street-body.js，共十三種體型、六級精細度，收進一個 BatchedMesh，一次繪製並逐人剔除。
// 姿勢全在頂點著色器計算：雙腳以兩節骨骼的反向運動鎖定地面，手臂與肩膀反向擺動。
// 五官、髮光環和動畫式明暗在片段著色器繪畫，仍受陰影和燈火影響。
import * as THREE from 'three';
import { TYPES, LEVELS, figure } from '../../shared/buildings/street-body.js';

const { sin, cos, PI, hypot, max, min, abs, sign, atan2 } = Math;
const WIDE = 11;   // 每人在貼圖的欄數

const pose = `
  uniform highp sampler2D folk; uniform float beat, going;
  attribute vec3 look; attribute vec2 mark;
  varying vec3 vCloth; varying vec2 vMark; flat varying float vSlot; flat varying vec4 vEye; flat varying vec4 vHair; varying vec4 vRest; flat varying vec2 vPull; flat varying float vNear;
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
  vec4 top=FOLK(0), low=FOLK(1), mantle=FOLK(2), hairs=FOLK(3), skin=FOLK(4), arms=FOLK(5), more=FOLK(6), eyes=FOLK(7), vest=FOLK(8), trim=FOLK(9), ext=FOLK(10);   // ext：步伐幅度、步態相位、望向鏡頭的程度和角度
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
  vec3 paintFace(vec3 base,vec2 m,vec4 eye,vec3 hair){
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
    float w=child?.0095:female?.0108:.0135, mx=m.x/w, my=.0365+.0022*mx*mx-(old?.0014*mx*mx:0.);
    if(female) c=mix(c,base*vec3(.93,.42,.40),.60*(1.-smoothstep(.7,1.15,length(vec2(mx*1.1,(m.y-.0352)/.0036)))));
    c=mix(c,vec3(.25,.055,.045)*(.4+base),.90*inkLine(m.y-my,.00085*(1.2-.6*mx*mx),e)*(1.-smoothstep(.88,1.05,abs(mx))));
    c=mix(c,shadow,.38*(1.-smoothstep(.3,1.,length(vec2(mx*1.5,(m.y-.0265)/.0028)))));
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

const linear = hex => new THREE.Color('#' + hex).toArray();
// 衣色以染料和泥土色為主，避開純白，在白牆前仍看得清楚。[上衣, 下身, 背心, 披風, 飾邊]
const OUTFITS = [
  ['B8705A', '5E5148', '6F5846', '8A5A4C', 'DCC08A'], ['C9A066', '56616E', '7C6146', '6F8470', '8A5A48'], ['8C9A70', '6E5E4C', '8A6E50', '64786A', 'D6C296'],
  ['6684A4', '6E6052', '4C5E78', '5A7494', 'D6C8A0'], ['A0626A', '57525C', '74505A', '84565E', 'DEC898'], ['6A9896', '61564C', '4E6E70', '56807E', 'DEC9A0'],
  ['B58C6A', '54626E', '80604A', 'A07C5C', 'EADAB4'], ['9488AC', '5E586C', '68607C', '746C92', 'D6C296'], ['D2B06E', '7E5A4C', '9C6A50', 'B48A5E', '74584A'],
  ['86A6B6', '6E6052', '5A7484', '688C9E', 'EADEC2'], ['CC9080', '626A5C', '66745A', '9E6458', 'EEDCB4'], ['74907C', '58544C', '80684E', '5E7E6C', 'D4AE78'],
  ['AE7E8C', '606478', '805A68', '906676', 'EAD6BE'], ['A08E70', '54605C', '687458', '84785C', 'BE7A64'],
].map(p => p.map(linear));
const GUARD = ['55688A', '565C68', '565C68', '4E6FA6', 'DCC08A'].map(linear);
const HAIRS = ['2A211D', '3B2A1E', '5A3A24', '7A4A2A', '9A5F34', 'B9803F', 'CFA15A', '3A3F55', '6A3A34', '8A6A4A', '2F2A33', 'A44F36'].map(linear), GREY = ['C9C6BE', 'A8A59E', 'DAD6CC'].map(linear);
const SKINS = ['FBDCC6', 'F8D4BB', 'F4CBAE', 'F6D0B6', 'F9D8C0', 'EBC09C', 'D8A580'].map(linear);
const EYES = ['3F6FA8', '4F8A5A', '7A4A2A', '8A6A2E', '5A4A8A', '3F7F86', '6A3A2A', '9A5A34'].map(linear);
// 手勢：[左臂抬, 左肘, 右臂抬, 右肘, 左外張, 左內轉, 右外張, 右內轉]
const HOLD = {
  walk:[0, .22, 0, .22, .02, .10, .02, .10], rest:[.02, .20, .03, .24, .02, .15, .02, .15], hip:[.02, .22, -.28, 1.62, .02, .15, .62, 1.25],
  both:[-.28, 1.62, -.28, 1.62, .62, 1.25, .62, 1.25], crossed:[.42, 1.62, .52, 1.66, .10, 1.12, .10, 1.10], clasp:[.10, 1.02, .12, 1.05, .00, .60, .00, .60],
  think:[.42, 1.60, .55, 2.18, .06, 1.12, .02, .42], tell:[.10, .60, .22, 1.10, .04, .25, .10, .15], lap:[.50, .86, .50, .86, .02, .38, .02, .38],
  cloak:[-.14, .12, -.14, .12, -.02, .10, -.02, .10], spear:[.02, .20, .10, 1.00, .02, .15, .00, .00], cane:[.04, .30, .10, .62, .03, .2, .00, .00], look:[.12, .95, .30, 1.15, .02, .5, .08, .3], sell:[.35, .85, .40, .95, .10, .15, .12, .15],
};
// 何時有多少人在街上。白天全部，黃昏六成，深夜一成半。
const share = h => { const k = [[0, .15], [5, .15], [7.2, 1], [16.8, 1], [18, .54], [19.5, .42], [21, .15], [24, .15]]; for (let i = 1; i < k.length; i++) if (h <= k[i][0]) { const [a, u] = k[i - 1], [b, v] = k[i]; return u + (v - u) * (h - a) / (b - a); } return .15; };

export function buildPeople(kit, taken, solids = [], { roads = [], indoors = [], lamps = [] } = {}) {
  const { randomizer, aim } = kit, random = randomizer(1201), spread = (a, b) => a + (b - a) * random(), pick = list => list[random() * list.length | 0];
  const { R, plazaR, poolN, poolS } = kit, folk = [];
  const seats = taken.filter(t => t.seat), meets = taken.filter(t => t.crowd || t.readers), solid = taken.filter(t => !t.seat && !t.crowd && !t.readers);
  // ---- 走路路線。同一圈的人速度相同，圈與圈不相交，所以不會互相穿過。
  const loops = [], parties = [];
  const lane = (a, z0, z1, n, way) => loops.push({ a, z0, z1, n, way, speed:spread(.95, 1.3) });
  [[.9, -R + 20, poolN - 4, 7, 1], [2.25, -R + 26, poolN - 6, 10, -1], [3.45, -R + 22, poolN - 5, 7, 1]].forEach(l => lane(...l));
  [[1, poolS + 6, -100, 8, -1], [2.7, poolS + 8, -92, 12, 1], [4.3, poolS + 7, -96, 12, -1], [5.8, poolS + 10, -99, 7, 1]].forEach(l => lane(...l));
  const rings = [23, 34, 45, 55, 63];   // 最外圈在三個攤位（半徑 68）之前
  rings.forEach((r, i) => loops.push({ r, n:[6, 8, 10, 11, 12][i], way:i % 2 ? 1 : -1, speed:spread(.9, 1.25) }));
  function along(loop, s, off, out) {
    if (loop.r) { const a = s / loop.r * loop.way, r = loop.r + off + 1.6 * sin(a * 3 + loop.r); out.set(r * sin(a), 0, -r * cos(a)); out.w = PI / 2 * loop.way - a; return out; }
    const { a, z0, z1, way, road } = loop, run = z1 - z0 - 2 * a, arc = PI * a, total = 2 * (run + arc);
    let d = ((s * way) % total + total) % total, x, z, dir;
    const r = a + off;
    if (d < run) { x = r; z = z0 + a + d; dir = 0; }
    else if ((d -= run) < arc) { const k = d / a; x = r * cos(k); z = z1 - a + r * sin(k); dir = -k; }
    else if ((d -= arc) < run) { x = -r; z = z1 - a - d; dir = PI; }
    else { const k = (d - run) / a; x = -r * cos(k); z = z0 + a - r * sin(k); dir = PI - k; }
    out.w = dir + (way < 0 ? PI : 0);
    // 其他大路：由路上座標轉到鎮座標
    if (road) { out.set(road.x0 + z * road.dx + x * road.dz, 0, road.z0 + z * road.dz - x * road.dx, out.w + road.turn); return out; }
    out.set(x, 0, z, out.w);
    return out;
  }
  const populate = (loop, random, spread) => {
    const length = loop.r ? PI * 2 * loop.r : 2 * (loop.z1 - loop.z0 - 2 * loop.a + PI * loop.a);
    let left = loop.n, i = 0;
    const slots = Math.ceil(loop.n * .72);
    while (left > 0) {
      const s = length * (i++ + spread(.1, .7)) / slots, pair = left > 1 && random() < .42, near = random(), party = { loop, s, speed:loop.speed, length, lag:0, v:1, held:0, folk:[] };
      parties.push(party);
      for (const off of pair ? [.36, -.36] : [spread(-.12, .12)]) { const p = { loop, s, off, speed:loop.speed, rank:near, shift:0, lean:0, side:0, step:0 }; folk.push(p); party.folk.push(p); left--; }
    }
  };
  for (const loop of loops) populate(loop, random, spread);
  // ---- 站立的人。三兩成群，避開路線、設施和截圖起點。
  const still = [], open = [[0, -470], [0, -472], [5, -420], [-7, -250], [0, -120], [8, -74], [8, -60], [40, 40], [30, -74], [-32.6, -61.2], [32.6, -61.2], [53.2, -44.6]];
  const clear = (x, z, gap) => still.every(p => hypot(p.x - x, p.z - z) > gap) && solid.every(p => hypot(p.x - x, p.z - z) > p.r + .3)
    && open.every(p => hypot(p[0] - x, p[1] - z) > 3.4);
  function gather(want, place) {
    for (let tries = 0; want > 0 && tries < 6000; tries++) {
      const [x, z] = place(), n = min(want, random() < .24 ? 1 : random() < .6 ? 2 : random() < .7 ? 3 : 4), r = n === 1 ? 0 : .42 + n * .1, base = spread(0, 7), rank = random();
      const spots = Array.from({ length:n }, (_, i) => { const a = base + i / n * PI * 2 + spread(-.25, .25); return { x:x + r * cos(a), z:z + r * sin(a), turn:n === 1 ? spread(-PI, PI) : Math.atan2(-cos(a), -sin(a)) + spread(-.25, .25), talk:n > 1 && random() < .5 ? spread(.5, 1) : 0, group:n, rank }; });
      if (!spots.every(p => clear(p.x, p.z, 1.5) && place.ok(p.x, p.z))) continue;
      still.push(...spots); want -= n;
    }
  }
  const zone = (make, ok) => Object.assign(make, { ok });
  // 攤主在櫃後招呼，一至兩名顧客低頭看貨。打烊後離開。
  let shop = 0;
  for (const t of solid) if (t.host) {
    const rank = .52 + .3 * random(), ux = cos(t.turn), uz = -sin(t.turn);
    still.push({ x:t.host[0], z:t.host[1], turn:t.turn, talk:.6, type:shop++ % 3 === 1 ? 3 : 5, hold:'sell', nod:.10, rank });
    if (random() < .9) still.push({ x:t.guest[0], z:t.guest[1], turn:t.turn + PI + spread(-.2, .2), talk:random() < .4 ? .5 : 0, hold:'look', nod:.34, rank });
    if (random() < .5) still.push({ x:t.guest[0] + ux * .95, z:t.guest[1] + uz * .95, turn:t.turn + PI + spread(-.35, .35), hold:pick(['look', 'think', 'clasp']), nod:.28, rank });
  }
  for (const s of seats) if (random() < s.chance) still.push({ x:s.x, z:s.z, turn:s.turn, sit:1, y:s.y ?? 0, rank:random() });
  // 廣場各處：花壇旁的一群人、佈告欄前的讀者。另用一組亂數
  const meet = randomizer(9173), vary = (a, b) => a + (b - a) * meet();
  for (const t of meets) {
    const rank = vary(.1, .95), n = t.crowd ?? t.readers, base = vary(0, 7), r = .50 + n * .11;
    for (let i = 0; i < n; i++) {
      if (t.readers) { const k = i - (n - 1) / 2; still.push({ x:t.x + k * .82 * cos(t.turn), z:t.z - k * .82 * sin(t.turn) + vary(-.15, .15), turn:t.turn + k * -.12, hold:['look', 'think', 'clasp', 'look'][i % 4], talk:i === 1 ? .5 : 0, rank }); continue; }
      const a = base + i / n * PI * 2 + vary(-.2, .2); still.push({ x:t.x + r * cos(a), z:t.z + r * sin(a), turn:atan2(-cos(a), -sin(a)) + vary(-.2, .2), talk:i % 2 ? 0 : vary(.5, 1), group:n, rank });
    }
  }
  // 衛兵守在城門內側和廣場入口，日夜都在
  for (const [x, z, turn] of [[4.4, -R + 14.4, PI], [-4.4, -R + 14.4, PI], [7.4, -98.5, PI], [-7.4, -98.5, PI]]) still.push({ x, z, turn, type:7, hold:'spear', rank:0 });
  const total = 380, avenue = still.length - meets.reduce((n, t) => n + (t.crowd ?? t.readers), 0);
  const gap = (-R + 16) + (poolN + R - 22) / 7 - 2;
  gather(max(6, 26 - avenue / 3 | 0), zone(() => [pick([1, -1]) * spread(4.7, 8), gap + (poolN + R - 22) / 7 * (random() * 7 - 1 | 0) + spread(-1.3, 1.3)], (x, z) => { const p = (poolN + R - 22) / 7, k = ((z - gap) % p + p * 1.5) % p - p / 2; return Math.abs(x) > 4.5 && Math.abs(x) < 9.6 && Math.abs(k) < 1.8; }));
  gather(30, zone(() => [pick([1, -1]) * spread(7, 10), spread(poolS + 4, -100)], x => Math.abs(x) > 6.8 && Math.abs(x) < 10));
  gather(total - folk.length - still.length, zone(() => { const a = spread(0, PI * 2), r = 15 + 62 * Math.sqrt(random()); return [r * cos(a), r * sin(a)]; }, (x, z) => { const r = hypot(x, z); return r > 14.5 && r < 77.5 && rings.every(k => Math.abs(r - k) > 2.7); }));
  // 其他大路和室內另用一組亂數，不影響原有的人。遠處不顯示。
  const settled = total;
  const more = randomizer(4321), between = (a, b) => a + (b - a) * more();
  for (const road of roads) for (const [x, z] of road.pairs) {
    const rank = more() * .5;
    for (const k of [1, -1]) still.push({ x:x + road.dx * k * .46, z:z + road.dz * k * .46, turn:road.turn + (k > 0 ? PI : 0) + between(-.3, .3), talk:more() < .6 ? between(.5, 1) : 0, group:2, rank, road:1 });
  }
  for (const [x, z, tx, tz, y] of indoors) still.push({ x, z, y, turn:atan2(tx - x, tz - z), talk:.5, group:2, rank:0, road:1, hold:'clasp' });
  folk.push(...still);
  roads.forEach((road, i) => { const from = folk.length; populate({ ...road.lane, road, way:i % 2 ? 1 : -1, speed:between(.95, 1.25) }, more, between); for (const p of folk.slice(from)) { p.road = 1; p.rank *= .5; } });

  // ---- 每人的外觀，存在一張浮點貼圖
  const data = new Float32Array(folk.length * WIDE * 4);
  let child = 0, sort0 = 0;
  const walkers = [0, 1, 3, 4, 6, 2, 0, 12, 1, 6, 3, 0, 4, 9], standers = [0, 3, 1, 6, 8, 12, 0, 4, 9, 2, 3, 1, 5, 6, 8, 12], sitters = [0, 3, 9, 12, 0, 10, 11];
  folk.forEach((p, i) => {
    // 依次取用體型，鄰近的人不會相同。約每十二人有一名小孩。
    p.type ??= p.sit ? sitters[sort0++ % sitters.length] : i % 12 === 7 && !p.y && !(p.loop && p.off > 0) && !p.hold ? 10 + child++ % 2 : p.loop ? walkers[sort0++ % walkers.length] : standers[sort0++ % standers.length];
    const type = TYPES[p.type], { girl, old } = type, small = type.child, [top, low, vest, cloak, trim] = type.spear ? GUARD : OUTFITS[(i * 5 + (i / OUTFITS.length | 0)) % OUTFITS.length];
    // 拄杖的手和斗篷下的手不作手勢
    const quiet = type.cane || type.wrap || type.spear;
    const name = type.cane ? 'cane' : type.wrap ? 'cloak' : p.hold ?? (p.loop ? 'walk' : p.sit ? 'lap' : p.talk ? 'tell' : pick(girl ? ['clasp', 'clasp', 'rest', 'hip', 'think'] : ['rest', 'hip', 'crossed', 'crossed', 'think', 'both']));
    // 長袖袍和披風下的手勢只用貼身的幾種
    const hold = HOLD[(type.cape || type.robe) && ['both', 'hip'].includes(name) ? 'clasp' : name];
    p.size = small ? spread(.66, .75) : (girl ? spread(.89, .97) : spread(.96, 1.05)) * (old ? .95 : 1); p.wide = small ? spread(1.0, 1.06) : spread(.97, 1.03);
    const rate = p.loop ? PI * 2 * p.speed / (1.1667 * p.size * p.wide) : 0;
    data.set([...top, spread(0, PI * 2), ...low, rate, ...cloak, p.sit ?? 0, ...pick(old ? GREY : HAIRS), quiet ? 0 : p.talk ?? 0, ...pick(SKINS), p.loop || type.spear ? 0 : spread(-.25, .25),
      ...hold.slice(0, 4), ...hold.slice(4), ...pick(EYES), old ? 3 : small ? 2 : girl ? 1 : 0, ...vest, p.loop ? (type.wrap ? .35 : 1) : 0, ...trim, p.nod ?? 0, p.loop ? 1 : 0, 0, 0, 0], i * WIDE * 4);
    p.at = (i * WIDE + 10) * 4; p.rate = rate; p.beat = PI * 2 / (1.1667 * p.size * p.wide);
  });
  const texture = new THREE.DataTexture(data, WIDE, folk.length, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  const uniforms = { folk:{ value:texture }, beat:{ value:0 }, going:{ value:1 } };
  const material = new THREE.MeshStandardMaterial({ roughness:.86, side:THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + pose)
      .replace('#include <beginnormal_vertex>', posing).replace('#include <begin_vertex>', 'vec3 transformed=posed;');
    shader.fragmentShader = 'varying vec3 vCloth; varying vec2 vMark; flat varying float vSlot; flat varying vec4 vEye; flat varying vec4 vHair; varying vec4 vRest; flat varying vec2 vPull; flat varying float vNear;\n' + shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + painting + draping).replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + shading)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(woven&&fine>0.){
          vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx);
          float turn=dot(sx,r1); vec2 slope=vec2(drape(vRest.xyz+dFdx(vRest.xyz)),drape(vRest.xyz+dFdy(vRest.xyz)))-fold;
          normal=normalize(abs(turn)*normal-1.5*fine*sign(turn)*(slope.x*r1+slope.y*r2));
        }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        // 背光面補一點柔光，膚色和衣色在陰影下仍清楚
        reflectedLight.indirectDiffuse*=slot==14||slot==0?1.75:1.4;`)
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
        if(slot==14) cloth=paintFace(cloth,vMark,vEye,vHair.rgb);
        else if(slot==4&&fine>0.){ // 頭髮：髮絲明暗和一圈鋸齒形的光環
          float strand=.5+.5*sin(vMark.x*9.+sin(vMark.x*23.)), ring=vMark.y-.168-.010*abs(fract(vMark.x*1.6)-.5)*2.;
          cloth*=.86+.20*strand; cloth+=(cloth*1.1+.05)*smoothstep(-.013,-.004,ring)*(1.-smoothstep(.004,.012,ring));
        }
        animeWarm=slot==14||slot==0?vec3(.55,.16,.08):vec3(.10,.05,.03);
        diffuseColor.rgb*=cloth;`);
  };
  material.customProgramCacheKey = () => 'street-people-4';
  const shapes = TYPES.map(t => Array.from({ length:LEVELS }, (_, l) => figure(t, l))), all = shapes.flat();
  const mesh = new THREE.BatchedMesh(folk.length, all.reduce((n, g) => n + g.attributes.position.count, 0), all.reduce((n, g) => n + g.index.count, 0), material);
  mesh.name = 'street-people'; mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  const ids = shapes.map(list => list.map(g => mesh.addGeometry(g)));

  // ---- 腳下的影子。陰影貼圖不會每幀重算，走動的人改用貼地的影形。
  const BASE = LEVELS - 1;
  let stretch = 1, bearing = 0;
  const shade = new THREE.MeshLambertMaterial({ color:'#fff', transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 });
  // 同一批平面也畫路燈的光圈：黃昏時天光仍亮，地面乘上暖色才看得見。混色為乘法，石縫保持清楚。
  const dusk = { value:0 };
  Object.assign(shade, { blending:THREE.CustomBlending, blendSrc:THREE.DstColorFactor, blendDst:THREE.OneMinusSrcAlphaFactor, blendSrcAlpha:THREE.ZeroFactor, blendDstAlpha:THREE.OneFactor });
  shade.onBeforeCompile = shader => {
    shader.uniforms.dusk = dusk;
    shader.vertexShader = 'attribute float pool;varying vec2 vAt;flat varying float vNear,vPool;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAt=vec2(position.x,position.z); vPool=pool; vec3 apart=cameraPosition-(modelMatrix*instanceMatrix[3]).xyz; apart.y-=clamp(apart.y,0.,1.74); vNear=smoothstep(.56,.84,length(apart));`);
    // 已在建築陰影內的地面沒有直射光，影形自動消失。
    shader.fragmentShader = 'uniform float dusk;varying vec2 vAt;flat varying float vNear,vPool;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float soft=.05+.10*vAt.y, u=abs(vAt.x), v=vAt.y;
      float legs=(1.-smoothstep(.13-soft*.5,.13+soft,u))*smoothstep(-.06,.03,v)*(1.-smoothstep(.45,.62,v));
      float body=1.-smoothstep(.75,1.25,length(vec2(u/.235,(v-.65)/.26)));
      float head=1.-smoothstep(.7,1.35,length(vec2(u/.115,(v-.905)/.09)));
      float shape=max(max(legs,body),head)+.5*(1.-smoothstep(.1,.32,length(vec2(u,v*1.8))));
      float lit=clamp(reflectedLight.directDiffuse.g*1.6,0.,1.), ring=max(0.,1.-length(vec2(vAt.x/.55,(vAt.y-.5)/.625)));
      diffuseColor.a=vPool>.5?0.:min(shape,1.)*.50*lit*vNear;
      outgoingLight=vPool>.5?vec3(1.9,1.05,.34)*ring*ring*(.45+.55*ring)*dusk:vec3(.13,.145,.21)*diffuseColor.a;
      #include <opaque_fragment>`);
  };
  const plate = new THREE.PlaneGeometry(1.1, 1.25).rotateX(-PI / 2).translate(0, 0, .5);
  const shadows = new THREE.InstancedMesh(plate, shade, folk.length + lamps.length);
  plate.setAttribute('pool', new THREE.InstancedBufferAttribute(Float32Array.from({ length:folk.length + lamps.length }, (_, i) => +(i >= folk.length)), 1));
  shadows.name = 'street-people-shade'; shadows.receiveShadow = true; shadows.frustumCulled = false; shadows.renderOrder = 2;

  const matrix = new THREE.Matrix4(), spin = new THREE.Quaternion(), slant = new THREE.Quaternion();
  const place = new THREE.Vector3(), scale = new THREE.Vector3(), spot = new THREE.Vector4();
  function put(p, i) {
    mesh.setMatrixAt(i, matrix.compose(place.set(p.x, .02 + (p.y ?? 0), p.z), spin.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.turn), scale.set(p.size * p.wide, p.size, p.size * p.wide)));
    const tall = p.gone || p.away ? 0 : p.size * 1.73 * stretch * (p.sit ? .72 : 1);
    shadows.setMatrixAt(i, matrix.compose(place.set(p.x, .045 + (p.y ?? 0), p.z), slant, scale.set(p.gone || p.away ? 0 : 1, 1, tall)));
  }
  lamps.forEach(([x, z, r], i) => { r *= .62; shadows.setMatrixAt(folk.length + i, matrix.makeScale(r / .55, 1, r / .625).setPosition(x, .17, z - .5 * r / .625)); });
  // 太陽移動後，影子的方向和長度要跟着改。低角度時限制長度。
  const facing = new THREE.Vector3(9, 9, 9);
  function follow() {
    if (facing.distanceToSquared(aim) < 1e-5) return false;
    facing.copy(aim); stretch = min(3.2, hypot(aim.x, aim.z) / max(.05, aim.y)); bearing = Math.atan2(-aim.x, -aim.z);
    slant.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, bearing);
    return true;
  }
  follow();
  folk.forEach((p, i) => { if (p.loop) { along(p.loop, p.s, p.off, spot); p.x = spot.x; p.z = spot.z; p.turn = spot.w; } mesh.addInstance(ids[p.type][BASE]); p.level = BASE; put(p, i); });

  // 等級按距離排序決定，並限制各級人數，保住三角形預算。
  const reach = [5.2, 12, 25, 45, 120], cap = kit.phone ? [2, 5, 10, 22, 90] : [3, 6, 12, 22, 130], order = folk.map((_, i) => i), far = new Float32Array(folk.length), view = new THREE.Vector3();
  let wait = 0, clock = 0, hour = null, distant = true;
  // 入夜後各人陸續回家。只在遠處或鏡頭背後消失；直接改時間時立即更新。
  function homeward(x, z) {
    const now = kit.hour.value, part = share(now), jump = hour === null || Math.abs(now - hour) > .3;
    hour = now;
    kit.camera.getWorldDirection(view);
    folk.forEach((p, i) => {
      const gone = p.rank >= part && p.rank > 0;
      if (gone === !!p.gone) return;
      const dx = p.x - x, dz = p.z - z;
      if (!jump && hypot(dx, dz) < 60 && dx * view.x + dz * view.z > -2) return;
      p.gone = gone; mesh.setVisibleAt(i, !gone && !p.away); put(p, i); shadows.instanceMatrix.needsUpdate = true;
    });
  }
  function sort(x, y, z) {
    homeward(x, z);
    distant = false;
    // 其他大路的人只在 140 公尺內出現，室內的只在 60 公尺內
    folk.forEach((p, i) => {
      if (!p.road) return;
      const away = hypot(p.x - x, y, p.z - z) > (p.y ? 60 : 140) - (p.away ? 6 : 0);
      if (!away) distant = true;
      if (away === !!p.away) return;
      p.away = away; mesh.setVisibleAt(i, !away && !p.gone); put(p, i); shadows.instanceMatrix.needsUpdate = true;
    });
    folk.forEach((p, i) => { far[i] = p.gone || p.away ? 1e6 : hypot(p.x - x, y - 1, p.z - z) - (p.level === BASE ? 0 : .8); });
    order.sort((a, b) => far[a] - far[b]);
    const k = kit.detail.value;
    let used = 0, level = 0;
    for (const i of order) {
      while (level < BASE && (far[i] > reach[level] * k || used >= cap[level] * k)) { level++; used = 0; }
      used++;
      if (folk[i].level !== level) { folk[i].level = level; mesh.setGeometryIdAt(i, ids[folk[i].type][level]); }
    }
  }
  // ---- 讓路。行人按路線左右繞過鏡頭，繞不開便停步等候；站立的人退半步並望向鏡頭。
  const CLEAR = 1.15, FIELD = 3.6, index = new Map(folk.map((p, i) => [p, i])), here = new THREE.Vector4(), there = new THREE.Vector4();
  const ease = v => { v = max(0, min(1, v)); return v * v * (3 - 2 * v); }, limit = (v, k) => max(-k, min(k, v)), wrap = a => a - PI * 2 * Math.round(a / (PI * 2));
  const walls = solids.filter(o => o.y0 < 1.5 && o.y1 > .25);
  const hits = (x, z, r) => walls.some(o => {
    const dx = x - o.x, dz = z - o.z;
    if (o.kind === 'drum') return hypot(dx, dz) < o.r + r;
    const c = cos(o.turn), n = sin(o.turn);
    return abs(dx * c - dz * n) < o.w / 2 + r && abs(dx * n + dz * c) < o.d / 2 + r;
  });
  const crowded = (x, z, r, self) => still.some(p => p !== self && !p.gone && abs(p.x - x) < r && hypot(p.x - x, p.z - z) < r);
  parties.forEach((q, i) => { const next = parties[i + 1]?.loop === q.loop ? parties[i + 1] : parties.find(o => o.loop === q.loop); q.next = next === q ? null : next; });
  let dirty = false;
  // 只有數值改變才重傳貼圖
  function tell(p, ...v) { for (let k = 0; k < 4; k++) if (abs(data[p.at + k] - v[k]) > 1e-4) { data[p.at + k] = v[k]; dirty = true; } }
  const cam = { x:0, z:0, vx:0, vz:0 };
  function track(dt, x, z) {
    const vx = (x - cam.x) / dt, vz = (z - cam.z) / dt, ok = dt > 0 && hypot(vx, vz) < 12;
    const k = min(1, 14 * dt);
    cam.vx = ok ? cam.vx + (vx - cam.vx) * k : 0; cam.vz = ok ? cam.vz + (vz - cam.vz) * k : 0; cam.x = x; cam.z = z;
  }
  const reached = q => q.s + (clock - q.lag) * q.speed;
  // 側移後的位置會否碰到設施或站立的人。在經過鏡頭的一段取三點。
  function unblocked(q, p, a, shift, people) {
    const { road } = q.loop;
    for (const j of [-.6, 0, .6]) {
      along(q.loop, reached(q) + max(0, a + j), p.off, there);
      const X = there.x + cos(there.w) * shift, Z = there.z - sin(there.w) * shift;
      // 其他大路有屋角伸出，側移不可超出該路的淨闊
      if (road && abs((Z - road.z0) * road.dx - (X - road.x0) * road.dz) > road.lane.wide) return false;
      if (hits(X, Z, .22) || people && crowded(X, Z, .5)) return false;
    }
    return true;
  }
  // 以某個速度沿路線走，未來 2.4 秒內離鏡頭最近多少。到最後仍在接近便當作避不開。
  const PACES = [1, .6, 1.5, .25, 0, 2];
  function nearest(q, p, v) {
    let best = 1e9, last = 1e9;
    for (let t = 0; t < 2.41; t += .12) {
      along(q.loop, reached(q) + v * q.speed * t, p.off, there);
      last = hypot(there.x + cos(there.w) * p.shift - cam.x - cam.vx * t, there.z - sin(there.w) * p.shift - cam.z - cam.vz * t);
      best = min(best, last);
    }
    return v !== 1 && last - best < .05 ? 0 : best;
  }
  function stroll(q, dt, step, low) {
    const { loop } = q, s = reached(q);
    let halt = false, stuck = false, near = false, pace = null, close = false;
    const fleet = hypot(cam.vx, cam.vz);
    const list = q.folk, seen = [];
    for (const p of list) {
      along(loop, s, p.off, here);
      const tx = sin(here.w), tz = cos(here.w), dx = cam.x - here.x, dz = cam.z - here.z;
      const a = dx * tx + dz * tz, across = -(dx * tz - dz * tx), ahead = 3.2 + .45 * max(0, min(6, -(cam.vx * tx + cam.vz * tz)));
      const va = cam.vx * tx + cam.vz * tz, m = { p, x:here.x, z:here.z, w:here.w, a, across, ahead, on:low && !p.gone && a > -2.4 && a < ahead && abs(across) < FIELD, goal:hypot(dx, dz) < 3 ? p.shift : 0 };
      // 鏡頭移動時，先看加快或放慢能否錯開；能錯開便不側移。正面相遇錯不開，才靠側移。
      const vb = cam.vx * tz - cam.vz * tx, soon = max(0, min(1.2, a / max(.6, q.speed - va)));
      m.pass = across - vb * soon;   // 並排時鏡頭會在哪一側
      m.on &&= abs(m.pass) < FIELD;
      if (fleet > .5 && low && !p.gone && hypot(dx, dz) < 1.3 + 2.4 * (fleet + 1.5)) close = true;
      if (m.on) { near = true; if (!p.side || (abs(a) < 1 || fleet > .5) && abs(m.pass + p.shift) > .3) p.side = sign(m.pass + p.shift) || 1; } else p.side = 0;
      seen.push(m);
    }
    // 同行的人一起決定，保持間距
    const way = close ? PACES.find(v => list.every(p => p.gone || nearest(q, p, v) > 1.25)) : undefined;
    if (way !== undefined) { for (const m of seen) m.crossing = true; if (way !== 1) pace = way; }
    // 等候太久便收窄距離通過，最後由淡出處理
    const gap = q.held > 7 ? .62 : q.held > 5 ? .8 : CLEAR, squeeze = 1 - gap / FIELD;
    for (const m of seen) if (!m.on && !m.crossing) m.goal = 0;
    for (const m of seen) if (m.on && !m.crossing) {
      const { p, a, pass:across } = m, now = across + p.shift;
      const want = side => {
        const base = min(...seen.filter(o => o.on && (o.p.side === side || o === m)).map(o => o.pass * side));
        return side * (gap + max(0, base) * squeeze + across * side - base) - across;
      };
      let to = want(p.side);
      const slight = abs(to) < .02;
      if (!slight && q.held <= 7 && !unblocked(q, p, a, to, q.held <= 5)) {
        const other = want(-p.side);
        if ((a > 1.3 || abs(now) < .25) && abs(other) < 2.6 && unblocked(q, p, a, other, q.held <= 5)) { p.side = -p.side; to = other; }
        else if (a > 0) { to = null; stuck = true; if (a < 2) halt = true; }
      }
      if (a > 0 && a < 1.35 && abs(now) < gap - .3) halt = true;
      m.goal = to === null ? p.shift : to * (a > 0 ? 1 - ease((a - 1.1) / (m.ahead - 1.1)) : 1 - ease((-a - 1.1) / 1.3));
    }
    if (halt && stuck) q.held += step; else if (!near) q.held = 0;
    // 前面的人停下，後面的人也停下
    if (q.next && !q.next.folk.every(p => p.gone)) { const d = ((reached(q.next) - s) % q.length + q.length) % q.length; if (d < 1.3) halt = true; }
    const aim = halt ? 0 : pace ?? (near ? 1 : 1 + limit(q.lag * 2, .15));
    q.v += (aim - q.v) * min(1, 7 * step);
    const lag = q.lag + dt * (1 - q.v);
    q.lag = !near && pace === null && lag * q.lag <= 0 && !halt ? 0 : lag;
    for (const m of seen) {
      const { p } = m, fast = (1.7 + .2 * hypot(cam.vx, cam.vz)) * step, by = limit((m.goal - p.shift) * min(1, 7 * step), fast);
      if (abs(by) > 1e-6 || p.shift) p.shift = abs(p.shift + by) < 1e-4 && !m.goal ? 0 : p.shift + by;
      const drift = step > 0 ? by / step : 0;
      p.lean += (limit(atan2(drift, max(.7, q.v * q.speed)), .7) - p.lean) * min(1, 8 * step);
      p.x = m.x + cos(m.w) * p.shift; p.z = m.z - sin(m.w) * p.shift; p.turn = m.w + p.lean;
      p.step = (p.step + abs(by) * p.beat * max(0, 1 - q.v)) % (PI * 2);
      const slow = max(0, 1 - q.v), look = limit(wrap(atan2(cam.x - p.x, cam.z - p.z) - p.turn), .9);
      const mind = m.on ? slow * .9 : 0;
      tell(p, min(1, max(q.v * 1.3, abs(drift) / 1.2)), (p.step - q.lag * p.rate) % (PI * 2), mind, mind ? look : data[p.at + 3]);
      put(p, index.get(p));
    }
  }
  const standing = still;
  still.forEach(p => { p.home = { x:p.x, z:p.z, turn:p.turn }; p.mind = p.pace = p.phase = 0; p.way = null; });
  const WAYS = [0, .4, -.4, .8, -.8, 1.2, -1.2];
  function stand(p, step, low) {
    const { home } = p, vv = cam.vx * cam.vx + cam.vz * cam.vz;
    // 按鏡頭未來 0.75 秒的去向取最近點，快步走來時提早讓開
    const soon = vv > .01 ? max(0, min(.75, ((home.x - cam.x) * cam.vx + (home.z - cam.z) * cam.vz) / vv)) : 0;
    const dx = home.x - cam.x - cam.vx * soon, dz = home.z - cam.z - cam.vz * soon, d = hypot(dx, dz), close = low && !p.gone && d < 2.1;
    if (!close && !p.busy) return;
    const rooted = p.sit || p.hold === 'sell' || p.y;   // 室內地方窄，只轉頭
    let gx = home.x, gz = home.z, turn = home.turn, look = p.gaze ?? 0;
    if (close) {
      const to = wrap(atan2(cam.x - p.x, cam.z - p.z) - home.turn);
      // 退後的方向：遠離鏡頭；有阻礙便斜退，全被擋住便留在原位
      const quick = vv > .25, back = min(quick ? .8 : .5, 1.25 - d);
      if (!rooted && back > 0) {
        // 走來的鏡頭看整條去路，向側面退；停下的鏡頭便直接退開。選定後記住方向，不會中途轉向。
        const ahead = quick ? max(0, ((home.x - cam.x) * cam.vx + (home.z - cam.z) * cam.vz) / vv) : 0;
        const ox = home.x - cam.x - cam.vx * ahead, oz = home.z - cam.z - cam.vz * ahead;
        const base = hypot(ox, oz) > .08 ? atan2(ox, oz) : quick ? atan2(cam.vz, -cam.vx) : home.turn + PI;
        const spot = (way, far = back) => [home.x + sin(way) * far, home.z + cos(way) * far];
        const good = way => { const [X, Z] = spot(way, max(back, .3)); return !hits(X, Z, .2) && !crowded(X, Z, quick ? .4 : .5, p); };
        if (p.way === null || !good(p.way) || !quick && abs(wrap(p.way - base)) > 1.6) { const k = WAYS.find(k => good(base + k)); p.way = k === undefined ? null : base + k; }
        if (p.way !== null) [gx, gz] = spot(p.way);
      } else p.way = null;
      if (!rooted && p.hold !== 'spear' && d < 1.5) turn = home.turn + to - limit(to, .6);
      look = limit(wrap(atan2(cam.x - p.x, cam.z - p.z) - p.turn), .95);
    }
    const mx = gx - p.x, mz = gz - p.z, far = hypot(mx, mz), go = min(far, far * min(1, (vv > .25 ? 10 : 6) * step), (vv > .25 ? 1.9 : 1.1) * step);
    if (far > 1e-4) { p.x += mx / far * go; p.z += mz / far * go; }
    const lead = mx * sin(p.turn) + mz * cos(p.turn) < 0 ? -1 : 1, rate = step > 0 ? go / step : 0;
    const swing = limit(wrap(turn - p.turn) * min(1, 5 * step), 2.6 * step); p.turn += swing;
    p.phase = (p.phase + lead * go * p.beat * 1.4 + abs(swing) * 1.2) % (PI * 2);
    p.pace += (min(.6, rate * .9 + (step > 0 ? abs(swing) / step * .15 : 0)) - p.pace) * min(1, 8 * step);
    p.mind += ((close && d < 1.9 ? 1 : 0) - p.mind) * min(1, 4 * step);
    p.gaze = (p.gaze ?? 0) + (look - (p.gaze ?? 0)) * min(1, 8 * step);
    p.busy = close || far > .002 || p.mind > .01 || p.pace > .01 || abs(wrap(turn - p.turn)) > .002;
    if (!p.busy) { p.x = home.x; p.z = home.z; p.turn = home.turn; p.mind = p.pace = 0; }
    tell(p, p.pace, p.phase, p.mind, p.gaze);
    put(p, index.get(p));
  }
  return {
    parts:[mesh, shadows], count:folk.length, folk, parties, ids, uniforms,
    update(dt, x, y, z, still) {
      uniforms.going.value = still ? 0 : 1;
      if (!still) { clock += dt; uniforms.beat.value = clock; }
      const moved = follow();
      const glow = kit.lamp.value; dusk.value = glow * (1 - glow) * 4; // 其他大路的人排在最後；附近沒有他們時不送出影子
      shadows.count = dusk.value > .01 ? folk.length + lamps.length : distant ? folk.length : settled;
      const step = min(dt, .1), low = y < 2.6;
      track(dt, x, z);
      if (moved) folk.forEach(put);
      if (!still) { for (const q of parties) stroll(q, dt, step, low); for (const p of standing) stand(p, step, p.y ? y - p.y > .8 && y - p.y < 2.6 : low); }
      if (dirty) { texture.needsUpdate = true; dirty = false; }
      if (!still || moved) shadows.instanceMatrix.needsUpdate = true;
      if ((wait -= dt) < 0 || hypot(x - sort.x, z - sort.z) > 3) { wait = .4; sort(x, y, z); sort.x = x; sort.z = z; }
      shadows.visible = y < 260;
    },
  };
}
