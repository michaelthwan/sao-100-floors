// 水池花園。範圍取自 layout.json 的 garden、walk、water、isles、shore、mansion。
import * as THREE from 'three';
import { windClock } from '../../../floor-001/vegetation/wind.js';
import { createPlanting } from '../../shared/buildings/garden-trees.js';
import { createPool, LEVEL } from './garden-water.js';
import { buildSteps, draft, farShape, fineMansion } from './garden-mansion.js';

import { lean } from '../../shared/buildings/lean.js';
import { glowInto, palette } from '../../shared/buildings/garden-paint.js';
import { gardenSolids } from './garden-solids.js';

const { sin, cos, PI, hypot, abs, sign, min, max, round, atan2, sqrt } = Math;
const WALK = .06, LAWN = .16, ISLE = .5, DECK = .6;       // 各層地面高度，水面為 -0.28

// 草地和沙地。顏色隨位置變化，近看有草紋或砂粒，遠看保持明亮。
function groundMaterial(turf, grit) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.96 });
  mat.customProgramCacheKey = () => 'garden-ground';
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 turfAt; attribute vec3 kind; varying float gritty;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nturfAt=(modelMatrix*vec4(position,1.)).xyz; gritty=kind.x;');
    shader.fragmentShader = `varying vec3 turfAt; varying float gritty;
      float turfHash(vec2 p){vec3 q=fract(vec3(mod(p,509.).xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float turfNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(turfHash(i),turfHash(i+vec2(1,0)),f.x),mix(turfHash(i+vec2(0,1)),turfHash(i+1.),f.x),f.y);}
    ` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec2 p=turfAt.xz; float px=max(fwidth(p.x),fwidth(p.y));
        float broad=turfNoise(p*.16)*.6+turfNoise(p*.47)*.4, patchy=turfNoise(p*1.9);
        if(gritty<.5){${turf}}else{${grit}}
      }`);
  };
  return mat;
}
const TURF = `
        float fine=turfNoise(p*vec2(31.,13.)+patchy*4.)*.55+turfNoise(p*vec2(14.,37.)-patchy*3.)*.45;
        diffuseColor.rgb*=mix(vec3(.80,.90,.80),vec3(1.14,1.08,.94),broad)*(.88+.24*patchy);
        diffuseColor.rgb*=mix(1.,.55+.9*fine,1.-smoothstep(.015,.09,px));`;
// 壓實的砂礫：大片乾濕差、細砂和零星小石
const GRIT = `
        float near=1.-smoothstep(.008,.05,px), mid=1.-smoothstep(.05,.3,px);
        float grain=turfNoise(p*62.), chip=smoothstep(.74,.86,turfNoise(p*23.+7.)), tint=turfHash(floor(p*23.));
        diffuseColor.rgb*=mix(vec3(.90,.87,.84),vec3(1.07,1.05,1.02),broad)*(1.-.12*mid*smoothstep(.45,.8,turfNoise(p*vec2(.9,1.3)+3.)));
        diffuseColor.rgb*=mix(1.,.80+.4*grain,near);
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.72,.70,.70),vec3(1.2,1.16,1.1),tint),chip*near);
        diffuseColor.rgb*=1.-.10*mid*patchy;`;

export async function build(kit) {
  const { town, poolN, poolS, aveN } = kit, group = kit.townGroup(), random = kit.randomizer(362), spread = (a, b) => a + (b - a) * random();
  const drafted = draft();   // 遠級別墅在背景執行緒裡建造，合併前才取用
  // 灰泥、石飾、木、鐵和玻璃各為色票，合併後只有兩個材質
  const P = palette(kit), mats = { paving:kit.mats.paving(), plaster:P.lime('#f1eee6'), trim:P.lime('#e8dcc4'), block:P.block('#e2d6bd'), glass:P.glass, ironDark:P.iron, wood:P.wood,
    pane:P.paint('#efe6d2', .6, 0, 5) };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ground = groundMaterial(TURF, GRIT), rubble = kit.cutStone('#dccfb6'), cutter = kit.stoneCutter(362);
  const lawn = { on:ground, attrs:{ color:new THREE.Color('#68a53f').toArray(), kind:[0, 0, 0] } }, sand = { on:ground, attrs:{ color:new THREE.Color('#d3b596').toArray(), kind:[1, 0, 0] } };
  const set = P.collect(), plants = createPlanting(kit.detail, kit.aim, kit.lamp, kit.warm);
  const V2 = (x, y) => new THREE.Vector2(x, y);

  // ---- 石塊。藏在地下的底面不繪製。
  function cut(w, h, d) { return cutter(w, h, d).rotateX(-PI / 2); }
  function dressed(geo, u, top, out, yaw = 0, x = 0, y = 0, z = 0, tilt = 0) {
    const { position:p, normal:n, uv } = geo.attributes, keep = [];
    for (let i = 0; i < p.count; i += 3) if (n.getY(i) > -.8) keep.push(i, i + 1, i + 2);
    const slim = new THREE.BufferGeometry();
    for (const [name, a, k] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2]]) slim.setAttribute(name, new THREE.Float32BufferAttribute(keep.flatMap(i => Array.from(a.array.subarray(i * k, i * k + k))), k));
    slim.computeBoundingBox();
    slim.translate(0, -slim.boundingBox.max.y, 0).rotateZ(tilt).translate(u, top, out);
    set.add(rubble, slim, x, y, z, 0, yaw);
  }
  // 路緣石，上緣削角
  const kerbShape = (w, h) => new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h - .035], [w / 2 - .035, h], [-w / 2 + .035, h], [-w / 2, h - .035]].map(p => V2(...p)));
  function run(points, step, each) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]], dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz), n = max(1, round(l / step));
      for (let k = 0; k < n; k++) { const t = (k + .5) / n; each(a[0] + dx * t, a[1] + dz * t, l / n, atan2(dx, dz), k, n); }
    }
  }
  const kerb = (points, w = .26, h = .26, y = 0, step = 1.7, mat = mats.trim) => run(points, step, (x, z, l, yaw) => set.add(mat, new THREE.ExtrudeGeometry(kerbShape(w, h), { depth:l - .014, bevelEnabled:false }).translate(0, 0, -l / 2 + .007), x, y + spread(-.006, .006), z, 0, yaw));
  // 水平面
  function flat(mat, outline, y, holes = []) {
    const face = outline.map(p => V2(...p)), inner = holes.map(h => h.map(p => V2(...p)));
    if (THREE.ShapeUtils.isClockWise(face)) face.reverse();
    for (const h of inner) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
    const all = [face, ...inner].flat(), pos = [];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(face, inner)) for (const i of [a, c, b]) pos.push(all[i].x, typeof y === 'function' ? y(all[i].y) : y, all[i].y);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.computeVertexNormals();
    set.add(mat, g, 0, 0, 0);
  }

  // ---- 水岸線
  const curve = new THREE.CatmullRomCurve3(town.water.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', .4);
  const COUNT = round(curve.getLength() / 1.22), shore = curve.getSpacedPoints(COUNT).slice(0, -1).map(p => [p.x, p.z]);
  const inwards = shore.reduce((s, p, i) => { const q = shore[(i + 1) % shore.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1;
  const tangent = shore.map((_, i) => { const a = shore.at(i - 1), b = shore[(i + 1) % shore.length], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const offset = d => shore.map(([x, z], i) => [x + tangent[i][1] * inwards * d, z - tangent[i][0] * inwards * d]);
  const stairs = [[0, -1], [0, 1]].map(([x, side]) => { const near = shore.filter(p => abs(p[0] - x) < 1 && sign(p[1] + 311) === side); return { x, side, z:near[0][1] }; });
  const onStairs = (x, z) => stairs.some(s => abs(x - s.x) < 3.4 && sign(z + 311) === s.side);
  const rim = offset(1.75);
  const strip = (mat, a, b, ya, yb) => {
    const pos = [];
    a.forEach((p, i) => {
      const k = (i + 1) % a.length, A = [p[0], ya, p[1]], B = [a[k][0], ya, a[k][1]], C = [b[k][0], yb, b[k][1]], D = [b[i][0], yb, b[i][1]];
      pos.push(...(inwards > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C]).flat());
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.computeVertexNormals();
    set.add(mat, g, 0, 0, 0);
    return g;
  };
  strip(mats.paving, offset(-.05), rim, WALK, WALK);
  strip(mats.block, offset(-.04), offset(-.02), -2, WALK);
  flat(sand, offset(.3), LEVEL - 1.45);
  shore.forEach((p, i) => {
    const q = shore[(i + 1) % shore.length], x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2, l = hypot(q[0] - p[0], q[1] - p[1]);
    if (onStairs(x, z)) return;
    dressed(cut(l - .012, spread(.56, .66), .42), 0, WALK + .13 + spread(-.012, .012), 0, atan2(-(q[1] - p[1]), q[0] - p[0]), x, 0, z);
  });
  for (const { x, side, z } of stairs) {
    for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) dressed(cut(1.69, .62, .4), x + (i - 1.5) * 1.7, WALK - .01 - k * .15, z - side * (.05 + k * .42), 0);
    for (const s of [-1, 1]) {
      set.add(mats.block, new THREE.BoxGeometry(.5, 1.7, 1.5), x + s * 3.68, -.42, z - side * .42);
      set.add(mats.trim, kit.turned([[.31, 0], [.31, .1], [.2, .2], [.16, .34], [.3, .5], [.36, .72], [.33, .74], [.02, .75]], 12), x + s * 3.68, .43, z - side * .1);
      plants.plant('flower', x + s * 3.68, 1.12, z - side * .1, .8, s > 0 ? 1 : 0);
    }
  }

  // ---- 步道、兩端入口和草地
  const [NE, NW, SW, SE] = town.walk, north = NE[1], south = SE[1], SOUTH = 8, FLARE = 10.9;
  flat(sand, town.walk, WALK, [rim]);
  const slope = z => z < north + .01 ? THREE.MathUtils.mapLinear(z, poolN, north, .02, WALK) : THREE.MathUtils.mapLinear(z, south, poolS, WALK, .02);
  // 大街兩側的水溝在平台邊收口：北面為橫向石溝和兩個鐵格沉井，南面為兩個鐵格沉井。溝寬和深度與大街相同。
  const band = P.block('#cfc2a6'), drain = P.block('#aaa598'), pit = P.paint('#1b1d1e', .95), grate = P.paint('#7d868c', .55, .25), DIP = -.03, GUT = .2;
  // 四邊形，自動朝向 to
  function facet(mat, points, to) {
    const [a, b, c, d] = points.map(p => new THREE.Vector3(...p)), n = b.clone().sub(a).cross(c.clone().sub(a)), list = n.dot(to) < 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
    const g = new THREE.BufferGeometry().setFromPoints(list);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
    g.computeVertexNormals();
    set.add(mat, g, 0, 0, 0);
  }
  const up = new THREE.Vector3(0, 1, 0), level = (mat, x0, x1, z0, z1) => facet(mat, [[x0, slope(z0), z0], [x1, slope(z0), z0], [x1, slope(z1), z1], [x0, slope(z1), z1]], up);
  const trough = (x0, x1, z) => { for (const s of [-1, 1]) facet(drain, [[x0, slope(z + s * GUT), z + s * GUT], [x1, slope(z + s * GUT), z + s * GUT], [x1, DIP, z], [x0, DIP, z]], up); };
  // 沉井。side 為石框外緣至中心，lip 為石框寬，cross 為左右是否接橫溝
  function sump(x, edge, dir, side, length, lip, cross) {
    const at = v => edge + dir * v, w = side - lip, mid = at(length / 2), l = length / 2 - lip, top = slope(edge);
    for (const s of [-1, 1]) {
      facet(drain, [[x + s * GUT, top, at(0)], [x, DIP, at(0)], [x, DIP, at(lip)], [x + s * GUT, top, at(lip)]], up);
      if (side > GUT) level(band, x + s * GUT, x + s * side, at(0), at(lip));
      if (cross) { trough(x + s * w, x + s * side, mid); for (const q of [-1, 1]) level(band, x + s * w, x + s * side, mid + q * GUT, mid + q * l); }
      else level(band, x + s * w, x + s * side, at(lip), at(length - lip));
    }
    level(band, x - side, x + side, at(length - lip), at(length));
    // 井壁頂邊跟隨溝的斷面
    const wall = (open, half, place, to) => { const line = open ? [[-half, top], [-GUT, top], [0, DIP], [GUT, top], [half, top]] : [[-half, top], [half, top]]; for (let i = 1; i < line.length; i++) if (line[i][0] - line[i - 1][0] > .001) facet(pit, [place(...line[i - 1]), place(...line[i]), place(line[i][0], -.3), place(line[i - 1][0], -.3)], to); };
    wall(true, w, (u, y) => [x + u, y, at(lip)], new THREE.Vector3(0, 0, dir)); wall(false, w, (u, y) => [x + u, y, at(length - lip)], new THREE.Vector3(0, 0, -dir));
    for (const s of [-1, 1]) wall(cross, l, (u, y) => [x + s * w, y, mid + u], new THREE.Vector3(-s, 0, 0));
    facet(pit, [[x - w, -.3, mid - l], [x + w, -.3, mid - l], [x + w, -.3, mid + l], [x - w, -.3, mid + l]], up);
    // 鐵格，頂面比石框低 6 毫米
    const n = round(w * 2 / .062);
    for (let i = 0; i < n; i++) set.box(grate, x - w + (i + .5) * w * 2 / n, top - .021, mid, .024, .03, l * 2);
    for (const q of [-.5, .5]) set.box(grate, x, top - .024, mid + q * l, w * 2, .022, .03);
  }
  const CUT = .66, RIB = (CUT - GUT * 2) / 2, NX = 4.1, SX = 10.4, SUMP = .44, mouth = poolN + CUT;
  for (const s of [1, -1]) sump(s * NX, poolN, 1, CUT / 2, CUT, .09, true);
  for (const [a, b] of [[-aveN, -NX - CUT / 2], [-NX + CUT / 2, NX - CUT / 2], [NX + CUT / 2, aveN]]) {
    level(band, a, b, poolN, poolN + RIB); trough(a, b, poolN + CUT / 2); level(band, a, b, mouth - RIB, mouth);
  }
  flat(mats.paving, [[-aveN, mouth], [aveN, mouth], [aveN, north], [-aveN, north]], slope);
  for (const s of [1, -1]) sump(s * SX, poolS, -1, .24, SUMP, .05, false);
  const notch = s => [[s * (SX + .24), poolS], [s * (SX + .24), poolS - SUMP], [s * (SX - .24), poolS - SUMP], [s * (SX - .24), poolS]];
  flat(mats.paving, [[-SOUTH, south], [SOUTH, south], [SOUTH, -252], [FLARE, poolS], ...notch(1), ...notch(-1).reverse(), [-FLARE, poolS], [-SOUTH, -252]], slope);
  for (const [half, z] of [[aveN, north], [SOUTH, south]]) kerb([[-half, z], [half, z]], .34, WALK + .02, 0, 1.4);
  const [gNW, gNE, gSE, gSW] = town.garden;
  flat(lawn, [[aveN, poolN], gNE, gSE, [FLARE, poolS], [SOUTH, -252], [SOUTH, south], SE, NE, [aveN, north]], LAWN);
  flat(lawn, [[-aveN, poolN], gNW, gSW, [-FLARE, poolS], [-SOUTH, -252], [-SOUTH, south], SW, NW, [-aveN, north]], LAWN);
  kerb([[aveN, poolN], [aveN, north], NE, SE, [SOUTH, south], [SOUTH, -252], [FLARE, poolS]]);
  kerb([[-aveN, poolN], [-aveN, north], NW, SW, [-SOUTH, south], [-SOUTH, -252], [-FLARE, poolS]]);
  // 外圍矮牆和入口石柱
  const fence = s => [[s * (aveN + .7), poolN + .14], [s * (gNE[0] - .14), poolN + .14], [s * (gSE[0] - .14), poolS - .14], [s * (FLARE + .8), poolS - .14]];
  for (const s of [1, -1]) {
    run(fence(s), 5.6, (x, z, l, yaw) => {
      set.add(mats.block, new THREE.BoxGeometry(.34, .62, l), x, .31, z, 0, yaw);
      set.add(mats.trim, new THREE.ExtrudeGeometry(kerbShape(.5, .13), { depth:l - .012, bevelEnabled:false }).translate(0, 0, -l / 2), x, .6, z, 0, yaw);
    });
    for (const [x, z] of [[s * (aveN + .7), poolN + .5], [s * (FLARE + .8), poolS - .5]]) {
      set.add(mats.block, new THREE.BoxGeometry(.86, 1.75, .86), x, .87, z);
      set.add(mats.trim, new THREE.BoxGeometry(1.06, .22, 1.06), x, .13, z);
      set.add(mats.trim, kit.turned([[.62, 0], [.74, .1], [.74, .2], [.5, .3]], 4).rotateY(PI / 4), x, 1.74, z);
      set.add(mats.trim, kit.turned([[.2, 0], [.13, .08], [.27, .2], [.33, .38], [.27, .56], [.02, .68]], 12), x, 2.02, z);
    }
  }

  // ---- 三座小島。上緣為草坡，水線為石塊。
  const isles = town.isles.map(([x, z, a, b], i) => ({ x, z, a, b, i, edge:t => 1 + .05 * sin(3 * t + i * 2) + .028 * sin(5 * t + i) }));
  const within = (isle, x, z) => { const u = (x - isle.x) / isle.a, v = (z - isle.z) / isle.b; return hypot(u, v) / isle.edge(atan2(v, u)); };
  const rise = r => r < .8 ? ISLE : r < .96 ? THREE.MathUtils.lerp(ISLE, -.12, ((r - .8) / .16) ** 1.6) : THREE.MathUtils.lerp(-.12, -1.9, (r - .96) / .1);
  for (const isle of isles) {
    const { x, z, a, b, edge } = isle, rings = [0, .3, .55, .8, .86, .91, .96, 1.06], n = isle.i ? 40 : 56, pos = [], index = [];
    for (const r of rings) for (let k = 0; k < n; k++) { const t = k / n * PI * 2, q = r * edge(t); pos.push(x + a * q * cos(t), rise(r) + (r > .5 && r < .95 ? .03 * sin(k * 2.7 + r * 30) : 0), z + b * q * sin(t)); }
    const bank = [];
    for (let j = 1; j < rings.length; j++) for (let k = 0; k < n; k++) { const m = (k + 1) % n, p = (j - 1) * n; (j === rings.length - 1 ? bank : index).push(p + k, p + m, p + n + k, p + m, p + n + m, p + n + k); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    const slope = g.clone();
    g.setIndex(index); slope.setIndex(bank);
    g.computeVertexNormals(); slope.computeVertexNormals();
    set.add(lawn, g, 0, 0, 0);
    set.add(sand, slope, 0, 0, 0); // 水下的斜坡
    // 沿水線走等長的步伐放石
    let t = 0;
    while (t < PI * 2 - .02) {
      const q = edge(t), speed = hypot(a * sin(t), b * cos(t)) * q, l = min(spread(.75, 1.35), (PI * 2 - t) * speed), m = t + l / speed / 2;
      dressed(cut(l + .05, spread(.5, .8), spread(.5, .75)), 0, LEVEL + spread(.1, .27), 0, atan2(-b * cos(m), -a * sin(m)), x + a * edge(m) * .985 * cos(m), 0, z + b * edge(m) * .985 * sin(m), spread(-.07, .07));
      t += l / speed;
    }
  }

  // ---- 堤道，由西岸經兩座小島到別墅大門
  const [mx, mz, mw, md] = town.mansion, porch = [mx - mw / 2 - 1.15, mz];
  const route = [town.shore, isles[2], isles[1], porch].map(p => Array.isArray(p) ? p : [p.x, p.z]);
  route[0] = [route[0][0] - .2, route[0][1] - .1];
  let gone = 0;
  run(route, 1.25, (x, z, l, yaw, k, n) => {
    gone += l;
    const top = min(DECK, WALK + .13 + gone * .2), wet = isles.every(i => within(i, x, z) > .93);
    for (const s of [-1, 1]) dressed(cut(.93, l - .012, .26), s * .47, top + spread(-.01, .01), 0, yaw, x, 0, z);
    for (const s of [-1, 1]) dressed(cut(.24, l - .01, .34), s * 1.06, top + .1, 0, yaw, x, 0, z);
    set.add(mats.block, new THREE.BoxGeometry(1.9, .3, l), x, top - .36, z, 0, yaw);
    if (wet && k % 3 === 1) {
      set.add(mats.block, new THREE.BoxGeometry(2.1, 2, .62), x, top - 1.42, z, 0, yaw);
      for (const s of [-1, 1]) set.add(mats.block, kit.faceted(new THREE.CylinderGeometry(.31, .31, 1.75, 6)).translate(s * 1.05, 0, 0), x, top - 1.42, z, 0, yaw);
    }
  });

  // ---- 別墅
  flat(mats.paving, [[mx - mw / 2 - 2.6, mz - md / 2 - 1.75], [mx + mw / 2 + 1.1, mz - md / 2 - 1.75], [mx + mw / 2 + 1.1, mz + md / 2 + 1.75], [mx - mw / 2 - 2.6, mz + md / 2 + 1.75]], ISLE + .1);
  kerb([[mx - mw / 2 - 2.6, mz - 1.3], [mx - mw / 2 - 2.6, mz - md / 2 - 1.75], [mx + mw / 2 + 1.1, mz - md / 2 - 1.75], [mx + mw / 2 + 1.1, mz + md / 2 + 1.75], [mx - mw / 2 - 2.6, mz + md / 2 + 1.75], [mx - mw / 2 - 2.6, mz + 1.3]], .22, .34, ISLE - .2);
  buildSteps(cut, dressed, mx, ISLE + .1, mz);
  // 由平台走到水邊的石級
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) dressed(cut(1.18, .5, .45), mx + s * .6, ISLE + .08 - k * .15, mz - md / 2 - 1.95 - k * .4, 0);

  // ---- 燈柱和長椅
  const lamps = [], benches = [];
  for (const x of [-56, -38, -20, 20, 38, 54]) lamps.push([x, north + .75], [x * .95, south - .75]);
  for (const x of [-47, -29, 29, 46]) benches.push([x, north + .95, 0], [x, south - .95, PI]);
  const edgeX = (s, z) => THREE.MathUtils.mapLinear(z, north, south, s > 0 ? NE[0] : NW[0], s > 0 ? SE[0] : SW[0]);
  for (const z of [-336, -295]) lamps.push([edgeX(1, z) - .7, z], [edgeX(-1, z) + .7, z]);
  for (const z of [-341, -287, -280]) benches.push([edgeX(1, z) - .9, z, -PI / 2], [edgeX(-1, z) + .9, z, PI / 2]);
  benches.push([edgeX(-1, -326) + .9, -326, PI / 2]);
  for (const s of [-1, 1]) lamps.push([s * (SOUTH + .75), -258], [s * (aveN + .75), -355.5]);
  for (const [x, z] of lamps) {
    set.add(mats.ironDark, kit.turned([[.2, 0], [.2, .12], [.13, .2], [.11, .55], [.14, .62], [.055, .72], [.045, 2.5], [.09, 2.56], [.05, 2.62], [.13, 2.74], [.17, 2.78]], 8), x, WALK, z);
    set.add(mats.pane, kit.turned([[.12, 0], [.17, .34]], 6), x, WALK + 2.79, z);
    kit.addLamp(x, z, { y:WALK + 2.95, radius:12, color:'#ffb066', power:1 });
    for (let k = 0; k < 6; k++) set.add(mats.ironDark, new THREE.BoxGeometry(.025, .36, .025).translate(0, 0, .15), x, WALK + 2.96, z, 0, (k + .5) * PI / 3);
    set.add(mats.ironDark, kit.turned([[.24, 0], [.2, .06], [.07, .2], [.03, .22], [.05, .29], [.01, .38]], 6), x, WALK + 3.13, z);
  }
  for (const [x, z, yaw] of benches) {
    const part = (mat, u, y, out, w, h, d, tip = 0) => set.add(mat, new THREE.BoxGeometry(w, h, d).rotateX(tip).translate(u, y, out), x, WALK, z, 0, yaw);
    for (const o of [-.19, 0, .19]) part(mats.wood, 0, .45, o, 1.8, .045, .165);
    for (const y of [.63, .82]) part(mats.wood, 0, y, -.3 - (y - .5) * .22, 1.8, .13, .04, -.2);
    for (const s of [-1, 1]) {
      part(mats.ironDark, s * .74, .41, 0, .06, .05, .6); part(mats.ironDark, s * .74, .2, .22, .06, .42, .06); part(mats.ironDark, s * .74, .46, -.3, .06, .94, .05, -.2);
      part(mats.ironDark, s * .74, .64, .02, .07, .04, .58); part(mats.ironDark, s * .74, .54, .27, .05, .22, .05);
    }
  }
  // 小艇，停在別墅北面的石級旁
  {
    const ribs = 14, half = [], pos = [];
    for (let i = 0; i <= ribs; i++) { const t = -cos(i / ribs * PI), w = .62 * sqrt(max(0, 1 - abs(t) ** 1.8)); half.push([t * 1.75, w, .12 * t * t]); }
    for (let i = 0; i < ribs; i++) for (const s of [-1, 1]) for (const [w0, y0, w1, y1] of [[.55, 0, .92, .24], [.92, .24, 1, .46], [.93, .46, .6, .17], [1, .46, .93, .46], [.6, .17, 0, .17]]) {
      const P = (k, w, y) => [half[k][0], y + half[k][2], s * w * half[k][1]], A = P(i, w0, y0), B = P(i + 1, w0, y0), C = P(i + 1, w1, y1), E = P(i, w1, y1);
      pos.push(...(s > 0 ? [A, B, C, A, C, E] : [A, C, B, A, E, C]).flat());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.computeVertexNormals();
    const bx = mx - 3.9, bz = mz - 10.25;
    set.add(mats.wood, g, bx, LEVEL - .1, bz, 0, .22);
    for (const u of [-.75, .3]) set.add(mats.wood, new THREE.BoxGeometry(.24, .04, 1.02), bx + u * cos(.22), LEVEL + .16, bz - u * sin(.22), 0, .22);
    for (const s of [-1, 1]) set.add(mats.wood, new THREE.CylinderGeometry(.022, .022, 2.3, 5).rotateZ(PI / 2).translate(-.1, .32, s * .22), bx, LEVEL, bz, 0, .22 + s * .06);
  }

  // ---- 樹、灌木、花和草
  const belt = town.trees.filter(([x, z]) => abs(x) < 85 && z > poolN - 10 && z < poolS + 3);
  // 南北入口旁的樹移到通道外，再把太近的樹推開，樹幹至少相距約 2.6 公尺
  const oaks = belt.map(([x, z, r]) => ({ x, z, r }));
  const settle = o => {
    if (abs(o.x) < 13) o.x = sign(o.x) * 13;
    o.z = min(max(o.z, poolN + 1.4), poolS - 1.4);
    const edge = THREE.MathUtils.mapLinear(o.z, poolN, poolS, gNE[0], gSE[0]) - 1.5;
    o.x = sign(o.x) * min(abs(o.x), edge);
    if (o.z > north - 2 && o.z < -258) o.x = sign(o.x) * max(abs(o.x), abs(edgeX(sign(o.x), o.z)) + 4.6);
    else if (o.z <= north - 2) o.z = min(o.z, north - 4.4);
  };
  for (let k = 0; k < 60; k++) {
    for (let i = 0; i < oaks.length; i++) for (let j = 0; j < i; j++) {
      const a = oaks[i], b = oaks[j], dx = a.x - b.x, dz = a.z - b.z, d = hypot(dx, dz) || .01, push = (2.75 - d) / 2;
      if (push > 0) { a.x += dx / d * push; b.x -= dx / d * push; a.z += dz / d * push; b.z -= dz / d * push; }
    }
    oaks.forEach(settle);
  }
  oaks.filter((a, i) => oaks.slice(0, i).every(b => hypot(a.x - b.x, a.z - b.z) > 2.2)).forEach(o => plants.plant('oak', o.x, LAWN - .02, o.z, o.r * .46));
  for (const s of [-1, 1]) {
    for (let x = 13; x < 62; x += 2.1) {
      plants.plant('shrub', s * (x + spread(-.4, .4)), LAWN, north - 3.6 + spread(-.5, .5), spread(.62, .95));
      if (x < 60) plants.plant(random() < .14 ? 'broom' : 'shrub', s * (x + spread(-.4, .4)), LAWN, -257.4 + spread(-.6, .6), spread(.62, 1));
    }
    for (let z = -346; z < -260; z += 2.2) plants.plant(random() < .1 ? 'broom' : 'shrub', edgeX(s, z) + s * (3.4 + spread(-.4, .4)), LAWN, z, spread(.6, .95));
    // 草邊的花帶，兩端都離開長椅
    for (const [z, dir] of [[north - .85, 1], [south + .85, 1]]) for (let x = 11.5; x < 57; x += .72) {
      if (sin(x * .42 + s) < -.15) continue;
      const tone = Math.floor(abs(x * .42 + s) / (PI * 2) * 2 + (z < -300 ? 0 : 2)) % 5;
      plants.plant('flower', s * x, LAWN - .02, z + dir * spread(-.28, .28), spread(.85, 1.2), tone);
    }
    // 南面草地的圓形花壇
    for (const x of [19, 34, 49]) {
      const z = -264.2, rings = [[1.75, 14, (x + 3) % 5], [1.05, 8, (x + 1) % 5]];
      for (let k = 0; k < 14; k++) set.add(mats.trim, new THREE.ExtrudeGeometry(kerbShape(.2, .28), { depth:1.02, bevelEnabled:false }).translate(0, 0, -.51), s * x + 2.25 * cos(k * PI / 7), LAWN - .06, z + 2.25 * sin(k * PI / 7), 0, -k * PI / 7);
      for (const [r, n, tone] of rings) for (let k = 0; k < n; k++) plants.plant('flower', s * x + r * cos(k / n * PI * 2), LAWN, z + r * sin(k / n * PI * 2), 1.05, tone);
      plants.plant(x === 34 ? 'cypress' : 'broom', s * x, LAWN, z, x === 34 ? .8 : .66);
    }
  }
  // 小島
  const isleTrees = [[], [[-2.6, -1.9, 1.3], [-.4, -2.6, 1.55], [1.9, -1.7, 1.2], [.6, 2.2, 1.35], [4, 2, 1.05]], [[-6.6, -1.6, 1.15], [-1.2, -2.7, 1.5], [1.4, -2.9, 1.25], [3.9, 2.4, 1.4], [7.2, 2.1, 1.1]]];
  isles.forEach((isle, i) => {
    for (const [u, v, s] of isleTrees[i]) plants.plant('cypress', isle.x + u, ISLE - .03, isle.z + v, s);
    for (let k = 0; k < (i ? 13 : 26); k++) {
      const t = k * 2.4, r = i ? spread(.5, .84) : spread(.8, .87), x = isle.x + isle.a * r * cos(t), z = isle.z + isle.b * r * sin(t);
      if (i === 0 && (abs(x - mx) < 1.8 && z < mz || x > mx - mw / 2 - 3.6 && abs(x - mx) < 9 && abs(z - mz) < 5.9) || route.some((p, j) => j && nearLine(route[j - 1], p, x, z) < 1.9)) continue;
      const y = rise(within(isle, x, z)) - .05;
      if (k % 3) plants.plant('shrub', x, y, z, spread(.3, .55)); else for (let q = 0; q < 4; q++) plants.plant('flower', x + .5 * cos(q * 1.6), y, z + .5 * sin(q * 1.6), spread(.8, 1.1), (i + k) % 5);
    }
  });
  for (const [u, v, s] of [[-13.6, -2.6, 1.3], [-12.1, -3.5, 1.05], [-13.2, 2.5, 1.18], [11.8, 2.9, 1.0]]) plants.plant('cypress', mx + u, ISLE - .08, mz + v, s);
  // 草叢半徑 .62，含放大、葉尖和半塊緣石，草心至少退 1.1 公尺。
  for (const s of [-1, 1]) {
    for (let z = -347; z < -271; z += 1.05) plants.plant('tuft', edgeX(s, z) + s * spread(1.1, 2.4), LAWN - .01, z, spread(.8, 1.25), 0);
    for (let x = 10; x < 60; x += .8) for (const z of [north - spread(1.1, 2.4), south + spread(1.1, 3), south + spread(3, 12)]) plants.plant('tuft', s * x, LAWN - .01, z, spread(.8, 1.3), 0);
    for (let z = -270; z < -248; z += .8) plants.plant('tuft', s * (z > -252 ? 11.5 : SOUTH + 1.1 + spread(0, .8)), LAWN - .01, z, spread(.8, 1.2), 0);
  }
  for (const isle of isles) for (let k = 0; k < 46; k++) {
    const t = k * 2.4, r = sqrt((k + .5) / 46) * .9, x = isle.x + isle.a * r * cos(t), z = isle.z + isle.b * r * sin(t);
    if (isle.i === 0 && abs(x - mx) < 9.5 && abs(z - mz) < 6 || route.some((p, j) => j && nearLine(route[j - 1], p, x, z) < 1.5)) continue;
    plants.plant('tuft', x, rise(within(isle, x, z)) - .02, z, spread(.8, 1.2), 0);
  }
  const batch = plants.finish();

  // ---- 合併。遠級別墅最後加入，位於網格的末段，換上精細級時可略去
  const villa = farShape(await drafted).translate(mx, ISLE + .1, mz), villaSize = villa.attributes.position.count;
  set.add(P.base.paint, villa.clone(), 0, 0, 0);
  const solid = set.finish('garden-solid');
  const main = solid.children.find(m => m.material === P.base.paint), last = main.geometry.attributes.position.count - villaSize;
  await Promise.all(solid.children.map(mesh => { if ([ground, mats.paving].includes(mesh.material)) mesh.castShadow = false; return lean(mesh, { tag:mesh === main ? i => i >= last ? 2 : 0 : null }); }));
  const mansion = fineMansion(kit, main, mx, ISLE + .1, mz);
  group.add(solid, batch, mansion.group);

  // ---- 水面和倒影
  const box = new THREE.Box2().setFromPoints(shore.map(p => V2(...p))).expandByScalar(.3);
  const pool = createPool({ kit, box, still, shoreDistance(x, z) {
    let d = Infinity;
    for (let i = 0; i < shore.length; i++) d = min(d, nearLine(shore[i], shore[(i + 1) % shore.length], x, z));
    for (const isle of isles) d = min(d, (within(isle, x, z) - .97) * isle.b * 1.2);
    return d;
  } });
  group.add(pool.mesh);
  // 倒影合成一個網格。樹葉貼圖的左下角為白色，房屋取該處，等於沒有貼圖。
  const parts = [], paper = [.027, .975];
  const even = (g, name, value) => { const n = g.attributes.position.count, k = value.length, a = new Float32Array(n * k); for (let i = 0; i < a.length; i++) a[i] = value[i % k]; g.setAttribute(name, new THREE.BufferAttribute(a, k)); };
  villa.deleteAttribute('finish'); even(villa, 'uv', paper); parts.push(villa);
  for (const [x, z] of lamps) {
    const g = new THREE.BoxGeometry(.34, .36, .34).toNonIndexed().translate(x, WALK + 2.95, z);
    even(g, 'color', [.9, .85, .7]); even(g, 'glow', new THREE.Color('#ffb066').multiplyScalar(6).toArray()); even(g, 'uv', paper);
    parts.push(g);
  }
  const leaves = plants.proxy();
  for (const p of leaves.parts) { const g = p.toNonIndexed(); even(g, 'glow', [0, 0, 0]); parts.push(g); }
  const image = new THREE.MeshLambertMaterial({ map:leaves.map, vertexColors:true, side:THREE.DoubleSide, alphaTest:.42 });
  image.onBeforeCompile = shader => glowInto(shader, kit, 'vec3(lampNow)');
  pool.mirror.add(new THREE.Mesh(kit.mergeGeometries(parts), image));
  for (const s of [-1, 1]) kit.addLamp(mx, mz + s * (md / 2 + 1), { y:3.2, radius:15, color:'#ffb066', power:.9 });
  kit.addLamp(porch[0], mz, { y:3, radius:10, color:'#ffb066', power:.8 });

  const eye = new THREE.Vector3();
  return {
    group, solids:gardenSolids({ shore, isles, route, stairs, lamps, benches, oaks:plants.list, fence, town, DECK, ISLE, LAWN, aveN, FLARE, poolN, poolS }),
    update(dt, elapsed, camera) {
      if (!still) windClock.value = elapsed;
      plants.update(eye.set(camera.position.x - kit.TX, camera.position.y, camera.position.z - kit.TZ));
      pool.update(dt, camera);
      mansion.update(dt, elapsed, eye.x, eye.y, eye.z);
    },
    mansion,
  };
}

// 點到線段的距離
function nearLine(a, b, x, z) {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = max(0, min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
  return hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}

export default { name:'garden', group:'town', priority:3, visible:distance => distance < 1, space:'town', build };
