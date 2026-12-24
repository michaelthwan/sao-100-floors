// 各任務的進度、對話選項、物品交收和獎勵。不含畫面和模型。
// 進度記在共用的 quest-log（floor1_1-quests）；是否已付獎勵另記在遊玩存檔，兩份存檔任何一份寫入失敗都可在下次載入時補回。
import { defineQuests, createQuestLog } from '../../../shared/quest-log/quest-log.js';
import { CAST, HERBS, NEPENTS } from './cast.js?v=1';
import { BELL, POLES, WINDY, DOOR } from './cast-far.js?v=1';
import { firstStop } from './travel-hint.js?v=1';

const KEY = 'floor1_1-quests', FLOOR = 1, REGROW = 240000, SHUT = 20;
const BLOOM = NEPENTS.findIndex(n => n.bloom);
// give：接任務時收到的物品；need：完成時交出的物品；after：要先完成的任務
// find：要在外面取得的物品，at 為各處地點，每處一件；gift：玩家不收酬勞時的另一份獎勵
// place：交收的地點不是人物時使用；later：完成後在任務視窗留下的提示
export const QUESTS = {
  lunch:{ title:'送午餐', from:'mira', to:'ralf', give:'bread_box', need:{ bread_box:1 }, col:60, about:'米菈做好了午餐，但麵包店走不開。把麵包籃送到西北門，交給衛兵拉爾夫。', offer:'和米菈交談' },
  letter:{ title:'給村長的信', from:'ralf', to:'gerrit', give:'letter', need:{ letter:1 }, col:120, about:'拉爾夫有一封信要寄給霍倫卡的村長蓋瑞特。出西北門，沿土路走就到村子。', offer:'和拉爾夫交談', after:'lunch' },
  cure:{ title:'森林的秘藥', from:'wife', to:'wife', need:{ herb:3, ovule:1 }, col:300, item:'anneal_blade', token:'ovule', about:'霍倫卡村屋的孩子發高燒。秘藥要用三株月見草，和一顆開花的小食人花的胚珠。兩樣都在村子西面的樹林。', offer:'到霍倫卡的村屋，和婦人交談' },
  chart:{ title:'老地圖師的舊圖', from:'oswin', to:'ivan', give:'old_chart', need:{ old_chart:1 }, col:180, after:'cure', about:'迷宮塔的門封住了，托爾巴納的探路隊打不開。奧斯溫四十年前畫過那扇門，請你把舊圖帶給書記伊凡。', offer:'回起點之鎮的廣場，和奧斯溫交談' },
  bell:{ title:'湖邊的牛鈴', from:'nora', to:'nora', need:{ cowbell:1 }, token:'cowbell', col:150, item:'seal_bell', gift:{ col:0, bag:{ milk:3 } }, after:'chart', about:'第一枚印由梅達伊的諾拉保管。領頭牛的鈴掉在村子東南面的湖邊，沒有鈴聲，牛群不肯回來。', offer:'到梅達伊，和諾拉交談',
    find:{ item:'cowbell', n:1, at:[BELL], range:2.4, prompt:'拾起牛鈴', goal:'到湖邊找牛鈴', list:'在湖邊找到牛鈴', told:() => '找到領頭牛的鈴' } },
  wind:{ title:'風往哪裡吹', from:'jamila', to:'jamila', need:{ wind_note:3 }, token:'wind_note', col:200, item:'seal_wind', after:'bell', about:'第二枚印由雷傑爾的賈米拉保管。風塔不再送風，她要知道村裡哪一處的風最強，才能把塔口轉過去。', offer:'到雷傑爾，和賈米拉交談',
    find:{ item:'wind_note', n:3, at:POLES.map(p => p.at), range:2.6, prompt:'看布條的風向', goal:'看風桿上的布條', list:'看三支風桿的布條', told:i => `${POLES[i].name}：${POLES[i].note}` } },
  door:{ title:'封住的門', from:'greta', to:null, place:'迷宮塔的門', need:{ seal_bell:1, seal_wind:1 }, col:300, item:'third_plate', after:'wind', about:'兩枚印都齊了。迷宮塔入口大廳的盡頭有一扇封住的門，把印放進門上的凹槽。', offer:'到迷宮塔前的營地，和葛蕾塔交談', later:'第三道鎖還關著。探路隊集合後，帶著銅牌回來。' },
};
const STEPS = { lunch:['deliver'], letter:['deliver'], cure:['herb', 'ovule', 'return'], chart:['deliver'], bell:['find', 'return'], wind:['find', 'return'], door:['open'] };
const DEFS = defineQuests(Object.entries(QUESTS).map(([id, q]) => ({ floor:FLOOR, id, title:q.title, steps:STEPS[id].map(id => ({ id })), reward:{ id:`floor1_1-${id}`, col:q.col, item:q.item } })));
const IDS = Object.keys(QUESTS);

export function createQuests(kit) {
  const { play } = kit, { ITEMS } = play;
  let log, own, shut = 0, late = [], wait = 3;
  // 寫入用同步互斥：localStorage 本身是同步的，這樣接取、領獎和物品交收可在同一刻完成，中途重新載入也不會只做一半
  const makeLog = () => { log = createQuestLog({ quests:DEFS, key:KEY, lock:(name, fn) => Promise.resolve(fn()) }); };
  const load = () => { const kept = play.data('quests') ?? {}; own = { paid:kept.paid ?? {}, picked:kept.picked ?? {}, track:kept.track ?? null, seen:kept.seen ?? {}, pick:kept.pick ?? {} }; };
  const store = () => play.setData('quests', own);
  const state = id => own.paid[id] ? 'done' : log.state(FLOOR, id);
  const going = id => ['active', 'ready'].includes(state(id));
  const tell = id => play.emit('quest', { id, state:state(id) });
  const lacks = id => Object.entries(QUESTS[id].need).filter(([item, n]) => play.count(item) < n);

  // 委託人交來的物品不見了就補回，最多一件
  function supply(id) { const { give } = QUESTS[id]; if (give && going(id) && !play.count(give)) play.add(give); }
  // 這次的獎勵。玩家不收酬勞時改給另一份
  function prize(id) { const q = QUESTS[id], own2 = own.pick[id] === 'gift' && q.gift, bag = { ...(own2 ? own2.bag : {}) }; if (q.item) bag[q.item] = 1; return { col:own2 ? own2.col : q.col, bag }; }
  // 收走物品並付獎勵。每份遊玩存檔只做一次
  function settle(id) {
    if (own.paid[id] || log.state(FLOOR, id) !== 'done') return false;
    const q = QUESTS[id];
    own.paid[id] = 1; store();
    for (const [item, n] of Object.entries(q.need)) { const have = Math.min(n, play.count(item)); if (have) play.remove(item, have); }
    const { col, bag } = prize(id);
    if (col) play.pay(col);
    for (const [item, n] of Object.entries(bag)) play.add(item, n);
    play.setFlag(`quest_${id}`);
    tell(id);
    return true;
  }
  // 藥材齊了就推進步驟。先採到胚珠也可以
  function progress() {
    for (const id of IDS) { const f = QUESTS[id].find; if (f && going(id) && log.next(FLOOR, id)?.id === 'find' && play.count(f.item) >= f.n) { log.advance(FLOOR, id, 'find'); tell(id); } }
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
  function finish(id, words, pick = 'pay') {
    if (own.paid[id]) return ['這件事已經辦好了。'];
    supply(id); progress();
    if (lacks(id).length) return ['東西好像還沒有齊。'];
    own.pick[id] = pick; store();
    log.advance(FLOOR, id, STEPS[id].at(-1));
    log.claim(FLOOR, id);
    if (!settle(id)) return ['（任務紀錄未能保存。物品仍在你的背包裡，請按 J 查看。）'];
    const q = QUESTS[id], got = prize(id), list = [got.col ? `${got.col} 珂爾` : '', ...Object.entries(got.bag).map(([item, n]) => ITEMS[item].name + (n > 1 ? ` ${n}` : ''))].filter(Boolean);
    play.notice(`完成任務：${q.title}　＋${list.join('、')}`);
    return words;
  }
  // 載入時核對兩份存檔
  function mend() {
    for (const id of IDS) {
      if (own.paid[id]) continue;
      if (log.state(FLOOR, id) === 'done') { if (settle(id)) late.push(id); continue; }
      const q = QUESTS[id], token = q.give ?? q.token;
      if (token && log.state(FLOOR, id) === 'unknown' && play.count(token)) log.accept(FLOOR, id);
      supply(id);
      // 已找過的地點和手上的物品對不上時，讓地點可以再取一次
      if (q.find && !play.count(q.find.item)) delete own.seen[id];
    }
    // 門還沒開而印不見了，補回已得到的印
    if (!own.paid.door) for (const id of ['bell', 'wind']) if (own.paid[id] && !play.count(QUESTS[id].item)) play.add(QUESTS[id].item);
    progress();
  }
  load(); makeLog(); mend();
  play.on('bag', progress);
  play.on('slept', () => { own.picked = {}; store(); });   // 睡一晚後，月見草全部長回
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

  // ---- 城外的任務
  play.topic('oswin', () => open('chart') ? [{ label:'你畫過迷宮塔嗎？', run() {
    accept('chart');
    return ['畫過，四十年前。塔門上有三個圓凹槽，我把它們也畫了下來。', '聽說門封住了，托爾巴納的探路隊正在發愁。這張圖他們用得著。', '我的腿走不了那麼遠。請你出北門，穿過山谷，把圖交給書記伊凡。'];
  } }] : going('chart') ? [{ label:'托爾巴納怎麼走？', run:() => ['出北門，沿大路一直走。過了山谷再往東北，看見六座風車就到了。', '累了就先去旅館睡一晚，早上出發最好。'] }] : []);
  play.topic('ivan', () => going('chart') ? [{ label:'奧斯溫託我送圖來', run:() => finish('chart', ['真的是那扇門！三個凹槽，旁邊還有小字。我看看……', '「牛鈴守第一道，風塔守第二道。」是梅達伊和雷傑爾！兩村各保管一枚印。', '我們的人都在塔那邊走不開。你能先去梅達伊，找牧場主人諾拉嗎？']) }]
    : ['bell', 'wind', 'door'].some(id => open(id) || going(id)) ? [{ label:'兩枚印在哪裡？', run:() => ['第一枚在梅達伊，問諾拉。第二枚在雷傑爾，問賈米拉。', '齊了就去迷宮塔前的營地，葛蕾塔會帶你認路。'] }]
    : state('door') === 'done' ? [{ label:'第三道鎖怎麼辦？', run:() => ['門後有什麼，沒有人知道，一個人進去太危險。', '我在召集隊伍。人齊了就出發，你那塊銅牌要收好。'] }] : []);
  play.topic('nora', () => open('bell') ? [{ label:'探路隊想借牛鈴印', run() {
    accept('bell');
    return ['可以借，不過你先幫我一個忙。', '領頭牛的鈴掉在湖邊了。沒有鈴聲，牛群就不肯跟著走。', '出村往東南走就到湖。鈴是黃銅的，會反光。'];
  } }] : going('bell') ? lacks('bell').length ? [{ label:'鈴掉在哪裡？', run:() => ['村子東南面的湖邊，草和水交界的地方。', '牠們喝水時最愛甩頭，一定是那時掉的。'] }]
    : [{ label:'鈴找到了，酬勞我收下', run:() => finish('bell', ['就是它！聽這聲音，牛都抬頭了。', '酬勞拿好，牛鈴印也交給你。下一枚在雷傑爾，路很遠，往西南走。']) },
      { label:'鈴找到了，酬勞留給牛買鹽', run:() => finish('bell', ['你這個人！……好，那我替牠們謝謝你。', '空手走可不行，帶三瓶牛奶。牛鈴印也交給你。下一枚在雷傑爾，路很遠，往西南走。'], 'gift') }] : []);
  play.topic('jamila', () => open('wind') ? [{ label:'探路隊想借風塔印', run() {
    accept('wind');
    return ['印就壓在風塔的轉盤底下。塔口轉對方向，才拿得出來。', '我在村裡立了三支風桿。你去看布條，告訴我哪一處的風最強。', '一處在村門旁，一處在西面羊圈旁，一處在北面屋後。'];
  } }] : going('wind') ? lacks('wind').length ? [{ label:'風桿在哪裡？', run:() => [`村門旁、西面羊圈旁、北面屋後。你看了 ${play.count('wind_note')} 處。`, '布條拉得越直，風就越強。'] }]
    : POLES.map((p, i) => ({ label:`${p.name}的風最強`, run:() => i === WINDY ? finish('wind', ['北面？難怪，新屋把舊風口擋住了。來，幫我推一把。', '……轉過去了！你聽，風進塔了。風塔印在這裡，拿去吧。', '迷宮塔前有個營地，守營的葛蕾塔會告訴你門在哪裡。'])
      : [`${p.name}？我剛從那裡過來，${i ? '布條只是飄了一下' : '連頭巾都沒動'}。`, '再想想，你看到的布條，哪一條拉得最直？'] })) : []);
  play.topic('greta', () => open('door') ? [{ label:'我帶來了兩枚印', run() {
    accept('door');
    return ['……真的是。我守了三年，第一次看見它們放在一起。', '上台階，走進大廳，一直走到盡頭。門就在那裡，把印放進凹槽。', '裡面很安靜，不用怕。要是門開了，先別進去，回來叫我。'];
  } }] : going('door') ? [{ label:'門在哪裡？', run:() => ['身後那道大台階，上去直走，走到盡頭就是。'] }]
    : state('door') === 'done' ? [{ label:'門只開了兩道鎖', run:() => ['夠了。剩下那道，本來就不是一個人該開的。', '伊凡在托爾巴納召集隊伍。人齊了，你帶著銅牌回來，我們一起開門。'] }] : []);
  // 要在外面找的物品，每處只取一次
  for (const id of IDS) {
    const f = QUESTS[id].find; if (!f) continue;
    const can = i => going(id) && play.count(f.item) < f.n && !own.seen[id]?.[i];
    f.at.forEach(([x, z], i) => play.target({ id:`${id}-${i}`, x, z, range:f.range, prompt:f.prompt, available:() => can(i), use() {
      if (!can(i)) return;
      own.seen[id] = { ...own.seen[id], [i]:1 };
      if (!play.add(f.item)) return;
      store(); play.emit('gathered', { id:f.item, at:i });
      play.notice(f.told(i) + (f.n > 1 ? `（${play.count(f.item)}／${f.n}）` : ''));
    } }));
  }
  // 封住的門。畫面由 quest-ui.js 顯示：傳回台詞和選項
  function door(step = 'look') {
    const seals = going('door') && !lacks('door').length, done = state('door') === 'done';
    if (step === 'place' && seals) return { lines:finish('door', ['牛鈴印和風塔印嵌進凹槽，亮了起來。門後傳來兩聲沉重的鎖響。', '第三個凹槽沒有動靜。旁邊的暗格彈開，裡面有一袋珂爾和一塊銅牌。', '銅牌上刻著：「人齊，門開。」第三道鎖，要等探路隊集合後才能打開。']), picks:[] };
    if (step === 'read') return { lines:['三個凹槽旁各有一行小字：「牛鈴守第一道」「風塔守第二道」「同伴守第三道」。'], picks:seals ? ['place'] : [] };
    if (done) return { lines:['兩枚印還亮著，第三個凹槽是暗的。', '探路隊集合後，再帶著銅牌回來。'], picks:[] };
    if (seals) return { lines:['門上有三個圓凹槽。其中兩個的大小，和你手上的印剛好吻合。'], picks:['place', 'read'] };
    return { lines:['門封得很緊，推不動。門上有三個圓凹槽，都是空的。'], picks:['read'] };
  }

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
  const spot = ([x, z], lift) => { goal.x = x; goal.z = z; goal.lift = lift; };
  const person = who => { const c = CAST[who]; goal.x = c.at[0]; goal.z = c.at[1]; goal.lift = 2.5; };
  const open = id => state(id) === 'unknown' && (!QUESTS[id].after || state(QUESTS[id].after) === 'done');
  // 依指定任務填寫 goal；沒有目標時傳回 null
  function aim(id, from) {
    const q = QUESTS[id];
    goal.id = id; goal.title = q.title;
    if (open(id)) { person(q.from); goal.title = '有人需要幫忙'; goal.text = q.offer; return goal; }
    if (!going(id)) return null;
    if (q.find && play.count(q.find.item) < q.find.n) {
      const left = q.find.at.filter((_, i) => !own.seen[id]?.[i]), near = (left.length ? left : q.find.at).reduce((a, b) => Math.hypot(b[0] - from.x, b[1] - from.z) < Math.hypot(a[0] - from.x, a[1] - from.z) ? b : a);
      spot(near, q.find.n > 1 ? 3 : 1); goal.text = q.find.goal + (q.find.n > 1 ? ` ${play.count(q.find.item)}／${q.find.n}` : ''); return goal;
    }
    if (q.find) { person(q.to); goal.text = `回去找${CAST[q.to].name}`; return goal; }
    if (id === 'door') { spot(DOOR.at, DOOR.y - 3 + 2.6); goal.text = '把兩枚印放進大廳盡頭的門'; return goal; }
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
    door,
    // 目標在牆或地壘另一邊時，先指向要經過的門或山口
    goal(from) {
      const id = tracked(), g = id ? aim(id, from) : null, stop = g && firstStop(from, g);
      if (stop) { g.text += `（先到${stop[0]}）`; g.x = stop[1]; g.z = stop[2]; g.lift = 5; }
      return g;
    },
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
