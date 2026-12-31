// 小食人花測試。作弊測試：玩家由程式擺位，不會死。只驗規則，不能證明難度合適。
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export const resolve=(s,c,n)=>s==='three'?{url:'data:text/javascript,export class Vector3{};export class Color{};',shortCircuit:true}:n(s,c);`));
const { FOES } = await import('../play/combat-data.js');
const { creeper, plantBody } = await import('../shared/creatures/foe-nepent.js');
const { VINE } = await import('../shared/creatures/foe-nepent-mind.js');
const { hypot, sin, cos, atan2, abs, PI } = Math, randomizer = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ground = { free:(x, z) => abs(x) < 16 && abs(z) < 16 }, kit = { height:() => 0 };
function bed(n, seed = 5) {
  const random = randomizer(seed), log = [], list = Array.from({ length:n }, (_, i) => creeper([i * 4 - 2, -5, 3, true], ground, kit, random));
  list.forEach((a, id) => { a.others = list; a.body = plantBody(a); a.foe = FOES.nepent.brain(a, id, ground, { strike:d => { log.push({ id, d, move:a.foe.move, near:hypot(a.x - hero.x, a.z - hero.z) }); return 'hurt'; }, killed() {} }); });
  const hero = { x:0, z:0, near:true, roll:false }, step = dt => { for (const a of list) { const { x, z } = a; a.foe.think(dt, hero); if (a.foe.state !== 'dead') a.step(dt); a.foe.after(dt, x, z); a.body.step(dt); } };
  return { list, log, hero, step };
}
for (const fps of [30, 60, 144]) test(`兩株輪流出招，四招都用得上，${fps} 幀`, () => {
  const { list, log, hero, step } = bed(2); list.forEach(a => a.foe.call()); const used = new Set(), was = []; let most = 0, attacks = 0;
  for (let i = 0; i < 80 * fps; i++) {
    if (i % (10 * fps) === 0 && i) { const a = list[0], w = a.yaw + PI, far = 5; hero.x = Math.max(-14, Math.min(14, a.x + sin(w) * far)); hero.z = Math.max(-14, Math.min(14, a.z + cos(w) * far)); }
    if (i % (10 * fps) > 5 * fps && list[0].foe.state === 'near') { const a = list[0], d = hypot(a.x - hero.x, a.z - hero.z); if (d > 1.3) { hero.x += (a.x - hero.x) / d * 2 / fps; hero.z += (a.z - hero.z) / d * 2 / fps; } }
    step(1 / fps); most = Math.max(most, list.filter(a => ['warn', 'charge'].includes(a.foe.state)).length);
    list.forEach((a, k) => { if (a.foe.state === 'charge' && was[k] !== 'charge') { attacks++; used.add(a.foe.move); } was[k] = a.foe.state; for (const m of a.body.arms) assert.ok([...m.e, ...m.h, a.body.bend].every(Number.isFinite)); });
  }
  console.log(fps, { most, attacks, hits:log.length, used:[...used].join() });
  assert.equal(most, 1); assert.equal(used.size, 4); assert.ok(attacks >= 18 && attacks <= 62, '次數 ' + attacks); for (const h of log) assert.ok(h.near < VINE[h.move].swing.far * 1.21, '隔空打中');
});
test('在命中前向旁閃開便避得過', () => {
  const { list, log, hero, step } = bed(1), a = list[0]; a.foe.call(); let tries = 0, was = '';
  for (let i = 0; i < 60 * 80; i++) { const f = a.foe, m = VINE[f.move], left = m ? (f.state === 'warn' ? m.warn - f.t : f.state === 'charge' ? -f.t : 9) + m.swing.at : 9; hero.roll = left > -.02 && left < .34; if (hero.roll) { const w = f.move === 'shear' ? a.yaw : a.yaw + PI / 2; hero.x += sin(w) * 9 / 60; hero.z += cos(w) * 9 / 60; if (hypot(hero.x, hero.z) > 13) { hero.x *= .9; hero.z *= .9; } } step(1 / 60); if (f.state === 'charge' && was !== 'charge') tries++; was = f.state; }
  console.log({ tries, hits:log.length }); assert.ok(tries > 8); assert.ok(log.length <= tries * .25);
});
test('站在七公尺外不驚動；離家太遠便回去並補滿', () => {
  const { list, hero, step } = bed(1), a = list[0]; hero.x = a.x + 8.2; hero.z = a.z; for (let i = 0; i < 300; i++) step(1 / 60); assert.equal(a.foe.state, 'idle');
  hero.x = a.x + 3; for (let i = 0; i < 120; i++) step(1 / 60); assert.notEqual(a.foe.state, 'idle'); a.foe.hurt(50, { x:hero.x, z:hero.z }); hero.x = a.x + 40; for (let i = 0; i < 60; i++) step(1 / 60); assert.equal(a.foe.hp, a.foe.max); for (let i = 0; i < 1200; i++) step(1 / 60); assert.equal(a.foe.state, 'idle');
});
test('咬只有重擊打得斷', () => {
  const { list, hero, step } = bed(1), a = list[0]; a.foe.call(); let seen = false;
  for (let i = 0; i < 60 * 120 && !seen; i++) { hero.x = a.x + sin(a.yaw) * 1.2; hero.z = a.z + cos(a.yaw) * 1.2; step(1 / 60); if (a.foe.state === 'warn' && a.foe.move === 'bite' && a.foe.t > .1) { a.foe.hurt(5, { ...hero, breaks:true }); assert.equal(a.foe.state, 'warn'); a.foe.hurt(5, { ...hero, heavy:true }); assert.equal(a.foe.state, 'stagger'); seen = true; } }
  assert.ok(seen);
});
