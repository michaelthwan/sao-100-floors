// Sword effects in four stages: charge, swing, hit, aftermath. Written from the rules in MengTo's
// game-dev-combat-skill-polish (MIT): a wide torn body with a white leading edge over a dark underlay,
// a small hot core, falling debris, low dark dust, and a mark on the ground that cools and fades.
// Reads the rule clock of combat.js and never writes to it, so damage and timing are untouched. Only the sweep is tuned. AI 協作，human_reviewed: false。
import * as THREE from 'three';

const { min, max, sin, cos, exp, PI, random, ceil, acos } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
// reach: outer edge as a multiple of the blade; deep: inner edge; lift: how far the arc opens toward the camera
const LINK = { from:.0, reach:1.12, deep:.52, lift:.10, life:.17, tone:'#4fb0ff', deepTone:'#12357c', hit:.7, ground:0 };
const LOOK = {
  slash:[LINK, LINK, { ...LINK, reach:1.18, life:.2, hit:.85 }, { ...LINK, reach:1.28, deep:.42, lift:.14, life:.24, hit:1.1 }],
  sweep:{ from:-.12, reach:1.7, deep:.26, lift:.42, life:.46, drift:.5, tone:'#2fd0ff', deepTone:'#1450d8', hit:1.5, ground:1, charge:1 },
  slant:{ from:-.3, reach:1.4, deep:.36, lift:.16, life:.3, tone:'#3f8dff', deepTone:'#111f7c', hit:1.4, ground:0, charge:1 },
  arc:{ from:-.08, reach:1.35, deep:.36, lift:.16, life:.28, tone:'#8a82ff', deepTone:'#25157a', hit:1.3, ground:0, charge:1 },
  leap:{ from:.3, reach:1.45, deep:.3, lift:.18, life:.34, tone:'#35e6a0', deepTone:'#075044', hit:1.5, ground:0, charge:1 },
};
const KEYS = 32, COLS = 150, FINE = .06, TAIL = .05;
const GATHER = 0, CORE = 1, SPARK = 2, SHARD = 3, DUST = 4, LEAF = 5, CUT = 6, GLOW = 7;
const NOISE = `float h(vec2 n){return fract(sin(dot(n,vec2(12.9898,78.233)))*43758.5453);}
float vn(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float fb(vec2 x){return vn(x)*.55+vn(x*2.1+7.)*.3+vn(x*4.3+3.)*.15;}`;

// ---- the arc. q = (along the path 0 tail..1 blade, across 0 outer edge..1 inner, age 0..1), run = metres travelled
const ARC_VS = 'attribute vec4 k;varying vec4 q;void main(){q=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const ARC_FS = `varying vec4 q;uniform vec3 tone,deepTone;uniform float under,shine;${NOISE}
void main(){
  float x=q.x,v=q.y,old=q.z,run=q.w;
  // long streaks pulled along the motion; the inner side and the tail tear away first
  float streak=fb(vec2(run*.9,v*9.)),fine=vn(vec2(run*2.6,v*34.));
  float tear=streak*.72+fine*.28;
  float reach=1.-smoothstep(.45,1.,v+(.5-tear)*.55);
  float left=smoothstep(old*1.25-.22,old*1.25+.1,tear*(1.-.45*v)+.12*x);
  float ends=smoothstep(0.,.22,x);
  float edgeSoft=smoothstep(0.,.035,v);
  float body=reach*left*ends;
  if(under>.5){ // dark ink behind, so the bright edge still reads over pale grass and sky
    float a=body*edgeSoft*smoothstep(1.,.35,v)*.62*(1.-smoothstep(.55,1.,old));
    gl_FragColor=vec4(deepTone*.55*a*shine,a);return;
  }
  float thick=mix(.05,.24,x*x)*(1.-.7*old); // the white edge swells toward the blade, never a uniform line
  float edge=(1.-smoothstep(thick*.45,thick,v))*edgeSoft*ends*left;
  float inner=smoothstep(.62,.78,fine)*smoothstep(.8,.2,v)*body*(1.-old);
  float a=clamp(body*(.86-.5*v)*(1.-old*.6)*edgeSoft+edge+inner*.6,0.,1.);
  vec3 c=mix(deepTone,tone,smoothstep(.95,.2,v+old*.25));c=mix(c,vec3(.62,.93,1.),smoothstep(.42,.05,v)*.6*(1.-old));
  c=mix(c,vec3(.72,.95,1.),inner*.8);c=mix(c,vec3(1.),edge);
  gl_FragColor=vec4(c*a*(1.+.35*edge)*shine,a*.8);
}`;
// ---- glow that climbs the blade while charging
const BLADE_VS = `uniform vec3 hilt,tip;uniform float wide;varying vec2 p;void main(){p=vec2(position.x*2.,position.y+.5);
  vec4 a=viewMatrix*vec4(hilt,1.),b=viewMatrix*vec4(tip,1.);vec2 d=b.xy-a.xy;d/=max(.001,length(d));float y=position.y*1.16+.5;
  vec4 v=mix(a,b,y);v.xy+=vec2(-d.y,d.x)*position.x*wide;v.z+=.05;gl_Position=projectionMatrix*v;}`;
const BLADE_FS = `varying vec2 p;uniform float grow,power,time,shine;uniform vec3 tone;${NOISE}
void main(){float y=(p.y-.5)*1.16+.5,on=1.-smoothstep(grow-.04,grow+.03,y),r=abs(p.x);
  float flame=vn(vec2(p.x*3.+4.,y*7.-time*9.));float core=1.-smoothstep(.06,.16,r),halo=pow(max(0.,1.-r),2.4)*(.45+.7*flame);
  float head=exp(-pow((y-grow)*14.,2.))*exp(-r*r*7.)*step(.02,grow);
  float ends=smoothstep(-.06,.05,y)*(1.-smoothstep(1.0,1.07,y));
  float a=clamp((core+halo*.8)*on*ends+head*1.2,0.,1.)*power;vec3 c=mix(tone,vec3(1.),clamp(core*on+head,0.,1.));
  gl_FragColor=vec4(c*a*shine,a*.55);}`;
// ---- small pieces, moved in the shader
const BITS_VS = `attribute vec4 a,b,c,d;uniform float now;varying vec2 p;varying vec4 tint;varying vec3 m;
void main(){
  float s=now-c.x,t=s/c.y,kind=a.w,seed=c.z,z=b.w;p=position.xy*2.;m=vec3(kind,t,seed);tint=d;
  if(t<0.||t>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 at=a.xyz;vec2 o=position.xy;vec4 v;
  if(kind<.5){ // gather: spirals from a wide shell into a point on the blade
    float k=1.-t;k=k*k;float w=t*2.6;vec3 r=b.xyz*k;r.xz=mat2(cos(w),sin(w),-sin(w),cos(w))*r.xz;at+=r;v=viewMatrix*vec4(at,1.);
    vec2 l=(viewMatrix*vec4(-b.xyz,0.)).xy;l/=max(.001,length(l));v.xy+=l*o.x*z*(2.+7.*(1.-t)*t*4.)*.5+vec2(-l.y,l.x)*o.y*z;
  }else if(kind<1.5||kind>6.5){v=viewMatrix*vec4(at,1.);v.xy+=o*z*(kind>6.5?2.:.7+1.1*sqrt(t));v.xyz*=1.-min(.6,-v.z*.2)/max(.01,length(v.xyz));}
  else if(kind>5.5){ // the cut across the target
    v=viewMatrix*vec4(at,1.);vec2 l=(viewMatrix*vec4(b.xyz,0.)).xy;l/=max(.001,length(l));float far=z*(.35+.65*smoothstep(0.,.22,t));v.xy+=l*o.x*far+vec2(-l.y,l.x)*o.y*z*.11;v.xyz*=1.-min(.7,-v.z*.25)/max(.01,length(v.xyz));}
  else{
    float slow=kind<2.5?3.4:kind<3.5?2.:kind<4.5?3.6:2.4,g=kind<2.5?7.:kind<3.5?9.:kind<4.5?-.1:4.5;
    at+=b.xyz*(1.-exp(-slow*s))/slow;at.y-=.5*g*s*s*(kind>4.5?.55:1.);at.y=max(at.y,c.w+(kind<4.5&&kind>3.5?.12:.03));
    v=viewMatrix*vec4(at,1.);
    if(kind<2.5){vec3 w=b.xyz*exp(-slow*s)-vec3(0.,g*s,0.);vec2 l=(viewMatrix*vec4(w,0.)).xy;float n=length(l);l/=max(.001,n);v.xy+=l*o.x*(.06+min(.42,n*.045))*(1.-t*.6)+vec2(-l.y,l.x)*o.y*z;}
    else if(kind<3.5||kind>4.5){float r=seed*6.28+s*(6.+9.*fract(seed*7.)),x=seed*17.+s*(5.+7.*fract(seed*13.));vec3 e=vec3(o*z*2.,0.);e.x*=kind<3.5?.16:.24;
      e.xy=mat2(cos(r),sin(r),-sin(r),cos(r))*e.xy;e.yz=mat2(cos(x),sin(x),-sin(x),cos(x))*e.yz;v=viewMatrix*vec4(at+e,1.);}
    else v.xy+=o*z*2.*(.5+1.1*sqrt(t));
  }
  gl_Position=projectionMatrix*v;
}`;
const BITS_FS = `varying vec2 p;varying vec4 tint;varying vec3 m;uniform vec3 lit;uniform float shine;${NOISE}
void main(){
  float k=m.x,t=m.y,r=length(p);vec3 c=tint.rgb;float a=0.,cover=.3;
  if(k<.5){a=(1.-smoothstep(.2,1.,abs(p.y)))*(1.-smoothstep(.3,1.,abs(p.x)))*smoothstep(0.,.25,t);c=mix(c,vec3(1.),.35+.5*t);cover=.6;}
  else if(k<1.5){ // hot core with an uneven burst, not a round disc
    float g=atan(p.y,p.x),s=vn(vec2(g*2.6+m.z*40.,m.z*9.)),e=vn(vec2(g*7.+m.z*20.,3.));float far=.22+.78*pow(s,2.4)*(.5+.8*e);
    a=(1.-smoothstep(far*.35,far,r))*(1.-smoothstep(.25,1.,t));c=mix(c,vec3(1.),1.-smoothstep(.05,.34,r+t*.35));cover=.75;}
  else if(k<2.5){a=(1.-smoothstep(.25,1.,abs(p.y)))*smoothstep(-1.,.7,p.x)*(1.-t*t);c=mix(c,vec3(1.,.97,.86),1.-t)*1.2;a*=smoothstep(.02,.12,t);cover=.35;}
  else if(k<3.5||k>4.5&&k<5.5){if(abs(p.y)+abs(p.x)*.35>1.||t<.035)discard;a=(1.-smoothstep(.72,1.,t));gl_FragColor=vec4(c*(k<4.?vec3(shine):lit)*(.75+.5*h(vec2(m.z,1.)))*a,a);return;}
  else if(k<4.5){float n=fb(p*1.5+m.z*31.+t*.4);a=smoothstep(1.,.3,r+(n-.5)*1.1)*tint.a*smoothstep(0.,.12,t)*pow(1.-t,1.5);gl_FragColor=vec4(c*lit*(.72+.55*n)*a,a);return;}
  else if(k<6.5){float w=max(0.,1.-p.x*p.x);w*=w*(1.-smoothstep(.3,1.,t));float e=abs(p.y+.16*(vn(vec2(p.x*7.,m.z*9.))-.5))/max(.001,w);a=1.-smoothstep(.5,1.,e);c=mix(c,vec3(1.),1.-smoothstep(.2,.9,e));cover=.9;}
  else{a=exp(-r*r*4.5)*(1.-t)*tint.a;cover=0.;}
  gl_FragColor=vec4(c*a*shine,a*cover);
}`;
// ---- the scar: a strip that follows the ground, hot first, then dark, then gone
const SCAR_FS = `varying vec2 q;uniform float age,sweep,shine;uniform vec3 tone;${NOISE}
void main(){
  float on=smoothstep(0.,.03,sweep-q.x)*smoothstep(0.,.05,q.x)*(1.-smoothstep(.93,1.,q.x));
  float rough=(vn(vec2(q.x*70.,q.y*5.))-.5)*.5,mid=abs(q.y-.15),swell=pow(sin(3.1416*clamp(q.x,0.,1.)),1.4);
  float scratch=smoothstep(.66,.8,vn(vec2(q.x*5.,q.y*17.+4.)))*(1.-smoothstep(.5*swell,swell,abs(q.y)));float groove=max(1.-smoothstep(.02,.02+.13*swell,mid),scratch*.6)*smoothstep(0.,.25,swell),scorch=1.-smoothstep(.1*swell,.9*swell+.01,mid+rough*.5);
  float hot=exp(-age*3.4),gone=1.-smoothstep(3.6,5.4,age);
  float dark=clamp(scorch*.2+groove*.42,0.,1.)*gone*on;
  float ember=groove*hot*(.55+.9*vn(vec2(q.x*60.,age*3.)))*on;
  gl_FragColor=vec4(vec3(.085,.06,.045)*dark+mix(tone,vec3(1.),hot*.45)*ember*shine,clamp(dark+ember*.35,0.,1.));
}`;

// shine and lit follow the time of day and are owned by combat-fx.js
export function createSlashFx({ kit, shine, lit }) {
  const { hero } = kit, group = new THREE.Group(); group.name = '刀光'; group.visible = false;
  const POOL = kit.phone ? 200 : 420, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const paint = (vertexShader, fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent:true, depthWrite:false, side:THREE.DoubleSide, toneMapped:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor, blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneFactor, ...more });
  const dyn = (n, s) => new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage);
  const now = { value:0 }, tone = { value:new THREE.Color() }, deepTone = { value:new THREE.Color() };

  const shape = new THREE.BufferGeometry(), spots = dyn(COLS * 2, 3), marks = dyn(COLS * 2, 4), order = [];
  for (let i = 0; i < COLS - 1; i++) order.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  shape.setAttribute('position', spots); shape.setAttribute('k', marks); shape.setIndex(order); shape.setDrawRange(0, 0);
  const ink = new THREE.Mesh(shape, paint(ARC_VS, ARC_FS, { tone, deepTone, shine, under:{ value:1 } })), arc = new THREE.Mesh(shape, paint(ARC_VS, ARC_FS, { tone, deepTone, shine, under:{ value:0 } }));
  const G = { hilt:{ value:new THREE.Vector3() }, tip:{ value:new THREE.Vector3() }, wide:{ value:.3 }, grow:{ value:0 }, power:{ value:0 }, time:now, tone, shine };
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paint(BLADE_VS, BLADE_FS, G));
  const plate = new THREE.InstancedBufferGeometry(); plate.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); plate.setIndex([0, 1, 2, 0, 2, 3]); plate.instanceCount = POOL;
  const slots = ['a', 'b', 'c', 'd'].map(n => { const s = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4).setUsage(THREE.DynamicDrawUsage); plate.setAttribute(n, s); return s; }); for (let i = 0; i < POOL; i++) slots[2].array[i * 4] = -99, slots[2].array[i * 4 + 1] = 1;
  const bits = new THREE.Mesh(plate, paint(BITS_VS, BITS_FS, { now, shine, lit }));
  const SEG = 72, SU = { age:{ value:99 }, sweep:{ value:0 }, tone:{ value:new THREE.Color() }, shine }, strip = new THREE.BufferGeometry(), ground = dyn((SEG + 1) * 3, 3), uv = new Float32Array((SEG + 1) * 6), idx = [];
  for (let i = 0; i <= SEG; i++) for (let j = 0; j < 3; j++) uv.set([i / SEG, j - 1], (i * 3 + j) * 2);
  for (let i = 0; i < SEG; i++) for (let j = 0; j < 2; j++) { const n = i * 3 + j; idx.push(n, n + 3, n + 1, n + 1, n + 3, n + 4); }
  strip.setAttribute('position', ground); strip.setAttribute('edge', new THREE.BufferAttribute(uv, 2)); strip.setIndex(idx);
  const scar = new THREE.Mesh(strip, paint('attribute vec2 edge;varying vec2 q;void main(){q=edge;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', SCAR_FS, SU, { polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-6 }));
  [scar, ink, bits, glow, arc].forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 6 + i; group.add(m); });
  // no point light: the floor has none, and one more light would rebuild every shader

  const V = () => new THREE.Vector3(), hilt = V(), tip = V(), along = new THREE.Vector3(1, 0, 0), h = V(), d = V(), at = V(), was = V(), to = V(), eye = V(), wide = V(), spot = V(), toward = V(), C = new THREE.Color();
  const keys = Array.from({ length:KEYS }, () => ({ h:V(), d:V(), l:1, t:-9 }));
  let count = 0, cut = null, look = LINK, next = 0, clock = 0, busy = 0, gather = 0, puff = 0, struckGround = false, sector = null, spray = 0;
  // caves and halls have a floor of their own above or below the land
  const floor = (x, z) => { const y = kit.height(x, z); return Math.abs(y - hero.y) < 1.5 ? y : hero.y; }, wild = (x, z) => kit.terrain.wild(x, z), spread = n => (random() - .5) * 2 * n, some = n => max(1, Math.round(n * (calm.matches ? .5 : 1) * (kit.phone ? .6 : 1)));
  function add(kind, p, vx, vy, vz, size, life, colour, dim = 1, wait = 0) {
    const i = next++ % POOL, [a, b, c, e] = slots; a.setXYZW(i, p.x, p.y, p.z, kind); b.setXYZW(i, vx, vy, vz, size); c.setXYZW(i, now.value + wait, life, random(), kind === DUST || kind === SHARD || kind === LEAF || kind === SPARK ? floor(p.x, p.z) : 0); e.setXYZW(i, colour[0], colour[1], colour[2], dim);
    for (const s of slots) s.needsUpdate = true; busy = max(busy, now.value + wait + life);
  }
  const EARTH = [.24, .20, .13], GREENS = [[.20, .42, .08], [.36, .58, .13], [.52, .66, .20]];

  function sample() {
    if (!hero.blade(hilt, tip)) return;
    if (count === KEYS) { keys.push(keys.shift()); count--; }
    const k = keys[count++]; k.h.copy(hilt); k.h.x -= hero.x; k.h.y -= hero.y; k.h.z -= hero.z; k.d.copy(tip).sub(hilt); k.l = k.d.length() || 1; k.d.divideScalar(k.l); k.t = clock;
    if (count > 1) { const o = keys[count - 2]; was.copy(o.h).addScaledVector(o.d, o.l); along.copy(k.h).addScaledVector(k.d, k.l).sub(was); if (along.lengthSq() > 1e-5) along.normalize(); else along.set(1, 0, 0); }
  }
  const curve = (o, a, b, c, e, u) => { const v = u * u, w = v * u, A = -.5 * w + v - .5 * u, B = 1.5 * w - 2.5 * v + 1, D = -1.5 * w + 2 * v + .5 * u, E = .5 * w - .5 * v; return o.set(a.x * A + b.x * B + c.x * D + e.x * E, a.y * A + b.y * B + c.y * D + e.y * E, a.z * A + b.z * B + c.z * D + e.z * E); };
  function draw(camera) {
    const oldest = clock - look.life; while (count > 1 && keys[1].t < oldest) { keys.push(keys.shift()); count--; }
    if (count < 2 || keys[count - 1].t < oldest) { shape.setDrawRange(0, 0); return false; }
    eye.copy(camera.position); eye.x -= hero.x; eye.y -= hero.y; eye.z -= hero.z;
    let n = 0, run = 0; const P = spots.array, K = marks.array, head = keys[count - 1].t, start = max(oldest, keys[0].t), span = max(1e-4, head - start);
    for (let i = 0; i < count - 1; i++) {
      const b = keys[i], c = keys[i + 1], a = keys[i - 1] ?? b, e = i + 2 < count ? keys[i + 2] : c, m = max(1, ceil(acos(clamp(b.d.dot(c.d), -1, 1)) / FINE));
      for (let j = 0; j <= m - (i < count - 2 ? 1 : 0) && n < COLS; j++) {
        const u = j / m, t = b.t + (c.t - b.t) * u; if (t < start - .02) continue;
        curve(h, a.h, b.h, c.h, e.h, u); curve(d, a.d, b.d, c.d, e.d, u).normalize();
        const l = b.l + (c.l - b.l) * u, x = clamp((t - start) / span), age = clamp((clock - t) / look.life), fat = sin(PI * min(1, .06 + x * .74)) ** .7;
        // the outer edge drifts outward with age; the band opens toward the camera so a level cut is not seen edge-on
        const far = l * (1 + (look.reach - 1) * fat) * (1 + (look.drift ?? .12) * age ** .7); at.copy(h).addScaledVector(d, far);
        if (n) run += at.distanceTo(was); was.copy(at);
        wide.copy(d).multiplyScalar(-(far - l * look.deep) * fat); to.copy(eye).sub(at).normalize();
        const open = look.lift * fat; wide.y -= open * (1 - Math.abs(d.y)); wide.addScaledVector(to, open * .25);
        const p = n * 6, q = n * 8; at.toArray(P, p); at.add(wide).toArray(P, p + 3); K.set([x, 0, age, run, x, 1, age, run], q); n++;
      }
    }
    // measure streaks from the blade end, so they stay put as the tail shortens
    for (let i = 0; i < n * 2; i++) K[i * 4 + 3] = run - K[i * 4 + 3] + clock * 1.5;
    shape.setDrawRange(0, max(0, n - 1) * 6); spots.needsUpdate = marks.needsUpdate = true; for (const m of [ink, arc]) { m.position.set(hero.x, hero.y, hero.z); m.updateMatrixWorld(true); } return true;
  }
  // The scar and the mown grass share one sector. It opens with the blade, right to left or left to right as measured.
  function openGround() {
    const side = Math.sign(along.x * cos(hero.yaw) - along.z * sin(hero.yaw)) || 1, half = 1.5; sector = { x:hero.x, z:hero.z, yaw:hero.yaw, side, half, t:0 };
    const P = ground.array;
    for (let i = 0; i <= SEG; i++) { const off = hero.yaw - side * (i / SEG * 2 - 1) * half, w = .3; for (let j = 0; j < 3; j++) { const r = 2.0 + (j - 1) * w, x = hero.x - sin(off) * r, z = hero.z - cos(off) * r; P.set([x, floor(x, z) + .03, z], (i * 3 + j) * 3); } }
    ground.needsUpdate = true; SU.age.value = 0; SU.sweep.value = 0; SU.tone.value.copy(tone.value);
  }
  function spraySector(step) {
    const s = sector; s.t += step; const grass = wild(s.x, s.z); SU.sweep.value = smooth(0, .15, s.t) * 1.05; SU.age.value += step;
    if (grass && s.t < .17) for (spray += step * 520 * (calm.matches || kit.phone ? .5 : 1); spray > 1; spray--) {
      const k = SU.sweep.value + spread(.05), off = s.yaw - s.side * (k * 2 - 1) * s.half, r = 1 + random() * 1.5, x = s.x - sin(off) * r, z = s.z - cos(off) * r, tx = cos(off) * s.side, tz = -sin(off) * s.side, f = 1.4 + random() * 2.6;
      spot.set(x, floor(x, z) + .16 + random() * .2, z);
      if (random() < .8) add(LEAF, spot, tx * f - sin(off) * 1.3 + spread(.8), 1.5 + random() * 2.9, tz * f - cos(off) * 1.3 + spread(.8), .045 + random() * .05, .8 + random() * .8, GREENS[random() * 3 | 0]);
      else add(DUST, spot, -sin(off) * 2.4 + tx, .25 + random() * .3, -cos(off) * 2.4 + tz, .24 + random() * .2, .9 + random() * .5, EARTH, .3);
    }
  }
  return {
    group, along,
    swing(w, move, step = 0) { cut = w; count = 0; struckGround = false; look = move === 'slash' ? LOOK.slash[clamp(step, 0, 3)] : LOOK[move] ?? LOOK.slant; tone.value.set(look.tone); deepTone.value.set(look.deepTone); },
    rest() { cut = null; count = 0; G.power.value = 0; },
    hit(e) {
      const g = e.foe.size, k = look.hit * (e.kill ? 1.15 : 1); toward.set(hero.x - e.x, 0, hero.z - e.z).normalize(); eye.copy(kit.camera.position).sub(spot.set(e.x, e.y, e.z)).setY(0).normalize();
      const beside = Math.sign((e.foe.x - hero.x) * eye.z - (e.foe.z - hero.z) * eye.x || 1) * .26 * g, s = .22 * g; spot.set(e.x + (toward.x + eye.x) * s + eye.z * beside, e.y + .12 * g, e.z + (toward.z + eye.z) * s - eye.x * beside); const p = at.copy(spot), blue = C.set(look.tone).toArray();
      add(CORE, p, 0, 0, 0, .62 * k, .1 + .05 * k, blue); add(CUT, p, along.x, along.y, along.z, 1.5 * k, .16 + .07 * k, blue); add(GLOW, p, 0, 0, 0, 1.1 * k, .16, blue, .4);
      for (let i = some(9 + 13 * k); i--;) { const f = 3 + random() * 6 * k; add(SPARK, p, along.x * f + spread(1.8), along.y * f + 1.2 + spread(1.8), along.z * f + spread(1.8), .018 + .016 * random(), .22 + random() * .28, [1, .78, .36]); }
      for (let i = some(5 + 15 * k); i--;) { const f = 1.2 + random() * 3.6 * k; add(SHARD, p, along.x * f - toward.x * random() * 1.8 + spread(1.1), 1.2 + random() * 2.6, along.z * f - toward.z * random() * 1.8 + spread(1.1), .05 + .05 * random(), .7 + random() * .7, i % 3 ? blue : [.5, .92, 1]); }
      if (k > 1 && wild(e.x, e.z)) { spot.set(e.x, floor(e.x, e.z) + .15, e.z); for (let i = some(9); i--;) { const q = random() * 6.28; add(DUST, spot, cos(q) * 1.9 + along.x, .3, sin(q) * 1.9 + along.z, .3 + random() * .2, .8 + random() * .5, EARTH, .32); } }
    },
    update(still, camera, fight, dt = still) {
      clock += still; now.value += max(still, dt * .22);   // pieces creep on during hit stop
      const mine = cut && fight.swing === cut;
      // 1 charge
      if (mine && look.charge && cut.t < cut.start + cut.active * .4 && hero.blade(hilt, tip)) {
        const u = clamp(cut.t / cut.start); G.hilt.value.copy(hilt).lerp(tip, .04); G.tip.value.copy(tip); G.grow.value = smooth(0, .72, u) * 1.12; G.power.value = smooth(0, .12, u) * (1 - smooth(cut.start, cut.start + cut.active * .4, cut.t)); G.wide.value = .62 + .4 * smooth(.5, 1, u);
        if (still && u < .8) for (gather += still * 230 * (kit.phone ? .6 : 1); gather > 1; gather--) { spot.copy(hilt).lerp(tip, .2 + .8 * random()); const g = random() * 6.28, r = .7 + random() * .7; add(GATHER, spot, cos(g) * r, spread(.8) + .2, sin(g) * r, .035 + random() * .03, .12 + random() * .1, C.set(look.tone).toArray()); }
        if (still && look.ground && u < .7 && wild(hero.x, hero.z) && (puff -= still) <= 0) { puff = .035; for (let i = 0; i < 3; i++) { const g = random() * 6.28; spot.set(hero.x + cos(g) * .4, hero.y + .1, hero.z + sin(g) * .4); add(DUST, spot, cos(g) * 2.2, .15, sin(g) * 2.2, .16, .5, EARTH, .22); } }
      } else G.power.value *= exp(-dt * 30);
      glow.visible = G.power.value > .01;
      // 2 swing
      if (mine && cut.t >= cut.start + cut.active * look.from && cut.t < cut.start + cut.active + TAIL) { if (still) sample(); }
      if (mine && look.ground && !struckGround && count > 2 && cut.t >= cut.start) { struckGround = true; openGround(); }
      if (cut && (fight.swing !== cut || cut.t >= cut.start + cut.active + TAIL)) cut = null;
      ink.visible = arc.visible = draw(camera);
      // 3 aftermath
      if (sector) { if (still) spraySector(still); if (SU.age.value > 5.5) sector = null; } scar.visible = !!sector;
      bits.visible = now.value < busy; group.visible = glow.visible || arc.visible || scar.visible || bits.visible;
    },
  };
}
