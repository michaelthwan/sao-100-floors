// 城外的地面：整層的草坡、土路、沙地、林地和山，以及溪水和岸石。
import * as THREE from 'three';
import { useGround } from '../../shared/terrain/terrain-colour.js';
import { buildGround } from './terrain-mesh.js';
import { buildWater } from './terrain-water.js';
import { buildTiles } from './terrain-tiles.js';
import { buildStones } from './terrain-stones.js';

function groundMaterial(kit, ground) {
  const f = v => v.toFixed(2), gates = kit.town.gates.map(g => g * Math.PI / 180);
  // 只在護城河外岸和城門前的石路淡出，露出下面塗色的平地。仍排在不透明的物件前面繪製
  const m = new THREE.MeshLambertMaterial({ blending:THREE.CustomBlending, blendSrc:THREE.SrcAlphaFactor, blendDst:THREE.OneMinusSrcAlphaFactor, blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, ground.uniforms, { landDay:kit.daylight, landField:{ value:1 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float stone; varying vec4 landIn; varying float landHill;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlandIn=vec4(position,stone); landHill=normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 landIn; varying float landHill; uniform vec3 landDay; uniform float landField;\n${ground.glsl}
      // 卵石：每格一顆，傳回邊緣到中心的高度和該顆的深淺
      vec2 landHash(vec2 c){ vec3 q=fract(c.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
      float landGlow=0.;
      // 岩面的凹凸：橫向層理、斜向節理和細小坑紋。由世界座標決定，附近才畫
      float landRelief(vec3 p){
        vec2 q=vec2(p.x*.92+p.z*.55,p.y*1.5+(p.z*.92-p.x*.55)*.45), w=q+3.*vec2(texture2D(gr_Noise,q/210.).a,texture2D(gr_Noise,q/170.+.5).b);
        float a=texture2D(gr_Noise,w/vec2(190.,58.)).r, b=texture2D(gr_Noise,(w.x*vec2(.8,-.3)+w.y*vec2(.35,.9))/vec2(52.,150.)).g;
        // 斷續的裂縫，不成網格
        float some=smoothstep(.35,.65,texture2D(gr_Noise,q/330.).g);
        return smoothstep(.0,.16,abs(a-.5))*(.25+.3*some)+smoothstep(.0,.13,abs(b-.5))*(.40-.3*some)+texture2D(gr_Noise,q/47.).a*.45+texture2D(gr_Noise,q/14.).b*.20;
      }
      vec3 landPebble(vec2 p){
        vec2 c=floor(p), f=p-c; float one=9.; vec2 who=c;
        for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=vec2(i,j), r=o+.15+.7*landHash(c+o)-f; float d=dot(r,r); if(d<one){one=d;who=c+o;} }
        vec2 h=landHash(who+7.); float r=.30+.22*h.y; return vec3(1.-smoothstep(r*.55,r,sqrt(one)),h);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 landAt=landIn.xz, landTown=landAt-vec2(${f(kit.TX)},${f(kit.TZ)});
        float landOut=length(landTown), landEdge=(texture2D(gr_Noise,landAt/96.).b-.5)*2.4, landGate=1e3, landBump=0., landBumpy=0.;
        ${gates.map(a => `{ vec2 w=vec2(${Math.sin(a).toFixed(5)},${(-Math.cos(a)).toFixed(5)}); if(dot(landTown,w)>0.) landGate=min(landGate,abs(dot(landTown,vec2(-w.y,w.x)))); }`).join(' ')}
        // 石橋止於 R + 40。橋端以前完成混合，避免透出底圖的斜切路肩。
        float landShow=smoothstep(${f(kit.R + 34)},${f(kit.R + 36)},landOut+landEdge)*mix(smoothstep(${f(kit.R + 36)},${f(kit.R + 39)},landOut+landEdge*.6),1.,smoothstep(8.4,9.4,landGate+landEdge*.3))*step(length(landAt),${f(kit.plan.radius)});
        if(landShow<.004) discard;
        vec4 land=groundColour(landAt);
        // 近看的草葉和砂粒。遠處由 mipmap 變成平均色
        float blade=texture2D(gr_Noise,landAt/vec2(3.1,5.3)).r+texture2D(gr_Noise,landAt.yx/vec2(2.3,6.1)+.4).g, grit=texture2D(gr_Noise,landAt/2.4).b;
        land.rgb*=mix(.82+.36*grit,.76+.24*blade,land.a);
        // 草葉畫不到的遠處：一片片草浪的深淺和草尖的亮色，接上近處的草
        float lawnFar=smoothstep(60.,170.,length(vViewPosition))*smoothstep(.35,.9,land.a)*landField;
        if(lawnFar>0.){ float m1=texture2D(gr_Noise,landAt/vec2(210.,120.)).g, m2=texture2D(gr_Noise,landAt/vec2(76.,300.)+.3).r, m3=texture2D(gr_Noise,landAt/vec2(900.,520.)+.6).b;
          float crest=smoothstep(.40,.66,m1*.5+m2*.3+m3*.2); land.rgb*=mix(vec3(1.),mix(vec3(.80,.86,.84),vec3(1.24,1.18,.94),crest),lawnFar); }
        // 岩石：直接取世界高度畫岩層和裂隙。露岩頂部有苔草
        float landStone=smoothstep(.4,.6,landIn.w), landRock=max(gr_Rock,landStone);
        if(landRock>.01){
          float up=landIn.w>.5?abs((vec4(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),0.)*viewMatrix).y):landHill;
          float steep=max(1.-smoothstep(.66,.90,up),gr_Rock*(1.-smoothstep(.90,.97,up))); vec2 side=vec2(landAt.x*.92+landAt.y*.55,landIn.y);
          float bend=texture2D(gr_Noise,side/vec2(1500.,700.)).r*6., band=texture2D(gr_Noise,vec2(side.x/2600.,(side.y+bend)/62.)).g, thin=texture2D(gr_Noise,vec2(side.x/700.,(side.y+bend)/17.)).b, crack=texture2D(gr_Noise,side/vec2(74.,520.)).b, spot=texture2D(gr_Noise,landAt/71.+side.y/90.).a;
          vec3 rock=mix(vec3(.27,.25,.225),vec3(.52,.47,.39),band*.65+spot*.35)*(.80+.26*thin)*mix(1.,.70+.38*smoothstep(.18,.5,crack),steep);
          // 層層突出的岩階：上緣亮，下方有陰影。斷續出現
          float shelf=(side.y+bend*1.4)/3.1, tread=fract(shelf), blur=clamp(fwidth(shelf)*2.,.04,1.);
          float lip=mix(.5,smoothstep(0.,blur,tread)*(1.-tread),1.-smoothstep(.35,.9,blur));
          rock*=mix(1.,.70+.62*lip,steep*smoothstep(.30,.55,texture2D(gr_Noise,vec2(side.x/900.,floor(shelf)*.171)).a));
          float turf=(1.-steep)*smoothstep(.34,.60,spot*.6+blade*.2+.12);
          vec3 cap=mix(vec3(.11,.20,.055),land.rgb,step(landIn.w,.5)*.4);
          land=mix(land,vec4(mix(rock,cap,turf*.85),turf*.6),landRock);
          float near=landRock*(1.-smoothstep(25.,80.,length(vViewPosition)));
          if(near>0.){ landBump=landRelief(landIn.xyz); landBumpy=near*(1.-turf*.85); land.rgb*=mix(1.,.56+.46*landBump,landBumpy); }
          landGlow=landRock*steep;
        }
        float landFar=length(vViewPosition), landClose=1.-smoothstep(14.,46.,landFar);
        if(landClose>0.&&gr_Stony+gr_Track+gr_Sand>.02&&landStone<.5){
          vec3 k=landPebble(landAt*vec2(4.6,4.1)+.6*land.r), s=landPebble(landAt*vec2(10.3,9.4)+3.);
          // 岸邊鋪滿卵石，路面只露出零星幾顆
          vec3 small=vec3(.74)+s.x*(.10+.34*s.y), large=mix(vec3(.72,.76,.82),vec3(1.26,1.18,1.02),k.y)*(.80+.24*k.x);
          land.rgb*=mix(vec3(1.),mix(small,large,smoothstep(.0,.35,k.x)),gr_Stony*landClose);
          float chip=step(.86,s.y)*s.x*max(gr_Track,gr_Sand*.8)*landClose;
          land.rgb=mix(land.rgb,vec3(.60,.55,.45)*(.7+.5*s.z),chip*.7);
          land.rgb*=1.-.16*gr_Track*landClose*(1.-smoothstep(.0,.5,texture2D(gr_Noise,landAt/9.).a));
        }
        // 林下的落葉：一片片深淺不同的碎斑
        if(landClose>0.&&gr_Litter>.02){ vec3 leaf=landPebble(landAt*mat2(8.1,3.4,-6.2,13.9)+1.7*land.r); land.rgb=mix(land.rgb,mix(vec3(.27,.155,.05),vec3(.19,.20,.06),leaf.z)*(.7+.7*leaf.y),step(.35,leaf.y)*smoothstep(.0,.6,leaf.x)*gr_Litter*landClose*.6*(1.-landStone)); }
        diffuseColor=vec4(land.rgb,landShow);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        {
          // 露岩混入平面法線，有稜角而不生硬
          if(landIn.w>.5) normal=normalize(mix(normal,normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition))),.55));
          if(landBumpy>0.){
            // 由相鄰像素的高低求法線
            vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition), rx=cross(dy,normal), ry=cross(normal,dx); float det=dot(dx,rx);
            vec3 slope=sign(det)*clamp(dFdx(landBump)*rx+dFdy(landBump)*ry,-abs(det)*4.,abs(det)*4.)*.13*landBumpy;
            normal=normalize(abs(det)*normal-slope);
          }
          float landNear=1.-smoothstep(18.,70.,landFar);
          if(landNear>0.){
            // 地面細微起伏，用兩點差求斜度
            vec2 q=landIn.xz/vec2(19.,17.); float e=.0035, o=texture2D(gr_Noise,q).a;
            vec2 tilt=vec2(texture2D(gr_Noise,q+vec2(e,0.)).a-o,texture2D(gr_Noise,q+vec2(0.,e)).a-o)*(landIn.w>.5?1.2:mix(1.3,.35,max(gr_Track,gr_Stony)))*landNear;
            normal=normalize(normal-(viewMatrix*vec4(tilt.x,0.,tilt.y,0.)).xyz);
          }
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // 背光的崖面，補上草地反射的暖光
        totalEmissiveRadiance+=diffuseColor.rgb*landDay*vec3(.17,.15,.11)*landGlow;`);
  };
  return m;
}

export async function build(kit) {
  const ground = useGround(kit), group = new THREE.Group();
  const { WILD } = kit.terrain, skip = { x0:WILD.x - WILD.a, z0:WILD.z - WILD.b, nx:Math.ceil(WILD.a * 2 / 64), nz:Math.ceil(WILD.b * 2 / 64) }, material = groundMaterial(kit, ground);
  const [land, floor] = await Promise.all([buildGround(kit, material), buildTiles(kit, material, skip)]), water = buildWater(kit, ground), stones = buildStones(kit);
  group.add(floor.mesh, land.mesh, water.mesh, stones.mesh);
  group.userData.report = { ground:land.triangles, floor:floor.triangles, rocks:floor.rocks, water:water.triangles, stones:stones.total };
  const update = (dt, elapsed, camera) => {
    const detail = kit.detail.value;
    // 在鎮內的街上看不到溪水
    water.mesh.visible = camera.position.y > 25 || Math.hypot(camera.position.x - kit.TX, camera.position.z - kit.TZ) > kit.R + 10;
    land.select(camera, detail); floor.update(camera, detail); water.update(dt, camera, detail); stones.update(camera, detail);
  };
  update(0, 0, kit.camera);
  return { group, world:true, solids:floor.solids, update };
}

export default { name:'terrain', group:'outer', priority:30, visible:distance => true, space:'world', build };
