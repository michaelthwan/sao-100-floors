// 玩家的身體：把素材、姿勢、腿、劍、材質和影子接在一起，並交出其他模組使用的介面。
// 位置由 main.js 交入，這裡不處理按鍵和戰鬥規則。每幀的次序：步態 → 姿勢 → 腳步 → 腿 → 呼吸 → 手指 → 劍。
// 素材來源見 hero-assets.js。AI 協作，human_reviewed: false。
import * as THREE from 'three';
import { loadHero } from './hero-assets.js?v=6';
import { createPose } from './hero-pose.js?v=18';
import { createLegs } from './hero-legs.js?v=4';
import { createSword } from './hero-sword.js?v=3';
import { createLook } from './hero-look.js?v=3';
import { createShade } from './hero-shade.js?v=2';
import { ACTS, GAITS } from './combat-data.js?v=20';

const { sin, cos, min, max, exp, atan2, hypot, PI } = Math;
const wrap = a => atan2(sin(a), cos(a)), clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, toward = (rate, dt) => 1 - exp(-rate * dt);

export function createHero(kit, scene) {
  const group = new THREE.Group(); group.name = '玩家'; group.visible = false;
  const { play } = kit, hero = { x:0, y:0, z:0, yaw:0, floor:0, ready:false, group };
  // 每幀的狀態，姿勢和腿都讀它。moving、guard、airy 為 0 至 1；phase 為步態的相位
  const S = { clock:0, speed:0, phase:0, moving:0, airy:0, guard:0, grounded:true, turnRate:0 };
  let body = null, shade = null, ready = false, wasYaw = 0, drawn = false, facing = null, turning = 9, shove = [0, 0], armed = null, sn = 0, cs = 1;

  // ---- 身體座標和世界座標互換
  const floorAt = (x, z) => { const g = kit.walk.ground(x - kit.TX, z - kit.TZ, hero.floor, .45); return g < hero.floor - .5 ? hero.floor : g; };
  const outX = (x, z) => hero.x - (x * cs + z * sn), outZ = (x, z) => hero.z - (-x * sn + z * cs);
  const inX = (x, z) => -((x - hero.x) * cs - (z - hero.z) * sn), inZ = (x, z) => -((x - hero.x) * sn + (z - hero.z) * cs);
  const pose = createPose((x, z) => floorAt(outX(x, z), outZ(x, z)) - hero.y), legs = createLegs(hero, pose, { floorAt, outX, outZ, inX, inZ }), look = createLook(), sword = createSword(kit, look);

  // ---- 每幀。at 為腳底，gx、gz 為本幀的水平位移，ask 為 { yaw（鏡頭方向）, pitch, grounded, show, fade }
  function update(dt, at, gx, gz, ask) {
    hero.x = at.x; hero.y = at.y; hero.z = at.z; S.clock += dt;
    const far = hypot(gx, gz), now = dt > 0 ? far / dt : 0;
    S.speed += (min(now, 12) - S.speed) * toward(12, dt); if (S.speed < .02) S.speed = 0;
    if (facing) { const yaw = atan2(hero.x - facing.x, hero.z - facing.z); hero.yaw += wrap(yaw - hero.yaw) * toward(turning, dt); }
    else if (now > .4 && !pose.kept) hero.yaw += wrap(atan2(-gx, -gz) - hero.yaw) * toward(13, dt);
    hero.yaw = wrap(hero.yaw); sn = sin(hero.yaw); cs = cos(hero.yaw); S.grounded = ask.grounded; S.vault = kit.walk.vault;
    if (!ready) return;
    group.visible = ask.show && ask.fade > .02; look.fade.value = ask.fade;
    S.turnRate = dt > 0 ? wrap(hero.yaw - wasYaw) / dt : 0; wasYaw = hero.yaw;
    S.moving += ((now > .5 ? 1 : 0) - S.moving) * toward(now > .5 ? 12 : 10, dt); if (S.moving < .004) S.moving = 0;
    S.airy += ((S.grounded ? 0 : 1) - S.airy) * toward(10, dt); if (S.vault || S.airy < .01) S.airy = 0;
    if (!group.visible) { legs.fresh(); pose.tick(dt); return; }
    // 步態按速度混合，相位按走過的距離前進
    let g = 1; while (g < GAITS.length - 1 && S.speed > GAITS[g].v) g++;
    const a = GAITS[g - 1], b = GAITS[g], k = clamp((S.speed - a.v) / (b.v - a.v), 0, 1), stride = mix(a.far, b.far, k), half = mix(a.half, b.half, k);
    S.phase = (S.phase + far / stride) % 1;
    S.guard += ((drawn ? 1 : 0) - S.guard) * toward(9, dt);
    const free = pose.compose(S, { a, b, k });
    legs.walk(dt, S, half, stride, free);
    pose.write(); legs.solve(); pose.alive(dt, S, wrap(ask.yaw - hero.yaw), ask.pitch);
    sword.fingers(pose); look.blink(body, S.clock);
    group.position.set(hero.x, hero.y, hero.z); group.rotation.y = hero.yaw + PI;
    sword.mesh.visible = armed ?? (play.count('anneal_blade') > 0 || play.count('iron_sword') > 0);
    sword.place(); group.updateMatrixWorld(true);
    pose.tick(dt);
  }

  // ---- 載入。先送出下載；著色器在背景編譯後才加入場景
  let by = new Map();
  const loaded = loadHero().then(async data => {
    body = data.skin; by = new Map(body.skeleton.bones.map(b => [b.name, b]));
    pose.bind(data.moves, by); legs.bind(by, pose.id);
    body.material = look.body(body.material); body.frustumCulled = false; body.castShadow = false; body.receiveShadow = true;
    group.add(data.body); sword.bind(data.sword, data.body, by); group.add(sword.mesh);
    shade = createShade(kit, body);   // 劍不入剪影，省一次繪製
    const wait = kit.warm(group); kit.compile(shade.mesh).catch(() => {});
    await wait;
    scene.add(group, shade.mesh); ready = hero.ready = true;
  }).catch(error => { console.error('[hero]', error); });
  kit.wait?.(loaded);

  return Object.defineProperties(hero, Object.getOwnPropertyDescriptors({
    loaded, update,
    // 影子要在畫場景前更新
    shadow(renderer) { if (ready) shade.update(renderer, hero, group.visible ? look.fade.value : 0, S.moving); },
    // ---- 給戰鬥和其他模組
    // 播放動作，名稱見 combat-data.js 的 ACTS。long 為秒數；keep 為動作期間不轉向；rise 為淡入秒數。傳回實際秒數，沒有此動作時傳回 0
    // at() 傳回片段位置（0 至 1），按規則的時間帶動作。交出 at 或播放 stay 的動作時必須交出 during()，傳回 false 時動作完結
    play(name, options) {
      const long = pose.play(name, { ...options, swap:() => { if (drawn === (name === 'draw')) sword.hold(drawn); } });   // 收劍途中又出招時，劍留在手
      if (long && (name === 'draw' || name === 'sheath')) drawn = name === 'draw';
      return long;
    },
    stop:name => pose.stop(name), get doing() { return pose.doing; }, moves:Object.keys(ACTS),
    // 立即改為持劍或收劍，不播動作
    hold(on) { drawn = on; sword.hold(on); }, get drawn() { return drawn; },
    // 是否顯示劍：true、false，或 null（按背包）
    arm(on) { armed = on; },
    // 面向一點，rate 為轉身的快慢，null 為恢復跟隨走路方向
    face(point, rate = 9) { facing = point; turning = rate; }, get facing() { return facing; }, turnTo(yaw) { hero.yaw = wasYaw = wrap(yaw); legs.fresh(); },
    // 閃避、擊退：加進下一幀的位移（公尺），仍受牆阻擋。main.js 取走
    push(x, z) { shove[0] += x; shove[1] += z; }, takePush() { const p = shove; shove = [0, 0]; return p; },
    slow:1,   // 移動速度的倍數，戰鬥可設為 0 至 1
    // 劍身兩端的世界座標，供刀光使用
    blade(base, tip) { if (!ready) return false; sword.points(base, tip); return true; },
    feet:legs.legs, get speed() { return S.speed; }, get materials() { return [body?.material, sword.mesh?.material]; }, bone:name => pose.id && name in pose.id ? by.get(name) : undefined,
    // 清除所有平滑和動作，回到剛站定的樣子。只供 lab.html 使用，遊戲不呼叫
    reset() { Object.assign(S, { clock:0, speed:0, phase:0, moving:0, airy:0, guard:0, grounded:true, turnRate:0 }); drawn = false; sword.hold(false); facing = null; shove = [0, 0]; pose.reset(); legs.reset(); look.reset(); },
  }));
}
