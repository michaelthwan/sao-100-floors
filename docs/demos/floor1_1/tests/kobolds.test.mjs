// 狗頭人測試，用迷宮真正的牆、柱和擺設。作弊測試：玩家由程式放在敵人旁邊，不會死。只驗規則，不能證明難度合適。
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { FOES } from '../play/combat-data.js';
register('data:text/javascript,' + encodeURIComponent(`export const resolve=(s,c,n)=>s==='three'?{url:'data:text/javascript,export class Vector3{};export class Color{};',shortCircuit:true}:n(s,c);`));
const { createAnimal } = await import('../shared/creatures/beasts-mind.js');
const { TROOPER, SENTINEL, LORD } = await import('../shared/creatures/foe-kobold-mind.js');
const { koboldBody, FEET, BONES } = await import('../shared/creatures/foe-kobold-rig.js');
const { hypot, sin, cos, atan2, abs, PI } = Math, randomizer = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ground = { free:(x, z) => abs(x) < 13 && abs(z) < 13 }, kit = { height:() => 0 };
function band(kinds, seed = 5) {
  const random = randomizer(seed), log = [], kills = [], list = kinds.map((kind, i) => createAnimal(kind, [i * 3 - 3, -6, 1.5, true], ground, kit, random, FEET));
  list.forEach((a, id) => { a.others = list; a.body = koboldBody(a, { both:a.kind === 'sentinel', lord:a.kind === 'lord' }); a.foe = FOES[a.kind].brain(a, id, ground, { strike:(d, who, weight) => { log.push({ id, d, weight, roll:hero.roll, move:a.foe.move, near:hypot(a.x - hero.x, a.z - hero.z) }); return 'hurt'; }, killed:() => kills.push(id) }); });
  const hero = { x:0, z:0, near:true, roll:false }, step = dt => { for (const a of list) { const { x, z } = a; a.foe.think(dt, hero); if (a.foe.state !== 'dead') a.step(dt, hero.x, hero.z, true); a.foe.after(dt, x, z); a.body.step(dt); } };
  return { list, log, kills, hero, step };
}
for (const [name, kinds] of [['三個斧兵', ['trooper', 'trooper', 'trooper']], ['斧兵和哨兵', ['trooper', 'sentinel']]]) for (const fps of [30, 60, 144]) test(`${name}，${fps} 幀：輪流出招，每招都用得上，骨架沒有壞數`, () => {
  const { list, log, step } = band(kinds); list.forEach(a => a.foe.call()); let most = 0, attacks = 0; const was = [], used = new Set();
  for (let i = 0; i < 60 * fps; i++) { step(1 / fps); most = Math.max(most, list.filter(a => a.foe.state === 'warn' || a.foe.state === 'charge').length); list.forEach((a, k) => { if (a.foe.state === 'charge' && was[k] !== 'charge') { attacks++; used.add(a.kind + a.foe.move); } was[k] = a.foe.state; if (i % 20 === 0) assert.ok(a.body.out.every(Number.isFinite) && a.body.out.length === (BONES + 1) * 12); }); }
  console.log(name, fps, { most, attacks, hits:log.length, used:[...used].join() });
  assert.equal(most, 1); assert.ok(attacks >= 14 && attacks <= 50, '出招次數 ' + attacks); assert.ok(log.length >= attacks * .45, '站着不動也打不中 ' + log.length); assert.ok(used.size >= (kinds.includes('sentinel') ? 4 : 2)); for (const h of log) assert.ok(h.near < 3.6, '隔空打中 ' + h.near);
});
test('命中前向後或向旁閃開便避得過', () => {
  for (const kind of ['trooper', 'sentinel']) { const { list, log, hero, step } = band([kind]), a = list[0], moves = kind === 'trooper' ? TROOPER : SENTINEL; a.foe.call(); let tries = 0, was = '';
    for (let i = 0; i < 60 * 80; i++) { const f = a.foe, m = moves[f.move], left = m ? (f.state === 'warn' ? m.warn - f.t : f.state === 'charge' ? -f.t : 9) + m.swing.at : 9; hero.roll = left > -.02 && left < .34; if (hero.roll) { const w = f.move === 'sweep' ? a.yaw : a.yaw + PI / 2, x = hero.x + sin(w) * 9 / 60, z = hero.z + cos(w) * 9 / 60; if (abs(x) < 10 && abs(z) < 10) { hero.x = x; hero.z = z; } } step(1 / 60); if (f.state === 'charge' && was !== 'charge') tries++; was = f.state; }
    console.log(kind, { tries, hits:log.length }); assert.ok(tries > 8); assert.ok(log.length <= tries * .25); }
});
test('哨兵的重砸只有重擊打得斷，其他招式連斬最後一刀也可以', () => {
  const { list, step } = band(['sentinel']), a = list[0], hit = more => a.foe.hurt(5, { x:0, z:0, ...more }); a.foe.call(); let slam = false, other = false;
  for (let i = 0; i < 60 * 90 && !(slam && other); i++) { step(1 / 60); if (a.foe.state !== 'warn' || a.foe.t < .1 || a.foe.t > .25) continue; if (a.foe.move === 'slam' && !slam) { hit({ breaks:true }); assert.equal(a.foe.state, 'warn'); hit({ heavy:true }); assert.equal(a.foe.state, 'stagger'); slam = true; } else if (a.foe.move !== 'slam' && !other) { hit({ breaks:true }); assert.equal(a.foe.state, 'stagger'); other = true; } }
  assert.ok(slam && other);
});
// 近處為 1.9 公尺：盾擊只在 2.9 公尺內使用。原本站 3 公尺，能否見到盾擊全靠種子（12 個種子有 7 個見不到，改後剩 1 個）。
// 每條血解鎖新招。玩家輪流站在近、中、遠處，招前 0.2 秒閃避。每次閃避無敵 0.3 秒，之後 0.35 秒內不能再閃避
const WANT = { 4:['chop', 'sweep', 'back', 'bash', 'quake', 'rush'], 3:['chopSlow', 'wave'], 2:['wave', 'quake'], 1:['draw', 'cross', 'fell', 'fellSlow', 'whirl', 'reel', 'gale', 'galeBack'] };
for (const bars of [4, 3, 2, 1]) test(`領主餘下 ${bars} 條血：新招都用得上，招前 0.2 秒閃避便避得過`, () => {
  const { list, log, hero, step } = band(['lord']), a = list[0], used = new Set(); a.phase = bars === 1 ? 2 : 1; a.foe.call(); a.foe.hp = a.foe.max * (bars / 4 - .05); let tries = 0, was = '', safe = -1, at = 0;
  for (let i = 0; i < 60 * 240; i++) {
    const f = a.foe; if (f.state === 'near' && i - at > 240) { at = i; const t = i * .37, d = [1.9, 8, 12][(i / 240 | 0) % 3]; for (let j = 0; j < 12; j++) { const x = a.x + sin(t + j) * d, z = a.z + cos(t + j) * d; if (ground.free(x, z)) { hero.x = x; hero.z = z; break; } } }
    if (f.imminent(hero, .2) && safe < -.35) safe = .3; safe -= 1 / 60; hero.roll = safe > 0; step(1 / 60); if (f.state === 'charge' && was !== 'charge') { tries++; used.add(f.move); } was = f.state;
  }
  const hurt = log.filter(h => !h.roll).length; console.log('lord', bars, { tries, hurt, strikes:log.length, used:[...used].join() });
  for (const m of WANT[bars]) assert.ok(used.has(m), '沒有用過 ' + m); assert.ok(tries > 60); assert.ok(log.length > tries * .4); assert.ok(hurt <= tries * .1);
});
test('站在背後打不再安全：沒有閃避便會捱到轉身斬，見預警後閃開便沒事', () => {
  for (const kind of ['trooper', 'sentinel', 'lord']) for (const dodge of [false, true]) {
    const { list, log, hero, step } = band([kind]), a = list[0]; a.phase = 1; a.foe.call(); let spins = 0, was = '', safe = -1;
    for (let i = 0; i < 60 * 60; i++) {
      const f = a.foe; hero.x = a.x - sin(a.yaw) * 1.25 * a.size; hero.z = a.z - cos(a.yaw) * 1.25 * a.size;
      if (dodge && f.imminent(hero, .2) && safe < -.35) safe = .3; safe -= 1 / 60; hero.roll = safe > 0; step(1 / 60);
      if (f.state === 'charge' && was !== 'charge' && f.move === 'spin') spins++; was = f.state;
    }
    const hurt = log.filter(h => !h.roll && h.move === 'spin').length; console.log(kind, dodge ? '閃' : '不閃', { spins, hurt });
    assert.ok(spins >= 5); if (dodge) assert.ok(hurt <= spins * .1); else assert.ok(hurt >= spins * .9);
  }
});
test('領主吼叫時不受傷，連續受創才失衡', () => {
  const { list, step } = band(['lord']), a = list[0], hit = () => a.foe.hurt(5, { x:0, z:0, heavy:true }); a.phase = 1; a.foe.call(); a.foe.roar(); const full = a.foe.hp; hit(); assert.equal(a.foe.hp, full);
  for (let i = 0; i < 130; i++) step(1 / 60); assert.notEqual(a.foe.state, 'roar'); hit(); assert.ok(a.foe.hp < full); assert.notEqual(a.foe.state, 'stagger'); for (let i = 2; i * 2 < FOES.lord.tough; i++) hit(); assert.notEqual(a.foe.state, 'stagger'); hit(); assert.equal(a.foe.state, 'stagger');
});

test('橫掃逐向命中，閃避預判和兵器尖端一致，跨背後仍只扣一次', async () => {
  const { createMind } = await import('../shared/creatures/foe-mind.js'), { put } = await import('../shared/creatures/foe-rig.js');
  // 定點測試：指定招式，鎖定朝向，省略踏步。用實際骨架核對命中方向。
  for (const [kind, moves, move, length] of [['trooper', TROOPER, 'sweep', .5], ['trooper', TROOPER, 'spin', .5], ['sentinel', SENTINEL, 'sweep', 1.02], ['sentinel', SENTINEL, 'spin', 1.02], ['lord', LORD, 'spin', .74],
    ['lord', LORD, 'sweep', .74], ...['draw', 'cross', 'whirl'].map(m => ['lord', LORD, m, 1.5])]) {
    const times = [];
    for (const side of [-.85, 0, .85, PI]) {
      const { list:[a], hero } = band([kind]), hits = [], dt = 1 / 120;
      a.phase = length === 1.5 ? 2 : 1; a.yaw = 2.8;
      const f = a.foe = createMind(a, 0, ground, { strike:() => hits.push(f.t) }, { moves:moves[move].still ? { [move]:{ ...moves[move], dash:0 } } : moves, near:() => move, hold:() => 1 });
      hero.x = a.x + sin(a.yaw) * a.size; hero.z = a.z + cos(a.yaw) * a.size; f.call();
      let predicted = null;
      for (let i = 0; i < 480 && f.state !== 'rest'; i++) {
        if (f.state === 'warn') { hero.x = a.x + sin(a.yaw + side) * a.size; hero.z = a.z + cos(a.yaw + side) * a.size; }
        if (f.imminent(hero, .17)) predicted ??= f.state === 'warn' ? f.t - f.span.warn : f.t;
        f.think(dt, hero); f.after(dt, a.x, a.z); a.body.step(dt);
        if (hits.length && f.t === hits[0]) {
          const [x, , z] = put(a.body.bone[a.phase === 2 ? 22 : 20], [-.40, .66 + length, .09]);
          assert.ok(cos(atan2(x, z) - side) > cos(.23), kind + move + side);
          assert.equal(f.imminent(hero, 1), false);
        }
      }
      if (side === PI && !moves[move].whirl) { assert.deepEqual(hits, []); assert.equal(predicted, null); continue; }
      assert.equal(hits.length, 1); assert.ok(predicted !== null && abs(hits[0] - predicted - .17) < 2 * dt);
      times.push(hits[0]);
    }
    const [left, front, right] = times;
    assert.ok(move === 'cross' || moves[move].whirl ? right < front && front < left : left < front && front < right);
  }
});
test('玩家站着不動，領主在任何距離都不會繞行太久而不出招', () => {
  for (const d of [2, 3, 3.6, 4.15, 4.4, 5, 7]) for (const phase of [1, 2]) {
    const { list, hero, step } = band(['lord']), a = list[0]; a.phase = phase; a.foe.hp = a.foe.max * (phase === 2 ? .2 : 1); hero.x = a.x; hero.z = a.z + d; a.yaw = 0; a.foe.call(); let idle = 0, worst = 0;
    for (let i = 0; i < 60 * 40; i++) { step(1 / 60); idle = a.foe.state === 'near' ? idle + 1 / 60 : 0; worst = Math.max(worst, idle); }
    assert.ok(worst < 5, `相距 ${d} 公尺，第 ${phase} 階段，${worst.toFixed(1)} 秒沒有出招`);
  }
});
test('離場再開戰：怒氣和失衡累計重新計算', () => {
  const { list, step } = band(['trooper']), a = list[0], tap = () => a.foe.hurt(1, { x:a.x, z:a.z + 1 }); a.foe.call();
  for (let i = 0; i < 600 && a.foe.state !== 'warn'; i++) step(1 / 60);
  for (let i = 0; i < 5; i++) tap(); a.foe.rest(); a.foe.call(); tap(); const again = a.foe.state;
  const fresh = band(['trooper']).list[0]; fresh.foe.call(); fresh.foe.hurt(1, { x:fresh.x, z:fresh.z + 1 }); assert.equal(again, fresh.foe.state);
});
