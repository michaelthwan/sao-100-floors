// 灰狼測試，用真正的地形和樹的位置。作弊測試：玩家由程式放在狼的旁邊，不會死。只驗規則，不能證明難度合適。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { createTerrain } from '../terrain.js';
import { FOES } from '../play/combat-data.js';
register('data:text/javascript,' + encodeURIComponent(`export const resolve=(s,c,n)=>s==='three'?{url:'data:text/javascript,export const Vector3=class{};export const Color=class{};',shortCircuit:true}:n(s,c);`));
const { createGround, createAnimal } = await import('../shared/creatures/beasts-mind.js');
const { wolfBrain, MOVES } = await import('../shared/creatures/foe-wolf-mind.js');
const { planWoods } = await import('../shared/plants/woods-plan.js');
const { FEET } = await import('../shared/creatures/foe-wolf-rig.js');
const plan = JSON.parse(readFileSync(new URL('../layout.json', import.meta.url))), terrain = createTerrain(plan), [TX, TZ] = plan.town.at, { hypot, atan2, PI, abs, sin, cos } = Math;
const randomizer = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const kit = { terrain, plan, TX, TZ, R:plan.town.radius, height:terrain.height, randomizer }, ground = createGround(kit);
for (const s of planWoods(kit).solids) ground.block(s.x, s.z, s.kind === 'box' ? s.w / 2 : s.r);

function pack(n = 3, seed = 5, home = [-752, 14, 20, true]) {
  const random = randomizer(seed), log = { strikes:[], kills:[] }, list = Array.from({ length:n }, () => createAnimal('wolf', home, ground, kit, random, FEET));
  list.forEach((a, id) => { a.others = list; a.foe = wolfBrain(a, id, ground, { strike:(d, who, weight) => { log.strikes.push({ id, d, weight, move:a.foe.move }); return log.answer ?? 'hurt'; }, killed:() => log.kills.push(id) }); });
  const step = (dt, hero) => { for (const a of list) { const x = a.x, z = a.z; a.foe.think(dt, hero); if (a.foe.state !== 'dead') a.step(dt, hero.x, hero.z, hero.near); a.foe.after(dt, x, z); } };
  return { list, log, step };
}
const open = () => { for (let i = 0; i < 400; i++) { const x = -752 + 14 * sin(i), z = 14 + 14 * cos(i * 1.7); let ok = true; for (let j = 0; j < 12 && ok; j++) ok = ground.free(x + 4 * sin(j), z + 4 * cos(j), true); if (ok) return { x, z, near:true, roll:false }; } throw Error('沒有空地'); };

test('走近的人會被發現，離得遠或在高空則不會', () => {
  const { list, step } = pack(), hero = open();
  for (let i = 0; i < 300; i++) step(1 / 60, { ...hero, x:hero.x + 200 }); assert.ok(list.every(a => a.foe.state === 'idle'));
  for (let i = 0; i < 300; i++) step(1 / 60, { ...hero, near:false }); assert.ok(list.every(a => a.foe.state === 'idle'));
  const a = list[0]; for (let i = 0; i < 90; i++) step(1 / 60, { x:a.x + sin(a.yaw) * 5, z:a.z + cos(a.yaw) * 5, near:true }); assert.notEqual(a.foe.state, 'idle');
});
for (const fps of [30, 60, 144]) test(`${fps} 幀：輪流出招，不會同時撲，也不會呆站`, () => {
  const { list, log, step } = pack(), hero = open(); list.forEach(a => a.foe.call()); let most = 0, attacks = 0, was = [], still = 0, spread = 0, frames = 0;
  for (let i = 0; i < 60 * fps; i++) {
    step(1 / fps, hero); const busy = list.filter(a => a.foe.state === 'warn' || a.foe.state === 'charge').length; most = Math.max(most, busy);
    list.forEach((a, k) => { if (a.foe.state === 'charge' && was[k] !== 'charge') attacks++; was[k] = a.foe.state; if (i > 3 * fps && a.foe.state === 'near') { frames++; if (abs(a.speed) < .3) still++; } if (a.foe.state !== 'back') spread = Math.max(spread, hypot(a.x - hero.x, a.z - hero.z)); });
  }
  console.log(fps, { most, attacks, hits:log.strikes.length, light:log.strikes.filter(s => s.weight).length, still:+(still / frames).toFixed(2), spread:+spread.toFixed(1), states:list.map(a => a.foe.state).join() });
  assert.equal(most, 1); assert.ok(attacks > 18 && attacks < 60, '出招次數 ' + attacks); assert.ok(log.strikes.length > attacks * .4, '站着不動也打不中：' + log.strikes.length); assert.ok(still / frames < .25);
});
test('預警開始後向旁閃開便避得過', () => {
  const { list, log, step } = pack(1), hero = open(), a = list[0]; a.foe.call(); let dodged = 0, was = '';
  for (let i = 0; i < 60 * 90; i++) {
    const s = a.foe.state, t = a.foe.t, m = a.foe.move ? MOVES[a.foe.move] : null;
    const go = m && s === 'warn' && t > m.warn - .15; hero.roll = !!go || s === 'charge';
    if (hero.roll) { const x = hero.x + cos(a.yaw) * 6 / 60, z = hero.z - sin(a.yaw) * 6 / 60; if (ground.free(x, z, true)) { hero.x = x; hero.z = z; } }
    step(1 / 60, hero); if (s === 'charge' && was !== 'charge') dodged++; was = s;
  }
  console.log({ attacks:dodged, hits:log.strikes.length }); assert.ok(dodged > 8); assert.ok(log.strikes.length <= dodged * .15);
});
test('打一隻，同伴一起來；重擊打斷；打死只報一次，之後會重生', () => {
  const { list, log, step } = pack(), a = list[0], far = { x:a.x + 25, z:a.z, near:true };
  a.foe.hurt(10, { x:a.x + 1, z:a.z }); assert.ok(list.filter(b => hypot(b.x - a.x, b.z - a.z) < FOES.wolf.pack).every(b => b.foe.state === 'notice'));
  for (let i = 0; i < 40; i++) step(1 / 60, { x:a.x + 3, z:a.z, near:true });
  a.foe.hurt(10, { x:a.x + 1, z:a.z, heavy:true }); assert.equal(a.foe.state, 'stagger');
  a.foe.hurt(9999, { x:a.x + 1, z:a.z }); a.foe.hurt(9999, { x:a.x + 1, z:a.z }); assert.deepEqual(log.kills, [0]);
  a.foe.wake(a.x, a.z, 0); assert.equal(a.foe.state, 'idle'); assert.equal(a.foe.hp, a.foe.max);
});
test('逃遠了便回家，HP 全滿', () => {
  const { list, step } = pack(1), a = list[0], hero = open(); a.foe.call(); for (let i = 0; i < 120; i++) step(1 / 60, hero); a.foe.hurt(50, { x:hero.x, z:hero.z });
  for (let i = 0; i < 60 * 45; i++) step(1 / 60, { x:hero.x + 90, z:hero.z, near:true });
  assert.equal(a.foe.state, 'idle'); assert.equal(a.foe.hp, a.foe.max); assert.ok(hypot(a.x - a.home[0], a.z - a.home[1]) < 26);
});
