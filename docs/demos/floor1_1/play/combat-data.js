// 戰鬥數字。每項註明來源：規格，或「猜測」（沒有來源，試玩後調整）。
// HP、體力、無敵時間和劍技時間由 docs/shared/stats 計算，不在這裡重寫。
export const LEVEL = { base:120, power:1.85 };   // 升級所需經驗 120 × 等級^1.85：核心規格 §1

// 劍。kg 影響體力消耗和出招速度，power 為傷害倍數。皆為猜測
export const WEAPONS = { iron_sword:{ kg:1.2, power:1 }, anneal_blade:{ kg:1.3, power:1.35 } };

// start、active、end 單位為毫秒。reach 公尺，arc 為左右各多少度
export const MOVES = {
  // 普通斬四連。next 為由起手計多久後可接下一刀或劍技，收招餘下的部分便略去。時間跟 hero-moves.bin 的片段，傷害為猜測：
  // 四刀共 84，兩輪剛好 168，單獨一刀仍是 24，每秒傷害和舊的三連斬相差不到 2%（見 tests/combat-rules.test.mjs）
  slash:{ action:'attack', cooldown:0, reach:2.2, arc:50, links:[
    { damage:24, start:130, active:70, end:230, next:330, touch:.55 }, { damage:18, start:130, active:70, end:230, next:330, touch:.58 },
    { damage:18, start:270, active:80, end:270, next:500, touch:.8 }, { damage:24, start:230, active:80, end:420, next:730, touch:.85 },   // touch 為劍掃過正前方的時刻，佔有效時間的比例，由片段量得
  ] },
  // 斜斬：起手 12、有效 6、收招 18 幀，間隔 1.2 秒，見 systems/skills/sword-skills/slant.md（暫定）。
  // 收招 0.3 秒低於共用規則的硬直下限，由 skillTiming() 提高到 0.4 秒。傷害為猜測
  slant:{ name:'斜斬', key:1, level:1, action:'skill', damage:55, start:200, active:100, end:300, cooldown:1.2, reach:2.2, arc:50, heavy:true, touch:.2 },
  // 以下三招的時間和間隔見 systems/skills/sword-skills/（horizontal、vertical-arc、sonic-leap，暫定），傷害、範圍和解鎖等級為猜測。
  // hits 為每一擊：at 由起手計多少毫秒命中，直到下一擊或有效時間完結。seek 為自動面向多遠的敵人
  sweep:{ name:'水平斬', key:2, level:2, action:'skill', damage:42, start:233, active:133, end:333, cooldown:1.4, reach:2.5, arc:105, heavy:true, touch:.25, wide:true },
  arc:{ name:'垂直弧形斬', key:3, level:3, action:'skill', damage:38, start:267, active:233, end:433, cooldown:2.2, reach:2.3, arc:32, heavy:true, hits:[{ at:300, damage:38 }, { at:440, damage:46 }] },
  leap:{ name:'音速衝擊', key:4, level:4, action:'skill', damage:60, start:167, active:250, end:233, cooldown:6, reach:2.2, arc:55, heavy:true, touch:.6, seek:7 },
};
export const TECHS = ['slant', 'sweep', 'arc', 'leap'];   // 技能列的次序，也是數字鍵

// 閃避距離（公尺）和時間（秒）為猜測。無敵時間取自 stats-rules.yaml
// dash、hop 為走過的比例（u 由 0 至 1），和 hero-moves.bin 內 dodge、dodge_back 的腳步一致，要一同更改。dash 完結時仍有每秒 6 公尺，接上奔跑
export const DODGE = {
  far:3.2, time:.42, back:1.8, backTime:.38, next:.3,   // next 為多久後可以出招
  dash:u => .716 * u + .284 * (1 - (1 - Math.min(1, u / .7)) ** 3), hop:u => { const w = u * u * (3 - 2 * u); return .35 * w + .65 * (1 - (1 - w) ** 1.6); },
};
// 被撞後不能動、不再受傷的秒數，和擊退距離。皆為猜測
export const HURT = { stun:.35, grace:.8, push:1.1, light:.3 };   // light：輕擊只扣 HP，不打斷出招，之後這麼多秒不再受傷
export const LOCK = { far:16, lose:24, next:12, turn:5.5 };   // 鎖定：可鎖多遠、多遠才放開、擊倒後在多遠內換下一個、鏡頭轉過去的快慢。猜測
export const BUFFER = .2;   // 收招剩餘這麼多秒內按鍵會記住。猜測
export const DODGE_BUFFER = .25;   // 閃避同樣會記住，時間蓋過普通斬的起手和有效（0.22 秒）。猜測
export const CALM = 6;      // 多久沒有交手才算脫戰，秒。猜測

export { FOES } from './combat-foes.js?v=13';

// ================ 動作：片段名稱、出招的時間對應、踏前 ================
// 名稱即 hero-moves.bin 的片段名。walk 可邊走邊做（只動上身），turn 為動作期間仍可轉向，swap 為劍換手的時刻（佔全長），
// stay 沒有長度、由規則決定何時完結，once 為只播一次、停在最後一格，lie 為躺下（身體跟地面傾斜），run 為播完後由持劍奔跑接上，
// top 為只動上身，loose 為播到全長多少後一開步便放手
export const ACTS = {
  draw:{ walk:1, top:1, turn:1, swap:.31 }, sheath:{ walk:1, top:1, turn:1, swap:.643 }, slash:{}, slash2:{}, slash3:{}, slash4:{}, rest1:{ turn:1 }, rest2:{ turn:1 }, rest3:{ turn:1 }, rest4:{ turn:1 }, skill:{},
  dodge:{ run:1 }, dodge_back:{}, brace:{ loose:.4 }, flinch:{ loose:.78 }, hurt:{ loose:.44 }, fall:{ lie:1, stay:1, once:1 }, sweep:{}, arc:{}, leap:{}, wake:{ lie:1, loose:.9 }, land:{ walk:1 }, drink:{ walk:1, top:1, turn:1 }, give:{ walk:1, top:1, turn:1 }, talk:{ stay:1, walk:1, turn:1 },
};
export const OUT = .13;   // 每個動作完結時淡出的秒數
// 步態：每秒速度、每兩步的距離、片段相位的偏移（令左腳貼地的中點在 0.5）。換走跑片段時一併重量
// scale 為腳前後擺幅的倍數，令着地的腳後退的速度等於前進的速度
export const GAITS = [{ v:0, clip:'g_walk', far:1.1, shift:-.23, scale:.82 }, { v:1.6, clip:'g_walk', far:1.4, shift:-.23, scale:1.04 }, { v:4.6, clip:'g_run', far:3.1, shift:-.385, scale:.62 }, { v:8.4, clip:'g_sprint', far:4.7, shift:-.38, scale:.84 }, { v:10.8, clip:'g_sprint', far:5.5, shift:-.38, scale:.98 }];
// 持劍快跑的片段：由每秒 from 至 full 公尺漸入。after 為閃避播完後接上的步態相位
export const ARMED = { clip:'run_armed', shift:-.35, from:3.2, full:4.8, after:.0625 };

export const LINKS = ['slash', 'slash2', 'slash3', 'slash4'], RESTS = ['rest1', 'rest2', 'rest3', 'rest4'];   // 四連斬的動作，和每刀之後沒有接招時回到架式的動作
export const SKILLS = { slant:'skill', sweep:'sweep', arc:'arc', leap:'leap' };              // 劍技用的動作
// 劍技片段的時間表：[規則的秒數, 片段的秒數]，中間按比例。規則全長 0.7 秒，片段 0.94 秒。四連斬的片段本來就按 links 的時間製作，不用對應。
// 斜斬：0.055 至 0.135 秒舉劍停住，0.22 秒劍尖掃過正前方，即規則命中的一刻
export const CUTS = { skill:[[0, 0], [.055, .13], [.135, .33], [.22, .43], [.36, .58], [.7, .94]],
  // 新三招按規格的時間製作。收招 0.33 和 0.23 秒低於共用規則的硬直下限，同樣提高到 0.4 秒，尾段放慢少許
  sweep:[[0, 0], [.366, .366], [.766, .7]], arc:[[0, 0], [.5, .5], [.933, .93]], leap:[[0, 0], [.417, .417], [.817, .65]] };
// 動作的秒數和淡入
export const PLAYS = { draw:{ long:.42, rise:.04 }, sheath:{ long:.56 }, flinch:{ long:.46, rise:.03 }, hurt:{ long:.82, rise:.03 }, wake:{ long:1.45, rise:.01 }, swing:{ rise:.03 }, dodge:{ rise:.03 }, rest:{ rise:.03 } };
export const CHAIN = { link:.4 };                     // 上一刀收招後多久內仍算連斬，秒
export const QUIET = 6;                               // 最後一隻野豬罷手、又沒有出招後多久自動收劍，秒。猜測
// 看準的閃避：開始閃避後 late 秒內本來會被撞中，或野豬在 soon 秒內會撞到。野豬慢下來 long 秒，速度乘 rate。玩家不受影響。猜測，試驗性質
export const PERFECT = { late:.2, soon:.38, long:.3, rate:.22 };
export const HOLD = { keep:.3, draw:.16, after:.05 };  // 太早按下的招式保留多久；拔劍後多久才可出招；可出招後再等多久才放棄。秒
// 出招時踏前到離野豬中線 close 公尺。四連斬照片段的步幅走，野豬近時縮短，遠時最多放大到 most 倍。
// 劍技同樣照片段的步幅。劍尖約伸到身前 1.2 公尺
export const LUNGE = { close:1.25, most:1.25 };
export const GLIDE = { v:6, rate:14, stop:22 };       // 閃避完結後的餘速（公尺／秒）和減慢的快慢：仍按着方向、已放開
export const AIM = { far:3.1, wide:1.15, turn:26, fall:16 };   // 自動面向多遠、多闊（弧度）內的野豬；出招和倒下時轉身的快慢
export const SLIDE = { far:.5, rate:7 };              // 倒下時向後滑多遠（公尺）和多快停下

// ================ 手感：頓幀、鏡頭 ================
// 頓幀，單位 1/60 秒。hits 依次為連斬第一至四刀和劍技，kill 為擊倒時多停的格數。猜測，未經真人試玩
export const STOPS = { hits:[2, 3, 4, 7, 7], kill:3, most:10 };
export const CALMER = .5;                             // 系統要求減少動態時，頓幀乘上此數
// 鏡頭震動。trauma 為每次加多少（0 至 1，實際幅度為平方），punch 為視角收縮度數，buzz 為手機震動的種類
export const SHAKES = { hit:{ trauma:.12, punch:0, buzz:'hit' }, third:{ trauma:.2, punch:.8, buzz:'hit' }, last:{ trauma:.34, punch:3, buzz:'crit' }, heavy:{ trauma:.34, punch:3, buzz:'crit' }, kill:{ trauma:.36, punch:4, buzz:'crit' }, hurt:{ trauma:.55, punch:0, buzz:'hurt' } };
export const SHAKE_LIMITS = { move:.09, roll:.022, decay:1.5 };   // trauma 為 1 時的位移（公尺）和側傾（弧度），每秒減少多少
// 命中時把野豬推開：[由正前方向左多少弧度, 多少公尺]，依各刀的去向
export const KNOCK = { slash:[[.45, .28], [-.5, .28], [.15, .45], [-.4, .95]], slant:[.1, .8], sweep:[-.35, 1.1], arc:[0, .35], leap:[0, 1.2] };
export const PUNCH = { most:4.5, back:11 };           // 視角最多收窄多少度，每秒回復多少度
export const KICKS = [.035, .045, .07, .12, .13];     // 命中時鏡頭順着刀路推多少公尺，次序同 STOPS.hits
// 拔劍後的鏡頭：至少多遠、升高、右移（公尺），和改變的快慢。人在左下，野豬在中間。
// lag 為支點跟上身體的快慢，slack 為最多落後多少公尺；look 為鏡頭向左轉多少弧度，令野豬靠近畫面中間；
// pull 為向野豬多轉的比例，most 為上限（弧度），turn 為轉動的快慢。玩家的方向不變，所以不會搶走滑鼠
export const BATTLE_VIEW = { far:4.25, up:.7, side:1.4, rate:3.5, lag:9, slack:.7, look:.15, pull:.3, most:.2, turn:2.6 };
export const FALL_VIEW = { pitch:-.5, rate:3.5 };     // 倒下時鏡頭俯視的角度（弧度）和快慢
