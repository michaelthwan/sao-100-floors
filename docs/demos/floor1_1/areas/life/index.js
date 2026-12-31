// 鎮上的生氣：白鴿、炊煙、花瓣、螢火蟲和聲音。
// 只有兩個網格：鴿群一個，煙、花瓣、螢火蟲和鴿影合為一個。動作全部由著色器計算。
import * as THREE from 'three';
import { createSound } from './life-sound.js';
import { FLIGHT, GROUPS, birdGeometry, flightCode, flockUniforms } from '../../shared/routes/life-birds.js';

const { sin, cos, atan2, PI, hypot, min, max, floor } = Math;
const HEARTHS = 40, PUFFS = 13;       // 同時冒煙的煙囪，和每條煙柱的煙團
const PETALS = 150, FLIES = 170;
const RIDGE = 88.2, RIDGE_Y = 19.79; // 迴廊屋脊的半徑和高度

export async function build(kit) {
  const group = kit.townGroup(), random = kit.randomizer(606), { town } = kit;
  const flock = flockUniforms(), { from, to, clock } = flock;

  // ---- 鴿群。前三組在地面，後兩組在迴廊屋脊；入夜後地面的也飛上屋脊。
  const state = GROUPS.map((g, i) => ({ a:0, turn:i % 2 ? 1 : -1, rest:40 + random() * 60, aimed:false, high:g.roof }));
  const opening = .24;   // 避開南北開口，弧度
  const roofAngle = a => { a = (a % PI + PI) % PI; return min(PI - opening, max(opening, a)); };
  function perch(i, vector, angle, camera) {
    if (state[i].high) {
      const half = angle - floor(angle / PI) * PI, side = angle - half;
      const a = side + roofAngle(half);
      vector.set(sin(a) * RIDGE, RIDGE_Y, cos(a) * RIDGE, .19);
      return;
    }
    let r = 24 + random() * 34, a = angle;
    for (let k = 0; k < 8; k++) {
      vector.set(sin(a) * r, .02, cos(a) * r, 3.4);
      if (!camera || hypot(vector.x + kit.TX - camera.position.x, vector.z + kit.TZ - camera.position.z) > 17) break;
      r = r > 41 ? r - 18 : r + 18; a += .35;
    }
  }
  const starts = [2.55, 4.4, .9, 3.75, 2.2];
  function settle() {
    GROUPS.forEach((g, i) => { state[i].high = g.roof || kit.lamp.value > .6; perch(i, from[i], starts[i]); to[i].copy(from[i]); clock[i] = -1; });
  }
  settle();
  // 系統要求減少動態時：鴿子不起飛，炊煙靜止，花瓣和螢火蟲隱藏。設定可隨時更改。
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function takeOff(i) {
    if (calm.matches || clock[i] >= 0) return false;
    clock[i] = 0;
    state[i].a = atan2(from[i].x, from[i].z);
    state[i].aimed = false;
    flock.sense[i] = state[i].turn = -state[i].turn;
    return true;
  }
  const { geometry:birds, seats } = birdGeometry(random), shared = { from:{ value:from }, to:{ value:to }, clock:{ value:clock }, sense:{ value:flock.sense }, time:{ value:0 } };
  const feather = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.85, side:THREE.DoubleSide });
  feather.customProgramCacheKey = () => 'life-bird';
  feather.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = 'attribute vec4 seat; attribute vec3 open; attribute float limb; varying vec3 vCoat;\n' + flightCode + s.vertexShader
      .replace('#include <beginnormal_vertex>', `
        vec3 place, ahead; float air;
        fly(seat, place, ahead, air);
        float seed=seat.y, peck=(1.-air)*smoothstep(.46,.52,fract(time*.24+seed*7.))*(1.-smoothstep(.93,.99,fract(time*.24+seed*7.)))*step(.35,fract(seed*13.7+floor(time*.24+seed*7.)*.37))*step(seat.x,2.5);
        vec3 p=mix(position,open,air), n0=normal;
        // 拍翼：起飛和爬升時急，盤旋時多滑翔
        float strong=mix(.35,1.,smoothstep(-.02,.10,ahead.y))*mix(1.,.5+.5*sin(time*.9+seed*40.),.7);
        float beat=sin(time*(19.+4.*seed)+seed*60.)*strong+.18*(1.-strong);
        if(limb>1.5&&limb<2.5){float x=abs(p.x);p.y+=air*(beat*.62*x+beat*x*x*1.1);p.z-=air*x*x*.25*max(-beat,0.);}
        if(limb>2.5)p.y=mix(p.y,.10,air);
        // 啄食時整隻前傾
        float tip=-peck*(.62+.22*sin(time*14.+seed*30.));
        float cp=cos(tip), sp=sin(tip);
        p.yz=vec2(p.y*cp+p.z*sp,p.z*cp-p.y*sp); n0.yz=vec2(n0.y*cp+n0.z*sp,n0.z*cp-n0.y*sp);
        if(limb>2.5)p=mix(position,p,air);
        vec3 f=normalize(vec3(ahead.x,ahead.y*air*.8,ahead.z)+1e-5), r=normalize(vec3(f.z,0.,-f.x)), up=cross(f,r);
        mat3 pose=mat3(r,up,f);
        float size=.92+.16*fract(seed*5.3);
        vec3 objectNormal=pose*n0;
        #ifdef USE_TANGENT
          vec3 objectTangent=vec3(tangent.xyz);
        #endif`)
      .replace('#include <begin_vertex>', `vec3 transformed=place+pose*(p*size);
        // 約三分之一白鴿，其餘灰藍或淺褐，頸部較深
        float kind=fract(seed*9.13);
        vec3 coat=kind<.36?vec3(.86,.85,.82):kind<.8?vec3(.25,.29,.36):vec3(.42,.32,.24);
        vCoat=color.g>.5?coat*(kind<.36?1.:color.r):color.b>.5?vec3(.75,.28,.12):(kind<.36?coat*.93:kind<.8?vec3(.07,.13,.14):vec3(.22,.13,.10));`);
    s.fragmentShader = 'varying vec3 vCoat;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vCoat;');
  };
  const flockMesh = new THREE.Mesh(birds, feather);
  flockMesh.receiveShadow = true;
  flockMesh.boundingSphere = birds.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 18, 0), 98);

  // ---- 冒煙的煙囪。約每五個取兩個，再選離鏡頭最近的幾十個。
  // 房屋的配置讀不到時只略去炊煙，其餘照常。
  let parts = [];
  try { parts = (await import('../../shared/buildings/houses-plan.js')).planTown(town, kit.randomizer).parts; } catch (e) { console.warn('[life] 沒有炊煙', e); }
  const chimneys = parts.filter(p => p.kind === 'chimney').filter((c, i) => i * .618034 % 1 < .42);
  const total = chimneys.length, gaps = new Float32Array(total), sorted = new Float32Array(total), hearths = min(HEARTHS, total);
  const smoke = hearths * PUFFS, count = smoke + PETALS + FLIES + seats.length / 4;
  const seat = new Float32Array(count * 4), info = new Float32Array(count * 2);
  for (let i = 0; i < smoke; i++) { info[i * 2] = 0; info[i * 2 + 1] = (i % PUFFS) / PUFFS; }
  for (let i = smoke; i < smoke + PETALS + FLIES; i++) { for (let k = 0; k < 4; k++) seat[i * 4 + k] = random(); info[i * 2] = i < smoke + PETALS ? 1 : 2; info[i * 2 + 1] = random(); }
  for (let i = smoke + PETALS + FLIES, k = 0; i < count; i++, k += 4) { seat.set(seats.subarray(k, k + 4), i * 4); info[i * 2] = 3; }
  const sprites = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 2);
  sprites.index = quad.index; sprites.setAttribute('position', quad.attributes.position);
  const seatData = new THREE.InstancedBufferAttribute(seat, 4).setUsage(THREE.DynamicDrawUsage);
  sprites.setAttribute('seat', seatData); sprites.setAttribute('info', new THREE.InstancedBufferAttribute(info, 2));
  sprites.instanceCount = count;
  const [palaceZ, palaceW] = town.palace, eye = new THREE.Vector3();
  const air = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide,
    blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneMinusSrcAlphaFactor, blendSrcAlpha:THREE.OneFactor, blendDstAlpha:THREE.OneMinusSrcAlphaFactor,
    uniforms:{ ...shared, eye:{ value:eye }, reach:{ value:400 }, outdoors:{ value:calm.matches ? 0 : 1 }, puff:{ value:0 }, lamp:kit.lamp, daylight:kit.daylight, patches:{ value:town.patches.map(p => new THREE.Vector4(...p)) }, flocking:{ value:1 } },
    vertexShader:`attribute vec4 seat; attribute vec2 info;
      uniform vec3 eye; uniform float reach, outdoors, puff, lamp, flocking; uniform vec4 patches[${town.patches.length}];
      varying vec2 at; varying vec4 look; varying float kind;
      ${flightCode}
      // 附近有多少草木：花園、大路綠籬、宮前草地和各處樹叢
      float green(vec2 p){
        float g=1.-smoothstep(.85,1.15,max(abs(p.x)/72.,abs(p.y+304.)/60.));
        g=max(g,(1.-smoothstep(3.,8.,abs(abs(p.x)-13.5)))*step(-248.,p.y)*step(p.y,-95.));
        g=max(g,(1.-smoothstep(0.,6.,max(18.-abs(p.x),abs(p.x)-${(palaceW + 8).toFixed(1)})))*step(89.,p.y)*step(p.y,${(palaceZ + palaceW).toFixed(1)}));
        for(int i=0;i<${town.patches.length};i++)g=max(g,1.-smoothstep(.9,1.4,length((p-patches[i].xy)/patches[i].zw)));
        return g;}
      void main(){
        at=position.xy; kind=info.x; look=vec4(0.);
        vec3 c=vec3(0.); vec2 size=vec2(0.); float spin=0.; bool flat_=false;
        if(kind<.5){
          float seed=seat.w, age=fract(puff*(.085+.02*seed)+info.y+seed), life=age*10.5, gone=distance(seat.xyz,eye);
          c=seat.xyz+vec3(life*life*.055+.25*sin(life*.8+seed*9.)*age,life*(1.05-.03*life),life*life*.026+.25*cos(life*.7+seed*7.)*age);
          size=vec2(mix(.24,1.7,pow(age,.8)));
          spin=seed*40.+info.y*9.+life*.12*(seed>.5?1.:-1.);
          look=vec4(seed*7.+info.y*3.,age,smoothstep(0.,.05,age)*pow(1.-age,1.25)*(1.-smoothstep(reach*.72,reach,gone))*smoothstep(1.5,7.,gone),0.);
        }else if(kind<2.5){
          bool fly_=kind>1.5;
          vec3 box=fly_?vec3(46.,3.2,46.):vec3(38.,10.,38.);
          vec3 drift=fly_?vec3(.7*sin(time*.23+seat.w*40.)+.3*sin(time*.61+seat.x*30.),.35*sin(time*.4+seat.y*50.),.7*cos(time*.19+seat.w*60.)):vec3(time*(.35+.3*seat.w)+.5*sin(time*.7+seat.w*30.),-time*(.22+.25*seat.w),time*.16+.5*cos(time*.6+seat.x*30.));
          vec3 q=seat.xyz*box+drift;
          c.xz=mod(q.xz-eye.xz,box.xz)-box.xz*.5+eye.xz;
          c.y=fly_?.35+mod(q.y,box.y):.08+mod(q.y,box.y);
          float away=distance(c,eye), edge=(1.-smoothstep(box.x*.36,box.x*.5,max(abs(c.x-eye.x),abs(c.z-eye.z))))*smoothstep(.5,1.6,away)*outdoors*(1.-smoothstep(22.,34.,eye.y));
          float g=green(c.xz);
          if(fly_){
            float pulse=pow(.5+.5*sin(time*(.9+.8*seat.w)+seat.x*50.),3.);
            look=vec4(seat.w,pulse,edge*g*smoothstep(.45,.95,lamp)*(.08+pulse),0.); size=vec2(.17);
          }else{
            bool dust=info.y>.62; float keep=dust?1.:step(seat.w,.16+.84*g);
            size=dust?vec2(.011+.008*seat.w):vec2(.034,.022)*(.8+.6*seat.w)*vec2(1.,.25+.75*abs(cos(time*(1.6+seat.x*2.)+seat.w*20.)));
            spin=time*(.8*seat.w-.4)+seat.x*20.;
            look=vec4(dust?2.:info.y/.62,0.,edge*keep*(dust?.45:.95)*(1.-smoothstep(.2,.75,lamp)),0.);
          }
        }else{
          vec3 ahead; float up; fly(seat,c,ahead,up);
          float ground_=seat.x<2.5&&c.y<9.?1.:0.;
          float h=max(c.y-.02,0.); c.y=.045; flat_=true; size=vec2(.12,.17)*(1.+h*.25); spin=atan(ahead.x,ahead.z);
          look=vec4(0.,0.,ground_*flocking*.42*(1.-smoothstep(0.,5.,h))*(1.-.6*lamp),0.);
        }
        if(look.z<.002)size=vec2(0.);
        vec2 o=at*size; o=vec2(o.x*cos(spin)-o.y*sin(spin),o.x*sin(spin)+o.y*cos(spin));
        vec4 v=modelViewMatrix*vec4(flat_?c+vec3(o.x,0.,-o.y):c,1.);
        if(!flat_)v.xy+=o;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`uniform vec3 daylight; varying vec2 at; varying vec4 look; varying float kind;
      float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
      void main(){
        float r=length(at), a; vec3 c;
        if(kind<.5){
          float n=noise(at*1.7+look.x)*.65+noise(at*3.9-look.x)*.35;
          a=min(.8,look.z*1.05*smoothstep(1.,.1,r+(n-.5)*.8)*(.4+.8*n));
          c=mix(vec3(.50,.52,.57),vec3(.80,.80,.81),.35+.5*at.y*.5+.4*n)*daylight;
        }else if(kind<1.5){
          a=look.z*(1.-smoothstep(.75,1.,r));
          c=(look.x>1.5?vec3(1.,.90,.70):look.x<.6?mix(vec3(.93,.50,.60),vec3(1.,.80,.84),r):mix(vec3(.38,.58,.17),vec3(.62,.72,.28),r))*daylight;
        }else if(kind<2.5){
          float core=exp(-r*r*70.), halo=exp(-r*r*7.)*(1.-smoothstep(.8,1.,r));
          c=(vec3(2.4,2.6,.75)*core+vec3(.55,.75,.12)*halo*.35)*look.z; a=0.;
        }else{a=look.z*(1.-smoothstep(.35,1.,r));c=vec3(.10,.10,.13)*daylight;}
        if(a+c.r*step(1.5,kind)*step(kind,2.5)<.002)discard;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor=kind>1.5&&kind<2.5?vec4(gl_FragColor.rgb,0.):vec4(gl_FragColor.rgb*a,a);
      }`,
  });
  const airMesh = new THREE.Mesh(sprites, air);
  airMesh.frustumCulled = false;
  airMesh.renderOrder = 3;
  group.add(flockMesh, airMesh);

  const chosen = new THREE.Vector3(1e9, 0, 0);
  function pick() {
    if (chosen.distanceToSquared(eye) < 25) return;
    chosen.copy(eye);
    for (let i = 0; i < total; i++) { const c = chimneys[i], x = c.x - eye.x, y = c.y - eye.y, z = c.z - eye.z; gaps[i] = Math.sqrt(x * x + y * y + z * z); }
    sorted.set(gaps); sorted.sort();
    const reach = air.uniforms.reach.value = sorted[hearths - 1] ?? 0;
    for (let i = 0, k = 0; i < total && k < hearths; i++) {
      if (gaps[i] > reach) continue;
      const c = chimneys[i];
      for (let p = 0; p < PUFFS; p++) { const o = (k * PUFFS + p) * 4; seat[o] = c.x; seat[o + 1] = c.y + 1.98 * (c.sy ?? 1); seat[o + 2] = c.z; seat[o + 3] = i * .618034 % 1; }
      k++;
    }
    seatData.clearUpdateRanges(); seatData.addUpdateRange(0, smoke * 4); seatData.needsUpdate = true;
  }

  // ---- 每幀
  const sound = createSound(kit);
  let hour = kit.hour.value, still = 0;
  function strike() {
    sound.strike(floor(kit.hour.value + .02));
    for (let i = 0; i < GROUPS.length; i++) if (state[i].high) takeOff(i);
  }
  function update(dt, elapsed, camera) {
    shared.time.value = elapsed;
    const quiet = calm.matches;
    if (quiet) air.uniforms.outdoors.value = 0; else air.uniforms.puff.value = elapsed;
    eye.set(camera.position.x - kit.TX, camera.position.y, camera.position.z - kit.TZ);
    const near = Math.sqrt(eye.x * eye.x + eye.z * eye.z + eye.y * eye.y);
    flockMesh.visible = near < 260 * kit.detail.value && !kit.inside;
    air.uniforms.flocking.value = flockMesh.visible ? 1 : 0;
    const wantOut = kit.inside || quiet ? 0 : 1;
    air.uniforms.outdoors.value += (wantOut - air.uniforms.outdoors.value) * min(1, dt * 4);
    airMesh.visible = !kit.inside;
    pick();
    for (let i = 0; i < GROUPS.length; i++) {
      const s = state[i];
      if (quiet) { // 飛行中的一群直接落到目的地
        if (clock[i] >= 0) { from[i].copy(to[i]); clock[i] = -1; s.high = from[i].y > 9; }
        continue;
      }
      if (clock[i] < 0) {
        const x = eye.x - from[i].x, z = eye.z - from[i].z, night = kit.lamp.value > .6;
        if (!s.high && eye.y < 7 && x * x + z * z < 64) { if (takeOff(i)) sound.flutter(from[i].x, 1, from[i].z); }
        else if (!GROUPS[i].roof && s.high !== night) { s.rest -= dt * 12; if (s.rest < 0) { s.high = night; s.rest = 60; takeOff(i); } }
        else if (!night && (s.rest -= dt) < 0) { s.rest = 70 + random() * 90; takeOff(i); }
        continue;
      }
      clock[i] += dt;
      // 下降前才決定落點，避開走近的人
      if (!s.aimed && clock[i] > FLIGHT - 7.4) { s.aimed = true; perch(i, to[i], s.a + s.turn * .40 * (FLIGHT - 2.5), camera); }
      else if (!s.aimed) to[i].copy(from[i]);
      if (clock[i] > FLIGHT + 1.6) { from[i].copy(to[i]); clock[i] = -1; }
    }
    // 整點報時。時間急速轉動時不敲，慢下來到達整點時會敲；時間停住時，約每六分鐘敲一次現在的鐘數。
    const now = kit.hour.value, moved = ((now - hour) % 24 + 24) % 24;
    if (moved > 0 && moved < 12) { if (floor(now) !== floor(hour) && moved < dt * .12) strike(); still = 0; }
    else if ((still += dt) > 360) { still = 0; strike(); }
    hour = now;
    sound.update(dt, camera, eye);
  }
  return { group, update, sound, facts:{ chimneys:total, takeOff, clock, from, to } };
}

export default { name:'life', group:'town', priority:8, visible:distance => distance < 2, space:'town', build };
