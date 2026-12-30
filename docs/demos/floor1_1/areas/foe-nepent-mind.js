// 小食人花的打法。走得慢，所以靠長臂：單臂鞭打、雙臂交剪、貼身咬、遠了便吐酸液。咬的預警長，要用劍技或重擊才打得斷。
import { createMind } from './foe-mind.js?v=12';
import { around } from './foe-arc.js?v=1';

export const VINE = {
  lash:{ warn:.62, charge:.40, rest:.80, swing:{ at:.17, far:2.55, wide:.42 }, lock:.16, spin:3.4 },
  shear:{ warn:.80, charge:.44, rest:1.0, swing:{ at:.20, far:2.15, wide:1.5 }, lock:.16, spin:3, damage:98 },
  bite:{ warn:1.0, charge:.40, rest:1.35, swing:{ at:.17, far:1.85, wide:.55 }, lock:.2, spin:3, damage:148, steady:true },
  spit:{ warn:.85, charge:.50, rest:.95, swing:{ at:.34, far:6.6, wide:.13 }, lock:.22, spin:3.4, damage:58, weight:'light' },
  spin:{ warn:.60, charge:.60, rest:1.10, still:true, whirl:true, swing:{ at:.25, far:2.35, wide:Math.PI, trace:around(.05, .55, 0), arms:[1.44, -1.44] }, lock:.6, damage:84 },   // 張開兩臂轉一圈
};
export const nepentBrain = (animal, id, ground, link) => {
  let last = '', turn = 0;
  return createMind(animal, id, ground, link, {
    moves:VINE,
    hold:c => .6 + c.chance() * .8, counter:() => last = 'spin',
    next(c, name) { const k = c.chance(); if (name === 'lash' && k < .5 && c.d < 2.9) { animal.arm = turn ^= 1; return last = 'lash'; } return name === 'shear' && k < .35 && c.d < 2.2 ? last = 'bite' : null; },
    near(c) {
      const { d, face, off, order, foe } = c; order.aim = face; order.spin = 2.8;
      if (!c.reach) return null;
      if (d > 6.3) { order.steer = true; order.want = 1.9; return null; }
      if (foe.hold <= 0 && off < .35 && c.free) {
        const k = c.chance(); let pick = null;
        if (d < 1.6) pick = last !== 'bite' && k < .5 ? 'bite' : last === 'shear' ? 'lash' : 'shear';
        else if (d < 2.5) pick = last === 'lash' && k < .45 ? 'shear' : 'lash';
        else if (d > 3.3 && (last !== 'spit' || k < .012)) pick = 'spit';
        if (pick) { if (pick === 'lash') animal.arm = turn ^= 1; return last = pick; }
      }
      if (d > 1.9) { order.steer = true; order.want = d > 3.2 ? 1.7 : 1.1; }
      return null;
    },
  });
};
