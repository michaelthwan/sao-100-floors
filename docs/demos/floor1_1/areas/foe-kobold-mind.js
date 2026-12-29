// 狗頭人的打法。斧兵：小步橫移找空位，直劈、橫掃，遠了便跳劈。哨兵：慢而遠，長柄直刺、大橫掃，預警長的重砸要用劍技或重擊才打得斷。
import { createMind } from './foe-mind.js?v=9';
const { sin, cos, atan2, PI, max, min, hypot } = Math;

// 以 120 Hz 量骨架的兵器尖端，記錄相對身體的方位（弧度）。包含手腕延遲、扭腰和伸臂限制。
// far 為兵器尖端的實測半徑加人的半身寬 0.4 公尺，再除以體型。距離不足時靠踏步補上，不靠加長判定。
// 直劈和直刺用 cut，說明見 foe-mind.js。同樣由兵器網格量得，腳本為每 1/60 秒取刀面離體軸 0.4 公尺內的範圍。
// 每對數字為出招後的秒數、角度。首尾對應預警扇形邊界。at 仍控制踏步和動作節奏。
function sweep(...keys) {
  const start = keys[0], end = keys.at(-2), from = keys[1], to = keys.at(-1);
  return { start, end, from, to, angle(t) {
    if (t <= start) return from;
    for (let i = 2; i < keys.length; i += 2) if (t < keys[i]) return keys[i-1] + (keys[i+1] - keys[i-1]) * (t - keys[i-2]) / (keys[i] - keys[i-2]);
    return to;
  } };
}
// 迴旋斬先把刀伸到左側，再隨全身旋轉。用連續角度跨過背後，和骨架共用轉速。
const whirl = { start:.056, end:.644, from:1.10, to:1.10 - 2 * PI, angle(t) {
  const k = max(0, min(1, (t - this.start) / (this.end - this.start)));
  return this.from - 2 * PI * k * k * (3 - 2 * k);
} };

export const TROOPER = {
  chop:{ warn:.62, charge:.36, rest:.80, dash:5.4, swing:{ at:.17, far:1.50, wide:.75, cut:[.15,-.17,1.25, .183,-.11,1.52, .217,.05,1.60, .25,.18,1.54, .283,.27,1.36, .317,.28,1.20] }, lock:.14, spin:6 },
  sweep:{ warn:.50, charge:.36, rest:.62, dash:4.6, swing:{ at:.17, far:1.48, wide:1.35, trace:sweep(.122,-1.35, .158,-.46, .183,-.07, .216,.33, .286,1.35) }, lock:.12, spin:6, damage:62, weight:'light' },
  leap:{ warn:.60, charge:.52, rest:1.05, dash:8.2, swing:{ at:.42, far:1.48, wide:.8, cut:[.392,-.15,1.30, .425,-.09,1.47, .442,-.05,1.58, .458,.06,1.52, .475,.16,1.32, .492,.20,1.18] }, lock:.12, spin:7, damage:128 },
};
export const SENTINEL = {
  thrust:{ warn:.70, charge:.38, rest:.85, dash:7.3, swing:{ at:.19, far:2.04, wide:.42, cut:[.142,-.40,1.95, .175,-.18,2.25, .208,.02,2.42, .242,.17,2.57, .275,.31,2.62, .308,.385,2.67, .342,.42,2.66] }, lock:.18, spin:4.5 },
  sweep:{ warn:.82, charge:.46, rest:.95, dash:2.8, swing:{ at:.23, far:2.19, wide:1.75, trace:sweep(.136,-1.75, .20,-.48, .233,0, .267,.28, .30,.64, .35,1.30, .39,1.75) }, lock:.16, spin:4, damage:118 },
  slam:{ warn:1.12, charge:.42, rest:1.45, dash:3.6, swing:{ at:.21, far:2.22, wide:.6, cut:[.20,-.08,2.18, .217,0,2.45, .25,.09,2.84, .267,.15,2.84, .283,.215,2.74, .30,.27,2.43, .317,.31,2.15, .333,.39,1.92] }, lock:.22, spin:3.6, damage:205, steady:true },
};

function brain(moves, { ring, pace, choose, hold }) {
  return (animal, id, ground, link) => {
    let side = id % 2 ? 1 : -1, flip = 0, last = '';
    return createMind(animal, id, ground, link, {
      moves, hold:c => hold[0] + c.chance() * hold[1],
      near(c) {
        const { a, d, face, off, order, foe } = c; order.aim = face;
        if (!c.reach) { if (d < 5) { order.aim = face; order.back = true; order.want = 1.6; } return null; }
        if (d > ring + 2.4) { order.steer = true; order.want = d > ring + 5 ? pace * 1.35 : pace; return null; }
        if (foe.hold <= 0 && off < .5 && c.free) { const pick = choose(d, last, c.chance()); if (pick) return last = pick; }
        // 面向人橫移，保持距離
        if ((flip -= 1 / 120) <= 0) { flip = .9 + c.chance() * 1.7; if (c.chance() < .45) side = -side; }
        const crowd = a.others.some(o => o !== a && o.foe && o.foe.state !== 'dead' && hypot(o.x - a.x - cos(a.yaw) * side * .9, o.z - a.z + sin(a.yaw) * side * .9) < 1.1); if (crowd) side = -side;
        order.side = side * (foe.hold > 0 ? 1.15 : .6); order.gain = 9; order.spin = 5;
        const want = foe.hold > 0 ? ring : ring - .9; if (d < want - .45) { order.back = true; order.want = min(1.8, (want - d) * 1.8); } else if (d > want + .35) order.want = min(pace * .75, (d - want) * 2);
        return null;
      },
    });
  };
}
export const trooperBrain = brain(TROOPER, { ring:2.7, pace:3.9, hold:[.8, 1.1], choose:(d, last, k) => d > 3 && d < 4.7 ? last === 'leap' && k < .6 ? null : 'leap' : d < 2.3 ? last === 'chop' || k < .4 ? 'sweep' : 'chop' : null });
export const sentinelBrain = brain(SENTINEL, { ring:3.1, pace:2.9, hold:[.9, 1.2], choose:(d, last, k) => d > 3.5 ? null : d < 1.5 ? 'sweep' : last !== 'slam' && k < .32 && d < 2.8 ? 'slam' : d < 3.1 && last === 'thrust' || k < .6 && d < 2.6 ? 'sweep' : 'thrust' });

// 狗頭人領主。前三條血用斧和盾，最後一條換成長刀。距離以體型 1.95 倍計算，swing.far 會乘上體型。
export const LORD = {
  chop:{ warn:.80, charge:.42, rest:.95, dash:7.4, swing:{ at:.20, far:1.53, wide:.62, cut:[.225,-.04,2.35, .242,.04,2.75, .258,.10,2.90, .275,.17,2.86, .292,.25,2.87, .325,.355,2.58, .342,.39,2.43, .375,.46,2.19] }, lock:.16, spin:3.6, steady:true },
  sweep:{ warn:.78, charge:.46, rest:.85, dash:6.2, swing:{ at:.22, far:1.55, wide:1.45, trace:sweep(.148,-1.45, .20,-.37, .225,-.02, .267,.33, .30,.69, .361,1.45) }, lock:.16, spin:3.6, damage:84, steady:true },
  quake:{ warn:1.05, charge:.72, rest:1.70, dash:9.5, swing:{ at:.56, far:1.85, wide:PI }, lock:.20, spin:4, damage:135, steady:true, quake:true },
  // 長刀。拔刀斬後可接反手斬和直劈，一輪完結才有大空檔
  draw:{ warn:.86, charge:.42, rest:.30, dash:12, swing:{ at:.20, far:2.2, wide:.95, trace:sweep(.165,-.95, .192,-.32, .217,.03, .25,.42, .285,.95) }, lock:.15, spin:4.4, damage:108, steady:true },
  cross:{ warn:.40, charge:.40, rest:.32, dash:4.5, swing:{ at:.18, far:2.15, wide:1.35, trace:sweep(.13,1.35, .167,.46, .192,.07, .225,-.27, .31,-1.35) }, lock:.12, spin:5, damage:80, steady:true },
  fell:{ warn:.62, charge:.42, rest:1.60, dash:4.5, swing:{ at:.20, far:2.3, wide:.5, cut:[.25,.06,4.30, .267,.115,4.55, .283,.175,4.45, .30,.24,4.30, .317,.31,4.18, .333,.37,3.79, .35,.43,3.13, .367,.46,2.65] }, lock:.14, spin:4, damage:128, steady:true },
  whirl:{ warn:1.10, charge:.70, rest:1.75, dash:1.5, swing:{ at:.26, far:2.06, wide:PI, trace:whirl }, lock:.2, spin:3, damage:140, steady:true },
};
export function lordBrain(animal, id, ground, link) {
  let side = 1, flip = 0, last = '', since = 0;
  const next = { draw:'cross', cross:'fell' };
  return createMind(animal, id, ground, link, {
    moves:LORD, hold:(c, name) => next[name] && c.a.phase === 2 ? 0 : (c.a.phase === 2 ? .55 : .8) + c.chance() * .8,
    near(c) {
      const { a, d, face, off, order, foe } = c, two = a.phase === 2; order.aim = face; since += 1 / 120;
      if (!c.reach) { if (d < 6) { order.back = true; order.want = 1.4; } return null; }
      const pick = name => { last = name; since = 0; return name; };
      if (two && next[last] && since < .2 && d < 7.5) return pick(next[last]);
      if (foe.hold <= 0 && off < .5 && c.free) {
        const k = c.chance();
        if (two) { if (d < 3.4 && last !== 'whirl' && k < .42) return pick('whirl'); if (d < 7.2) return pick(d > 3.8 || k < .72 ? 'draw' : 'cross'); }
        else { if (d > 5 && d < 9.5 && last !== 'quake') return pick('quake'); if (d < 4.1) return pick(last !== 'sweep' && k < .55 ? 'sweep' : last === 'chop' && k > .8 ? 'quake' : 'chop'); }
      }
      if (d > 6.4) { order.steer = true; order.want = d > 11 ? 4.6 : 3.1; return null; }
      if ((flip -= 1 / 120) <= 0) { flip = 1.4 + c.chance() * 2; if (c.chance() < .4) side = -side; }
      order.side = side * .55; order.gain = 7; order.spin = 3.2;
      if (d < 3) { order.back = true; order.want = 1.1; } else if (d > 4.2) order.want = min(2.6, (d - 4) * 1.6);
      return null;
    },
  });
}
