// 迷宮塔的材質：一個材質畫全部石材、窗、藤和符紋；另有火焰和地上的光。
import * as THREE from 'three';
import { noiseGLSL } from '../../shared/buildings/houses-skin.js';
import { CARVED, BLOCK, SLAB, GLASS, METAL, IVY, RUNE, STEP } from './labyrinth-tools.js';

const f = v => v.toFixed(2);
// fires：[x, y, z, 半徑]，半徑為負時是藍火。ledges：簷口的高度。hall：大廳的尺寸和火把間距
export function towerSkin(kit, clock, fires, ledges, hall) {
  const m = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.9, side:THREE.DoubleSide });
  m.customProgramCacheKey = () => 'labyrinth' + fires.length;
  m.onBeforeCompile = s => {
    s.uniforms.uLamp = kit.lamp; s.uniforms.uDay = kit.daylight; s.uniforms.uClock = clock;
    s.uniforms.uFires = { value:fires.map(v => new THREE.Vector4(...v)) };
    s.vertexShader = 'attribute vec4 aInfo; attribute vec2 aFlat; varying vec3 vAt, vFacing; varying vec2 vFlat; flat varying vec3 vInfo; varying float vShut;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vAt=position; vFacing=normal; vFlat=aFlat; vInfo=aInfo.xyz; vShut=aInfo.w;`);
    s.fragmentShader = `varying vec3 vAt, vFacing; varying vec2 vFlat; flat varying vec3 vInfo; varying float vShut; uniform float uLamp,uClock; uniform vec3 uDay; uniform vec4 uFires[${fires.length}];
      ${noiseGLSL}
      float tidy(float w){ return 1.-smoothstep(.22,.8,w); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        int surf=int(vInfo.x+.5); bool room=vInfo.z>.5; float relief=0., rough=.92, metal=0., away=length(vViewPosition), close=1.-smoothstep(12.,46.,away);
        vec3 face=normalize(vFacing), side=abs(face); bool top=side.y>.72; vec3 tint=diffuseColor.rgb;
        vec2 q=top?vAt.xz:vec2(dot(vAt.xz,normalize(vec2(face.z,-face.x)+1e-5)),vAt.y);
        if(surf==${CARVED}) q=top?vAt.xz:vec2(side.x>side.z?vAt.z:vAt.x,vAt.y);
        float px=length(fwidth(q));
        if(surf==${CARVED}||surf==${BLOCK}||surf==${SLAB}){
          // 大片的色差、直向雨痕
          float wide=fabNoise(q*.045+face.xz*7.), mid=fabNoise(q*.21+9.), small=fabNoise(q*1.1+3.);
          diffuseColor.rgb*=.60+.46*wide+.24*mid+.10*small*tidy(px);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,1.05,.86),smoothstep(.52,.8,fabNoise(q*.08+31.))*.55);
          // 參道的泥漬沿石紋滲入，僅處理塔外低處的殘石。
          if(surf==${SLAB}&&!room&&vAt.z>185.&&vAt.y<12.){
            float silt=smoothstep(.35,.76,small*.52+mid*.31+fabNoise(q*9.)*.17);
            float fault=abs(fabNoise(q*.85+small*.38)+.18*(fabNoise(q*5.)-.5)-.5);
            float crack=(1.-smoothstep(.003,.009+px*.33,fault))*smoothstep(.54,.78,mid)*close;
            diffuseColor.rgb*=mix(vec3(.74,.73,.69),vec3(.45,.385,.28),silt)*(1.-.54*crack);
            relief-=.012*crack;
          }
          if(surf==${BLOCK}){
            float course=${room_(1.62)}, row=floor(q.y/course), shift=fabHash(vec2(row,7.)), len=2.6+1.9*fabHash(vec2(row,3.));
            float along=q.x/len+shift*5., col=floor(along); vec2 u=vec2(fract(along)*len,fract(q.y/course)*course); float id=fabHash(vec2(col,row)+vec2(3.,9.));
            float edge=min(min(u.x,len-u.x),min(u.y,course-u.y)), soft=tidy(px*.75), chip=(fabNoise(q*2.3)-.5)*.09;
            float seam=smoothstep(.01+px*.2,.07+px*.9,edge+chip*close);
            diffuseColor.rgb*=mix(1.,.84+.28*id,soft)*mix(1.,mix(.60,1.,seam),soft);
            relief=.05*smoothstep(.0,.16,edge+chip)*soft*close;
            // 裂縫
            float vein=abs(fabNoise(q*.16+fabNoise(q*.7)*.35+50.)-.5), broken=smoothstep(.60,.74,fabNoise(q*.055+77.));
            diffuseColor.rgb*=1.-.62*broken*(1.-smoothstep(.004,.012+px*.05,vein))*tidy(px*1.4);
          }
          // 塔頂：按圓周排的石板，每六公尺一圈，另有石環和對準扶壁的石肋。遠看只留環和肋
          bool cap=top&&vAt.y>100.45&&vAt.y<100.55;
          if(cap){
            float r=length(vAt.xz), a=atan(vAt.x,vAt.z), ring=floor(r/6.), count=max(6.,floor(ring*2.6)), k=a/6.28319*count+fabHash(vec2(ring,5.))*3., w=max(r,1.)*6.28319/count, id=fabHash(vec2(mod(floor(k),count),ring));
            float gap=min(min(fract(k),1.-fract(k))*w,min(fract(r/6.),1.-fract(r/6.))*6.), pr=length(vec2(length(dFdx(vAt.xz)),length(dFdy(vAt.xz)))), fine=tidy(pr*.5);
            diffuseColor.rgb=tint*(.55+.34*wide+.14*mid)*mix(1.,(.88+.22*id)*mix(.62,1.,smoothstep(.04,.16+pr,gap)),fine);
            float rib=abs(fract(a/${f(STEP)})-.5)*${f(STEP)}*r, band=min(min(abs(r-140.),abs(r-96.)),abs(r-42.));
            float raised=max(1.-smoothstep(1.2,1.3+pr,band),(1.-smoothstep(.8,.9+pr,rib))*step(42.,r)*step(r,140.)); raised=max(raised,smoothstep(141.,141.2+pr,r));
            diffuseColor.rgb*=mix(1.,1.55,raised);
            diffuseColor.rgb*=1.-.35*(1.-smoothstep(1.3,3.6,min(band,r>42.&&r<140.?rib+.4:9.)))*(1.-raised);
            relief=0.;
          }
          float grit=fabNoise(q*5.3)*.55+fabNoise(q*13.)*.45*tidy(px*13.);
          diffuseColor.rgb*=mix(1.,(.80+.38*grit),1.-smoothstep(12.,60.,away)); relief+=(.010*fabNoise(q*2.7+8.)+.018*small)*close;
          float run=0.;
          if(!room&&!top&&dot(vAt.xz,vAt.xz)<23400.&&!(abs(vAt.x)<20.5&&vAt.z>0.)){
            // 簷口下的陰影和雨痕
            const float ledges[${ledges.length}]=float[${ledges.length}](${ledges.map(f).join()});
            float under=99.; for(int i=0;i<${ledges.length};i++){ float d=ledges[i]-vAt.y; if(d>-.05) under=min(under,d); }
            float drip=smoothstep(.40,.86,fabNoise(vec2(q.x*.62,q.y*.035))*.72+fabNoise(vec2(q.x*2.1,q.y*.08))*.28*tidy(px*1.5)+.10);
            run=drip*exp(-under*.13); diffuseColor.rgb*=1.-.50*run; diffuseColor.rgb*=1.-.42*exp(-under*.75);
          }
          // 青苔：低處、朝上的面和雨痕
          float damp=fabNoise(q*.33+20.)*.6+fabNoise(q*1.7+5.)*.4, low=1.-smoothstep(3.,17.,vAt.y);
          float moss=room?0.:smoothstep(.57,.70,damp+(surf==${SLAB}?.02:.17*low+(top?.10:-.09))+.10*run);
          if(cap) moss=.62*smoothstep(.46,.74,fabNoise(q*.035+4.)*.6+fabNoise(q*.12+9.)*.4);
          if(vShut<-.5) moss*=.32;   // 石像較潔淨，造型才看得清
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.125,.155,.055)*(.65+.8*fabNoise(q*4.)*tidy(px*3.)+.25),moss*.72);
          diffuseColor.rgb*=1.-.80*max(vShut,0.);
          if(!room) diffuseColor.rgb*=mix(.62,1.,smoothstep(2.9,5.4,vAt.y+(top?3.:0.)));
        } else if(surf==${GLASS}){ diffuseColor.rgb=vec3(.018,.026,.036); rough=.3; }
        else if(surf==${METAL}){ metal=.6; rough=.5+.25*fabNoise(q*3.); diffuseColor.rgb*=.7+.5*fabNoise(q*1.7); }
        else if(surf==${IVY}){
          // 葉：四層格子，每格一片，前層較亮
          float hit=0., shade=1.; float w=length(fwidth(vFlat)), fineI=1.-smoothstep(.07,.22,w);
          for(int k=0;k<4;k++){ float e=float(k); vec2 g=vFlat*(2.3+.55*e)+e*3.7; vec2 c=floor(g); float h=fabHash(c+e*11.), a=h*6.28; vec2 o=g-c-.5-.12*vec2(cos(a*3.),sin(a*5.)); o=mat2(cos(a),sin(a),-sin(a),cos(a))*o;
            float leaf=length(o*vec2(1.,1.55-.5*o.x))-.45; if(leaf<0.&&h>vShut*.6-.1){ hit=1.; shade=(.42+.19*e)*(.75+.45*h)*(1.-.3*smoothstep(.05,.0,abs(o.y)))*(1.+leaf*.5); } }
          float lump=fabNoise(vFlat*.9)*.6+fabNoise(vFlat*2.2)*.4;
          float solid=step(.30+.42*vShut,lump+.12); hit=mix(solid,hit*step(.18+.35*vShut,lump+.1),fineI); shade=mix(.62+.5*lump,shade*(.7+.6*lump),fineI);
          if(hit<.5||lump<.62-vFlat.y*.55) discard; diffuseColor.rgb*=shade*1.15;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if((relief!=0.||close>0.)&&surf<=${SLAB}) normal=fabBump(-vViewPosition,normal,relief,vec2(0.));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(surf==${GLASS}) totalEmissiveRadiance+=tint*tint*vInfo.y*uLamp*(1.+1.4*smoothstep(.15,.9,px));
        else if(surf==${RUNE}) totalEmissiveRadiance+=tint*tint*vInfo.y*(room?1.:mix(.10,1.,uLamp))*(.86+.14*sin(uClock*.9+vAt.y*.5));
        else if(!room){
          if(uLamp>0.&&away<420.) for(int i=0;i<${fires.length};i++){ vec3 to=uFires[i].xyz-vAt; float d=length(to), k=max(0.,1.-d/abs(uFires[i].w)); if(k>0.) totalEmissiveRadiance+=diffuseColor.rgb*k*k*(.25+.75*max(0.,dot(to/d,face*(gl_FrontFacing?1.:-1.))))*uLamp*(uFires[i].w>0.?vec3(2.6,1.15,.40):vec3(.35,1.15,2.5)); }
        }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        vec3 way=face*(gl_FrontFacing?1.:-1.);
        if(room){
          // 門口的天光和柱上的藍火把
          float deep=max(0.,${f(hall.south)}-vAt.z), day=.05+.75*exp(-deep*.085);
          reflectedLight.indirectDiffuse*=day; reflectedLight.indirectSpecular*=day;
          vec3 to=vec3(${f(hall.torchX)}-abs(vAt.x),${f(hall.torchY)}-vAt.y,0.); float zc=clamp(floor((${f(hall.first)}-vAt.z)/${f(hall.gap)}+.5),0.,${f(hall.count - 1)}); to.z=${f(hall.first)}-zc*${f(hall.gap)}-vAt.z; to.x*=sign(vAt.x+1e-4);
          float d=length(to); float glow=(.22+.78*max(0.,dot(to/max(d,.01),way)))*(1.5*exp(-d*.30)+.5/(1.+d*d*.35));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.50,.80,1.10)*(glow*.95+.030);
        } else {
          // 南面全天背光。以天空的方向差別分出各面
          float lean=dot(way,normalize(vec3(-.62,.42,.66)));
          reflectedLight.indirectDiffuse*=1.05+.62*lean;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*uDay*vec3(.105,.115,.125)*max(0.,way.z)*(1.-uLamp);
        }`);
  };
  return m;
}
function room_(v) { return `(room?${f(v * .6)}:${f(v)})`; }

// 火焰、火光和地面光圈，同一網格同一材質。kind：0 為火舌，1 為光圈
export function fireworks(kit, clock) {
  const at = [], uv = [], hue = [], corner = [];
  const quad = (p, colour, seed, kind) => { for (const i of [0, 1, 2, 0, 2, 3]) { at.push(...p); corner.push(...[[-1, 0], [1, 0], [1, 1], [-1, 1]][i], seed, kind); hue.push(...colour.toArray(), 0); } };
  const flame = (x, y, z, size, hex, always = 0) => { const c = new THREE.Color(hex); for (let i = 0; i < 3; i++) { quad([x + (i - 1) * size * .16, y, z + (i % 2 ? -1 : 1) * size * .1], c, size * (1 - i * .16) + (i + Math.round(x * 3 + z)) * 100, 0); } quad([x, y + size * .5, z], c, size * 2.6, 2 + always); };
  // 貼地的光圈。always 為 1 時白天也亮（室內）
  const pool = (x, y, z, r, hex, always = 0) => { const c = new THREE.Color(hex); for (const i of [0, 1, 2, 0, 2, 3]) { const [a, b] = [[-1, 1], [1, 1], [1, -1], [-1, -1]][i]; at.push(x + a * r, y, z + b * r); corner.push(a, (b + 1) / 2, 0, 4 + always); hue.push(...c.toArray(), 0); } };
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 4)); g.setAttribute('aHue', new THREE.Float32BufferAttribute(hue, 4));
    const m = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, uniforms:{ uTime:clock, uLamp:kit.lamp },
      vertexShader:`attribute vec4 aCorner,aHue; varying vec4 v; varying vec3 c; varying float s;
        void main(){ c=aHue.rgb; v=aCorner; vec3 p=position; s=floor(aCorner.z/100.); float size=mod(aCorner.z,100.);
          if(aCorner.w<.5){ vec3 r=normalize(cross(vec3(0.,1.,0.),cameraPosition-(modelMatrix*vec4(p,1.)).xyz)); p+=r*aCorner.x*size*.42+vec3(0.,aCorner.y*size*1.35,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }
          else if(aCorner.w<3.5){ vec4 e=modelViewMatrix*vec4(p,1.); e.xy+=vec2(aCorner.x,aCorner.y*2.-1.)*size; e.z+=.4; gl_Position=projectionMatrix*e; }
          else gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader:`uniform float uTime,uLamp; varying vec4 v; varying vec3 c; varying float s; ${noiseGLSL}
        void main(){ vec3 o;
          float kind=floor(v.w+.5); if(kind<.5){ float t=uTime*1.5+s*9.7; vec2 p=v.xy; float sway=(fabNoise(vec2(p.y*2.2-t*1.3,s*7.))-.5)*.8*p.y, lick=fabNoise(vec2(p.x*2.6+s*13.,p.y*2.6-t*1.9))*.75+fabNoise(vec2(p.x*7.,p.y*6.-t*3.1))*.25;
            float body=1.-smoothstep(.15,1.,abs(p.x+sway)/(.95*(1.-p.y*.72))), k=body*smoothstep(p.y-.12,p.y+.34,lick*1.15+(1.-p.y)*.35)*smoothstep(0.,.07,p.y)*(1.-smoothstep(.78,1.,p.y));
            o=mix(c*c,c+.25,smoothstep(.25,.95,k*(1.25-p.y)))*k*2.1; }
          else { float r=length(vec2(v.x,v.y*2.-1.)), k=max(0.,1.-r), on=mod(kind,2.)>.5?1.:uLamp; o=c*k*k*on*(kind<3.5?.30:.34); }
          gl_FragColor=vec4(o,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 4; mesh.frustumCulled = false; return mesh;
  }
  return { flame, pool, finish };
}
