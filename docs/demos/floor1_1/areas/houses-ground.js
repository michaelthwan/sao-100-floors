// 房屋之間的地面。一塊平面，由距離圖決定街道、巷道、小院和綠地，不分層，遠看不會閃爍。
import * as THREE from 'three';
import { noiseGLSL } from './houses-skin.js?v=2';

const SIDE = 2048, SPAN = 1000;
// R：到房屋的距離 0..6 公尺。G：到街道邊緣 -8..8 公尺。B：街道方向。A：到綠地邊緣 -8..8 公尺。
function survey(town, plan) {
  const data = new Uint8Array(SIDE * SIDE * 4), k = SPAN / SIDE, { abs, max, min, hypot, sqrt, PI } = Math;
  const near = new Float32Array(SIDE * SIDE).fill(6), way = new Float32Array(SIDE * SIDE).fill(8);
  const each = (x0, x1, z0, z1, run) => {
    const cell = v => Math.floor((v + SPAN / 2) / k), clip = v => max(0, min(SIDE - 1, v));
    for (let j = clip(cell(z0)); j <= clip(cell(z1)); j++) for (let i = clip(cell(x0)); i <= clip(cell(x1)); i++) run(j * SIDE + i, (i + .5) * k - SPAN / 2, (j + .5) * k - SPAN / 2);
  };
  for (let i = 3; i < data.length; i += 4) { data[i] = 255; data[i - 1] = 0; }
  for (const v of plan.volumes) {
    if (v.shed || v.y0) continue;
    const e = hypot(v.w, v.d) / 2 + 6;
    each(v.x - e, v.x + e, v.z - e, v.z + e, (n, x, z) => {
      const a = x - v.x, b = z - v.z, p = max(0, abs(a * v.c + b * v.s) - v.w / 2), q = max(0, abs(b * v.c - a * v.s) - v.d / 2), d = sqrt(p * p + q * q);
      if (d < near[n]) near[n] = d;
    });
  }
  for (const s of plan.streets) {
    const x1 = s.x0 + s.dx * s.l, z1 = s.z0 + s.dz * s.l, e = s.half + 8, turn = (Math.atan2(s.dz, s.dx) + PI) % PI / PI * 255;
    each(min(s.x0, x1) - e, max(s.x0, x1) + e, min(s.z0, z1) - e, max(s.z0, z1) + e, (n, x, z) => {
      const u = (x - s.x0) * s.dx + (z - s.z0) * s.dz, v = abs((x - s.x0) * s.dz - (z - s.z0) * s.dx), d = sqrt(max(0, -u, u - s.l) ** 2 + v * v) - s.half;
      if (d < way[n]) { way[n] = d; data[n * 4 + 2] = turn; }
    });
  }
  for (const [x, z, a, b] of town.patches) each(x - a - 9, x + a + 9, z - b - 9, z + b + 9, (n, p, q) => {
    const d = (hypot((p - x) / a, (q - z) / b) - 1) * min(a, b);
    data[n * 4 + 3] = min(data[n * 4 + 3], max(0, min(255, (d + 8) / 16 * 255)));
  });
  for (let n = 0; n < near.length; n++) { data[n * 4] = near[n] / 6 * 255; data[n * 4 + 1] = max(0, min(255, (way[n] + 8) / 16 * 255)); }
  const map = new THREE.DataTexture(data, SIDE, SIDE, THREE.RGBAFormat);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8;
  map.needsUpdate = true;
  return map;
}

export function ground(town, plan, high) {
  // 外圍的圓，減去大路、水池花園、廣場和黑鐵宮前庭
  const { sin, cos, acos, asin, PI } = Math, R = town.radius - 5, N = town.aveN + 1, S = town.aveS + 1, P = town.plaza + 2, [palaceZ, palaceW] = town.palace, W = palaceW + 8, Z = palaceZ + palaceW + 10;
  const right = [], arc = (r, a, b, n) => Array.from({ length:n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [r * sin(t), -r * cos(t)]; });
  const [, ne, se] = town.garden;
  right.push(...arc(R, PI, asin(N / R), 90), [N, ne[1]], ne, se, [S, se[1]], ...arc(P, asin(S / P), acos((4 - town.plaza) / P), 48), [W, town.plaza - 4], [W, Z], [0, Z]);
  const pos = [], normal = [], index = [];
  for (const side of [1, -1]) {
    const pts = right.map(([x, z]) => new THREE.Vector2(side > 0 ? x : -x, z)), start = pos.length / 3;
    for (const p of pts) { pos.push(p.x, .02, p.y); normal.push(0, 1, 0); }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const up = (pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[b].y - pts[a].y) * (pts[c].x - pts[a].x) < 0;
      index.push(start + a, start + (up ? b : c), start + (up ? c : b));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  const m = new THREE.MeshStandardMaterial({ color:'#ffffff', roughness:.95 }), map = survey(town, plan);
  m.customProgramCacheKey = () => 'house-ground';
  m.onBeforeCompile = s => {
    s.uniforms.uSurvey = { value:map }; s.uniforms.uHigh = high;
    s.vertexShader = 'varying vec2 vPlan;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan=position.xz;');
    s.fragmentShader = `varying vec2 vPlan; uniform sampler2D uSurvey; uniform float uHigh;\n${noiseGLSL}
      // 不等寬石板，回傳 (縫, 色號)。relief 由縫推出。
      vec2 slabs(vec2 p,vec2 size,float px){
        float row=floor(p.y/size.y), v=p.y-row*size.y, wide=size.x*(.78+.44*fabHash(vec2(row,3.)));
        float a=p.x+fabHash(vec2(row,9.))*size.x*3., col=floor(a/wide), u=a-col*wide;
        float edge=min(min(u,wide-u),min(v,size.y-v))-.012*fabNoise(p*6.);
        return vec2(smoothstep(.006,.035+px,edge),fabHash(vec2(col,row)));
      }\n` + s.fragmentShader.replace('#include <map_fragment>', `
        vec4 lay=texture2D(uSurvey,vPlan/${SPAN}.+.5);
        float wall=lay.r*6., road=lay.g*16.-8., park=lay.a*16.-8., relief=0.;
        float turn=texelFetch(uSurvey,ivec2((vPlan/${SPAN}.+.5)*${SIDE}.),0).b*3.14159265;
        float dist=length(vViewPosition), far=smoothstep(90.,300.,dist), px=max(fwidth(vPlan.x),fwidth(vPlan.y)), sharp=1.-smoothstep(.05,.26,px);
        float broad=fabNoise(vPlan*.16), mid=fabNoise(vPlan*.9), fine=fabNoise(vPlan*7.);
        // 街道：橫鋪大石板，兩邊有排水溝和邊石
        vec2 st=vec2(-sin(turn)*vPlan.x+cos(turn)*vPlan.y, cos(turn)*vPlan.x+sin(turn)*vPlan.y);
        vec2 a=slabs(st,vec2(.86,.56),px);
        vec3 street=vec3(.50,.435,.345)*mix(1.,.86+.24*a.y,sharp)*mix(1.,mix(.60,1.,a.x),sharp)*(.92+.14*broad);
        float gutter=smoothstep(-.95,-.86,road)*(1.-smoothstep(-.42,-.33,road));
        street=mix(street,vec3(.30,.29,.27),gutter*.75);
        // 巷道：較細的石塊，方向隨地段改變
        float bend=fabNoise(vPlan*.021)*3.;
        vec2 q=mat2(cos(bend),sin(bend),-sin(bend),cos(bend))*vPlan;
        vec2 b=slabs(vPlan.yx*vec2(1.,1.)+.10*vec2(fine,mid),vec2(.62,.46),px);
        vec3 lane=mix(vec3(.40,.375,.325),vec3(.47,.425,.35),broad)*mix(1.,.80+.34*b.y,sharp)*mix(1.,mix(.58,1.,b.x),sharp);
        // 小院：泥土和草
        float yard=smoothstep(3.0,3.5,wall+(mid-.5)*1.1)*smoothstep(1.6,2.4,road);
        vec3 soil=mix(vec3(.27,.205,.13),vec3(.35,.27,.175),mid)*(.88+.2*fine), grass=mix(vec3(.085,.205,.04),vec3(.175,.315,.07),mid*.6+.4*fine)*(.72+.55*mix(.5,fabNoise(mat2(.8,.6,-.6,.8)*vPlan*13.)*.5+.5*fabNoise(mat2(.3,.95,-.95,.3)*vPlan*31.),sharp));
        vec3 plot=mix(soil,grass,smoothstep(.30,.52,mid*.6+broad*.5));
        float paved=1.-yard, inRoad=1.-smoothstep(-.03-px*.5,.03+px*.5,road);
        vec3 tone=mix(plot,lane,paved);
        // 牆腳的青苔和積塵
        tone=mix(tone,vec3(.15,.19,.085),(1.-smoothstep(.05,.42,wall+(fine-.5)*.3))*.55*(1.-inRoad));
        tone=mix(tone,street,inRoad);
        float turf=1.-smoothstep(-.4,.5,park+(mid-.5)*1.6);
        tone=mix(tone,grass,turf*(1.-inRoad));
        relief=(mix(b.x,a.x,inRoad)*.018*max(paved,inRoad)*(1.-turf*(1.-inRoad))-.03*gutter*inRoad+.012*fine)*sharp*(1.-smoothstep(18.,50.,dist));
        // 窄巷的冷色暗部。近看交給陰影，遠看補足。
        float shut=1.-smoothstep(.2,3.4,wall);
        tone*=mix(vec3(1.),vec3(.15,.22,.33),shut*(.30+.70*far*uHigh)*(1.-turf));
        diffuseColor.rgb=tone;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(relief!=0.) normal=fabBump(-vViewPosition,normal,relief);');
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  mesh.name = 'house-ground';
  return mesh;
}
