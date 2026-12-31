// 城外的動物：狂暴野豬、灰狼、草裡的鳥和小食人花。野豬被打才還手，見 beasts-fight.js；其他都不攻擊人。
// 傳回的 nepent(i) 為第 i 株（次序同 cast.js 的 NEPENTS），見下方 plants。
import * as THREE from 'three';
import { NEPENTS } from '../../play/cast.js';
import { clamp, smooth } from '../../shared/creatures/beasts-shapes.js';
import { createGround, createFlock } from '../../shared/creatures/beasts-mind.js';
import { createTroop } from './beasts-troop.js';
import { createSounder } from '../../shared/creatures/boar-troop.js';
import { bindFoes, ANGRY } from '../../shared/creatures/beasts-fight.js';
import { createShards } from '../../shared/creatures/beasts-shards.js';
import { FOES } from '../../play/combat-data.js';
import { nepentGeometry, nepentMotion } from '../../shared/creatures/beasts-nepent.js';
import { birdGeometry } from '../../shared/routes/life-birds.js';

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
  try { const plan = (await import('../../shared/plants/woods-plan.js')).planWoods(kit); for (const s of plan.solids) ground.block(s.x, s.z, s.kind === 'box' ? s.w / 2 : s.r); } catch (error) { console.warn('[beasts] 沒有樹的位置', error); }

  // ---- 野豬和狼。網格見 beasts-troop.js，形狀 beasts-boar.js，材質 beasts-skin.js，走路 beasts-mind.js，戰鬥姿勢 beasts-pose.js
  const m4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler(), at = new THREE.Vector3(), big = new THREE.Vector3(), hidden = new THREE.Vector3();
  // 狂暴野豬用 boar.bin 的網格。讀不到時改用原來由程式砌的野豬，其他動物不受影響
  const homes = kind => HERDS.filter(h => h[0] === kind).flatMap(([, x, z, r, n]) => Array.from({ length:n }, () => [x, z, r, kind === 'wolf'])), troop = kind => createTroop(kind, homes(kind), wild, ground, kit, random);
  const boars = await createSounder(homes('boar'), wild, ground, kit, random).catch(error => { console.warn('[beasts] 沒有野豬的網格，改用舊的', error); return troop('boar'); });
  const troops = [boars];
  if (!FOES.wolf?.field) troops.push(troop('wolf'));
  for (const F of Object.values(FOES)) if (F.field) troops.push(await F.field(wild, ground, kit, kit.randomizer(4128)));
  const everyone = troops.flatMap(t => t.animals);
  everyone.forEach(a => { a.others = everyone; });
  const chance = kit.randomizer(4127), shards = createShards(chance); wild.add(shards.mesh);
  const pack = bindFoes(kit, everyone.filter(a => FOES[a.kind]), ground, chance);
  const { foes, revive, disengage } = pack;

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
    const replaced = FOES.nepent?.field && !bloom;
    plants.setMatrixAt(i, m4.compose(at.set(x, y - .01, z), quat.setFromEuler(euler.set(0, turn, 0)), big.setScalar(replaced ? 0 : size)));
    if (!replaced) solids.push({ kind:'drum', x, z, r:.56 * size, y0:y - .5, y1:y + 1.75 * size });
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
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 2.2), up = new THREE.Vector3(0, 1, 0), slope = new THREE.Vector3(), lay = new THREE.Quaternion();
  const who = { x:0, z:0, near:false, roll:false };   // roll 為玩家正在閃避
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
    wild.visible = show; pack.time(elapsed);
    if (!show) { for (const a of foes) if (a.foe.state !== 'idle' && a.foe.state !== 'dead') a.foe.rest(); return; }
    dt = min(dt, .05) * (kit.slow ?? 1); clock.value = elapsed;
    // 野豬看的是玩家的腳，沒有 kit.hero 時用鏡頭
    const hero = kit.hero ?? { x:px, y:py - 1.7, z:pz }, held = !!kit.play?.panel && kit.play.panel !== 'fall' || !!kit.hold;
    who.x = hero.x; who.z = hero.z; who.roll = !!kit.fight?.roll; who.near = hero.y + 1.7 - kit.height(hero.x, hero.z) < 7;
    shards.update(held ? 0 : dt);
    const sight = SIGHT * clamp(Math.sqrt(kit.detail.value), .7, 1.6), near = NEAR * clamp(kit.detail.value, .5, 3), seen = py - kit.height(px, pz) < 7;
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()));
    shadows = 0;
    for (const t of troops) {
      t.begin();
      for (const a of t.animals) {
        const far = hypot(a.x - px, a.z - pz, a.y - py);
        if (a.foe?.state === 'dead') revive(a, who.x, who.z, elapsed);
        if (far > sight + 30) { if (a.foe && a.foe.state !== 'idle' && a.foe.state !== 'dead') a.foe.rest(); continue; }
        const foe = a.foe;
        if (!foe) { if (dt > 0) a.step(dt, px, pz, seen); } else if (dt > 0 && !(held && foe.state !== 'idle')) {
          if (foe.state === 'dead') { foe.think(dt, who); foe.after(dt, a.x, a.z); if (foe.look.burst >= 1 && !a.burst) { a.burst = true; shards.burst(a); } }
          else { const x0 = a.x, z0 = a.z; foe.think(dt, who); a.step(dt, who.x, who.z, who.near); foe.after(dt, x0, z0); }
          a.body?.step(dt);   // 骨架，見 boar-rig.js
        }
        if (foe?.state === 'dead' && foe.look.burst >= 1) continue;
        ball.center.set(a.x, a.y + .5, a.z);
        if (far > sight || !frustum.intersectsSphere(ball)) continue;
        const grow = a.size * (1 - smooth(sight - 14, sight, far) * .98); t.draw(a, far < near, grow, far / near);
        shadow(a.x, a.z, a.yaw, .85 * grow, 1.75 * grow);
      }
      t.end();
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
  return { group, world:true, update, solids, nepent:i => list[i], animals:everyone, flocks, ground, foes, shards, disengage, get engaged() { return foes.reduce((n, a) => n + ANGRY.has(a.foe.state), 0); } };
}

export default { name:'beasts', group:'outer', priority:30, visible:distance => true, space:'world', build };
