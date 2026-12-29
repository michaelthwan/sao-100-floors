// 第三人稱鏡頭。只算鏡頭位置，方向仍由 main.js 的 yaw、pitch 決定。
// 先由頭部移到右肩後，再向後伸臂。牆、天花、地面擋住時縮臂：硬限制即時生效，牆角接近時由旁邊的探線提早慢慢縮短，所以不會跳。
import * as THREE from 'three';
import { BATTLE_VIEW as B } from './combat-data.js?v=20';

const { sin, cos, min, max, abs, exp, atan2, hypot, PI } = Math;
const KEY = 'floor1_1-zoom', NEAREST = 1.1, FARTHEST = 7, USUAL = 3.4, EYE = 1.7, SIZE = .32, TIGHT = .19, SIDE = .46, SPREAD = [.09, .2, .34, .5];
// 看得見但碰撞資料較矮的牆，只擋鏡頭。世界座標 [x0, x1, y0, y1, z0, z1]
const WALLS = [[427.4, 429.2, 8, 13, -1012.4, -1001.5], [410.8, 412.6, 8, 13, -1012.4, -1001.5],
  [-114.7, -113.3, 0, 30, 1068.9, 1070], [-115.5, -113.3, 0, 30, 1070, 1072.5], [-126.7, -125.3, 0, 30, 1068.9, 1070], [-126.7, -124.5, 0, 30, 1070, 1072.5],   // 黑鐵宮門框
  [435.65, 436.45, 2.4, 6.8, 55.7, 56.4]];   // 梅達伊村屋的門框
// 草藥店的圓塔：塔內的石級沒有碰撞資料，鏡頭不進去。人在塔內時鏡頭留在眼睛的位置。[x, z, 半徑, y0, y1]
const ROUND = [[-98.3, 830.85, 1.5, -1, 6]];
const walled = (x, y, z, r) => { for (const w of ROUND) if (y > w[3] && y < w[4] && hypot(x - w[0], z - w[1]) < w[2] + r * .5) return true; for (const w of WALLS) if (x > w[0] - r && x < w[1] + r && y > w[2] && y < w[3] && z > w[4] - r && z < w[5] + r) return true; return false; };
const wrap = a => atan2(sin(a), cos(a)), ease = (from, to, rate, dt) => from + (to - from) * (1 - exp(-rate * dt));

export function createFollow(kit, rooms) {
  const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let rush = 0, zoom = USUAL, arm = 0, side = 0, hold = 0, aim = 0, free = 1, low = 0, war = 0, warm = false, last = null, talk = null, foe = null, swing = 0, push = null;
  try { const v = parseFloat(localStorage.getItem(KEY)); if (v >= 0 && v <= FARTHEST) zoom = v; } catch { /* 儲存被封鎖時用預設值 */ }
  const head = new THREE.Vector3(), from = new THREE.Vector3(), way = new THREE.Vector3(), was = new THREE.Vector3(), pace = new THREE.Vector3(), next = new THREE.Vector3(), out = new THREE.Vector3(), slow = new THREE.Vector3(), gap = new THREE.Vector3(), jab = new THREE.Vector3(), speed = new THREE.Vector3();
  const within = (r, x, y, z, pad) => {
    const dx = x - kit.TX - r.x, dz = z - kit.TZ - r.z, c = cos(r.turn ?? 0), s = sin(r.turn ?? 0);
    return abs(dx * c - dz * s) < r.w / 2 + pad && abs(dx * s + dz * c) < r.d / 2 + pad && y > (r.y0 ?? 0) - .3 && y < r.y1 - pad * 0;
  };
  // 頭部所在的室內。天花沒有碰撞資料，改用室內範圍的高度
  const near = [];
  function gather(p) { near.length = 0; for (const r of rooms.list) if (within(r, p.x, p.y, p.z, 0)) { const name = r.name; for (const q of rooms.list) if (q.name === name) near.push(q); break; } }
  const covered = (x, y, z) => { let flat = false; for (const r of near) { if (within(r, x, y + SIZE, z, .02)) return 1; if (within(r, x, (r.y0 + r.y1) / 2, z, .02)) flat = true; } return flat ? 0 : 1; };
  // 由 p 沿單位方向 d 走 want 公尺，傳回可走的長度
  function reach(p, d, want, r = SIZE) {
    let l = want * kit.walk.sight(p.x, p.y, p.z, d.x * want, d.y * want, d.z * want, r);
    const n = max(2, Math.ceil(l / .3));
    for (let i = 1; i <= n; i++) {
      const s = l * i / n, x = p.x + d.x * s, y = p.y + d.y * s, z = p.z + d.z * s;
      if (y - kit.height(x, z) > r && (!near.length || covered(x, y, z)) && !walled(x, y, z, r * .6)) continue;
      let a = l * (i - 1) / n, b = s;
      for (let k = 0; k < 7; k++) { const m = (a + b) / 2, u = p.x + d.x * m, v = p.y + d.y * m, w = p.z + d.z * m; if (v - kit.height(u, w) > r && (!near.length || covered(u, v, w)) && !walled(u, v, w, r * .6)) a = m; else b = m; }
      return a;
    }
    return l;
  }
  const back = (yaw, pitch) => way.set(sin(yaw) * cos(pitch), -sin(pitch), cos(yaw) * cos(pitch));
  const api = {
    // 拉近到底便是第一人稱。step 為滾輪格數，正數拉遠
    wheel(step) {
      const was = zoom;
      zoom = zoom ? zoom * 1.16 ** step : step > 0 ? NEAREST : 0;
      if (zoom < NEAREST * .99) zoom = 0; zoom = min(FARTHEST, zoom);
      if (zoom !== was) try { localStorage.setItem(KEY, zoom.toFixed(2)); } catch { /* 同上 */ }
    },
    from, set(v) { zoom = v < NEAREST * .99 ? 0 : min(FARTHEST, v); }, get zoom() { return zoom; }, get arm() { return arm; }, get first() { return !zoom && arm < .02; },
    // 對話時移到玩家右後方，讓出對方的臉。target 為 { x, z }，null 為結束
    talk(target) { talk = target; if (target) last = target; },
    // 拔劍後鏡頭稍遠、更高、更靠右，面前的敵人才不會被身體擋住。第一人稱不變
    // target 為正在戰鬥的野豬，沒有時為 null
    battle(on, target = null) { warm = on; foe = target; },
    // 命中時鏡頭順着刀路推一下再回來。way 為刀的方向，far 為公尺
    kick(way, far) { if (far) speed.addScaledVector(way, far * 44); },
    // 瞬移後立即就位，不由舊位置滑過去。grow 為 true 時由眼睛慢慢拉遠
    snap(grow = false) { free = 0; if (grow) { arm = 0; side = 0; free = 1; } },
    get lead() { return hold > 0 ? { k:hold, yaw:aim } : push !== null ? { k:1, yaw:push } : null; },
    // eye 為玩家眼睛的位置。傳回鏡頭位置
    get widen() { return 3.5 * rush; },
    update(eye, yaw, pitch, dt, speedNow = 0) {
      const jump = !free; free = 1;
      const going = !zoom || warm || talk || calmMotion.matches ? 0 : THREE.MathUtils.smoothstep(speedNow, 6.6, 10.8);
      rush = jump ? 0 : ease(rush, going, going > rush ? 5 : 4, dt);
      if (jump) { dt = 1; pace.set(0, 0, 0); } else if (dt > 0) pace.lerp(next.copy(eye).sub(was).divideScalar(dt).setY(0), 1 - exp(-12 * dt));
      was.copy(eye);
      hold = ease(hold, talk && zoom ? 1 : 0, 7, dt); if (hold < .004) hold = 0; if (hold > .996) hold = 1;
      if (last && hold) aim = atan2(eye.x - last.x, eye.z - last.z);
      war = ease(war, warm && zoom ? 1 : 0, B.rate, dt); if (war < .004) war = 0;
      // 向野豬輕輕多轉一點
      const off = foe && warm ? wrap(atan2(eye.x - foe.x, eye.z - foe.z) - yaw) : 0, near = foe ? min(1, max(0, hypot(eye.x - foe.x, eye.z - foe.z) - .8)) : 0;
      swing = jump ? 0 : ease(swing, abs(off) < 1.9 ? max(-B.most, min(B.most, off * B.pull)) * near : 0, B.turn, dt);
      const slim = min(1, max(.3, innerWidth / innerHeight)), veer = war * (1 - hold);
      const turn = yaw + wrap(aim - yaw) * hold + swing * veer, tilt = pitch * (1 - hold) - .05 * hold, far = zoom + .56 * rush + max(0, B.far + 1.4 * (1 - slim) - zoom) * war, want = zoom ? far * (1 - hold) + 1.35 * hold : 0; push = veer > .004 ? yaw + (swing + B.look * slim) * veer : null;
      // 拉遠時支點略低於眼睛，頭不會擋住正前方
      // 翻欄時鏡頭只跟部分升幅，讓玩家看清落點。
      head.set(eye.x, eye.y - kit.walk.lift * .56 * min(1, arm / 3) - .2 * min(1, arm / 2) + B.up * slim * war, eye.z); gather(head);
      // 戰鬥時支點慢半拍跟上，踏前和閃避才不會扯動鏡頭。由真正的頭部探路，不會穿牆
      if (jump) slow.copy(eye); slow.x = ease(slow.x, eye.x, B.lag, dt); slow.z = ease(slow.z, eye.z, B.lag, dt); if (!war) slow.copy(eye);
      gap.set(slow.x - eye.x, 0, slow.z - eye.z).multiplyScalar(war); const late = gap.length();
      if (late > .002) { gap.divideScalar(late); const go = min(late, B.slack); head.addScaledVector(gap, reach(head, gap, go)); if (late > B.slack) { slow.x = eye.x + gap.x * B.slack; slow.z = eye.z + gap.z * B.slack; } }
      if (want < .02 && arm < .02) { arm = side = 0; return out.copy(eye); }
      // 肩：離牆近時縮回正後方
      const wide = ((SIDE + B.side * war) * (1 - hold) + .82 * hold) * min(1, want / 2.4) * slim;   // 直向手機較窄，少移一點
      way.set(cos(turn), 0, -sin(turn));
      const room = wide ? reach(head, way, wide, SIZE) : 0;
      side = min(wide && !jump ? max(room, reach(head, way, wide, TIGHT)) : room, ease(side, room, room < side ? 16 : 5, dt));
      from.copy(head).addScaledVector(way, side);
      const calm = want ? reach(from, back(turn, tilt), want) : 0, hard = want && !jump ? max(calm, reach(from, back(turn, tilt), want, TIGHT)) : calm;
      // 兩旁的探線：牆角愈接近正後方，手臂愈早縮短
      let soft = calm;
      if (want && !jump) for (const a of SPREAD) for (const s of [a, -a]) { const l = reach(from, back(turn + s, tilt), want); if (l < want) soft = min(soft, l + (want - l) * a / .55); }
      // 再看走多 0.15 至 0.45 秒後的位置，轉過牆角前先縮短
      const v = pace.length();
      if (want && v > .6) for (const s of [.15, .3, .45]) {
        next.copy(pace).divideScalar(v); const go = v * s * kit.walk.sight(from.x, from.y, from.z, pace.x * s, 0, pace.z * s, SIZE);
        const l = reach(next.multiplyScalar(go).add(from), back(turn, tilt), want); if (l < want) soft = min(soft, l + (want - l) * max(0, s - .15) * .8);
      }
      low = soft < arm ? 0 : low + dt;
      arm = min(want ? hard : 99, max(arm - (jump ? 99 : 11 * dt), ease(arm, soft, soft < arm ? 13 : low > .12 ? 3.4 : 0, dt))); if (!want && arm < .03) arm = 0;
      if (jump) arm = hard;
      // 手臂幾乎縮盡時由肩回到頭，鏡頭便不會貼着門框
      if (want && arm < .6) { way.set(cos(turn), 0, -sin(turn)); from.copy(head).addScaledVector(way, side * max(0, arm) / .6); }
      out.copy(from).addScaledVector(back(turn, tilt), arm);
      // 一推：有阻尼的彈簧，約 0.2 秒回到原位
      if (speed.lengthSq() + jab.lengthSq() > 1e-7) { let left = min(dt, .1); while (left > 0) { const s = min(left, 1 / 120); left -= s; speed.addScaledVector(jab, -420 * s).multiplyScalar(exp(-26 * s)); jab.addScaledVector(speed, s); } if (jab.length() > .16) jab.setLength(.16); out.addScaledVector(jab, min(1, arm / 2)); }
      return out;
    },
  };
  return api;
}
