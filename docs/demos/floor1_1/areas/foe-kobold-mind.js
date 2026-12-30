// 狗頭人的打法。斧兵：小步橫移找空位，直劈、橫掃，遠了便跳劈。哨兵：慢而遠，長柄直刺、大橫掃，預警長的重砸要用劍技或重擊才打得斷。
import { createMind } from './foe-mind.js?v=12';
import { around } from './foe-arc.js?v=1';
const { sin, cos, PI, min, hypot, ceil } = Math;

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
// 迴旋斬先把刀伸到左側，再隨全身旋轉。用連續角度跨過背後，和骨架共用轉速。from 為起轉時刀尖的方位
const whirl = around(.056, .644, 1.10), turnabout = from => around(.05, .50, from);

export const TROOPER = {
  chop:{ warn:.62, charge:.36, rest:.80, dash:5.4, swing:{ at:.17, far:1.50, wide:.75, cut:[.15,-.17,1.25, .183,-.11,1.52, .217,.05,1.60, .25,.18,1.54, .283,.27,1.36, .317,.28,1.20] }, lock:.14, spin:6 },
  sweep:{ warn:.50, charge:.36, rest:.62, dash:4.6, swing:{ at:.17, far:1.48, wide:1.35, trace:sweep(.122,-1.35, .158,-.46, .183,-.07, .216,.33, .286,1.35) }, lock:.12, spin:6, damage:62, weight:'light' },
  leap:{ warn:.60, charge:.52, rest:1.05, dash:8.2, swing:{ at:.42, far:1.48, wide:.8, cut:[.392,-.15,1.30, .425,-.09,1.47, .442,-.05,1.58, .458,.06,1.52, .475,.16,1.32, .492,.20,1.18] }, lock:.12, spin:7, damage:128 },
  // 橫掃後的反手，和對付背後的轉身斬
  back:{ pose:'cross', warn:.36, charge:.36, rest:.72, dash:4.6, swing:{ at:.17, far:1.48, wide:1.35, trace:sweep(.118,1.35, .133,.95, .15,.53, .167,.20, .20,-.21, .233,-.62, .285,-1.35) }, lock:.10, spin:6, damage:62, weight:'light' },
  spin:{ pose:'whirl', warn:.46, charge:.54, rest:.95, dash:-2.6, still:true, whirl:true, swing:{ at:.24, far:1.28, wide:PI, trace:turnabout(.95) }, lock:.46, damage:86 },
};
export const SENTINEL = {
  thrust:{ warn:.70, charge:.38, rest:.85, dash:7.3, swing:{ at:.19, far:2.04, wide:.42, cut:[.142,-.40,1.95, .175,-.18,2.25, .208,.02,2.42, .242,.17,2.57, .275,.31,2.62, .308,.385,2.67, .342,.42,2.66] }, lock:.18, spin:4.5 },
  sweep:{ warn:.82, charge:.46, rest:.95, dash:2.8, swing:{ at:.23, far:2.19, wide:1.75, trace:sweep(.136,-1.75, .20,-.48, .233,0, .267,.28, .30,.64, .35,1.30, .39,1.75) }, lock:.16, spin:4, damage:118 },
  slam:{ warn:1.12, charge:.42, rest:1.45, dash:3.6, swing:{ at:.21, far:2.22, wide:.6, cut:[.20,-.08,2.18, .217,0,2.45, .25,.09,2.84, .267,.15,2.84, .283,.215,2.74, .30,.27,2.43, .317,.31,2.15, .333,.39,1.92] }, lock:.22, spin:3.6, damage:205, steady:true },
  // 反手回掃、對付背後的長柄迴旋、由遠處躍起劈下
  back:{ pose:'cross', warn:.48, charge:.44, rest:.95, dash:2.8, swing:{ at:.22, far:1.95, wide:1.6, trace:sweep(.14,1.6, .167,1.03, .183,.68, .20,.36, .233,-.05, .267,-.34, .30,-.73, .333,-1.16, .376,-1.6) }, lock:.14, spin:4.5, damage:104 },
  spin:{ pose:'whirl', warn:.56, charge:.56, rest:1.10, dash:-1.8, still:true, whirl:true, swing:{ at:.25, far:1.75, wide:PI, trace:turnabout(1.02) }, lock:.56, damage:118 },
  vault:{ pose:'quake', warn:.78, charge:.66, rest:1.30, dash:8.6, swing:{ at:.50, far:1.75, wide:PI }, lock:.20, spin:5, damage:150 },
};

function brain(moves, { ring, pace, from, choose, next, hold }) {
  return (animal, id, ground, link) => {
    let side = id % 2 ? 1 : -1, flip = 0, last = '';
    return createMind(animal, id, ground, link, {
      moves, hold:c => hold[0] + c.chance() * hold[1], counter:() => last = 'spin',
      next(c, name) { const pick = c.d < ring + 1 ? next(name, c.chance(), c.d) : null; return pick ? last = pick : null; },
      near(c) {
        const { a, d, face, off, order, foe } = c; order.aim = face;
        if (!c.reach) { if (d < 5) { order.aim = face; order.back = true; order.want = 1.6; } return null; }
        if (foe.hold <= 0 && off < .5 && c.free && d < from) { const pick = choose(d, last, c.chance()); if (pick) return last = pick; }
        if (d > ring + 2.4) { order.steer = true; order.want = d > ring + 5 ? pace * 1.35 : pace; return null; }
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
export const trooperBrain = brain(TROOPER, { ring:2.7, pace:3.9, from:4.8, hold:[.6, .9],
  choose:(d, last, k) => d > 3 && d < 4.7 ? last === 'leap' && k < .6 ? null : 'leap' : d < 2.3 ? last === 'chop' || k < .4 ? 'sweep' : 'chop' : null,
  next:(name, k, d) => name === 'sweep' && k < .6 ? 'back' : name === 'back' && k < .45 ? 'chop' : name === 'chop' && k < .3 && d < 2.6 ? 'sweep' : null });
export const sentinelBrain = brain(SENTINEL, { ring:3.1, pace:2.9, from:6.6, hold:[.6, .9],
  choose:(d, last, k) => d > 4.2 ? last !== 'vault' ? 'vault' : null : d > 3.5 ? null : d < 1.5 ? 'sweep' : last !== 'slam' && k < .32 && d < 2.8 ? 'slam' : d < 3.1 && last === 'thrust' || k < .6 && d < 2.6 ? 'sweep' : 'thrust',
  next:(name, k, d) => name === 'sweep' && k < .6 ? 'back' : name === 'thrust' && k < .45 ? 'thrust' : name === 'back' && k < .3 && d < 3 ? 'slam' : null });

// 狗頭人領主。前三條血用斧和盾，最後一條換成長刀。距離以體型 1.95 倍計算，swing.far 會乘上體型。wave 和 touch 的公尺數不乘。
const CHOP = { pose:'chop', charge:.42, rest:1.15, dash:7.4, swing:{ at:.20, far:1.53, wide:.62, cut:[.225,-.04,2.35, .242,.04,2.75, .258,.10,2.90, .275,.17,2.86, .292,.25,2.87, .325,.355,2.58, .342,.39,2.43, .375,.46,2.19] }, lock:.16, steady:true };
const FELL = { pose:'fell', charge:.42, rest:1.60, dash:4.5, swing:{ at:.20, far:2.3, wide:.5, cut:[.25,.06,4.30, .267,.115,4.55, .283,.175,4.45, .30,.24,4.30, .317,.31,4.18, .333,.37,3.79, .35,.43,3.13, .367,.46,2.65] }, lock:.14, damage:128, steady:true };
export const LORD = {
  chop:{ ...CHOP, warn:.80, spin:3.6 },
  chopSlow:{ ...CHOP, warn:1.30, spin:3.6, damage:150 },      // 舉得更久才劈下，太早閃便會中招
  sweep:{ warn:.78, charge:.46, rest:1.0, dash:6.2, swing:{ at:.22, far:1.55, wide:1.45, trace:sweep(.148,-1.45, .20,-.37, .225,-.02, .267,.33, .30,.69, .361,1.45) }, lock:.16, spin:3.6, damage:84, steady:true },
  back:{ pose:'cross', warn:.46, charge:.46, rest:1.0, dash:5.4, swing:{ at:.22, far:1.55, wide:1.45, trace:sweep(.145,1.45, .167,.99, .183,.64, .20,.33, .233,-.07, .267,-.34, .30,-.68, .333,-1.08, .37,-1.45) }, lock:.14, spin:4.4, damage:84, steady:true },
  bash:{ warn:.46, charge:.32, rest:.80, dash:7, swing:{ at:.15, far:1.12, wide:.80 }, lock:.12, spin:5, damage:58, weight:'light', steady:true },
  spin:{ pose:'whirl', warn:.58, charge:.58, rest:1.05, dash:-3.2, still:true, whirl:true, swing:{ at:.26, far:1.34, wide:PI, trace:turnabout(1.02) }, lock:.58, damage:96, steady:true },
  hop:{ warn:.22, charge:.44, rest:.40, dash:11.5, still:true, calm:true, lock:.22, steady:true },    // 向前跳開，甩掉背後的人，轉身再出遠招
  rush:{ warn:.95, charge:.95, rest:1.55, dash:13.5, touch:1.25, late:.10, lock:.20, spin:4, damage:118, steady:true },
  quake:{ warn:1.05, charge:.72, rest:1.70, dash:9.5, swing:{ at:.56, far:1.85, wide:PI }, lock:.20, spin:4, damage:135, steady:true, quake:true },
  wave:{ pose:'chop', warn:.92, charge:1.05, follow:.24, rest:.75, swing:{ at:.20, far:16, wide:.1, wave:{ start:.24, from:1.6, speed:18, half:1.05, deep:.9 } }, lock:.20, spin:4, damage:98, steady:true },
  // 長刀。拔刀斬後可接反手斬和直劈，一輪完結才有大空檔
  draw:{ warn:.86, charge:.42, rest:.95, dash:12, swing:{ at:.20, far:2.2, wide:.95, trace:sweep(.165,-.95, .192,-.32, .217,.03, .25,.42, .285,.95) }, lock:.15, spin:4.4, damage:108, steady:true },
  cross:{ warn:.40, charge:.40, rest:1.0, dash:4.5, swing:{ at:.18, far:2.15, wide:1.35, trace:sweep(.13,1.35, .167,.46, .192,.07, .225,-.27, .31,-1.35) }, lock:.12, spin:5, damage:80, steady:true },
  fell:{ ...FELL, warn:.62, spin:4 }, fellSlow:{ ...FELL, warn:1.15, spin:4, damage:150 },
  whirl:{ warn:1.10, charge:.70, rest:1.75, dash:1.5, whirl:true, swing:{ at:.26, far:2.06, wide:PI, trace:whirl }, lock:.2, spin:3, damage:140, steady:true },
  reel:{ pose:'whirl', warn:.52, charge:.70, rest:1.55, dash:4.5, whirl:true, swing:{ at:.26, far:2.06, wide:PI, trace:whirl }, lock:.16, spin:4, damage:110, steady:true },   // 迴旋斬再接一圈，或轉身斬背後
  gale:{ pose:'draw', warn:.74, charge:.92, follow:.22, rest:.55, swing:{ at:.20, far:16, wide:.1, wave:{ start:.22, from:2.4, speed:20, half:2.1, deep:.7 } }, lock:.16, spin:4.4, damage:88, steady:true },
  galeBack:{ pose:'cross', warn:.42, charge:.92, follow:.22, rest:1.0, swing:{ at:.18, far:16, wide:.1, wave:{ start:.20, from:2.4, speed:20, half:2.1, deep:.7 } }, lock:.12, spin:5, damage:88, steady:true },
};
// 領主按餘下的血條解鎖招式。每項為 [招式, 最近, 最遠, 份量, 餘下多少條血或以下才用]，距離為公尺
const AXE = [['chop', 0, 4.1, 3, 4], ['sweep', 0, 4.1, 3, 4], ['bash', 0, 2.9, 2.4, 4], ['quake', 4.6, 9.5, 3, 4], ['rush', 5.5, 13, 2.6, 4], ['chopSlow', 0, 4.1, 2, 3], ['wave', 4.6, 15, 3, 3], ['quake', 0, 3.4, 1, 2]];
const SWORD = [['draw', 1.5, 7.2, 3, 1], ['cross', 0, 3.6, 2, 1], ['whirl', 0, 3.4, 2, 1], ['gale', 5, 15, 3.4, 1], ['fellSlow', 0, 4.4, 1.6, 1]];
// 連招：[下一招, 機會, 餘下多少條血或以下]
const AXE_NEXT = { sweep:[['back', .72, 4]], back:[['chopSlow', .35, 3], ['chop', .45, 4]], bash:[['chop', .45, 4], ['sweep', .4, 4]], chop:[['sweep', .35, 3]], chopSlow:[['back', .4, 2]], hop:[['quake', .4, 4], ['wave', .35, 3], ['rush', 1, 4]], rush:[['sweep', .5, 3]], quake:[['bash', .35, 2]], spin:[['sweep', .3, 3]], wave:[['rush', .4, 2]] };
const SWORD_NEXT = { draw:[['cross', .85, 1]], cross:[['fell', .45, 1], ['fellSlow', .3, 1], ['reel', .15, 1]], whirl:[['reel', .4, 1]], gale:[['galeBack', .75, 1]], galeBack:[['draw', .55, 1]], fell:[['cross', .25, 1]], hop:[['gale', 1, 1]] };
const CLOSE = { chop:5.2, chopSlow:5.6, sweep:5, back:5.2, bash:3.6, cross:7, fell:6.8, fellSlow:7, reel:6.5, draw:8 };
export function lordBrain(animal, id, ground, link) {
  let side = 1, flip = 0, last = '', older = '', turnabouts = 0;
  const left = c => ceil(c.foe.hp / c.foe.max * 4 - 1e-6) || 1, use = name => { older = last; return last = name; };
  return createMind(animal, id, ground, link, {
    moves:LORD, hold:c => (c.a.phase === 2 ? .35 : .25 + .12 * left(c)) + c.chance() * .6,
    next(c, name) {
      const two = c.a.phase === 2, n = two ? 1 : left(c); let k = c.chance();
      for (const [pick, part, bars] of (two ? SWORD_NEXT : AXE_NEXT)[name] ?? []) { if (n > bars) continue; if (k < part && c.d < (CLOSE[pick] ?? 99)) return use(pick); k -= part; }
      return null;
    },
    // 背後：轉身橫掃一圈，或跳開後用遠招
    counter:c => use(turnabouts++ % 3 === 2 ? 'hop' : c.a.phase === 2 ? 'reel' : 'spin'),
    near(c) {
      const { a, d, face, off, order, foe } = c, two = a.phase === 2; order.aim = face;
      if (!c.reach) { if (d < 6) { order.back = true; order.want = 1.4; } return null; }
      if (foe.hold <= 0 && off < .5 && c.free) {
        const n = two ? 1 : left(c), list = (two ? SWORD : AXE).filter(([name, from, to, , bars]) => d >= from && d < to && n <= bars && name !== last), all = list.reduce((sum, m) => sum + m[3] * (m[0] === older ? .4 : 1), 0); let k = c.chance() * all;
        for (const m of list) if ((k -= m[3] * (m[0] === older ? .4 : 1)) <= 0) return use(m[0]);
      }
      if (d > 6.4) { order.steer = true; order.want = d > 11 ? 4.6 : 3.1; return null; }
      if ((flip -= 1 / 120) <= 0) { flip = 1.4 + c.chance() * 2; if (c.chance() < .4) side = -side; }
      order.side = side * .55; order.gain = 7; order.spin = 3.8;
      if (d < 3) { order.back = true; order.want = 1.1; } else if (d > 3.7) order.want = min(2.6, (d - 3.4) * 1.6);   // 要走進近招的 4.1 公尺，不可停在外面
      return null;
    },
  });
}
