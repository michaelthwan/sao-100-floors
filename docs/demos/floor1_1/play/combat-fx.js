// 戰鬥的畫面效果：刀光、命中的光和碎片、塵土。全部由程式計算，沒有貼圖。
// 共兩個網格，各一次繪製；不用時隱藏，繪製次數不增加。AI 協作，human_reviewed: false。
import * as THREE from 'three';

const { min, max, sin, cos, exp, PI, random, hypot, ceil, acos } = Math;
// 各刀的刀光。from 為有效時間過了多少才出現，之前劍仍在身後。wide 為月牙最闊處佔劍身的比例，life 為每一點由出現到消失的秒數，tone 為顏色，echo 為第二條細線，hit 為命中的輕重
const CUTS = [
  { from:0, wide:.52, life:.13, tone:'#58b4ff', echo:0, hit:.62 }, { from:.05, wide:.56, life:.13, tone:'#58b4ff', echo:0, hit:.7 },
  { from:.4, wide:.68, life:.17, tone:'#4aa6ff', echo:.35, hit:.9 }, { from:.38, wide:.8, life:.2, tone:'#3f98ff', echo:.8, hit:1.25 }];
const SKILL = { from:-.3, wide:.92, life:.24, tone:'#2f7dff', echo:1, hit:1.35 };
// 各招劍技的顏色和闊度。from 為負數時起手末段已有刀光
const TECH = { slant:SKILL, sweep:{ ...SKILL, from:-.1, wide:.95, life:.26, tone:'#27c3ff', hit:1.25 }, arc:{ ...SKILL, from:-.08, wide:.8, life:.2, tone:'#7f7bff', hit:1.2 }, leap:{ ...SKILL, from:.3, wide:.95, life:.3, tone:'#35e6a0', hit:1.45 } };
const TAIL = .035;   // 有效時間後再取樣多少秒
const KEYS = 24, FINE = .07;    // 最多記住多少個劍的位置；兩點之間每隔多少弧度補一點
const COLS = 140;
const STAR = 0, MARK = 1, SPARK = 2, SHARD = 3, DUST = 4, LEAF = 5, RING = 6;
const EARTH = [.40, .37, .25], GRASS = [.33, .50, .13];

const RIBBON_VS = 'attribute vec3 k;varying vec3 q;void main(){q=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// q.x 沿刀路（0 為尾，1 為劍），q.y 由刃（0）向內（1），q.z 為年紀（0 至 1）
const RIBBON_FS = `varying vec3 q;uniform vec3 tone;uniform float echo,power;
float h(float n){return fract(sin(n*78.233)*43758.5);}
float grain(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
void main(){
  float v=q.y,w=fwidth(v)*1.2,old=q.z,line=1.-smoothstep(.055,.055+w+.03,v);
  float g=grain(v*17.+3.)*.6+grain(v*41.)*.4,body=pow(max(0.,1.-v),1.35)*(.42+.8*g);
  float second=echo*(1.-smoothstep(.012,.03+w,abs(v-.2)))*.6;
  float tail=smoothstep(0.,.45,q.x),gone=1.-smoothstep(.35,1.,old);
  body*=smoothstep(old*.9-.15,old*.9+.12,g+.25*(1.-v));
  float a=clamp(line+second+body*.8,0.,1.)*tail*gone;
  vec3 c=mix(tone*(.75+1.*body),vec3(.93,.98,1.),clamp(line+second*.8+body*body*.35,0.,1.))*(1.+1.1*line);
  gl_FragColor=vec4(c*a*power,a*.72);
}`;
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
  const power = { value:1 }, lit = { value:new THREE.Color(1, 1, 1) }, U = { tone:{ value:new THREE.Color() }, echo:{ value:0 }, power }, now = { value:0 };

  // ---- 刀光的網格：每欄兩點，刃和內側
  const shape = new THREE.BufferGeometry(), spots = new THREE.BufferAttribute(new Float32Array(COLS * 6), 3).setUsage(THREE.DynamicDrawUsage), marks = new THREE.BufferAttribute(new Float32Array(COLS * 6), 3).setUsage(THREE.DynamicDrawUsage), order = [];
  for (let i = 0; i < COLS - 1; i++) order.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
  shape.setAttribute('position', spots); shape.setAttribute('k', marks); shape.setIndex(order); shape.setDrawRange(0, 0);
  const ribbon = new THREE.Mesh(shape, paint(RIBBON_VS, RIBBON_FS, U));
  // ---- 光點、碎片和塵土：一個實例網格，飛行由著色器計算，只在產生時寫入
  const plate = new THREE.InstancedBufferGeometry(); plate.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); plate.setIndex([0, 1, 2, 0, 2, 3]); plate.instanceCount = POOL;
  const slots = ['a', 'b', 'c', 'd'].map(n => { const s = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4).setUsage(THREE.DynamicDrawUsage); plate.setAttribute(n, s); return s; }); slots[2].array.fill(-9);
  const bits = new THREE.Mesh(plate, paint(BITS_VS, BITS_FS, { now, power, lit }));
  for (const m of [ribbon, bits]) { m.frustumCulled = false; group.add(m); } ribbon.renderOrder = 5; bits.renderOrder = 4;
  // main.js 稍後才交出 kit.compile
  Promise.resolve().then(() => kit.compile(group)).then(() => kit.scene.add(group), () => kit.scene.add(group));

  const V = () => new THREE.Vector3(), hilt = V(), tip = V(), along = new THREE.Vector3(1, 0, 0), out = V(), spot = V(), way = V(), toward = V(), h = V(), d = V(), tint = new THREE.Color();
  // 劍的位置以人的腳底為原點，所以踏前時刀光跟着人
  const keys = Array.from({ length:KEYS }, () => ({ h:V(), d:V(), l:1, t:-9 }));
  let count = 0, cut = null, look = CUTS[0], next = 0, busy = 0, gleam = 0, roll = null, air = 0, clock = 0;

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

  // ---- 刀光：由記住的劍的位置重畫整條曲線，每幀都補成圓滑的弧
  function sample() {
    if (!hero.blade(hilt, tip)) return;
    if (count === KEYS) { keys.push(keys.shift()); count--; }
    const k = keys[count++]; k.h.copy(hilt); k.h.x -= hero.x; k.h.y -= hero.y; k.h.z -= hero.z; k.d.copy(tip).sub(hilt); k.l = k.d.length() || 1; k.d.divideScalar(k.l); k.t = clock;
    if (count > 1) { const o = keys[count - 2]; way.copy(o.h).addScaledVector(o.d, o.l); along.copy(k.h).addScaledVector(k.d, k.l).sub(way); if (along.lengthSq() > 1e-5) along.normalize(); else along.set(1, 0, 0); }
  }
  const curve = (to, a, b, c, e, u) => { const v = u * u, w = v * u, A = -.5 * w + v - .5 * u, B = 1.5 * w - 2.5 * v + 1, C = -1.5 * w + 2 * v + .5 * u, D = .5 * w - .5 * v; return to.set(a.x * A + b.x * B + c.x * C + e.x * D, a.y * A + b.y * B + c.y * C + e.y * D, a.z * A + b.z * B + c.z * C + e.z * D); };
  function draw() {
    const oldest = clock - look.life; while (count > 1 && keys[1].t < oldest) { keys.push(keys.shift()); count--; }
    if (count < 2 || keys[count - 1].t < oldest) { shape.setDrawRange(0, 0); return false; }
    let n = 0; const P = spots.array, K = marks.array, head = keys[count - 1].t, start = max(oldest, keys[0].t), span = max(1e-4, head - start);
    for (let i = 0; i < count - 1; i++) {
      const b = keys[i], c = keys[i + 1], a = keys[i - 1] ?? b, e = i + 2 < count ? keys[i + 2] : c, m = max(1, ceil(acos(max(-1, min(1, b.d.dot(c.d)))) / FINE));
      for (let j = 0; j <= m - (i < count - 2 ? 1 : 0) && n < COLS; j++) {
        const u = j / m, t = b.t + (c.t - b.t) * u; if (t < start - .02) continue;
        curve(h, a.h, b.h, c.h, e.h, u); curve(d, a.d, b.d, c.d, e.d, u).normalize(); const l = b.l + (c.l - b.l) * u, x = max(0, min(1, (t - start) / span));
        // 月牙：尾尖，中後段最闊，到劍身處稍窄
        const wide = look.wide * l * sin(PI * min(1, .03 + x * .72)) ** .85;
        for (let s = 0; s < 2; s++) { const r = l * 1.015 - s * wide, q = (n * 2 + s) * 3; P[q] = h.x + d.x * r; P[q + 1] = h.y + d.y * r; P[q + 2] = h.z + d.z * r; K[q] = x; K[q + 1] = s; K[q + 2] = max(0, min(1, (clock - t) / look.life)); }
        n++;
      }
    }
    shape.setDrawRange(0, (n - 1) * 6); spots.needsUpdate = marks.needsUpdate = true; ribbon.position.set(hero.x, hero.y, hero.z); ribbon.updateMatrixWorld(true); return true;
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
    group, along, get alive() { return group.visible; },
    // w 為規則的 fight.swing，step 為連斬的第幾刀（0 起），劍技為 -1
    swing(w, move, step = 0) { cut = w; count = 0; look = move === 'slash' ? CUTS[max(0, min(CUTS.length - 1, step))] : TECH[move] ?? SKILL; U.tone.value.set(look.tone); U.echo.value = look.echo; },
    rest() { cut = null; },
    // e 為規則的命中事件：{ foe, damage, kill, x, y, z }
    hit(e) {
      const k = look.hit * (e.kill ? 1.15 : 1), big = k > 1.1 || e.kill, g = e.foe.size; toward.set(hero.x - e.x, .25, hero.z - e.z).normalize();
      // 接觸點在身體表面，由人的一側移向鏡頭的一側，不會藏在人的背後
      way.copy(kit.camera.position).sub(spot.set(e.x, e.y, e.z)).setY(0).normalize(); const s = .22 * g; const beside = Math.sign((e.foe.x - hero.x) * way.z - (e.foe.z - hero.z) * way.x || 1) * .26 * g; spot.set(e.x + (toward.x + way.x) * s + way.z * beside, e.y + .12 * g, e.z + (toward.z + way.z) * s - way.x * beside);
      const p = out.copy(spot), blue = tint.set(look.tone).toArray();
      add(STAR, p, along.x, along.y, along.z, big ? 1 : .24 + .14 * k, .1 + .05 * k, blue, 0, big ? 1 : 0); add(MARK, p, along.x, along.y, along.z, big ? 2.4 : .8 + .55 * k, .13 + .08 * k, blue);
      if (e.kill || look.hit > 1.2 && look.from !== .38) add(RING, p, 0, 0, 0, .8 * k, .22, blue);
      // 火花順着刀路飛出；薄片較慢，向四面散開
      for (let i = some(6 + 11 * k); i--;) { const f = 2.5 + random() * 5 * k; add(SPARK, p, along.x * f + toward.x * random() * 2 + spread(1.7), along.y * f + .8 + spread(1.7), along.z * f + toward.z * random() * 2 + spread(1.7), .018 + .012 * random(), .16 + random() * .2, [1, .84, .5], .2 + .16 * k); }
      for (let i = some(3 + 8 * k); i--;) { const f = .8 + random() * 2.8 * k; add(SHARD, p, along.x * f + spread(1.3), along.y * f * .6 + .9 + random() * 1.3, along.z * f + spread(1.3), .035 + .075 * random() ** 2 * (.6 + .6 * k), .4 + random() * .4, i % 3 ? blue : [.5, .92, 1]); }
    },
    // 看準的閃避：腳邊一個光圈和幾塊薄片
    evade() { spot.set(hero.x, hero.y + .9, hero.z); out.copy(spot); const c = [.45, .8, 1]; add(RING, out, 0, 0, 0, 1.15, .32, c); for (let i = some(7); i--;) add(SHARD, out, spread(2.6), .6 + random() * 1.6, spread(2.6), .04 + random() * .05, .4 + random() * .25, c); },
    // still 為 0 時停住（頓幀、暫停）；dt 為真正的時間，頓幀時光點仍慢慢散開
    update(still, camera, fight, dt = still) {
      clock += still; now.value += max(still, dt * .3);
      const sun = kit.sun, bright = min(1, sun.intensity / 3); power.value = .5 + .5 * bright; lit.value.copy(sun.color).multiplyScalar(.12 + .95 * bright);
      // 劍技起手時劍身聚光
      if (still && cut && cut.link < 0 && fight.swing === cut && cut.t < cut.start && (gleam -= still) <= 0 && hero.blade(hilt, tip)) { gleam = .028; const c = tint.set(look.tone).toArray(), u = .25 + .75 * random(); spot.copy(hilt).lerp(tip, u); along.copy(tip).sub(hilt).normalize(); add(STAR, spot, along.x, along.y, along.z, .16 + .2 * cut.t / cut.start, .13, c, 0, 0); add(SHARD, spot, spread(.7), .3 + random() * .5, spread(.7), .02 + .02 * random(), .3, c); }
      // 刀光：起手末段開始，收招初段結束
      if (cut && fight.swing === cut && cut.t >= cut.start + cut.active * look.from && cut.t < cut.start + cut.active + TAIL) { if (still) sample(); }
      else if (cut && (fight.swing !== cut || cut.t >= cut.start + cut.active + TAIL)) cut = null;
      // 閃避起步和落地
      if (fight.roll !== roll) { roll = fight.roll; if (roll) dust(hero.x, hero.y, hero.z, -roll.x * 2.6, -roll.z * 2.6, 7, .34, .2); }
      if (kit.walk.grounded === false) air += still; else { if (air > .28) dust(hero.x, hero.y, hero.z, 0, 0, 6, .32, .4); air = 0; }
      if (still) for (const a of kit.areas.beasts?.foes ?? []) if (a.kind === 'boar' && (a.foe.state !== 'idle' || a.fx)) hooves(a, still);
      ribbon.visible = draw(); bits.visible = now.value < busy; group.visible = ribbon.visible || bits.visible;
    },
  };
}
