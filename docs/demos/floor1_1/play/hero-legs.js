// 玩家的腳：走路時貼地的腳釘在原處，站定時離得太遠才踏一小步，再求出膝蓋的位置。身體座標以腳底為原點，+Z 為前方。
// 只改骨盆高度和兩腿六根骨。骨頭名稱：ThighL、CalfL、FootL、ToeL，右邊為 R。AI 協作，human_reviewed: false。
import * as THREE from 'three';

const { sin, min, max, abs, exp, atan2, cos, hypot, sqrt, PI } = Math;
const wrap = a => atan2(sin(a), cos(a)), clamp = (v, a, b) => min(b, max(a, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const toward = (rate, dt) => 1 - exp(-rate * dt);
const REACH = .64, HOP = .16;   // 出招時着地的腳離髖關節多遠（水平，公尺）便要跨一步；這一步至少多少秒

// 第三項為 hero.js 的座標換算：out 由身體座標到世界，in 相反
export function createLegs(hero, pose, { floorAt, outX, outZ, inX, inZ }) {
  const { hips, get } = pose; let drop = 0, THIGH = .387, CALF = .403, SOLE = .026, LEG = .788;   // 腿長和腳尖骨離地的高度，bind() 由模型量出
  const q = [0, 1, 2, 3, 4].map(() => new THREE.Quaternion()), v = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new THREE.Vector3()), UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0);
  const legs = [['L', .5], ['R', 0]].map(([s, mid]) => ({ s, mid, down:false, x:0, y:0, z:0, yaw:0, t:0, fx:0, fy:0, fz:0, fyaw:0, step:1, toe:new THREE.Vector3(), turn:new THREE.Quaternion(), hip:new THREE.Vector3(), knee:new THREE.Vector3(), ankle:new THREE.Vector3(), pin:0, slip:0, ox:0, oz:0, rise:0, led:null, on:false, hop:false, up:0, ease:0, fromX:0, fromZ:0, at:0, to:1, overX:0, overZ:0 }));

  // 出招和閃避時的腳。片段記下每隻腳何時着地：着地的腳釘在世界的原處，身體走多走少、轉身、被擋住也不會滑；
  // 離地時由原處跟上片段，並預先改落點，令身體走完餘下的路時姿勢剛好和片段相同
  function led(l, { clip, u, gain, way }, wx, wz, dt) {
    const P = clip.plant[l.s], last = clip.n - 1, i = Math.round(u * last); let on = P[i] === '1' && !l.hop;
    if (l.led !== clip) { l.ox = l.fresh ? 0 : l.x - wx; l.oz = l.fresh ? 0 : l.z - wz; if (l.fresh) { l.x = wx; l.z = wz; } l.on = on; }
    const wasX = l.x, wasZ = l.z;   // 着地時停在上一格的位置，不再移動
    if (on) {
      l.up = 0; l.ox = l.x - wx; l.oz = l.z - wz; if (hypot(l.ox, l.oz) > .2 && hypot(inX(l.x, l.z) - l.hip.x, inZ(l.x, l.z) - l.hip.z) > REACH) { on = false; l.hop = true; }
    }
    if (!on) {
      if (l.on || l.led !== clip) {
        if (l.on) { l.ox = l.x - wx; l.oz = l.z - wz; } l.fromX = l.ox; l.fromZ = l.oz; l.at = u; let a = i; if (l.hop) while (a <= last && P[a] === '1') a++; while (a <= last && P[a] !== '1') a++; let b = a; while (b < last && P[b + 1] === '1') b++;
        l.to = max(a > last ? 1 : a / last, l.hop ? u + HOP / clip.time : 0); l.overX = l.overZ = 0; l.over = a <= last;
        // 身體餘下實際要走的路，和片段原本的路之差。way 為被推向的方向，可以和身體的朝向不同
        if (a <= last && clip.go) { const go = clip.go[b] - clip.go[a], fx = outX(0, 1) - hero.x, fz = outZ(0, 1) - hero.z; l.overX = (way ? way.x * abs(go) : fx * go) * gain - fx * go; l.overZ = (way ? way.z * abs(go) : fz * go) * gain - fz * go; }
      }
      const k = smooth((u - l.at) / max(.001, l.to - l.at) * 1.14); l.ox = mix(l.fromX, l.overX, k); l.oz = mix(l.fromZ, l.overZ, k); l.x = wx + l.ox; l.z = wz + l.oz;
      // 動作淡入時姿勢仍在變，腳每秒最多走 14 公尺，不會跳過去。腳未離地時走得更慢，落後的便先抬起，不貼地拖行
      let late = 0;
      if (P) { const d = hypot(l.x - wasX, l.z - wasZ), most = (.5 + 13.5 * smooth((l.y - floorAt(wasX, wasZ) - SOLE) / .05)) * dt; late = max(0, d - most); if (d > most) { l.x = wasX + (l.x - wasX) * most / d; l.z = wasZ + (l.z - wasZ) * most / d; } }
      // 起腳處和落點離得越遠，抬得越高
      if (!l.hop) l.up = l.over ? sin(PI * k) * min(.12, .35 * hypot(l.fromX - l.overX, l.fromZ - l.overZ)) : 0;
      if (l.hop) { l.up = sin(PI * k) * .1; if (k >= 1) { l.hop = false; l.up = 0; } }
      l.up = max(l.up, min(.07, late * .6));
    }
    l.on = on; l.led = clip;
  }

  // 閃避被牆或野豬擋住：實際走的路遠少於片段，便改為急停的姿勢，不在原地空跑
  let was = null, short = 0;
  function block(dt) {
    const { lead } = pose; if (!lead?.clip.go || !lead.clip.runs) { was = null; short = 0; return; }
    const { clip, u } = lead, at = k => { const f = k * (clip.n - 1), i = min(clip.n - 2, Math.floor(f)); return clip.go[i] + (clip.go[i + 1] - clip.go[i]) * (f - i); };
    if (was && was.clip === clip && dt > 0 && u > was.u) { const want = at(u) - at(was.u), got = hypot(hero.x - was.x, hero.z - was.z); short = got < want * .4 ? short + dt : 0; if (short > .03 && u < .85) { short = 0; pose.play('brace'); } }
    was = { clip, u, x:hero.x, z:hero.z };
  }

  function read(l) {
    const P = l.bones, pel = get(pose.hipsAt, q[0]);
    l.hip.copy(P.thigh.position).applyQuaternion(pel).add(v[0].fromArray(hips));
    get(P.ti, q[1]).premultiply(pel); l.knee.copy(P.calf.position).applyQuaternion(q[1]).add(l.hip);
    get(P.ci, q[2]).premultiply(q[1]); l.ankle.copy(P.foot.position).applyQuaternion(q[2]).add(l.knee);
    get(P.fi, l.turn).premultiply(q[2]); l.toe.copy(P.toe.position).applyQuaternion(l.turn).add(l.ankle);
  }
  function solveLeg(l) {
    // 腳尖的目標已在 l.toe，腳掌方向在 l.turn。兩節腿求膝蓋的位置
    const P = l.bones, to = v[1], pel = get(pose.hipsAt, q[0]);
    l.hip.copy(P.thigh.position).applyQuaternion(pel).add(v[0].fromArray(hips));
    for (let k = 0; ; k++) {
      to.copy(l.toe).sub(v[2].copy(P.toe.position).applyQuaternion(l.turn));
      if (to.distanceTo(l.hip) < LEG || k > 9) break;
      // 夠不到時踮起腳跟
      l.turn.premultiply(q[3].setFromAxisAngle(v[3].copy(RIGHT).applyAxisAngle(UP, l.ry), .1));
    }
    const d = v[4].copy(to).sub(l.hip); let far = d.length(); if (far > LEG) { d.multiplyScalar(LEG / far); far = LEG; }
    d.normalize();
    const along = (THIGH * THIGH - CALF * CALF + far * far) / (2 * far), high = sqrt(max(0, THIGH * THIGH - along * along));
    // 膝蓋朝原姿勢的方向彎，幾乎伸直時朝身體前方
    const pole = v[5].copy(l.knee).sub(l.hip); pole.z += .06; pole.addScaledVector(d, -pole.dot(d)).normalize();
    const knee = v[6].copy(l.hip).addScaledVector(d, along).addScaledVector(pole, high);
    get(P.ti, q[1]).premultiply(pel);
    q[3].setFromUnitVectors(v[2].copy(P.calf.position).applyQuaternion(q[1]).normalize(), v[3].copy(knee).sub(l.hip).normalize()); q[1].premultiply(q[3]);
    get(P.ci, q[2]).premultiply(q[1]);
    const end = v[7].copy(l.hip).addScaledVector(d, far);
    q[3].setFromUnitVectors(v[2].copy(P.foot.position).applyQuaternion(q[2]).normalize(), v[3].copy(end).sub(knee).normalize()); q[2].premultiply(q[3]);
    P.thigh.quaternion.copy(q[4].copy(pel).invert().multiply(q[1])); P.calf.quaternion.copy(q[4].copy(q[1]).invert().multiply(q[2])); P.foot.quaternion.copy(q[4].copy(q[2]).invert().multiply(l.turn));
  }
  const reach = l => { const ank = v[1].copy(l.toe).sub(v[2].copy(l.bones.toe.position).applyQuaternion(l.turn)), flat = hypot(ank.x - l.hip.x, ank.z - l.hip.z); return l.hip.y - ank.y - sqrt(max(.04, LEG * LEG - flat * flat)); };
  function walk(dt, { moving, phase, grounded, vault }, half, far, free) {
    const stride = moving > .35 && free < .01, reachOut = far * half, { lie } = pose;
    let need = 0; block(dt);
    for (const l of legs) {
      read(l); l.ry = 0; const px = l.x, pz = l.z, low = !l.fresh && l.y - floorAt(px, pz) - SOLE < .04;
      if (vault) {
        // 左膝先帶起，右腳晚收晚放。沿用兩節腿解算，保留腳掌方向。
        const left = l.s === 'L', t = vault - (left ? -.04 : .04), k = smooth(t / .29) * smooth((1 - t) / .3);
        l.toe.y = mix(l.toe.y, left ? .52 : .48, k);
        l.toe.z = mix(l.toe.z, (left ? .34 : -.12) + .32 * (t - .5), k);
      }
      const ax = l.toe.x, ay = l.toe.y, az = l.toe.z;   // 片段原本的位置
      if (free > .5 && grounded && pose.lead) {
        led(l, pose.lead, outX(ax, az), outZ(ax, az), dt); const g = floorAt(l.x, l.z); l.y = max(g * (1 - lie) + hero.y * lie + ay, g + SOLE * .8) + l.up; l.yaw = l.fyaw = hero.yaw; l.down = true; l.fresh = false; l.step = 1;
        l.toe.set(inX(l.x, l.z), l.y - hero.y, inZ(l.x, l.z)); need = max(need, reach(l)); continue;
      }
      l.led = null; l.hop = false; l.up = 0;
      if (free > .5 || !grounded) { l.down = false; l.step = 1; l.fresh = true; const g = grounded ? floorAt(outX(ax, az), outZ(ax, az)) - hero.y : 0; l.toe.y = ay + g; l.x = outX(ax, az); l.z = outZ(ax, az); l.y = hero.y + l.toe.y; l.yaw = hero.yaw; l.fx = l.x; l.fy = l.y; l.fz = l.z; l.pin = 0; continue; }
      if (!stride) l.ease = .14;
      if (stride) {
        const wasX = l.x, wasZ = l.z; l.step = 1;   // 起步前未踏完的一步作廢
        // 以左右腳各自的相位計：0.5 為貼地的中點
        const p = (phase - l.mid + .5 + 1) % 1, off = p - .5, on = abs(off) < half;
        if (on) {
          if (!l.down) { l.down = true; l.fresh = false; l.y = floorAt(l.x, l.z) + SOLE; l.yaw = hero.yaw; l.pin++; }
        } else {
          if (l.down || l.fresh) { l.down = false; l.fresh = false; l.fx = l.x; l.fy = l.y; l.fz = l.z; }
          // 離地後由原處跟上片段，再伸向下一個落點
          const swing = ((off > 0 ? off - half : off + 1 - half) / (1 - 2 * half)), a = smooth(swing / .5), b = smooth((swing - .45) / .55);
          let x = outX(ax, az), z = outZ(ax, az), y = floorAt(x, z) + ay;
          x = mix(l.fx, x, a); z = mix(l.fz, z, a); y = mix(l.fy, y, a);
          const nx = outX(ax * .8, reachOut), nz = outZ(ax * .8, reachOut), ny = floorAt(nx, nz) + SOLE;
          l.x = mix(x, nx, b); l.z = mix(z, nz, b); l.y = max(mix(y, ny + max(0, ay - SOLE) * (1 - b), b), mix(l.fy, ny, swing) + sin(swing * PI) * .05);
          l.yaw += wrap(hero.yaw - l.yaw) * toward(14, dt);
          // 剛起步時相位可能在半途：用 0.14 秒追上，腳不會跳過去
          if (l.ease > 0) { const k = min(1, dt / l.ease); l.ease -= dt; l.x = mix(wasX, l.x, k); l.z = mix(wasZ, l.z, k); }
        }
      } else {
        // 站定：腳釘在原地，離得太遠或身體轉開時才踏一小步，每次一隻腳
        const wx = outX(ax, az), wz = outZ(ax, az), other = legs[l === legs[0] ? 1 : 0];
        if (l.fresh) { l.fresh = false; l.x = wx; l.z = wz; l.yaw = hero.yaw; l.step = 1; l.y = floorAt(wx, wz) + SOLE; }
        if (l.step >= 1 && !l.down) { l.step = 0; l.fx = l.x; l.fy = l.y; l.fz = l.z; l.fyaw = l.yaw; l.down = true; }
        if (l.step >= 1 && other.step >= 1 && (hypot(l.x - wx, l.z - wz) > .13 || abs(wrap(hero.yaw - l.yaw)) > .42)) { l.step = 0; l.fx = l.x; l.fy = l.y; l.fz = l.z; l.fyaw = l.yaw; }
        if (l.step < 1) {
          l.step = min(1, l.step + dt / .24); const k = smooth(l.step), y = floorAt(wx, wz) + SOLE;
          l.x = mix(l.fx, wx, k); l.z = mix(l.fz, wz, k); l.y = mix(l.fy, y, k) + sin(l.step * PI) * .07; l.yaw = l.fyaw + wrap(hero.yaw - l.fyaw) * k;
          if (l.step >= 1) l.pin++;
        } else l.y = floorAt(l.x, l.z) + SOLE;
      }
      if (low && pose.lead?.clip.go && pose.lead.u < .1) { l.x = px; l.z = pz; }   // 動作剛淡入，身體已移動：快要着地的腳留在原地
      l.toe.set(inX(l.x, l.z), l.y - hero.y, inZ(l.x, l.z)); l.ry = wrap(l.yaw - hero.yaw); l.turn.premultiply(q[3].setFromAxisAngle(UP, l.ry));
      // 貼地的腳夠不到時，骨盆降低
      need = max(need, reach(l));
    }
    drop += (clamp(need, 0, .2) - drop) * toward(need > drop ? 30 : 9, dt);
    hips[1] -= drop;
  }

  return {
    legs, walk, solve() { for (const l of legs) solveLeg(l); }, fresh() { for (const l of legs) l.fresh = true; },
    bind(by, id) {
      const at = new THREE.Vector3(), toe = by.get('ToeL'); toe.updateWorldMatrix(true, false); SOLE = toe.getWorldPosition(at).y; THIGH = by.get('CalfL').position.length(); CALF = by.get('FootL').position.length(); LEG = (THIGH + CALF) * .997;
      for (const l of legs) { const s = l.s; l.bones = { thigh:by.get('Thigh' + s), calf:by.get('Calf' + s), foot:by.get('Foot' + s), toe:by.get('Toe' + s), ti:id['Thigh' + s], ci:id['Calf' + s], fi:id['Foot' + s] }; l.fresh = true; } },
    reset() { drop = short = 0; was = null; for (const l of legs) { l.fresh = true; l.led = null; l.down = false; l.step = 1; } },
  };
}
