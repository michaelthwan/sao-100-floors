// 野豬測試，用真正的地形、道路、水和樹的位置。作弊測試：玩家由程式放在野豬旁邊；
// 幀率測試在每隻之間替玩家回滿 HP，追趕測試每步替野豬補血。只驗規則，不能證明難度合適。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { createTerrain, VILLAGE } from '../terrain.js';
import { createFight } from '../play/combat-rules.js';
import { FOES } from '../play/combat-data.js';
const FULL = FOES.boar.hp;   // 2026-12-24 由 120 試行改為 168，測試跟隨數值表

// 行動檔只借用形體檔的兩個小函式，不需要真的 Three.js
register('data:text/javascript,' + encodeURIComponent(`export const resolve=(s,c,n)=>s==='three'?{url:'data:text/javascript,export const Vector3=class{};export const Color=class{};',shortCircuit:true}:n(s,c);`));
const { createGround, createAnimal } = await import('../shared/creatures/beasts-mind.js');
const { createFoe, ANGRY } = await import('../shared/creatures/beasts-fight.js');
const { planWoods } = await import('../shared/plants/woods-plan.js');
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url))), plan = read('../layout.json'), stats = read('../../../shared/stats/stats-rules.json');
const terrain = createTerrain(plan), [TX, TZ] = plan.town.at, { hypot, sin, cos, atan2, PI, abs } = Math, wrap = a => a - PI * 2 * Math.floor((a + PI) / (PI * 2));
const randomizer = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const kit = { terrain, plan, TX, TZ, R:plan.town.radius, height:terrain.height, randomizer }, ground = createGround(kit);
for (const s of planWoods(kit).solids) ground.block(s.x, s.z, s.kind === 'box' ? s.w / 2 : s.r);
const HERDS = [[-568, 408, 30, 4], [-640, 372, 22, 2], [-776, 398, 26, 2], [-575, 175, 28, 2]], FEET = [[.145, .27], [-.145, .27], [.14, -.385], [-.14, -.385]];

function herd(seed = 7) {
  const random = randomizer(seed), log = { strikes:[], kills:[] }, list = HERDS.flatMap(([x, z, r, n]) => Array.from({ length:n }, () => createAnimal('boar', [x, z, r, false], ground, kit, random, FEET)));
  list.forEach((a, id) => { a.others = list; a.foe = createFoe(a, id, ground, { strike:(n, who) => { log.strikes.push(id); return log.hurt?.(n, who); }, killed:() => log.kills.push(id) }); });
  const step = (dt, hero, only = list) => { for (const a of only) { const x = a.x, z = a.z; a.foe.think(dt, hero); if (a.foe.state !== 'dead') a.step(dt, hero.x, hero.z, hero.near); a.foe.after(dt, x, z); } };
  return { list, log, step };
}
const bad = a => !ground.free(a.x, a.z, false) || terrain.road(a.x, a.z) <= 7 || terrain.wetland(a.x, a.z) < 0 || terrain.brook(a.x, a.z) <= 7.5 || hypot(a.x - TX, a.z - TZ) < kit.R + 62 || hypot(a.x - VILLAGE.x, a.z - VILLAGE.z) < VILLAGE.r + 12;

test('沒有被打的野豬 60 秒內不攻擊，也不逃', () => {
  const { list, log, step } = herd(), a = list[0], hero = { x:a.x + 3, z:a.z, near:true }; let moved = 0;
  for (let i = 0; i < 3600; i++) { const x = a.x, z = a.z; step(1 / 60, hero); moved = Math.max(moved, hypot(a.x - x, a.z - z) * 60); hero.x += (a.x + 3 - hero.x) * .02; hero.z += (a.z - hero.z) * .02; for (const b of list) assert.equal(b.foe.state, 'idle'); }
  assert.equal(log.strikes.length, 0); assert.ok(moved < 3.2, '走得太快，像在逃跑：' + moved);
});
test('被打後 1 秒內面向玩家（相差 15 度內），同群的不參戰', () => {
  const { list, step } = herd(); let worst = 0;
  for (const turn of [0, .8, 1.6, 2.4, PI, -2.4, -1]) for (const a of list.slice(0, 4)) {
    a.foe.rest(); a.speed = 0; for (const b of list) b.foe.rest();
    const hero = { x:a.x + sin(a.yaw + turn) * 1.8, z:a.z + cos(a.yaw + turn) * 1.8, near:true };
    a.foe.hurt(24, { x:hero.x, z:hero.z }); a.foe.hp = FULL; let t = 0;
    while (abs(wrap(atan2(hero.x - a.x, hero.z - a.z) - a.yaw)) > .26 && t < 3) { step(1 / 60, hero); t += 1 / 60; }
    worst = Math.max(worst, t); assert.ok(list.every(b => b === a || b.foe.state === 'idle'));
  }
  console.log('最慢轉身', worst.toFixed(2), '秒'); assert.ok(worst < 1);
});
test('預警 0.7 秒不傷人，衝刺每次最多撞一次，然後停 1.2 秒', () => {
  const { list, log, step } = herd(), a = list[0], hero = { x:a.x + sin(a.yaw) * 4, z:a.z + cos(a.yaw) * 4, near:true }; const spans = {}; let was = '', from = 0, t = 0, charges = 0;
  a.foe.hurt(24, hero);
  for (; t < 14; t += 1 / 120) { const n = log.strikes.length; step(1 / 120, hero, [a]); if (a.foe.state !== was) { if (was) (spans[was] ??= []).push(+(t - from).toFixed(2)); if (a.foe.state === 'charge') charges++; was = a.foe.state; from = t; } if (log.strikes.length > n) assert.ok(was === 'rest' || was === 'charge', was); }
  console.log(JSON.stringify(spans), '撞中', log.strikes.length, '衝刺', charges);
  assert.ok(log.strikes.length >= 2 && log.strikes.length <= charges); for (const v of spans.warn) assert.ok(abs(v - .7) < .02); for (const v of spans.rest) assert.ok(abs(v - 1.2) < .02); for (const v of spans.charge) assert.ok(v <= .82);
});
test('向旁閃避可以躲開衝刺，並走近反擊', () => {
  const { list, log, step } = herd(), a = list[0], hero = { x:a.x + sin(a.yaw) * 4.5, y:0, z:a.z + cos(a.yaw) * 4.5, yaw:0, near:true }, fight = createFight({ stats }); let dodged = 0, was = '';
  log.hurt = (n, w) => fight.hurt(n, w); a.foe.hurt(24, hero);
  for (let i = 0; i < 60 * 14; i++) {
    const s = fight.tick(1 / 60, hero, []); hero.x += s.x; hero.z += s.z; step(1 / 60, hero, [a]);
    if (a.foe.state === 'charge' && was !== 'charge') { const side = a.yaw + PI / 2; if (fight.dodge(sin(side), cos(side)).ok) dodged++; } was = a.foe.state;
  }
  assert.ok(dodged >= 3, String(dodged)); assert.equal(fight.hp, 342);
});
// 2026-12-25 由「一群完全相同」改為「24 群的平均相差不到 3%」。理由：每幀的先後次序會令個別一劍差一點打中或打不中，
// 舊規則 24 群只有 2 群完全相同，30、60、144 幀的平均傷害為 574、681、597；原來選的那一群剛好相同，測不出這個偏差。
// 偏差是新野豬（體型、觸碰距離、踉蹌時間）令它消失的：只換新野豬、不換規則時，24 群全部相同。再加上刀向擊退後，72 群有 66 群以上相同，平均相差不到 1%。每隻打 24 秒，前 12 秒另計，因為 24 秒內多半已經擊倒，總傷害會到頂
test('（作弊：每隻之間回滿 HP）30、60、144 幀各打 24 群，平均傷害和受傷次數相差不到 3%', () => {
  const results = [30, 60, 144].map(fps => {
    const sum = { early:0, damage:0, kills:0, hurts:0 };
    for (let seed = 1; seed <= 24; seed++) {
      let t = 0; const { list, log, step } = herd(seed), fight = createFight({ stats, on:(n, e) => { if (n === 'hit') { sum.damage += e.damage; if (t < 12) sum.early += e.damage; } } }), hero = { x:0, y:0, z:0, yaw:0, near:true };
      log.hurt = (n, w) => { const r = fight.hurt(n, w); if (r === 'hurt') sum.hurts++; return r; };
      for (const a of list.slice(0, 4)) {
        hero.x = a.x + sin(a.yaw) * 1.7; hero.z = a.z + cos(a.yaw) * 1.7;
        // 站定，每 1.5 秒出一劍（第三劍用斜斬），時間以秒計
        for (let i = 0, n = 0; i < 24 * fps; i++) {
          t = i / fps; hero.y = a.y; hero.yaw = atan2(-(a.x - hero.x), -(a.z - hero.z));
          if (t >= n * 1.5 - 1e-6) { if (fight.state === 'ready') fight.strike(n % 3 === 2 ? 'slant' : 'slash'); n++; }
          fight.tick(1 / fps, hero, [a]); step(1 / fps, hero, [a]);
        }
        fight.revive(); a.foe.rest();
      }
      sum.kills += log.kills.length;
    }
    return sum;
  });
  console.log(JSON.stringify(results)); assert.ok(results[0].kills > 0 && results[0].hurts > 0);
  for (const k of ['early', 'damage', 'hurts']) { const v = results.map(r => r[k]); assert.ok(Math.max(...v) / Math.min(...v) - 1 < .03, k + ' ' + v); }
});
test('刀向擊退不會把野豬推進路、溪、水或其他走不到的地方', () => {
  let hits = 0, edge = 0; const { list, step } = herd(5);
  for (const field of ['road', 'brook', 'wetland']) for (const a of list) {
    // 沿梯度把野豬放到禁區邊緣，再不停向禁區推
    const at = (x, z) => terrain[field](x, z), slope = () => { const v = at(a.x, a.z), gx = at(a.x + .5, a.z) - v, gz = at(a.x, a.z + .5) - v, l = hypot(gx, gz) || 1; return [-gx / l, -gz / l]; };
    [a.x, a.z] = a.home; let moved = 0; for (; moved < 4000; moved++) { const [gx, gz] = slope(), x = a.x + gx * .1, z = a.z + gz * .1; if (!ground.free(x, z, false)) break; a.x = x; a.z = z; } if (moved === 4000) continue;
    a.settle(); a.home = [a.x, a.z, 20, false]; a.foe.rest(); edge++;
    for (let i = 0; i < 240; i++) { const [x, z] = slope(); if (i % 12 === 0) { a.foe.hurt(1, { x:a.x - x * 1.5, z:a.z - z * 1.5, breaks:true, push:{ x, z, far:.95 } }); a.foe.hp = FULL; hits++; } step(1 / 60, { x:a.x - x * 1.5, z:a.z - z * 1.5, near:true }, [a]); assert.ok(!bad(a), field + ' ' + a.x + ' ' + a.z); }
  }
  console.log('在邊緣推了', edge, '隻', hits, '次'); assert.ok(edge >= 10);
});
test('玩家在預警中閃避，野豬便認定原來的方向，衝刺撞不到', () => {
  const { list, log, step } = herd(), a = list[0], hero = { x:a.x + sin(a.yaw) * 4, z:a.z + cos(a.yaw) * 4, near:true, roll:false }; a.foe.hurt(24, hero);
  for (let i = 0; i < 1200 && a.foe.state !== 'warn'; i++) step(1 / 120, hero, [a]);
  assert.equal(a.foe.state, 'warn'); step(.05, hero, [a]); const s = a.yaw + PI / 2; hero.roll = true;
  for (let i = 0; i < 50; i++) { hero.x += sin(s) * 3.2 / 50; hero.z += cos(s) * 3.2 / 50; step(1 / 120, hero, [a]); } hero.roll = false; const yaw = a.yaw, n = log.strikes.length; let went = false;
  for (let i = 0; i < 400 && a.foe.state !== 'rest'; i++) { step(1 / 120, hero, [a]); went ||= a.foe.state === 'charge'; } assert.ok(went); assert.ok(abs(wrap(a.yaw - yaw)) < .1); assert.equal(log.strikes.length, n);
});
// 2026-12-25 加入：有一次改動令野豬完全不走動，原有的測試全部照樣通過
test('沒有人打擾的野豬 60 秒內會走動，也會停下來', () => {
  const { list, step } = herd(), hero = { x:list[0].x + 200, z:list[0].z + 200, near:false }, far = list.map(() => 0), still = list.map(() => 0);
  for (let i = 0; i < 3600; i++) { const was = list.map(a => [a.x, a.z]); step(1 / 60, hero); list.forEach((a, k) => { const d = hypot(a.x - was[k][0], a.z - was[k][1]); far[k] += d; if (d < .0005) still[k]++; }); }
  console.log('60 秒走了', far.map(v => v.toFixed(1)).join(' '), '公尺'); assert.ok(far.filter(v => v > 2).length >= list.length * .8, far.join()); assert.ok(far.every(v => v < 120)); assert.ok(still.some(n => n > 60));
});
test('第四刀只在預警的前半段打斷；衝刺只有劍技打斷', () => {
  const { list, step } = herd(), a = list[0], hero = { x:a.x + sin(a.yaw) * 4, z:a.z + cos(a.yaw) * 4, near:true }, far = { x:hero.x, z:hero.z };
  const until = (state, t) => { for (let i = 0; i < 4000 && !(a.foe.state === state && a.foe.t >= t); i++) { hero.x = a.x + sin(a.yaw) * 4; hero.z = a.z + cos(a.yaw) * 4; step(1 / 120, hero, [a]); a.foe.hp = FULL; } assert.equal(a.foe.state, state); };
  a.foe.hurt(1, far); until('warn', .1); a.foe.hurt(1, { ...far, breaks:true }); assert.equal(a.foe.state, 'stagger');
  until('warn', .45); a.foe.hurt(1, { ...far, breaks:true }); assert.equal(a.foe.state, 'warn'); a.foe.hurt(1, { ...far, heavy:true }); assert.equal(a.foe.state, 'stagger');
  until('charge', .05); a.foe.hurt(1, { ...far, breaks:true }); assert.equal(a.foe.state, 'charge'); a.foe.hurt(1, { ...far, heavy:true }); assert.equal(a.foe.state, 'stagger');
});
test('（作弊：野豬每步補血）10 隻各追 60 秒，不進入路、水、城鎮和村', () => {
  // 三種玩家：走路離開、走到最近的路上站住、繞圈跑。會回家時再打一次
  let checked = 0, wrong = 0, reach = 0, dash = 0, states = new Set();
  for (const way of [0, 1, 2]) { const { list, step } = herd(11 + way);
    for (const a of list) {
      const hero = { x:a.x + 2, z:a.z, near:true }, x0 = a.x, z0 = a.z; let head = a.yaw;
      for (let i = 0; i < 3600; i++) {
        if (a.foe.state === 'idle' || a.foe.state === 'back') { if (i % 60 === 0) { if (way === 0) { hero.x = a.x + 2; hero.z = a.z; } a.foe.hurt(1, { x:hero.x, z:hero.z }); } }
        a.foe.hp = FULL;
        if (way === 1) { // 沿梯度走向道路
          const r = terrain.road(hero.x, hero.z), gx = terrain.road(hero.x + .5, hero.z) - r, gz = terrain.road(hero.x, hero.z + .5) - r, l = hypot(gx, gz) || 1; if (r > 1) { hero.x -= gx / l * 4.6 / 60; hero.z -= gz / l * 4.6 / 60; }
        } else { head += way ? .02 : .002; hero.x += sin(head) * (way ? 6 : 4.2) / 60; hero.z += cos(head) * (way ? 6 : 4.2) / 60; }
        step(1 / 60, hero, [a]); checked++; states.add(a.foe.state); if (bad(a)) wrong++;
        const s = sin(a.yaw), c = cos(a.yaw); dash = Math.max(dash, a.speed);
        a.feet.forEach((f, k) => { const [u, v] = FEET[k]; reach = Math.max(reach, hypot(f.x - a.x - (u * c + v * s) * a.size, f.z - a.z - (-u * s + v * c) * a.size) / a.size); });
      }
    }
  }
  console.log('檢查', checked, '步，進入禁區', wrong, '次，腳離原位最多', reach.toFixed(3), '最快', dash.toFixed(1), [...states].join());
  assert.equal(wrong, 0); assert.ok(reach <= .4201, String(reach));   // 上限和原來的 REACH 相同
});
test('玩家站在路上 5 秒後，野豬回家並回滿 HP，這時打不傷', () => {
  const { list, step } = herd(); let done = 0;
  for (const a of list) {
    // 先把野豬放到離路 9 公尺處
    const down = (o, to) => { for (let i = 0; i < 9000 && terrain.road(o.x, o.z) > to; i++) { const r = terrain.road(o.x, o.z), gx = terrain.road(o.x + .5, o.z) - r, gz = terrain.road(o.x, o.z + .5) - r, l = hypot(gx, gz) || 1; o.x -= gx / l * .1; o.z -= gz / l * .1; } };
    down(a, 9); if (!ground.free(a.x, a.z, false)) continue; a.settle(); a.home = [a.x, a.z, 20, false];
    a.foe.hurt(24, { x:a.x + 1, z:a.z }); const line = { x:a.x, z:a.z, near:true };
    down(line, 2); done++; let t = 0;
    while (a.foe.state !== 'back' && t < 12) { step(1 / 60, line, [a]); t += 1 / 60; }
    assert.ok(t > 4.8 && t < 5.2, String(t)); assert.equal(a.foe.hp, FULL); assert.equal(a.foe.hurt(24, line), null); assert.equal(a.foe.hp, FULL);
    for (t = 0; a.foe.state !== 'idle' && t < 45; t += 1 / 60) step(1 / 60, line, [a]); assert.equal(a.foe.state, 'idle');
  }
  console.log('測試了', done, '隻'); assert.ok(done > 0);
});
test('預警時普通斬不能打斷，斜斬可以；玩家離開 32 公尺會放棄', () => {
  const { list, step } = herd(), a = list[0], hero = { x:a.x + sin(a.yaw) * 3, z:a.z + cos(a.yaw) * 3, near:true };
  a.foe.hurt(1, hero); for (let i = 0; i < 400 && a.foe.state !== 'warn'; i++) step(1 / 60, hero, [a]);
  a.foe.hurt(1, hero); assert.equal(a.foe.state, 'warn'); a.foe.hurt(1, { ...hero, heavy:true }); assert.equal(a.foe.state, 'stagger');
  hero.x += 40; step(1 / 60, hero, [a]); assert.equal(a.foe.state, 'back');
  assert.ok(!ANGRY.has('back'));
});
test('死亡只發生一次，重生後 HP 全滿並可再戰', () => {
  const { list, log, step } = herd(), a = list[0], hero = { x:a.x + 2, z:a.z, near:true };
  assert.equal(a.foe.hurt(500, hero).kill, true); assert.equal(a.foe.hurt(24, hero), null); assert.equal(log.kills.length, 1);
  for (let i = 0; i < 300; i++) step(1 / 60, hero, [a]); assert.equal(a.foe.state, 'dead'); assert.equal(log.strikes.length, 0);
  a.foe.wake(a.home[0], a.home[1], 0); assert.equal(a.foe.state, 'idle'); assert.equal(a.foe.hp, FULL); assert.equal(a.foe.look.burst, 0);
  assert.equal(a.foe.hurt(24, hero).damage, 24); assert.equal(a.foe.state, 'notice');
});
