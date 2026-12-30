// 野豬的戰鬥決定。不畫東西，只向 beasts-mind.js 交出方向和速度（order），腳步仍由原來的計算負責。
// 平常不理人，被打才還手。時間用固定步長計算，所以不受幀率影響。
import { FOES } from '../play/combat-data.js?v=23';
import { createLook } from './beasts-pose.js?v=2';

const { hypot, sin, cos, atan2, PI, abs, min, max, floor, exp } = Math;
const wrap = a => a - PI * 2 * floor((a + PI) / (PI * 2)), STEP = 1 / 120, EPS = 1e-9, soft = (dt, r) => 1 - exp(-dt * r);
export const ANGRY = new Set(['notice', 'near', 'away', 'warn', 'charge', 'rest', 'stagger']);

// animal 為 createAnimal() 的結果。strike(damage, animal) 為撞中玩家，killed(animal) 為死亡
export function createFoe(animal, id, ground, { strike, killed }) {
  const a = animal, F = a.stats ?? FOES[a.kind], order = { aim:0, want:0, spin:0, gain:14, steer:false };
  let spare = 0, poise = 0, lost = 0, stuck = 0, hero = null, struck = false, lastX = 0, lastZ = 0, reach = false, look = 0, pull = 0, backed = false, sure = false, kick = [0, 0, 0], fed = 0, back = 0, guard = 0;
  // 有人在背後站了一會或連打兩下：原地轉一圈用獠牙挑。3.5 秒內只用一次
  const GORE = { warn:.55, charge:.44, rest:.95, far:1.75, damage:.7 };
  // look 為姿勢，只交代發生了甚麼，動作見 beasts-pose.js
  const foe = { id, stats:F, hp:F.hp, max:F.hp, state:'idle', t:0, order:null, diedAt:0, look:createLook() };
  const go = state => { foe.state = state; foe.t = 0; };
  const gap = () => hypot(hero.x - a.x, hero.z - a.z);
  const toward = () => atan2(hero.x - a.x, hero.z - a.z);
  // 玩家或身旁有一處是野豬走得到的，便算走得到
  const near = () => { for (let i = 0; i < 9; i++) if (ground.free(hero.x + (i ? cos(i * PI / 4) * 1.3 : 0), hero.z + (i ? sin(i * PI / 4) * 1.3 : 0), a.home[3])) return true; return false; };
  const home = () => { foe.hp = foe.max; lost = 0; go('back'); };

  foe.hurt = (damage, from) => {
    if (foe.state === 'dead') return null;
    if (foe.state === 'back') { if (!reach) return null; }   // 走不到玩家而回家時打不傷
    const heavy = !!from.heavy, side = wrap(atan2(from.x - a.x, from.z - a.z) - a.yaw);
    foe.hp = max(0, foe.hp - damage); foe.look.struck(side < 0 ? -1 : 1, side, heavy ? 1 : foe.hp ? .55 : .9);
    // 擊退的方向和公尺。日後的 from.push = { x, z, far } 在這一行接入，其他地方只讀 kick
    const l = hypot(a.x - from.x, a.z - from.z) || 1; kick = from.push ? [from.push.x, from.push.z, max(from.push.far, foe.hp ? 0 : .8)] : [(a.x - from.x) / l, (a.z - from.z) / l, foe.hp ? heavy ? .55 : .3 : .7];   // push 為刀的去向；沒有時由玩家向外推
    if (!foe.hp) { go('dead'); foe.order = null; a.speed = a.want = 0; killed(a); return { damage, kill:true }; }
    const calm = foe.state === 'idle' || foe.state === 'back'; if (!calm && abs(side) > 1.25) fed++;
    if (calm) { backed = false; look = 0; reach = true; lost = 0; go('notice'); poise = 0; }
    // 衝刺時只有劍技能打斷；預警的前半段，連斬的最後一刀也可以
    if (heavy && (poise <= 0 || foe.state === 'warn' || foe.state === 'charge') || from.breaks && foe.state === 'warn' && foe.t < F.yield || poise <= 0 && foe.state !== 'warn' && foe.state !== 'charge') { if (!calm) go('stagger'); foe.look.stagger(1); poise = F.poise; } else foe.look.stagger(.45);
    return { damage, kill:false };
  };
  // 被玩家的身體擋住：衝刺就此停下
  foe.halt = () => { if (foe.state === 'charge') go('rest'); };
  foe.leave = () => { if (ANGRY.has(foe.state)) home(); };
  // 立刻回復平常，不走路回家。玩家已不在野外時用
  foe.rest = () => { if (foe.state !== 'dead') { foe.hp = foe.max; foe.order = null; go('idle'); a.mode = 'graze'; a.want = 0; a.goal = null; } };

  function think() {
    foe.t += STEP; poise = max(0, poise - STEP); guard = max(0, guard - STEP);
    const d = gap(), face = toward(), off = abs(wrap(face - a.yaw)); 
    if ((look -= STEP) <= 0) { look = .1; reach = near(); }
    order.steer = order.back = false; order.gain = 14; order.spin = 5.2; order.want = 0; back = off > 1.25 && d < 2.6 ? back + STEP : max(0, back - STEP * 2);
    if ((foe.state === 'near' || foe.state === 'rest' && foe.t > .4) && guard <= 0 && off > 1.25 && d < 2.6 && (back > .5 || fed > 1) && !a.others.some(o => o !== a && o.foe && (o.foe.state === 'warn' || o.foe.state === 'charge') && hypot(o.x - a.x, o.z - a.z) < 14)) { guard = 3.5; fed = back = 0; foe.gore = true; order.aim = a.yaw; go('warn'); }
    if (foe.state !== 'back') {
      lost = reach ? 0 : lost + STEP;
      if (!hero.near || d > F.lose || lost >= F.wait || hypot(a.x - a.home[0], a.z - a.home[1]) > F.leash) { home(); return; }
    }
    switch (foe.state) {
      case 'notice': order.aim = face; if (foe.t >= F.notice - EPS && off < .35) go('near'); break;
      case 'near':
        order.aim = face;
        // 走不到玩家時退開，免得在路邊被人白打
        if (!reach) { if (d < 4.5) { order.aim = face + PI; order.steer = true; order.want = 2.3; } }
        else if (d > F.from[1]) { order.steer = true; order.want = F.pace; }
        // 同一時間只有一隻預警或衝刺，其他的等牠
        else if (off < .3 && d < F.from[0] && !backed) { go('away'); lastX = a.x; lastZ = a.z; stuck = 0; pull = min(F.retreat, (F.from[0] + .1 - d) / (F.retreatTime - .12)); }
        else if (off < .3 && !a.others.some(o => o !== a && o.foe && (o.foe.state === 'warn' || o.foe.state === 'charge') && hypot(o.x - a.x, o.z - a.z) < 14)) { go('warn'); sure = false; order.aim = face; }
        break;
      case 'away':
        // 太近時面向玩家退開，預警才看得清楚。時間固定，所以不受幀率影響；退不動或玩家緊跟時照樣預警
        order.aim = face; order.back = true; order.want = pull; order.gain = 30;
        stuck = foe.t > .15 && hypot(a.x - lastX, a.z - lastZ) < .02 ? stuck + STEP : 0; if (foe.t * 120 % 6 < 1) { lastX = a.x; lastZ = a.z; }
        if (foe.t >= F.retreatTime - EPS || stuck > .15) { order.back = false; order.want = 0; go('near'); backed = true; }
        break;
      case 'warn':
        // 最後 0.15 秒不再轉向。玩家在預警中閃避，牠便認定原來的方向，所以一見背鬃發光便閃也有效
        if (foe.gore) { order.aim = a.yaw; if (foe.t >= GORE.warn - EPS) { go('charge'); struck = false; } break; }
        if (hero.roll) sure = true; if (!sure && foe.t < F.warn - .15) order.aim = face; order.spin = 2.6;
        if (foe.t >= F.warn - EPS) { go('charge'); order.aim = a.yaw; struck = backed = false; stuck = 0; lastX = hero.x; lastZ = hero.z; }
        break;
      case 'charge':
        if (foe.gore) { order.aim = a.yaw; order.gain = 30; if (foe.t >= GORE.charge - EPS) go('rest'); break; }
        order.want = F.dash; order.gain = 34; order.spin = 0;
        if (foe.t >= F.charge - EPS) go('rest');
        break;
      case 'rest': order.aim = a.yaw; order.gain = 26; if (foe.t > .55) { order.aim = face; order.spin = 2.4; } if (foe.t >= F.rest - EPS) go('near'); break;
      case 'stagger': order.aim = a.yaw; if (foe.t >= F.stagger - EPS) go('near'); break;
      case 'back': {
        const hx = a.home[0] - a.x, hz = a.home[1] - a.z; foe.hp = foe.max;
        order.aim = atan2(hx, hz); order.steer = true; order.want = 2.3; order.spin = 2.6;
        if (foe.t > 2 && hypot(hx, hz) < a.home[2] * .7 || foe.t > 40) { go('idle'); foe.order = null; a.mode = 'graze'; a.want = 0; a.wait = 3; a.aim = a.yaw; }
      }
    }
  }

  // 每幀在 a.step 之前。player 為 { x, z, near }，near 為 false 表示玩家在高空或不在場
  foe.think = (dt, player) => {
    hero = player;
    // 被打退。先於腳步計算，腳才跟得上
    if (kick[2] > .002) {
      const k = kick[2] * (1 - exp(-dt * 11)), x = a.x + kick[0] * k, z = a.z + kick[1] * k; kick[2] -= k;
      if (ground.free(x, z, a.home[3])) { a.x = x; a.z = z; }
    }
    if (foe.state === 'idle') { spare = 0; reach = false; } else if (foe.state === 'dead') { foe.t += dt; foe.order = null; } else {
      foe.order = order; spare += dt;
      while (spare >= STEP - EPS && foe.state !== 'idle') { spare -= STEP; think(); }
    }
  };
  // 甩獠牙轉一圈：頭轉到人的方位才碰到。goreAt 為出招後的秒數，met 比較這幀頭部掃過的角度，前後各留 .22 弧度
  const bearing = h => { const r = atan2(h.x - a.x, h.z - a.z) - a.yaw; return r - PI * 2 * Math.ceil((r + 1e-9) / (PI * 2)); };   // -2π 至 0
  const goreAt = h => .4 * (.5 - sin(Math.asin(1 - bearing(h) / -PI) / 3));
  const met = (h, from, to) => to < from && bearing(h) <= from + .22 && bearing(h) >= to - .22;
  // 每幀在 a.step 之後：衝刺的撞擊用本幀走過的線段判斷，每次衝刺最多一次
  foe.after = (dt, x0, z0) => {
    if (foe.gore && !['warn', 'charge', 'rest'].includes(foe.state)) foe.gore = false;
    const turned = a.show ?? 0; a.show = foe.gore && foe.state === 'charge' ? -PI * 2 * (u => u * u * (3 - 2 * u))(min(1, foe.t / .4)) : 0;
    if (foe.gore) {
      if (foe.state === 'charge' && hero && !struck && foe.t < .4 && hypot(hero.x - a.x, hero.z - a.z) < GORE.far * a.size && met(hero, turned, a.show)) { struck = true; strike(F.damage * GORE.damage, a, 'light'); }
      foe.look.step(dt, foe, F, true); return;
    }
    if (foe.state === 'charge' && hero) {
      // 起步 0.12 秒後才算撞擊，貼身時也看得到衝勢
      if (!struck && foe.t > .12) {
        const s = sin(a.yaw) * .6 * a.size, c = cos(a.yaw) * .6 * a.size, n = 4; let best = 99;
        for (let i = 0; i <= n; i++) { // 兩者的相對路線
          const u = i / n, px = lastX + (hero.x - lastX) * u - x0 - (a.x - x0) * u, pz = lastZ + (hero.z - lastZ) * u - z0 - (a.z - z0) * u, w = max(0, min(1, (px * s + pz * c) / (s * s + c * c)));
          best = min(best, hypot(px - s * w, pz - c * w));
        }
        if (best < F.touch) { struck = true; if (strike(F.damage, a) !== 'evade') { foe.look.toss = 1; if (foe.state === 'charge') go('rest'); } }   // 被閃開時繼續衝過去
      }
      // 撞到樹或邊界就停
      stuck = hypot(a.x - x0, a.z - z0) < dt * 1.2 && foe.t > .25 ? stuck + dt : 0; if (stuck > .1) go('rest');
      lastX = hero.x; lastZ = hero.z;
    }
    foe.look.step(dt, foe, F, ANGRY.has(foe.state));
  };
  // 快要命中嗎？供完美閃避使用
  foe.imminent = (h, soon) => {
    if (foe.state !== 'warn' && foe.state !== 'charge' || struck && foe.state === 'charge') return false;
    const x = h.x - a.x, z = h.z - a.z, s = sin(a.yaw), c = cos(a.yaw), ahead = x * s + z * c;
    if (foe.gore) { const wait = (foe.state === 'warn' ? GORE.warn - foe.t : -foe.t) + goreAt(h); return wait < soon && wait > -.03 && hypot(x, z) < (GORE.far + .3) * a.size; }
    const wait = foe.state === 'charge' ? 0 : F.warn - foe.t; if (wait > soon || ahead < 0 || abs(x * c - z * s) > F.touch + .2) return false;
    return wait + max(0, ahead - .6 * a.size - F.touch) / F.dash < soon;
  };
  // 重生：回到家的附近，HP 全滿
  foe.wake = (x, z, y) => { foe.gore = false; fed = back = guard = 0; a.show = 0; a.x = x; a.z = z; a.y = y; a.speed = 0; a.settle(); kick[2] = 0; foe.look.wake(); foe.state = 'idle'; foe.rest(); };
  return foe;
}

// 同一個區域可以混合多種敵人。各區自行更新動作，戰鬥只讀 foes 和 ground。
export function bindFoes(kit, foes, ground, chance) {
  let clockNow = 0;
  foes.forEach((a, id) => { const F = a.stats ?? FOES[a.kind];
    a.foe = (F.brain ?? createFoe)(a, id, ground, {
    strike:(damage, who, weight) => kit.fight?.hurt(damage, { x:who.x, z:who.z, id, weight }),
    killed(who) { who.foe.diedAt = clockNow; who.burst = false; kit.play?.emit('kill', { kind:who.kind, id, x:who.x, y:who.y, z:who.z }); },
  }); a.foe.stats = F; });
  // 野豬動作的節拍（踏地、噴氣、煞停）交給特效，見 boar-rig.js 的 BEATS。沒有人接時不做任何事
  foes.forEach(a => { a.cue = (name, x, y, z, power) => kit.play?.emit('beast', { name, x, y, z, yaw:a.yaw, size:a.size, power }); });
  function revive(a, px, pz, now) {
    const F = a.foe.stats; if (now - a.foe.diedAt < F.respawn) return;
    if (a.rooted) {
      const [x,z] = a.home;
      if (hypot(x - px, z - pz) > F.away) a.foe.wake(x, z, kit.height(x, z));
      return;
    }
    for (let i = 0; i < 20; i++) { const t = chance() * 6.28, r = a.home[2] * Math.sqrt(chance()), x = a.home[0] + cos(t) * r, z = a.home[1] + sin(t) * r; if (hypot(x - px, z - pz) > F.away && ground.free(x, z, a.home[3])) { a.foe.wake(x, z, kit.height(x, z)); return; } }
  }
  const disengage = () => foes.forEach(a => a.foe.leave());
  kit.play?.on('reset', () => foes.forEach(a => { if (a.foe.state === 'dead') a.foe.wake(a.x, a.z, kit.height(a.x, a.z)); else a.foe.rest(); }));

  return { foes, ground, revive, disengage, time(elapsed) { clockNow = elapsed; } };
}
