// 各種敵人的數字和接法。時間用秒，距離用公尺。
import { wolfBrain } from '../areas/foe-wolf-mind.js?v=12';
const PACKS = [[-752, 212, 18, 2], [-752, 14, 20, 3]];   // 狼群的住處：x, z, 半徑, 數量
import { trooperBrain, sentinelBrain, lordBrain } from '../areas/foe-kobold-mind.js?v=11';
import { nepentBrain } from '../areas/foe-nepent-mind.js?v=10';
const BUSHES = [[-812, 88, 3], [-838, 118, 3], [-858, 84, 3], [-866, 142, 3]];   // 不開花的小食人花，同 cast.js 的 NEPENTS
const nepents = async (...set) => { const { nepents } = await import('../areas/foe-nepent.js?v=2'); return nepents(...set); };
const kobolds = kind => async (...set) => { const { kobolds } = await import('../areas/foe-kobold.js?v=5'); return kobolds(kind, ...set); };
export const FOES = {
  boar:{
    name:'野豬', level:1,                                      // 樓層 README §3
    hp:168, damage:75,                            // 2026-12-24 由 120、40 改來。先試 50：亂按打三隻仍剩 192／342，不必喝藥，所以改 75
    warn:.7, yield:.35, charge:.8, rest:1.2,    // yield：預警開始後這麼多秒內，連斬的最後一刀也可打斷；之後只有劍技可以                 // 秒。猜測
    notice:.35, stagger:.6, poise:1.8,            // 轉身、踉蹌、踉蹌後多久內不再踉蹌，秒。猜測
    pace:5.2, dash:8.8, from:[3.3, 6],              // 走近、衝刺的速度；在這個距離內開始預警，公尺，太近時先退開。猜測
    retreat:4.2, retreatTime:.7,                  // 退開的最高速度，和固定的時間。猜測
    touch:.93,                                    // 撞中的距離，由身體前半的中線起計，公尺。猜測
    leash:50, lose:32, wait:5,                    // 離家、離玩家多遠時放棄；走不到玩家多少秒後放棄。前兩項猜測，5 秒為計劃所定
    respawn:60, away:40,                          // 重生秒數和玩家最少距離。猜測
    xp:24, col:8, item:'boar_hide',               // 獎勵，五隻升一級。猜測
  },
  wolf:{
    name:'灰狼', level:3,
    hp:236, damage:82, half:.62, touch:.72,       // 撲擊的傷害；咬為輕擊，見 areas/foe-wolf-mind.js
    warn:.62, charge:.44, dash:9.2, yield:.3,
    notice:.45, stagger:.55, poise:2, mass:1.15, fed:2, nerve:.35, near:2.6,
    sight:9, pack:17,                             // 主動發現人的距離；同伴在這個距離內一起來，公尺
    leash:48, lose:30, wait:5, respawn:60, away:40,
    xp:42, col:14, item:'wolf_fang',
    brain:wolfBrain,
    async field(...set) { const { wolves } = await import('../areas/foe-wolf.js?v=5'); return wolves(PACKS.flatMap(([x, z, r, n]) => Array.from({ length:n }, () => [x, z, r, true])), ...set); },
    async arena(...set) { const { wolves } = await import('../areas/foe-wolf.js?v=5'); return wolves(...set); },
  },
  // 霍倫卡西林。平時像一株植物，走近才動。走得慢，手臂長，會吐酸液
  nepent:{
    name:'小食人花', level:4, hp:300, damage:88, half:0, touch:.4, yield:.32,
    notice:.55, stagger:.65, poise:2.2, mass:.45, fed:2, nerve:.5, near:2.4, sight:7.5, pack:0, leash:20, lose:19, wait:6, respawn:60, away:36, stroll:1.5,
    xp:54, col:18, item:'nepent_stem', brain:nepentBrain,
    field:(...set) => nepents(BUSHES.map(([x, z, r]) => [x, z, r, true]), ...set), arena:nepents,
  },
  // 迷宮塔第一層的守衛。位置和重生見 areas/maze-guards.js
  trooper:{
    name:'狗頭人斧兵', level:6, hp:430, damage:104, half:0, touch:.4, yield:.3,
    notice:.5, stagger:.6, poise:2.2, mass:.8, fed:2, nerve:.4, sight:10, pack:15, leash:19, lose:21, wait:5, respawn:90, away:26,
    xp:78, col:26, item:'kobold_axe', brain:trooperBrain, arena:kobolds('trooper'),
  },
  sentinel:{
    name:'狗頭人哨兵', level:9, hp:820, damage:138, half:0, touch:.4, yield:.3,
    notice:.6, stagger:.55, poise:3.2, mass:.45, fed:2, nerve:.45, sight:11, pack:15, leash:19, lose:21, wait:5, respawn:120, away:26,
    xp:165, col:60, item:'kobold_crest', brain:sentinelBrain, arena:kobolds('sentinel'),
  },
  // 守層房的首領。血條、召喚和換刀見 areas/maze-lord.js
  lord:{
    name:'狗頭人領主', level:12, hp:3400, damage:112, half:0, touch:.4, yield:.3, bars:4, tough:9, fed:3, nerve:.5,
    notice:.6, stagger:1.5, poise:4, mass:0, sight:0, pack:0, leash:60, lose:60, wait:9, respawn:300, away:40,
    xp:1200, col:1500, item:'lord_fang', brain:lordBrain, arena:kobolds('lord'),
  },
};
