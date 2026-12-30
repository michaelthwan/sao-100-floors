// 灰狼的打法：看見人便主動圍上，在三四公尺外繞圈，輪流撲過來。貼得太近會先咬一口，咬中只算輕擊。
import { createMind, wrap } from './foe-mind.js?v=12';
import { around } from './foe-arc.js?v=1';
const { atan2, PI, max, min, abs, sin, cos, hypot } = Math;

export const MOVES = {
  lunge:{ warn:.62, charge:.44, rest:.95, dash:9.2, touch:.72, lock:.14, spin:7 },
  nip:{ warn:.34, charge:.17, rest:.55, dash:5.2, touch:.62, lock:.08, spin:7, damage:38, weight:'light', late:.03 },
  again:{ warn:.40, charge:.42, rest:1.05, dash:9.6, touch:.72, lock:.12, spin:9 },          // 撲空後立即回身再撲
  spin:{ warn:.40, charge:.42, rest:.80, dash:-1.5, still:true, whirl:true, swing:{ at:.2, far:1.75, wide:PI, trace:around(.05, .38, 0) }, lock:.4, damage:52, weight:'light' },   // 轉身掃咬背後的人
};
const RING = 3.9;

export const wolfBrain = (animal, id, ground, link) => {
  let side = id % 2 ? 1 : -1, flip = 0;
  return createMind(animal, id, ground, link, {
    moves:MOVES,
    hold:(c, name) => name === 'nip' ? .7 + c.chance() * .6 : 1.1 + c.chance() * 1.2,
    counter:() => 'spin',
    next:(c, name) => name === 'lunge' && c.d < 5 && c.chance() < .4 ? 'again' : name === 'nip' && c.d < 2.6 && c.chance() < .4 ? 'spin' : null,
    near(c) {
      const { a, d, face, off, order, hero, foe } = c;
      if (!c.reach) { if (d < 5) { order.aim = face + PI; order.steer = true; order.want = 2.7; } return null; }
      if (d > 6.2) { order.steer = true; order.want = d > 9 ? 6.6 : 5; return null; }
      if (foe.hold <= 0 && c.free) {
        if (d < 1.9 && off < .9) return 'nip';
        if (d > 2.4 && d < 4.5) return 'lunge';
      }
      // 繞圈。同伴在同一邊時走向另一邊，令人要轉身
      const at = atan2(a.x - hero.x, a.z - hero.z), mate = a.others.find(o => o !== a && o.foe?.order && o.kind === a.kind && hypot(o.x - hero.x, o.z - hero.z) < 9);
      flip -= 1 / 120;
      if (flip <= 0) { flip = 1.2 + c.chance() * 1.6; if (mate) { const gap = wrap(at - atan2(mate.x - hero.x, mate.z - hero.z)); side = abs(gap) > 2.4 ? side : gap < 0 ? -1 : 1; } else if (c.chance() < .3) side = -side; }
      const out = max(-1, min(1, (RING - d) * .9)), x = cos(at) * side + sin(at) * out, z = -sin(at) * side + cos(at) * out;
      order.aim = atan2(x, z); order.steer = true; order.want = d < 2.4 ? 4.2 : 2.4; order.spin = 5; order.gain = 11;
      return null;
    },
  });
};
