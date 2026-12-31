// 花園和教堂共用的少量材質。顏色、粗糙度和發光寫在頂點上，不同物料可合成一個網格，減少繪製次數。
import * as THREE from 'three';

const AMBER = '#ffb066';
const palettes = new WeakMap();

// 花紋改用模型本身的座標。離世界原點較遠時，雜訊的精度才足夠。
function local(mat, tag) {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey.call(mat);
  mat.vertexColors = true;
  mat.customProgramCacheKey = () => key + tag;
  mat.onBeforeCompile = (shader, renderer) => {
    before.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('fabAt=(modelMatrix*vec4(position,1.)).xyz', 'fabAt=position');
  };
  return mat;
}

// 木、鐵、玻璃、布和燭火。finish 為 [粗糙度, 金屬度, 發光方式]，glow 為發光顏色。
// 發光方式：0 入夜才亮；1 隨天光，用於由室內看出去的彩窗；2 長亮。
export function glowInto(shader, kit, mode) {
  shader.uniforms.lampNow = kit.lamp; shader.uniforms.dayNow = kit.daylight;
  shader.vertexShader = `attribute vec3 glow; varying vec3 glowAt;\n` + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nglowAt=glow;');
  shader.fragmentShader = 'uniform float lampNow; uniform vec3 dayNow; varying vec3 glowAt;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    totalEmissiveRadiance+=glowAt*(${mode});`);
}
function paintMaterial(kit) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:1, metalness:1 });
  mat.customProgramCacheKey = () => 'garden-paint';
  mat.onBeforeCompile = shader => {
    glowInto(shader, kit, 'finishAt.z<.5?vec3(lampNow):finishAt.z<1.5?dayNow:vec3(1.)');
    shader.vertexShader = 'attribute vec3 finish; varying vec3 finishAt;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfinishAt=finish;');
    shader.fragmentShader = 'varying vec3 finishAt;\n' + shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=finishAt.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=finishAt.y;');
  };
  return mat;
}

export function palette(kit) {
  if (palettes.has(kit)) return palettes.get(kit);
  const base = { paint:paintMaterial(kit), lime:local(kit.limewash('#ffffff'), 'local'), block:local(kit.ashlar('#ffffff', .72, .72), 'local') };
  const colour = hex => new THREE.Color(hex).toArray();
  // 同一底材的顏色可合併
  const lime = hex => ({ on:base.lime, attrs:{ color:colour(hex) } });
  const block = hex => ({ on:base.block, attrs:{ color:colour(hex) } });
  const paint = (hex, rough = .85, metal = 0, glow = 0, tint = AMBER, mode = 0) => ({ on:base.paint, attrs:{ color:colour(hex), finish:[rough, metal, mode], glow:new THREE.Color(tint).multiplyScalar(glow).toArray() } });
  const made = {
    base, lime, block, paint,
    wood:paint('#6f4f35'), woodDark:paint('#4a3526', .88), iron:paint('#3b444d', .42, .7), brass:paint('#c79a4b', .34, .85), glass:paint('#2c3f4d', .18, .3),
    // 收集器。用法和 kit.masonry 相同，另可接受上面的色票。
    collect() {
      const set = kit.masonry();
      const add = (mat, geo, ...place) => {
        if (mat.on) for (const [name, value] of Object.entries(mat.attrs)) {
          const n = geo.attributes.position.count, data = new Float32Array(n * 3);
          for (let i = 0; i < data.length; i++) data[i] = value[i % 3];
          geo.setAttribute(name, new THREE.BufferAttribute(data, 3));
        }
        set.add(mat.on ?? mat, geo, ...place);
      };
      return { add, box:(mat, x, y, z, w, h, d, ...turn) => add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, ...turn), finish:set.finish };
    },
  };
  palettes.set(kit, made);
  return made;
}
