// 湖和河的水面，一次繪製。近岸透明，湖心較深；岸邊有柔和的泡沫，河心有順流的亮紋。
import * as THREE from 'three';
import { useGround } from './terrain-colour.js?v=1';
import { LEVEL } from './water-plan.js?v=1';

const { hypot, min, max, cos, sin, PI, round } = Math;
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

function sheet(kit, plan, fine) {
  const T = kit.terrain, pos = [], depth = [], flow = [], index = [];
  const put = (x, y, z, u, v, speed) => { const w = -T.wetland(x, z), rim = hypot(x, z) > 1440; pos.push(x, y, z); depth.push((rim ? min(1, .1 + max(0, w) * .13) : LEVEL - T.height(x, z)) + 2.4 * smooth(7, 46, w)); flow.push(u, v, speed); return pos.length / 3 - 1; };
  for (const lake of plan.lakes) {
    const r = min(lake[2], lake[3]), n = fine ? 112 : 44, rings = (fine ? [-.6, -2, -3, -4.4, -6.5, -10, -18, -32, -50] : [-.6, -4, -12, -32]).filter(w => -w < r - 12), first = pos.length / 3;
    for (const w of rings) for (let i = 0; i < n; i++) { const [x, z] = plan.shore(lake, i / n * PI * 2, w); put(x, LEVEL, z, x, z, 0); }
    const c = put(lake[0], LEVEL, lake[1], lake[0], lake[1], 0);
    rings.forEach((_, j) => { for (let i = 0; i < n; i++) { const a = first + j * n + i, b = first + j * n + (i + 1) % n; if (j === rings.length - 1) index.push(a, c, b); else index.push(a, a + n, b, b, a + n, b + n); } });
  }
  const across = fine ? [-12.6, -11, -9.4, -7, -3.5, 0, 3.5, 7, 9.4, 11, 12.6] : [-12.6, -9, 0, 9, 12.6], step = fine ? 5 : 24, n = Math.ceil((plan.to - plan.from) / step), N = across.length;
  const base = pos.length / 3;
  for (let i = 0; i <= n; i++) {
    const p = plan.at(plan.from + (plan.to - plan.from) * i / n);
    across.forEach((o, k) => {
      let x = p.x - p.fz * o, z = p.z + p.fx * o;
      // 最後一排沿樓層邊緣對齊
      if (i > n - 4) { const aim = 1503 - (n - i) * step, r = hypot(x, z), c = (x * p.fx + z * p.fz) / r; x += p.fx * (aim - r) / c; z += p.fz * (aim - r) / c; }
      const r = hypot(x, z), lake = i * step < 26 ? .03 * (1 - i * step / 26) : 0;
      put(x, plan.fall(x, z) - lake, z, o, p.s, .55 + 2.6 * smooth(1395, 1490, r));
      if (i && k) { const a = base + i * N + k, b = a - N; index.push(b - 1, b, a, b - 1, a, a - 1); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1)); g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 3)); g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

export function buildSurface(kit, plan) {
  const fine = sheet(kit, plan, true), coarse = sheet(kit, plan, false), uniforms = { noiseMap:useGround(kit).uniforms.gr_Noise, clock:{ value:0 }, day:kit.daylight, sun:{ value:new THREE.Vector3(0, 1, 0) }, sunTint:{ value:new THREE.Color() } };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const material = new THREE.ShaderMaterial({ uniforms, transparent:true, depthWrite:true, fog:false, side:THREE.DoubleSide,
    vertexShader:`attribute float depth; attribute vec3 flow; varying float deep; varying vec3 stream, at;
      void main(){ deep=depth; stream=flow; at=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader:`uniform sampler2D noiseMap; uniform float clock; uniform vec3 day,sun,sunTint; varying float deep; varying vec3 stream, at;
      vec4 N(vec2 p){ return texture2D(noiseMap,p); }
      void main(){
        float t=clock, fast=stream.z, river=step(.01,fast);
        // 湖面兩層波紋交錯，河面順流而下
        vec2 q=mix(stream.xy*mat2(.94,.34,-.34,.94),stream.xy,river), pull=vec2(0.,-t*fast);
        vec2 a=mix(q/vec2(46.,24.)+vec2(t*.010,t*.004),(q*vec2(1.2,.55)+pull)/30.,river), b=mix(q/vec2(17.,9.)-vec2(t*.016,-t*.008),(q*vec2(1.3,.6)+pull*1.4)/11.,river);
        float e=.006;
        vec2 g=vec2(N(a+vec2(e,0.)).r-N(a-vec2(e,0.)).r,N(a+vec2(0.,e)).r-N(a-vec2(0.,e)).r)*5.+vec2(N(b+vec2(e,0.)).g-N(b-vec2(e,0.)).g,N(b+vec2(0.,e)).g-N(b-vec2(0.,e)).g)*3.4;
        float far=length(cameraPosition-at); g*=1.+.4*fast;
        vec3 v=(cameraPosition-at)/far, n=normalize(vec3(g.x*.055,1.,g.y*.055));
        float k=smoothstep(.05,.95,deep), abyss=smoothstep(1.,3.2,deep);
        vec3 c=mix(mix(vec3(.20,.50,.42),vec3(.045,.36,.40),k),vec3(.012,.155,.25),abyss);
        c*=.88+.26*N(at.xz/420.).r;
        // 水底光紋
        float w1=N(at.xz/17.+vec2(t*.010,0.)).b, w2=N(at.xz/13.-vec2(0.,t*.011)).a, web=1.-smoothstep(.0,.13,abs(w1-w2));
        c+=vec3(.13,.19,.13)*web*web*(1.-smoothstep(.35,.8,deep))*smoothstep(.06,.3,deep)*(1.-smoothstep(14.,60.,far));
        // 天空倒影，帶雲的亮塊
        float fr=.035+.80*pow(1.-max(dot(n,v),0.),3.4);
        vec3 r=reflect(-v,n); r.y=abs(r.y);
        vec2 s=r.xz/(r.y+.22)*.055+at.xz/9000.; float cloud=smoothstep(.46,.68,N(s).r*.7+N(s*2.7+.3).g*.3);
        vec3 sky=mix(vec3(.38,.64,.82),vec3(.15,.42,.74),smoothstep(.03,.6,r.y)); sky=mix(sky,vec3(.86,.90,.92),cloud*.42);
        c=mix(c,sky,fr);
        // 風吹過水面的亮帶
        float gust=smoothstep(.52,.74,N(at.xz/vec2(900.,520.)+vec2(t*.0016,0.)).r)*(1.-river);
        c+=sky*gust*(.05+.12*fr);
        c*=day;
        float gl=max(dot(r,sun),0.); c+=sunTint*(pow(gl,260.)*1.6+pow(gl,28.)*.07);
        // 岸邊泡沫：貼岸一圈，外面一條緩慢進退的細線
        float rag=N(at.xz/19.+t*.004).g, shore=1.-smoothstep(.02,.11+.09*rag,deep);
        float line=.20+.07*sin(t*.55+rag*7.), ring=(1.-smoothstep(.0,.035,abs(deep-line)))*smoothstep(.42,.62,rag)*.55*(1.-river*.6);
        float rush=smoothstep(1.2,2.8,fast)*smoothstep(.50,.72,N((q*vec2(1.6,.32)+pull*1.7)/16.).r*.6+N((q*vec2(2.,.5)+pull*2.)/6.).g*.4);
        float foam=clamp(shore*.55+ring+rush*.95,0.,1.);
        c=mix(c,vec3(.86,.95,.95)*day,foam);
        float alpha=mix(.34,.93,k)+fr*.5+foam*.5;
        gl_FragColor=vec4(c,clamp(alpha,0.,.97)*smoothstep(-.06,.03,deep));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const mesh = new THREE.Mesh(fine, material); mesh.name = 'lake-water'; mesh.renderOrder = 1; mesh.frustumCulled = false;
  return { mesh, uniforms, triangles:[fine.index.count / 3, coarse.index.count / 3], update(dt, camera, near) {
    mesh.geometry = near ? fine : coarse;
    if (!still) uniforms.clock.value += dt;
    if (kit.sun) { uniforms.sun.value.copy(kit.aim); uniforms.sunTint.value.copy(kit.sun.color).multiplyScalar(kit.sun.intensity * .3); }
  } };
}
