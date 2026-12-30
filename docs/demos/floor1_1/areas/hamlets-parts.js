// 梅達伊和雷傑爾共用的材質、牆體、院子雜物、燈暈和地面遮罩。
import * as THREE from 'three';
import { groundSkin, villageSkin } from './horunka-skin.js?v=6';
import { PAINT, PLASTER, STONE, THATCH, WOOD, METAL, GLAZE, CLOTH, LEAF, SOIL } from './horunka-tools.js?v=2';
import { flowers, lantern, leaf } from './horunka-house.js?v=2';
import { useGround } from './terrain-colour.js?v=6';

const { sin, cos, PI, hypot, atan2, asin, max, min, sqrt, floor, round, ceil, abs } = Math;
export const OAK = '#6b4a2e', DARK = '#54391f', PALE = '#94704a', ROCK = '#a79b86', IRON = '#3c4247', GREY = '#8b7a63';

// 石牆的 extra 為 -1 時，石縫沿表面座標排列，圓牆才不會接錯
export function skin(kit, clock, openings, key) {
  const m = villageSkin(kit, clock, openings), old = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'hamlets-' + key;
  m.onBeforeCompile = (s, r) => { old(s, r); s.fragmentShader = s.fragmentShader.replace('vec2 q=way.y>.6?', 'vec2 q=vInfo.w<-.5?vFlat:way.y>.6?')
    // 布料透光，篷底不會全黑
    .replace('#include <aomap_fragment>', `if(surf==${CLOTH}&&!room) totalEmissiveRadiance+=diffuseColor.rgb*uDay*.22*(1.-uLamp);\n#include <aomap_fragment>`); };
  return m;
}
// 投影時把深度略推遠，斜照的牆面才沒有條紋
export function shadowSkin() {
  const m = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking });
  m.customProgramCacheKey = () => 'hamlets-depth';
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z+=.00018;'); };
  return m;
}
// 地面片。tone 為泥地顏色，stop 為大路在村內的盡頭，車轍在附近漸漸消失
export function plate(kit, at, span, fn, tone, key, stones = null, stop = null, baked = null) {
  const size = 512, data = baked ?? new Uint8Array(size * size * 4), step = span / size;
  if (!baked) for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const k = fn((i + .5) * step - span / 2, (j + .5) * step - span / 2); if (k) data.set(k.map(v => min(1, max(0, v)) * 255), (j * size + i) * 4); }
  const mask = new THREE.DataTexture(data, size, size); mask.minFilter = THREE.LinearMipmapLinearFilter; mask.magFilter = THREE.LinearFilter; mask.generateMipmaps = true; mask.anisotropy = 4; mask.needsUpdate = true;
  const g = new THREE.PlaneGeometry(span, span, 56, 56).rotateX(-PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, kit.height(at[0] + p.getX(i), at[1] + p.getZ(i)) - at[2] + .02);
  g.computeVertexNormals();
  const m = groundSkin(mask, span, { uniforms:useGround(kit).uniforms, half:kit.plan.radius, x:at[0], z:at[1] }), old = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'hamlets-ground2-' + key;
  m.onBeforeCompile = (s, r) => { old(s, r);
    // 大路整段由地形畫，車轍才會連貫。村內小路在路旁數公尺內漸退，土色也逐漸接近大路
    const ways = `texture2D(gr_Ways,(vPlan+vec2(${at[0].toFixed(1)},${at[1].toFixed(1)}))/${(kit.plan.radius * 2).toFixed(1)}+.5).r*12.`, swap = (from, to) => { if (!from.test(s.fragmentShader)) console.warn('[hamlets] 地面著色器已改變', key); s.fragmentShader = s.fragmentShader.replace(from, to); };
    swap(/\{ float road=texture2D\(gr_Ways[^}]*\}/, `float way=${ways}; earth*=${stop ? `max(1.-smoothstep(7.,20.,length(vPlan-vec2(${stop.map(v => v.toFixed(1)).join()}))+5.*(n-.5)),` : '('}smoothstep(1.6,5.4,way+2.6*(n-.5)));`);
    swap(/smoothstep\(24\.,56\.,length\(vPlan\)\)/, '(1.-smoothstep(4.,11.5,way))');
    s.fragmentShader = s.fragmentShader.replace('vec3(.42,.295,.165)', `vec3(${tone.join()})`); if (stones) s.fragmentShader = s.fragmentShader.replace('vec3(.40,.345,.27),vec3(.36,.36,.335)', stones); };
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.renderOrder = -1;
  return mesh;
}
export const fade = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- 牆的平面線。由正面起向右繞一圈，hole 為門洞
const measure = list => { let s = 0; return list.map(([x, z], i) => { if (i) s += hypot(x - list[i - 1][0], z - list[i - 1][1]); return [x, z, s]; }); };
export function circle(r, n = 28, hole = 0, from = null, to = null) {
  const h = hole ? asin(hole / 2 / r) : 0, a = from ?? h, b = to ?? PI * 2 - h;
  return measure(Array.from({ length:n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [sin(t) * r, cos(t) * r]; }));
}
export function rounded(w, d, k = .35, hole = null) {
  const X = w / 2 - k, Z = d / 2 - k, a = hole ? hole[0] + hole[1] / 2 : 0, b = hole ? hole[0] - hole[1] / 2 : 0, raw = [[a, d / 2]];
  for (const [i, [cx, cz]] of [[X, Z], [X, -Z], [-X, -Z], [-X, Z]].entries()) for (let j = 0; j <= 3; j++) { const t = (i + j / 3) * PI / 2; raw.push([cx + sin(t) * k, cz + cos(t) * k]); }
  raw.push([b, d / 2]);
  const out = [raw[0]];
  for (let i = 1; i < raw.length; i++) { const [px, pz] = raw[i - 1], [x, z] = raw[i], n = max(1, ceil(hypot(x - px, z - pz) / 1.6)); for (let j = 1; j <= n; j++) out.push([px + (x - px) * j / n, pz + (z - pz) * j / n]); }
  return measure(out);
}
// 沿平面線立起的牆。levels 為 [高度, 向外的距離]
export function ring(m, path, levels, hex, { wob = .03, seed = 0, ...more } = {}) {
  const n = path.length - 1, closed = hypot(path[0][0] - path[n][0], path[0][1] - path[n][1]) < .01, out = path.map((p, i) => {
    const a = path[i ? i - 1 : closed ? n - 1 : 0], b = path[i < n ? i + 1 : closed ? 1 : n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  m.sheet(n, levels.length - 1, (u, v) => {
    const i = round(u * n), [y, o] = levels[round(v * (levels.length - 1))], [x, z, s] = path[i], k = o + (o < -.2 ? 0 : wob * sin(x * 1.3 + seed + y * .8) * cos(z * 1.1 + y * 1.7 + seed));
    return [x + out[i][0] * k, y + (y > 1 ? wob * .8 * sin(x * .9 + z * 1.2 + seed) : 0), z + out[i][1] * k, s, y];
  }, hex, more);
}

// ---- 院子的雜物。g 為相對地面高度
export function yardKit(m, g, random) {
  const solids = [], lamps = [], clumps = [], pick = list => list[floor(random() * list.length)];
  const box = (x, z, w, d, h, turn = 0, y0 = -.5) => { const y = g(x, z); solids.push({ kind:'box', x, z, w, d, turn, y0:y + y0, y1:y + h }); };
  const drum = (x, z, r, h, y0 = -.5) => { const y = g(x, z); solids.push({ kind:'drum', x, z, r, y0:y + y0, y1:y + h }); };
  const spot = (h, x, z) => { const c = cos(h.turn ?? 0), s = sin(h.turn ?? 0); return [h.x + x * c + z * s, h.z - x * s + z * c]; };
  function barrel(x, z, r = .3, water = false) { const y = g(x, z); m.lathe(x, y, z, [[r * .82, 0], [r, .3], [r, .52], [r * .84, .84], ...(water ? [[r * .72, .84], [r * .72, .74]] : [[.001, .82]])], '#7c5735', 10, { surf:WOOD }); if (water) m.drum(x, y + .74, z, r * .73, .01, '#3f7c8c', 10, r * .73, { surf:GLAZE }); for (const h of [.16, .68]) m.add(new THREE.CylinderGeometry(r * .97, r * .95, .05, 10, 1, true), IRON, { surf:METAL, x, y:y + h, z }); drum(x, z, r, .85); }
  function crate(x, z, ry, fill, y = 0) { m.group(x, g(x, z) + y, z, ry, () => { m.box(0, .17, 0, .62, .34, .44, PALE, { along:0 }); m.box(0, .345, 0, .54, .01, .36, '#33241a'); m.fine(() => { for (let i = 0; i < 14; i++) m.add(new THREE.IcosahedronGeometry(.062 + random() * .02, 0), pick(fill), { tone:.25, x:-.22 + (i % 5) * .11, y:.37 + random() * .04, z:-.12 + floor(i / 5) * .12 }); }); }); if (!y) box(x, z, .62, .44, .36, ry); }
  const pail = (x, z) => m.fine(() => m.lathe(x, g(x, z), z, [[.001, .01], [.12, .01], [.16, .27], [.145, .27], [.12, .06]], PALE, 9, { surf:WOOD }));
  function trough(x, z, ry, w = 2.4) { m.group(x, g(x, z), z, ry, () => { for (const s of [1, -1]) { m.box(0, .42, s * .34, w, .5, .09, OAK); m.box(s * (w / 2 - .03), .42, 0, .09, .5, .7, OAK); m.box(s * w * .35, .1, 0, .2, .22, .86, DARK); } m.box(0, .22, 0, w - .1, .08, .66, DARK); m.add(new THREE.PlaneGeometry(w - .1, .62).rotateX(-PI / 2), '#3f7c8c', { surf:GLAZE, y:.58 }); }); box(x, z, w, .8, .68, ry); }
  function bench(x, z, ry, w = 1.7) { m.group(x, g(x, z), z, ry, () => { m.beam(0, .45, 0, w, .08, .38, PALE); for (const s of [1, -1]) m.beam(s * (w / 2 - .22), .21, 0, .1, .42, .32, OAK); }); box(x, z, w, .4, .5, ry); }
  function post(x, z, a, hex = OAK) { // 燈柱，燈向 a 伸出
    const y = g(x, z); m.beam(x, y + 1.45, z, .15, 2.9, .15, hex); m.box(x, y + .08, z, .36, .24, .36, ROCK, { surf:STONE }); m.rod([x, y + 2.75, z], [x + sin(a) * .6, y + 2.75, z + cos(a) * .6], .08, .08, hex); m.rod([x, y + 2.35, z], [x + sin(a) * .4, y + 2.73, z + cos(a) * .4], .06, .06, hex);
    lantern(m, x + sin(a) * .52, y + 2.44, z + cos(a) * .52); drum(x, z, .13, 2.9); lamps.push([x + sin(a) * .5, 2.44, z + cos(a) * .5, 6.5]); }
  function fence(points, tall = 1.1) {
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i], l = hypot(bx - ax, bz - az), n = max(1, round(l / 2.1)), turn = atan2(-(bz - az), bx - ax), seats = [];
      for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, y = g(x, z), hi = tall + random() * .16; seats.push([x, y, z]); m.rod([x, y - .15, z], [x + (random() - .5) * .07, y + hi, z + (random() - .5) * .07], .14, .14, pick([GREY, '#7d6a50', '#957f61']), { round:5, end:.85 }); }
      for (let k = 1; k <= n; k++) { for (const h of [.42, .86]) { const a = seats[k - 1], b = seats[k]; m.rod([a[0], a[1] + h + random() * .07, a[2]], [b[0], b[1] + h + random() * .07, b[2]], .075, .1, pick([GREY, '#86745a', '#998468'])); } }
      const rail = {}, parts = max(1, ceil(l / 8)); for (let k = 0; k < parts; k++) { const t = (k + .5) / parts; box(ax + (bx - ax) * t, az + (bz - az) * t, l / parts + .1, .16, tall, turn); Object.assign(solids.at(-1), { vault:true, rail }); }
    }
  }
  function haystack(x, z, s) { const y = g(x, z), ph = random() * 6;
    m.sheet(16, 6, (u, v) => { const a = u * PI * 2, r = s * (1.5 * sqrt(max(0, 1 - v ** 2.2)) + .12 * sin(v * 5)) * (1 + .05 * sin(a * 3 + ph) + .03 * sin(a * 7)); return [x + sin(a) * r, y + s * 2.7 * v, z + cos(a) * r, a * 1.7, v * 3]; }, '#d0ad66', { surf:THATCH });
    m.rod([x, y + 2.3 * s, z], [x + .04, y + 3.05 * s, z], .07, .07, OAK); m.fine(() => { for (let i = 0; i < 30; i++) { const a = random() * 6.3, r = s * (1.4 + random() * .7); leaf(m, x + sin(a) * r, y + .02, z + cos(a) * r, .4, .05, random() * 6.3, .12, '#d9b566', { extra:0 }); } }); drum(x, z, 1.45 * s, 2.4 * s); }
  function tree(x, z, s, fruit = '#cf3f2c') { // 葉由 crowns 製作
    const y = g(x, z), tip = [x + (random() - .5) * .4, y + 2.1 * s, z + (random() - .5) * .4];
    m.rod([x, y - .2, z], tip, .42 * s, 0, '#6a5138', { round:7, end:.6 });
    for (let k = 0; k < 4; k++) { const a = k * 1.57; m.rod([x + sin(a) * .34 * s, y - .06, z + cos(a) * .34 * s], [x, y + .55 * s, z], .16 * s, 0, '#6a5138', { round:5, end:.6 }); }
    for (let k = 0; k < 6; k++) { const a = k * 2.4 + random() * .5, r = (k ? .62 + (k % 3) * .22 : 0) * 1.35 * s, cy = tip[1] + s * (.55 + (k ? (k * .37 % 1) * 1.05 : 1.35)), cx = tip[0] + sin(a) * r, cz = tip[2] + cos(a) * r, R = s * (.85 + random() * .25);
      m.rod([tip[0], tip[1] - .3 * s, tip[2]], [cx, cy, cz], .2 * s, 0, '#5f4932', { round:4, end:.4 }); m.add(new THREE.IcosahedronGeometry(R * .74, 0), '#2a5726', { surf:LEAF, smooth:true, x:cx, y:cy, z:cz, tone:.1 }); clumps.push([cx, cy, cz, R * 1.1, tip[0], tip[1] + s * 1.15, tip[2], 2.6 * s]);
      if (fruit) m.fine(() => { for (let i = 0; i < 6; i++) { const b = random() * 6.3; m.add(new THREE.OctahedronGeometry(.075, 0), fruit, { x:cx + sin(b) * R * .96, y:cy - .25 * R + random() * .3, z:cz + cos(b) * R * .96 }); } }); }
    drum(x, z, .26 * s, 3); }
  // 屋腳和路邊的花草
  function bed(x, z, ry, w, dense = 20, greens = ['#5a8f36', '#6ea23f', '#4a7f38'], bloom = true) { const y = g(x, z), c = cos(ry), s = sin(ry);
    for (let i = 0; i < w * dense; i++) { const u = (random() - .5) * w, v = (random() - .5) * .6, k = 1 - (u / w * 2) ** 2; leaf(m, x + u * c + v * s, y, z - u * s + v * c, .28 + .22 * k, .13, random() * 6.3, .7 + random() * .6, pick(greens), { extra:.012 }); }
    if (bloom) flowers(m, random, w, t => { const u = (t - .5) * w * .9, v = (random() - .5) * .5; return [x + u * c + v * s, y + .16, z - u * s + v * c]; }, floor(w * 7)); }
  const tuft = (x, z, hex, l, n, w = .07, tilt = .9) => { const y = g(x, z); for (let k = 0; k < n; k++) leaf(m, x, y, z, l * (.8 + random() * .4), w, k * 2.4 + random(), tilt + random() * .45, hex, { extra:.02 }); };
  function washing([ax, az], [bx, bz], colours) {
    const ya = g(ax, az), yb = g(bx, bz), l = hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, rope = t => ya + (yb - ya) * t + 2 - .28 * sin(t * PI);
    for (const [x, y, z] of [[ax, ya, az], [bx, yb, bz]]) { m.rod([x, y - .1, z], [x, y + 2.15, z], .11, .11, OAK, { round:6 }); drum(x, z, .1, 2.1); }
    let last = null; for (let i = 0; i <= 8; i++) { const t = i / 8, p = [ax + ux * l * t, rope(t), az + uz * l * t]; if (last) m.rod(last, p, .02, .02, '#d8c9a4', { surf:CLOTH }); last = p; }
    let t = .07; while (t < .88) { const w = (.6 + random() * .7) / l, h = .6 + random() * .65; m.sheet(5, 4, (u, v) => { const k = t + w * u; return [ax + ux * l * k - uz * .05 * sin(u * 9) * (1 - v), rope(k) - h * (1 - v), az + uz * l * k + ux * .05 * sin(u * 9) * (1 - v), u * w * l, v * h]; }, pick(colours), { surf:CLOTH, extra:q => .11 * max(0, h - q) }); t += w + .03; } }
  // 菜田：一列列隆起的土
  function rows(f, step, plant) { const n = floor((f.w - .4) / step); for (let i = 0; i < n; i++) { const x = f.x - (n - 1) * step / 2 + i * step, z0 = f.z - f.d / 2 + .4, z1 = f.z + f.d / 2 - .4;
    m.sheet(4, 10, (u, v) => { const zz = z1 + (z0 - z1) * v, xx = x + (u - .5) * step * .92; return [xx, g(xx, zz) + .02 + .17 * sin(u * PI) * min(1, min(v, 1 - v) * 14), zz, xx, zz]; }, '#6d492c', { surf:SOIL }); for (let z = z0 + .35; z < z1 - .3; z += plant(x, z, i) * (.85 + random() * .3)); } }
  const cabbage = (x, z, hex) => { const y = g(x, z) + .16, s = .8 + random() * .4; m.add(new THREE.IcosahedronGeometry(.13 * s, 0), '#b9d07c', { surf:LEAF, x, y:y + .1, z }); for (let k = 0; k < 6; k++) leaf(m, x, y + .02, z, .36 * s, .3 * s, k * 1.05 + random(), .35 + (k % 2) * .5, hex, { extra:.003 }); return .72; };
  const pumpkin = (x, z) => { const y = g(x, z), s = .2 + random() * .12; m.lathe(x, y + .1, z, [[.001, .02], [s * .8, s * .1], [s, s * .6], [s * .75, s * 1.15], [.02, s * 1.12]], pick(['#d9822b', '#c96f24', '#cfa23a']), 9, { surf:PAINT }); for (let k = 0; k < 6; k++) leaf(m, x + (random() - .5) * .7, y + .16, z + (random() - .5) * .8, .34, .34, random() * 6.3, .35, '#4f8238', { extra:.005 }); return 1.2; };
  return { m, g, random, pick, solids, lamps, clumps, box, drum, spot, barrel, crate, pail, trough, bench, post, fence, haystack, tree, bed, tuft, washing, rows, cabbage, pumpkin };
}

// ---- 夜燈：地上的光斑和燈旁的光暈，一次畫完。lamps 為 [x, y, z, 半徑]
export function glow(kit, lamps, g) {
  const at = [], info = [], index = [], N = 5;
  for (const [x, y, z, r] of lamps) {
    // 光斑貼着地形起伏，不會被坡面切出直邊
    let base = at.length / 3;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, v = j / N * 2 - 1; at.push(x + u * r, g(x + u * r, z + v * r) + .07, z + v * r); info.push(u, v, 0); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = base + j * (N + 1) + i; index.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
    base = at.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(x, g(x, z) + y, z); info.push(u, v, .85); } index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('aSpot', new THREE.Float32BufferAttribute(info, 3)); geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-10, uniforms:{ uLamp:kit.lamp },
    vertexShader:'attribute vec3 aSpot; varying vec3 v; void main(){ v=aSpot; vec4 p=modelViewMatrix*vec4(position,1.); if(v.z>0.) p+=vec4(v.xy*v.z,.25,0.); gl_Position=projectionMatrix*p; }',
    fragmentShader:`varying vec3 v; uniform float uLamp; void main(){ float r=length(v.xy), k=max(0.,1.-r); k=v.z<=0.?k*k*.42:k*k*k*.55; gl_FragColor=vec4(vec3(1.,.50,.17)*k*uLamp,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  mesh.renderOrder = 2; return mesh;
}
export { flowers, lantern, leaf };
