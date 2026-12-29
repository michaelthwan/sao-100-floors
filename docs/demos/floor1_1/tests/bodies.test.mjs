// 玩家和野豬互不穿過。牆用假的 walk，野豬不會自己走，除非測試寫明。只驗規則。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBodies } from '../play/bodies.js';

const { hypot, sin, cos } = Math;
const boar = (x, z, yaw = 0, state = 'idle') => { const a = { x, z, y:0, yaw, size:1.1, speed:0, foe:{ state, halted:0, halt() { a.foe.halted++; a.foe.state = 'rest'; } } }; return a; };
// 牆在 x = wall，玩家半徑 0.3
const world = (wall = 1e9) => ({ step(p, dx, dz) { p.x = Math.min(wall - .3, p.x + dx); p.z += dz; return 0; } });
const open = () => true;

test('按住前進和高速閃避都不會穿過野豬，也不會卡住', () => {
  for (const [speed, fps] of [[4.6, 60], [8.4, 60], [14, 60], [14, 20]]) for (const yaw of [0, .7, 1.57, 3]) for (const off of [0, .05, -.3]) {
    const bodies = createBodies(open), a = boar(0, 0, yaw), eye = { x:off, y:1.7, z:3 }, walk = world(); let deep = 0;
    for (let i = 0; i < fps * (14 / speed); i++) {
      const side = [eye.x - a.x, eye.z - a.z]; bodies.step(walk, eye, 0, -speed / fps, 1 / fps, [a]); deep = Math.max(deep, bodies.press(a, eye.x, eye.z)?.deep ?? 0);
      if (hypot(...side) < 2) assert.ok(side[0] * (eye.x - a.x) + side[1] * (eye.z - a.z) > 0, '一幀內跳到另一邊');
    }
    assert.ok(deep < .1, `重疊 ${deep.toFixed(2)}`);
  }
});
test('衝刺的野豬不會穿過人；人背後有牆時野豬停下，不夾人也不推人過牆', () => {
  for (const wall of [1e9, 3]) for (const off of [0, .1, -.4]) {
    const bodies = createBodies(open), a = boar(0, off, Math.PI / 2, 'charge'), eye = { x:wall < 9 ? wall - .3 : 3, y:1.7, z:0 }, walk = world(wall); let deep = 0;
    for (let i = 0; i < 48; i++) { if (a.foe.state === 'charge') { a.x += sin(a.yaw) * 8.8 / 60; a.z += cos(a.yaw) * 8.8 / 60; } bodies.step(walk, eye, 0, 0, 1 / 60, [a]); deep = Math.max(deep, bodies.press(a, eye.x, eye.z)?.deep ?? 0); assert.ok(eye.x <= wall - .3 + 1e-9); }
    assert.ok(deep < .16, `重疊 ${deep.toFixed(2)}`);
    // 仍可離開
    const z = eye.z; for (let i = 0; i < 60; i++) bodies.step(walk, eye, 0, 4.6 / 60, 1 / 60, [a]); assert.ok(Math.abs(eye.z - z) > 2.5, '被夾住');
  }
});
test('野豬背後不能站時，玩家被擋住但可以繞過；死去的野豬不擋路', () => {
  const bodies = createBodies(() => false), a = boar(0, 0), eye = { x:.1, y:1.7, z:3 }; for (let i = 0; i < 200; i++) bodies.step(world(), eye, 0, -4.6 / 60, 1 / 60, [a]);
  assert.deepEqual([a.x, a.z], [0, 0]); assert.ok(eye.z < -1, '繞不過去');
  a.foe.state = 'dead'; Object.assign(eye, { x:0, z:2 }); for (let i = 0; i < 60; i++) bodies.step(world(), eye, 0, -4.6 / 60, 1 / 60, [a]); assert.equal(eye.x, 0);
});
