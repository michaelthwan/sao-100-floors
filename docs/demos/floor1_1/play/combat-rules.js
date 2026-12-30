// 戰鬥規則：出招、命中、閃避、受傷、經驗。不用 Three.js 和 DOM，也沒有全域狀態。
// 用固定步長計算，結果不受幀率影響。接法見 createFight() 的傳回值。
import { deriveStats, spend, explainAction, staminaTick, skillTiming } from '../../../shared/stats/stats-core.js';
import { LEVEL, WEAPONS, MOVES, DODGE, HURT, BUFFER, DODGE_BUFFER, CALM, CHAIN, KNOCK, FOES } from './combat-data.js?v=23';

const { hypot, sin, cos, atan2, PI, abs, min, max, round, floor } = Math;
const STEP = 1 / 120, EPS = 1e-9;
export const need = level => round(LEVEL.base * level ** LEVEL.power);
// 命中時把對方推向刀的去向。side 為由正前方向左轉多少弧度
const knock = (yaw, move, link) => { const [side, far] = link < 0 ? KNOCK[move] : KNOCK.slash[link]; return { x:-sin(yaw + side), z:-cos(yaw + side), far }; };
const ease = u => 1 - (1 - min(1, max(0, u))) ** 2;   // 位移先快後慢

// 野豬身體的中線上，離 (x, z) 最近的一點
export function nearest(foe, x, z) {
  const s = sin(foe.yaw), c = cos(foe.yaw), l = (foe.foe?.stats?.half ?? .6) * foe.size, t = max(-l, min(l, (x - foe.x) * s + (z - foe.z) * c));
  return [foe.x + s * t, foe.z + c * t];
}
// 扇形內是否打中。hero 面向 (-sin yaw, -cos yaw)，同鏡頭
export function reaches(hero, foe, reach, arc) {
  if (abs((foe.y ?? hero.y) - hero.y) > 1.6) return null;
  const [x, z] = nearest(foe, hero.x, hero.z), dx = x - hero.x, dz = z - hero.z, d = hypot(dx, dz), thick = .28 * foe.size;
  if (d - thick > reach) return null;
  if (d > .45) { let off = atan2(-dx, -dz) - hero.yaw; off -= PI * 2 * floor((off + PI) / (PI * 2)); if (abs(off) - Math.asin(min(1, thick / d)) > arc * PI / 180) return null; }
  return { x, z, d };
}

export function createFight({ stats, training, saved, weapon = 'iron_sword', on = () => {} }) {
  if (!stats) throw new Error('createFight：缺少 stats-rules.json');
  let level, xp, hp, held, d, stamina, state, swing, roll, push, stun, safe, grace, cool = {}, next, spare, link = -1, gap = 0, serial = 0, busy, bruised, hero = null;
  const derive = () => { d = deriveStats({ level, gear:[{ slot:'main_hand', weight_kg:WEAPONS[held].kg }], statuses:stamina?.exhausted ? ['exhausted'] : [] }, stats); };
  function load(data) {
    const ok = data?.v === 1 && Number.isInteger(data.level) && data.level >= 1 && data.level <= stats.attributes.level_cap;
    level = ok ? data.level : 1; held = ok && WEAPONS[data.weapon] ? data.weapon : weapon; stamina = null; derive();
    xp = ok && data.xp >= 0 && data.xp < need(level) ? data.xp : 0;
    // 倒下途中重新載入時，由滿血開始
    hp = ok && data.hp > 0 ? min(d.hp_max, data.hp) : d.hp_max;
    stamina = { sp:d.sp_max, delay:0, exhausted:false, exhausted_t:0 };
    state = 'ready'; clear(); safe = grace = spare = busy = 0; cool = {}; bruised = false;
  }
  function clear() { swing = roll = push = next = null; stun = 0; link = -1; }
  const save = () => ({ v:1, level, xp, hp, weapon:held });
  const fail = reason => ({ ok:false, reason });
  function pay(action, extra) {
    const why = explainAction(stamina, action, d, stats, extra);
    if (!why.ok) return fail(why.reason === 'not_enough_sp' ? 'no_sp' : why.reason);
    if (training?.sp) return { ok:true };
    stamina = spend(stamina, action, d, stats, extra).state; derive(); return { ok:true };
  }

  // 普通斬和閃避到了 next 便可接下一招，不必等收招完
  const linked = () => swing ? swing.t >= swing.next - EPS : !!roll && roll.t >= DODGE.next - EPS;
  function strike(name) {
    const M = MOVES[name]; if (!M) throw new Error('沒有這一招：' + name);
    if (state === 'down') return fail('down');
    if (M.level > level) return fail('locked');
    if (cool[name] > EPS) return fail('cooldown');
    if (state !== 'ready' && !linked()) {
      const left = swing ? swing.next - swing.t : roll ? DODGE.next - roll.t : 9;
      if (left > BUFFER) return fail('busy');
      next = { name }; return { ok:true, queued:true };
    }
    const paid = pay(M.action, { weapon_kg:WEAPONS[held].kg, hits:1 }); if (!paid.ok) return paid;
    const m = d.attack_speed_mult, T = M.action === 'skill' ? skillTiming({ pre_motion_ms:M.start, post_motion_delay_ms:M.end }, d, stats) : null;
    // 連斬到第幾刀：最後一刀之後，或停得太久，由第一刀開始
    link = !M.links ? -1 : link >= 0 && link < M.links.length - 1 && (swing || gap < CHAIN.link) ? link + 1 : 0;
    const L = M.links?.[link] ?? M, start = (T ? T.pre_motion_ms : L.start / m) / 1000, active = L.active / 1000, end = (T ? T.post_motion_delay_ms : L.end / m) / 1000;
    swing = { id:++serial, move:name, link, damage:L.damage, phase:'start', t:0, start, active, end, touch:start + active * (L.touch ?? 0), next:L.next ? start + active + (L.next - L.start - L.active) / m / 1000 : start + active + end, struck:new Set() };
    roll = null; state = 'swing'; if (M.cooldown) cool[name] = M.cooldown;
    if (M.hits) { const k = T.pre_motion_ms / M.start; swing.parts = M.hits.map(h => ({ at:h.at * k / 1000, damage:h.damage })); swing.part = 0; swing.touch = swing.parts[0].at; swing.damage = swing.parts[0].damage; }
    on('swing', { id:swing.id, move:name, link }); return { ok:true };
  }
  function dodge(x = 0, z = 0) {
    if (state === 'down') return fail('down');
    // 閃避可取消任何招式和受傷的硬直，只有倒下和正在閃避時不能。閃避中早按少許時先記住
    if (roll) {
      const left = roll.last - roll.t;
      if (left > DODGE_BUFFER) return fail('busy');
      next = { x, z }; return { ok:true, queued:true };
    }
    let l = hypot(x, z); const back = l < .01;
    const paid = pay(back ? 'backstep' : 'dodge'); if (!paid.ok) return paid;
    if (back) { x = sin(hero?.yaw ?? 0); z = cos(hero?.yaw ?? 0); l = 1; }
    clear(); state = 'dodge'; safe = max(safe, d.iframe_s);
    roll = { t:0, last:back ? DODGE.backTime : DODGE.time, x:x / l, z:z / l, back, far:back ? DODGE.back : DODGE.far * d.roll_distance_mult };
    on('dodge', { x:roll.x, z:roll.z, back }); return { ok:true };
  }
  // 看準的閃避：敵人慢下來，牠那一擊會遲到。無敵延長到那一擊過去為止
  function ward(time) { if (roll) safe = max(safe, time); }
  function hurt(damage, from) {
    if (state === 'down' || !(damage > 0)) return 'none';
    if (safe > EPS) { on('evade', { t:roll?.t ?? 9 }); return 'evade'; }
    if (grace > EPS) return 'none';
    if (!training?.hp) hp = max(0, hp - round(damage)); bruised = true; busy = CALM;
    // 輕擊不打斷出招和走路
    if (from?.weight === 'light' && hp) { grace = HURT.light; on('hurt', { damage, hp, light:true }); return 'hurt'; }
    clear();
    if (from && hero) { const dx = hero.x - from.x, dz = hero.z - from.z, l = hypot(dx, dz) || 1; push = { t:0, x:dx / l, z:dz / l }; }
    if (!hp) { state = 'down'; push = null; on('hurt', { damage, hp }); on('down', {}); return 'down'; }
    state = 'hurt'; stun = HURT.stun; grace = HURT.grace; on('hurt', { damage, hp, push:push && { x:push.x, z:push.z } }); return 'hurt';
  }
  function reward(kind) {
    const F = FOES[kind]; if (!F) return null;
    const up = gain(F.xp);
    return { xp:F.xp, col:F.col, item:F.item, level, up };
  }
  // 加經驗。任務獎勵也由這裡加
  function gain(n) {
    let up = false; xp += n;
    while (level < stats.attributes.level_cap && xp >= need(level)) { xp -= need(level); level++; up = true; }
    if (up) { derive(); if (hp > 0) hp = d.hp_max; on('level', { level }); }
    on('save', {}); return up;
  }

  // 一個固定步
  function step(foes, out) {
    for (const k in cool) cool[k] = max(0, cool[k] - STEP); safe = max(0, safe - STEP); grace = max(0, grace - STEP);
    if (busy > 0) { busy = max(0, busy - STEP); if (!busy && bruised) { bruised = false; on('save', {}); } }
    const tired = stamina.exhausted; stamina = staminaTick(stamina, STEP, { in_combat:busy > 0 }, d, stats); if (tired !== stamina.exhausted) derive();
    gap = swing ? 0 : gap + STEP;
    if (swing) {
      const w = swing, M = MOVES[w.move]; w.t += STEP;
      const phase = w.t < w.start - EPS ? 'start' : w.t < w.start + w.active - EPS ? 'active' : 'end';
      // 多段的劍技：到了下一擊，之前打中過的可以再中
      if (w.parts && w.part + 1 < w.parts.length && w.t >= w.parts[w.part + 1].at - EPS) { w.part++; w.damage = w.parts[w.part].damage; w.touch = w.parts[w.part].at; w.struck.clear(); }
      if (phase !== 'start' && w.phase !== 'end' && hero && w.t >= w.touch - EPS) {   // 劍掃到面前才算命中，不是有效時間一開始
        const at = { x:hero.x + out.x, y:hero.y, z:hero.z + out.z, yaw:hero.yaw };
        for (const a of foes) {
          if (!a.foe || a.foe.state === 'dead' || w.struck.has(a)) continue;
          const touch = reaches(at, a, M.reach, M.arc); if (!touch) continue;
          w.struck.add(a);
          const got = a.foe.hurt(round(w.damage * WEAPONS[held].power), { x:at.x, z:at.z, heavy:!!M.heavy, breaks:w.link === M.links?.length - 1, push:knock(at.yaw, w.move, w.link) });
          if (!got) continue;
          busy = CALM; w.landed = true;
          on('hit', { foe:a, id:w.id, move:w.move, link:w.link, part:w.part ?? 0, last:!w.parts || w.part === w.parts.length - 1, damage:got.damage, kill:got.kill, x:touch.x, y:(a.y ?? at.y) + .6 * a.size, z:touch.z });
          if (swing !== w) return;   // 事件中取消了出招
        }
      }
      if (phase === 'end' && w.phase !== 'end' && !w.landed) on('whiff', { id:w.id, move:w.move });
      w.phase = phase;
      if (swing === w && w.t >= w.start + w.active + w.end - EPS) { swing = null; state = 'ready'; }
    } else if (roll) {
      const r = roll, path = r.back ? DODGE.hop : DODGE.dash, was = path(r.t / r.last); r.t += STEP; const k = (path(min(1, r.t / r.last)) - was) * r.far;
      out.x += r.x * k; out.z += r.z * k; if (r.t >= r.last - EPS) { roll = null; state = 'ready'; }
    } else if (state === 'hurt') {
      if (push) { const was = ease(push.t / HURT.stun); push.t += STEP; const k = (ease(push.t / HURT.stun) - was) * HURT.push; out.x += push.x * k; out.z += push.z * k; }
      stun -= STEP; if (stun <= EPS) { push = null; state = 'ready'; }
    }
    if (next && (state === 'ready' || next.name && linked())) { const n = next; next = null; if (n.name) strike(n.name); else dodge(n.x, n.z); }
  }

  load(saved);
  return {
    strike, dodge, hurt, ward, reward, gain, save, load, unlink() { link = -1; },   // unlink：下一刀由第一刀開始
    tick(dt, at, foes = []) {
      if (at) hero = at;
      const out = { x:0, z:0, free:true };
      if (dt > 0) { spare += min(dt, .1); while (spare >= STEP - EPS) { spare -= STEP; step(foes, out); } }
      out.free = state === 'ready'; return out;
    },
    heal(n) { if (state === 'down' || !(n > 0)) return 0; const was = hp; hp = min(d.hp_max, hp + round(n)); if (hp > was) on('save', {}); return hp - was; },
    disengage() { if (state !== 'down') { clear(); state = 'ready'; } busy = 0; if (bruised) { bruised = false; on('save', {}); } },
    revive() { hp = d.hp_max; stamina = { sp:d.sp_max, delay:0, exhausted:false, exhausted_t:0 }; derive(); clear(); state = 'ready'; safe = grace = busy = 0; cool = {}; bruised = false; on('save', {}); },
    equip(id) { if (!WEAPONS[id]) return false; held = id; derive(); on('save', {}); return true; },
    get hp() { return hp; }, get hpMax() { return d.hp_max; }, get sp() { return stamina.sp; }, get spMax() { return d.sp_max; }, get exhausted() { return stamina.exhausted; },
    get level() { return level; }, get xp() { return xp; }, get next() { return need(level); }, get weapon() { return held; }, get state() { return state; },
    get immunity() { return max(safe, grace); }, get safe() { return safe > EPS; }, get cooldown() { return cool.slant ?? 0; }, cooling:name => cool[name] ?? 0, knows:name => !(MOVES[name].level > level), get swing() { return swing; }, get roll() { return roll; }, get stats() { return d; },
  };
}
