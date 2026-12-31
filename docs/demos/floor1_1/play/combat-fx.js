// 戰鬥的畫面效果：腳邊和野豬的塵土、看準的閃避。刀光和命中在 slash-fx.js。全部由程式計算，沒有貼圖。
// 塵土為一個網格，不用時隱藏。AI 協作，human_reviewed: false。
import * as THREE from 'three';
import { createSlashFx } from '../techniques/sword.js';

const { min, max, sin, cos, random } = Math;
const STAR = 0, MARK = 1, SPARK = 2, SHARD = 3, DUST = 4, LEAF = 5, RING = 6;
const EARTH = [.40, .37, .25], GRASS = [.33, .50, .13];

const BITS_VS = `attribute vec4 a,b,c,d;uniform float now;varying vec2 p;varying vec4 tint;varying vec3 m;
void main(){
  float t=(now-c.x)/c.y,s=now-c.x,kind=a.w,seed=c.z;p=position.xy*2.;m=vec3(kind,t,seed);tint=d;
  if(t<0.||t>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float slow=kind<3.5&&kind>1.5?3.2:kind>4.5&&kind<5.5?2.6:4.5,heavy=kind>1.5&&kind<2.5?5.:kind>2.5&&kind<3.5?2.2:kind>4.5&&kind<5.5?4.2:-.25;
  vec3 at=a.xyz;if(kind>1.5&&kind<5.5){at+=b.xyz*(1.-exp(-slow*s))/slow;at.y-=.5*heavy*s*s;}
  vec4 v=viewMatrix*vec4(at,1.);vec2 o=position.xy;float z=b.w;
  if(kind<.5){vec2 l=(viewMatrix*vec4(b.xyz,0.)).xy;l/=max(.001,length(l));v.xy+=(l*o.x+vec2(-l.y,l.x)*o.y)*z*(.55+.45*smoothstep(0.,.25,t))*2.;}
  else if(kind<2.5){
    vec3 way=kind<1.5?b.xyz:b.xyz*exp(-slow*s)-vec3(0.,heavy*s,0.);vec2 l=(viewMatrix*vec4(way,0.)).xy;float n=length(l);l=n>.001?l/n:vec2(1.,0.);
    float far=kind<1.5?z*(.45+.55*smoothstep(0.,.3,t)):c.w*(.35+.65*(1.-t))*clamp(n*.35,.4,1.2),thin=kind<1.5?z*.085:z;
    v.xy+=l*o.x*far+vec2(-l.y,l.x)*o.y*thin;
  }else if(kind<3.5||kind>4.5&&kind<5.5){
    float r=seed*6.28+s*(3.+7.*fract(seed*7.)),x=seed*17.+s*(4.+6.*fract(seed*13.));vec3 e=vec3(o*z*(1.-.55*t*t)*2.,0.);
    if(kind>4.5)e.x*=.28;e.xy=mat2(cos(r),sin(r),-sin(r),cos(r))*e.xy;e.yz=mat2(cos(x),sin(x),-sin(x),cos(x))*e.yz;v=viewMatrix*vec4(at+e,1.);
  }else v.xy+=o*z*2.*(kind<4.5?.45+.75*sqrt(t):.25+.75*(1.-pow(1.-t,3.)));
  // 命中的光稍微移近鏡頭，不會被毛和身體切開。沿視線移動，畫面上的位置和大小不變
  if(kind<1.5||kind>5.5)v.xyz*=1.-min(.7,-v.z*.3)/max(.01,length(v.xyz));
  gl_Position=projectionMatrix*v;
}`;
const BITS_FS = `varying vec2 p;varying vec4 tint;varying vec3 m;uniform float power;uniform vec3 lit;
float h(vec2 n){return fract(sin(dot(n,vec2(12.9,78.2)))*43758.5);}
float cloud(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){
  float t=m.y,r=length(p),a=0.,cover=.35;vec3 c=tint.rgb;
  if(m.x<.5){ // 接觸的一點：小光核，和順着刀路的長芒。d.w 為橫芒的強弱，輕擊沒有橫芒
    float core=exp(-r*r*46.);vec2 q=p;
    float ray=max(exp(-abs(q.y)*42.)*pow(max(0.,1.-abs(q.x)),2.5),tint.a*exp(-abs(q.x)*54.)*pow(max(0.,1.-abs(q.y)*1.5),2.5));
    a=(core*1.3+ray)*(1.-t)*(1.-t);c=mix(c,vec3(1.),clamp(core*1.5+ray*.7,0.,1.))*1.7;
  }else if(m.x<1.5){ // 斬痕：兩端尖的細線，由中間收窄
    float w=max(0.,1.-p.x*p.x)*(1.-smoothstep(.25,1.,t)),e=abs(p.y)/max(.001,w*.55);
    a=(1.-smoothstep(.55,1.,e))*.9;c=mix(c,vec3(1.),1.-smoothstep(.1,.8,e))*1.15;cover=.8;
  }else if(m.x<2.5){a=(1.-smoothstep(.3,1.,abs(p.y)))*smoothstep(-1.,.8,p.x)*(1.-t*t);c=mix(c,vec3(1.),.45)*1.6;
  }else if(m.x<3.5||m.x>4.5&&m.x<5.5){ // 不規則的三邊或四邊薄片，邊較亮
    float far=-1.,n=m.z>.45?4.:3.;for(float i=0.;i<4.;i++){if(i>=n)break;float g=(i+.35*h(vec2(m.z,i)))*6.2832/n;far=max(far,dot(p,vec2(cos(g),sin(g)))-(.42+.3*h(vec2(i,m.z))));}
    if(far>0.)discard;float edge=smoothstep(-.17,-.02,far);
    if(m.x<4.){a=(.34+.66*edge)*(1.-smoothstep(.55,1.,t));c=mix(c,vec3(.85,.97,1.),edge*.8)*(1.+.5*edge);}
    else{gl_FragColor=vec4(c*lit*(.8+.4*edge),1.)*(1.-smoothstep(.75,1.,t));return;}
  }else if(m.x<4.5){float n=cloud(p*1.7+m.z*31.)*.6+cloud(p*3.9+m.z*17.)*.4;a=smoothstep(1.,.25,r+(n-.5)*.75)*tint.a*smoothstep(0.,.08,t)*pow(1.-t,1.6);gl_FragColor=vec4(c*lit*(.82+.36*n)*a,a);return;
  }else{float w=mix(.055,.01,t);a=(1.-smoothstep(w*.4,w,abs(r-.88)))*(1.-t)*(1.-t)*.6;}
  a=min(a,1.);gl_FragColor=vec4(c*a*power,a*cover);
}`;

export function createFx({ kit }) {
  const { hero } = kit, group = new THREE.Group(); group.name = '戰鬥效果'; group.visible = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), POOL = kit.phone ? 90 : 180, thin = kit.phone ? .55 : 1;
  // 預乘的顏色：亮的部分加光，另蓋住少許背景，在草地上才夠清楚。底片的 alpha 加大，令效果和身體一樣不受動態模糊影響（見 film.js）
  const paint = (vertexShader, fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent:true, depthWrite:false, side:THREE.DoubleSide, toneMapped:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor, blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneFactor });
  const power = { value:1 }, lit = { value:new THREE.Color(1, 1, 1) }, now = { value:0 };

  // ---- 光點、碎片和塵土：一個實例網格，飛行由著色器計算，只在產生時寫入
  const plate = new THREE.InstancedBufferGeometry(); plate.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); plate.setIndex([0, 1, 2, 0, 2, 3]); plate.instanceCount = POOL;
  const slots = ['a', 'b', 'c', 'd'].map(n => { const s = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4).setUsage(THREE.DynamicDrawUsage); plate.setAttribute(n, s); return s; }); slots[2].array.fill(-9);
  const bits = new THREE.Mesh(plate, paint(BITS_VS, BITS_FS, { now, power, lit }));
  bits.frustumCulled = false; bits.renderOrder = 4; group.add(bits);
  const slash = createSlashFx({ kit, shine:power, lit });
  // main.js 稍後才交出 kit.compile
  for (const g of [group, slash.group]) Promise.resolve().then(() => kit.compile(g)).then(() => kit.scene.add(g), () => kit.scene.add(g));

  const V = () => new THREE.Vector3(), out = V(), spot = V();
  let next = 0, busy = 0, roll = null, air = 0;

  // vx、vy、vz 對光點為速度，對斬痕為方向
  function add(kind, p, vx, vy, vz, size, life, colour, more = 0, dim = 1) {
    const i = next++ % POOL, [a, b, c, e] = slots; a.setXYZW(i, p.x, p.y, p.z, kind); b.setXYZW(i, vx, vy, vz, size); c.setXYZW(i, now.value, life, random(), more); e.setXYZW(i, colour[0], colour[1], colour[2], dim);
    for (const s of slots) s.needsUpdate = true; busy = max(busy, now.value + life);
  }
  const spread = n => (random() - .5) * 2 * n, some = n => max(1, Math.round(n * thin * (calm.matches ? .5 : 1)));
  // 腳邊的塵土和草屑。x、z 為方向（公尺／秒），n 為多少團
  function dust(x, y, z, vx, vz, n, size, wide = .25, grass = 1) {
    if (!kit.terrain.wild(x, z)) return;
    for (let i = some(n); i--;) { spot.set(x + spread(wide), y + .1 + random() * .15, z + spread(wide)); add(DUST, spot, vx * (.5 + random()) + spread(.7), .35 + random() * .7, vz * (.5 + random()) + spread(.7), size * (.7 + random() * .6), .45 + random() * .35, EARTH, 0, .34); }
    for (let i = some(n * grass); i--;) { spot.set(x + spread(wide), y + .15, z + spread(wide)); add(LEAF, spot, vx * random() * 1.3 + spread(1.5), 1.6 + random() * 1.8, vz * random() * 1.3 + spread(1.5), .05 + random() * .05, .5 + random() * .3, GRASS); }
  }

  // ---- 野豬的塵土：踏地、衝刺、煞停
  function hooves(a, dt) {
    const f = a.foe, s = sin(a.yaw), c = cos(a.yaw), g = a.size, w = a.fx ??= { state:'', t:0, puff:0 };
    if (Math.abs(a.x - hero.x) + Math.abs(a.z - hero.z) < 40) {
      const front = .55 * g, rear = -.5 * g;
      if (f.state === 'warn') { if (w.state === 'warn' && w.t < .36 && f.t >= .36) dust(a.x + s * front, a.y, a.z + c * front, 0, 0, 7, .34 * g, .35); else if (f.t > .42 && (w.puff -= dt) <= 0) { w.puff = .11; dust(a.x + s * front * .7, a.y, a.z + c * front * .7, -s * 2.4, -c * 2.4, 2, .24 * g, .15); } }
      else if (f.state === 'charge') { if (w.state !== 'charge') { dust(a.x + s * rear, a.y, a.z + c * rear, -s * 3, -c * 3, 9, .42 * g, .3); w.puff = .06; } else if ((w.puff -= dt) <= 0) { w.puff = .065; dust(a.x + s * rear, a.y, a.z + c * rear, -s * 1.2, -c * 1.2, 2, .36 * g, .22, .8); } }
      else if (f.state === 'rest' && f.t < .38 && (w.puff -= dt) <= 0) { w.puff = .05; dust(a.x + s * front, a.y, a.z + c * front, s * 3, c * 3, 2, .34 * g, .3); }
      else if (f.state === 'stagger' && w.state !== 'stagger') dust(a.x, a.y, a.z, 0, 0, 4, .3 * g, .4, .5);
    }
    w.state = f.state; w.t = f.t;
  }

  return {
    group, along:slash.along, get alive() { return group.visible; },
    // w 為規則的 fight.swing，step 為連斬的第幾刀（0 起），劍技為 -1。e 為規則的命中事件：{ foe, damage, kill, x, y, z }
    swing:slash.swing, rest:slash.rest, hit:slash.hit,
    // 看準的閃避：腳邊一個光圈和幾塊薄片
    evade() { spot.set(hero.x, hero.y + .9, hero.z); out.copy(spot); const c = [.45, .8, 1]; add(RING, out, 0, 0, 0, 1.15, .32, c); for (let i = some(7); i--;) add(SHARD, out, spread(2.6), .6 + random() * 1.6, spread(2.6), .04 + random() * .05, .4 + random() * .25, c); },
    // still 為 0 時停住（頓幀、暫停）；dt 為真正的時間，頓幀時光點仍慢慢散開
    update(still, camera, fight, dt = still) {
      slash.update(still, camera, fight, dt); now.value += max(still, dt * .3);
      const sun = kit.sun, bright = min(1, sun.intensity / 3); power.value = .5 + .5 * bright; lit.value.copy(sun.color).multiplyScalar(.12 + .95 * bright);
      // 閃避起步和落地
      if (fight.roll !== roll) { roll = fight.roll; if (roll) dust(hero.x, hero.y, hero.z, -roll.x * 2.6, -roll.z * 2.6, 7, .34, .2); }
      if (kit.walk.grounded === false) air += still; else { if (air > .28) dust(hero.x, hero.y, hero.z, 0, 0, 6, .32, .4); air = 0; }
      if (still) for (const a of kit.areas.beasts?.foes ?? []) if (a.kind === 'boar' && (a.foe.state !== 'idle' || a.fx)) hooves(a, still);
      group.visible = bits.visible = now.value < busy;
    },
  };
}
