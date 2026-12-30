// 主動攻擊人的敵人共用的決定：發現、包圍、出招、失衡、回家。各種敵人只交出招式表和走位，見 foe-wolf-mind.js。
// 不畫東西，也不匯入 Three.js。時間用固定步長計算，所以不受幀率影響。AI 協作，human_reviewed: false。
import { FOES } from '../play/combat-data.js?v=23';
import { createLook } from './beasts-pose.js?v=2';

const { hypot, sin, cos, atan2, PI, abs, min, max, floor, exp } = Math;
const STEP = 1 / 120, EPS = 1e-9;
export const wrap = a => a - PI * 2 * floor((a + PI) / (PI * 2));
const CALM = new Set(['idle', 'back', 'dead']), BUSY = new Set(['warn', 'charge']);

// 比較這幀兩端的相對角度，避免跳幀漏判。角差取短邊，跨過背後時不誤判正面。
function passes(arc, start, end, before, now) {
  if (end < arc.start || start >= arc.end || end <= start) return false;
  const a = arc.angle(start), b = arc.angle(end), travel = b - a - wrap(now - before);
  return abs(wrap(before - a - travel / 2)) <= abs(travel) / 2 + EPS;
}

// 直劈和直刺的刀路。cut 每三個數字為出招後的秒數、刀的斜度（左右除以前方距離，向右為正）、刀尖所及的公尺數
export const BLADE = .44;   // 刀路半寬，已加人的半身寬
export function cutAt(cut, t) {
  const n = cut.length - 3; if (t <= cut[0]) return [cut[1], cut[2]]; if (t >= cut[n]) return [cut[n+1], cut[n+2]];
  let i = 3; while (cut[i] < t) i += 3; const k = (t - cut[i-3]) / (cut[i] - cut[i-3]);
  return [cut[i-2] + (cut[i+1] - cut[i-2]) * k, cut[i-1] + (cut[i+2] - cut[i-1]) * k];
}

// 招式：{ warn, charge, rest, damage, weight, lock, spin, 
//   dash, touch          衝過去撞或咬，身體中線（half）碰到人便命中
//   swing:{ at, far, wide, trace?, cut? }  範圍為前方 far 公尺、左右各 wide 弧度。依 trace 或 cut 逐幀跟著刀，否則在 at 秒判定一次。
//        arms 為兵器離正前方的角度，例如兩臂張開在左右。沒有便是正前方
//        wave:{ start, from, speed, half, deep }  貼地向前走的一道波，由 from 走到 far（公尺，不乘體型），左右各 half
//   steady,              預警時只有重擊打得斷
//   still,               預警時不轉身；whirl 為整個身體轉一圈（a.show 為畫面上多轉的角度），用來對付背後的人
//   calm }               只移動，不傷人。dash 為負數時向後跳
// plan.near(c) 每步決定走位，傳回招式名便開始預警。c 見下方 view
// plan.next(c, 招式名) 在一招完結時問一次，傳回下一招便連著出（約 0.28 秒後開始預警）
// plan.counter(c)     人站在背後太久、或在背後連打幾下時問，傳回打得到背後的招式。COUNTER 秒內只用一次
const FRONT = [0], bent = (v, side) => .69 * min(1, (side / (v.half + .15)) ** 2);   // 波面兩端後彎，和 lord-marks.js 的形狀相同
const LINK = .28, COUNTER = 3.2, BEHIND = 1.25;
export function createMind(animal, id, ground, { strike, killed }, plan) {
  const a = animal, F = a.stats ?? FOES[a.kind], order = { aim:a.yaw, want:0, spin:0, gain:14, steer:false, back:false };
  let swept = 0, spare = 0, dent = 0, poise = 0, lost = 0, stuck = 0, hero = null, struck = false, lastX = 0, lastZ = 0, reach = false, look = 0, sure = false, act = null, name = '', kick = [0, 0, 0], queue = null, fed = 0, back = 0, guard = 0, sore = 0, mad = false, roll = (a.seed * 7919 | 0) >>> 0 || 1;
  const foe = { id, stats:F, hp:F.hp, max:F.hp, state:'idle', t:0, order:null, diedAt:0, look:createLook(), hold:0, span:null, get move() { return name; } };
  const chance = () => { roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0; return roll / 4294967296; };
  const go = state => { foe.state = state; foe.t = 0; };
  const near = () => { for (let i = 0; i < 9; i++) if (ground.free(hero.x + (i ? cos(i * PI / 4) * 1.3 : 0), hero.z + (i ? sin(i * PI / 4) * 1.3 : 0), a.home[3])) return true; return false; };
  const home = () => { foe.hp = foe.max; lost = 0; go('back'); };
  const view = { a, F, foe, order, chance, get fed() { return fed; }, get back() { return back; }, d:0, face:0, off:0, hero:null, reach:true,
    // 同一時間只有一隻出招，收招後再隔半秒才輪到下一隻
    get free() { return !a.others.some(o => o !== a && o.foe && (BUSY.has(o.foe.state) || o.foe.state === 'rest' && o.foe.t < .5) && hypot(o.x - a.x, o.z - a.z) < 14); } };

  // 被同伴叫醒，或自己看見人
  foe.call = (wait = 0) => { if (foe.state !== 'idle') return; order.aim = a.yaw; look = 0; reach = true; lost = 0; poise = dent = sore = fed = back = 0; mad = false; foe.hold = wait; go('notice'); };
  const shout = () => a.others?.forEach(o => { if (o !== a && o.kind === a.kind && o.foe?.call && hypot(o.x - a.x, o.z - a.z) < (F.pack ?? 0)) o.foe.call(.5 + chance()); });

  foe.hurt = (damage, from) => {
    if (foe.state === 'dead' || foe.state === 'roar' || foe.state === 'back' && !reach) return null;
    const heavy = !!from.heavy, side = wrap(atan2(from.x - a.x, from.z - a.z) - a.yaw), calm = CALM.has(foe.state);
    foe.hp = max(0, foe.hp - damage); foe.look.struck(side < 0 ? -1 : 1, side, heavy ? 1 : foe.hp ? .55 : .9);
    const l = hypot(a.x - from.x, a.z - from.z) || 1, k = F.mass ?? 1; kick = from.push ? [from.push.x, from.push.z, max(from.push.far, foe.hp ? 0 : .8) * k] : [(a.x - from.x) / l, (a.z - from.z) / l, (foe.hp ? heavy ? .55 : .3 : .7) * k];
    if (!foe.hp) { go('dead'); foe.order = null; foe.span = null; a.speed = a.want = 0; shout(); killed(a); return { damage, kill:true }; }
    if (calm) { foe.state = 'idle'; foe.call(); shout(); } else { sore++; if (abs(side) > BEHIND) fed++; }
    const open = !BUSY.has(foe.state) || foe.state === 'warn' && !act?.steady && from.breaks && foe.t < F.yield;
    // 首領不會每次都踉蹌：連續受創到 tough 才失衡一次
    const firm = F.tough && (dent += heavy ? 2 : from.breaks ? 1 : .35) < F.tough; if (F.tough && !firm) dent = 0;
    // 連捱 temper 下仍未出過手：下一招立即出，而且只有重擊打得斷，不會被人一直壓着打
    const fury = !F.tough && !heavy && (mad || sore > (F.temper ?? 3));
    if (!firm && !fury && (F.tough || heavy && (poise <= 0 || foe.state === 'warn') || open && (from.breaks && (poise <= 0 || foe.state === 'warn') || poise <= 0))) { if (!calm) { go('stagger'); mad = false; foe.span = null; } foe.look.stagger(1); poise = F.poise; } else foe.look.stagger(.45);
    return { damage, kill:false };
  };
  // 吼叫：換階段或進場時停下，期間不受傷
  foe.roar = () => { if (foe.state === 'dead') return; queue = null; fed = back = 0; foe.span = null; foe.hold = .3; kick[2] = 0; order.want = order.side = 0; go('roar'); };
  foe.halt = () => { if (foe.state === 'charge' && !act?.calm && act?.dash && !act.swing) go('rest'); };
  foe.leave = () => { if (!CALM.has(foe.state)) home(); };
  foe.rest = () => { if (foe.state !== 'dead') { foe.hp = foe.max; foe.order = null; foe.span = null; go('idle'); a.mode = 'graze'; a.want = 0; a.goal = null; } };
  // 快要命中嗎？供完美閃避使用
  foe.imminent = (h, soon) => {
    if (!act || !BUSY.has(foe.state) || struck) return false;
    const x = h.x - a.x, z = h.z - a.z, s = sin(a.yaw), c = cos(a.yaw), ahead = x * s + z * c, wait = foe.state === 'warn' ? act.warn - foe.t : -foe.t;
    if (act.swing) {
      const w = act.swing, side = atan2(x * c - z * s, ahead);
      if (w.wave) { const v = w.wave, lateral = x * c - z * s, at = wait + v.start + max(0, ahead + bent(v, lateral) - .4 - v.from) / v.speed; return ahead > 0 && ahead < w.far && abs(lateral) < v.half + .1 && at > -v.deep / v.speed && at < soon; }
      // 連同出招前餘下的踏步
      const step = abs(act.dash ?? 0) * max(0, w.at + min(0, wait));
      if (hypot(x, z) >= (w.far + .3) * a.size + step) return false;
      if (w.trace) return (w.arms ?? FRONT).some(k => passes(w.trace, -wait, soon - wait, side - k, side - k));
      if (w.cut) {
        const from = max(w.cut[0], -wait), to = min(w.cut.at(-3), soon - wait); if (to <= from || ahead <= -.2) return false;
        const right = x * c - z * s, p = cutAt(w.cut, from)[0] * ahead, q = cutAt(w.cut, to)[0] * ahead;
        return right > min(p, q) - BLADE - .2 && right < max(p, q) + BLADE + .2;
      }
      return wait + w.at > -EPS && wait + w.at < soon && abs(side) < w.wide + .25;
    }
    if (act.calm) return false;
    return ahead > 0 && abs(x * c - z * s) < act.touch + .2 && max(0, wait) + max(0, ahead - (F.half ?? .6) * a.size - act.touch) / act.dash < soon;
  };

  function start(pick, face) {
    name = pick; act = foe.span = plan.moves[pick]; order.steer = order.back = false; order.want = order.side = 0; order.aim = act.still ? a.yaw : face; order.spin = act.spin ?? 6; sure = struck = false; queue = null; mad = sore > (F.temper ?? 3); fed = back = sore = 0; go('warn');
  }
  // 人在背後佔便宜：站了一會，或連打了幾下
  const cornered = () => {
    if (guard > 0 || !plan.counter || view.off < BEHIND || view.d > (F.near ?? 2.3) * a.size || !(back > (F.nerve ?? .55) || fed >= (F.fed ?? 3)) || !view.free) return null;
    const pick = plan.counter(view); if (pick) guard = COUNTER; return pick;
  };
  function think() {
    foe.t += STEP; poise = max(0, poise - STEP); foe.hold = max(0, foe.hold - STEP); guard = max(0, guard - STEP);
    const d = view.d = hypot(hero.x - a.x, hero.z - a.z), face = view.face = atan2(hero.x - a.x, hero.z - a.z), off = view.off = abs(wrap(face - a.yaw));
    if ((look -= STEP) <= 0) { look = .1; reach = near(); }
    view.hero = hero; view.reach = reach; back = off > BEHIND && d < 3.2 * a.size ? back + STEP : max(0, back - STEP * 2);
    order.steer = order.back = false; order.side = 0; order.gain = 14; order.spin = 5.2; order.want = 0;
    if (foe.state !== 'back') {
      lost = reach ? 0 : lost + STEP;
      if (!hero.near || d > F.lose || lost >= F.wait || hypot(a.x - a.home[0], a.z - a.home[1]) > F.leash) { home(); foe.span = null; return; }
    }
    switch (foe.state) {
      case 'roar': order.aim = face; order.spin = 2; if (foe.t >= 1.8 - EPS) go('near'); break;
      case 'notice': order.aim = face; if (foe.t >= F.notice - EPS && (off < .5 || foe.t > F.notice + .5)) go('near'); break;
      case 'near': {
        order.aim = face; if (sore > (F.temper ?? 3)) foe.hold = 0;
        const pick = cornered() ?? plan.near(view); if (pick) start(pick, face);
        break;
      }
      case 'warn':
        // 最後一段不再轉向。玩家在預警中閃避，便認定原來的方向，所以看見預警便閃也有效
        if (hero.roll && off < .5) sure = true; if (!act.still && !sure && foe.t < act.warn - act.lock) order.aim = face; order.spin = act.spin ?? 6;
        if (foe.t >= act.warn - EPS) { go('charge'); swept = 0; order.aim = a.yaw; struck = false; stuck = 0; lastX = hero.x; lastZ = hero.z; }
        break;
      case 'charge': order.aim = a.yaw; order.want = act.swing && (foe.t > act.swing.at || d < 1.15 * a.size) ? 0 : act.dash ?? 0; order.gain = 60; order.spin = 0; if (act.dash < 0) { order.back = true; order.want = -act.dash; } if (foe.t >= act.charge - EPS) { queue = plan.next?.(view, name) ?? null; mad = false; go('rest'); } break;
      case 'rest':
        order.aim = a.yaw; order.gain = 26;
        if (queue) { order.aim = face; order.spin = 5; if (foe.t >= LINK - EPS) start(queue, face); break; }
        if (foe.t > .35) { const pick = cornered(); if (pick) { start(pick, face); break; } }
        if (foe.t > act.rest * .5) { order.aim = face; order.spin = 2.6; } if (foe.t >= act.rest - EPS) { foe.span = null; foe.hold = plan.hold(view, name); go('near'); } break;
      case 'stagger': order.aim = a.yaw; if (foe.t >= F.stagger - EPS) { foe.hold = max(foe.hold, .35); go('near'); } break;
      case 'back': {
        const hx = a.home[0] - a.x, hz = a.home[1] - a.z; foe.hp = foe.max;
        order.aim = atan2(hx, hz); order.steer = true; order.want = F.stroll ?? 2.3; order.spin = 2.6;
        if (foe.t > 2 && hypot(hx, hz) < max(1.5, a.home[2] * .7) || foe.t > 40) { go('idle'); foe.order = null; a.mode = 'graze'; a.want = 0; a.wait = 3; a.aim = a.yaw; }
      }
    }
  }

  const within = (w, x, z) => hypot(x, z) < w.far * a.size && abs(wrap(atan2(x, z) - a.yaw)) < w.wide;
  // 刀落下後會繼續帶向一旁。由上一幀到這一幀每 1/120 秒查一次，人和怪物的位置取中間值
  function cuts(cut, x0, z0) {
    const from = max(swept, cut[0]), to = min(foe.t, cut.at(-3)), span = foe.t - swept; if (to < from || span <= 0) return false;
    const s = sin(a.yaw), c = cos(a.yaw), n = max(1, floor((to - from) / STEP + .5));
    for (let i = 0; i <= n; i++) {
      const t = from + (to - from) * i / n, k = (t - swept) / span, x = lastX + (hero.x - lastX) * k - x0 - (a.x - x0) * k, z = lastZ + (hero.z - lastZ) * k - z0 - (a.z - z0) * k;
      const ahead = x * s + z * c, [lean, far] = cutAt(cut, t); if (ahead > -.2 && ahead < far && abs(x * c - z * s - lean * ahead) < BLADE) return true;
    }
    return false;
  }
  Object.defineProperty(foe, 'spent', { get:() => struck });   // 這一招已判定過，不會再傷人
  const hit = () => { struck = true; return strike(act.damage ?? F.damage, a, act.weight); };
  // 每幀在 a.step 之前。player 為 { x, z, near, roll }
  foe.think = (dt, player) => {
    hero = player;
    if (kick[2] > .002) {
      const k = kick[2] * (1 - exp(-dt * 11)), x = a.x + kick[0] * k, z = a.z + kick[1] * k; kick[2] -= k;
      if (ground.free(x, z, a.home[3])) { a.x = x; a.z = z; }
    }
    if (foe.state === 'dead') { foe.t += dt; foe.order = null; return; }
    if (foe.state === 'idle') {
      spare = 0; reach = false; const d = hypot(hero.x - a.x, hero.z - a.z);
      // 主動發現人：正面看得遠，背後要很近才聽見
      const behind = abs(wrap(atan2(hero.x - a.x, hero.z - a.z) - a.yaw)) > 1.9;
      if (F.sight && hero.near && d < (behind ? F.sight * .55 : F.sight) && hypot(hero.x - a.home[0], hero.z - a.home[1]) < F.leash - 6 && near()) { foe.call(.3); shout(); }
    }
    if (foe.state !== 'idle') { foe.order = order; spare += dt; while (spare >= STEP - EPS && foe.state !== 'idle') { spare -= STEP; think(); } }
  };
  // 每幀在 a.step 之後
  foe.after = (dt, x0, z0) => {
    if (foe.state === 'charge' && hero && act.swing) {
      const w = act.swing;
      if (w.wave) {
        const v = w.wave, s = sin(a.yaw), c = cos(a.yaw), x = hero.x - a.x, z = hero.z - a.z, lateral = x * c - z * s, ahead = x * s + z * c, edge = ahead + bent(v, lateral), front = t => v.from + (t - v.start) * v.speed;
        if (swept < v.start && foe.t >= v.start) a.cue?.('swing', a.x, a.y, a.z, 1);
        if (!struck && foe.t >= v.start && ahead > 0 && ahead < w.far + .3 && abs(lateral) < v.half + .1 && edge + .4 > front(max(v.start, swept)) - v.deep && edge - .4 < front(foe.t)) hit();
        swept = foe.t;
      } else if (w.trace) {
        const x = hero.x - a.x, z = hero.z - a.z, side = wrap(atan2(x, z) - a.yaw);
        if (swept < w.trace.start && foe.t >= w.trace.start) a.cue?.('swing', a.x, a.y, a.z, 1);
        if (!struck && hypot(x, z) < w.far * a.size && (w.wide === PI || abs(side) < w.wide) &&
            (w.arms ?? FRONT).some(k => passes(w.trace, swept, foe.t, atan2(lastX - x0, lastZ - z0) - a.yaw - k, side - k))) hit();
        swept = foe.t; lastX = hero.x; lastZ = hero.z;
      } else if (w.cut) {
        if (swept < w.cut[0] && foe.t >= w.cut[0]) a.cue?.('swing', a.x, a.y, a.z, 1);
        if (!struck && cuts(w.cut, x0, z0)) hit();
        swept = foe.t; lastX = hero.x; lastZ = hero.z;
      } else if (!struck && foe.t >= w.at) { const x = hero.x - a.x, z = hero.z - a.z; struck = true; if (within(w, x, z)) hit(); a.cue?.('swing', a.x, a.y, a.z, 1); }
    } else if (foe.state === 'charge' && hero && !act.calm) {
      if (!struck && foe.t > (act.late ?? .06)) {
        const h = F.half ?? .6, s = sin(a.yaw) * h * a.size, c = cos(a.yaw) * h * a.size; let best = 99;
        for (let i = 0; i <= 4; i++) { const u = i / 4, px = lastX + (hero.x - lastX) * u - x0 - (a.x - x0) * u, pz = lastZ + (hero.z - lastZ) * u - z0 - (a.z - z0) * u, w = max(0, min(1, (px * s + pz * c) / (s * s + c * c || 1))); best = min(best, hypot(px - s * w, pz - c * w)); }
        if (best < act.touch && hit() !== 'evade' && foe.state === 'charge') go('rest');   // 被閃開時繼續衝過去
      }
      stuck = hypot(a.x - x0, a.z - z0) < dt * 1.2 && foe.t > .2 ? stuck + dt : 0; if (stuck > .1 && foe.state === 'charge') go('rest');
      lastX = hero.x; lastZ = hero.z;
    }
    a.show = foe.state === 'charge' && act?.whirl ? act.swing.trace.angle(foe.t) - act.swing.trace.from : 0;
    foe.look.step(dt, foe, act ?? F, !CALM.has(foe.state));
  };
  foe.wake = (x, z, y) => { queue = null; fed = back = guard = sore = 0; mad = false; a.show = 0; a.x = x; a.z = z; a.y = y; a.speed = 0; a.settle?.(); kick[2] = 0; foe.look.wake(); foe.state = 'idle'; foe.rest(); };
  return foe;
}
