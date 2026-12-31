// 各區共用的座標、材質和建模工具。單位為公尺，北為 Z 負向。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { masonry, roundHead } from '../floor-001/architecture.js';
import { ashlar, cutStone, limewash, shingle, faceted, turned, spireShape, stoneCutter } from '../floor-001/fabric.js';

export function randomizer(seed) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// 石板倒角直接求斜率。用相鄰像素的高度差會讓斜縫每兩個像素跳一級。
function pavingStone() {
  const mat = ashlar('#e2d6bf', .9, .9), compile = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-paving';
  mat.onBeforeCompile = (s, renderer) => {
    compile.call(mat, s, renderer);
    s.fragmentShader = s.fragmentShader
      .replace('float fabRelief=0.;', 'float fabRelief=0.; vec3 bevel=vec3(0.);')
      .replace('fabRelief=(smoothstep(0.,.07,edge)*.028+.012*fabNoise(fab*7.))*sharp;', `
        vec2 span=vec2(wide,courseH), at=vec2(u,v), rim=min(at,span-at);
        float width=.07+px*.65, t=clamp(edge/width,0.,1.);
        float alongX=1.-smoothstep(-.005-px,.005+px,rim.x-rim.y);
        vec2 slope=vec2(alongX,1.-alongX)*sign(span*.5-at)*(.168*t*(1.-t)*sharp/width);
        bevel=mat3(viewMatrix)*(ft*slope.x+cross(fn,ft)*slope.y);
        fabRelief=.012*fabNoise(fab*7.)*sharp;`)
      .replace('normal=fabBump(-vViewPosition,normal,fabRelief);', 'normal=normalize(fabBump(-vViewPosition,normal,fabRelief)-bevel);');
  };
  return mat;
}

export function createKit(base) {
  const { town, places } = base.plan, [TX, TZ] = town.at;
  const cache = new Map();
  // 同一名稱只建立一次。各區用同一個材質，顏色才會一致。
  const once = (name, make) => () => { if (!cache.has(name)) cache.set(name, make()); return cache.get(name); };
  const std = (color, roughness, metalness = 0, more = {}) => () => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
  const mats = {
    wallStone:once('wallStone', () => ashlar('#cdbf9f', 1.5, .7)),      // 城牆、城門
    paleStone:once('paleStone', () => ashlar('#e6dcc4', 1.2, .55)),     // 迴廊、鐘塔、石欄
    darkStone:once('darkStone', () => ashlar('#8c8a86', 1.2, .55)),     // 基座、排水邊
    paving:once('paving', pavingStone),             // 大路和廣場地面，方形石板
    kerb:once('kerb', () => ashlar('#c9bca2', 1.1, .5)),
    plaster:once('plaster', () => limewash('#f1eee6')),                 // 房屋主牆
    plasterWarm:once('plasterWarm', () => limewash('#eadfca')),
    plasterGrey:once('plasterGrey', () => limewash('#d5d6d3')),
    tileOrange:once('tileOrange', () => shingle('#d9743f')),
    tileRed:once('tileRed', () => shingle('#c4603a')),
    roofWhite:once('roofWhite', () => limewash('#f4f2ec')),             // 平屋頂
    roofGrey:once('roofGrey', () => limewash('#cfceca')),
    iron:once('iron', std('#5d6973', .46, .55)),                        // 黑鐵宮外牆
    ironDark:once('ironDark', std('#3b444d', .42, .7)),
    ironPale:once('ironPale', std('#8d9aa1', .38, .5)),                 // 圓頂
    brass:once('brass', std('#c79a4b', .34, .85)),
    wood:once('wood', std('#6f4f35', .85)),
    woodDark:once('woodDark', std('#4a3526', .88)),
    glass:once('glass', std('#2c3f4d', .18, .3)),
    grass:once('grass', std('#7db855', .95)),
    hedge:once('hedge', std('#4d8a3c', .95)),
    earth:once('earth', std('#9b8465', .97)),
  };
  let shadowAsked = false;
  return Object.seal({
    // 槽位均先宣告，擁有者與生命週期見 KIT.md。
    sun:undefined, aim:undefined, play:undefined, ui:undefined, areas:undefined,
    walk:undefined, rooms:undefined, hero:undefined, follow:undefined, combat:undefined,
    lantern:undefined, warm:undefined, compile:undefined, wait:undefined, pause:undefined,
    film:undefined, travel:undefined, fight:undefined, slow:undefined, hold:undefined,
    laneFronts:undefined, trade:undefined, pace:undefined, treeShot:undefined, training:undefined,
    THREE, ...base, town, places, mats, randomizer, mergeGeometries,
    masonry, roundHead, ashlar, cutStone, limewash, shingle, faceted, turned, spireShape, stoneCutter,
    // 廣場中心的世界座標，和主要尺寸
    TX, TZ, R:town.radius, plazaR:town.plaza, aveN:town.aveN, aveS:town.aveS, poolN:town.poolN, poolS:town.poolS,
    // 以廣場為原點的群組。areas 內的模型都放在這裡，不必自己加 TX、TZ。
    townGroup() { const g = new THREE.Group(); g.position.set(TX, 0, TZ); return g; },
    // 載入完成或顯示內容改變後呼叫，下一幀重算陰影。不要每幀呼叫。
    refreshShadow() { shadowAsked = true; },
    takeShadowRequest() { const asked = shadowAsked; shadowAsked = false; return asked; },
    // 細節距離的倍數，由畫質設定改變。各區把切換精細度的距離乘上它，也可直接當作著色器的 uniform。
    detail:{ value:1 },
    // 時間。hour 為 0 至 24；lamp 為燈火亮度，白天 0、入夜 1；daylight 為天光相對白天的顏色，給不受光的著色器使用。
    hour:{ value:16 }, lamp:{ value:0 }, daylight:{ value:new THREE.Color(1, 1, 1) },
    // 登記一盞燈。燈光畫進一張俯視圖，照亮附近的地面和牆，不佔繪製次數。座標為鎮座標，y 為燈的高度。
    lamps:[], addLamp(x, z, { y = 4, radius = 12, color = '#ffa24a', power = 1 } = {}) { this.lamps.push({ x, z, y, radius, color, power }); },
    // 城外的燈，世界座標，y 為離地高度。只在霍倫卡村中心 74 公尺內有效；畫在同一張圖的空角
    addWorldLamp(x, z, { y = 3, radius = 10, color = '#ffa24a', power = 1 } = {}) {
      const V = this.terrain.VILLAGE;
      if (Math.max(Math.abs(x - V.x), Math.abs(z - V.z)) < 74) this.lamps.push({ x:x - V.x + 465, z:z - V.z - 465, y, radius, color, power });
    },
    // 地面高度，世界座標
    height:base.terrain.height,
    // 所在室內的名稱，室外為 null
    inside:null,
    phone:matchMedia('(pointer:coarse)').matches,
  });
}
