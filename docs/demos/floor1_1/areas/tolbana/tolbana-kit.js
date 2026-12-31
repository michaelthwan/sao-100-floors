// 托爾巴納共用的材質和小工具。以霍倫卡村的 maker 和表面為底，另加砌石、岩面和會搖晃的木料。
import * as THREE from 'three';
import { noiseGLSL } from '../../shared/buildings/houses-skin.js';
import { cube, maker as base, PAINT, PLASTER, STONE, TILE, THATCH, WOOD, METAL, GLAZE, CLOTH, LEAF, SOIL, SHADE } from '../../shared/villages/horunka-tools.js';
import { villageSkin } from '../../shared/villages/horunka-skin.js';
import { GATES, HOUSES, LANES, SQUARE, STAGE, YARD, MILLS } from '../../shared/villages/tolbana-plan.js';

export { PAINT, PLASTER, STONE, TILE, THATCH, WOOD, METAL, GLAZE, CLOTH, LEAF, SOIL, SHADE };
// BLOCK：成層的方石，表面座標為公尺。ROCK：天然岩面
export const BLOCK = 11, ROCK = 12, CARVE = 13;   // CARVE：整塊雕琢的石，沒有石縫
export const OAK = '#7a5535', DARK = '#553a28', PALE = '#9a7550', IRON = '#3b4147', CREAM = '#cdbf9f', GREY = '#a3988a', CLIFF = '#c8b28c', ROPE = '#c2a672', GOLD = '#d9a441';
const { sin, cos, PI, hypot, min, max } = Math;
export const SPAN = 264, MIDX = 43, SIZE = 1024;

// tab：貼牆的方料，省去看不見的背面。strip：只有正面的窄條
export function maker(random, inside) {
  const m = base(random, inside);
  m.tab = (x, y, z, w, h, d, hex, more = {}) => { m.add(cube(w, h, d, 30), hex, { surf:WOOD, tone:.16, ...more, x, y, z }); };
  m.strip = (x, y, z, w, h, d, hex, more = {}) => m.add(new THREE.PlaneGeometry(w, h), hex, { surf:WOOD, tone:.16, ...more, x, y, z:z + d / 2 });
  return m;
}
// 物件座標轉為台上座標
export const spot = (h, x, z) => { const c = cos(h.turn ?? 0), s = sin(h.turn ?? 0); return [h.x + x * c + z * s, h.z - x * s + z * c]; };

// 旋轉面，表面座標為公尺，瓦片和石塊大小才一致
export function spun(m, x, y, z, profile, hex, sides, more = {}) {
  let run = [0]; for (let i = 1; i < profile.length; i++) run.push(run[i - 1] + hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const wide = max(...profile.map(p => p[0])), n = profile.length - 1;
  m.sheet(sides, n, (u, v) => { const i = Math.round(v * n), a = u * PI * 2; return [x + sin(a) * profile[i][0], y + profile[i][1], z + cos(a) * profile[i][0], u * wide * PI * 2, run[i]]; }, hex, more);
}

export function skin(kit, clock, openings, glow) {
  const m = villageSkin(kit, clock, openings, 1), before = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'tolbana';
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.uniforms.uGlow = { value:glow };
    // 木料的 extra 為搖晃的幅度，只用於吊橋
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      if(aInfo.x>${WOOD - .5}&&aInfo.x<${WOOD + .5}&&aInfo.w>0.) transformed+=vec3(0.,.35*sin(uWind*1.15+position.x*.32),sin(uWind*.8+position.x*.11))*aInfo.w;`);
    s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
      #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
      // 岩面起伏大，陰影取樣點再向外移
      if(aInfo.x>${ROCK - .5}&&aInfo.x<${ROCK + .5}) vDirectionalShadowCoord[0]=directionalShadowMatrix[0]*vec4(worldPosition.xyz+shadowWorldNormal*.6,1.);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D uGlow;\nvoid main() {')
      .replace('fwidth(g.x+g.y)*1.6','fwidth(q.x+q.y)*4.2')
      .replace(`if(surf==${PLASTER}){`, `if(surf==${BLOCK}){
          // 每層石高低不同，上下錯縫
          float v=vFlat.y/.46, row=floor(v), w=.62+.5*fabHash(vec2(row,7.)), u=vFlat.x/w+fabHash(vec2(row,2.))*5., col=floor(u), id=fabHash(vec2(col,row)+.5);
          vec2 t=vec2(fract(u),fract(v)); float soft=tidy(max(px.x/w,px.y/.46)*1.5), rim=min(min(t.x,1.-t.x)*w,min(t.y,1.-t.y)*.46), seam=smoothstep(.004,.035,rim+(fabNoise(vFlat*8.)-.5)*.012);
          float broad=fabNoise(vFlat*vec2(.35,.22)+3.), streak=fabNoise(vec2(vFlat.x*1.9,vFlat.y*.16));
          diffuseColor.rgb*=mix(1.,.76+.42*id,soft)*mix(.92,mix(.58,1.,seam),soft)*(.80+.30*broad)*(.86+.2*fabNoise(q*6.));
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.62,.52),smoothstep(.55,.85,streak)*.55*(1.-way.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.23,.08),smoothstep(.62,.86,fabNoise(q*.9+13.))*.40);
          relief=.012*seam*soft*close; rough=.93;
        } else if(surf==${ROCK}){
          float warp=fabNoise(vAt.xz*.16)*2.4, bed=vAt.y*.95+warp+fabNoise(vAt.xz*.6+vAt.y)*.5, layer=fabHash(vec2(floor(bed),3.)), cut=smoothstep(.0,.16,fract(bed))*smoothstep(1.,.9,fract(bed));
          float chip=fabNoise(q*2.3), grain=fabNoise(q*9.);
          diffuseColor.rgb*=(.84+.30*layer)*(.76+.24*cut)*(.78+.36*chip+.14*grain);
          float turf=smoothstep(.80,.96,normalize(vFacing).y+(chip-.5)*.5);
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.13,.24,.045),vec3(.25,.34,.08),grain),turf*.95);
          relief=(.07*chip+.05*cut+.012*grain)*close; rough=.96;
        } else if(surf==${CARVE}){
          // 曲面用兩個斜向投影相加，不會有轉面的接縫
          vec2 qa=vec2(dot(vAt,vec3(.82,.31,.48)),dot(vAt,vec3(-.28,.86,.42))), qb=vec2(dot(vAt,vec3(.45,-.36,-.81)),dot(vAt,vec3(.62,.74,-.26)));
          #define CUT(k,o) (fabNoise(qa*(k)+o)*.5+fabNoise(qb*(k)+o+7.)*.5)
          float fineC=tidy(length(fwidth(vAt))*18.), broad=CUT(.8,5.), pit=CUT(26.,1.), grit=CUT(7.,3.);
          diffuseColor.rgb*=(.80+.30*broad)*(.88+.22*grit)*mix(1.,.80+.40*pit,fineC);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.66,.56),smoothstep(.50,.72,CUT(1.5,9.))*.34*(1.-way.y*.5));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.26,.12),smoothstep(.60,.76,CUT(2.3,33.))*.26);
          diffuseColor.rgb*=mix(.70,1.,smoothstep(0.,.35,vAt.y));
          relief=(.008*grit+.004*pit*fineC)*close; rough=.90;
        } else if(surf==${PLASTER}){`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // 布料透光
        if(surf==${CLOTH}) totalEmissiveRadiance+=diffuseColor.rgb*uDay*.20*(1.-uLamp);
        if(!room){ float halo=texture2D(uGlow,vec2((vAt.x-${MIDX.toFixed(1)})/${SPAN.toFixed(1)}+.5,vAt.z/${SPAN.toFixed(1)}+.5)).r; totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.56,.24)*halo*uLamp*1.1*exp(-.38*max(vAt.y-2.2,0.))*step(-3.,vAt.y); }`);
  };
  return m;
}

// ---- 地面的配置圖：石板、廣場、泥土、陰影。另一張為燈光
const layer = draw => {
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const g = c.getContext('2d', { willReadFrequently:true }), k = SIZE / SPAN;
  g.fillStyle = '#000'; g.fillRect(0, 0, SIZE, SIZE); g.setTransform(k, 0, 0, k, (SPAN / 2 - MIDX) * k, SPAN / 2 * k);
  g.lineCap = g.lineJoin = 'round'; draw(g);
  return g.getImageData(0, 0, SIZE, SIZE).data;
};
const stroke = (g, line, w, a) => { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); line.forEach(([x, z], i) => i ? g.lineTo(x, z) : g.moveTo(x, z)); g.stroke(); };
const disc = (g, x, z, r, a, soft = .35) => { const s = g.createRadialGradient(x, z, r * soft, x, z, r); s.addColorStop(0, `rgba(255,255,255,${a})`); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(x - r, z - r, r * 2, r * 2); };
const slab = (g, h, grow, a) => { g.save(); g.translate(h.x, h.z); g.rotate(-(h.turn ?? 0)); g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(-h.w / 2 - grow, -h.d / 2 - grow, h.w + grow * 2, h.d + grow * 2); g.restore(); };
export function groundMaps(plots, lamps) {
  const doors = HOUSES.map(h => [[h.x, h.z], spot(h, 0, h.d / 2 + 2.2)]);
  const all = [
    layer(g => { for (const [line, w] of LANES) for (const [e, a] of [[.7, .35], [.35, .5], [0, 1]]) stroke(g, line, (w + e) * 2, a); for (const G of GATES) stroke(g, [[G.x, G.z], [G.x + G.dir[0] * 8, G.z + G.dir[1] * 8]], G.wide, 1); disc(g, YARD.x, YARD.z, YARD.r + 1, 1, .85); for (const d of doors) stroke(g, d, 2, .9); disc(g, STAGE.x, STAGE.z, STAGE.inner + 3, 1, .85); }),
    layer(g => { disc(g, SQUARE.x, SQUARE.z, SQUARE.r + .8, 1, .93); }),
    layer(g => { for (const h of HOUSES) for (const e of [2.2, 1.6, 1]) slab(g, h, e, .3); for (const p of plots) slab(g, p, .1, 1); for (const m of MILLS) disc(g, m.x, m.z, m.r + 4, .8, .7); for (const [line, w] of LANES) stroke(g, line, w * 2 + 3, .28); }),
    layer(g => { for (const h of HOUSES) for (const e of [1, .7, .4, .15]) slab(g, h, e, .22); for (const m of MILLS) disc(g, m.x, m.z, m.r + 1.4, .8, .75); }),
  ];
  const data = new Uint8Array(SIZE * SIZE * 4), light = new Uint8Array(SIZE * SIZE);
  const glow = layer(g => { g.globalCompositeOperation = 'lighter'; for (const [x, z, r, a] of lamps) { disc(g, x, z, r, a * .5, .02); disc(g, x, z, r * .5, a * .4, .02); } });
  for (let i = 0; i < SIZE * SIZE; i++) { for (let c = 0; c < 4; c++) data[i * 4 + c] = all[c][i * 4]; light[i] = glow[i * 4]; }
  // 不長草的程度：巷道、廣場、菜田和屋旁。x、z 以高台中心為原點
  const bare = (x, z) => { const i = Math.floor(((x - MIDX) / SPAN + .5) * SIZE), j = Math.floor((z / SPAN + .5) * SIZE), k = (j * SIZE + i) * 4; return i < 0 || j < 0 || i >= SIZE || j >= SIZE ? 0 : Math.min(1, Math.max(data[k] * 1.5, data[k + 1] * 2, data[k + 2] * 1.35, data[k + 3]) / 255); };
  const map = new THREE.DataTexture(data, SIZE, SIZE), lit = new THREE.DataTexture(light, SIZE, SIZE, THREE.RedFormat);
  for (const t of [map, lit]) { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; }
  return { map, lit, bare };
}

export function groundSkin(kit, map, lit) {
  const m = new THREE.MeshStandardMaterial({ roughness:.96, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-4 });
  m.customProgramCacheKey = () => 'tolbana-ground';
  m.onBeforeCompile = s => {
    s.uniforms.uMask = { value:map }; s.uniforms.uGlow = { value:lit }; s.uniforms.uLamp = kit.lamp;
    s.vertexShader = 'varying vec2 vPlan;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan=position.xz;');
    s.fragmentShader = `varying vec2 vPlan; uniform sampler2D uMask,uGlow; uniform float uLamp;
      ${noiseGLSL}
      float tidy(float w){ return 1.-smoothstep(.25,.9,w); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 at=vec2((vPlan.x-${MIDX.toFixed(1)})/${SPAN.toFixed(1)}+.5,vPlan.y/${SPAN.toFixed(1)}+.5); vec4 k=texture2D(uMask,at);
        float relief=0., close=1.-smoothstep(10.,36.,length(vViewPosition)), px=length(fwidth(vPlan));
        float n=fabNoise(vPlan*.22)*.6+fabNoise(vPlan*.9)*.4, mid=fabNoise(vPlan*3.1), tiny=mix(.5,fabNoise(vPlan*21.),1.-smoothstep(.02,.06,px));
        // 草地，間有乾草和三葉草的斑塊
        vec3 tone=mix(vec3(.085,.185,.030),vec3(.200,.285,.060),n)*(.74+.26*mid+.28*tiny); tone=mix(tone,vec3(.36,.33,.13)*(.7+.5*tiny),smoothstep(.58,.82,fabNoise(vPlan*.37+31.))*.35);
        float earth=smoothstep(.22,.62,k.b+(mid-.5)*.5+(n-.5)*.3), pave=smoothstep(.40,.62,k.r+(mid-.5)*.34), court=smoothstep(.45,.55,k.g);
        tone=mix(tone,vec3(.36,.265,.155)*(.70+.30*n+.26*tiny),earth); relief=.006*tiny*close;
        // 巷道：扇形鋪砌的小方石
        float cell=1.5, fx=fract(vPlan.x/cell)*2.-1., side=mod(floor(vPlan.x/cell),2.), arc=vPlan.y+side*.11+.42*(1.-fx*fx), row=floor(arc/.21), uu=vPlan.x/.235+.5*mod(row,2.), id=fabHash(vec2(floor(uu),row)+vec2(side*3.,1.));
        vec2 t=vec2(fract(uu),fract(arc/.21)); float calm=tidy(px/.2), gap=smoothstep(.0,.16,min(min(t.x,1.-t.x),min(t.y,1.-t.y))+(tiny-.5)*.06);
        vec3 sett=mix(vec3(.43,.375,.295),vec3(.37,.355,.33),id)*mix(1.,.74+.46*fabHash(vec2(row,floor(uu))+9.),calm)*mix(.86,mix(.55,1.,gap),calm)*(.82+.30*n);
        // 廣場：由噴水池向外的同心石環，八道深色放射紋
        vec2 o=vPlan-vec2(${SQUARE.x.toFixed(1)},${SQUARE.z.toFixed(1)}); float r=length(o), ring=floor(r/.62), a=atan(o.y,o.x)/6.2831853+.5, many=max(6.,floor(ring*6.3)), seg=a*many+.5*mod(ring,2.), sid=fabHash(vec2(floor(seg),ring));
        vec2 e=vec2(min(fract(seg),1.-fract(seg))*6.2831853*r/many,min(fract(r/.62),1.-fract(r/.62))*.62); float joint=smoothstep(.006,.04,min(e.x,e.y)+(tiny-.5)*.012), sharp=tidy(px*1.6);
        float spoke=1.-smoothstep(.32,.40,abs(fract(a*8.+.5)-.5)/8.*6.2831853*r), band=step(abs(ring-9.),.5)+step(abs(ring-20.),1.2);
        vec3 plaza=mix(vec3(.56,.475,.355),vec3(.50,.45,.375),sid)*mix(1.,.80+.36*sid,sharp); plaza=mix(plaza,vec3(.45,.245,.165)*(.8+.4*sid),clamp(spoke*step(5.,ring)+band,0.,1.)*.85); plaza*=mix(.9,mix(.55,1.,joint),sharp)*(.82+.28*n);
        tone=mix(tone,sett,pave); tone=mix(tone,plaza,court); relief+=(pave*(1.-court)*gap*.010*calm+court*joint*.008*sharp)*close;
        diffuseColor.rgb=tone*(1.-.55*k.a);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(relief!=0.) normal=fabBump(-vViewPosition,normal,relief,vec2(0.));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.56,.24)*texture2D(uGlow,at).r*uLamp*1.5;');
  };
  return m;
}
