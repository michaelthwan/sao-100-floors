// 出招和閃避的動作：選目標、踏前、收招、閃避方向。連斬到第幾刀由規則決定。每個動作都綁定規則中的一次出招（swing）或閃避（roll），
// 規則那邊一結束，during() 便為 false，身體的動作隨之完結。身體的位移由片段的 go 推出，腳才不會滑。AI 協作，human_reviewed: false。
import { nearest } from './combat-rules.js?v=25';
import { travel } from './hero-assets.js?v=7';
import { MOVES, LINKS, RESTS, SKILLS, CUTS, PLAYS, LUNGE, GLIDE, AIM, PERFECT, LOCK, FOES } from './combat-data.js?v=23';

const { sin, cos, min, max, abs, atan2, hypot, exp, PI } = Math;
const wrap = a => atan2(sin(a), cos(a)), mix = (a, b, t) => a + (b - a) * min(1, max(0, t));

// C 為 combat.js 的共用狀態
export function createAction(C) {
  const { hero } = C, final = LINKS.length - 1;
  let last = null, rolled = null, lunge = null, rest = null, glide = null, seen = 0;   // last、rolled 為上一幀仍在進行的出招和閃避

  // 面前最合適的野豬，沒有時傳回 null
  function pick(reach = AIM.far) {
    const held = C.lock; if (held && held.foe.state !== 'dead') { const [x, z] = nearest(held, hero.x, hero.z); if (hypot(x - hero.x, z - hero.z) < max(reach, 4.2)) return held; }
    // 按着方向時，以那個方向選目標；沒有按時以鏡頭方向
    let best = null, least = 9; const { going } = C, aim = going.x || going.z ? atan2(-going.x, -going.z) : C.aim;
    for (const a of C.foes()) {
      if (a.foe.state === 'dead') continue;
      const [x, z] = nearest(a, hero.x, hero.z), d = hypot(x - hero.x, z - hero.z); if (d > reach || abs((a.y ?? hero.y) - hero.y) > 1.6) continue;
      const to = d < .3 ? aim : atan2(hero.x - x, hero.z - z), off = min(abs(wrap(to - aim)), abs(wrap(to - hero.yaw)) + .25); if (off > AIM.wide && d > AIM.far) continue;   // 貼身的敵人不論方位都可選。方向只影響先後
      const cost = off + d * .35; if (cost < least) { least = cost; best = a; }
    }
    return best;
  }
  // 往野豬還可走多遠，和方向。沒有野豬時不設上限
  function room(foe, way) {
    if (!foe) return { x:-sin(way), z:-cos(way), far:9 };
    const [x, z] = nearest(foe, hero.x, hero.z), d = hypot(x - hero.x, z - hero.z) || 1e-6; return { x:(x - hero.x) / d, z:(z - hero.z) / d, far:max(0, d - LUNGE.close) };
  }
  const stride = (name, far) => { const all = travel(name, 0, 1); return all > .1 ? min(far / all, far > 8 ? 1 : LUNGE.most) : 1; };
  const far = way => ({ x:hero.x - sin(way) * 40, z:hero.z - cos(way) * 40 });

  // 動作的時間直接跟規則走，暫停和頓幀時也對得上
  function swing({ move, link }) {
    const { fight, going } = C, w = fight.swing, plain = link >= 0, name = plain ? LINKS[link] : SKILLS[move];
    // 身體轉向面前的野豬；沒有野豬時朝移動或鏡頭的方向。不鎖定，下一刀重新選
    const foe = pick(MOVES[move].seek), way = going.x || going.z ? atan2(-going.x, -going.z) : C.aim, go = room(foe, way);
    hero.face(foe ?? far(way), AIM.turn); rest = glide = rolled = null;
    const gain = stride(name, go.far); let at;
    if (plain) {
      const L = MOVES[move].links[link], all = L.start + L.active + L.end;
      at = () => (w.t < w.start ? w.t / w.start * L.start : w.t < w.start + w.active ? L.start + (w.t - w.start) / w.active * L.active : L.start + L.active + (w.t - w.start - w.active) / w.end * L.end) / all;
      lunge = { w, x:go.x, z:go.z, k:0, step:() => { const u = at(), d = travel(name, lunge.k, u) * gain; lunge.k = u; return d; } };
    } else {
      const K = CUTS[name], [rule, clip] = K.at(-1), all = w.start + w.active + w.end;
      at = () => { const t = w.t / all * rule, i = max(1, K.findIndex(k => k[0] >= t)), [a, b] = K[i - 1], [c, d] = K[i]; return mix(b, d, (t - a) / (c - a)) / clip; };
      lunge = { w, x:go.x, z:go.z, k:0, step:() => { const u = at(), d = travel(name, lunge.k, u) * gain; lunge.k = u; return d; } };
    }
    hero.play(name, { long:w.start + w.active + w.end, ...PLAYS.swing, gain, at, during:() => fight.swing === w });
    last = w; return w;
  }
  // 野豬快要撞到的一刻才閃：在 soon 秒內會撞上這個位置
  function close() {
    for (const a of C.foes()) {
      const F = a.foe.stats ?? FOES[a.kind];
      if (a.foe.imminent) { if (a.foe.imminent(hero, PERFECT.soon)) return true; continue; }
      if (!F?.dash || !F.touch) continue;
      const { state, t } = a.foe, wait = state === 'charge' ? 0 : state === 'warn' ? F.warn - t : 9; if (wait > PERFECT.soon) continue;
      const x = hero.x - a.x, z = hero.z - a.z, s = sin(a.yaw), c = cos(a.yaw), ahead = x * s + z * c; if (ahead < 0 || abs(x * c - z * s) > F.touch + .2) continue;
      if (wait + max(0, ahead - (F.half ?? .6) * a.size - F.touch) / F.dash < PERFECT.soon) return true;
    }
    return false;
  }
  // 有方向時身體轉過去衝刺，完結時接上奔跑；沒有方向時向後跳開，仍面向野豬
  function dodge({ x, z, back }) {
    lunge = rest = glide = last = null; if (close()) C.perfect();
    const { fight } = C, r = rolled = fight.roll; hero.face(back ? pick() : far(atan2(-x, -z)), AIM.turn);
    hero.play(back ? 'dodge_back' : 'dodge', { long:r.last, ...PLAYS.dodge, during:() => fight.roll === r, at:() => min(1, r.t / r.last) });
  }
  // 出招或閃避在規則中已結束（完結、被取代、受傷或倒下）：唯一的收尾處
  function settle() {
    const { fight, going } = C, ready = fight.state === 'ready', moving = going.x || going.z;
    if (last && fight.swing !== last) {
      const { link } = last; last = lunge = null;
      if (fight.state !== 'down') hero.face(null);
      // 沒有接招也沒有走路：由這一刀的姿勢回到架式
      if (ready && link >= 0 && !moving && C.on) {
        const name = RESTS[link], go = room(pick(), hero.yaw), gain = stride(name, go.far), me = rest = { name, t:0, x:-sin(hero.yaw), z:-cos(hero.yaw), gain };
        me.long = hero.play(name, { ...PLAYS.rest, gain, during:() => rest === me });
      }
    }
    if (rolled && fight.roll !== rolled) {
      const r = rolled; rolled = null; if (fight.state !== 'down') hero.face(null);
      if (ready && !r.back) glide = { x:r.x, z:r.z, v:GLIDE.v };   // 餘速和重新起步的速度相加，剛好不停頓
    }
    if (rest && (!ready || moving || !C.on || rest.t >= rest.long)) rest = null;
    if (glide && !ready) glide = null;
  }
  function step(dt) {
    if (lunge && C.fight.swing === lunge.w) { const d = lunge.step(); hero.push(lunge.x * d, lunge.z * d); }
    if (rest && dt) { const was = rest.t; rest.t += dt; const d = travel(rest.name, was / rest.long, rest.t / rest.long) * rest.gain; hero.push(rest.x * d, rest.z * d); }
    if (glide && dt) { const v = glide.v; glide.v *= exp(-(C.going.x || C.going.z ? GLIDE.rate : GLIDE.stop) * dt); hero.push(glide.x * v * dt, glide.z * v * dt); if (glide.v < .15) glide = null; }
  }
  // ---- 鎖定。再按換下一個，只有一個時放開
  const alive = a => a.foe.state !== 'dead', away = a => hypot(a.x - hero.x, a.z - hero.z);
  function lock() {
    const list = C.foes().filter(a => alive(a) && away(a) < LOCK.far && abs((a.y ?? hero.y) - hero.y) < 4), side = a => wrap(atan2(hero.x - a.x, hero.z - a.z) - C.aim);
    const ahead = list.filter(a => abs(side(a)) < 1.1); if (!list.length) { C.lock = null; return false; }
    if (!C.lock) { C.lock = (ahead.length ? ahead : list).reduce((a, b) => away(b) + abs(side(b)) * 5 < away(a) + abs(side(a)) * 5 ? b : a); return true; }
    // 向右數下一個
    const now = side(C.lock), rest = list.filter(a => a !== C.lock).map(a => [a, (now - side(a) + PI * 4) % (PI * 2)]).sort((a, b) => a[1] - b[1]);
    C.lock = rest[0]?.[0] ?? null; return true;
  }
  // 每幀：目標倒下後換最近一個正在戰鬥的；太遠便放開。傳回鏡頭要轉多少
  function follow(dt) {
    const a = C.lock; if (!a) return 0;
    if (!alive(a)) C.lock = C.foes().filter(b => alive(b) && b.foe.state !== 'idle' && b.foe.state !== 'back' && away(b) < LOCK.next).sort((b, c) => away(b) - away(c))[0] ?? null; else if (away(a) > LOCK.lose) C.lock = null;
    if (!C.lock || away(C.lock) < .5) return 0;
    return wrap(atan2(hero.x - C.lock.x, hero.z - C.lock.z) - C.aim) * (1 - exp(-LOCK.turn * dt));
  }
  return {
    lock, follow,
    // 鏡頭看著的野豬：最近一隻正在戰鬥的
    get target() { if (C.lock) return C.lock; let best = null, near = 11; for (const a of C.foes()) { const s = a.foe.state; if (s === 'dead' || s === 'idle' || s === 'back') continue; const d = hypot(a.x - hero.x, a.z - hero.z); if (d < near) { near = d; best = a; } } return best; },
    swing, dodge, tick() { const dt = C.impact.frozen ? 0 : C.clock - seen; seen = C.clock; settle(); step(dt); },
    halt() { lunge = rest = glide = null; }, unlink() { C.fight.unlink(); },   // 不再踏前；下一刀由第一刀開始
    clear() { lunge = rest = glide = last = rolled = null; },
    // 最後一刀進行中，未可再斬
    get spent() { return C.fight.swing?.link === final; }, restAt:0, get chain() { return C.fight.swing?.link ?? -1; },
  };
}
