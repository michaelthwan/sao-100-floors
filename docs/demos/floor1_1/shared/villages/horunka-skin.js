// 霍倫卡村的材質：一個材質畫全部表面，另有地面、炊煙和爐火。
import * as THREE from 'three';
import { noiseGLSL } from '../buildings/houses-skin.js';
import { PLASTER, STONE, TILE, THATCH, WOOD, METAL, GLAZE, CLOTH, LEAF, SOIL, SHADE } from './horunka-tools.js';

const f = v => v.toFixed(2);
// openings：村屋內天光的來源 [x, y, z]
export function villageSkin(kit, clock, openings, worn = 0) {
  const m = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.88, side:THREE.DoubleSide });
  m.customProgramCacheKey = () => 'horunka';
  m.onBeforeCompile = s => {
    s.uniforms.uLamp = kit.lamp; s.uniforms.uWind = clock; s.uniforms.uDay = kit.daylight; s.uniforms.uAim = { value:kit.aim }; s.uniforms.uWorn = { value:worn };   // worn 為 1 時灰泥才會剝落
    s.vertexShader = 'uniform vec3 uAim; attribute vec4 aInfo; attribute vec2 aFlat; uniform float uWind; varying vec3 vAt, vFacing; varying vec2 vFlat; flat varying vec4 vInfo; varying float vEave;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAt=position; vFacing=normal; vFlat=aFlat; vInfo=aInfo; vEave=aInfo.w;
      if(aInfo.w>0.&&aInfo.x>${CLOTH - .5}&&aInfo.x<${LEAF + .5}){
        float gust=.6+.4*sin(uWind*.5+position.x*.09+position.z*.07), t=uWind*1.7+position.x*.8+position.z*.6;
        transformed+=vec3(sin(t)+.35*sin(t*2.3+position.y*3.),.12*sin(t*1.7),.8*sin(t*.83+1.))*aInfo.w*gust;
      }
      // 木料的影：沿太陽的方向落在牆上。背光的牆收到牆後
      if(aInfo.x>${SHADE - .5}){
        float up=dot(uAim,normal); vec3 slip=-(uAim-normal*up)/max(up,.12)*aInfo.y; float reach=length(slip); slip*=min(1.,.32/max(reach,.001));
        if(up<.04) slip=-normal*.3;
        transformed+=slip; vAt=transformed; vFlat.x+=dot(slip,normalize(cross(vec3(0.,1.,0.),normal)));
      }`);
    s.fragmentShader = `uniform float uWorn; varying vec3 vAt, vFacing; varying vec2 vFlat; flat varying vec4 vInfo; varying float vEave; uniform float uLamp; uniform vec3 uDay;
      ${noiseGLSL}
      const vec3 openings[${openings.length}]=vec3[${openings.length}](${openings.map(o => `vec3(${o.map(f).join()})`).join()});
      float tidy(float w){ return 1.-smoothstep(.25,.9,w); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        int surf=int(vInfo.x+.5); bool shaded=surf==${SHADE}; if(shaded){ if(abs(vFlat.x)>vFlat.y) discard; surf=${PLASTER}; } bool room=vInfo.z>.5; float leaded=0., pane=.5, relief=0., rough=.88, metal=0., away=length(vViewPosition), close=1.-smoothstep(9.,34.,away);
        vec3 way=abs(vFacing); vec2 q=way.y>.6?vAt.xz:way.x>way.z?vAt.zy:vAt.xy; vec2 px=fwidth(vFlat);
        if(surf==${PLASTER}){
          float broad=fabNoise(q*.7), mid=fabNoise(q*2.6+7.), grain=fabNoise(q*13.)*tidy(fwidth(q.x+q.y)*13.);
          diffuseColor.rgb*=.86+.16*broad+.10*mid; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.80,.72,.60),smoothstep(.55,.85,fabNoise(q*vec2(1.7,.5)+3.))*.45);
          relief=(.008*mid+.003*grain)*close;
          if(!room){
            // 抹刀痕、細裂紋，和剝落後露出的泥底和木條
            float trowel=fabNoise(vec2(q.x*1.3+q.y*.5,q.y*4.6)+40.); diffuseColor.rgb*=.95+.10*trowel; relief+=.006*trowel*close;
            float bend=fabNoise(q*2.2+61.)*.9, vein=abs(fabNoise(q*vec2(.95,.62)+bend*.35+17.)-.5), some=smoothstep(.50,.66,fabNoise(q*.55+88.)), cw=fwidth(vein);
            float crack=some*(1.-smoothstep(.003,.009+cw*1.2,vein))*tidy(cw*26.); diffuseColor.rgb*=1.-.50*crack; relief-=.006*crack*close;
            float lost=fabNoise(q*.80+113.)*.70+fabNoise(q*3.7+5.)*.22+fabNoise(q*11.)*.08+.10*(1.-smoothstep(.3,1.5,vAt.y)), edge0=uWorn*smoothstep(.758,.773,lost), lip=uWorn*smoothstep(.720,.758,lost)*(1.-edge0);
            vec3 daub=vec3(.33,.235,.145)*(.72+.45*fabNoise(q*7.))*mix(1.,.70+.42*smoothstep(.1,.5,abs(fract(q.y*7.5+.12*fabNoise(q*vec2(1.5,4.)))-.5)*2.),tidy(fwidth(q.y)*9.));
            diffuseColor.rgb=mix(diffuseColor.rgb*(1.+.10*lip),daub,edge0); relief-=.016*edge0*close;
          }
          // 牆腳的潮痕和簷下的陰影
          if(!room){ diffuseColor.rgb*=mix(vec3(.66,.64,.56),vec3(1.),smoothstep(.2,1.3+.5*broad,vAt.y)); diffuseColor.rgb*=mix(.62,1.,smoothstep(-.05,.85,vEave-vAt.y)); }
        } else if(surf==${STONE}){
          // 不規則的毛石，近看才有縫
          vec2 g=q*vec2(2.1,3.3); float row=floor(g.y); g.x+=fabHash(vec2(row,4.))*3.; vec2 cell=floor(g), u=fract(g); float id=fabHash(cell+vec2(3.,9.));
          float soft=tidy(fwidth(g.x+g.y)*1.6), edge=min(min(u.x,1.-u.x)/2.1,min(u.y,1.-u.y)/3.3), seam=smoothstep(.006,.045,edge+(fabNoise(q*9.)-.5)*.02);
          diffuseColor.rgb*=mix(1.,.74+.44*id,soft)*mix(1.,mix(.55,1.,seam),soft)*(.86+.22*fabNoise(q*4.));
          relief=.008*seam*soft*close; rough=.95;
          if(!room) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.21,.07),smoothstep(.62,.85,fabNoise(q*1.3+20.))*.45*(1.-smoothstep(.2,1.4,vAt.y)));
        } else if(surf==${TILE}){
          float cw=.25, ch=.34, col=floor(vFlat.x/cw), k=fract(vFlat.x/cw)-.5, v=vFlat.y/ch+.12*fabHash(vec2(col,3.)), row=floor(v), t=fract(v), sharp=tidy(max(px.x/cw,px.y/ch)), id=fabHash(vec2(col,row+31.));
          float hump=sqrt(max(0.,1.-3.4*k*k));
          diffuseColor.rgb*=(.80+.30*fabNoise(vFlat*.6))*mix(1.,.72+.50*id,.2+.8*sharp)*mix(.86,(.5+.5*smoothstep(0.,.55,hump))*(.66+.34*smoothstep(0.,.16,t)),sharp);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.22,.08),smoothstep(.60,.84,fabNoise(vFlat*vec2(.5,.9)+11.))*.24);
          relief=.03*hump*sharp*close; rough=.78;
        } else if(surf==${THATCH}){
          float bend=fabNoise(vFlat*vec2(1.1,.6))*.5, fineS=tidy(px.x*30.), midS=tidy(px.x*9.);
          float straw=mix(.5,fabNoise(vec2((vFlat.x+bend*.12)*30.,vFlat.y*1.9)),fineS), reed=mix(.5,fabNoise(vec2((vFlat.x+bend*.2)*8.,vFlat.y*.9+5.)),midS);
          float lay=vFlat.y/.62+.30*fabNoise(vec2(vFlat.x*1.4,floor(vFlat.y/.62)*7.)), step1=fract(lay), rowS=tidy(px.y*2.4);
          diffuseColor.rgb*=(.62+.40*straw+.34*reed)*mix(1.,.70+.34*smoothstep(0.,.22,step1),rowS)*(.82+.30*fabNoise(vFlat*.42+2.));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.155,.19,.055)*(.7+.6*reed),smoothstep(.56,.82,fabNoise(vFlat*vec2(.36,.6)+vFacing.zx*3.)*.8+.2*reed)*.62);
          relief=(.014*straw+.018*reed)*close; rough=.97;
        } else if(surf==${WOOD}){
          float fineS=tidy(px.y*30.), grain=mix(.5,fabNoise(vec2(vFlat.x*1.6,vFlat.y*30.)),fineS), ring=mix(.5,fabNoise(vec2(vFlat.x*.8,vFlat.y*8.)),tidy(px.y*8.));
          diffuseColor.rgb*=.66+.28*grain+.36*ring; relief=.0025*grain*close; rough=.80;
          if(!room) diffuseColor.rgb*=mix(.72,1.,smoothstep(0.,.5,vAt.y));
        } else if(surf==${METAL}){ metal=.7; rough=.45+.2*fabNoise(q*7.); }
        else if(surf==${GLAZE}){
          rough=.2;
          // 菱格鉛條和每格玻璃的深淺。只用於窗，不用於水面
          if(vInfo.y<0.&&way.y<.6){
            vec2 g=vec2(vFlat.x+vFlat.y,vFlat.x-vFlat.y)*4.6, cell=floor(g), u=abs(fract(g)-.5); float w=max(fwidth(g.x),fwidth(g.y)), lead=smoothstep(.43-w,.47,max(u.x,u.y))*tidy(w*1.5); pane=fabHash(cell+3.);
            leaded=lead; diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.9*pane),vec3(.030,.028,.026),lead); rough=mix(.12+.22*pane,.7,lead);
          }
        }
        else if(surf==${CLOTH}){ diffuseColor.rgb*=.92+.14*fabNoise(vFlat*3.); rough=.97; }
        else if(surf==${LEAF}){ diffuseColor.rgb*=.80+.36*fabNoise(vAt.xz*1.3+vAt.y); rough=.85; }
        else if(surf==${SOIL}){ float clod=fabNoise(q*5.)*.6+fabNoise(q*14.)*.4*tidy(fwidth(q.x+q.y)*14.); diffuseColor.rgb*=.68+.6*clod; relief=.03*clod*close; rough=1.; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(relief!=0.) normal=fabBump(-vViewPosition,normal,relief,vec2(0.));
        if(surf==${LEAF}) normal=normalize(vNormal);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // glow 正數長亮，負數隨燈火亮起。室內的窗在白天透光
        if(surf==${GLAZE}){ totalEmissiveRadiance+=vec3(1.,.42,.12)*(vInfo.y<0.?-vInfo.y*uLamp:0.)*(1.-.90*leaded)*(.72+.5*pane); if(!room&&vInfo.y<0.) totalEmissiveRadiance+=vec3(.17,.25,.36)*uDay*(1.-uLamp)*(1.-leaded)*(.12+.60*pane*pane+.35*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.)); if(room&&vInfo.y<0.) totalEmissiveRadiance+=vec3(.92,.95,.86)*uDay*(1.-uLamp)*.75; }
        else if(vInfo.y!=0.&&!shaded) totalEmissiveRadiance+=diffuseColor.rgb*(vInfo.y>0.?vInfo.y:-vInfo.y*uLamp);
        if(surf==${LEAF}) totalEmissiveRadiance+=diffuseColor.rgb*uDay*.10*(1.-uLamp);`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        if(shaded){ reflectedLight.directDiffuse*=.10; reflectedLight.directSpecular*=0.; }
        if(room){
          float sky=.42;
          for(int i=0;i<${openings.length};i++){ vec3 d=vAt-openings[i]; sky+=.6*exp(-dot(d,d)*.14); }
          sky=min(sky,1.)*(.7+.3*smoothstep(0.,.4,vAt.y));
          reflectedLight.indirectDiffuse*=sky; reflectedLight.indirectSpecular*=sky;
        }`);
  };
  return m;
}

// 地面：泥路、廣場卵石、菜田和屋腳的陰影。遮罩由配置計算，四個通道依次為泥、石、田、陰影
// under：{ uniforms, half, x, z }，地形區的道路圖和村中心。給了就在村口漸退，露出地形區的路
export function groundSkin(mask, span, under) {
  const m = new THREE.MeshStandardMaterial({ roughness:.97, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-6 });
  m.customProgramCacheKey = () => 'horunka-ground' + (under ? '-road' : '');
  m.onBeforeCompile = s => {
    s.uniforms.uMask = { value:mask };
    if (under) s.uniforms.gr_Ways = under.uniforms.gr_Ways;
    s.vertexShader = 'varying vec2 vPlan;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan=position.xz;');
    s.fragmentShader = `varying vec2 vPlan; uniform sampler2D uMask;${under ? 'uniform sampler2D gr_Ways;' : ''}
      ${noiseGLSL}` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 k=texture2D(uMask,vPlan/${span.toFixed(1)}+.5); float relief=0., away=length(vViewPosition), close=1.-smoothstep(8.,30.,away), px=length(fwidth(vPlan));
        float n=fabNoise(vPlan*.8)*.6+fabNoise(vPlan*2.9)*.4, tiny=fabNoise(vPlan*17.)*(1.-smoothstep(.02,.06,px));
        float earth=smoothstep(.28,.62,k.r+(n-.5)*.42), cob=smoothstep(.35,.60,k.g+(n-.5)*.35), soil=smoothstep(.35,.6,k.b+(n-.5)*.16);
        ${under ? `{ float road=texture2D(gr_Ways,(vPlan+vec2(${under.x.toFixed(1)},${under.z.toFixed(1)}))/${(under.half * 2).toFixed(1)}+.5).r*12.; earth*=1.-smoothstep(24.,44.,length(vPlan)+6.*(n-.5))*(1.-smoothstep(5.,9.,road)); }` : ''}
        vec3 tone=vec3(.42,.295,.165)*(.76+.34*n+.16*tiny); tone=mix(tone,tone*vec3(1.22,1.18,1.08),smoothstep(.55,.95,k.r));
        // 村口的路逐漸換成地形區的土色，兩邊才接得上
        tone=mix(tone,mix(vec3(.716,.584,.301),vec3(.577,.434,.202),clamp(n*.6+tiny*.35,0.,1.))*(.82+.30*tiny+.10*n),smoothstep(24.,56.,length(vPlan)));
        // 卵石：每格一塊，位置、大小和深淺各異
        vec2 g=vPlan*4.3, c0=floor(g); float near1=9., near2=9.; vec2 id=c0;
        for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c=c0+vec2(i,j); float h=fabHash(c+.37); vec2 o=g-c-.5-.32*vec2(h-.5,fabHash(c+9.1)-.5)*2.; float d=dot(o,o); if(d<near1){near2=near1;near1=d;id=c;} else near2=min(near2,d); }
        float gap=smoothstep(.02,.20,sqrt(near2)-sqrt(near1)), calm=1.-smoothstep(.018,.075,px), tint=fabHash(id+5.);
        vec3 stone=mix(vec3(.40,.345,.27),vec3(.36,.36,.335),tint)*mix(1.,.72+.5*fabHash(id+2.),calm)*mix(.86,mix(.56,1.,gap),calm)*(.84+.28*n);
        // 村心鋪面邊緣有散落卵石。每塊的陷入深度不同，泥沙沿縫覆蓋。
        float shoulder=smoothstep(.02,.36,k.g)*(1.-smoothstep(.4,.78,k.g));
        float buried=smoothstep(.38,.68,tint*.64+n*.36)*smoothstep(.08,.64,gap);
        cob=mix(cob,buried,shoulder*.85*calm);
        float grit=fabNoise(vPlan*6.7+tiny*.38);
        ${under?.x === -684 ? `// 土沿著低窪處蓋過石面。遠看保留石群，近看才逐顆分開。
        float worn=k.g+.42*(n-.5)+.24*(fabNoise(vPlan*.32)-.5);
        float setStone=smoothstep(.31,.66,worn+(tint-.5)*.62*calm);
        cob=mix(smoothstep(.21,.86,worn),setStone*mix(.42,1.,gap),calm)*smoothstep(.01,.18,k.g);
        tone*=1.-.19*earth*smoothstep(.45,.76,grit)*(.48+.52*n);
        float track=abs(vPlan.x-(.79-.19*vPlan.y+.14*sin(.35*vPlan.y)));
        float wheel=(1.-smoothstep(.09,.45,abs(track-1.+.16*(n-.5))))*smoothstep(4.,12.,vPlan.y)*(1.-smoothstep(33.,45.,vPlan.y));
        tone*=1.-wheel*(.16+.24*grit);
        stone*=.8+.21*tint;` : ''}
        tone*=1.+close*earth*((grit-.5)*.29+(n-.5)*.18);
        tone=mix(tone,stone,cob); relief=(.009*tiny*earth*(1.-cob)+.013*cob*gap*calm)*close;
        tone=mix(tone,vec3(.185,.115,.062)*(.7+.6*n),soil);
        float cover=max(max(earth,cob),soil), shade=k.a*.62;
        diffuseColor.rgb=tone*(1.-shade*.75)*cover/max(cover+shade*(1.-cover),.001);
        diffuseColor.a=cover+shade*(1.-cover); if(diffuseColor.a<.01) discard;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(relief!=0.) normal=fabBump(-vViewPosition,normal,relief,vec2(0.));');
  };
  return m;
}

// 炊煙：每條煙柱十團，由著色器推動
export function smoke(kit, clock, tops) {
  const PUFFS = 11, quad = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(), seat = new Float32Array(tops.length * PUFFS * 4), stage = new Float32Array(tops.length * PUFFS);
  tops.forEach((t, i) => { for (let p = 0; p < PUFFS; p++) { seat.set([...t, i * .618 % 1], (i * PUFFS + p) * 4); stage[i * PUFFS + p] = p / PUFFS; } });
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('seat', new THREE.InstancedBufferAttribute(seat, 4)); g.setAttribute('stage', new THREE.InstancedBufferAttribute(stage, 1));
  g.instanceCount = tops.length * PUFFS;
  const m = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{ uTime:clock, uDay:kit.daylight },
    vertexShader:`attribute vec4 seat; attribute float stage; uniform float uTime; varying vec2 at; varying vec2 look;
      void main(){
        float t=fract(uTime*.055*(.85+.3*seat.w)+stage+seat.w), a=stage*31.+seat.w*17.;
        vec3 p=seat.xyz+vec3(t*t*5.5+sin(a+t*4.)*.35*t*2.,t*8.5,t*t*2.6+cos(a*1.7+t*3.)*.3*t*2.);
        float size=mix(.16,1.75,pow(t,.8));
        vec4 v=modelViewMatrix*vec4(p,1.); float c=cos(a+t), s=sin(a+t); v.xy+=mat2(c,s,-s,c)*position.xy*size;
        at=position.xy; look=vec2(smoothstep(0.,.10,t)*pow(1.-t,1.5)*.42,a); gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`varying vec2 at; varying vec2 look; uniform vec3 uDay; ${noiseGLSL}
      void main(){
        float r=length(at), body=(1.-smoothstep(.15,1.,r+(fabNoise(at*2.2+look.y)-.5)*.6));
        gl_FragColor=vec4((vec3(.80,.82,.86)+.10*at.y)*uDay*.85,body*look.x); if(gl_FragColor.a<.004) discard;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(g, m);
  mesh.boundingSphere = g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 10, 0), 80);
  return mesh;
}
