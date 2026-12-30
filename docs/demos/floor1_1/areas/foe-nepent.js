// 會打人的小食人花。形狀沿用 beasts-nepent.js，藤臂由 CPU 給肘和梢，頂點著色器沿曲線彎曲。全群一個網格，酸液另一個。
// AI 協作，human_reviewed: false。
import * as THREE from 'three';
import { nepentGeometry } from './beasts-nepent.js?v=4';

const { sin, cos, atan2, PI, abs, min, max, floor, exp, hypot } = Math, wrap = a => a - PI * 2 * floor((a + PI) / (PI * 2)), soft = (dt, r) => 1 - exp(-dt * r);
const DROPS = 72, FLY = .34;

// ---- 走動：用藤腳慢慢爬，遇阻時繞開
export function creeper(home, ground, kit, random) {
  const a = { kind:'nepent', home, size:1.06 + .14 * random(), x:home[0], z:home[1], y:0, yaw:random() * 6.28, speed:0, want:0, aim:0, mode:'graze', wait:0, goal:null, seed:random() * 100, time:0, top:1.75, arm:0, act:{}, pitch:0, roll:0, bob:0, tip:0, feet:[], others:null, gait:0, near:null };
  a.aim = a.yaw; a.y = kit.height(a.x, a.z); a.settle = () => {};
  const open = (x, z) => ground.free(x, z, home[3]) && !a.others.some(o => o !== a && o.foe?.state !== 'dead' && hypot(o.x - x, o.z - z) < min(1.5, hypot(o.x - a.x, o.z - a.z)));
  a.step = dt => {
    a.time += dt * 1000; const order = a.foe?.order; let goal = 0, spin = .5;
    if (order) {
      a.aim = order.aim; goal = order.want; spin = order.spin;
      if (order.steer && goal) { let best = null; for (const t of [0, .5, -.5, 1, -1, 1.6, -1.6]) if (open(a.x + sin(order.aim + t) * .9, a.z + cos(order.aim + t) * .9)) { best = order.aim + t; break; } if (best === null) goal = 0; else a.aim = best; }
    }
    const off = wrap(a.aim - a.yaw); a.yaw = wrap(a.yaw + max(-spin, min(spin, off * 7)) * dt);
    a.speed += (goal * max(.15, 1 - abs(off) * .6) - a.speed) * soft(dt, order?.gain > 20 ? 20 : 6);
    const x = a.x + sin(a.yaw) * a.speed * dt, z = a.z + cos(a.yaw) * a.speed * dt; if (a.speed > .01 && open(x, z)) { a.x = x; a.z = z; } else if (a.speed > .01) a.speed = 0;
    a.y += (kit.height(a.x, a.z) - a.y) * soft(dt, 16);
    a.gait = (a.gait + dt * max(a.speed / .52, abs(off) > .2 ? .9 : 0)) % 1; a.walk = max(min(1, a.speed / .8), abs(off) > .2 ? .55 : 0);
  };
  return a;
}

// ---- 姿勢。x 為所屬的一邊向外，z 為前方
const P = {
  calm:[[.62, 1.02, .10], [.72, 1.50, .28]], ready:[[.86, 1.38, .02], [.62, 1.86, .74]],
  raise:[[.92, 1.72, -.52], [1.0, 2.55, -.62]], cut:[[.30, 1.62, 1.35], [-.30, .82, 2.62]], past:[[.10, 1.05, 1.30], [-1.25, .42, 1.75]],
  reap:[[1.25, 1.02, .10], [2.25, .98, .30]], spread:[[1.25, 1.25, -.35], [1.75, 1.32, -1.25]], cross:[[.95, 1.12, 1.20], [-.75, 1.02, 2.05]], over:[[.35, 1.0, 1.05], [-1.75, .86, .95]],
  flare:[[.95, 1.65, -.10], [1.30, 2.28, .10]], clutch:[[.85, 1.15, .75], [.18, .75, 1.55]], droop:[[.80, .92, .62], [.95, .12, 1.45]], dead:[[.70, .62, .30], [1.15, .06, .75]],
};
export function plantBody(a) {
  const arms = [0, 1].map(() => ({ e:[...P.calm[0]], h:[...P.calm[1]] })), b = { arms, bend:0, lid:0, swell:0, lean:[0, 0], dt:0 };
  const reach = (k, pose, dt, fast) => { const m = arms[k], [e, h] = P[pose], p = soft(dt, fast * 1.25), q = soft(dt, fast); for (let i = 0; i < 3; i++) { m.e[i] += (e[i] - m.e[i]) * p; m.h[i] += (h[i] - m.h[i]) * q; } };
  b.step = dt => {
    b.dt = dt;
    const f = a.foe, s = f?.state ?? 'idle', t = f?.t ?? 0, move = f?.move, busy = s === 'warn' || s === 'charge' || s === 'rest' && t < .32; let bend = 0, lid = 0, swell = 0, fast = 7, tilt = 0;
    if (s === 'dead') { reach(0, 'dead', dt, 9); reach(1, 'dead', dt, 7); bend = .75; fast = 6; }
    else if (busy) {
      const late = s === 'rest' || s === 'charge' && t > .2, go = s !== 'warn';
      if (move === 'lash') { const k = a.arm; reach(k, !go ? 'raise' : late ? 'past' : 'cut', dt, go ? late ? 15 : 25 : 9); reach(1 - k, 'ready', dt, 7); bend = go ? .30 : -.22; tilt = (k ? 1 : -1) * (go ? .12 : -.10); fast = go ? 18 : 7; }
      else if (move === 'spin') { for (const k of [0, 1]) reach(k, go ? 'reap' : 'spread', dt, go ? 20 : 8); bend = go ? .16 : -.10; lid = -.3; fast = go ? 16 : 6; }
      else if (move === 'shear') { for (const k of [0, 1]) reach(k, !go ? 'spread' : late ? 'over' : 'cross', dt, go ? late ? 14 : 21 : 7.5); bend = go ? .22 : -.16; lid = go ? .2 : -.25; fast = go ? 16 : 6; }
      else if (move === 'bite') { for (const k of [0, 1]) reach(k, go ? 'clutch' : 'flare', dt, go ? 18 : 6); bend = go ? 1.22 : -.55; lid = go ? t > .17 || s === 'rest' ? .85 : -1.0 : -.9 * min(1, t * 2); swell = go ? 0 : .35; fast = go ? 22 : 5.5; }
      else { for (const k of [0, 1]) reach(k, go ? 'clutch' : 'flare', dt, go ? 9 : 5); bend = go ? .55 : -.38; lid = go ? -.9 : .55; swell = go ? -.3 : 1; fast = go ? 20 : 6; }
    } else if (s === 'rest') { for (const k of [0, 1]) reach(k, 'droop', dt, 5); bend = move === 'bite' ? .72 : .26; lid = move === 'bite' ? .5 : 0; fast = 4; }
    else if (s === 'stagger') { reach(0, 'droop', dt, 10); reach(1, 'flare', dt, 10); bend = -.42 * exp(-t * 3); lid = -.35; fast = 14; }
    else { const p = s === 'idle' || s === 'back' ? 'calm' : 'ready'; reach(0, p, dt, 5); reach(1, p, dt, 5); bend = s === 'idle' ? 0 : .08; fast = 5; }
    const q = soft(dt, fast); b.bend += (bend - b.bend) * q; b.lid += (lid - b.lid) * soft(dt, fast * 1.3); b.swell += (swell - b.swell) * soft(dt, 7);
    const L = f?.look, w = L ? L.reel * .5 + L.flash * .16 : 0, g = L?.hit.angle ?? 0, r = soft(dt, 15); b.lean[0] += (-sin(g) * w + tilt - b.lean[0]) * r; b.lean[1] += (-cos(g) * w - b.lean[1]) * r;
  };
  return b;
}

function flesh(clock, lamp) {
  const m = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.46, metalness:0 });
  m.onBeforeCompile = s => {
    s.uniforms.beastTime = clock; s.uniforms.beastLamp = lamp;
    s.vertexShader = `attribute vec4 rig, mood, elbowA, tipA, elbowB, tipB; uniform float beastTime; varying vec3 vBurn; varying float vLip, vArm;
      vec3 bow(vec3 p,float a){ float c=cos(a),d=sin(a); vec2 q=p.yz-vec2(.42,-.04); return vec3(p.x,.42+q.x*c-q.y*d,-.04+q.x*d+q.y*c); }
      void plant(inout vec3 p, inout vec3 n, vec3 seat){
        float T=beastTime, s=seat.x*.31+seat.z*.17, bend=tipB.w; vBurn=vec3(elbowA.w,tipA.w,elbowB.w); vLip=0.; vArm=0.;
        if(abs(rig.w)>1.5){
          // 藤臂：肩、肘、梢三點的曲線
          float k=sign(rig.w), t=p.x, u=1.-t; vec3 S=bow(vec3(k*.25,1.04,.04),bend*.5), E=k>0.?elbowA.xyz:elbowB.xyz, H=k>0.?tipA.xyz:tipB.xyz; E.x*=k; H.x*=k;
          S.xz+=mood.xy*.55; E.xz+=mood.xy*.6;
          vec3 way=2.*u*(E-S)+2.*t*(H-E), plane=normalize(cross(E-S,H-E)+vec3(0.,.002,.001)); float wave=sin(T*2.3+s+t*5.)*.035*t;
          vec3 C=u*u*S+2.*u*t*E+t*t*H+plane*wave, D=normalize(way), A=normalize(cross(plane,D)), a=n;
          p=C+A*p.y+plane*p.z; n=normalize(D*a.x+A*a.y+plane*a.z); vArm=t; return; }
        if(rig.y>.5){ float a=.05*sin(T*.9+s)+.62*mood.z, c=cos(a), d=sin(a); vec2 q=p.yz-vec2(1.5,-.2); p.yz=vec2(1.5,-.2)+vec2(q.x*c-q.y*d,q.x*d+q.y*c); n.yz=vec2(n.y*c-n.z*d,n.y*d+n.z*c); }
        vLip=smoothstep(1.36,1.5,p.y)*step(rig.y,.5);
        float walk=floor(mood.w)*.01, ph=fract(mood.w), r=length(p.xz), leg=smoothstep(.2,.46,r)*(1.-smoothstep(.45,.62,p.y));
        p.xz*=1.+(.018*sin(T*1.7+s)+.17*(rig.y<.5?elbowBSwell(s):0.))*smoothstep(.5,.8,p.y)*(1.-smoothstep(1.1,1.42,p.y));
        // 六條藤腳三條一組，一組著地時向後推
        float g=6.2832*(ph+.5*step(0.,sin(atan(p.x,p.z)*3.+.2))); p.z+=sin(g)*.13*walk*leg; p.y+=max(0.,cos(g))*.13*walk*leg;
        vec2 lean=mood.xy+vec2(sin(T*.8+s),.7*sin(T*.67+s+1.3))*.03; p.xz+=lean*rig.x; p.y-=dot(lean,lean)*rig.x*.4;
        float a=bend*rig.x*smoothstep(.45,1.1,p.y); p=bow(p,a); float c=cos(a), d=sin(a); n.yz=vec2(n.y*c-n.z*d,n.y*d+n.z*c);
      }
      `.replace('(rig.y<.5?elbowBSwell(s):0.)', 'swell') + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 npPos=position; plant(npPos,objectNormal,instanceMatrix[3].xyz);').replace('#include <begin_vertex>', 'vec3 transformed=npPos;');
    // 鼓起的程度和閃白合用一格：整數部分為鼓起，小數部分為閃白
    s.vertexShader = s.vertexShader.replace('bend=tipB.w; vBurn=vec3(elbowA.w,tipA.w,elbowB.w);', 'bend=tipB.w, swell=floor(elbowA.w)*.01-1.; vBurn=vec3(fract(elbowA.w),tipA.w,elbowB.w);');
    s.fragmentShader = 'varying vec3 vBurn; varying float vLip, vArm; uniform float beastLamp;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        totalEmissiveRadiance+=diffuseColor.rgb*(.05+rim*.35*(1.-beastLamp*.6));
        // 預警時瓶唇和葉刃發紅；受擊閃白；死亡發藍
        totalEmissiveRadiance+=vec3(1.,.16,.05)*vBurn.z*(vLip*.9+smoothstep(.7,.95,vArm)*1.1+rim*.25);
        totalEmissiveRadiance+=(diffuseColor.rgb*.8+vec3(1.,.8,.5)*rim)*vBurn.x;
        totalEmissiveRadiance+=mix(vec3(.12,.42,.95),vec3(.65,.95,1.),vBurn.y)*vBurn.y*(.35+.9*rim); }`);
  };
  m.customProgramCacheKey = () => 'foe-nepent'; return m;
}

export function nepents(homes, parent, ground, kit, random) {
  const animals = homes.map(home => { const a = creeper(home, ground, kit, random); if (home[4] !== undefined) a.yaw = a.aim = home[4]; a.body = plantBody(a); return a; }), n = animals.length, clock = { value:0 };
  const shape = nepentGeometry(random, true), slot = name => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); shape.setAttribute(name, b); return b; };
  const [mood, eA, hA, eB, hB] = ['mood', 'elbowA', 'tipA', 'elbowB', 'tipB'].map(slot), all = [mood, eA, hA, eB, hB];
  const mesh = new THREE.InstancedMesh(shape, flesh(clock, kit.lamp), n); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(mesh);
  // ---- 酸液
  const wet = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color:'#b9dc3c', emissive:'#6f9a10', emissiveIntensity:.55, roughness:.12, metalness:0 }), DROPS); wet.frustumCulled = false; wet.visible = false; wet.instanceMatrix.setUsage(THREE.DynamicDrawUsage); parent.add(wet);
  const drops = Array.from({ length:DROPS }, () => ({ t:9 })); let next = 0, count = 0;
  const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), at = new THREE.Vector3(), big = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function spit(a) {
    const f = a.foe; if (f?.state !== 'charge' || f.move !== 'spit') { a.shot = 0; return; }
    const due = min(26, floor(f.t / .22 * 26)); 
    for (; a.shot < due; a.shot++) {
      const d = drops[next++ % DROPS], yaw = a.yaw + (random() - .5) * .16, s = sin(yaw), c = cos(yaw), far = (1.6 + 4.9 * ((a.shot * 7 % 26) / 26) + random() * .4) * a.size, z0 = .62 * a.size;
      d.t = 0; d.x = a.x + s * z0; d.z = a.z + c * z0; d.y = a.y + 1.42 * a.size; const x = a.x + s * far, z = a.z + c * far; d.fly = FLY * (.55 + .45 * far / 6.6); d.u = (x - d.x) / d.fly; d.w = (z - d.z) / d.fly; d.g = 13; d.v = (kit.height(x, z) - d.y + .5 * d.g * d.fly * d.fly) / d.fly; d.r = .035 + .06 * random() ** 1.5; d.spin = random() * 6;
    }
  }
  return {
    kind:'nepent', levels:[{ mesh }], animals,
    begin() { count = 0; },
    draw(a, fine, grow) {
      const i = count++, b = a.body, L = a.foe?.look, [p, q] = b.arms;
      mesh.setMatrixAt(i, m4.compose(at.set(a.x, a.y - .01, a.z), quat.setFromAxisAngle(up, a.yaw + (a.show ?? 0)), big.setScalar(grow)));
      mood.setXYZW(i, b.lean[0], b.lean[1], b.lid, floor((a.walk ?? 0) * 100) + (a.gait ?? 0) * .999);
      eA.setXYZW(i, ...p.e, floor((b.swell + 1) * 100) + min(.99, L?.flash ?? 0)); hA.setXYZW(i, ...p.h, L?.burst ?? 0); eB.setXYZW(i, ...q.e, L?.rage ?? 0); hB.setXYZW(i, ...q.h, b.bend);
    },
    end() {
      let dt = 0; for (const a of animals) { dt = max(dt, a.body.dt); a.body.dt = 0; } clock.value += dt;
      mesh.count = count; mesh.visible = count > 0; if (count) { mesh.instanceMatrix.needsUpdate = true; for (const s of all) s.needsUpdate = true; }
      let k = 0; if (dt) for (const a of animals) spit(a);
      for (const d of drops) {
        if (d.t > 1.5) continue; d.t += dt; const air = d.t < d.fly;
        if (air) { at.set(d.x + d.u * d.t, d.y + d.v * d.t - .5 * d.g * d.t * d.t, d.z + d.w * d.t); big.set(d.r, d.r, d.r * 2.1); quat.setFromAxisAngle(up, atan2(d.u, d.w)); }
        else { const x = d.x + d.u * d.fly, z = d.z + d.w * d.fly, w = d.r * 2.6 * max(0, 1 - ((d.t - d.fly) / 1.1) ** 3); at.set(x, kit.height(x, z) + .03, z); big.set(w, .012, w * .8); quat.setFromAxisAngle(up, d.spin); }
        wet.setMatrixAt(k++, m4.compose(at, quat, big));
      }
      wet.count = k; wet.visible = k > 0; if (k) wet.instanceMatrix.needsUpdate = true;
    },
  };
}
