// 河水流出樓層、落入雲海的瀑布和水霧。水幕、水霧和彩虹合成一次繪製。
import * as THREE from 'three';
import { useGround } from '../../shared/terrain/terrain-colour.js';
import { polar } from './rim-plan.js';

const { sin, cos, PI, hypot, min, max, sqrt } = Math;

export function buildFalls(kit, plan) {
  const { end } = plan, pos = [], way = [], corner = [], index = [], random = kit.randomizer(515), spread = (a, b) => a + (b - a) * random();
  // kind：0 水幕，1 水霧，2 彩虹
  const put = (x, y, z, a, b, c, kind, u = 0, v = 0) => { pos.push(x, y, z); way.push(a, b, c, kind); corner.push(u, v); return pos.length / 3 - 1; };
  const out = polar(plan.T0, 1), l = hypot(end.fx + out[0], end.fz + out[1]), dx = (end.fx + out[0]) / l, dz = (end.fz + out[1]) / l, sx = -end.fz, sz = end.fx;
  const track = (o, t, speed) => {
    // 由河口邊緣起，向外拋出後落下
    let x = end.x + sx * o, z = end.z + sz * o; const k = (1503.2 - hypot(x, z)) / ((x * end.fx + z * end.fz) / hypot(x, z)); x += end.fx * k; z += end.fz * k;
    const wide = 1 + .055 * t * t; return [x + dx * speed * t + sx * o * (wide - 1), .5 - 4.9 * t * t, z + dz * speed * t + sz * o * (wide - 1)];
  };
  const columns = 20, rows = 26, LIFE = 5.1;
  for (const [layer, speed, reach] of [[0, 3.6, 11.8], [1, 4.7, 10.2], [2, 5.8, 7.5]]) {
    const base = pos.length / 3;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= columns; i++) {
      const o = (i / columns * 2 - 1) * reach, t = LIFE * (j / rows) ** .8, p = track(o, t, speed + .55 * sin(o * 1.7 + layer) + .3 * sin(o * 4.1));
      put(p[0], p[1], p[2], o + layer * 31, t, i / columns * 2 - 1, layer * .1);
      if (i && j) { const a = base + j * (columns + 1) + i, b = a - columns - 1; index.push(b - 1, a - 1, b, b, a - 1, a); }
    }
  }
  const puff = (x, y, z, size, power, own, kind = 1) => { const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => put(x, y, z, size, power, own, kind, u, v)); index.push(a[0], a[1], a[2], a[0], a[2], a[3]); };
  for (let i = 0; i < 12; i++) { const p = track(spread(-10, 10), spread(0, .5), 5); puff(p[0], p[1] + spread(.5, 4), p[2], spread(4, 9), .16, random()); }
  for (let i = 0; i < 30; i++) { const t = 1.4 + 3.4 * sqrt(random()), p = track(spread(-10, 10), t, spread(4, 8)); puff(p[0], p[1] + 3, p[2], 5 + t * spread(3, 5.5), .10 + .05 * t, random()); }
  for (let i = 0; i < 12; i++) { const p = track(spread(-14, 14), LIFE, 6); puff(p[0] + spread(-16, 16), p[1] + spread(-16, 14), p[2] + spread(-16, 16), spread(22, 38), .5, random()); }
  { const p = track(0, 2.2, 9); puff(p[0], -8, p[2], 30, 1, 0, 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('way', new THREE.Float32BufferAttribute(way, 4)); g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2)); g.setIndex(index);
  const uniforms = { noiseMap:useGround(kit).uniforms.gr_Noise, clock:{ value:0 }, day:kit.daylight, sunTint:{ value:new THREE.Color() }, lamp:kit.lamp };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent:true, depthWrite:false, side:THREE.DoubleSide, fog:false,
    vertexShader:`attribute vec4 way; attribute vec2 corner; uniform float clock; varying vec4 v; varying vec2 c; varying float far;
      void main(){ v=way; c=corner; vec3 p=position;
        if(way.w>.9&&way.w<1.5){ float t=fract(clock*.045*(1.2-way.z*.4)+way.z*7.); p.y+=(t-.3)*way.x*.9; p.x+=sin(clock*.2+way.z*20.)*way.x*.15; v.y*=smoothstep(0.,.25,t)*(1.-smoothstep(.6,1.,t)); }
        vec4 eye=viewMatrix*vec4(p,1.); if(way.w>.9) eye.xy+=corner*way.x; far=-eye.z; gl_Position=projectionMatrix*eye; }`,
    fragmentShader:`uniform sampler2D noiseMap; uniform float clock,lamp; uniform vec3 day,sunTint; varying vec4 v; varying vec2 c; varying float far;
      void main(){ vec3 col; float a;
        if(v.w<.9){
          // 水幕：順落下時間取樣，水絲隨水流移動，越低越散
          float t=v.y-clock, fallen=v.y/5.1; vec2 q=vec2(v.x,t*4.2);
          float strand=texture2D(noiseMap,q/vec2(34.,120.)).r, thread=texture2D(noiseMap,vec2(v.x*1.3,t*6.)/vec2(11.,70.)+.3).g, spray=texture2D(noiseMap,vec2(v.x*2.,t*7.)/vec2(12.,26.)).b;
          float body=strand*.5+thread*.34+spray*.16, thin=mix(.20,.50,fallen)+step(.05,v.w)*.13;
          a=smoothstep(thin-.10,thin+.20,body)*(1.-smoothstep(.80,1.,abs(v.z)+.22*(thread-.5)))*(1.-smoothstep(.55,1.,fallen)); a*=mix(.92,.6,fallen);
          vec3 glassy=vec3(.20,.56,.62), white=vec3(.88,.96,.98); col=mix(glassy,white,clamp(smoothstep(.30,.62,body)+fallen*.9+v.w,0.,1.))*day; col+=sunTint*.05*smoothstep(.5,.7,body);
        } else if(v.w<1.5){
          float d=length(c); vec2 q=c*.35+vec2(v.z*9.,v.z*5.-clock*.012); float puff=texture2D(noiseMap,q*.16).r*.65+texture2D(noiseMap,q*.42).g*.35;
          a=v.y*smoothstep(1.,.1,d)*smoothstep(.22,.72,puff+.32*(1.-d)); a*=smoothstep(1.5,9.,far); col=vec3(.93,.97,1.)*day+sunTint*.05;
        } else {
          // 淡淡的彩虹，只在白天出現
          float d=length(c), k=(d-.80)/.14; if(k<0.||k>1.||c.y<-.75) discard; vec3 band=clamp(vec3(1.5-abs(k-.86)*4.4,1.5-abs(k-.5)*4.4,1.5-abs(k-.16)*4.4),0.,1.);
          a=.23*sin(k*3.1416)*smoothstep(-.75,-.1,c.y)*(1.-lamp)*smoothstep(12.,40.,far); col=band*day+.1;
        }
        if(a<.004) discard; gl_FragColor=vec4(col,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  mesh.name = 'rim-falls'; mesh.renderOrder = 4; mesh.frustumCulled = false;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return { mesh, triangles:index.length / 3, update(dt, camera, k) {
    const d = hypot(camera.position.x - end.x, camera.position.z - end.z, camera.position.y); mesh.visible = d < 1500 * max(1, k);
    if (!still) uniforms.clock.value += dt; uniforms.sunTint.value.copy(kit.sun.color).multiplyScalar(kit.sun.intensity * .3);
  } };
}
