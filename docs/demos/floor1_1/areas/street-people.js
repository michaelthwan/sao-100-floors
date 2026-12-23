// 大路和廣場的人群。每種體型有四級精細度，全部收進一個 BatchedMesh，一次繪製並逐人剔除。
// 走路、呼吸、手勢和坐姿在頂點著色器計算。配色沿用共用模組 town-life。
import * as THREE from 'three';
import { DEFAULT_HAIR, DEFAULT_OUTFITS, hexToLinear } from '../../../shared/town-life/looks.js';

const { sin, cos, PI, hypot, max, min } = Math;
// 配色槽。0 至 4 隨人而變，其餘固定。
const SKIN = 0, TOP = 1, BOTTOM = 2, CLOAK = 3, HAIR = 4, LEATHER = 5, METAL = 6, LINEN = 7, EYE = 8, STRAW = 9;
// 部位。左為 x 正向，人面向 z 正向。
const BODY = 0, LEG = 1, ARM = 2, CAPE = 3, HEAD = 4, SKIRT = 5;
const SHOULDER = 1.41, HIP = .92;

function sculptor() {
  const xyz = [], look = [], index = [];
  const push = (x, y, z, slot, part, shade) => {
    // 頭部略為放大並貼近肩線，遠看才有動畫人物的比例
    if (part === HEAD || slot === HAIR) { x *= 1.12; z *= 1.12; y = y > 1.46 ? 1.46 + (y - 1.46) * 1.1 - .03 * min(1, (y - 1.46) / .06) : y; }
    xyz.push(x, y, z); look.push(slot, part, shade); return xyz.length / 3 - 1; };
  // 由上而下的環。每環為 [y, 半寬, 半深, x, z]。from、to 為角度範圍，0 在正面。
  function loft(slot, part, rings, sides, { from = 0, to = PI * 2, shade = 1, dark = 0 } = {}) {
    const whole = to - from > 6.28, columns = whole ? sides : sides + 1, start = xyz.length / 3;
    rings.forEach(([y, rx, rz, cx = 0, cz = 0], j) => {
      for (let i = 0; i < columns; i++) {
        const a = from + (to - from) * i / sides;
        push(cx + rx * sin(a), y, cz + rz * cos(a), slot, part, shade - dark * j / max(1, rings.length - 1));
      }
    });
    for (let j = 1; j < rings.length; j++) for (let i = 0; i < sides; i++) {
      const a = start + (j - 1) * columns + i, b = start + (j - 1) * columns + (i + 1) % columns, c = a + columns, d = b + columns;
      index.push(a, c, b, b, c, d);
    }
  }
  // 每欄下緣高度不同的殼，用於頭髮和兜帽。
  function shell(slot, columns, rows, crown, bottom, radius) {
    const start = xyz.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i < columns; i++) {
      const a = i / columns * PI * 2, y = crown + (bottom(a, i) - crown) * (j / rows) ** 1.25, [r, back] = radius(y, a, j / rows);
      push(r * .92 * sin(a), y, r * cos(a) - back, slot, y < 1.42 ? CAPE : HEAD, .82 + .26 * (1 - j / rows) + (i % 2 ? .07 : -.05));
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) {
      const a = start + j * columns + i, b = start + j * columns + (i + 1) % columns;
      index.push(a, a + columns, b, b, a + columns, b + columns);
    }
  }
  function slab(slot, part, x, y, z, w, h, d, roll = 0, shade = 1) {
    const g = new THREE.BoxGeometry(w, h, d).rotateZ(roll).translate(x, y, z), p = g.attributes.position, start = xyz.length / 3;
    for (let i = 0; i < p.count; i++) push(p.getX(i), p.getY(i), p.getZ(i), slot, part, shade);
    for (const i of g.index.array) index.push(start + i);
  }
  function face(slot, part, points, shade = 1) {
    const start = xyz.length / 3;
    for (const p of points) push(...p, slot, part, shade);
    for (let i = 2; i < points.length; i++) index.push(start, start + i - 1, start + i);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    g.setAttribute('look', new THREE.Float32BufferAttribute(look, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  }
  return { loft, shell, slab, face, finish };
}

// 體型。hem 為上衣或裙襬的高度，cape 為披風下緣。
const TYPES = [
  { name:'townsman', hem:.80, hair:'short' },
  { name:'swordsman', hem:.66, hair:'spiky', cape:.62, sword:true, guard:true },
  { name:'hooded', hem:.62, hair:'hood', cape:.22, wrap:true },
  { name:'townswoman', girl:true, hem:.10, hair:'bun', apron:true },
  { name:'fencer', girl:true, hem:.60, hair:'long', cape:.74, belt:true, plate:true, sword:true },
  { name:'merchant', hem:.58, hair:'hat', apron:true, stout:1.14 },
  { name:'wanderer', girl:true, hem:.52, hair:'tail', bag:true },
  { name:'knight', hem:.60, hair:'short', cape:.34, plate:true, guard:true },
];

function human(type, level) {
  const { loft, shell, slab, face, finish } = sculptor();
  const { girl, hem, hair, cape, stout = 1 } = type, L = (...n) => n[level];
  const keep = rings => rings.filter(r => (r[5] ?? 3) >= level).map(r => r.slice(0, 5));
  const w = (girl ? .87 : 1) * stout, longSkirt = hem < .3;
  // 腿和靴
  if (!longSkirt) for (const s of [1, -1]) {
    if (level === 3) { if (s > 0) loft(BOTTOM, BODY, [[.9, .13, .1], [0, .12, .1]], 3); continue; }
    loft(BOTTOM, LEG, keep([[hem < .7 ? .87 : .92, .068, .076, s * .08, 0], [.7, .078, .088, s * .09, 0, 0], [.48, .056, .064, s * .092, .004, 1], [L(.32, .3, 0), .052, L(.06, .06, .08), s * .092, 0]]), L(6, 4, 3), { dark:.12 });
    if (level < 2) loft(LEATHER, LEG, keep([[.38, .069, .074, s * .092, 0], [.13, .048, .06, s * .092, 0], [.07, .05, .1, s * .094, .045, 0], [0, .054, .125, s * .094, .055]]), L(7, 4), { dark:.2 });
  } else if (level < 2) for (const s of [1, -1]) loft(LEATHER, LEG, [[.14, .04, .05, s * .08, .01], [0, .045, .11, s * .08, .05]], 5);
  // 軀幹
  const chest = girl ? .125 : .118;
  if (level === 3) loft(TOP, BODY, [[1.5, .1, .06], [1.3, .24 * w, .12], [longSkirt ? .02 : hem, longSkirt ? .27 : .19 * w, .17]], 4, { dark:.1 });
  else {
    loft(TOP, BODY, keep([[1.485, .056, .05, 0, -.01, 2], [1.445, .148 * w, .076, 0, -.008], [1.38, .182 * w, .1, 0, -.004, 0], [1.29, .176 * w, chest, 0, girl ? .012 : .004, 1], [1.2, .155 * w, .108, 0, .004, 0], [1.05, girl ? .118 : .142 * w, girl ? .088 : .1 * stout], [.94, .15 * w, .112 * stout, 0, 0, 0]]), L(10, 6, 4));
    const skirt = longSkirt ? BOTTOM : TOP, flare = longSkirt ? .27 : (girl ? .235 : .19) * stout;
    loft(skirt, SKIRT, keep([[1.06, girl ? .121 : .147 * w, .104 * stout], [.86, .168 * w, .135 * stout, 0, 0, 1], [(hem + .86) / 2, (flare + .165) / 2 + .01, (flare + .13) / 2, 0, 0, 0], [hem, flare, flare * .84]]), L(12, 6, 4), { dark:.16 });
    if (level < 2) loft(LEATHER, BODY, [[1.065, girl ? .13 : .155 * w, .115 * stout], [1.0, girl ? .138 : .16 * w, .12 * stout]], L(10, 6));
    if (level === 0) slab(METAL, BODY, 0, 1.032, .122 * stout, .05, .05, .02);
  }
  // 手臂
  for (const s of [1, -1]) {
    const x = s * (.196 * w + .008);
    if (level === 3) continue;
    loft(TOP, ARM, keep([[1.462, .02, .025, x - s * .05, -.004, 0], [1.44, .046, .054, x - s * .012, -.002], [1.39, .054, .062, x + s * .002, 0, 0], [1.29, .05, .055, x + s * .012, 0, 0], [1.13, .041, .045, x + s * .018, 0, 1], [L(.93, .93, .82), .036, .04, x + s * .02, .004]]), L(6, 4, 3));
    if (level === 0) loft(LEATHER, ARM, [[.99, .043, .046, x + s * .02, .004], [.92, .041, .044, x + s * .02, .004]], 6);
    if (level < 2) loft(SKIN, ARM, keep([[.94, .026, .03, x + s * .02, .004], [.87, .022, .042, x + s * .02, .012, 0], [.79, .01, .02, x + s * .018, .014]]), L(5, 3));
    if (level === 0) face(SKIN, ARM, [[x, .9, .03], [x + s * .005, .84, .072], [x + s * .02, .85, .03]]);
    if (type.guard && level < 2) loft(METAL, ARM, keep([[1.485, .02, .03, x - s * .02, 0], [1.44, .075, .082, x + s * .004, 0], [1.34, .072, .078, x + s * .018, 0]]), L(7, 4));
  }
  // 頭、頸、臉
  if (level < 2) loft(SKIN, HEAD, [[1.56, .044, .046, 0, -.006], [1.44, .05, .05, 0, -.01]], L(7, 4), { shade:.86 });
  loft(SKIN, level === 3 ? BODY : HEAD, keep([[1.79, .02, .02, 0, 0], [1.75, .07, .078, 0, 0, 0], [1.68, .084, .094, 0, 0, 2], [1.615, .078, .09, 0, .004, 0], [1.565, .055, .07, 0, .016, 1], [1.525, .018, .026, 0, .045]]), L(10, 6, 4, 3));
  if (level === 0) {
    face(SKIN, HEAD, [[0, 1.655, .098], [-.012, 1.618, .1], [0, 1.62, .118], [.012, 1.618, .1]], .97);
    for (const s of [1, -1]) {
      face(LINEN, HEAD, [[s * .014, 1.628, .0935], [s * .052, 1.63, .079], [s * .05, 1.665, .079], [s * .016, 1.663, .0925]], 1.1);
      face(EYE, HEAD, [[s * .021, 1.628, .0935], [s * .042, 1.629, .0855], [s * .041, 1.667, .0855], [s * .022, 1.666, .0925]]);
      face(LINEN, HEAD, [[s * .034, 1.65, .0905], [s * .041, 1.65, .0875], [s * .041, 1.66, .0875], [s * .034, 1.66, .09]], 1.25);
      face(HAIR, HEAD, [[s * .014, 1.68, .0935], [s * .053, 1.678, .079], [s * .05, 1.685, .079], [s * .015, 1.687, .0925]], .7);
    }
    face(EYE, HEAD, [[-.014, 1.588, .092], [.014, 1.588, .092], [.01, 1.584, .092], [-.01, 1.584, .092]], 3);
  } else if (level === 1) for (const s of [1, -1]) face(EYE, HEAD, [[s * .018, 1.632, .101], [s * .044, 1.632, .096], [s * .044, 1.66, .097], [s * .018, 1.66, .102]], 1.6);
  // 頭髮、兜帽、帽
  const cols = L(14, 7, 5, 4), rows = L(5, 2, 2, 1), front = a => max(0, cos(a)), back = a => max(0, -cos(a));
  const skull = y => y > 1.68 ? .106 * Math.sqrt(max(.02, 1 - ((y - 1.68) / .137) ** 2)) : .106;
  const hood = hair === 'hood', long = { long:1.12, tail:1.5, bun:1.54, short:1.54, spiky:1.5, hat:1.56, hood:1.42 }[hair];
  shell(hood ? CLOAK : HAIR, cols, rows, hood ? 1.86 : hair === 'spiky' ? 1.84 : 1.815,
    (a, i) => front(a) > .55 ? (hood ? 1.735 : 1.7) - (level ? 0 : (i % 2) * (girl ? .03 : .018)) : back(a) > .1 ? long : hood ? 1.46 : girl ? 1.58 : 1.63,
    (y, a, t) => [(skull(y) + (hood ? .032 : hair === 'spiky' && level < 2 ? .004 + .03 * t * back(a) : .005)) * (y < 1.5 && !hood ? .92 : 1), y < 1.52 ? .035 : .004 + .012 * back(a)]);
  if (level < 2) {
    if (hair === 'tail') loft(HAIR, CAPE, keep([[1.74, .02, .02, 0, -.1], [1.7, .038, .045, 0, -.15, 0], [1.5, .042, .038, 0, -.165], [1.2, .012, .012, 0, -.135]]), L(6, 3), { dark:.15 });
    if (hair === 'bun') loft(HAIR, HEAD, keep([[1.79, .01, .01, 0, -.1], [1.76, .045, .042, 0, -.115], [1.69, .045, .042, 0, -.12, 0], [1.665, .01, .01, 0, -.11]]), L(7, 4));
  }
  if (hair === 'hat' && level < 3) {
    loft(STRAW, HEAD, keep([[1.86, .02, .02], [1.85, .075, .085, 0, 0, 0], [1.755, .1, .112], [1.74, .21, .22]]), L(14, 7, 5));
    if (level === 0) loft(LEATHER, HEAD, [[1.785, .099, .111], [1.755, .104, .116]], 14);
  }
  // 披風
  if (cape) {
    const open = type.wrap ? .42 : 1.5, foot = type.wrap ? .27 : .25;
    loft(CLOAK, level === 3 ? BODY : CAPE, keep([[1.475, .085, .078, 0, -.012, 1], [1.43, .19 * w, .11, 0, -.015], [1.2, .235, .16, 0, -.02, 0], [(cape + 1.2) / 2, .25, .185, 0, -.03, 1], [cape, foot, .21, 0, -.04]]), L(11, 6, 3, 2), { from:open, to:PI * 2 - open, dark:.22 });
    if (level === 0) for (const s of [1, -1]) slab(METAL, BODY, s * .085, 1.435, .085, .03, .03, .015);
  }
  // 隨身物
  if (type.plate && level < 2) loft(METAL, BODY, keep([[1.41, .11 * w, .098, 0, .004], [1.3, .165 * w, .137, 0, .008], [1.16, .148 * w, .118, 0, .008, 0], [1.1, .128 * w, .108]]), L(8, 4), { from:-1.45, to:1.45 });
  if (type.apron && level < 3) loft(LINEN, SKIRT, keep([[1.07, .125 * w, .122 * stout, 0, .004], [.84, .16 * w, .165 * stout, 0, .012, 1], [longSkirt ? .4 : .6, .185 * w, .225 * stout, 0, .012]]), L(5, 2, 1), { from:-.95, to:.95, dark:.08 });
  if (type.sword && level < 3) {
    if (girl) { slab(LEATHER, BODY, .2, .78, -.08, .035, .72, .05, .22); if (level < 2) slab(METAL, BODY, .118, 1.17, -.08, .1, .02, .035, .22); }
    else { slab(LEATHER, BODY, 0, 1.18, -.225, .07, .88, .03, .62); if (level < 2) { slab(METAL, BODY, -.258, 1.54, -.225, .2, .026, .045, .62); slab(LEATHER, BODY, -.32, 1.625, -.225, .026, .17, .026, .62); } }
  }
  if (type.bag && level < 3) { slab(LEATHER, BODY, -.19, .93, -.02, .1, .17, .2); if (level < 2) slab(LEATHER, BODY, 0, 1.24, .117, .035, .52, .015, -.62); }
  return finish();
}

const pose = `
  uniform highp sampler2D folk; uniform float beat, going;
  attribute vec3 look; varying vec3 vCloth;
  void bend(inout vec3 p,inout vec3 n,vec2 pivot,float a){
    float s=sin(a),c=cos(a); vec2 q=p.yz-pivot;
    p.yz=pivot+vec2(q.x*c+q.y*s,q.y*c-q.x*s); n.yz=vec2(n.y*c+n.z*s,n.z*c-n.y*s);
  }
  void tilt(inout vec3 p,inout vec3 n,vec2 pivot,float a){
    float s=sin(a),c=cos(a); vec2 q=p.xy-pivot;
    p.xy=pivot+vec2(q.x*c-q.y*s,q.x*s+q.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);
  }`;
const posing = `
  int who=int(getIndirectIndex(gl_DrawID));
  #define FOLK(k) texelFetch(folk,ivec2(k,who),0)
  vec4 top=FOLK(0), low=FOLK(1), mantle=FOLK(2), hairs=FOLK(3), skin=FOLK(4), arms=FOLK(5), more=FOLK(6);
  int slot=int(look.x+.5), part=int(look.y+.5);
  vCloth=(slot==0?skin.rgb:slot==1?top.rgb:slot==2?low.rgb:slot==3?mantle.rgb:slot==4?hairs.rgb:slot==5?vec3(.115,.058,.032)
    :slot==6?vec3(.50,.55,.62):slot==7?vec3(.80,.77,.70):slot==8?vec3(.030,.034,.055):vec3(.66,.47,.22))*look.z;
  vec3 posed=position, objectNormal=normal;
  float gait=low.w*going, pace=step(.01,gait), cyc=top.w+beat*gait, t=beat+top.w*7., sit=mantle.w, side=position.x>0.?1.:-1.;
  float swing=.50*sin(cyc)*pace, legL=mix(swing,1.50,sit), legR=mix(-swing,1.44,sit);
  float leg=side>0.?legL:legR, knee=mix(pace*(.14+.72*max(0.,side*cos(cyc))),1.5,sit);
  if(part==1){
    bend(posed,objectNormal,vec2(.48,0.),-knee*(1.-smoothstep(.40,.56,position.y)));
    bend(posed,objectNormal,vec2(.92,0.),leg*(1.-smoothstep(.86,.95,position.y)));
  }else if(part==5){
    float both=mix(legR,legL,smoothstep(-.13,.13,position.x));
    bend(posed,objectNormal,vec2(.94,0.),both*.80*(1.-smoothstep(.76,.98,position.y)));
  }else if(part==2){
    float talk=hairs.w*(1.-pace), wave=side>0.?sin(t*1.9):sin(t*1.55+2.);
    float up=(side>0.?arms.x:arms.z)-.62*side*swing+talk*.16*wave+.025*sin(t*1.1), fold=(side>0.?arms.y:arms.w)+.16+pace*.22+talk*.42*(.5+.5*wave);
    bend(posed,objectNormal,vec2(1.13,0.),fold*(1.-smoothstep(1.07,1.19,position.y)));
    bend(posed,objectNormal,vec2(1.41,0.),up);
    tilt(posed,objectNormal,vec2(side*.19,1.41),side*((side>0.?more.x:more.y)+.02));
  }else if(part==3){
    float drop=max(0.,1.42-position.y);
    posed.z-=drop*(.05+.13*pace+.045*sin(t*1.6+position.y*4.+position.x*3.));
    posed.x+=drop*.03*sin(t*1.2+position.y*5.);
  }else if(part==4){
    float turn=(skin.w+.30*sin(t*.37)*(1.-pace)+.16*sin(t*.9+1.))*smoothstep(1.46,1.56,position.y), s=sin(turn), c=cos(turn);
    posed.xz=vec2(posed.x*c+posed.z*s,posed.z*c-posed.x*s); objectNormal.xz=vec2(objectNormal.x*c+objectNormal.z*s,objectNormal.z*c-objectNormal.x*s);
  }
  if(part!=1){
    posed.z+=max(0.,posed.y-.95)*(more.z+.04*pace); posed.x+=(posed.y-.9)*.018*sin(t*.55)*(1.-pace);
    posed.y+=.004*sin(t*1.5)*step(1.1,position.y);
  }
  posed.y+=pace*.022*abs(cos(cyc))-sit*.44;`;

const linear = hex => hexToLinear(hex);
const BRIGHT = [['6C93BF', '4A5566'], ['BF6A5E', '5C4A42'], ['7DA97F', '6A5842'], ['EFEADD', '9A5450'], ['D6A763', '6B5F4E'], ['9A86B4', '4E5468'], ['82B5BA', 'D8CDB4'], ['E0A9A4', '80626B'], ['F0ECE2', '5A739B']];
const OUTFITS = [...DEFAULT_OUTFITS, ...BRIGHT].map(p => p.map(linear));
const HAIRS = [...DEFAULT_HAIR, 'C9A25A', 'D8C08A', '5A4A3E', '4E637A', 'A86B4A', '7A5A40', '4A3A30'].map(linear);
const CLOAKS = ['54749E', '9C5250', '6A8A6C', '6E6880', 'BE9C63', 'DDD8CA', '5C8092', '866650', '8A9099'].map(linear);
const SKINS = ['FBE0CB', 'F8D9C1', 'F4CFB2', 'F6D6BE', 'E6B994', 'C08E6C'].map(linear);

// 太陽方向決定腳下影子的方向和長度。
export function buildPeople(kit, taken) {
  const { randomizer, aim } = kit, random = randomizer(1201), spread = (a, b) => a + (b - a) * random(), pick = list => list[random() * list.length | 0];
  const { R, plazaR, poolN, poolS } = kit, folk = [];
  const seats = taken.filter(t => t.seat), solid = taken.filter(t => !t.seat);
  // ---- 走路路線。同一圈的人速度相同，圈與圈不相交，所以不會互相穿過。
  const loops = [];
  const lane = (a, z0, z1, n, way) => loops.push({ a, z0, z1, n, way, speed:spread(.95, 1.3) });
  [[.9, -R + 20, poolN - 4, 7, 1], [2.25, -R + 26, poolN - 6, 10, -1], [3.45, -R + 22, poolN - 5, 7, 1]].forEach(l => lane(...l));
  [[1, poolS + 6, -100, 8, -1], [2.7, poolS + 8, -92, 12, 1], [4.3, poolS + 7, -96, 12, -1], [5.8, poolS + 10, -99, 7, 1]].forEach(l => lane(...l));
  const rings = [23, 35, 47, 59, 71];
  rings.forEach((r, i) => loops.push({ r, n:[6, 8, 10, 11, 12][i], way:i % 2 ? 1 : -1, speed:spread(.9, 1.25) }));
  function along(loop, s, off, out) {
    if (loop.r) { const a = s / loop.r * loop.way, r = loop.r + off + 1.6 * sin(a * 3 + loop.r); out.set(r * sin(a), 0, -r * cos(a)); out.w = PI / 2 * loop.way - a; return out; }
    const { a, z0, z1, way } = loop, run = z1 - z0 - 2 * a, arc = PI * a, total = 2 * (run + arc);
    let d = ((s * way) % total + total) % total, x, z, dir;
    const r = a + off;
    if (d < run) { x = r; z = z0 + a + d; dir = 0; }
    else if ((d -= run) < arc) { const k = d / a; x = r * cos(k); z = z1 - a + r * sin(k); dir = -k; }
    else if ((d -= arc) < run) { x = -r; z = z1 - a - d; dir = PI; }
    else { const k = (d - run) / a; x = -r * cos(k); z = z0 + a - r * sin(k); dir = PI - k; }
    out.set(x, 0, z); out.w = dir + (way < 0 ? PI : 0);
    return out;
  }
  for (const loop of loops) {
    const length = loop.r ? PI * 2 * loop.r : 2 * (loop.z1 - loop.z0 - 2 * loop.a + PI * loop.a);
    let left = loop.n, i = 0;
    const slots = Math.ceil(loop.n * .72);
    while (left > 0) {
      const s = length * (i++ + spread(.1, .7)) / slots, pair = left > 1 && random() < .42;
      for (const off of pair ? [.36, -.36] : [spread(-.12, .12)]) { folk.push({ loop, s, off, speed:loop.speed }); left--; }
    }
  }
  // ---- 站立的人。三兩成群，避開路線、設施和截圖起點。
  const still = [], open = [[0, -470], [0, -472], [5, -420], [-7, -250], [0, -120], [8, -74], [8, -60], [40, 40], [30, -74]];
  const clear = (x, z, gap) => still.every(p => hypot(p.x - x, p.z - z) > gap) && solid.every(p => hypot(p.x - x, p.z - z) > p.r + .3)
    && open.every(p => hypot(p[0] - x, p[1] - z) > 3.4);
  function gather(want, place) {
    for (let tries = 0; want > 0 && tries < 6000; tries++) {
      const [x, z] = place(), n = min(want, random() < .24 ? 1 : random() < .6 ? 2 : random() < .7 ? 3 : 4), r = n === 1 ? 0 : .42 + n * .1, base = spread(0, 7);
      const spots = Array.from({ length:n }, (_, i) => { const a = base + i / n * PI * 2 + spread(-.25, .25); return { x:x + r * cos(a), z:z + r * sin(a), turn:n === 1 ? spread(-PI, PI) : Math.atan2(-cos(a), -sin(a)) + spread(-.25, .25), talk:n > 1 && random() < .5 ? spread(.5, 1) : 0 }; });
      if (!spots.every(p => clear(p.x, p.z, 1.5) && place.ok(p.x, p.z))) continue;
      still.push(...spots); want -= n;
    }
  }
  const zone = (make, ok) => Object.assign(make, { ok });
  for (const s of seats) if (random() < s.chance) still.push({ x:s.x, z:s.z, turn:s.turn, sit:1, y:s.y ?? 0 });
  for (const t of solid) if (t.host) still.push({ x:t.host[0], z:t.host[1], turn:t.turn, talk:.5, type:5 }, ...(random() < .85 ? [{ x:t.guest[0], z:t.guest[1], turn:t.turn + PI + spread(-.3, .3), talk:random() < .5 ? .6 : 0 }] : []));
  const total = 380, avenue = still.length;
  const gap = (-R + 16) + (poolN + R - 22) / 7 - 2;
  gather(max(6, 26 - avenue / 3 | 0), zone(() => [pick([1, -1]) * spread(4.7, 8), gap + (poolN + R - 22) / 7 * (random() * 7 - 1 | 0) + spread(-1.3, 1.3)], (x, z) => { const p = (poolN + R - 22) / 7, k = ((z - gap) % p + p * 1.5) % p - p / 2; return Math.abs(x) > 4.5 && Math.abs(x) < 9.6 && Math.abs(k) < 1.8; }));
  gather(30, zone(() => [pick([1, -1]) * spread(7, 10), spread(poolS + 4, -100)], x => Math.abs(x) > 6.8 && Math.abs(x) < 10));
  gather(total - folk.length - still.length, zone(() => { const a = spread(0, PI * 2), r = 15 + 62 * Math.sqrt(random()); return [r * cos(a), r * sin(a)]; }, (x, z) => { const r = hypot(x, z); return r > 14.5 && r < 77.5 && rings.every(k => Math.abs(r - k) > 2.7); }));
  folk.push(...still);

  // ---- 每人的外觀，存在一張浮點貼圖
  const data = new Float32Array(folk.length * 28), poses = [[.05, .1, .05, .1], [.05, .1, .35, 1.65], [.42, 1.75, .42, 1.75], [-.25, .55, -.25, .55], [.1, .2, .55, 1.3]];
  folk.forEach((p, i) => {
    p.type ??= p.sit ? pick([0, 0, 6]) : p.loop ? pick([0, 1, 1, 2, 3, 4, 4, 6, 6, 7]) : pick([0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 6, 6, 7]);
    const girl = TYPES[p.type].girl, [a, b] = pick(OUTFITS), hold = p.loop ? poses[0] : p.sit ? [.55, .75, .55, .75] : pick(poses), out = hold === poses[2] ? -.32 : hold === poses[3] ? .3 : 0;
    p.size = (girl ? spread(1.52, 1.68) : spread(1.62, 1.83)) / 1.82; p.wide = spread(.95, 1.06);
    const speed = p.loop ? PI * 2 * p.speed / 1.42 : 0;
    data.set([...a, spread(0, PI * 2), ...b, speed, ...pick(CLOAKS), p.sit ?? 0, ...pick(HAIRS), p.talk ?? 0, ...pick(SKINS), p.loop ? 0 : spread(-.3, .3), ...hold, out + spread(0, .05), out + spread(0, .05), p.sit ? .08 : spread(-.02, .03), 0], i * 28);
  });
  const texture = new THREE.DataTexture(data, 7, folk.length, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  const uniforms = { folk:{ value:texture }, beat:{ value:0 }, going:{ value:1 } };
  const material = new THREE.MeshStandardMaterial({ roughness:.82, side:THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + pose)
      .replace('#include <beginnormal_vertex>', posing).replace('#include <begin_vertex>', 'vec3 transformed=posed;');
    shader.fragmentShader = 'varying vec3 vCloth;\n' + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vCloth;');
  };
  const shapes = TYPES.map(t => [0, 1, 2, 3].map(l => human(t, l))), all = shapes.flat();
  const mesh = new THREE.BatchedMesh(folk.length, all.reduce((n, g) => n + g.attributes.position.count, 0), all.reduce((n, g) => n + g.index.count, 0), material);
  mesh.name = 'street-people'; mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  const ids = shapes.map(list => list.map(g => mesh.addGeometry(g)));

  // ---- 腳下的影子。陰影貼圖不會每幀重算，走動的人改用貼地的影形。
  const flat = Math.hypot(aim.x, aim.z), stretch = flat / aim.y, bearing = Math.atan2(-aim.x, -aim.z);
  const shade = new THREE.MeshLambertMaterial({ color:'#fff', transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 });
  shade.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vAt;varying float vSit;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=vec2(position.x,position.z);vSit=0.;');
    // 已在建築陰影內的地面沒有直射光，影形自動消失。
    shader.fragmentShader = 'varying vec2 vAt;varying float vSit;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
      float soft=.05+.10*vAt.y, u=abs(vAt.x), v=vAt.y;
      float legs=(1.-smoothstep(.13-soft*.5,.13+soft,u))*smoothstep(-.06,.03,v)*(1.-smoothstep(.45,.62,v));
      float body=1.-smoothstep(.75,1.25,length(vec2(u/.235,(v-.65)/.26)));
      float head=1.-smoothstep(.7,1.35,length(vec2(u/.115,(v-.905)/.09)));
      float shape=max(max(legs,body),head)+.5*(1.-smoothstep(.1,.32,length(vec2(u,v*1.8))));
      float lit=clamp(reflectedLight.directDiffuse.g*1.6,0.,1.);
      outgoingLight=vec3(.075,.085,.13); diffuseColor.a=min(shape,1.)*.50*lit;
      #include <opaque_fragment>`);
  };
  const plate = new THREE.PlaneGeometry(1.1, 1.25).rotateX(-PI / 2).translate(0, 0, .5);
  const shadows = new THREE.InstancedMesh(plate, shade, folk.length);
  shadows.name = 'street-people-shade'; shadows.receiveShadow = true; shadows.frustumCulled = false; shadows.renderOrder = 2;

  const matrix = new THREE.Matrix4(), spin = new THREE.Quaternion(), slant = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, bearing);
  const place = new THREE.Vector3(), scale = new THREE.Vector3(), spot = new THREE.Vector4();
  function put(p, i) {
    mesh.setMatrixAt(i, matrix.compose(place.set(p.x, .02 + (p.y ?? 0), p.z), spin.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.turn), scale.set(p.size * p.wide, p.size, p.size * p.wide)));
    const tall = p.size * 1.8 * stretch * (p.sit ? .72 : 1);
    shadows.setMatrixAt(i, matrix.compose(place.set(p.x, .045, p.z), slant, scale.set(1, 1, tall)));
  }
  folk.forEach((p, i) => { if (p.loop) { along(p.loop, p.s, p.off, spot); p.x = spot.x; p.z = spot.z; p.turn = spot.w; } mesh.addInstance(ids[p.type][3]); p.level = 3; put(p, i); });

  // 等級按距離排序決定，並限制各級人數，保住三角形預算。
  const reach = [13, 40, 120], cap = kit.phone ? [4, 26, 130] : [6, 25, 160], order = folk.map((_, i) => i), far = new Float32Array(folk.length);
  let wait = 0, clock = 0;
  function sort(x, y, z) {
    folk.forEach((p, i) => { far[i] = hypot(p.x - x, y - 1, p.z - z) - (p.level === 3 ? 0 : 1.2); });
    order.sort((a, b) => far[a] - far[b]);
    let used = 0, level = 0;
    for (const i of order) {
      while (level < 3 && (far[i] > reach[level] || used >= cap[level])) { level++; used = 0; }
      used++;
      if (folk[i].level !== level) { folk[i].level = level; mesh.setGeometryIdAt(i, ids[folk[i].type][level]); }
    }
  }
  return {
    parts:[mesh, shadows], count:folk.length, folk,
    update(dt, x, y, z, still) {
      uniforms.going.value = still ? 0 : 1;
      if (!still) { clock += dt; uniforms.beat.value = clock; }
      folk.forEach((p, i) => {
        if (!p.loop || still) return;
        along(p.loop, p.s + clock * p.speed, p.off, spot);
        // 走近鏡頭的人稍為繞開
        const dx = spot.x - x, dz = spot.z - z, d = hypot(dx, dz);
        if (y < 3 && d < 1.7) { const k = (1.7 - d) * .8 / (d || 1); spot.x += dx * k; spot.z += dz * k; }
        p.x = spot.x; p.z = spot.z; p.turn = spot.w;
        put(p, i);
      });
      if (!still) shadows.instanceMatrix.needsUpdate = true;
      if ((wait -= dt) < 0 || hypot(x - sort.x, z - sort.z) > 3) { wait = .4; sort(x, y, z); sort.x = x; sort.z = z; }
      shadows.visible = y < 260;
    },
  };
}
