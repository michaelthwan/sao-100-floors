// Far trees. Each kind of our own near tree is photographed at load from 8 sides and 3 heights (colour and surface direction), then every far tree is one
// upright card lit by the live sun. One draw for the whole floor, one more for shadows. Replaces the plain blobs of forest-far.js. human_reviewed: false
import * as THREE from 'three';
import { KINDS } from './woods-shapes.js?v=4';
import { FOREST, FADE } from './forest-shapes.js?v=9';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { leafMaterial } from '../../floor-001/vegetation/leaves.js';

export const CARDS = new URLSearchParams(location.search).get('trees') !== 'old';
const KIND = [['broad', 3], ['birch', 2], ['spruce', 2], ['lone', 2], ['willow', 1], ['palm', 1], ['acacia', 1], ['elder', 1]], AZ = 8, EL = [3, 20, 38, 60], CELL = 128, COLS = 16;
// the averaged picture comes out darker than the live leaves: measured with swap34.py
const GAIN = { broad:[1.32, 1.10, .98], birch:[1.32, 1.15, 1.08], spruce:[1.75, 1.18, 1], lone:[1.12, 1.03, 1] };
export const isCard = kind => CARDS && KIND.some(k => k[0] === kind);
const { PI, sin, cos, ceil, hypot, max } = Math;

export function photograph(renderer) {
  const list = KIND.flatMap(([kind, forms]) => Array.from({ length:forms }, (_, form) => ({ kind, form }))), rows = ceil(list.length * AZ * EL.length / COLS), size = [COLS * CELL, rows * CELL];
  const target = () => { const t = new THREE.WebGLRenderTarget(...size, { samples:4, generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter, magFilter:THREE.LinearFilter, depthBuffer:true }); t.texture.anisotropy = 4; return t; };
  const colour = target(), facing = target(), map = leafMaterial(false).map, scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 400);
  const material = new THREE.ShaderMaterial({ side:THREE.DoubleSide, uniforms:{ map:{ value:map }, mode:{ value:0 } },
    vertexShader:'attribute vec3 color; varying vec3 c,n; varying vec2 at; void main(){c=color;n=normal;at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D map; uniform float mode; varying vec3 c,n; varying vec2 at;
      void main(){ vec4 t=texture2D(map,at); if(at.x>.06&&t.a<.42) discard; if(at.x<=.06) t=vec4(1.); gl_FragColor=mode<.5?vec4(sqrt(clamp(c*t.rgb*.5,0.,1.)),1.):vec4(normalize(n)*.5+.5,1.); }` });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material); mesh.frustumCulled = false; scene.add(mesh);
  const was = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear, tone = renderer.toneMapping, shadow = renderer.shadowMap.autoUpdate; renderer.setClearColor(0, 0); renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.autoUpdate = false;
  for (const t of [colour, facing]) { renderer.setRenderTarget(t); renderer.clear(); }
  const frames = [];
  list.forEach(({ kind, form }, v) => {
    let g = (KINDS[kind] ?? FOREST[kind]).make(form, 1).finish(0, 1);
    // a dark core keeps the layers of a spruce from looking hollow, as in forest-shapes.js
    if (kind === 'spruce') { const core = KINDS.spruce.make(form, 3).finish(0, 1).scale(.62, .97, .62), c = core.attributes.color; for (let i = 0; i < c.array.length; i++) c.array[i] *= .6; g = mergeGeometries([g, core]); }
    // flat crowns are seen edge on: finest leaves, plus a small dark core to close the gaps
    if (kind === 'acacia') { const core = FOREST.acacia.make(form, 3).finish(0, 1).translate(0, -1.6, 0).scale(.74, 1.32, .74), c = core.attributes.color; for (let i = 0; i < c.array.length; i++) c.array[i] *= .62; g = mergeGeometries([FOREST.acacia.make(form, 0).finish(0, 1), core]); }
    g.computeBoundingBox(); const b = g.boundingBox, mid = (b.min.y + b.max.y) / 2, p = g.attributes.position; let R = 0; for (let i = 0; i < p.count; i++) R = max(R, hypot(p.getX(i), p.getY(i) - mid, p.getZ(i))); R *= 1.02; mesh.geometry = g; frames.push(new THREE.Vector2(mid, R));
    camera.left = camera.bottom = -R; camera.right = camera.top = R; camera.near = 1; camera.far = 200; camera.updateProjectionMatrix();
    for (const [mode, t] of [[0, colour], [1, facing]]) { material.uniforms.mode.value = mode; EL.forEach((e, j) => { for (let a = 0; a < AZ; a++) {
      const n = (v * EL.length + j) * AZ + a, x = n % COLS, y = Math.floor(n / COLS), A = a / AZ * PI * 2, E = e * PI / 180; camera.position.set(sin(A) * cos(E) * 100, mid + sin(E) * 100, cos(A) * cos(E) * 100); camera.lookAt(0, mid, 0);
      t.viewport.set(x * CELL, y * CELL, CELL, CELL); t.scissor.set(x * CELL, y * CELL, CELL, CELL); t.scissorTest = true; renderer.setRenderTarget(t); renderer.render(scene, camera); } }); }
    g.dispose();
  });
  // the pictures' small copies are made when the target is released
  for (const t of [colour, facing]) { t.scissorTest = false; t.viewport.set(0, 0, ...size); renderer.setRenderTarget(t); }
  renderer.setRenderTarget(was); renderer.setClearColor(clear, alpha); renderer.autoClear = auto; renderer.toneMapping = tone; renderer.shadowMap.autoUpdate = shadow; material.dispose();
  return { colour:colour.texture, facing:facing.texture, frames, rows, first:Object.fromEntries(KIND.map(([k, n]) => [k, [list.findIndex(q => q.kind === k), n]])) };
}

// trees: { kind, form, x, y, z, turn, wide, tall, tint:[r,g,b], from } ; from = metres where the near model ends
export function treeCards(kit, trees, eye, scale, name) {
  const shot = kit.treeShot ??= photograph(kit.renderer), n = trees.length, home = new Float32Array(n * 4), size = new Float32Array(n * 4), tint = new Float32Array(n * 3);
  trees.forEach((o, i) => { const [first, forms] = shot.first[o.kind]; home.set([o.x, o.y, o.z, o.turn], i * 4); size.set([o.wide, o.tall, first + o.form % forms, o.from], i * 4); const w = GAIN[o.kind]; tint.set(w ? o.tint.map((v, k) => v * w[k]) : o.tint, i * 3); });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('cardHome', new THREE.InstancedBufferAttribute(home, 4)); g.setAttribute('cardSize', new THREE.InstancedBufferAttribute(size, 4)); g.setAttribute('cardTint', new THREE.InstancedBufferAttribute(tint, 3)); g.instanceCount = n;
  const uniforms = { cardEye:eye, cardDetail:scale, cardColour:{ value:shot.colour }, cardFacing:{ value:shot.facing }, cardFrame:{ value:shot.frames } };
  const head = shade => `attribute vec4 cardHome,cardSize; attribute vec3 cardTint; uniform vec3 cardEye; uniform float cardDetail; uniform vec2 cardFrame[${shot.frames.length}]; varying vec2 cardUv; varying vec4 cardPick; varying vec3 cardTone,cardMix; varying vec2 cardTurn;\n`;
  // the card turns to the viewer, or to the sun in the shadow pass
  const place = shade => `
    float cardFar=distance(cardHome.xyz,cardEye)/cardDetail, cardIn=smoothstep(cardSize.w*${(1 - FADE).toFixed(3)},cardSize.w,cardFar); vec2 cardF=cardFrame[int(cardSize.z+.5)];
    vec3 cardMid=cardHome.xyz+vec3(0.,cardF.x*cardSize.y,0.), toward=${shade ? 'normalize(vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]))' : 'normalize(cameraPosition-cardMid)'};
    vec3 side=normalize(vec3(toward.z,0.,-toward.x)+vec3(1e-5,0.,0.)), rise=cross(toward,side);
    float el=degrees(asin(clamp(toward.y,-1.,1.))), az=(atan(toward.x,toward.z)-cardHome.w)/6.2831853*${AZ}.; az=mod(az,${AZ}.);
    float row=el<${EL[1]}.?clamp((el-${EL[0]}.)/${EL[1] - EL[0]}.,0.,1.):el<${EL[2]}.?1.+(el-${EL[1]}.)/${EL[2] - EL[1]}.:2.+clamp((el-${EL[2]}.)/${EL[3] - EL[2]}.,0.,1.);
    // the picture was taken from a nearby height: correct its foreshortening
    float rowEl=row<1.?mix(${EL[0]}.,${EL[1]}.,smoothstep(.3,.7,row)):row<2.?mix(${EL[1]}.,${EL[2]}.,smoothstep(.3,.7,row-1.)):mix(${EL[2]}.,${EL[3]}.,smoothstep(.3,.7,row-2.)); float squash=mix(1.,clamp(cos(radians(clamp(el,-60.,85.)))/cos(radians(rowEl)),.6,1.12),.8);
    cardUv=position.xy*.5+.5; cardPick=vec4(cardSize.z,az,row,cardFar); cardTone=cardTint; cardMix=vec3(cardIn,0.,0.); cardTurn=vec2(cos(cardHome.w),sin(cardHome.w));
    vec3 transformed=cardMid+(side*position.x*cardSize.x+rise*position.y*mix(cardSize.y,cardSize.x,clamp(abs(toward.y),0.,1.))*squash)*cardF.y${shade ? '' : ''};
    ${shade ? 'if(cardIn<.5) transformed=vec3(0.,-9999.,0.);' : 'if(cardIn<=0.) transformed=vec3(0.,-9999.,0.);'}`;
  const pick = `uniform sampler2D cardColour,cardFacing; varying vec2 cardUv; varying vec4 cardPick; varying vec3 cardTone,cardMix; varying vec2 cardTurn;
    vec2 cardCell(float a,float r){ float n=(floor(cardPick.x+.5)*${EL.length}.+r)*${AZ}.+a; vec2 c=vec2(mod(n,${COLS}.),floor(n/${COLS}.)); return (c+clamp(cardUv,.012,.988))/vec2(${COLS}.,${shot.rows}.); }\n`;
  // two neighbouring pictures change over dot by dot
  const read = `
    float cardDot=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584)))); if(cardDot>=cardMix.x&&cardMix.x<1.) discard;
    float cardD2=fract(cardDot*7.31+.29), cardD3=fract(cardDot*13.7+.61), aBase=floor(cardPick.y), a1=mod(aBase+step(cardD2,smoothstep(.30,.70,cardPick.y-aBase)),${AZ}.), rBase=min(floor(cardPick.z),${EL.length - 1}.), r1=min(rBase+step(cardD3,smoothstep(.30,.70,cardPick.z-rBase)),${EL.length - 1}.);
    vec2 cardAt=cardCell(a1,r1), cardDx=dFdx(cardUv)/vec2(${COLS}.,${shot.rows}.), cardDy=dFdy(cardUv)/vec2(${COLS}.,${shot.rows}.); vec4 cardC=textureGrad(cardColour,cardAt,cardDx,cardDy);
    float cardLod=max(0.,log2(max(length(dFdx(cardUv)),length(dFdy(cardUv)))*${CELL}.)); if(cardC.a*(1.+.28*min(cardLod,4.))<.46) discard;`;
  const material = new THREE.MeshLambertMaterial({ side:THREE.DoubleSide });
  material.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms);
    s.vertexShader = head() + s.vertexShader.replace('#include <begin_vertex>', place(false)); s.fragmentShader = pick + s.fragmentShader
      .replace('#include <map_fragment>', `${read}\n vec3 cardRoot=cardC.rgb/max(cardC.a,.02); diffuseColor.rgb=cardRoot*cardRoot*2.2*cardTone;`)
      .replace('#include <normal_fragment_begin>', `vec4 cardN=textureGrad(cardFacing,cardAt,cardDx,cardDy); vec3 cardO=cardN.rgb/max(cardN.a,.02)*2.-1.; cardO=vec3(cardO.x*cardTurn.x+cardO.z*cardTurn.y,cardO.y,-cardO.x*cardTurn.y+cardO.z*cardTurn.x); vec3 normal=normalize((viewMatrix*vec4(cardO,0.)).xyz); vec3 nonPerturbedNormal=normal; float faceDirection=1.;`)
      // same light rules as the near leaves (leaves.js foliageLight, forest-skin.js), with the average of their edge terms
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse*=1.40; reflectedLight.directDiffuse*=.82;
        #if NUM_DIR_LIGHTS > 0
        { float cardBack=max(0.,-dot(geometryViewDir,directionalLights[0].direction)), cardWrap=.09+.15*max(0.,dot(geometryNormal,directionalLights[0].direction)); vec3 cardB=BRDF_Lambert(diffuseColor.rgb);
          reflectedLight.indirectDiffuse+=directionalLights[0].color*cardB*.74*cardWrap; reflectedLight.directDiffuse+=directionalLights[0].color*cardB*vec3(1.,1.07,.72)*(.035+.33*pow(cardBack,4.))*.55;
          reflectedLight.indirectDiffuse+=(directionalLights[0].color*vec3(.075,.10,.045)+reflectedLight.indirectDiffuse*.25)*cardB*3.; }
        #endif`); };
  material.customProgramCacheKey = () => 'tree-cards';
  const depth = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking, side:THREE.DoubleSide });
  depth.onBeforeCompile = s => { Object.assign(s.uniforms, uniforms); s.vertexShader = head() + s.vertexShader.replace('#include <begin_vertex>', place(true)); s.fragmentShader = pick + s.fragmentShader.replace('#include <map_fragment>', read.replace('if(cardDot>=cardMix.x&&cardMix.x<1.) discard;', '')); };
  depth.customProgramCacheKey = () => 'tree-cards-depth';
  const mesh = new THREE.Mesh(g, material); mesh.name = name; mesh.customDepthMaterial = depth; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = false; return mesh;
}
