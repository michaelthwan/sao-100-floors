// 翻越村欄的碰撞契約。AI 協作，human_reviewed: false。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWalk } from '../walk.js';
import { steer } from '../play/travel-road.js';

const fence = { kind:'box', x:0, z:0, w:6, d:.16, y0:-.5, y1:1, vault:true };
function tryRun({ solids = [fence], wetland = () => 10, base = () => 0, speed = 6.5, angle = 0, mover } = {}) {
  const kit = { TX:12, TZ:8, terrain:{ wetland, pond:() => 10 } }, w = kit.walk = createWalk(kit, base);
  w.add('village', solids); if (mover) w.follow([mover]);
  const p = { x:12, y:1.7, z:6.5 }, step = () => { p.y = w.step(p, 0, 0, 1 / 60) + 1.7; };
  step();
  w.launch(p, speed * Math.sin(angle), speed * Math.cos(angle));
  step();
  return { w, p, step, kit };
}
test('村欄正面跑入，鬆開按鍵仍走完弧線，落地不穿地、不重疊', () => {
  for (const solids of [[{ ...fence, y1:1.3, d:.5 }], [-1, 1].map(s => ({ ...fence, rail:fence, x:s * 1.5, w:3.1 }))]) {
    const { w, p, step } = tryRun({ solids });
    let peak = 0, frames = 1;
    while (w.vault && frames < 50) { peak = Math.max(peak, w.feet); assert.ok(w.feet > 0 && !w.grounded); step(); frames++; }
    assert.ok(peak > .8 && Math.abs(frames / 60 - .55) < .02);
    assert.ok(p.z > 9 && w.grounded && w.feet === 0 && !w.blocked(p.x - 12, p.z - 8));
  }
});
test('慢走、斜撞、非村欄、超高超厚、積水、陡坡、障礙、頭頂或落點有人都不翻', () => {
  for (const config of [{ speed:1.6 }, { angle:.6 }, ...[{ vault:false }, { y1:1.31 }, { d:.51 }].map(s => ({ solids:[{ ...fence, ...s }] })),
    { wetland:(_, z) => Math.abs(z - 8) - .1 }, { base:(_, z) => z > 9 ? -.5 : 0 },
    { solids:[fence, { ...fence, vault:false, z:1.5 }] }, { solids:[fence, { ...fence, vault:false, y0:2, y1:3 }] },
    { mover:{ x:12, z:9.5, y:0, tall:1.7, r:.35 } }]) assert.equal(tryRun(config).w.vault, 0);
});
test('導航直跑可通過村欄，原本的阻擋查詢仍然有效', () => {
  const { w, p, kit } = tryRun({ speed:0 });
  assert.ok(w.blocked(0, 0));
  assert.equal(steer(kit, p, { x:12, z:14 }).z, 1);
});
