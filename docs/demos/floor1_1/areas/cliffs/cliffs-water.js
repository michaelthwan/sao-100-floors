// 崖上的瀑布、崖下的小水池、水霧，和繞崖飛行的鳥。
import * as THREE from 'three';
import { FALLS } from '../../shared/terrain/cliffs-plan.js';

const { sin, cos, PI, max, min, hypot } = Math;
// 每道瀑布的位置：水面由崖口貼崖落下，越落越向外
export function fallLines(P) {
  return FALLS.map(([x, z, w]) => {
    const q = P.nearest(x, z), f = q.o.falls.reduce((a, b) => Math.abs(b.s - q.s) < Math.abs(a.s - q.s) ? b : a), c = P.column(q.o, f.s), g = P.ground(c.x + c.nx * 14, c.z + c.nz * 14), line = [];
    let d = -1e9;
    for (let k = 8; k >= 0; k--) for (const t of [.95, .6, .3, .05]) {
      let e = -1e9; for (const u of [-.35, 0, .35]) e = max(e, P.out(P.column(q.o, f.s + u * w), k, t));
      const y = P.spot(c, k, t)[1]; if (y > g + .2) { d = max(d + .02, e + .45); line.push([d, y]); }
    }
    line.unshift([line[0][0] - 1.6, c.crest + .1], [line[0][0] - 6, c.crest + .25]); line.sort((a, b) => b[1] - a[1]); line.push([d + .5, g + .1]);
    const r = w * .75 + 2.6, out = d + r * .55;
    return { c, s:f.s, w, g, line, pool:{ x:c.x + c.nx * out, z:c.z + c.nz * out, r, y:g + .13 } };
  });
}

export function build(kit, P) {
  const falls = fallLines(P), pos = [], uv = [], kind = [], index = [], random = kit.randomizer(311), clock = { value:0 };
  const put = (x, y, z, u, v, k) => { pos.push(x, y, z); uv.push(u, v); kind.push(k); return kind.length - 1; };
  for (const { c, w, line, pool } of falls) {
    // 兩層水簾，外層較窄
    for (const [layer, wide, off] of [[0, 1, 0], [1, .62, .35]]) {
      const n = 8; let last = null;
      line.forEach(([d, y], j) => {
        const f = j / (line.length - 1), row = [];
        for (let i = 0; i <= n; i++) { const e = i / n * 2 - 1, h = e * w * .5 * wide * (.82 + .3 * f) + .25 * sin(j * 1.7 + layer * 3) * f, o = d + off - .5 * e * e; row.push(put(c.x + c.nx * o - c.nz * -h * -1, y, c.z + c.nz * o + c.nx * -h, e, line[0][1] - y, layer * .1)); }
        if (last) for (let i = 1; i <= n; i++) index.push(last[i - 1], row[i - 1], row[i], last[i - 1], row[i], last[i]);
        last = row;
      });
    }
    const o = put(pool.x, pool.y, pool.z, 0, 0, 1), m = 28;
    for (let i = 0; i <= m; i++) { const a = i / m * PI * 2, r = pool.r * (1 + .1 * sin(a * 3 + pool.x) + .06 * sin(a * 5)); put(pool.x + cos(a) * r, pool.y, pool.z + sin(a) * r, cos(a), sin(a), 1); if (i) index.push(o, o + i + 1, o + i); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); g.setIndex(index);
  const uniforms = { clock, sky:kit.daylight, lamp:kit.lamp };
  const water = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, transparent:true, side:THREE.DoubleSide, depthWrite:false,
    vertexShader:'attribute float kind; varying vec2 q; varying float k; varying vec3 at; void main(){ q=uv; k=kind; at=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader:`varying vec2 q; varying float k; varying vec3 at; uniform vec3 sky; uniform float clock;
      float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){
        float far=distance(at,cameraPosition), calm=smoothstep(150.,420.,far); vec3 c; float a;
        if(k<.5){
          // 水往下加速，條紋拉長
          float t=sqrt(max(q.y,0.)+.4)*2.6-clock*2.1, own=k*37.;
          float s=n(vec2(q.x*7.+own,t*1.3))*.5+n(vec2(q.x*17.+own,t*2.4))*.32+n(vec2(q.x*3.+own,t*.6))*.3; s=mix(s,.62,calm);
          float edge=1.-smoothstep(.55,1.,abs(q.x)+.35*(n(vec2(q.x*4.,t))-.5));
          a=edge*mix(smoothstep(.22,.62,s),.86,calm)*(k<.05?.90:.62)*smoothstep(-.1,.8,q.y);
          c=mix(vec3(.42,.66,.78),vec3(.95,1.,1.02),smoothstep(.35,.85,s+.12));
        } else {
          float w=n(at.xz*1.7+clock*.4)*.5+n(at.xz*3.9-clock*.55)*.5, r=length(q)+.16*(n(at.xz*.9)-.5)+.07*(n(at.xz*2.7)-.5), f=pow(1.-max(0.,normalize(cameraPosition-at).y),3.);
          c=mix(vec3(.10,.33,.36),vec3(.55,.80,.90),.25*w+.6*f); 
          float ring=smoothstep(.62,.95,sin(r*13.-clock*3.+w*4.)*.5+.5)*(1.-smoothstep(.3,.95,r)); c=mix(c,vec3(.92,1.,1.),.55*ring+smoothstep(.80,.90,r+.05*w)*.16);
          a=.86*(1.-smoothstep(.80,.90,r)); // 岸邊漸淺
        }
        gl_FragColor=vec4(c*(sky*.92+.02),a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  water.name = 'cliffs-water'; water.renderOrder = 3;

  // ---- 水霧
  const mp = [], mo = [];
  for (const { pool, c, w, line } of falls) for (let i = 0; i < 16 + w * 3; i++) { const a = random() * PI * 2, r = pool.r * .8 * random(), low = random() < .8; mp.push(pool.x - c.nx * pool.r * .4 + cos(a) * r, pool.y + (low ? .3 + 2.2 * random() : 3 + 7 * random()), pool.z - c.nz * pool.r * .4 + sin(a) * r); mo.push(random(), 1.6 + w * .45); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.setAttribute('own', new THREE.Float32BufferAttribute(mo, 2));
  const tall = { value:720 }, mist = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, uniforms:{ ...uniforms, tall },
    vertexShader:'attribute vec2 own; uniform float clock,tall; varying float a; void main(){ float t=fract(clock*.09+own.x); vec3 p=position+vec3(sin(own.x*40.)*1.5,2.2*t,cos(own.x*40.)*1.5)*t; vec4 e=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*e; a=.20*sin(t*3.1416)*smoothstep(2.,9.,-e.z)*(1.-smoothstep(120.,200.,-e.z)); gl_PointSize=min(tall*own.y*(1.+t)*projectionMatrix[1][1]*.5/max(1.,-e.z),500.); }',
    fragmentShader:'varying float a; uniform vec3 sky; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.92,.98,1.)*sky,a*pow(max(0.,1.-d),1.5)); }' }));
  mist.name = 'cliffs-mist'; mist.renderOrder = 4; mist.frustumCulled = false;

  // ---- 鳥：繞著三處巢崖盤旋
  const flock = [[92, 47, -250, 26], [-119, 42, -205, 34], [-690, 44, -205, 30]], N = 21, bird = new THREE.InstancedBufferGeometry(), home = [], own = [];
  bird.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, 0, 0, -.45, .8, 0, -.05, .8, 0, -.05, 0, 0, -.45, 1.55, 0, -.4, 0, 0, .5, -.8, 0, -.05, 0, 0, -.45, -.8, 0, -.05, -1.55, 0, -.4, 0, 0, -.45, 0, 0, -.4, .22, 0, -.95, -.22, 0, -.95], 3));
  for (let i = 0; i < N; i++) { const [x, y, z, r] = flock[i % 3]; home.push(x, y + 9 * random(), z, r * (.5 + .6 * random())); own.push(random() * PI * 2, .8 + .5 * random()); }
  bird.setAttribute('home', new THREE.InstancedBufferAttribute(new Float32Array(home), 4)); bird.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own), 2)); bird.instanceCount = N;
  const birds = new THREE.Mesh(bird, new THREE.ShaderMaterial({ side:THREE.DoubleSide, uniforms,
    vertexShader:`attribute vec4 home; attribute vec2 own; uniform float clock; varying float shade;
      void main(){ float t=clock*.28*own.y+own.x, flap=sin(clock*7.*own.y+own.x*9.)*smoothstep(-.2,.5,sin(clock*.4+own.x*5.)); vec3 p=position*.85; float w=abs(p.x); p.y+=w*(.18+.55*flap)*(.6+.4*w);
        float bank=.35; p.xy=mat2(cos(bank),sin(bank),-sin(bank),cos(bank))*p.xy; vec3 c=home.xyz+vec3(cos(t)*home.w,2.5*sin(t*1.7+own.x),sin(t)*home.w*.7); vec2 f=normalize(vec2(-sin(t),cos(t)*.7));
        vec3 at=c+vec3(f.y*p.x+f.x*p.z,p.y,-f.x*p.x+f.y*p.z); shade=w>1.?.25:.8; gl_Position=projectionMatrix*viewMatrix*vec4(at,1.); }`,
    fragmentShader:'varying float shade; uniform vec3 sky; void main(){ gl_FragColor=vec4(vec3(.80,.78,.74)*shade*sky,1.); }' }));
  birds.name = 'cliffs-birds'; birds.frustumCulled = false;
  return { parts:[water, mist, birds], falls,
    update(elapsed, camera, k, town) {
      const p = camera.position; clock.value = elapsed; tall.value = innerHeight;
      let near = 1e9; for (const f of falls) near = min(near, hypot(p.x - f.pool.x, p.z - f.pool.z));
      mist.visible = near < 200 && !town; let b = 1e9; for (const f of flock) b = min(b, hypot(p.x - f[0], p.z - f[2])); birds.visible = b < 320 && kit.lamp.value < .6; water.visible = !kit.inside && !town && near < 700;
    } };
}
