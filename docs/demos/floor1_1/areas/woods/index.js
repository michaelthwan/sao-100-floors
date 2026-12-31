// 城外的樹林：樹、灌木、蕨、石和倒木合成一個 BatchedMesh，只需一次繪製。
// 每件按距離換級。交界處兩級同時存在，著色器以網點漸變，不會突然跳動。
import { isCard, treeCards } from '../../techniques/trees.js';
import * as THREE from 'three';
import { shadowBeds } from '../../shared/plants/forest-shadow.js';
import { leafMaterial, foliageLight } from '../../../floor-001/vegetation/leaves.js';
import { blow } from '../../../floor-001/vegetation/wind.js';
import { planWoods, trail, TRAILS, GLADES } from '../../shared/plants/woods-plan.js';
import { createAir } from './woods-air.js';
import { veilUniforms, veilHead, veilBody, follow } from '../../shared/plants/leaf-veil.js';
import { KINDS, FADE, shapeSet } from '../../shared/plants/woods-shapes.js';
import { rockHead, rockBody } from '../../shared/plants/woods-rocks.js';

const THIN = 560;   // 此距離外只留一半的樹
const HALF = 1400;

function skin(kit, eye, scale) {
  const m = new THREE.MeshLambertMaterial({ map:leafMaterial(false).map, vertexColors:true, side:THREE.DoubleSide, alphaTest:.42 });
  m.map.anisotropy = 4;
  const uniforms = { woodEye:eye, woodDetail:scale, ...veilUniforms };
  const place = `
    vec3 woodHome=batchingMatrix[3].xyz; float woodFar=distance(woodHome,woodEye)/woodDetail;
    float woodIn=span.x>0.?smoothstep(span.x*${(1 - FADE).toFixed(2)},span.x,woodFar):1., woodOut=smoothstep(span.y*${(1 - FADE).toFixed(2)},span.y,woodFar);`;
  m.onBeforeCompile = shader => {
    foliageLight(shader, true);
    blow(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'attribute vec3 span; uniform vec3 woodEye; uniform float woodDetail; varying vec3 woodFade; varying vec3 barkAt;\n' + shader.vertexShader
      // 樹皮不受葉色影響
      .replace('#include <color_vertex>', '#include <color_vertex>\n if(uv.x<.012) vColor=color;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${place}
        woodFade=vec3(woodIn,woodOut,woodFar); barkAt=position;
        if(span.z>0.&&woodFar<260.){
          float own=woodHome.x*2.7+woodHome.z*3.9, rise=max(0.,position.y-1.), gust=gustAt(woodHome.xz+position.xz*.5);
          vec3 push=vec3(windWay.x,0.,windWay.y)*(.004+.012*gust+.004*sin(windClock*1.3+own))*pow(rise,1.3)*span.z;
          if(uv.x>.06){
            float beat=windClock*(2.1+.7*fract(own))+dot(position,vec3(2.1,1.7,2.6))+own;
            push+=span.z*(.018+.05*gust)*vec3(sin(beat),.6*sin(beat*1.31+1.7),cos(beat*.87));
          }
          transformed+=windIn(batchingMatrix,push);
        }`);
    shader.fragmentShader = 'varying vec3 woodFade; varying vec3 barkAt;\n' + rockHead + veilHead + shader.fragmentShader
      .replace('#include <map_fragment>', `
        float woodDot=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));
        if(woodDot<woodFade.y||woodDot>=woodFade.x&&woodFade.x<1.) discard;${veilBody}
        #include <map_fragment>
        // 遠處的葉隙會被縮圖抹去，補回葉量
        if(vMapUv.x>.06) diffuseColor.a*=1.+.9*smoothstep(12.,110.,woodFade.z);`)
      .replace('#include <color_fragment>', `#include <color_fragment>${rockBody('barkAt')}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if(vMapUv.x>.028) normal=normalize(vNormal);
        if(vMapUv.x<.012){
          // 直向的樹皮裂紋，遠處淡出
          float turn=(vMapUv.y-.955)*575.; turn+=.6*sin(barkAt.y*2.9+turn*.4)+.3*sin(barkAt.y*8.3-turn*.8);
          float seen=1.-smoothstep(.18,.7,fwidth(turn)), ridge=abs(fract(turn)-.5)*2.;
          float plate=smoothstep(-.8,-.3,sin(barkAt.y*(7.+2.*sin(floor(turn+.5)*1.7))+floor(turn+.5)*2.4));
          diffuseColor.rgb*=mix(1.,.62+.50*smoothstep(.05,.65,ridge)*(.8+.2*plate),seen);
        }`)
      // 草地反射的光照到樹幹下段
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        // 樹蔭內仍有透過葉層的綠光
        if(vMapUv.x>.028) reflectedLight.indirectDiffuse+=(directionalLights[0].color*vec3(.075,.10,.045)+reflectedLight.indirectDiffuse*.25)*BRDF_Lambert(diffuseColor.rgb)*3.;
        if(vMapUv.x<.06) reflectedLight.indirectDiffuse+=directionalLights[0].color*vec3(.13,.14,.08)*(1.-.6*smoothstep(1.,7.,barkAt.y))*BRDF_Lambert(diffuseColor.rgb);
        #endif`);
  };
  m.customProgramCacheKey = () => 'floor1_1-woods';
  // 影子：每件只由較濃的一級投下；沿陽光方向開洞，地面才有光斑
  const depth = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking });
  depth.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms, { toSun:{ value:kit.aim } });
    shader.vertexShader = 'attribute vec3 span; uniform vec3 woodEye,toSun; uniform float woodDetail; varying vec2 landing;\n' + shader.vertexShader.replace('#include <project_vertex>', `${place}
      vec4 spot=batchingMatrix*vec4(transformed,1.);
      landing=spot.xz-toSun.xz/max(toSun.y,.25)*spot.y;
      #include <project_vertex>
      if(woodIn<.5||woodOut>=.5) gl_Position=vec4(2.,2.,2.,1.);`);
    shader.fragmentShader = `varying vec2 landing;
      float fleckHash(vec2 p){vec3 q=fract(vec3(mod(p,509.).xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float fleck(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fleckHash(i),fleckHash(i+vec2(1,0)),f.x),mix(fleckHash(i+vec2(0,1)),fleckHash(i+1.),f.x),f.y);}
    ` + shader.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      if(vMapUv.x>.028&&fleck(landing*.42)*.62+fleck(landing*1.5+9.)*.38>.57) discard;`);
  };
  depth.customProgramCacheKey = () => 'floor1_1-woods-shadow';
  return { material:m, depth };
}

export async function build(kit) {
  const way = await import('../../shared/routes/wayside-spots.js').catch(() => null);   // 路旁景點，讀不到時照常種樹
  const scale = { value:1 }, plan = planWoods(kit, way?.keep?.(kit.plan) ?? []), { items } = plan, eye = { value:new THREE.Vector3(1e6, 0, 0) };
  await kit.pause();
  const { material, depth } = skin(kit, eye, scale), shapes = shapeSet();
  // 遠處抽疏的樹，最後一級到 THIN 為止
  for (const [key, g] of [...shapes]) if (key.endsWith('/5')) { const t = g.clone(), s = t.attributes.span; for (let i = 0; i < s.count; i++) s.setY(i, THIN); shapes.set(key + '-', t); }
  let vertices = 0, indices = 0;
  for (const g of shapes.values()) { vertices += g.attributes.position.count; indices += g.index.count; }
  const batch = new THREE.BatchedMesh(items.length + HALF, vertices, indices, material), ids = new Map([...shapes].map(([k, g]) => [k, batch.addGeometry(g)]));
  batch.name = 'woods-plants'; batch.frustumCulled = false; batch.castShadow = batch.receiveShadow = true; batch.customDepthMaterial = depth;
  shadowBeds(batch, ids, eye, scale, FADE);
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), roll = new THREE.Quaternion(), size = new THREE.Vector3(), at = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(0, 0, 1), tint = new THREE.Color();
  const cards = [];
  items.forEach((o, i) => {
    const { far } = KINDS[o.kind], thin = far.length === 6 && o.kind !== 'lone' && o.kind !== 'elder' && i % 2;
    o.levels = far.map((_, l) => ids.get(`${o.kind}/${o.form}/${l}` + (l === 5 && thin ? '-' : '')));
    o.far = thin ? [...far.slice(0, 5), THIN] : far;
    turn.setFromAxisAngle(up, o.turn); if (o.tilt) turn.multiply(roll.setFromAxisAngle(axis, o.tilt));
    const card = isCard(o.kind); if (card) { o.levels = o.levels.slice(0, 3); o.far = o.far.slice(0, 3); }
    // 樹木高矮和粗細略有不同
    const tall = far.length === 6 ? .92 + .2 * (o.tone * 7 % 1) : 1;
    o.matrix = matrix.compose(at.set(o.x, o.y - (o.sink ?? 0), o.z), turn, size.set(o.scale, o.scale * tall, o.scale)).clone();
    o.tint = o.kind === 'rock' || o.kind === 'cap' || o.kind === 'log' || o.kind === 'stump' ? tint.setScalar(.9 + .2 * o.tone).clone() : tint.setRGB(.84 + .24 * o.tone, .98 + .12 * (o.tone * 3 % 1), .84 + .30 * (1 - o.tone)).clone();
    if (card) cards.push({ kind:o.kind, form:o.form, x:o.x, y:o.y - (o.sink ?? 0), z:o.z, turn:o.turn, wide:o.scale, tall:o.scale * tall, from:o.far[2], tint:o.tint.toArray() });
    o.id = batch.addInstance(o.levels[0]); o.level = -1;
    batch.setMatrixAt(o.id, o.matrix); batch.setColorAt(o.id, o.tint); batch.setVisibleAt(o.id, false);
  });
  // 漸變時的第二級用這批備用實例
  const spare = Array.from({ length:HALF }, () => { const id = batch.addInstance(0); batch.setVisibleAt(id, false); return id; });
  const air = createAir(kit);
  let used = 0, before = 0, detail = 0;
  const last = new THREE.Vector3(1e6, 0, 0);
  function update(dt, elapsed, camera) {
    const p = camera.position, town = Math.min(1, Math.max(0, (Math.hypot(p.x - kit.TX, p.z - kit.TZ) - 522) / 120));
    // 在鎮內時城外的樹較遠，提早換成簡單的一級
    const m = scale.value = kit.detail.value * (.42 + .58 * town);
    eye.value.copy(p); follow(kit, camera); air.update(elapsed, camera);
    if (m === detail && p.distanceToSquared(last) < .5) return;
    detail = m; last.copy(p); before = used; used = 0;
    for (const o of items) {
      const d = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z), far = o.far;
      let l = 0;
      while (l < far.length && d - .8 >= far[l] * m) l++;
      if (l !== o.level) {
        if (l === far.length) batch.setVisibleAt(o.id, false);
        else { batch.setGeometryIdAt(o.id, o.levels[l]); batch.setVisibleAt(o.id, true); }
        o.level = l;
      }
      if (l < far.length - 1 && d + .8 > far[l] * m * (1 - FADE) && used < HALF) {
        const id = spare[used++];
        batch.setGeometryIdAt(id, o.levels[l + 1]); batch.setMatrixAt(id, o.matrix); batch.setColorAt(id, o.tint); batch.setVisibleAt(id, true);
      }
    }
    for (let i = used; i < before; i++) batch.setVisibleAt(spare[i], false);
  }
  const group = new THREE.Group().add(batch, ...air.parts, ...cards.length ? [treeCards(kit, cards, eye, scale, 'woods-cards')] : []);
  return { group, world:true, solids:plan.solids, update, spareUsed:() => used, items, trail, trails:TRAILS, glades:GLADES };
}

export default { name:'woods', group:'outer', priority:30, visible:distance => true, space:'world', build };
