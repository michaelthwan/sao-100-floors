// 玩家的外觀，另有眨眼、髮尾擺動和近鏡時的淡出。AI 協作，human_reviewed: false。
// 兩段光、暖色的明暗交界、臉和髮的專用光、邊緣光、描邊。
// 身體、劍、鞘合成一個網格，描邊另一個，所以連腳下的影子只佔四次繪製。沿用 MeshStandardMaterial，light.dress() 的雲影、窄巷、夜燈照樣有效。
import * as THREE from 'three';

// 近鏡時以細點淡去。透明度寫 2，後製據此認出身體，不套用背景的動態模糊
const DITHER = 'if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=uFade) discard;';

// _KIND 分皮膚、髮、金屬、眼；_TINT 的 a 為 1 時用頂點色代替貼圖
function bodyMaterial(source, { fade, eyes, lift }) {
  const m = source.clone(); m.transparent = false; m.side = THREE.DoubleSide; m.normalScale.set(.55, .55);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uFade:fade, uEyes:{ value:new THREE.Vector4(...eyes) }, uLift:{ value:lift } });
    // 本層只有 Blink。Three r170 展開單一表情時避免 ANGLE 的 X3557，保留多表情路徑。
    for (const key of ['morphtarget_vertex','morphnormal_vertex']) {
      const chunk = THREE.ShaderChunk[key];
      s.vertexShader = s.vertexShader.replace('#include <' + key + '>', chunk.replace('for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {', '#if MORPHTARGETS_COUNT == 1\n { const int i = 0;\n#else\n $&\n#endif'));
    }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _kind,_tint; varying vec4 vKind,vTint; varying vec3 vRest,vUpper,vFore;')
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
        vKind=_kind; vTint=_tint; vRest=(bindMatrix*vec4(position,1.)).xyz/16384.;
        // 頭部的上方和前方，供髮光和臉光
        { mat4 b=skinMatrix; vUpper=normalize(normalMatrix*(mat3(b)*vec3(0.,1.,0.))); vFore=normalize(normalMatrix*(mat3(b)*vec3(0.,0.,1.))); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFade,uLift; uniform vec4 uEyes; varying vec4 vKind,vTint; varying vec3 vRest,vUpper,vFore; float heroSkin,heroHair,heroMetal,heroEye; vec3 heroRim;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + DITHER)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec4 tint=clamp(vTint,0.,1.); heroSkin=smoothstep(.4,.8,vKind.x); heroHair=smoothstep(.4,.8,vKind.y); heroMetal=smoothstep(.4,.8,vKind.z); heroEye=0.;
        diffuseColor.rgb=mix(min(diffuseColor.rgb*mix(uLift,1.18,heroSkin),vec3(.92)),tint.rgb,tint.a);
        { // 眼睛：提亮虹膜，加一點高光
          vec2 e=vec2(abs(vRest.x)-uEyes.x,vRest.y-uEyes.y)/uEyes.zw; float zone=step(.02,vRest.z)*step(.5,vKind.w), r=dot(e,e);
          if(zone>.5&&r<2.){
            float warm=smoothstep(.0,.05,diffuseColor.r-diffuseColor.b), iris=smoothstep(.0,.05,diffuseColor.b-diffuseColor.r); heroEye=(1.-smoothstep(.7,1.0,r))*(1.-warm);
            diffuseColor.rgb=mix(diffuseColor.rgb,pow(diffuseColor.rgb,vec3(.86))*mix(vec3(1.08),vec3(1.0,1.16,1.38),iris),heroEye);
          }
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mix(.62,.27,heroMetal),clamp(vTint.a,0.,1.)); roughnessFactor=mix(roughnessFactor,.42,heroHair);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(min(metalnessFactor,.35)*(1.-heroSkin)*(1.-heroHair),heroMetal*.28,clamp(vTint.a,0.,1.));')
      .replace('#include <normal_fragment_maps>', 'vec3 heroPlain=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(normal,heroPlain,max(max(heroSkin,clamp(vTint.a,0.,1.)),max(heroHair*.5,.35)))+1e-5);')
      // 直射光：兩段，交界帶暖色。皮膚的交界較軟、較紅。接收的樓影已乘在光色上
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
        void heroDirect(const in IncidentLight light,const in vec3 pos,const in vec3 n,const in vec3 v,const in vec3 cn,const in PhysicalMaterial mat,inout ReflectedLight o){
          float raw=dot(n,light.direction), wrap=mix(.02,-.16,heroSkin), soft=mix(.11,.17,heroSkin);
          float lit=smoothstep(wrap-soft,wrap+soft,raw), full=smoothstep(.45,.85,raw);
          float band=lit*(1.-lit)*4.; vec3 warm=mix(vec3(1.10,.96,.88),vec3(1.22,.86,.74),heroSkin);
          vec3 power=light.color*lit*mix(vec3(1.),warm,band*.75)*mix(.66,.80,full);
          o.directDiffuse+=power*BRDF_Lambert(mat.diffuseColor)*(1.+heroMetal*clamp(vTint.a,0.,1.)*.5);
          vec3 h=normalize(light.direction+v); float nh=saturate(dot(n,h));
          // 金屬有清楚的亮邊，皮革有一小點光，布幾乎沒有
          vec3 spec=light.color*lit*BRDF_GGX(light.direction,v,n,mat);
          float glint=smoothstep(.80,.88,nh)*heroMetal; o.directSpecular+=spec*mix(.06,1.,heroMetal)*(1.-heroSkin)*(1.-heroHair)+light.color*lit*glint*.055*mat.specularColor; o.directSpecular=min(o.directSpecular,light.color*.30);
          // 髮：沿頭頂一圈的光環，被髮束切開
          vec3 t=normalize(vUpper-n*dot(vUpper,n)+1e-4); float th=dot(t,normalize(light.direction+v*1.2)), ring=sqrt(max(0.,1.-th*th)), cut=.5+.5*sin(atan(vRest.x,vRest.z+.03)*46.+vRest.y*30.);
          o.directSpecular+=light.color*heroHair*smoothstep(.93-.03*cut,.995,ring)*smoothstep(-.1,.4,raw)*vec3(.035,.041,.055);
          heroRim+=light.color*smoothstep(-.35,.45,raw);
        }
        #undef RE_Direct
        #define RE_Direct heroDirect`)
      .replace('#include <lights_fragment_begin>', 'heroRim=vec3(0.);\n#include <lights_fragment_begin>')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { // 背光面保持通透，深色布在暗處仍分得出形狀
          float pale=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)), up=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)*.5+.5;
          reflectedLight.indirectDiffuse*=mix(mix(1.55,1.2,smoothstep(.05,.5,pale)),1.75,heroSkin)*mix(vec3(.93,.98,1.10),vec3(1.30,.98,.94),heroSkin);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*irradiance*.10*(1.-up)*heroSkin;
          // 天光落在上半圈髮束，正面也保留細冷光
          float comb=dot(normal,normalize(vUpper)), hairline=smoothstep(.18,.48,comb)*(1.-smoothstep(.5,.78,comb));
          reflectedLight.indirectDiffuse+=heroHair*hairline*(irradiance*.013+heroRim*.011)*vec3(.72,.81,1.);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*heroEye*(irradiance*.16+heroRim*.05);
          // 鋼和青銅在背光時仍反映天空，劍不會變成黑條
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*irradiance*clamp(vTint.a,0.,1.)*(1.-heroSkin)*mix(.05,.26,heroMetal)*(.55+.45*up);
          reflectedLight.indirectDiffuse+=heroRim*diffuseColor.rgb*.022; reflectedLight.indirectSpecular*=mix(.0225,1.,heroMetal);
          float edge=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.2), rim=smoothstep(.18,.42,edge);
          reflectedLight.indirectDiffuse+=(heroRim*.050+irradiance*.075)*rim*mix(diffuseColor.rgb*2.4,vec3(1.),mix(.05,.35,heroMetal))*mix(1.,.45,heroSkin);
        }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb=clamp(gl_FragColor.rgb,0.,3.); if(!(gl_FragColor.r+gl_FragColor.g+gl_FragColor.b>=0.)) gl_FragColor.rgb=vec3(0.); gl_FragColor.a=2.;');
  };
  m.customProgramCacheKey = () => 'hero-look';
  return m;
}

// 描邊：沿平滑法線外推固定的螢幕寬度，近看不變粗，遠看漸細。顏色取自本身的深色，再受環境光影響
function hullMaterial(source, { fade, wide }) {
  const m = new THREE.MeshLambertMaterial({ map:source.map, side:THREE.BackSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uFade:fade, uWide:wide });
    // 本層只有 Blink。Three r170 展開單一表情時避免 ANGLE 的 X3557，保留多表情路徑。
    for (const key of ['morphtarget_vertex','morphnormal_vertex']) {
      const chunk = THREE.ShaderChunk[key];
      s.vertexShader = s.vertexShader.replace('#include <' + key + '>', chunk.replace('for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {', '#if MORPHTARGETS_COUNT == 1\n { const int i = 0;\n#else\n $&\n#endif'));
    }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _soft,_kind,_tint; uniform vec3 uWide; varying vec4 vKind,vTint;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=_soft.xyz; vKind=_kind; vTint=_tint;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { float far=-mvPosition.z; vec3 n=normalize(transformedNormal); vec2 d=(projectionMatrix*vec4(n,0.)).xy; d/=max(length(d),1e-4);
          // 臉較幼，髮和衣較粗；四公尺外按距離收細
          float px=uWide.z*mix(1.,.62,smoothstep(.4,.8,_kind.x))*mix(1.,.72,_tint.a)*mix(1.,.42,smoothstep(4.,16.,far));
          gl_Position.xy+=d*px*2./uWide.xy*gl_Position.w; gl_Position.z+=.0006*gl_Position.w*min(1.,1.6/far); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFade; varying vec4 vKind,vTint;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + DITHER)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,clamp(vTint.rgb,0.,1.),clamp(vTint.a,0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb*.20,vec3(.20,.075,.055),smoothstep(.4,.8,vKind.x))+.004; diffuseColor.rgb=clamp(diffuseColor.rgb,0.,.25);')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=2.;');
  };
  m.customProgramCacheKey = () => 'hero-hull';
  return m;
}

export function createLook() {
  const { sin, min, max, PI } = Math, clamp = (v, a, b) => min(b, max(a, v));
  const fade = { value:1 }, wide = { value:new THREE.Vector3(1280, 720, 1.5) }, room = new THREE.Vector2();
  let blink = 2, locks = null, last = 0, was = null; const swing = [0, 0], sway = [0, 0], roll = [0, 0];
  // 髮尾落後於頭部，由彈簧拉回。角度限在 0.16 弧度內，不會插入臉
  function hair(mesh, clock) {
    locks ??= ['HairFront', 'HairBack'].map(n => mesh.skeleton.bones.find(b => b.name === n)).filter(Boolean); if (!locks.length) return;
    let g = mesh; while (g.parent?.parent) g = g.parent;
    const dt = clock - last, { x, z } = g.position, yaw = g.rotation.y; last = clock; if (dt <= 0) { was = null; return; }
    const now = was ? min(12, Math.hypot(x - was.x, z - was.z) / dt) : 0, speed = was ? was.speed + (now - was.speed) * min(1, dt * 12) : 0, turn = was ? Math.atan2(sin(yaw - was.yaw), Math.cos(yaw - was.yaw)) / dt : 0, push = was ? clamp((speed - was.speed) / dt, -14, 14) * .010 + speed * .006 : 0, c = min(dt, .033);
    was = { x, z, yaw, speed };
    locks.forEach((b, i) => { sway[i] += (((i ? push : -push * .15) - swing[i]) * 150 - sway[i] * 13) * c; swing[i] = clamp(swing[i] + sway[i] * c, -.16, .16); roll[i] += (clamp(-turn * .014, -.12, .12) - roll[i]) * min(1, c * 9); b.rotation.set(swing[i] + sin(clock * 1.9 + i) * .008, 0, roll[i]); });
  }
  return {
    fade,
    // material.userData.hero 由 hero-assets.js 填寫
    body(material) {
      const { hull, ...look } = material.userData.hero; delete material.userData.hero;
      hull.material = hullMaterial(material, { fade, wide });
      hull.onBeforeRender = renderer => { const t = renderer.getRenderTarget(); if (t) room.set(t.width, t.height); else renderer.getDrawingBufferSize(room); wide.value.set(room.x, room.y, 1.5 * room.y / 720); };
      return bodyMaterial(material, { fade, ...look });
    },
    // 每幀一次。clock 為秒
    blink(mesh, clock) {
      hair(mesh, clock);
      if (!mesh.morphTargetInfluences) return;
      if (clock > blink + .16) blink = clock + 2.2 + (clock * 7.3 % 1) * 2.8;
      mesh.morphTargetInfluences[mesh.morphTargetDictionary.Blink] = sin(PI * min(1, max(0, (clock - blink) / .16)));
    },
    reset() { blink = 2; last = 0; was = null; for (const a of [swing, sway, roll]) a.fill(0); },
  };
}
