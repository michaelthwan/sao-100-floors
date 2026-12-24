// 三個任務的進度、對話選項、物品交收和獎勵。不含畫面和模型。
// 進度記在共用的 quest-log（floor1_1-quests）；是否已付獎勵另記在遊玩存檔，兩份存檔任何一份寫入失敗都可在下次載入時補回。
import { defineQuests, createQuestLog } from '../../../shared/quest-log/quest-log.js';
import { CAST, HERBS, NEPENTS } from './cast.js?v=1';

const KEY = 'floor1_1-quests', FLOOR = 1, REGROW = 240000, SHUT = 20;
const BLOOM = NEPENTS.findIndex(n => n.bloom);
// give：接任務時收到的物品；need：完成時交出的物品
export const QUESTS = {
  lunch:{ title:'送午餐', from:'mira', to:'ralf', give:'bread_box', need:{ bread_box:1 }, col:60, about:'米菈做好了午餐，但麵包店走不開。把麵包籃送到西北門，交給衛兵拉爾夫。', offer:'和米菈交談' },
  letter:{ title:'給村長的信', from:'ralf', to:'gerrit', give:'letter', need:{ letter:1 }, col:120, about:'拉爾夫有一封信要寄給霍倫卡的村長蓋瑞特。出西北門，沿土路走就到村子。', offer:'和拉爾夫交談', after:'lunch' },
  cure:{ title:'森林的秘藥', from:'wife', to:'wife', need:{ herb:3, ovule:1 }, col:300, item:'anneal_blade', about:'霍倫卡村屋的孩子發高燒。秘藥要用三株月見草，和一顆開花的小食人花的胚珠。兩樣都在村子西面的樹林。', offer:'到霍倫卡的村屋，和婦人交談' },
};
const STEPS = { lunch:['deliver'], letter:['deliver'], cure:['herb', 'ovule', 'return'] };
const DEFS = defineQuests(Object.entries(QUESTS).map(([id, q]) => ({ floor:FLOOR, id, title:q.title, steps:STEPS[id].map(id => ({ id })), reward:{ id:`floor1_1-${id}`, col:q.col, item:q.item } })));
const IDS = Object.keys(QUESTS);

export function createQuests(kit) {
  const { play } = kit, { ITEMS } = play;
  let log, own, shut = 0, late = [], wait = 3;
  // 寫入用同步互斥：localStorage 本身是同步的，這樣接取、領獎和物品交收可在同一刻完成，中途重新載入也不會只做一半
  const makeLog = () => { log = createQuestLog({ quests:DEFS, key:KEY, lock:(name, fn) => Promise.resolve(fn()) }); };
  const load = () => { const kept = play.data('quests') ?? {}; own = { paid:kept.paid ?? {}, picked:kept.picked ?? {}, track:kept.track ?? null }; };
  const store = () => play.setData('quests', own);
  const state = id => own.paid[id] ? 'done' : log.state(FLOOR, id);
  const going = id => ['active', 'ready'].includes(state(id));
  const tell = id => play.emit('quest', { id, state:state(id) });
  const lacks = id => Object.entries(QUESTS[id].need).filter(([item, n]) => play.count(item) < n);

  // 委託人交來的物品不見了就補回，最多一件
  function supply(id) { const { give } = QUESTS[id]; if (give && going(id) && !play.count(give)) play.add(give); }
  // 收走物品並付獎勵。每份遊玩存檔只做一次
  function settle(id) {
    if (own.paid[id] || log.state(FLOOR, id) !== 'done') return false;
    const q = QUESTS[id];
    own.paid[id] = 1; store();
    for (const [item, n] of Object.entries(q.need)) { const have = Math.min(n, play.count(item)); if (have) play.remove(item, have); }
    play.pay(q.col);
    if (q.item) play.add(q.item);
    play.setFlag(`quest_${id}`);
    tell(id);
    return true;
  }
  // 藥材齊了就推進步驟。先採到胚珠也可以
  function progress() {
    if (!going('cure')) return;
    let moved = false;
    for (const [step, n] of [['herb', 3], ['ovule', 1]]) if (log.next(FLOOR, 'cure')?.id === step && play.count(step) >= n) { log.advance(FLOOR, 'cure', step); moved = true; }
    if (moved) tell('cure');
  }
  function accept(id) {
    if (state(id) !== 'unknown') return;
    log.accept(FLOOR, id);
    supply(id);
    own.track = id; store();
    progress(); tell(id);
    play.notice(`接下任務：${QUESTS[id].title}`);
  }
  // 交收。紀錄確定寫好才收走物品
  function finish(id, words) {
    if (own.paid[id]) return ['這件事已經辦好了。'];
    supply(id); progress();
    if (lacks(id).length) return ['東西好像還沒有齊。'];
    log.advance(FLOOR, id, STEPS[id].at(-1));
    log.claim(FLOOR, id);
    if (!settle(id)) return ['（任務紀錄未能保存。物品仍在你的背包裡，請按 J 查看。）'];
    const q = QUESTS[id];
    play.notice(`完成任務：${q.title}　＋${q.col} 珂爾${q.item ? '、' + ITEMS[q.item].name : ''}`);
    return words;
  }
  // 載入時核對兩份存檔
  function mend() {
    for (const id of IDS) {
      if (own.paid[id]) continue;
      if (log.state(FLOOR, id) === 'done') { if (settle(id)) late.push(id); continue; }
      const token = QUESTS[id].give ?? 'ovule';
      if (log.state(FLOOR, id) === 'unknown' && play.count(token)) log.accept(FLOOR, id);
      supply(id);
    }
    progress();
  }
  load(); makeLog(); mend();
  play.on('bag', progress);
  play.on('reset', () => {
    try { localStorage.removeItem(KEY); } catch { /* 儲存被封鎖時沒有紀錄可刪 */ }
    load(); makeLog(); shut = 0; IDS.forEach(tell);
  });

  // ---- 對話選項
  const needText = () => lacks('cure').map(([item, n]) => `${ITEMS[item].name}${n > 1 ? `還差 ${n - play.count(item)} 株` : '還沒有'}`).join('，');
  play.topic('mira', () => state('lunch') === 'unknown' ? [{ label:'有什麼要幫忙嗎？', run() {
    accept('lunch');
    return ['太好了！拉爾夫今天守西北門，早上又忘了帶午餐。', '這籃麵包剛出爐，請你趁熱送去。沿西北那條街一直走，看到城門就是了。'];
  } }] : going('lunch') ? [{ label:'拉爾夫在哪裡？', run:() => ['在西北門，穿盔甲、一臉肚子餓的那個就是他。', '籃子拿穩一點，別把麵包壓扁了。'] }] : []);
  play.topic('ralf', () => going('lunch') ? [{ label:'米菈託我送午餐來', run:() => finish('lunch', ['麵包籃！我聞到香味，還以為自己餓昏了。', '這點錢你收下。守門的人不欠跑腿的人情。']) }]
    : state('lunch') === 'done' && state('letter') === 'unknown' ? [{ label:'還有別的事要辦嗎？', run() {
      accept('letter');
      return ['有一封信，要交給霍倫卡的村長蓋瑞特。我得守在這裡，走不開。', '出門沿著土路走，過了草原就看到村子。天黑前到比較好。'];
    } }] : going('letter') ? [{ label:'霍倫卡怎麼走？', run:() => ['出這道門，一直沿土路向西北走。', '路旁的野豬不惹人，你別追牠們就好。'] }] : []);
  play.topic('gerrit', () => going('letter') ? [{ label:'拉爾夫託我送信來', run:() => finish('letter', ['從鎮上一路走來？辛苦你了。', '嗯，是城門換班的日子。村裡的牛奶車總算知道哪天出發。', '這是跑腿的酬勞。有空的話，去那邊的村屋看看，那家的孩子病了。']) }] : []);
  play.topic('wife', () => state('cure') === 'unknown' ? [{ label:'鍋裡煮的是什麼？', run() {
    accept('cure');
    return ['只是普通的草藥湯。孩子燒了好幾天，這個不管用。', '秘藥要三株月見草，還要一顆小食人花的胚珠。只有開花的那一株才有。', '那種花很怕吵。請你慢慢走近，一跑它就會合上。'];
  } }] : going('cure') ? lacks('cure').length ? [{ label:'藥材還差哪些？', run:() => [`${needText()}。`, '都在村子西面的樹林裡。月見草會微微發亮，傍晚最好找。'] }]
    : [{ label:'藥材都找齊了', run:() => finish('cure', ['月見草，還有胚珠……真的找到了。', '我馬上下鍋。今晚她可以好好睡一覺了。', '這把劍是我丈夫家傳下來的，收在箱子裡只會生鏽。請你帶走吧。']) }] : []);

  // ---- 採集
  const grown = i => { const t = own.picked[i], now = Date.now(); return !t || t > now || now - t >= REGROW; };
  HERBS.forEach(([x, z], i) => play.target({ id:`herb-${i}`, x, z, range:2.4, prompt:'採月見草', available:() => grown(i), use() {
    if (!grown(i) || !play.add('herb')) return;
    own.picked[i] = Date.now(); store();
    play.emit('gathered', { id:'herb', at:i });
    play.notice(`採到月見草（${play.count('herb')}）`);
  } }));
  const wants = () => going('cure') && !play.count('ovule');
  const [bx, bz] = NEPENTS[BLOOM].at;
  play.target({ id:'nepent-ovule', x:bx, z:bz, range:3.4, prompt:'取下胚珠', available:() => wants() && shut <= 0, use() {
    if (!wants() || shut > 0 || !play.add('ovule')) return;
    play.emit('gathered', { id:'ovule', at:BLOOM });
    play.notice('取得小食人花的胚珠');
  } });
  // 在四公尺內奔跑，花就合上二十秒。走路 4.6、跑步 8.4 公尺／秒，靴子會同時加快兩者
  let px = 0, pz = 0, hurry = 0, told = false;
  function approach(dt, camera) {
    // 載入時補付的任務，等其他區載入後再通知一次，人物才知道已完成
    if (late.length && (wait -= dt) < 0) { late.forEach(tell); late = []; }
    const p = camera.position, step = Math.hypot(p.x - px, p.z - pz), far = Math.hypot(p.x - bx, p.z - bz);
    px = p.x; pz = p.z;
    const was = shut; shut = Math.max(0, shut - dt);
    if (was && !shut) play.emit('nepent', { at:BLOOM, open:true });
    if (play.away || !wants()) { hurry = 0; return; }
    if (far < 15 && !told) { told = true; play.notice('小食人花就在前面。放慢腳步，走過去'); } else if (far > 40) told = false;
    // 瞬移不算奔跑
    hurry = far < 4 && step < 3 && dt > 0 && step / dt > 6.4 * (kit.pace ?? 1) ? hurry + dt : 0;
    if (hurry > .1 && !shut) { shut = SHUT; hurry = 0; play.emit('nepent', { at:BLOOM, open:false }); play.notice('花受驚合上了。等 20 秒，再慢慢走近'); }
  }

  // ---- 目前要做的事
  const goal = { id:null, title:'', text:'', x:0, z:0, lift:2.5 };
  const person = who => { const c = CAST[who]; goal.x = c.at[0]; goal.z = c.at[1]; goal.lift = 2.5; };
  const open = id => state(id) === 'unknown' && (!QUESTS[id].after || state(QUESTS[id].after) === 'done');
  // 依指定任務填寫 goal；沒有目標時傳回 null
  function aim(id, from) {
    const q = QUESTS[id];
    goal.id = id; goal.title = q.title;
    if (open(id)) { person(q.from); goal.title = '有人需要幫忙'; goal.text = q.offer; return goal; }
    if (!going(id)) return null;
    if (id !== 'cure') { person(q.to); goal.text = `把${ITEMS[q.give].name}交給${CAST[q.to].name}`; return goal; }
    if (play.count('herb') < 3) {
      let best = -1, near = 1e9;
      for (const ripe of [true, false]) { if (best < 0) for (let i = 0; i < HERBS.length; i++) { if (ripe && !grown(i)) continue; const d = Math.hypot(HERBS[i][0] - from.x, HERBS[i][1] - from.z); if (d < near) { near = d; best = i; } } }
      goal.x = HERBS[best][0]; goal.z = HERBS[best][1]; goal.lift = 1.2;
      goal.text = `採月見草 ${play.count('herb')}／3` + (grown(best) ? '' : '（等它再長出來）');
    } else if (!play.count('ovule')) {
      goal.x = bx; goal.z = bz; goal.lift = 2.9;
      goal.text = shut ? `花合上了，等 ${Math.ceil(shut)} 秒` : '走近開花的小食人花，取胚珠';
    } else { person('wife'); goal.text = '把藥材交給村屋婦人'; }
    return goal;
  }
  // 追蹤中的任務；沒有就選其他進行中的，再選可以接的
  const tracked = () => own.track && going(own.track) ? own.track : IDS.find(going) ?? IDS.find(open) ?? null;
  return {
    IDS, state, going, open, aim, tracked, grown, wants, approach, lacks,
    bloom:BLOOM, get shut() { return shut; },
    goal(from) { const id = tracked(); return id ? aim(id, from) : null; },
    track(id) { own.track = id; store(); tell(id); },
    get broken() { return log.status === 'unusable'; }, get warning() { return log.warning; },
    // 紀錄損壞時，另存原檔再重新開始。已付的獎勵不會再付
    rebuild() {
      try { const raw = localStorage.getItem(KEY); if (raw !== null) localStorage.setItem(KEY + '.damaged', raw); localStorage.removeItem(KEY); } catch { return false; }
      makeLog(); mend(); IDS.forEach(tell);
      return !log.warning;
    },
  };
}
