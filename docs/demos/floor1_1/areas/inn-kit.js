// 旅館的建模工具和材質。整棟只用一個材質，表面種類寫在頂點上，所以外觀和室內各只佔一次繪製。
import * as THREE from 'three';
import { noiseGLSL } from './houses-skin.js?v=10';

// 表面種類
export const PAINT = 0, PLASTER = 1, STONE = 2, TILE = 3, PLANK = 4, WOOD = 5, METAL = 6, GLAZE = 7, CLOTH = 8;

// inside 為真時是室內的東西，天光減弱。glow 正數長亮，負數隨 kit.lamp 亮起。
export function maker(inside) {
  // 兩組頂點：主體和細節。遠處只畫主體。
  const store = () => ({ at:[], normal:[], colour:[], info:[], flat:[] }), main = store(), small = store(), c = new THREE.Color(), e = new THREE.Euler(), m = new THREE.Matrix4(), frames = [];
  let into = main;
  const fine = run => { const old = into; into = small; run(); into = old; };
  function add(geo, hex, { surf = PAINT, glow = 0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, smooth = false, along = null, uv = null } = {}) {
    const { at, normal, colour, info, flat } = into, g = geo.index ? geo.toNonIndexed() : geo;
    if (!smooth) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal, own = [];
    if (!along) { g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()); along = s.x >= s.y && s.x >= s.z ? 0 : s.y >= s.z ? 1 : 2; }
    const seed = (at.length * .137) % 7;
    for (let i = 0; i < p.count; i++) { const v = [p.getX(i), p.getY(i), p.getZ(i)]; own.push(uv ? uv[i] : [v[along] + seed, v[(along + 1) % 3] + v[(along + 2) % 3] + seed * 2]); }
    g.applyMatrix4(m.makeRotationFromEuler(e.set(rx, ry, rz)).setPosition(x, y, z));
    for (const f of [...frames].reverse()) g.applyMatrix4(f);
    c.set(hex);
    for (let i = 0; i < p.count; i++) { at.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); colour.push(c.r, c.g, c.b); info.push(surf, glow, inside ? 1 : 0); flat.push(...own[i]); }
  }
  const box = (x, y, z, w, h, d, hex, more = {}) => add(new THREE.BoxGeometry(w, h, d), hex, { surf:WOOD, ...more, x, y, z });
  // 倒角木料，近看邊緣有受光
  function beam(x, y, z, w, h, d, hex, more = {}) {
    const s = [w, h, d], l = s.indexOf(Math.max(...s)), [a, b] = [0, 1, 2].filter(i => i !== l).map(i => s[i] / 2), k = Math.min(a, b) * .28;
    const shape = new THREE.Shape([[-a + k, -b], [a - k, -b], [a, -b + k], [a, b - k], [a - k, b], [-a + k, b], [-a, b - k], [-a, -b + k]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(shape, { depth:s[l], bevelEnabled:false }).translate(0, 0, -s[l] / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i), q = p.getZ(i); l === 2 ? p.setXYZ(i, u, v, q) : l === 0 ? p.setXYZ(i, q, u, v) : p.setXYZ(i, u, q, v); }
    // l 為 1 時座標換手，翻轉三角形
    if (l === 1) for (let i = 0; i < p.count; i += 3) { const t = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, ...t); }
    add(g, hex, { surf:WOOD, along:l, ...more, x, y, z });
  }
  const drum = (x, y, z, r, h, hex, sides = 12, top = r, more = {}) => add(new THREE.CylinderGeometry(top, r, h, sides), hex, { along:1, ...more, x, y:y + h / 2, z });
  const lathe = (x, y, z, profile, hex, sides = 12, more = {}) => add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(Math.max(r, .001), h)), sides), hex, { along:1, smooth:true, ...more, x, y, z });
  function quad(a, b, d, f, hex, more = {}) {
    const g = new THREE.BufferGeometry(), t = more.uv;
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...d, ...a, ...d, ...f], 3));
    add(g, hex, { ...more, uv:t ? [t[0], t[1], t[2], t[0], t[2], t[3]] : null });
  }
  // 一組東西共用的位置和方向
  function group(x, y, z, ry, run) { frames.push(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); run(); frames.pop(); }
  // 有開口的牆。axis 為牆的走向，openings 為 [中心, 寬, 底, 頂]。
  function wall(axis, off, from, to, y0, y1, thick, openings, hex, more = {}) {
    const piece = (a, b, l, h) => { if (b - a < .01 || h - l < .01) return; const u = (a + b) / 2, y = (l + h) / 2; axis === 'x' ? box(u, y, off, b - a, h - l, thick, hex, { surf:PLASTER, ...more }) : box(off, y, u, thick, h - l, b - a, hex, { surf:PLASTER, ...more }); };
    let u = from;
    for (const [mid, w, l, h] of [...openings].sort((a, b) => a[0] - b[0])) { piece(u, mid - w / 2, y0, y1); piece(mid - w / 2, mid + w / 2, y0, l); piece(mid - w / 2, mid + w / 2, h, y1); u = mid + w / 2; }
    piece(u, to, y0, y1);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    for (const [name, list, n] of [['position', 'at', 3], ['normal', 'normal', 3], ['color', 'colour', 3], ['aInfo', 'info', 3], ['aFlat', 'flat', 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(main[list].concat(small[list]), n));
    g.userData.core = main.at.length / 3;
    return g;
  }
  return { add, box, beam, drum, lathe, quad, group, wall, fine, finish, get triangles() { return (main.at.length + small.at.length) / 9; } };
}

// windows：室內天光的來源，[x, y, z, 大小]
export function innSkin(kit, limestone, windows) {
  const m = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.86 });
  m.customProgramCacheKey = () => 'inn';
  m.onBeforeCompile = s => {
    s.uniforms.hewnMap = { value:limestone }; s.uniforms.uLamp = kit.lamp;
    s.vertexShader = 'attribute vec3 aInfo; attribute vec2 aFlat; varying vec3 vAt, vFacing; varying vec2 vFlat; flat varying vec3 vInfo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=position; vFacing=normal; vFlat=aFlat; vInfo=aInfo;');
    s.fragmentShader = `varying vec3 vAt, vFacing; varying vec2 vFlat; flat varying vec3 vInfo; uniform sampler2D hewnMap; uniform float uLamp;
      const vec4 openings[${windows.length}]=vec4[${windows.length}](${windows.map(w => `vec4(${w.map(v => v.toFixed(2)).join()})`).join()});
      ${noiseGLSL}` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        int surf=int(vInfo.x+.5); float relief=0.; vec2 carve=vec2(0.); float rough=.86, metal=0., close=1.-smoothstep(16.,50.,length(vViewPosition));
        vec3 way=abs(vFacing); vec2 q=way.y>.6?vAt.xz:way.x>way.z?vAt.zy:vAt.xy;
        if(surf==${PLASTER}){
          float grain=fabNoise(q*3.1)*.6+fabNoise(q*11.)*.4;
          diffuseColor.rgb*=.90+.12*fabNoise(q*.55)+.08*grain*close; relief=.010*grain*close;
        } else if(surf==${STONE}){
          vec3 rock=texture2D(hewnMap,q/vec2(2.3,2.5)).rgb/vec3(.63,.58,.52); float level=dot(rock,vec3(.3,.6,.1));
          diffuseColor.rgb*=pow(max(level,.12),1.25); carve=hewnSlope(hewnMap,q/vec2(2.3,2.5))*.012*close; rough=.94;
        } else if(surf==${TILE}){
          float cw=.27, ch=.40, col=floor(vFlat.x/cw), k=fract(vFlat.x/cw)-.5, v=vFlat.y/ch+.13*fabHash(vec2(col,3.)), row=floor(v), t=fract(v);
          float px=max(fwidth(vFlat.x)/cw,fwidth(vFlat.y)/ch), sharp=1.-smoothstep(.25,.9,px), hump=sqrt(max(0.,1.-3.4*k*k)), id=fabHash(vec2(col,row+31.));
          diffuseColor.rgb*=(.84+.24*fabNoise(vFlat*.7))*mix(1.,.76+.44*id,.2+.8*sharp)*mix(1.,(.50+.50*smoothstep(.0,.55,hump))*(1.-.34*smoothstep(.86,1.,t)),sharp);
          relief=(.055*hump+.022*(1.-t))*sharp; rough=.74;
        } else if(surf==${PLANK}){
          float row=floor(vAt.z/.24), along=vAt.x/2.3+fabHash(vec2(row,5.)), id=fabHash(vec2(row,floor(along))), gap=min(fract(vAt.z/.24),1.-fract(vAt.z/.24))*.24, butt=min(fract(along),1.-fract(along))*2.3;
          float seam=smoothstep(.002,.010+fwidth(vAt.z),min(gap,butt)), grain=fabNoise(vec2(vAt.x*2.+id*30.,vAt.z*46.));
          diffuseColor.rgb*=(.72+.42*id)*(.84+.28*grain*close)*mix(.45,1.,seam); relief=(.006*seam+.002*grain)*close; rough=mix(.62,.8,grain);
        } else if(surf==${WOOD}){
          float grain=fabNoise(vec2(vFlat.x*1.6,vFlat.y*38.)), ring=fabNoise(vec2(vFlat.x*.8,vFlat.y*9.));
          diffuseColor.rgb*=mix(1.,.70+.26*grain+.28*ring,.35+.65*close); relief=.0022*grain*close; rough=.72;
        } else if(surf==${METAL}){ metal=.75; rough=.42+.25*fabNoise(q*9.); }
        else if(surf==${GLAZE}) rough=.22;
        else if(surf==${CLOTH}){ vec2 w=sin(vFlat*260.); diffuseColor.rgb*=.93+.05*w.x*w.y*close+.10*fabNoise(vFlat*3.); rough=.96; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(relief!=0.||carve!=vec2(0.)) normal=fabBump(-vViewPosition,normal,relief,carve);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vInfo.y!=0.) totalEmissiveRadiance+=diffuseColor.rgb*(vInfo.y>0.?vInfo.y:-vInfo.y*uLamp);')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        if(vInfo.z>.5){
          // 室內只有窗和門透入天光，離得越遠越暗
          float sky=.17;
          for(int i=0;i<${windows.length};i++){ vec3 d=vAt-openings[i].xyz; sky+=openings[i].w*exp(-dot(d,d)*vec3(.16).x); }
          float upper=step(3.1,vAt.y), foot=vAt.y-mix(.12,3.2,upper);
          sky*=.72+.28*smoothstep(0.,.45,foot);
          sky=min(sky,.8);
          reflectedLight.indirectDiffuse*=sky; reflectedLight.indirectSpecular*=sky;
        }`);
  };
  return m;
}

// 爐火和燭火，幾片交錯的面
export function flame(kit) {
  const clock = { value:0 }, m = new THREE.ShaderMaterial({ transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, uniforms:{ uTime:clock },
    vertexShader:'attribute float aSeed; varying vec3 v; void main(){ v=vec3(uv,aSeed); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`uniform float uTime; varying vec3 v;
      ${noiseGLSL}
      void main(){
        float t=uTime*1.5+v.z*9.; vec2 p=vec2(v.x*2.-1.,v.y);
        float sway=(fabNoise(vec2(p.y*2.4-t*1.3,v.z*7.))-.5)*.75*p.y, lick=fabNoise(vec2(p.x*3.4+v.z*13.,p.y*2.6-t*1.9))*.75+fabNoise(vec2(p.x*8.,p.y*6.-t*3.1))*.25;
        float body=1.-smoothstep(.15,1.,abs(p.x+sway)/(.95*(1.-p.y*.72))), k=body*smoothstep(p.y*1.02-.12,p.y*1.02+.34,lick*1.15+(1.-p.y)*.35)*smoothstep(0.,.07,p.y)*(1.-smoothstep(.78,1.,p.y));
        gl_FragColor=vec4(mix(vec3(1.,.16,.02),vec3(1.,.62,.18),smoothstep(.25,.95,k*(1.25-p.y)))*k*2.3,k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const at = [], uv = [], seed = [];
  function put(x, y, z, w, h, turns) {
    for (const [ry, dx, dz, k] of turns) {
      const c = Math.cos(ry) * w / 2, s = Math.sin(ry) * w / 2, v = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];
      for (const [a, b] of v) { at.push(x + dx + a * c, y + b * h * k, z + dz + a * s); uv.push((a + 1) / 2, b); seed.push(k + ry); }
    }
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
    return new THREE.Mesh(g, m);
  }
  return { put, finish, clock };
}
