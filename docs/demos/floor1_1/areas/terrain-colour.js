// 城外地面的顏色。地形、草地和小物共用，草的根部才會融入地面。
//   import { useGround } from './terrain-colour.js?v=1';
//   const ground = useGround(kit);
//   JS：  const grass = ground.colour(x, z, color)   // color 為 THREE.Color（線性），傳回 0 至 1 的長草程度
//   GLSL：Object.assign(shader.uniforms, ground.uniforms)，著色器前加 ground.glsl，
//         再用 vec4 groundColour(vec2 世界xz)，rgb 為線性底色，a 為長草程度。頂點和片段著色器都可用。
// 適用整層：草原、北面林地、雷傑爾沙地、遺跡乾土、湖河岸、山岩。路、岸、沙、岩上的長草程度趨近 0。
// 顏色是未受光的底色（albedo），直接當作 diffuseColor。
import * as THREE from 'three';
import { TRAILS, forestPlan } from './forest-plan.js?v=1';

const { floor, hypot, sqrt, min, max, exp, imul } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const TONES = {
  deep:'#5d9440', fresh:'#7db24a', sunny:'#a9cb60', gold:'#cdbf6c', lush:'#569a4c',
  soil:'#a59b62', dust:'#dcc995', dust2:'#c8b07c', mud:'#87744d', pebble:'#d9d2bd', pebble2:'#b3ab96', bed:'#8d9a72',
  sand:'#decb9a', sand2:'#cdb684', dry:'#b9a673', dry2:'#a08c60', litter:'#75653a', humus:'#574a30', moss:'#557a38', rock:'#b9ab92', rock2:'#948a7c', scree:'#c2b69e',
};
const CELLS = 32, SIZE = 256;

// 可重複的平滑雜訊，四格各自獨立。有 mipmap，遠看不閃爍
function toneNoise() {
  const hash = (i, j, c) => { let h = imul(i + 1, 374761393) ^ imul(j + 1, 668265263) ^ imul(c + 1, 1274126177); h = imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
  const data = new Uint8Array(SIZE * SIZE * 4), step = SIZE / CELLS;
  for (let c = 0; c < 4; c++) for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = (x + .5) / step, v = (y + .5) / step, i = floor(u), j = floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), I = (i + 1) % CELLS, J = (j + 1) % CELLS;
    data[(y * SIZE + x) * 4 + c] = 255 * ((hash(i, j, c) * (1 - s) + hash(I, j, c) * s) * (1 - t) + (hash(i, J, c) * (1 - s) + hash(I, J, c) * s) * t);
  }
  return data;
}

// 到折線的距離，每格 1 公尺。只填線段附近的格
function distances(lines, reach, box) {
  const { x0, z0, w, h } = box, data = new Uint8Array(w * h).fill(255);
  for (const { line, off = 0 } of lines) {
    for (let n = 1; n < line.length; n++) {
      const [ax, az] = line[n - 1], [bx, bz] = line[n], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
      const i0 = max(0, floor(min(ax, bx) - reach - x0)), i1 = min(w - 1, floor(max(ax, bx) + reach - x0)), j0 = max(0, floor(min(az, bz) - reach - z0)), j1 = min(h - 1, floor(max(az, bz) + reach - z0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = x0 + i + .5 - ax, z = z0 + j + .5 - az, t = clamp((x * dx + z * dz) / l), d = (hypot(x - dx * t, z - dz * t) + off) / reach * 255, k = j * w + i;
        if (d < data[k]) data[k] = d;
      }
    }
  }
  return data;
}

// 湖河岸的距離（0.25 公尺一級，由 -16 起）、岩石露出的程度、林木疏密。每格 8 公尺
const COARSE = 8;
function shoresAndRock(plan, T, dense) {
  const half = plan.radius, n = half * 2 / COARSE, data = new Uint8Array(n * n * 4);
  for (let k = 0; k < n * n; k++) data[k * 4] = 255;
  const visit = (x0, x1, z0, z1, f) => {
    for (let j = max(0, floor((z0 + half) / COARSE)), j1 = min(n - 1, floor((z1 + half) / COARSE)); j <= j1; j++) for (let i = max(0, floor((x0 + half) / COARSE)), i1 = min(n - 1, floor((x1 + half) / COARSE)); i <= i1; i++) f((i + .5) * COARSE - half, (j + .5) * COARSE - half, (j * n + i) * 4);
  };
  const wet = (x, z, k) => { data[k] = clamp((T.wetland(x, z) + 16) * 4, 0, 255); };
  for (const [x, z, a, b] of plan.lakes) visit(x - a - 56, x + a + 56, z - b - 56, z + b + 56, wet);
  for (let i = 1; i < plan.river.length; i++) { const [a, b] = plan.river[i - 1], [c, d] = plan.river[i]; visit(min(a, c) - 66, max(a, c) + 66, min(b, d) - 66, max(b, d) + 66, wet); }
  const e = 4, rock = (x, z, k) => {
    if (data[k + 1] || T.mountain(x, z) < 1.5) return;
    data[k + 1] = 255 * smooth(.42, .95, hypot(T.height(x + e, z) - T.height(x - e, z), T.height(x, z + e) - T.height(x, z - e)) / 2 / e);
  };
  for (const [x, z, a, b] of plan.mountains) visit(x - a * 1.25, x + a * 1.25, z - b * 1.25, z + b * 1.25, rock);
  if (dense) visit(-half, half, -half, -385, (x, z, k) => { if (hypot(x, z) < half) data[k + 2] = 255 * dense(x, z) * (1 - .8 * smooth(12, 45, T.mountain(x, z))); });
  return { data, n };
}

const forest = kit => { try { return forestPlan(kit).dense; } catch (e) { console.warn('[terrain] 讀不到樹林的疏密', e); return null; } };
const made = new WeakMap();
export function useGround(kit) {
  const T = kit.terrain;
  if (made.has(T)) return made.get(T);
  const { WILD, POND, VILLAGE } = T, box = { x0:WILD.x - WILD.a, z0:WILD.z - WILD.b, w:WILD.a * 2, h:WILD.b * 2 };
  const noise = toneNoise(), field = distances([{ line:T.BROOK }], 16, box);
  const { plan } = kit, HALF = plan.radius, all = { x0:-HALF, z0:-HALF, w:HALF * 2, h:HALF * 2 }, woods = forest(kit);
  // 迷宮塔前最後一段是石階，不畫泥路。林中小徑加上 2.2 公尺，畫成沒有車轍的窄路
  const ways = distances([...Object.entries(plan.roads).map(([name, line]) => ({ line:name === 'last' ? line.slice(0, -1) : line })), ...TRAILS.map(line => ({ line, off:2.2 }))], 12, all), wide = shoresAndRock(plan, T, woods);
  const [SX, SZ] = plan.places.raizel, [UX, UZ] = T.PADS.ruins;
  const noiseMap = new THREE.DataTexture(noise, SIZE, SIZE);
  noiseMap.wrapS = noiseMap.wrapT = THREE.RepeatWrapping; noiseMap.magFilter = THREE.LinearFilter; noiseMap.minFilter = THREE.LinearMipmapLinearFilter; noiseMap.generateMipmaps = true; noiseMap.anisotropy = 4; noiseMap.needsUpdate = true;
  const fieldMap = new THREE.DataTexture(field, box.w, box.h, THREE.RedFormat), wayMap = new THREE.DataTexture(ways, all.w, all.h, THREE.RedFormat), wideMap = new THREE.DataTexture(wide.data, wide.n, wide.n, THREE.RGBAFormat);
  for (const t of [fieldMap, wayMap, wideMap]) { t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; }
  const tone = Object.fromEntries(Object.entries(TONES).map(([k, v]) => [k, new THREE.Color(v).toArray()]));

  // ---- JS 版，與下面的 GLSL 同一算法
  const N = (x, z, cell, c, off = 0) => {
    const u = (x / cell / CELLS + off) * SIZE - .5, v = (z / cell / CELLS + off) * SIZE - .5, i = floor(u), j = floor(v), a = u - i, b = v - j, m = SIZE - 1;
    const at = (p, q) => noise[((q & m) * SIZE + (p & m)) * 4 + c];
    return ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b) / 255;
  };
  // 由資料格取值，傳回 0 至 1
  const F = (data, w, h, u, v, step = 1, c = 0) => {
    u = clamp(u - .5, 0, w - 1); v = clamp(v - .5, 0, h - 1);
    const i = min(w - 2, floor(u)), j = min(h - 2, floor(v)), a = u - i, b = v - j, r = w * step, k = j * r + i * step + c;
    return ((data[k] * (1 - a) + data[k + step] * a) * (1 - b) + (data[k + r] * (1 - a) + data[k + r + step] * a) * b) / 255;
  };
  const rgb = [0, 0, 0], mix = (to, t) => { for (let i = 0; i < 3; i++) rgb[i] += (to[i] - rgb[i]) * t; };
  function colour(x, z, into) {
    const rim = smooth(1, 26, min(x - box.x0, box.x0 + box.w - x, z - box.z0, box.z0 + box.h - z));
    const road = F(ways, all.w, all.h, x + HALF, z + HALF) * 12, brook = 16 + (rim > 0 ? (F(field, box.w, box.h, x - box.x0, z - box.z0) * 16 - 16) * rim : 0), pond = hypot((x - POND.x) / POND.a, (z - POND.z) / POND.b);
    const n1 = N(x, z, 60, 0), n2 = N(x, z, 17, 1), n3 = N(x, z, 4.7, 2), n4 = N(x, z, 1.3, 3), n5 = N(x, z, 95, 1, .37);
    const t = n1 * .6 + n2 * .4 + (n3 - .5) * .14, shore = min(brook - 3.5, (pond - .88) * 40);
    const u = (x + HALF) / COARSE, v = (z + HALF) / COARSE, lake = F(wide.data, wide.n, wide.n, u, v, 4) * 63.75 - 13.2, stone = F(wide.data, wide.n, wide.n, u, v, 4, 1), wood = z < -370 ? F(wide.data, wide.n, wide.n, u, v, 4, 2) : 0, rag = n2 * .6 + n3 * .4;
    for (let i = 0; i < 3; i++) rgb[i] = tone.deep[i];
    mix(tone.fresh, smooth(.22, .50, t)); mix(tone.sunny, smooth(.50, .80, t) * .85);
    mix(tone.gold, smooth(.52, .80, n5 * .75 + n3 * .25) * .5);
    mix(tone.lush, (1 - smooth(2, 15, shore)) * .7);
    // 湖河岸、北面林地、雷傑爾的沙地、遺跡的乾土、山上的岩石
    mix(tone.lush, (1 - smooth(4, 30, lake)) * .6);
    const litter = smooth(.30, .72, wood + .7 * (rag - .5)) * smooth(0, .15, wood), humus = litter * smooth(.42, .68, n3 * .5 + n1 * .5);
    mix(tone.moss, smooth(0, .5, wood) * .7); mix(tone.litter, litter * .85); mix(tone.humus, humus * .75);
    for (let i = 0; i < 3; i++) rgb[i] *= .90 + .20 * n4;
    const yard = 1 - smooth(18, 50, hypot(x - VILLAGE.x, z - VILLAGE.z)), worn = smooth(.74 - .26 * yard, .92 - .22 * yard, n2 * .5 + n3 * .5);
    mix(tone.soil, worn * .75);
    const sandy = 1 - smooth(.72, 1.12, hypot((x - SX) / 225, (z - SZ) / 160) + .5 * (n1 - .5) + .3 * (rag - .5)), dry = (1 - smooth(55, 165, hypot(x - UX, z - UZ) + 70 * (n1 - .5))) * smooth(.22, .52, rag);
    for (let i = 0; i < 3; i++) { rgb[i] += (tone.sand[i] + (tone.sand2[i] - tone.sand[i]) * smooth(.3, .7, n2) - rgb[i]) * sandy * .95; rgb[i] += (tone.dry[i] + (tone.dry2[i] - tone.dry[i]) * n3 - rgb[i]) * dry * .85; }
    const bareRock = smooth(.34, .62, stone + .34 * (rag - .5)), scree = smooth(.10, .30, stone + .3 * (n3 - .5)) * smooth(0, .06, stone) * (1 - bareRock);
    mix(tone.scree, scree * .7);
    for (let i = 0; i < 3; i++) rgb[i] += (tone.rock2[i] + (tone.rock[i] - tone.rock2[i]) * smooth(.25, .7, n2 * .5 + n1 * .5) - rgb[i]) * bareRock;
    const half = 3 + (n3 - .5) * 1.5 + (n2 - .5) * 1.1, bare = 1 - smooth(half - .8, half + .9, road), rut = exp(-(((road - .95) / .3) ** 2)), tuft = (1 - smooth(.12, .5, road)) * smooth(.42, .66, n3);
    const track = bare * (1 - .75 * tuft);
    mix([0, 1, 2].map(i => (tone.dust[i] + (tone.dust2[i] - tone.dust[i]) * clamp(n2 * .6 + n4 * .5 - .1)) * (1 - .30 * rut)), track);
    const beach = 1 + n3 * 3 + n2 * 4, stony = max(1 - smooth(.3 + n3 * 1.7, 1.1 + n3 * 1.7, shore), 1 - smooth(beach, beach + 1.8, lake)), dip = max(1 - smooth(-.1, .35, shore), 1 - smooth(-.6, .9, lake));
    mix(tone.pebble.map((v, i) => (v + (tone.pebble2[i] - v) * n4) * (1 - .32 * dip)), stony);
    mix(tone.bed, max(1 - smooth(-2.2, -.2, shore), 1 - smooth(-9, -1, lake)) * .8);
    into?.setRGB(rgb[0], rgb[1], rgb[2], THREE.LinearSRGBColorSpace);
    return (1 - worn * .7) * (1 - track) * (1 - stony) * (1 - sandy * .92) * (1 - dry * .8) * (1 - litter * .75) * (1 - bareRock) * (1 - scree * .7);
  }

  const inBox = `min(min(p.x-(${box.x0.toFixed(1)}),${(box.x0 + box.w).toFixed(1)}-p.x),min(p.y-(${box.z0.toFixed(1)}),${(box.z0 + box.h).toFixed(1)}-p.y))`;
  const v3 = k => `vec3(${tone[k].map(v => v.toFixed(5)).join()})`, f = v => Number(v).toFixed(3);
  const glsl = `
  uniform sampler2D gr_Noise, gr_Field, gr_Ways, gr_Wide;
  float gr_Stony, gr_Track, gr_Road, gr_Rock, gr_Sand, gr_Litter; // 供地形加上近看的卵石和車轍
  vec4 groundColour(vec2 p){
    vec2 at=p-vec2(${f(box.x0)},${f(box.z0)}), rim=min(at,vec2(${f(box.w)},${f(box.h)})-at);
    float brook=mix(16.,texture2D(gr_Field,at/vec2(${f(box.w)},${f(box.h)})).r*16.,smoothstep(1.,26.,min(rim.x,rim.y)));
    vec2 whole=p/${f(HALF * 2)}+.5;
    vec3 far=texture2D(gr_Wide,whole).rgb;
    float road=texture2D(gr_Ways,whole).r*12., lake=far.x*63.75-13.2, pond=length((p-vec2(${f(POND.x)},${f(POND.z)}))/vec2(${f(POND.a)},${f(POND.b)}));
    vec2 q=p/${f(CELLS)};
    float n1=texture2D(gr_Noise,q/60.).r, n2=texture2D(gr_Noise,q/17.).g, n3=texture2D(gr_Noise,q/4.7).b, n4=texture2D(gr_Noise,q/1.3).a, n5=texture2D(gr_Noise,q/95.+.37).g;
    float t=n1*.6+n2*.4+(n3-.5)*.14, shore=min(brook-3.5,(pond-.88)*40.), rag=n2*.6+n3*.4;
    vec3 c=mix(${v3('deep')},${v3('fresh')},smoothstep(.22,.50,t));
    c=mix(c,${v3('sunny')},smoothstep(.50,.80,t)*.85);
    c=mix(c,${v3('gold')},smoothstep(.52,.80,n5*.75+n3*.25)*.5);
    c=mix(c,${v3('lush')},(1.-smoothstep(2.,15.,shore))*.7);
    c=mix(c,${v3('lush')},(1.-smoothstep(4.,30.,lake))*.6);
    float wood=far.z, litter=smoothstep(.30,.72,wood+.7*(rag-.5))*smoothstep(0.,.15,wood), humus=litter*smoothstep(.42,.68,n3*.5+n1*.5);
    c=mix(c,${v3('moss')},smoothstep(0.,.5,wood)*.7); c=mix(c,${v3('litter')},litter*.85); c=mix(c,${v3('humus')},humus*.75);
    c*=.90+.20*n4;
    float yard=1.-smoothstep(18.,50.,length(p-vec2(${f(VILLAGE.x)},${f(VILLAGE.z)}))), worn=smoothstep(.74-.26*yard,.92-.22*yard,n2*.5+n3*.5);
    c=mix(c,${v3('soil')},worn*.75);
    float sandy=1.-smoothstep(.72,1.12,length((p-vec2(${f(SX)},${f(SZ)}))/vec2(225.,160.))+.5*(n1-.5)+.3*(rag-.5)), dry=(1.-smoothstep(55.,165.,length(p-vec2(${f(UX)},${f(UZ)}))+70.*(n1-.5)))*smoothstep(.22,.52,rag);
    c=mix(c,mix(${v3('sand')},${v3('sand2')},smoothstep(.3,.7,n2)),sandy*.95); c=mix(c,mix(${v3('dry')},${v3('dry2')},n3),dry*.85);
    float bareRock=smoothstep(.34,.62,far.y+.34*(rag-.5)), scree=smoothstep(.10,.30,far.y+.3*(n3-.5))*smoothstep(0.,.06,far.y)*(1.-bareRock);
    c=mix(c,${v3('scree')},scree*.7); c=mix(c,mix(${v3('rock2')},${v3('rock')},smoothstep(.25,.7,n2*.5+n1*.5)),bareRock);
    float wide=3.+(n3-.5)*1.5+(n2-.5)*1.1, bare=1.-smoothstep(wide-.8,wide+.9,road), r=(road-.95)/.3, rut=exp(-r*r), tuft=(1.-smoothstep(.12,.5,road))*smoothstep(.42,.66,n3);
    float track=bare*(1.-.75*tuft);
    c=mix(c,mix(${v3('dust')},${v3('dust2')},clamp(n2*.6+n4*.5-.1,0.,1.))*(1.-.30*rut),track);
    float beach=1.+n3*3.+n2*4., stony=max(1.-smoothstep(.3+n3*1.7,1.1+n3*1.7,shore),1.-smoothstep(beach,beach+1.8,lake)), dip=max(1.-smoothstep(-.1,.35,shore),1.-smoothstep(-.6,.9,lake));
    c=mix(c,mix(${v3('pebble')},${v3('pebble2')},n4)*(1.-.32*dip),stony);
    c=mix(c,${v3('bed')},max(1.-smoothstep(-2.2,-.2,shore),1.-smoothstep(-9.,-1.,lake))*.8);
    gr_Stony=stony; gr_Track=track; gr_Road=road; gr_Rock=bareRock; gr_Litter=litter; gr_Sand=max(max(sandy,dry*.85),scree*.7);
    return vec4(c,(1.-worn*.7)*(1.-track)*(1.-stony)*(1.-sandy*.92)*(1.-dry*.8)*(1.-litter*.75)*(1.-bareRock)*(1.-scree*.7));
  }`;
  const out = { uniforms:{ gr_Noise:{ value:noiseMap }, gr_Field:{ value:fieldMap }, gr_Ways:{ value:wayMap }, gr_Wide:{ value:wideMap } }, glsl:glsl + `\n  float groundBox(vec2 p){ return smoothstep(1.,26.,${inBox}); }`, colour };
  made.set(T, out);
  return out;
}
// 簡短用法：groundColour(kit) 傳回 (x, z, color) => 長草程度
export const groundColour = kit => useGround(kit).colour;
