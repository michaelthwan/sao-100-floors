// 地壘的岩體：崖面、崖腳碎石坡、頂部、天然拱、石柱和落石。
// 頂點屬性 info = [遮蔽, 岩層比例（-1 崖腳坡、-2 頂部草地）, 色調, 沿崖面的公尺數]
import * as THREE from 'three';
import { LAYERS, ZC, MOUTH, smooth, noise } from './cliffs-plan.js?v=5';

const { sin, cos, PI, min, max, abs, hypot, floor, round } = Math;

// 由函式取樣的格面。cols、rows 為參數，頭尾兩欄只用來算法線，輸出時改為向岩內的裙邊，遮住不同級的接縫
function sheet(cols, rows, at, skirt) {
  const w = cols.length, h = rows.length, pos = new Float32Array(w * h * 3), nor = new Float32Array(w * h * 3), info = new Float32Array(w * h * 4), index = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const v = at(cols[i], rows[j], j), o = (i * h + j) * 3; pos.set(v[0], o); info.set(v[1], o / 3 * 4); }
  const tri = (p, q, r) => { a.fromArray(pos, p * 3); b.fromArray(pos, q * 3).sub(a); c.fromArray(pos, r * 3).sub(a); b.cross(c); for (const k of [p, q, r]) { nor[k * 3] += b.x; nor[k * 3 + 1] += b.y; nor[k * 3 + 2] += b.z; } };
  for (let i = 1; i < w; i++) for (let j = 1; j < h; j++) { const p = (i - 1) * h + j - 1, q = i * h + j - 1; tri(p, q, q + 1); tri(p, q + 1, p + 1); index.push(p, q, q + 1, p, q + 1, p + 1); }
  for (let k = 0; k < w * h; k++) { a.fromArray(nor, k * 3).normalize().toArray(nor, k * 3); }
  if (skirt) for (const [e, i] of [[0, 1], [w - 1, w - 2]]) { const n = skirt(cols[i]); for (let j = 0; j < h; j++) { const o = (e * h + j) * 3, p = (i * h + j) * 3; for (let k = 0; k < 3; k++) { pos[o + k] = pos[p + k] - n[k] * 2.2; nor[o + k] = nor[p + k]; } for (let k = 0; k < 4; k++) info[o / 3 * 4 + k] = info[p / 3 * 4 + k]; } }
  return { pos, nor, info, index };
}
export function join(parts) {
  const n = parts.reduce((m, p) => m + p.pos.length, 0), g = new THREE.BufferGeometry(), index = []; let at = 0;
  const pos = new Float32Array(n), nor = new Float32Array(n), info = new Float32Array(n / 3 * 4);
  for (const p of parts) { pos.set(p.pos, at); nor.set(p.nor, at); info.set(p.info, at / 3 * 4); const b = at / 3; for (const i of p.index) index.push(i + b); at += p.pos.length; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('info', new THREE.BufferAttribute(info, 4)); g.setIndex(index);
  return g;
}

// 崖面的列：[岩層, 層內比例]。每級都由下到上；粗的一級只取硬岩的上下緣
const ROWS = [
  LAYERS.flatMap(([a, b, hard], k) => (hard ? b - a > .15 ? [0, .12, .3, .5, .7, .88, 1] : [0, .15, .5, .85, 1] : [0, .5, 1]).map(f => [k, f])),
  LAYERS.flatMap(([, , hard], k) => (hard ? [0, .5, 1] : [.5]).map(f => [k, f])),
  [[0, 0], [2, 0], [2, 1], [4, .1], [4, 1], [6, .1], [8, 0], [8, 1]],
  [[0, 0], [4, 0], [4, 1], [8, 1]],
];
const CREST = [[[.5, .15], [-1.2, .75], [-4, .6], [-10, .2], [-26, -.5]], [[-1, .7], [-10, .2], [-26, -.5]], [[-26, -.5]], [[-26, -.5]]];
const FOOT = [[-.12, 0, .2, .4, .55, .7, .85, 1], [-.12, .5, 1], [-.12, 1], null];

export function buildFaces(kit, P) {
  const chunks = [];
  for (const o of P.loops) {
    // 三級的欄：0 最密
    let run = [], length = 0; const packs = [];
    for (const b of o.buts) { run.push(b); length += b.b - b.a; if (length > 42) { packs.push(run); run = []; length = 0; } }
    if (run.length) packs.at(-1).push(...run);
    const cols = packs.map(list => [0, 1, 2, 3].map(level => {
      const out = [list[0].a];
      for (const b of list) {
        const w = b.b - b.a;
        if (level === 0) { const n = max(2, round((w - 2.2) / 1.7)); out.push(b.a + .45); for (let i = 0; i <= n; i++) out.push(b.a + 1.1 + (w - 2.2) * i / n); out.push(b.b - .45); }
        else if (level === 1) out.push(b.a + 1.2, ...(w > 11 ? [b.a + w * .36, b.a + w * .68] : [b.a + w / 2]), b.b - 1.2);
        else if (level === 2 || list.indexOf(b) % 2 === 0) out.push(b.a + w / 2);
        if (level < 2 || b === list.at(-1)) out.push(b.b);
      }
      return out;
    }));
    packs.forEach((list, m) => {
      const levels = [0, 1, 2, 3].map(level => {
        const own = cols[m][level], prev = cols[(m + packs.length - 1) % packs.length][level], next = cols[(m + 1) % packs.length][level], use = [prev.at(-2), ...own, next[1]];
        const memo = new Map(), col = s => { if (!memo.has(s)) memo.set(s, P.column(o, s)); return memo.get(s); };
        const rows = [...ROWS[level].map(([k, f]) => ['face', k, f]), ...CREST[level].map(([d, y]) => ['top', d, y])];
        const at = (s, [kind, k, f]) => {
          const c = col(s);
          if (kind === 'top') {
            const d = P.out(c, 8, 1), e = d + k, x = c.x + c.nx * e, z = c.z + c.nz * e, t = smooth(0, -9, k), y = P.high(c, 1) * (1 - t) + P.top(x, z) * t + f;
            return [[x, y, z], [1, -2, c.b.tone, s]];
          }
          const v = P.spot(c, k, f), [a, b, hard] = LAYERS[k], F = a + (b - a) * f;
          // 遮蔽：裂隙、軟岩槽、挑出的上層之下、崖腳
          const above = k < 8 ? P.out(c, k + 1, .2) - P.out(c, k, .5) : 0, side = c.b.out * (k < c.b.top ? 1 : .1);
          let ao = 1 - .45 * c.crack - (hard ? 0 : .34) - .3 * smooth(.2, 2.5, above) * f - .22 * (1 - smooth(0, .18, F)) + .03 * side;
          if (hard && f < .15 && k) ao -= .12;
          return [v, [min(1, max(.25, ao)), F, c.b.tone, s]];
        };
        const parts = [sheet(use, rows, at, s => { const c = col(s); return [c.nx, 0, c.nz]; })];
        // 碎石坡
        if (FOOT[level] && list.some(b => P.talus(col(b.a))[0] > .5 || P.talus(col((b.a + b.b) / 2))[0] > .5)) parts.push(sheet(use, FOOT[level], (s, r) => {
          const c = col(s), [h, run] = P.talus(c), d = P.APRON - 5 + (run + 5) * (1 - r), x = c.x + c.nx * d, z = c.z + c.nz * d;
          const y = P.ground(x, z) + (h < .5 ? -.8 : h * (max(0, r) ** 1.35) + (r < 0 ? -.7 : .16 * (noise(s / 2.1, r * 7) - .5)));
          return [[x, y, z], [1 - .45 * smooth(.6, 1, r), -1, noise(s / 9, r * 2 + 4), s]];
        }, s => { const c = col(s); return [c.nx, 0, c.nz]; }));
        return join(parts);
      });
      const mid = P.line(o, (list[0].a + list.at(-1).b) / 2);
      chunks.push({ x:mid[0], z:mid[1], y:25, r:24, levels, far:[105, 380, 760, 1e9] });
    });
  }
  return chunks;
}

// 頂部草地
export function buildTops(kit, P) {
  const chunks = [], T = 96;
  for (let x0 = -1488; x0 < 1488; x0 += T) for (let z0 = ZC - 96; z0 < ZC + 96; z0 += T) {
    const levels = [8, 16].map(step => {
      const n = T / step, pos = [], nor = [], info = [], index = [], ids = new Map();
      const id = (i, j) => {
        const k = i * 100 + j; if (ids.has(k)) return ids.get(k);
        const x = x0 + i * step, z = z0 + j * step, e = 2, h = P.top(x, z);
        const v = new THREE.Vector3(P.top(x - e, z) - P.top(x + e, z), 2 * e, P.top(x, z - e) - P.top(x, z + e)).normalize();
        pos.push(x, h - .25, z); nor.push(v.x, v.y, v.z); info.push(1, -2, noise(x / 20, z / 20), x); ids.set(k, pos.length / 3 - 1); return pos.length / 3 - 1;
      };
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = x0 + i * step, z = z0 + j * step;
        if ([[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => P.depth(x + a * step, z + b * step) < 9)) continue;
        const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1); index.push(a, d, c, a, c, b);
      }
      return index.length ? join([{ pos, nor, info, index }]) : null;
    });
    if (levels[0]) chunks.push({ x:x0 + T / 2, z:z0 + T / 2, y:50, r:T * .6, levels:levels[1] ? levels : [levels[0]], far:levels[1] ? [260, 1e9] : [420] });
  }
  return chunks;
}

// 天然拱：由西壁跨到東壁。path 傳回中心，斷面為不規則的扁圓，表面沿用岩層
export const ARCH = { z:-309, y:27, rise:6.5 };
export function buildArch(P) {
  const cx = P.main(ARCH.z), L = P.half(ARCH.z, -1) + 9, make = (n, m) => {
    const cols = Array.from({ length:n + 1 }, (_, i) => -1 + 2 * i / n), rows = Array.from({ length:m + 1 }, (_, i) => i / m);
    return sheet(cols, rows, (u, r) => {
      const a = r * PI * 2, end = abs(u) ** 2.6, k = r % 1, up = sin(a), side = cos(a), rough = 1 + .22 * (noise(u * 7 + 30, 3 * side + 9) - .5) + .16 * (noise(u * 17, 5 * up + 4) - .5);
      const thick = (up > 0 ? 4.4 + 3 * end : 3.2 + 11 * end) * rough, wide = (5.6 + 6 * end) * rough;
      // 斷面偏方，像未倒下的岩層
      const sq = v => Math.sign(v) * abs(v) ** .62, y = ARCH.y + ARCH.rise * (1 - u * u) + sq(up) * thick + 1.6 * u + 1.8 * (noise(u * 5 + 3, 7) - .5);
      const step = up < .75 ? .55 * (sin(y * 1.9) > .2 ? 1 : -.4) : 0;
      return [[cx + u * L, y, ARCH.z + sq(side) * (wide + step) + 3 * u * u * u], [up < -.3 ? .52 : up > .6 ? 1 : .82, up > .8 ? -2 : Math.min(.53, Math.max(.31, .31 + (y - 20) / 75)), .7 + 3, side > 0 ? u * L : u * L + 60]];
    });
  };
  return { x:cx, z:ARCH.z, y:ARCH.y, r:16, levels:[join([make(26, 20)]), join([make(10, 9)])], far:[150, 1e9], solids:Array.from({ length:12 }, (_, i) => { const u = (i + .5) / 6 - 1, m = ARCH.y + ARCH.rise * (1 - u * u) + 1.6 * u; return { kind:'box', x:cx + u * L, z:ARCH.z + 3 * u * u * u, w:L / 6 + .1, d:9.5, turn:0, y0:m - 3, y1:m + 4.3 }; }) };
}

// 獨立石柱，上粗下細，頂上有草
export const TOWERS = [[30, -183, 5.2, 31, .4], [18, -196, 4, 21, 2.1], [141, -407, 5.6, 34, 4.4], [-610, -191, 4.4, 24, 1.7], [-60, -412, 5, 29, 3.2], [402, -186, 5.4, 33, 5.1], [416, -193, 3.6, 18, .9]];
export function buildTowers(P) {
  return TOWERS.map(([x, z, r, h, seed]) => {
    const g = P.ground(x, z), make = (n, rows) => sheet(Array.from({ length:n + 1 }, (_, i) => i / n), rows, (u, f) => {
      const a = -u * PI * 2 + seed, ca = cos(a), sa = sin(a), cap = f > 1, F = min(1, f), soft = LAYERS.find(l => F < l[1] && F >= l[0])?.[2] === 0;
      let w = r * (1.18 - .5 * smooth(0, .35, F) + .5 * smooth(.42, .86, F) - .28 * smooth(.9, 1, F)) * (soft ? .80 : 1) * (1 + .34 * (noise(ca * 1.7 + seed * 7 + 9, sa * 1.7 + 9 + F * 2) - .5) + .2 * (noise(ca * 4 + 20, sa * 4 + 20 + F * 6 + seed) - .5));
      if (cap) w *= 2 - f;
      return [[x + ca * w + 1.6 * sin(F * 2.4 + seed) * F, g - .8 + F * h + (cap ? (f - 1) * 1.1 : 0), z + sa * w + 1.2 * cos(F * 2 + seed) * F], [soft ? .6 : F < .12 ? .7 : .95, cap ? -2 : F, noise(seed * 9, 1), abs(u - .5) * 2 * PI * r]];
    });
    const fine = [...LAYERS.flatMap(([a, b, k]) => k ? [a + .001, (a + b) / 2, b - .001] : [a + .012, b - .012]), 1.35, 1.7, 2], far = [0, .2, .38, .6, .86, .999, 1.4, 2];
    return { x, z, y:g + h / 2, r:h / 2, levels:[join([make(20, fine)]), join([make(7, far)])], far:[130, 1e9], solid:{ r:r * .98, y0:g - 1, y1:g + h } };
  });
}

// 落石：切角的岩塊
export function boulderShapes() {
  return [0, 1, 2].map(form => [2, 0].map(detail => {
    const raw = new THREE.IcosahedronGeometry(1, detail).attributes.position, p = new THREE.Vector3(), planes = Array.from({ length:8 }, (_, i) => { const y = 1 - 2 * (i + .5) / 8, a = i * 2.4 + form * 1.7, l = Math.sqrt(1 - y * y); return [new THREE.Vector3(l * cos(a), y, l * sin(a)), .62 + .2 * abs(sin(i * 4.7 + form * 3))]; });
    const pos = [], nor = [], info = [], index = [], size = [[1.2, .8, .95], [.95, 1.1, 1], [1.35, .6, 1.05]][form], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < raw.count; i++) {
      p.fromBufferAttribute(raw, i).normalize(); let k = 1; for (const [d, far] of planes) { const e = d.dot(p); if (e > .01) k = min(k, far / e); }
      p.multiplyScalar(k); pos.push(p.x * size[0], p.y * size[1] + .3, p.z * size[2]); info.push(.5 + .5 * smooth(-.3, .5, p.y), .08 + .05 * form + .05 * p.y, form * .4, (p.x + p.z) * 1.4 + form * 7); index.push(i);
    }
    for (let i = 0; i < pos.length; i += 9) { a.fromArray(pos, i); b.fromArray(pos, i + 3).sub(a); c.fromArray(pos, i + 6).sub(a); b.cross(c).normalize(); for (let k = 0; k < 3; k++) nor.push(b.x, b.y, b.z); }
    return join([{ pos, nor, info, index }]);
  }));
}

// 岩面的裂縫和凹凸。外緣的岩壁（rim-body.js）也用這一段
export const RELIEF = `
      // 近看的岩面用算式產生，不放大貼圖，才不會出現像素格。傳回 (值, 斜率)
      vec2 cliffHash(ivec2 p){ uint h=uint(p.x)*374761393u^uint(p.y)*668265263u; h=(h^(h>>13u))*1274126177u; h^=h>>16u; float a=float(h&65535u)*(6.2831853/65536.); return vec2(cos(a),sin(a)); }
      vec3 cliffNoise(vec2 p){
        ivec2 i=ivec2(floor(p)); vec2 f=fract(p), u=f*f*f*(f*(f*6.-15.)+10.), du=30.*f*f*(f*(f-2.)+1.);
        vec2 ga=cliffHash(i), gb=cliffHash(i+ivec2(1,0)), gc=cliffHash(i+ivec2(0,1)), gd=cliffHash(i+ivec2(1,1));
        float va=dot(ga,f), vb=dot(gb,f-vec2(1.,0.)), vc=dot(gc,f-vec2(0.,1.)), vd=dot(gd,f-vec2(1.));
        return vec3(va+u.x*(vb-va)+u.y*(vc-va)+u.x*u.y*(va-vb-vc+vd), ga+u.x*(gb-ga)+u.y*(gc-ga)+u.x*u.y*(ga-gb-gc+gd)+du*(u.yx*(va-vb-vc+vd)+vec2(vb,vc)-va));
      }
      // 一級：size 為兩個方向的尺寸（公尺），high 為高度。小於兩個像素便淡出
      vec3 cliffStep(vec2 q,vec2 size,float turn,float high,float px){ float c=cos(turn), s=sin(turn); vec2 p=vec2(c*q.x-s*q.y,s*q.x+c*q.y)/size; vec3 n=cliffNoise(p); vec2 g=n.yz/size; return vec3(n.x,vec2(c*g.x+s*g.y,-s*g.x+c*g.y))*high*(1.-smoothstep(.12,.45,px/min(size.x,size.y))); }
      // 裂縫：雜訊過零處
      vec3 cliffSeam(vec2 q,vec2 size,float width,float deep){ vec3 n=cliffNoise(q/size); float w=width/min(size.x,size.y)*1.6, k=clamp(abs(n.x)/w,0.,1.); return vec3((k*k*(3.-2.*k)-1.)*deep,k<1.?6.*k*(1.-k)*sign(n.x)/w*n.yz/size*deep:vec2(0.)); }
      vec3 cliffRelief(vec2 q,float px){
        vec3 h=cliffStep(q,vec2(3.1,1.7),.2,.26,px)+cliffStep(q+7.3,vec2(1.15,.62),-.3,.115,px)+cliffStep(q+3.1,vec2(.44,.29),.5,.045,px)+cliffStep(q+1.7,vec2(.17,.13),-.7,.017,px)+cliffStep(q,vec2(.062,.05),.9,.0055,px);
        float show=1.-smoothstep(.02,.09,px);
        return h+(cliffSeam(q+vec2(.5,0.),vec2(2.6,15.),.05,.035)+cliffSeam(q+vec2(9.,4.),vec2(12.,2.1),.045,.03))*show;
      }
`;
export function rockSkin(kit, ground, P) {
  const m = new THREE.MeshLambertMaterial(), f = v => v.toFixed(3);
  const south = [P.mouthX(1), P.ground(P.mouthX(1), -222)], north = [P.mouthX(-1), P.ground(P.mouthX(-1), -378)];
  const soft = LAYERS.filter(l => !l[2]).map(([a, b]) => `s=max(s,smoothstep(${f(a - .008)},${f(a + .008)},F)*(1.-smoothstep(${f(b - .008)},${f(b + .008)},F)));`).join('');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { gr_Noise:ground.uniforms.gr_Noise, cliffDay:kit.daylight });
    s.vertexShader = 'attribute vec4 info; varying vec4 cliffInfo; varying vec3 cliffAt, cliffUp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      cliffAt=(batchingMatrix*vec4(position,1.)).xyz; cliffInfo=info; cliffUp=normalize(mat3(batchingMatrix)*normal);`);
    s.fragmentShader = `varying vec4 cliffInfo; varying vec3 cliffAt, cliffUp; uniform sampler2D gr_Noise; uniform vec3 cliffDay;
      float cliffSoft(float F){ float s=0.; ${soft} return s; }
      ${RELIEF}
      // 碎石：每格一顆，傳回 (高度, 斜率, 編號)
      vec4 cliffStones(vec2 p){
        vec2 c=floor(p); float one=9.; vec2 way=vec2(0.); vec2 who=c;
        for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o=c+vec2(i,j), r=p-o-.5-.32*cliffHash(ivec2(o)); float d=dot(r,r); if(d<one){ one=d; way=r; who=o; } }
        vec2 id=cliffHash(ivec2(who)+91); float size=.40+.16*id.x, turn=id.y*3.14, c1=cos(turn), s1=sin(turn);
        // 帶角的石面：四次方外形，方向和長短每顆不同
        vec2 w=vec2(c1*way.x-s1*way.y,(s1*way.x+c1*way.y)*(1.15+.3*id.x))/size, w2=w*w; float k=dot(w2,w2), up=max(0.,1.-k); vec2 g=-4.*w2*w/size;
        return vec4(up*size*.55,k<1.?vec2(c1*g.x+s1*g.y,-s1*g.x+c1*g.y)*size*.4+(id*.35):vec2(0.),id.y*.5+.5);
      }
    ` + s.fragmentShader.replace('#include <color_fragment>', `
      // 北之洞窟的洞口
      if(abs(cliffAt.z+300.)<100.&&cliffAt.y<24.){
        vec2 hole=cliffAt.xy-(cliffAt.z>-300.?vec2(${f(south[0])},${f(south[1])}):vec2(${f(north[0])},${f(north[1])}));
        if(abs(hole.x)<${f(MOUTH.half + .5)}&&(hole.y<${f(MOUTH.spring)}||length(hole-vec2(0.,${f(MOUTH.spring)}))<${f(MOUTH.half + .5)})) discard;
      }
      float cliffFar=length(vViewPosition), F=cliffInfo.y, tone=cliffInfo.z>2.?cliffInfo.z-3.:cliffInfo.z, wide=texture2D(gr_Noise,cliffAt.xz/900.+.2).r, tuft=texture2D(gr_Noise,cliffAt.xz/150.).a, blade=texture2D(gr_Noise,cliffAt.xz/38.).b;
      vec3 facet=normalize(cross(dFdx(cliffAt),dFdy(cliffAt))), own=normalize(cliffUp); if(dot(facet,own)<0.) facet=-facet;
      vec3 cliffN=normalize(mix(own,facet,.6*(1.-smoothstep(500.,900.,cliffFar))));
      // 天然拱的底面水平，改用 z 展開岩紋
      vec2 side=vec2(cliffInfo.w,cliffAt.y+(cliffInfo.z>2.?cliffAt.z:0.));
      vec3 grass=mix(vec3(.112,.296,.051),vec3(.205,.445,.069),smoothstep(.25,.55,tuft*.5+wide*.5)); grass=mix(grass,vec3(.397,.597,.117),smoothstep(.5,.82,tuft*.6+wide*.4)*.7); grass*=.80+.36*blade;
      float softly=cliffSoft(F), vein=texture2D(gr_Noise,(side+vec2(0.,2.*texture2D(gr_Noise,side/400.).a))/vec2(900.,40.)).g, streak=texture2D(gr_Noise,side/vec2(52.,1100.)).b, blot=texture2D(gr_Noise,side/vec2(420.,300.)+.3).r;
      bool roofed=cliffInfo.z>2.&&own.y<-.3; if(roofed){ vein=.25+.3*blot; streak=.45+.4*(blot-.5); }
      // 岩層：奶油、赭黃和灰白相間，軟岩深褐
      vec3 rock=mix(vec3(.58,.49,.35),vec3(.70,.64,.52),smoothstep(.3,.7,.5+.5*sin(F*23.+1.5)+.5*(blot-.5)));
      rock=mix(rock,vec3(.55,.38,.23),smoothstep(.56,.80,vein*.7+blot*.45)*.62);
      rock=mix(rock,vec3(.36,.28,.205),softly*mix(.25,.85,smoothstep(.35,.62,texture2D(gr_Noise,cliffAt.xz/1500.+.6).b)));
      rock*=(.86+.28*tone)*mix(1.,.80+.32*smoothstep(.2,.62,streak),.7)*(.90+.20*vein);
      rock=mix(rock,vec3(.72,.68,.58),smoothstep(.62,.8,streak)*.25);
      float chip=texture2D(gr_Noise,cliffAt.xz/9.).g; vec3 scree=mix(vec3(.43,.38,.29),vec3(.60,.53,.41),smoothstep(.2,.8,mix(blade,chip,.65*(1.-smoothstep(30.,90.,cliffFar)))))*(.8+.4*tuft);
      float up=cliffN.y, lush=smoothstep(.60,.80,up+(tuft-.5)*.5);
      if(F<-1.5) diffuseColor.rgb=mix(rock*.95,grass,smoothstep(.35,.62,up+(tuft-.5)*.4));
      else if(F<-.5) diffuseColor.rgb=mix(grass,scree,smoothstep(.50,.66,cliffInfo.z*.75+tuft*.35)*(1.-.4*smoothstep(.8,.95,up)));
      else {
        // 崖腳和層面長苔草
        diffuseColor.rgb=mix(rock,grass*.92,lush);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.27,.09),(1.-lush)*smoothstep(.55,.8,blot+.35*(1.-smoothstep(0.,.25,F)))*.38);
      }
      diffuseColor.rgb*=mix(.52,1.,cliffInfo.x);`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      {
        float close=1.-smoothstep(60.,150.,cliffFar), px=max(length(fwidth(side)),cliffFar*.0006);
        if(close>0.&&F>-.5&&lush<.95){
          vec3 across=normalize(vec3(own.z,0.,-own.x)+1e-4), h=cliffRelief(side,px);
          cliffN=normalize(cliffN-((roofed?vec3(1.,0.,0.):across)*h.y+(roofed?vec3(0.,0.,1.):vec3(0.,1.,0.))*h.z)*.85*close*(1.-lush));
          // 凹處較深，凸處較淺
          diffuseColor.rgb*=mix(1.,clamp(1.+2.1*h.x,.55,1.28),close*(1.-lush));
        }
        // 坡腳的陡處是土石壁，用側面座標，避免俯視貼圖拉成長條
        float steep=F<-.5&&F>-1.5?1.-smoothstep(.62,.82,own.y):0.;
        if(steep>0.){
          // 由東西和南北兩面投影，依法線混合
          float east=smoothstep(.35,.65,abs(own.x)/(abs(own.x)+abs(own.z)+1e-4)), wide1=max(length(fwidth(cliffAt)),cliffFar*.0006); vec3 hx=cliffRelief(cliffAt.zy,wide1), hz=cliffRelief(cliffAt.xy+31.,wide1), h=mix(hz,hx,east);
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.55,.46,.33),vec3(.24,.34,.10),smoothstep(-.02,.12,h.x)*.5)*clamp(1.+2.1*h.x,.55,1.28),steep);
          cliffN=normalize(cliffN-vec3(hz.y*(1.-east),h.z,hx.y*east)*.85*close*steep);
        }
        // 碎石坡和草面
        float rubble=(1.-smoothstep(28.,70.,cliffFar))*(F<-.5&&F>-1.5?smoothstep(.45,.62,cliffInfo.z*.75+tuft*.35)*smoothstep(.55,.80,own.y):0.); // 太陡處不鋪石，避免拉長
        if(rubble>0.){
          vec2 q=cliffAt.xz; vec4 big=cliffStones(q/.62), small=cliffStones(q/.21+5.); float fine=1.-smoothstep(9.,24.,cliffFar), on=smoothstep(.02,.10,big.x);
          vec4 k=mix(vec4(small.x*.34,small.yz,small.w),vec4(big.x,big.yz,big.w),on); k.xyz*=mix(fine,1.,on);
          cliffN=normalize(cliffN-vec3(k.y,0.,k.z)*.62*rubble);
          diffuseColor.rgb*=mix(1.,(.50+.42*k.w+1.3*k.x)*mix(1.12,1.,fine),rubble*max(on,fine*.8));
        }
        float blades=(1.-smoothstep(20.,55.,cliffFar))*max(lush*step(-.5,F),step(F,-.5)*(1.-rubble)*(1.-steep));
        if(blades>0.) { vec3 g=cliffStep(cliffAt.xz,vec2(.5,.36),.3,1.,px)+cliffStep(cliffAt.xz,vec2(.11,.075),.9,.8,px)+cliffStep(cliffAt.xz,vec2(.035,.026),-.5,.7,px); diffuseColor.rgb*=1.+.55*g.x*blades; }
        normal=normalize((viewMatrix*vec4(cliffN,0.)).xyz);
      }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // 南面整天背光，補上草原和天空由東南反射的光
      totalEmissiveRadiance+=diffuseColor.rgb*cliffDay*cliffInfo.x*(vec3(.10,.095,.08)+vec3(.34,.29,.21)*max(0.,dot(cliffN,normalize(vec3(.62,.30,.72)))));`);
  };
  m.customProgramCacheKey = () => 'cliffs-rock';
  return m;
}
