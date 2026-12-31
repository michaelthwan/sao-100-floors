// 近處樹木的材質。做法同 woods.js：葉片隨風、樹皮裂紋、樹蔭綠光，兩級之間以網點漸變。
import * as THREE from 'three';
import { leafMaterial, foliageLight } from '../../../floor-001/vegetation/leaves.js';
import { blow } from '../../../floor-001/vegetation/wind.js';
import { veilUniforms, veilHead, veilBody } from '../../shared/plants/leaf-veil.js';
import { FADE } from '../../shared/plants/forest-shapes.js';
import { rockHead, rockBody } from '../../shared/plants/woods-rocks.js';

export function forestSkin(kit, eye, scale) {
  const m = new THREE.MeshLambertMaterial({ map:leafMaterial(false).map, vertexColors:true, side:THREE.DoubleSide, alphaTest:.42 });
  m.map.anisotropy = 4;
  const uniforms = { woodEye:eye, woodDetail:scale, ...veilUniforms }, k = (1 - FADE).toFixed(2);
  const place = `
    vec3 woodHome=batchingMatrix[3].xyz; float woodFar=distance(woodHome,woodEye)/woodDetail;
    float woodIn=span.x>0.?smoothstep(span.x*${k},span.x,woodFar):1., woodOut=smoothstep(span.y*${k},span.y,woodFar);`;
  m.onBeforeCompile = shader => {
    foliageLight(shader, true); blow(shader); Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'attribute vec3 span; uniform vec3 woodEye; uniform float woodDetail; varying vec3 woodFade; varying vec3 barkAt;\n' + shader.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>\n if(uv.x<.012) vColor=color;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${place}
        woodFade=vec3(woodIn,woodOut,woodFar); barkAt=position;
        if(span.z>0.&&woodFar<230.){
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
        if(vMapUv.x>.06) diffuseColor.a*=1.+.9*smoothstep(12.,110.,woodFade.z);`)
      .replace('#include <color_fragment>', `#include <color_fragment>${rockBody('barkAt')}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if(vMapUv.x>.028) normal=normalize(vNormal);
        if(vMapUv.x<.012){
          float turn=(vMapUv.y-.955)*575.; turn+=.6*sin(barkAt.y*2.9+turn*.4)+.3*sin(barkAt.y*8.3-turn*.8);
          float seen=1.-smoothstep(.18,.7,fwidth(turn)), ridge=abs(fract(turn)-.5)*2.;
          float plate=smoothstep(-.8,-.3,sin(barkAt.y*(7.+2.*sin(floor(turn+.5)*1.7))+floor(turn+.5)*2.4));
          diffuseColor.rgb*=mix(1.,.62+.50*smoothstep(.05,.65,ridge)*(.8+.2*plate),seen);
        }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        if(vMapUv.x>.028) reflectedLight.indirectDiffuse+=(directionalLights[0].color*vec3(.075,.10,.045)+reflectedLight.indirectDiffuse*.25)*BRDF_Lambert(diffuseColor.rgb)*3.;
        if(vMapUv.x<.06) reflectedLight.indirectDiffuse+=directionalLights[0].color*vec3(.13,.14,.08)*(1.-.6*smoothstep(1.,7.,barkAt.y))*BRDF_Lambert(diffuseColor.rgb);
        #endif`);
  };
  m.customProgramCacheKey = () => 'floor1_1-forest';
  // 影子：沿陽光方向開洞，林中地面才有光斑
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
  depth.customProgramCacheKey = () => 'floor1_1-forest-shadow';
  return { material:m, depth };
}
