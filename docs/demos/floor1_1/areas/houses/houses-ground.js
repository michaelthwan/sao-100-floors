// 房屋之間的地面。一塊平面，由距離圖決定街道、巷道、小院和綠地，不分層，遠看不會閃爍。
import * as THREE from 'three';
import { away } from '../../shared/buildings/houses-away.js';
import { SIDE, SPAN } from '../../shared/buildings/houses-survey.js';
import { detail, noiseGLSL } from '../../shared/buildings/houses-skin.js';
import { shapesGLSL } from '../../shared/terrain/terrain-detail.js';

// 計算在背景執行緒進行，houses.js 一有配置便開始
export const measure = (town, plan) => away('survey', {
  volumes:plan.volumes.map(({ x, z, w, d, c, s, shed, y0 }) => ({ x, z, w, d, c, s, shed:!!shed, y0 })), streets:plan.streets.map(({ x0, z0, dx, dz, l, half }) => ({ x0, z0, dx, dz, l, half })), patches:town.patches.map(p => [...p]),
});
function chart(data) {
  const map = new THREE.DataTexture(data, SIDE, SIDE, THREE.RGBAFormat);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

export function ground(town, plan, high, data, stone) {
  const [TX, TZ] = town.at.map(v => v.toFixed(1)), poolN = town.poolN.toFixed(1), poolS = town.poolS.toFixed(1);
  // 外圍的圓，減去大路、水池花園、廣場和黑鐵宮前庭
  const { sin, cos, acos, asin, PI } = Math, R = town.radius - 5, N = town.aveN + 1, S = town.aveS + 1, P = town.plaza + 2, [palaceZ, palaceW] = town.palace, W = palaceW + 8, Z = palaceZ + palaceW + 10;
  const right = [], arc = (r, a, b, n) => Array.from({ length:n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [r * sin(t), -r * cos(t)]; });
  const [, ne, se] = town.garden;
  right.push(...arc(R, PI, asin(N / R), 90), [N, ne[1]], ne, se, [S, se[1]], ...arc(P, asin(S / P), acos((4 - town.plaza) / P), 48), [W, town.plaza - 4], [W, Z], [0, Z]);
  const pos = [], normal = [], index = [];
  for (const side of [1, -1]) {
    const pts = right.map(([x, z]) => new THREE.Vector2(side > 0 ? x : -x, z)), start = pos.length / 3;
    for (const p of pts) { pos.push(p.x, .02, p.y); normal.push(0, 1, 0); }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const up = (pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[b].y - pts[a].y) * (pts[c].x - pts[a].x) < 0;
      index.push(start + a, start + (up ? b : c), start + (up ? c : b));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  const m = new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.95 }), map = chart(data);
  m.customProgramCacheKey = () => 'house-ground';
  m.onBeforeCompile = s => {
    s.uniforms.uSurvey = { value:map }; s.uniforms.uStone = { value:stone }; s.uniforms.uHigh = high; s.uniforms.uDetail = detail;
    s.vertexShader = 'varying vec2 vPlan;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan=position.xz;');
    s.fragmentShader = `varying vec2 vPlan; uniform sampler2D uSurvey, uStone; uniform float uHigh, uDetail;\n${noiseGLSL}${shapesGLSL}
      // 不等寬石板，回傳 (縫, 色號, 縫的斜率)。斜率直接由公式求得，低日光下石縫才不會成鋸齒。
      float ramp(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return 6.*t*(1.-t)/(b-a); }
      // gap 傳回到石縫的距離（缺角也算在內）和由石板中心起的位置。tip 為這塊石板的傾斜
      vec4 slabs(vec2 p,vec2 size,float px,out vec3 gap,out vec2 tip){
        float row=floor(p.y/size.y), v=p.y-row*size.y, wide=size.x*(.78+.44*fabHash(vec2(row,3.)));
        float a=p.x+fabHash(vec2(row,9.))*size.x*3., col=floor(a/wide), u=a-col*wide;
        float eu=min(u,wide-u), ev=min(v,size.y-v), edge=min(eu,ev)-.012*fabNoise(p*6.);
        // 約四成石板的一角崩缺，邊緣參差
        vec2 who=vec2(col*2.+step(wide*.5,u),row*2.+step(size.y*.5,v)); float lost=fabHash(who+21.);
        edge=min(edge,(eu+ev)*.72-(lost>.80?.05+.10*fabHash(who+5.):.012)-.035*fabNoise(p*17.)*step(.80,lost)); gap=vec3(edge,u-wide*.5,v-size.y*.5); tip=(vec2(fabHash(vec2(col,row)+31.),fabHash(vec2(col,row)+47.))-.5);
        vec2 way=eu<ev?vec2(u<wide-u?1.:-1.,0.):vec2(0.,v<size.y-v?1.:-1.);
        return vec4(smoothstep(.006,.035+px,edge),fabHash(vec2(col,row)),way*ramp(.006,.035+px,edge));
      }
      // 大路石板的延續。算法和座標與 fabric.js 的 ashlar 相同，圖案在交界處相接。
      // 每塊石板按離大路的距離決定去留，邊緣參差。half_ 為大路的半寬。
      vec4 verge(vec2 at,float half_,float px,out float near,out vec2 slope){
        vec2 fab=vec2(at.x+${TX},-(at.y+${TZ})); float row=floor(fab.y/.9), v=fab.y-row*.9, wide=.9*(.8+.45*fabHash(vec2(row,3.)));
        float shift=fabHash(vec2(row,9.))*2.7, along=fab.x+shift, col=floor(along/wide), u=along-col*wide, eu=min(u,wide-u), ev=min(v,.9-v), edge=min(eu,ev), sharp=1.-smoothstep(.03,.14,px);
        float middle=abs((col+.5)*wide-shift-(${TX}))-half_, id=fabHash(vec2(col,row));
        near=mix(1.-smoothstep(.2,1.5,abs(at.x)-half_),step(middle,.46+1.15*fabHash(vec2(col+3.,row+11.))),sharp);
        vec3 c=vec3(.760,.672,.521)*mix(1.,.80+.36*id,.35+.65*sharp)*(.88+.24*(fabNoise(fab*2.1)*.6+fabNoise(fab*9.)*.4));
        c*=mix(vec3(1.),mix(vec3(.93,.98,1.07),vec3(1.08,1.,.90),fabHash(vec2(row,col+7.))),.7)*mix(1.,mix(.46,1.,smoothstep(.008,.03+px,edge)),.3+.7*sharp)*(.86+.14*smoothstep(.2,.7,fabNoise(vec2(fab.x*1.4,fab.y*.13))));
        slope=(eu<ev?vec2(u<wide-u?1.:-1.,0.):vec2(0.,v<.45?-1.:1.))*ramp(0.,.07,edge)*.02;
        return vec4(c,edge);
      }\n` + s.fragmentShader.replace('#include <map_fragment>', `
        vec4 lay=texture2D(uSurvey,vPlan/${SPAN}.+.5);
        float wall=lay.r*6., road=lay.g*16.-8., park=lay.a*16.-8., relief=0.; vec2 carve=vec2(0.);
        float turn=texelFetch(uSurvey,ivec2((vPlan/${SPAN}.+.5)*${SIDE}.),0).b*3.14159265;
        float dist=length(vViewPosition)/uDetail, far=smoothstep(90.,300.,dist), px=max(fwidth(vPlan.x),fwidth(vPlan.y)), sharp=1.-smoothstep(.05,.26,px);
        float broad=fabNoise(vPlan*.16), mid=fabNoise(vPlan*.9), fine=fabNoise(vPlan*7.);
        // 街道：橫鋪大石板，兩邊有排水溝和邊石
        vec2 st=vec2(-sin(turn)*vPlan.x+cos(turn)*vPlan.y, cos(turn)*vPlan.x+sin(turn)*vPlan.y);
        vec3 gapA,gapB; vec2 tipA,tipB; vec4 a=slabs(st,vec2(.86,.56),px,gapA,tipA);
        vec3 street=vec3(.50,.435,.345)*mix(1.,.86+.24*a.y,sharp)*mix(1.,mix(.60,1.,a.x),sharp)*(.92+.14*broad);
        float gutter=smoothstep(-.95,-.86,road)*(1.-smoothstep(-.42,-.33,road));
        street=mix(street,vec3(.30,.29,.27),gutter*.75);
        // 巷道：較細的石塊，方向隨地段改變
        float bend=fabNoise(vPlan*.021)*3.;
        vec2 q=mat2(cos(bend),sin(bend),-sin(bend),cos(bend))*vPlan;
        vec2 lanes=vPlan.yx+.10*vec2(fine,mid);
        vec4 b=slabs(lanes,vec2(.62,.46),px,gapB,tipB);
        vec3 lane=mix(vec3(.40,.375,.325),vec3(.47,.425,.35),broad)*mix(1.,.80+.34*b.y,sharp)*mix(1.,mix(.58,1.,b.x),sharp);
        // 石面：磨痕、深色污斑和細裂紋；縫裡長草，靠牆和路邊較多，路中央只有泥
        float closeUp=(1.-smoothstep(16.,38.,dist))*sharp, speck=fabNoise(mat2(.83,.56,-.56,.83)*vPlan*21.)*.6+fabNoise(mat2(.42,.91,-.91,.42)*vPlan*37.)*.4, stain=smoothstep(.55,.80,mid*.6+fabNoise(vPlan*2.7)*.4);
        // 少數石板有一條斜裂紋。細坑的取樣方向轉了角，看不出格子
        vec2 ca=vec2(cos(a.y*40.),sin(a.y*40.)), cb=vec2(cos(b.y*40.),sin(b.y*40.));
        float crackA=(1.-smoothstep(.003,.010+px,abs(dot(gapA.yz,ca)+.09*(fabNoise(st*7.)-.5)+.03*(fabNoise(st*31.)-.5)))), crackB=(1.-smoothstep(.003,.010+px,abs(dot(gapB.yz,cb)+.08*(fabNoise(lanes*7.)-.5)+.03*(fabNoise(lanes*31.)-.5))));
        vec2 r1=mat2(.788,.616,-.616,.788)*vPlan, r2=mat2(.956,-.292,.292,.956)*vPlan; float chisel=smoothstep(.50,.80,fabNoise(r1*11.)*.55+fabNoise(r2*27.)*.45), pit=smoothstep(.62,.78,fabNoise(r2*43.+fabNoise(r1*9.)*3.)*.6+fabNoise(r1*19.)*.4); vec2 worn=vec2(smoothstep(.02,.10,gapA.x),smoothstep(.02,.09,gapB.x));
        // 石面與店鋪相同：貼圖給低反差的色差，另加大塊色斑
        vec3 hew=mix(vec3(1.),min(texture2D(uStone,r2*.36).rgb/vec3(.105,.081,.056),vec3(1.5)),.42)*(.84+.32*fabNoise(r1*2.3)+.10*fabNoise(r2*9.));
        street*=mix(vec3(1.),hew*vec3(.97+.07*speck)*(1.-.20*stain)*(1.-.08*chisel-.05*pit)*(1.10-.12*worn.x)*(.93+.16*fract(a.y*13.7))*(1.-.45*crackA*step(.86,fract(a.y*7.3))),closeUp); lane*=mix(vec3(1.),hew*vec3(.95+.09*speck)*(1.-.22*stain)*(1.-.06*pit)*(1.10-.12*worn.y)*(.90+.22*fract(b.y*13.7))*(1.-.48*crackB*step(.82,fract(b.y*7.3))),closeUp);
        float sprout=fabNoise(vPlan*1.3)*.6+fabNoise(vPlan*8.)*.4, quiet=smoothstep(-3.4,-.6,road);
        float weedA=(1.-smoothstep(.0,.012+.060*speck,gapA.x))*smoothstep(.64-.12*quiet,.74-.12*quiet,sprout), weedB=(1.-smoothstep(.0,.015+.070*speck,gapB.x))*smoothstep(.52,.66,sprout);
        vec3 blade=closeUp>0.?dtBlades(vPlan*15.,px*15.,0.):vec3(0.), weed=mix(vec3(.085,.105,.040),vec3(.17,.27,.075)*(.7+.7*blade.z),blade.x*dtSee(.05,px)); street=mix(street,weed,weedA*sharp*.9); lane=mix(lane,weed,weedB*sharp*.92);
        // 小院：泥土和草
        float yard=smoothstep(3.0,3.5,wall+(mid-.5)*1.1)*smoothstep(1.6,2.4,road);
        vec3 soil=mix(vec3(.27,.205,.13),vec3(.35,.27,.175),mid)*(.88+.2*fine), grass=mix(vec3(.085,.205,.04),vec3(.175,.315,.07),mid*.6+.4*fine)*(.72+.55*mix(.5,fabNoise(mat2(.8,.6,-.6,.8)*vPlan*13.)*.5+.5*fabNoise(mat2(.3,.95,-.95,.3)*vPlan*31.),sharp));
        // 草地近看有草葉、落葉和小石
        if(closeUp>.0){
          vec3 b1=dtBlades(vPlan*5.6,px*5.6,broad*6.), b2=dtBlades(vPlan*13.+5.,px*13.,broad*6.+.8), lf=dtLeaves(vPlan*mat2(4.4,1.9,-1.9,4.4),.02+.16*smoothstep(.5,.75,broad),px*4.8), pb=dtStones(vPlan*6.+9.,.34,px*6.); float s1=dtSee(.15,px)*closeUp, s2=dtSee(.05,px)*closeUp;
          grass=mix(grass*mix(1.,.72,s1),grass*mix(vec3(.80,.90,.75),vec3(1.65,1.45,1.05),b1.y)*(.75+.55*b1.z),b1.x*s1); grass=mix(grass,vec3(.13,.27,.055)*mix(vec3(.75,.88,.8),vec3(1.8,1.45,1.),b2.y)*(.7+.6*b2.z),b2.x*s2);
          soil=mix(soil,mix(vec3(.25,.23,.20),vec3(.50,.46,.38),pb.y)*(.6+.5*pb.x),min(1.,pb.x*1.4)*s1); vec3 fallen=dtLeafTone(lf.y)*(1.-.28*lf.z); grass=mix(grass,fallen,lf.x*s1); soil=mix(soil,fallen,lf.x*s1);
        }
        vec3 plot=mix(soil,grass,smoothstep(.30,.52,mid*.6+broad*.5));
        float paved=1.-yard, inRoad=1.-smoothstep(-.03-px*.5,.03+px*.5,road);
        vec3 tone=mix(plot,lane,paved);
        // 牆腳的青苔和積塵
        tone=mix(tone,vec3(.15,.19,.085),(1.-smoothstep(.05,.42,wall+(fine-.5)*.3))*.55*(1.-inRoad));
        tone=mix(tone,street,inRoad);
        float turf=1.-smoothstep(-.4,.5,park+(mid-.5)*1.6);
        tone=mix(tone,grass,turf*(1.-inRoad));
        // 街道方向在路口會突變，所以把斜率轉回平面座標，不直接對 st 求導
        vec2 gx=dFdx(vPlan), gy=dFdy(vPlan), face=vec2(-sin(turn)*a.z+cos(turn)*a.w, cos(turn)*a.z+sin(turn)*a.w);
        // 水溝的斜率：垂直於街道，左右由相隔 1.2 公尺的兩點決定。貼圖插值的精度不足以直接求導
        vec2 across=vec2(-sin(turn),cos(turn));
        across*=clamp((texture2D(uSurvey,(vPlan+across*.6)/${SPAN}.+.5).g-texture2D(uSurvey,(vPlan-across*.6)/${SPAN}.+.5).g)*13.3,-1.,1.);
        // 起伏用各自座標的斜率換成畫面斜率，小於幾個像素時淡出
        float carveOn=(1.-smoothstep(.010,.055,px))*(1.-smoothstep(18.,50.,dist)), bare=1.-turf*(1.-inRoad);
        vec2 joint=mix(vec2(dot(b.zw,dFdx(lanes)),dot(b.zw,dFdy(lanes)))*paved,vec2(dot(face,gx),dot(face,gy)),inRoad)*.018*bare;
        joint-=.03*inRoad*(ramp(-.95,-.86,road)-ramp(-.42,-.33,road))*vec2(dot(across,gx),dot(across,gy));
        // 石板高低不平：每塊各自傾斜少許
        vec2 tipOut=vec2(-sin(turn)*tipA.x+cos(turn)*tipA.y, cos(turn)*tipA.x+sin(turn)*tipA.y);
        joint+=mix(vec2(dot(tipB,dFdx(lanes)),dot(tipB,dFdy(lanes)))*paved*.085,vec2(dot(tipOut,gx),dot(tipOut,gy))*.055,inRoad)*bare;
        relief=(.012*fabNoise(r1*3.7)+.004*fabNoise(r2*11.))*carveOn; carve=joint*carveOn;
        // 大路兩旁：石板延伸進來，外側是踩實的淺色泥地，沒有一條直的明暗界線
        float half_=vPlan.y<${poolN}?${N}.:${S.toFixed(1)}, out_=abs(vPlan.x)-half_, beside=step(abs(vPlan.x),half_+4.)*(vPlan.y<${poolN}?1.:step(${poolS},vPlan.y)*step(vPlan.y,-60.));
        if(beside>.5){
          float near; vec2 tilt; vec4 slab=verge(vPlan,half_,px,near,tilt);
          tone=mix(tone,vec3(.43,.375,.28)*(.80+.3*fine),.62*(1.-inRoad)*(1.-smoothstep(.3,2.6,out_+(mid-.5)*1.4)));
          tone=mix(tone,slab.rgb*mix(vec3(1.),hew,closeUp)*mix(1.,.84,smoothstep(0.,1.5,out_)),near);
          carve=mix(carve,vec2(dot(tilt,gx),dot(tilt,gy))*carveOn,near);
        }
        // 窄巷的冷色暗部。近看交給陰影，遠看補足。
        float shut=1.-smoothstep(.2,3.4,wall);
        tone*=mix(vec3(1.),vec3(.15,.22,.33),shut*(.30+.70*far*uHigh)*(1.-turf));
        diffuseColor.rgb=tone;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(relief!=0.||carve!=vec2(0.)) normal=fabBump(-vViewPosition,normal,relief,carve);');
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.name = 'house-ground';
  return mesh;
}
