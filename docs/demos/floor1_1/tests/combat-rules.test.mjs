// 戰鬥規則測試。執行：node --test docs/demos/floor1_1/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFight } from '../play/combat-rules.js';
import { MOVES, DODGE } from '../play/combat-data.js';

const stats = JSON.parse(readFileSync(new URL('../../../shared/stats/stats-rules.json', import.meta.url)));
const hero = (yaw = 0) => ({ x:0, y:0, z:0, yaw });
function start(options = {}) { const seen = []; const fight = createFight({ stats, on:(name, e) => seen.push([name, e]), ...options }); return { fight, seen, count:name => seen.filter(s => s[0] === name).length }; }
// 假野豬：只扣血，不會動
function dummy(x, z, hp = 1000) { const a = { x, z, y:0, yaw:0, size:1, hits:0, foe:{ state:'idle', hp, hurt(n) { a.hits++; a.foe.hp -= n; const kill = a.foe.hp <= 0; if (kill) a.foe.state = 'dead'; return { damage:n, kill }; } } }; return a; }
const run = (fight, seconds, foes = [], at = hero(), fps = 60) => { const sum = { x:0, z:0 }; for (let i = 0; i < Math.round(seconds * fps); i++) { const s = fight.tick(1 / fps, at, foes); sum.x += s.x; sum.z += s.z; } return sum; };

test('1 級 HP 342，體力 103，120 經驗升 2 級', () => {
  const { fight, count } = start(); fight.tick(0, hero());
  assert.equal(fight.hp, 342); assert.equal(fight.hpMax, 342); assert.equal(fight.next, 120); assert.equal(fight.spMax, 103);
  fight.hurt(40, { x:1, z:0 }); assert.equal(fight.hp, 302);
  for (let i = 0; i < 4; i++) assert.deepEqual(fight.reward('boar'), { xp:24, col:8, item:'boar_hide', level:1, up:false });
  assert.equal(fight.level, 1); assert.equal(fight.xp, 96);
  assert.equal(fight.reward('boar').up, true); assert.equal(fight.level, 2); assert.equal(fight.xp, 0);
  assert.equal(fight.hpMax, 476); assert.equal(fight.hp, 476); assert.equal(count('level'), 1);
  assert.equal(fight.next, 433);   // 120 × 2^1.85 = 432.6
});
test('同一刀對同一隻只扣一次，扇形外和背後打不到', () => {
  const { fight, count } = start(), front = dummy(0, -1.9), side = dummy(2, .9), behind = dummy(0, 2), far = dummy(0, -3.6), all = [front, side, behind, far];
  assert.equal(fight.strike('slash').ok, true); run(fight, .6, all);
  assert.deepEqual(all.map(a => a.hits), [1, 0, 0, 0]); assert.equal(front.foe.hp, 976); assert.equal(count('hit'), 1);
  fight.strike('slant'); run(fight, .8, all); assert.equal(front.hits, 2); assert.equal(front.foe.hp, 921);
});
test('四連斬：依次四刀共 84，兩輪殺死 168 HP 的野豬，每秒傷害和舊的三連斬相差不到 2%', () => {
  const { fight, seen } = start(), a = dummy(0, -1.5, 168); let t = 0, first = 0;
  while (a.foe.state !== 'dead' && t < 6) { if (fight.state === 'ready' || fight.swing.t >= fight.swing.next - 1e-9) { fight.strike('slash'); if (seen.filter(s => s[0] === 'swing').length === 5 && !first) first = t; } run(fight, 1 / 120, [a], hero(), 120); t += 1 / 120; }
  assert.deepEqual(seen.filter(s => s[0] === 'swing').map(s => s[1].link), [0, 1, 2, 3, 0, 1, 2, 3]); assert.deepEqual(seen.filter(s => s[0] === 'hit').map(s => s[1].damage), [24, 18, 18, 24, 24, 18, 18, 24]);
  // 舊：三刀各 24，每刀 (130 + 230) / m + 90 毫秒，之後停 260 毫秒
  const m = fight.stats.attack_speed_mult, old = 72 / (3 * (.36 / m + .09) + .26), now = 84 / first; console.log(`每秒傷害：舊 ${old.toFixed(1)}，新 ${now.toFixed(1)}；殺死一隻 ${t.toFixed(2)} 秒`); assert.ok(Math.abs(now / old - 1) < .02, `舊 ${old.toFixed(1)}，新 ${now.toFixed(1)}`);
});
test('連斬：停得太久、閃避或斜斬之後由第一刀開始；未到 next 不能接招', () => {
  const link = go => { const { fight } = start(); fight.tick(0, hero()); fight.strike('slash'); run(fight, .5); go(fight); fight.strike('slash'); return fight.swing.link; };
  assert.equal(link(() => {}), 1); assert.equal(link(f => run(f, .5)), 0); assert.equal(link(f => { f.dodge(1, 0); run(f, .5); }), 0); assert.equal(link(f => { f.strike('slant'); run(f, .8); }), 0); assert.equal(link(f => f.unlink()), 0);
  const { fight, count } = start(); fight.tick(0, hero()); fight.strike('slash'); run(fight, .25, [], hero(), 120); assert.equal(fight.strike('slash').queued, true); assert.equal(count('swing'), 1); run(fight, .1, [], hero(), 120); assert.equal(count('swing'), 2);
});
test('閃避的路程曲線由 0 到 1，不會倒退', () => { for (const f of [DODGE.dash, DODGE.hop]) { assert.ok(Math.abs(f(0)) < 1e-9 && Math.abs(f(1) - 1) < 1e-9); for (let i = 0; i < 100; i++) assert.ok(f((i + 1) / 100) >= f(i / 100)); } assert.equal(MOVES.slash.links.length, 4); });
test('斜斬：起手 0.2 秒前不扣血，收招 0.4 秒，間隔 1.2 秒，體力 7.65', () => {
  const { fight } = start(), a = dummy(0, -1.5); fight.strike('slant');
  assert.ok(Math.abs(fight.spMax - fight.sp - 7.65) < 1e-9);
  run(fight, .18, [a]); assert.equal(a.hits, 0); run(fight, .04, [a]); assert.equal(a.hits, 1);
  run(fight, .4, [a]); assert.equal(fight.state, 'swing');   // 0.62 秒：仍在收招
  run(fight, .1, [a]); assert.equal(fight.state, 'ready');
  assert.equal(fight.strike('slant').reason, 'cooldown'); run(fight, .5, [a]); assert.equal(fight.strike('slant').ok, true);
});
test('閃避：無敵 0.33 秒，體力 17，無敵期不受傷', () => {
  const { fight, count } = start(); fight.tick(0, hero()); assert.equal(fight.dodge(1, 0).ok, true);
  assert.ok(Math.abs(fight.spMax - fight.sp - 17) < 1e-9);
  const a = run(fight, .3); assert.equal(fight.hurt(40, { x:1, z:0 }), 'evade'); assert.equal(fight.hp, 342); assert.equal(count('evade'), 1);
  const b = run(fight, .05); assert.equal(fight.hurt(40, { x:1, z:0 }), 'hurt'); assert.equal(fight.hp, 302);
  assert.ok(a.x + b.x > 3 && a.x + b.x < 3.52, String(a.x + b.x));
  assert.equal(fight.hurt(40, { x:1, z:0 }), 'none');   // 剛受傷，0.8 秒內不再受傷
});
test('看準的閃避：敵人慢下來，遲到的那一擊也不會打中', () => {
  const { fight } = start(); fight.tick(0, hero()); fight.ward(.6); assert.equal(fight.hurt(40, { x:1, z:0 }), 'hurt');   // 沒有閃避時無效
  const b = start().fight; b.tick(0, hero()); b.dodge(1, 0); b.ward(.65); run(b, .55); assert.equal(b.hurt(40, { x:1, z:0 }), 'evade');
  run(b, .15); assert.equal(b.hurt(40, { x:1, z:0 }), 'hurt');
});
test('體力用完後不能閃避，回復後可以', () => {
  const { fight } = start(); let n = 0, r; fight.tick(0, hero());
  while ((r = fight.dodge(0, 1)).ok && n < 20) { n++; run(fight, .47); }
  assert.ok(n >= 5 && n < 12, String(n)); assert.equal(r.reason, 'exhausted'); assert.equal(fight.exhausted, true);
  assert.equal(fight.strike('slant').reason, 'exhausted');
  run(fight, 4); assert.equal(fight.exhausted, false); assert.equal(fight.dodge(0, 1).ok, true);
});
test('起手不能用閃避取消，收招末段的按鍵會記住', () => {
  const { fight, count } = start(); fight.tick(0, hero()); fight.strike('slash');
  assert.equal(fight.strike('slash').reason, 'busy');
  run(fight, .3); assert.deepEqual(fight.strike('slash'), { ok:true, queued:true }); run(fight, .3); assert.equal(count('swing'), 2);
});
// 規則在 2026-12-25 再改：使用者以《原神》的手感為準，閃避要能立刻取消任何招式和受傷的硬直，只有倒下和正在閃避時不能。
// 舊測試要求起手時先記住、斜斬收招不能取消，正是試玩時覺得遲鈍的地方，所以改為驗證新規則
test('閃避立刻取消起手、有效、收招、劍技和硬直；未到命中一刻便取消的那刀不扣血', () => {
  for (const [move, at, hits] of [['slash', .02, 0], ['slash', .1, 0], ['slash', .3, 1], ['slant', .1, 0], ['slant', .35, 1], ['slant', .5, 1]]) {
    const { fight, count } = start(), a = dummy(0, -1.5); fight.tick(0, hero()); fight.strike(move); run(fight, at, [a], hero(), 120);
    assert.deepEqual(fight.dodge(1, 0), { ok:true }, move + at); assert.equal(count('dodge'), 1); assert.equal(fight.state, 'dodge'); assert.equal(fight.swing, null); assert.ok(fight.safe); run(fight, .5, [a]); assert.equal(a.hits, hits, move + at);
  }
  const { fight } = start(); fight.tick(0, hero()); fight.hurt(40, { x:1, z:0 }); assert.equal(fight.state, 'hurt'); assert.equal(fight.dodge(1, 0).ok, true); assert.equal(fight.state, 'dodge');
  assert.equal(fight.dodge(1, 0).reason, 'busy'); run(fight, .35); assert.equal(fight.dodge(1, 0).queued, true);
});
test('閃避 0.3 秒後可以出招，早按的會記住，由第一刀開始', () => {
  const { fight, count } = start(); fight.tick(0, hero()); fight.dodge(1, 0); run(fight, .2, [], hero(), 120); assert.equal(fight.strike('slash').queued, true); assert.equal(count('swing'), 0);
  run(fight, .12, [], hero(), 120); assert.equal(count('swing'), 1); assert.equal(fight.swing.link, 0); assert.equal(fight.roll, null);
});
test('命中時交出刀的去向：第一刀和第二刀推向相反兩邊，都不推向玩家；只有第四刀帶 breaks', () => {
  const got = [], a = dummy(0, -1.5), old = a.foe.hurt; a.foe.hurt = (n, from) => { got.push(from); return old(n); };
  const { fight } = start(); for (let i = 0; i < 4; i++) { fight.strike('slash'); while (fight.swing && fight.swing.t < fight.swing.next - 1e-9) run(fight, 1 / 120, [a], hero(), 120); }
  assert.equal(got.length, 4); assert.ok(got[0].push.x * got[1].push.x < 0); for (const g of got) { assert.ok(g.push.z < 0 && g.push.far > 0 && g.push.far < 1.2); assert.ok(Math.abs(Math.hypot(g.push.x, g.push.z) - 1) < 1e-9); } assert.deepEqual(got.map(g => !!g.breaks), [false, false, false, true]);
});
test('倒下只發生一次，復活後回滿；存檔可還原，壞存檔由頭開始', () => {
  const { fight, count } = start(); fight.tick(0, hero());
  for (let i = 0; i < 12; i++) { fight.hurt(40, { x:1, z:0 }); run(fight, 1); }
  assert.equal(fight.hp, 0); assert.equal(count('down'), 1); assert.equal(fight.strike('slash').reason, 'down'); assert.equal(fight.dodge(1, 0).reason, 'down'); assert.equal(fight.heal(50), 0);
  const dead = JSON.parse(JSON.stringify(fight.save())); fight.reward('boar'); fight.revive(); assert.equal(fight.hp, 342); assert.equal(fight.xp, 24);
  assert.equal(start({ saved:dead }).fight.hp, 342);
  const kept = start({ saved:{ v:1, level:2, xp:30, hp:200, weapon:'anneal_blade' } }).fight; assert.deepEqual([kept.level, kept.xp, kept.hp, kept.weapon], [2, 30, 200, 'anneal_blade']);
  for (const saved of [undefined, null, {}, { v:1, level:-3, xp:'x', hp:NaN }, { v:9 }, { v:1, level:1, xp:NaN, hp:-1, weapon:'zz' }]) { const f = start({ saved }).fight; assert.deepEqual([f.level, f.xp, f.hp, f.weapon], [1, 0, 342, 'iron_sword']); }
});
test('暫停（dt 為 0）時甚麼都不變', () => { const { fight } = start(), a = dummy(0, -1.5); fight.strike('slash'); for (let i = 0; i < 600; i++) fight.tick(0, hero(), [a]); assert.equal(a.hits, 0); assert.equal(fight.swing.t, 0); });

// ---- 劍技、輕擊（2026-12-29）
const master = () => { const s = start(); s.fight.gain(9000); return s; };
test('劍技依等級學會，各有自己的間隔', () => {
  const { fight } = start(); for (const id of ['sweep', 'arc', 'leap']) { assert.equal(fight.knows(id), false); assert.equal(fight.strike(id).reason, 'locked'); }
  const { fight:f } = master(); assert.ok(f.level >= 4); f.strike('sweep'); run(f, .9); assert.equal(f.strike('sweep').reason, 'cooldown'); assert.equal(f.strike('slant').ok, true); assert.ok(f.cooling('sweep') > 0);
});
test('水平斬打中一整排，斜斬打不到兩旁', () => {
  for (const [move, hits] of [['sweep', 3], ['slant', 1]]) { const { fight } = master(), all = [dummy(0, -1.8), dummy(-1.9, -.5), dummy(1.9, -.5)]; fight.strike(move); run(fight, .9, all); assert.equal(all.reduce((n, a) => n + a.hits, 0), hits, move); }
});
test('垂直弧形斬同一隻中兩下，各只一次', () => { const { fight } = master(), a = dummy(0, -1.5); fight.strike('arc'); run(fight, 1, [a]); assert.equal(a.hits, 2); assert.equal(1000 - a.foe.hp, 84); });
test('輕擊扣 HP，但不打斷出招；重擊會打斷', () => {
  const { fight } = master(); fight.strike('arc'); run(fight, .1); const hp = fight.hp;
  assert.equal(fight.hurt(20, { x:0, z:-1, weight:'light' }), 'hurt'); assert.equal(fight.hp, hp - 20); assert.equal(fight.state, 'swing'); assert.equal(fight.hurt(20, { x:0, z:-1, weight:'light' }), 'none');
  run(fight, .35); assert.equal(fight.hurt(20, { x:0, z:-1 }), 'hurt'); assert.equal(fight.state, 'hurt');
  assert.equal(master().fight.hurt(99999, { x:0, z:-1, weight:'light' }), 'down');
});
