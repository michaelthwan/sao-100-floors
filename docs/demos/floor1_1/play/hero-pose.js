// 玩家的姿勢：讀取片段、按速度混合走跑、疊上動作（出招、閃避、受傷、倒下）、呼吸和轉頭。腿在 hero-legs.js 再修正。
// 動作有兩種。限時的動作到 long 秒自己完結；跟隨規則的動作必須交出 during()，它一變成 false 動作便完結，
// 所以動作不會比規則的狀態活得久。AI 協作，human_reviewed: false。
import * as THREE from 'three';
import { ACTS, OUT, ARMED } from './combat-data.js?v=23';

const { sin, cos, min, max, abs, exp, atan2, sqrt, floor, hypot } = Math;
const clamp = (v, a, b) => min(b, max(a, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const toward = (rate, dt) => 1 - exp(-rate * dt);

// ground(x, z) 為身體座標一點的地面，相對腳底的高度
export function createPose(ground) {
  const RIGHT = new THREE.Vector3(1, 0, 0);
  let D = null, N = 0, bones = [], id, hipsAt = 0, upper, lower, pose, tmp, look = 0, nod = 0, bank = 0, lie = 0, S = null, lead = null, wasSpeed = 0, seen = 0, aloft = 0;
  const hips = [0, 0, 0], tmpHips = [0, 0, 0];
  const act = [];   // 進行中的動作：{ name, t, long, w, rise, stay, walk, keep, at, during, gain, way, swap, stop, done }

  // ---- 姿勢：每骨一個四元數，另加骨盆位置
  function sample(clip, t, into, at) {
    const c = D.clips[clip], f = c.loop ? (t - floor(t)) * c.n : clamp(t, 0, 1) * (c.n - 1), a = min(c.n - 1, floor(f)), b = c.loop ? (a + 1) % c.n : min(c.n - 1, a + 1), k = f - a, A = (c.at + a) * N * 4, B = (c.at + b) * N * 4, T = D.turns;
    for (let i = 0; i < N * 4; i += 4) {
      const s = T[A + i] * T[B + i] + T[A + i + 1] * T[B + i + 1] + T[A + i + 2] * T[B + i + 2] + T[A + i + 3] * T[B + i + 3] < 0 ? -k : k;
      for (let j = 0; j < 4; j++) into[i + j] = (T[A + i + j] * (1 - k) + T[B + i + j] * s) / 32767;
    }
    for (let j = 0; j < 3; j++) at[j] = mix(D.hips[(c.at + a) * 3 + j], D.hips[(c.at + b) * 3 + j], k);
  }
  function blend(w, mask) {
    if (w <= 0) return;
    for (let b = 0; b < N; b++) {
      const k = mask ? w * mask[b] : w, i = b * 4; if (k <= 0) continue;
      const s = pose[i] * tmp[i] + pose[i + 1] * tmp[i + 1] + pose[i + 2] * tmp[i + 2] + pose[i + 3] * tmp[i + 3] < 0 ? -k : k;
      let l = 0; for (let j = 0; j < 4; j++) { const v = pose[i + j] * (1 - k) + tmp[i + j] * s; pose[i + j] = v; l += v * v; }
      l = 1 / sqrt(l || 1); for (let j = 0; j < 4; j++) pose[i + j] *= l;
    }
    const k = mask ? w * mask[hipsAt] : w; for (let j = 0; j < 3; j++) hips[j] = mix(hips[j], tmpHips[j], k);
  }
  const layer = (clip, t, w, mask) => { sample(clip, t, tmp, tmpHips); blend(w, mask); };

  // 躺在斜坡上：身體跟地面傾斜。片段在平地製作，骨盆越低，跟得越多
  const spin = new THREE.Quaternion(), own = new THREE.Quaternion();
  function settle(w) {
    const k = smooth((.62 - tmpHips[1]) / .42), low = ground(0, tmpHips[2] + .45), high = ground(0, tmpHips[2] - .75); lie = max(lie, k * w); if (k <= 0) return;
    spin.setFromAxisAngle(RIGHT, clamp(atan2(high - low, 1.2), -.6, .6) * k).multiply(own.fromArray(tmp, hipsAt * 4)).toArray(tmp, hipsAt * 4); tmpHips[1] += mix(low, high, .375) * k;
  }

  // 只動上身的片段：骨盆仍屬原來的站姿，由腰補回兩者的分別，胸便和片段一樣正
  function upright(k) { const i = id.Spine * 4, clip = own.fromArray(tmp, hipsAt * 4), me = spin.fromArray(pose, hipsAt * 4).invert().multiply(clip).multiply(clip.fromArray(tmp, i)); clip.slerp(me, k).toArray(tmp, i); }

  // 劍身碰到地面時抬高：手腕先轉，不夠時抬起整條手臂。劍尖和劍身中段都要離地。在 alive() 之後才知道劍在哪裡
  const ARM = ['Pelvis', 'Spine', 'Chest', 'ClavicleR', 'ArmR', 'ForearmR', 'HandR'], TIP = [1.03, .62], OVER = .035, turnAll = ARM.map(() => new THREE.Quaternion()), at = ARM.map(() => new THREE.Vector3()), tip = new THREE.Vector3(), aside = new THREE.Vector3(), raise = [0, 0];
  function clear(dt) {
    const hand = bones[id.HandR], blade = hand.children.find(b => b.isBone && !b.matrixAutoUpdate), want = [0, 0]; let most = 0, side = false;
    if (blade) {
      ARM.forEach((n, i) => { const b = bones[id[n]]; if (i) { at[i].copy(b.position).applyQuaternion(turnAll[i - 1]).add(at[i - 1]); turnAll[i].copy(turnAll[i - 1]).multiply(b.quaternion); } else { at[0].fromArray(hips); turnAll[0].copy(b.quaternion); } });
      for (const y of TIP) {
        tip.set(0, y, 0).applyMatrix4(blade.matrix).applyQuaternion(turnAll[6]).add(at[6]); const lack = ground(tip.x, tip.z) + OVER - tip.y; if (lack <= 0) continue;
        const h = hypot(tip.x - at[6].x, tip.z - at[6].z), w = min(.55, lack / max(.25, h)), s = min(.75, max(0, lack - w * h) / max(.3, hypot(tip.x - at[4].x, tip.z - at[4].z)));
        want[0] = max(want[0], w); want[1] = max(want[1], s); if (lack > most) { most = lack; aside.set(tip.x - at[4].x, 0, tip.z - at[4].z).normalize(); side = true; }
      }
    }
    if (side) aside.set(-aside.z, 0, aside.x);   // 令劍尖向上的轉軸
    for (const [k, joint] of [[0, 6], [1, 4]]) {
      raise[k] += (want[k] - raise[k]) * toward(want[k] > raise[k] ? 45 : 12, dt); if (raise[k] < .002) continue;
      const b = bones[id[ARM[joint]]]; own.copy(turnAll[joint - 1]).invert(); b.quaternion.premultiply(spin.setFromAxisAngle(tip.copy(aside).applyQuaternion(own), raise[k]));
    }
  }

  const euler = new THREE.Euler(), quat = new THREE.Quaternion();
  const api = {
    // moves 見 hero-assets.js，by 為骨名到骨頭的 Map
    bind(moves, by) {
      D = moves; N = D.bones.length; pose = new Float32Array(N * 4); tmp = new Float32Array(N * 4);
      id = Object.fromEntries(D.bones.map((n, i) => [n, i])); bones = D.bones.map(n => by.get(n)); hipsAt = id.Pelvis;
      // 片段的骨盆位置按腿長縮放，換了腿長不同的模型時腳仍在地面
      const leg = by.get('CalfL').position.length() + by.get('FootL').position.length(), k = leg / (moves.leg ?? leg); if (abs(k - 1) > .002) D = { ...moves, hips:moves.hips.map(v => v * k) };
      const low = /^(Pelvis|Thigh|Calf|Foot|Toe|Front|Side|Back)/; upper = D.bones.map(n => low.test(n) ? 0 : 1); lower = upper.map(u => 1 - u);
    },
    // ---- 給 hero-legs.js：hips 可直接修改；get 讀一根骨的四元數；lie 為躺下的程度
    hips, get hipsAt() { return hipsAt; }, get id() { return id; }, get lie() { return lie; },
    // 帶着雙腳走的動作：{ clip, u（位置 0 至 1）, gain（步幅的倍數）, way（身體實際被推向的世界方向，沒有時為前方） }，沒有時為 null
    get lead() { return lead; },
    get:(b, to) => to.set(pose[b * 4], pose[b * 4 + 1], pose[b * 4 + 2], pose[b * 4 + 3]),

    // 每幀第一步。s 見 hero.js 的 S，gait 為 { a, b, k }。傳回動作佔用雙腳的程度（0 為腳照常貼地）
    compose(s, { a, b, k }) {
      const { clock, guard, moving, airy, phase, speed } = s; S = s;
      sample('idle', clock * .5, pose, hips);
      const still = clock / D.clips.guard.time; if (guard > .01) layer('guard', still, guard);
      if (moving > 0) {
        const w = smooth(moving); if (k < 1) layer(a.clip, phase + a.shift, w);
        if (k > 0 && (a.clip !== b.clip || k >= 1)) layer(b.clip, phase + b.shift, w * k);
        // 持劍時：慢走只換上身，快跑用整個持劍奔跑的片段
        const fast = smooth((speed - ARMED.from) / (ARMED.full - ARMED.from)); if (guard > .01 && fast > 0) layer(ARMED.clip, phase + ARMED.shift, w * guard * fast);
        if (guard > .3 && fast < 1) layer('guard', still, w * guard * .45 * (1 - fast), upper);
      }
      if (s.vault) {
        // 沿用躍擊的前傾和擺臂，骨盆高度改由碰撞弧線帶動。
        const t = s.vault, w = smooth(t / .24) * smooth((1 - t) / .24);
        layer('air', t, w);
        layer('leap', .24 + t * .48, .45 * w, upper);
        hips[1] = mix(hips[1], .9, w);
      } else if (airy) layer('air', clock, airy * .85);
      // 由高處落地：屈膝卸力
      const past = clock - seen; seen = clock; if (!s.grounded) aloft += past; else { if (aloft > .28 && !act.length && past < .2) api.play('land', { long:min(.6, .3 + aloft * .3), rise:.03 }); aloft = 0; }
      let free = 0; lie = 0; lead = null;
      for (const m of act) {
        const c = D.clips[m.name], u = m.at ? m.at() : ACTS[m.name].once ? min(1, m.t / c.time) : m.stay ? clock / c.time * .5 : m.t / m.long;
        if (m.done) sample(ARMED.clip, phase + ARMED.shift, tmp, tmpHips); else sample(m.name, u, tmp, tmpHips);
        const w = smooth(m.w), run = ACTS[m.name].top ? 1 : m.walk ? smooth(moving) : 0; if (ACTS[m.name].lie) settle(w); if (ACTS[m.name].top) upright(1 - smooth(moving));
        blend(w, upper); blend(w * (1 - run), lower); if (m.walk || m.done) continue;
        free = max(free, w); if (c?.plant) lead = { clip:c, u:clamp(u, 0, 1), gain:m.gain, way:m.way };
      }
      return free;
    },
    // 第二步，在腳步改好骨盆高度之後
    write() { for (let i = 0; i < N; i++) if (bones[i]) api.get(i, bones[i].quaternion); bones[hipsAt].position.fromArray(hips); },
    set(name, q) { bones[id[name]].quaternion.copy(q); },
    turn(name, x, y, z) { bones[id[name]].quaternion.multiply(quat.setFromEuler(euler.set(x, y, z))); },
    // 第三步，在腿就位之後：呼吸、轉彎側身、望向鏡頭所指的方向、衣襬。off 為鏡頭和身體方向之差
    alive(dt, { clock, moving, speed, turnRate }, off, pitch) {
      const ahead = clamp(off, -1.1, 1.1) * (act.length ? .15 : 1 - .6 * moving) * (abs(off) > 2 ? 0 : 1);
      look += (ahead - look) * toward(5, dt); nod += (clamp(pitch, -.4, .4) * .6 - nod) * toward(5, dt);
      bank += (clamp(turnRate * speed * -.012, -.16, .16) - bank) * toward(7, dt);
      const breathe = sin(clock * 1.7) * .014 * (1 - moving);
      api.turn('Chest', breathe, look * .16, bank * .5); api.turn('Spine', 0, look * .12, bank * .5); api.turn('Neck', -breathe * .6 - nod * .4, look * .3, 0); api.turn('Head', -nod * .6, look * .34, 0);
      // 衣襬有少許風
      for (let i = 1; i < 4; i++) for (const s of 'LR') api.turn('Back' + i + s, sin(clock * 2.1 + i * .7 + (s === 'L')) * (.012 + .012 * moving), 0, 0);
      clear(dt);
    },

    // ---- 動作
    // 播放一個動作，之前的動作隨即淡出。傳回實際秒數，沒有此動作時傳回 0
    play(name, { long, keep, rise = .07, at, during, swap, gain = 1, way } = {}) {
      const move = ACTS[name]; if (!move || !D) return 0;
      if ((at || move.stay) && !during) throw new Error(`動作 ${name} 沒有自己的長度，必須交出 during()`);
      for (const m of act) m.stop = true;
      const m = { name, t:0, long:long ?? D.clips[name].time, w:0, rise:move.once ? .06 : move.stay ? .3 : rise, stay:!!move.stay, walk:!!move.walk, keep:keep ?? !move.turn, at, during, gain, way };
      if (move.swap) { m.swapAt = m.long * move.swap; m.swap = swap; }
      act.push(m); return m.long;
    },
    stop(name) { for (const m of act) if (!name || m.name === name) m.stop = true; },
    // 動作唯一的完結處：被取代或 stop()、規則的狀態已過、或時間到，三者都在這裡淡出和移除
    tick(dt) {
      for (let i = act.length - 1; i >= 0; i--) {
        const m = act[i], was = m.t; m.t += dt; if (m.during && !m.during()) {
          // 閃避播完：腿由持劍奔跑接上，不停在最後一格
          if (!m.stop && ACTS[m.name].run && m.at() > .97) { m.done = true; S.phase = ARMED.after; S.moving = 1; }
          m.stop = true;
        }
        // 可以走動後，一開步便放手，不必等動作播完
        if (ACTS[m.name].loose < m.t / m.long && S.speed > .8 && S.speed > wasSpeed) m.stop = true;
        const over = m.stop || !m.at && !m.stay && m.t > m.long - OUT; m.w = clamp(m.w + (over ? -dt / OUT : dt / m.rise), 0, 1);
        if (m.swapAt !== undefined && was < m.swapAt && m.t >= m.swapAt) m.swap?.();
        if (over && m.w <= 0) act.splice(i, 1);
      }
      wasSpeed = S?.speed ?? 0;
    },
    get doing() { return act.findLast(m => !m.stop && !(m.during && !m.during()))?.name ?? null; },
    get kept() { return act.some(a => a.keep); },
    reset() { act.length = 0; look = nod = bank = lie = wasSpeed = seen = aloft = raise[0] = raise[1] = 0; },
  };
  return api;
}
