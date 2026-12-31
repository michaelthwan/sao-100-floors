// 岩壁材質，供其他區取用。山已併入地形網格（terrain-tile.js），地壘在 cliffs.js。
import * as THREE from 'three';

// 岩層：橫向的深淺帶和直向裂隙。遠處由 mipmap 變成單色
export function rockMaterial(ground, kit) {
  const m = new THREE.MeshLambertMaterial({ vertexColors:true });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { gr_Noise:ground.uniforms.gr_Noise, hillDay:kit.daylight });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 hillAt; varying vec3 hillUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nhillAt=position; hillUp=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 hillAt; varying vec3 hillUp; uniform sampler2D gr_Noise; uniform vec3 hillDay;').replace('#include <color_fragment>', `#include <color_fragment>
      {
        float steep=1.-smoothstep(.62,.88,hillUp.y); vec2 side=vec2(hillAt.x*.92+hillAt.z*.55,hillAt.y);
        float bend=texture2D(gr_Noise,side/vec2(2600.,900.)).r*7.;
        float band=texture2D(gr_Noise,vec2(side.x/5200.,(side.y+bend)/100.)).g, crack=texture2D(gr_Noise,side/vec2(110.,900.)).b, tuft=texture2D(gr_Noise,hillAt.xz/260.).a;
        diffuseColor.rgb*=mix(.86+.28*tuft,.62+.52*band+.30*smoothstep(.2,.6,crack),steep);
      }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // 崖面朝南，整天背光。補上草原反射的暖光
      totalEmissiveRadiance+=diffuseColor.rgb*hillDay*vec3(.20,.17,.12)*(1.-smoothstep(.2,.8,hillUp.y));`);
  };
  return m;
}
