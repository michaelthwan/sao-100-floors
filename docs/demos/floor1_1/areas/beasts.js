// 城外的動物：狂暴野豬、灰狼、草裡的鳥和小食人花。這一版都不攻擊人。
// 傳回的 nepent(i) 為第 i 株（次序同 cast.js 的 NEPENTS），見下方 plants。
import * as THREE from 'three';
import { NEPENTS } from '../play/cast.js?v=1';
import { beast, clamp, smooth } from './beasts-shapes.js?v=1';
import { createGround, createAnimal, createFlock } from './beasts-mind.js?v=1';
import { nepentGeometry, nepentMotion } from './beasts-nepent.js?v=1';
import { birdGeometry } from './life-birds.js?v=4';

const { hypot, sin, cos, min, max, exp } = Math;
// 住處：x, z, 半徑, 數量。野豬在路旁草地，狼在樹林東緣
const HERDS = [['boar', -568, 408, 30, 4], ['boar', -640, 372, 22, 2], ['boar', -776, 398, 26, 2], ['boar', -575, 175, 28, 2], ['wolf', -752, 212, 18, 2], ['wolf', -752, 14, 20, 2]];
const PERCHES = [[-540, 470], [-590, 440], [-655, 352], [-740, 420], [-610, 330], [-640, 235], [-560, 140], [-520, 330], [-745, 262], [-400, 330], [-330, 180], [-120, 220], [-50, 90], [-200, 380]];
const SIGHT = 240, NEAR = 42;

export async function build(kit) {
  const random = kit.randomizer(7719), T = kit.terrain, group = new THREE.Group(), wild = new THREE.Group(), clock = { value:0 }, lamp = kit.lamp;
  group.add(wild);
  const ground = createGround(kit);
  // 樹和石的位置由樹林區計算，種子固定，兩邊結果相同
  try { const plan = (await import('./woods-plan.js?v=1')).planWoods(kit); for (const s of plan.solids) ground.block(s.x, s.z, s.kind === 'box' ? s.w / 2 : s.r); } catch (error) { console.warn('[beasts] 沒有樹的位置', error); }

  // ---- 野豬和狼。每種有近、遠兩個網格
  const m4 = new THREE.Matrix4(), inv = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler(), at = new THREE.Vector3(), big = new THREE.Vector3(), v = new THREE.Vector3(), hidden = new THREE.Vector3();
  function furry(shape, name) {
    const material = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.86, metalness:0 }), [hy, hz] = shape.pivot;
    material.onBeforeCompile = s => {
      s.uniforms.beastLamp = lamp;
      s.vertexShader = `attribute vec4 rig, pose; attribute vec3 foot0, foot1, foot2, foot3; varying float vEye; varying vec3 vRest;
        void beast(inout vec3 p, inout vec3 n){
          float L=rig.x, t=rig.y; vec3 f=L<.5?vec3(0.):L<1.5?foot0:L<2.5?foot1:L<3.5?foot2:foot3;
          // 腿：腳掌準確落在 CPU 給的位置，膝在提腳時彎起
          p+=f*t; p.z+=(L<2.5?1.:-1.)*4.*t*(1.-t)*max(f.y,0.)*.55; n.y+=dot(f.xz,n.xz)*2.*step(.02,t);
          float w=rig.z; if(w>0.){ float a=pose.x*w, b=pose.y*w, c=cos(a), d=sin(a); vec3 q=p-vec3(0.,${hy.toFixed(3)},${hz.toFixed(3)});
            q.yz=vec2(q.y*c-q.z*d,q.y*d+q.z*c); n.yz=vec2(n.y*c-n.z*d,n.y*d+n.z*c); c=cos(b); d=sin(b);
            q.xz=vec2(q.x*c+q.z*d,q.z*c-q.x*d); n.xz=vec2(n.x*c+n.z*d,n.z*c-n.x*d); p=q+vec3(0.,${hy.toFixed(3)},${hz.toFixed(3)}); }
          float k=max(rig.w,0.); p.x+=pose.z*k; p.y+=pose.w*k*.25; vEye=max(-rig.w,0.);
        }
        ` + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 bPos=position; vRest=position; beast(bPos,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=bPos;');
      s.fragmentShader = `varying float vEye; varying vec3 vRest; uniform float beastLamp;
        float bH(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
        float bN(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bH(i),bH(i+vec3(1,0,0)),f.x),mix(bH(i+vec3(0,1,0)),bH(i+vec3(1,1,0)),f.x),f.y),mix(mix(bH(i+vec3(0,0,1)),bH(i+vec3(1,0,1)),f.x),mix(bH(i+vec3(0,1,1)),bH(i+vec3(1,1,1)),f.x),f.y),f.z);}
        ` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          { // 毛的明暗，順着身體方向；遠處淡去
            float far=length(vViewPosition), fine=1.-smoothstep(1.8,4.,far), near=1.-smoothstep(4.,10.,far); vec3 q=vRest+vec3(0.,.25*vRest.z,0.);
            float fur=mix(.5,bN(q*vec3(95.,95.,17.)),fine)*.6+bN(q*vec3(38.,38.,8.))*.4; diffuseColor.rgb*=mix(1.,.62+.76*fur,near*(1.-min(vEye,1.))); }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*min(vEye,1.)*(.22+1.2*beastLamp);');
    };
    material.customProgramCacheKey = () => 'beast-' + name;
    return material;
  }
  function troop(kind) {
    const list = HERDS.filter(h => h[0] === kind).flatMap(([, x, z, r, n]) => Array.from({ length:n }, () => [x, z, r, kind === 'wolf'])), close = beast(kind, random, 1), material = furry(close, kind);
    const levels = [close, beast(kind, random, .74)].map(shape => {
      const g = shape.geometry, mesh = new THREE.InstancedMesh(g, material, list.length), feet = [0, 1, 2, 3].map(() => new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3).setUsage(THREE.DynamicDrawUsage)), pose = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4).setUsage(THREE.DynamicDrawUsage);
      feet.forEach((f, i) => g.setAttribute('foot' + i, f)); g.setAttribute('pose', pose);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = true;
      for (let i = 0; i < list.length; i++) mesh.setColorAt(i, new THREE.Color(1, 1, 1));
      wild.add(mesh); return { mesh, feet, pose, n:0 };
    });
    const animals = list.map(home => createAnimal(kind, home, ground, kit, random, close.feet));
    animals.forEach(a => { a.dye = new THREE.Color().setScalar(.88 + .22 * random()); a.dye.r *= .97 + .08 * random(); });
    return { kind, levels, animals, rest:close.feet };
  }
  const troops = [troop('boar'), troop('wolf')], everyone = troops.flatMap(t => t.animals);
  everyone.forEach(a => { a.others = everyone; });

  // ---- 鳥，用鎮上鴿子的形狀，換成褐色羽毛
  const PER = 7, ready = [0, 3, 8, 11], flocks = ready.map(i => { PERCHES[i].taken = true; return createFlock(PERCHES[i], PERCHES, PER, ground, kit, random); });
  const pigeon = birdGeometry(random).geometry, feather = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'open', 'limb']) feather.setAttribute(name, pigeon.getAttribute(name));
  const fly = new THREE.InstancedBufferAttribute(new Float32Array(flocks.length * PER * 3), 3).setUsage(THREE.DynamicDrawUsage); feather.setAttribute('fly', fly);
  const plume = new THREE.MeshLambertMaterial({ vertexColors:true, side:THREE.DoubleSide });
  plume.onBeforeCompile = s => {
    s.vertexShader = `attribute vec3 open, fly; attribute float limb;\n` + s.vertexShader.replace('#include <color_vertex>', `vColor=mix(vec3(.10,.065,.04),mix(vec3(.30,.19,.10),vec3(.58,.44,.27),color.r*color.r),step(.2,color.r)); vColor=mix(vColor,vec3(.72,.62,.46),step(abs(limb),.5)*(1.-smoothstep(.10,.15,position.y))); if(color.b>.5)vColor=vec3(.45,.28,.14);`)
      .replace('#include <begin_vertex>', `vec3 transformed=mix(position,open,fly.x);
        if(limb>1.5&&limb<2.5) transformed.y+=fly.x*sin(fly.y-abs(open.x)*3.2)*abs(open.x)*.85;
        if(limb>2.5) transformed.y=mix(transformed.y,.10,fly.x);
        if(limb<2.5){ float a=fly.z*1.05*step(fly.x,.5), c=cos(a), d=sin(a); vec2 q=transformed.yz-vec2(.10,-.02); transformed.yz=vec2(.10,-.02)+vec2(q.x*c-q.y*d,q.x*d+q.y*c); }`);
  };
  plume.customProgramCacheKey = () => 'beast-bird';
  const birds = new THREE.InstancedMesh(feather, plume, flocks.length * PER); birds.frustumCulled = false; birds.instanceMatrix.setUsage(THREE.DynamicDrawUsage); wild.add(birds);

  // ---- 腳下的影。會動的東西不進陰影圖，改用貼地的柔影
  const pad = new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2), dark = new THREE.InstancedMesh(pad, new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-6, uniforms:{ lamp },
    vertexShader:'varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 at;uniform float lamp;void main(){float r=dot(at,at);if(r>1.)discard;gl_FragColor=vec4(.02,.035,.05,(1.-r)*(1.-r)*mix(.62,.36,lamp));}' }), everyone.length + birds.count);
  dark.frustumCulled = false; dark.renderOrder = 2; dark.instanceMatrix.setUsage(THREE.DynamicDrawUsage); wild.add(dark);

  // ---- 小食人花
  const plantShape = nepentGeometry(random), mood = new THREE.InstancedBufferAttribute(new Float32Array(NEPENTS.length * 4), 4).setUsage(THREE.DynamicDrawUsage), sway = nepentMotion(clock);
  plantShape.setAttribute('mood', mood);
  const flesh = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.48, metalness:0 }), shade = new THREE.MeshDepthMaterial({ depthPacking:THREE.RGBADepthPacking });
  flesh.onBeforeCompile = s => {
    s.uniforms.beastLamp = lamp; sway(s);
    s.fragmentShader = 'varying float vGlow; uniform float beastLamp;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(.05+vGlow*(.22+.95*beastLamp));');
  };
  flesh.customProgramCacheKey = () => 'beast-nepent';
  shade.onBeforeCompile = s => { s.isDepth = true; sway(s); }; shade.customProgramCacheKey = () => 'beast-nepent-shade';
  const plants = new THREE.InstancedMesh(plantShape, flesh, NEPENTS.length), solids = [];
  plants.customDepthMaterial = shade; plants.castShadow = plants.receiveShadow = true; wild.add(plants);
  const list = NEPENTS.map(({ at:[x, z], bloom }, i) => {
    const y = kit.height(x, z), size = bloom ? 1.0 : .88 + .2 * random(), turn = [.9, 2.2, 1.2, .5, 1.9][i] ?? random() * 6.28;
    plants.setMatrixAt(i, m4.compose(at.set(x, y - .01, z), quat.setFromEuler(euler.set(0, turn, 0)), big.setScalar(size)));
    solids.push({ kind:'drum', x, z, r:.56 * size, y0:y - .5, y1:y + 1.75 * size });
    // open 為 0 至 1。close(秒) 受驚合攏，秒數為 Infinity 時等 open() 才打開。crown() 為頂飾的世界座標
    const p = { i, x, y, z, bloom, turn, size, shut:0, want:0, left:0, lx:0, lz:0, close(seconds = 20) { p.want = 1; p.left = seconds; }, release() { p.want = 0; p.left = 0; }, get closed() { return p.want > .5; }, get openness() { return 1 - p.shut; }, crown:(into = new THREE.Vector3()) => into.set(0, 1.93 * size, -.34 * size).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn).add(hidden.set(x, y, z)) };
    p.open = p.release; mood.setXYZW(i, 0, 0, 0, bloom ? 1 : 0);
    return p;
  });
  plants.computeBoundingSphere(); plants.boundingSphere.radius += 1;
  kit.play?.on('nepent', ({ at:i, open }) => { const p = list[i]; if (p) open ? p.release() : p.close(24); });
  kit.play?.on('gathered', e => { if (e?.id === 'ovule') list.find(p => p.bloom)?.close(9); });
  kit.play?.on('reset', () => list.forEach(p => p.release()));

  // ---- 每幀
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.5), up = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3(), lay = new THREE.Quaternion();
  let shadows = 0;
  function shadow(x, z, yaw, w, l, high = 0) {
    const k = max(0, 1 - high / 7); if (k < .05) return;
    // 影子稍微偏向背光的一側
    const s = kit.aim ? .07 / max(kit.aim.y, .3) : 0, sx = x - (kit.aim?.x ?? 0) * s, sz = z - (kit.aim?.z ?? 0) * s;
    T.normal(sx, sz, slope); lay.setFromUnitVectors(up, slope).multiply(quat.setFromAxisAngle(up, yaw));
    dark.setMatrixAt(shadows++, m4.compose(at.set(sx, kit.height(sx, sz) + .035, sz), lay, big.set(w * k, 1, l * k)));
  }
  function update(dt, elapsed, camera) {
    // 室外量天光時用俯視的正交鏡頭，不當作玩家
    if (!camera?.isPerspectiveCamera) return;
    const { x:px, y:py, z:pz } = camera.position, show = hypot(px - kit.TX, pz - kit.TZ) > 520 && !kit.inside;
    wild.visible = show;
    if (!show) return;
    dt = min(dt, .05); clock.value = elapsed;
    const sight = SIGHT * clamp(Math.sqrt(kit.detail.value), .7, 1.6), near = NEAR * clamp(kit.detail.value, .5, 3), seen = py - kit.height(px, pz) < 7;
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()));
    shadows = 0;
    for (const { levels, animals, rest } of troops) {
      for (const l of levels) l.n = 0;
      for (const a of animals) {
        const far = hypot(a.x - px, a.z - pz, a.y - py);
        if (far > sight + 30) continue;
        if (dt > 0) a.step(dt, px, pz, seen);
        ball.center.set(a.x, a.y + .5, a.z);
        if (far > sight || !frustum.intersectsSphere(ball)) continue;
        const l = levels[far < near ? 0 : 1], i = l.n++, grow = a.size * (1 - smooth(sight - 14, sight, far) * .98);
        m4.compose(at.set(a.x, a.y + a.bob, a.z), quat.setFromEuler(euler.set(a.pitch + a.tip, a.yaw, a.roll, 'YXZ')), big.setScalar(grow));
        l.mesh.setMatrixAt(i, m4); l.mesh.setColorAt(i, a.dye); inv.copy(m4).invert();
        for (let k = 0; k < 4; k++) { const f = a.feet[k]; v.set(f.x, f.y, f.z).applyMatrix4(inv); l.feet[k].setXYZ(i, v.x - rest[k][0], v.y, v.z - rest[k][1]); }
        l.pose.setXYZW(i, a.head, a.look, a.tail, a.lift);
        shadow(a.x, a.z, a.yaw, .85 * grow, 1.75 * grow);
      }
      for (const l of levels) { l.mesh.count = l.n; l.mesh.visible = l.n > 0; if (l.n) { l.mesh.instanceMatrix.needsUpdate = l.mesh.instanceColor.needsUpdate = l.pose.needsUpdate = true; for (const f of l.feet) f.needsUpdate = true; } }
    }
    let n = 0;
    for (const flock of flocks) {
      if (!flock.busy && hypot(flock.at[0] - px, flock.at[1] - pz) > 95) continue;
      if (dt > 0) flock.step(dt, px, pz, seen);
      for (const b of flock.birds) {
        ball.center.set(b.x, b.y, b.z); if (!frustum.intersectsSphere(ball)) continue;
        birds.setMatrixAt(n, m4.compose(at.set(b.x, b.y, b.z), quat.setFromEuler(euler.set(b.air ? b.peck : 0, b.yaw, b.tilt, 'YXZ')), big.setScalar(.92)));
        fly.setXYZ(n++, b.air, b.flap, b.air ? 0 : b.peck); shadow(b.x, b.z, b.yaw, .2, .36, b.y - kit.height(b.x, b.z));
      }
    }
    birds.count = n; birds.visible = n > 0; if (n) { birds.instanceMatrix.needsUpdate = fly.needsUpdate = true; }
    dark.count = shadows; dark.visible = shadows > 0; if (shadows) dark.instanceMatrix.needsUpdate = true;
    // 人走近時，食人花慢慢倒向人
    plants.visible = hypot(px + 838, pz - 115) < sight + 40;
    if (plants.visible) {
      for (const p of list) {
        if (p.left > 0 && (p.left -= dt) <= 0) p.want = 0;
        p.shut += (p.want - p.shut) * (1 - exp(-dt * (p.want ? 9 : 1.6)));
        const dx = px - p.x, dz = pz - p.z, d = hypot(dx, dz) || 1, k = seen ? .15 * smooth(11, 4, d) * (p.closed ? -.6 : 1) : 0, wx = dx / d * k, wz = dz / d * k, c = cos(p.turn), s = sin(p.turn), e = 1 - exp(-dt * 2);
        p.lx += (wx * c - wz * s - p.lx) * e; p.lz += (wx * s + wz * c - p.lz) * e;
        mood.setXYZW(p.i, p.lx, p.lz, p.shut, p.bloom ? 1 : 0);
      }
      mood.needsUpdate = true;
    }
  }
  return { group, world:true, update, solids, nepent:i => list[i], animals:everyone, flocks, ground };
}
