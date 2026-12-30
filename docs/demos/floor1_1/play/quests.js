// 任務引擎：讀取 quest-story.js 和 quest-side.js 的資料，管理進度、對話選項、物品交收和獎勵。不含任何一個任務的專用內容。
// 進度記在共用的 quest-log（floor1_1-quests）；是否已付獎勵另記在遊玩存檔，兩份存檔任何一份寫入失敗都可在下次載入時補回。
// 新增任務：只改資料，再執行 node --test tests/quests.test.mjs。資料格式見 play/QUESTS.md。
import { defineQuests, createQuestLog } from '../../../shared/quest-log/quest-log.js';
import './quest-world.js?v=3';
import './quest-story.js?v=4';
import './quest-side.js?v=2';
import './quest-index.js?v=1';
import { firstStop } from './travel-hint.js?v=1';

const BOOK = globalThis.floor1QuestBook, { CAST, ITEMS, PLACES, HERBS, NEPENTS, choices, resolve, rewardText, blocked } = BOOK;
const KEY = 'floor1_1-quests', FLOOR = 1, REGROW = 240000, SHUT = 20, HURRY = 3.5;   // 慢行 1.6、跑步 6.5 公尺／秒
const BLOOM = NEPENTS.findIndex(n => n.bloom), GET = ['gather', 'find', 'hunt'];
export const QUESTS = BOOK.quests;
const IDS = BOOK.list.map(q => q.id);
const DEFS = defineQuests(BOOK.list.map(q => ({ floor:FLOOR, id:q.id, title:q.title, steps:q.steps.map(s => ({ id:s.id })), reward:{ id:`floor1_1-${q.id}`, col:q.col, item:q.item } })));

export function createQuests(kit) {
  const { play } = kit;
  let log, own, shut = 0, late = [], wait = 3;
  // 寫入用同步互斥：localStorage 本身是同步的，這樣接取、領獎和物品交收可在同一刻完成，中途重新載入也不會只做一半
  const makeLog = () => { log = createQuestLog({ quests:DEFS, key:KEY, lock:(name, fn) => Promise.resolve(fn()) }); };
  const load = () => { const kept = play.data('quests') ?? {}; own = { ...kept, paid:kept.paid ?? {}, picked:kept.picked ?? {}, track:kept.track ?? null, seen:kept.seen ?? {}, pick:kept.pick ?? {}, xp:kept.xp ?? {} }; };
  const store = () => play.setData('quests', own);
  const state = id => own.paid[id] ? 'done' : log.state(FLOOR, id);
  const going = id => ['active', 'ready'].includes(state(id)), done = id => state(id) === 'done';
  const tell = id => play.emit('quest', { id, state:state(id) });
  const goalOf = step => PLACES[step.place], short = step => play.count(goalOf(step).item) < step.n;
  const lacks = id => Object.entries(QUESTS[id].need ?? {}).filter(([item, n]) => play.count(item) < n);

  // ---- 這次遊玩有沒有任務要用的東西：迷宮內部、狼、會攻擊的食人花。見過一次便記住
  const caps = {};
  function survey() {
    const seen = {}, A = kit.areas ?? {};
    if (A.labyrinth?.gateY !== undefined) seen.maze = true;
    for (const { kind, foe } of A.beasts?.foes ?? []) if (foe) seen[kind] = true;
    for (const kind of A.labyrinth?.kinds ?? []) seen[kind] = true;
    const fresh = Object.keys(seen).filter(k => !caps[k]); if (!fresh.length) return;
    fresh.forEach(k => { caps[k] = true; }); play.setData('questFeatures', { ...caps });
  }
  const open = id => state(id) === 'unknown' && !blocked(QUESTS[id], done, cap => !!caps[cap]);

  // ---- 目前的步驟。拿到手的東西又不見了，就退回取得它的那一步
  function current(id) {
    if (!going(id)) return null;
    const q = QUESTS[id], next = log.next(FLOOR, id), at = next ? q.steps.findIndex(s => s.id === next.id) : q.steps.length - 1;
    const lost = q.steps.slice(0, at).find(s => GET.includes(s.type) && short(s) && q.need?.[goalOf(s).item]);
    return resolve(lost ?? q.steps[at], own.pick[id]) && { ...(lost ?? q.steps[at]), ...resolve(lost ?? q.steps[at], own.pick[id]), lost:!!lost };
  }
  const passed = id => { const q = QUESTS[id], next = log.next(FLOOR, id); return next ? q.steps.slice(0, q.steps.findIndex(s => s.id === next.id)) : q.steps; };
  // 委託人交來的物品：give 為接任務時收到，步驟的 gain 為途中收到，take 為途中交出。不見了就補回，各最多一件
  function held(id) {
    const q = QUESTS[id], list = new Set(q.give ? [q.give] : []);
    for (const s of passed(id)) { if (s.take) list.delete(s.take); if (s.gain) list.add(s.gain); }
    return list;
  }
  function supply(id) { if (going(id)) for (const item of held(id)) if (!play.count(item)) play.add(item); }
  function grant(id) { if (own.xp[id]) return; own.xp[id] = 1; store(); play.setData('xp', (play.data('xp') ?? 0) + QUESTS[id].xp); play.emit('xp', {}); }
  // 收走物品並付獎勵。每份遊玩存檔只做一次
  function settle(id) {
    if (own.paid[id] || log.state(FLOOR, id) !== 'done') return false;
    const q = QUESTS[id];
    own.paid[id] = 1; store();
    for (const [item, n] of Object.entries(q.need ?? {})) { const have = Math.min(n, play.count(item)); if (have) play.remove(item, have); }
    const { col, bag } = BOOK.prize(q, own.pick[id]);
    if (col) play.pay(col);
    for (const [item, n] of Object.entries(bag)) play.add(item, n);
    grant(id); play.setFlag(`quest_${id}`);
    tell(id);
    return true;
  }
  // 物品齊了就推進步驟。順序在後的東西也可以先拿
  function progress() {
    for (const id of IDS) {
      let moved = false;
      for (let s; going(id) && (s = log.next(FLOOR, id)); moved = true) {
        const step = QUESTS[id].steps.find(t => t.id === s.id);
        if (!GET.includes(step.type) || short(step)) break;
        log.advance(FLOOR, id, step.id);
        if (log.next(FLOOR, id)?.id === step.id) break;
      }
      if (moved) tell(id);
    }
  }
  function accept(id) {
    if (state(id) !== 'unknown') return;
    log.accept(FLOOR, id);
    supply(id);
    own.track = id; store();
    progress(); tell(id);
    play.notice(`接下任務：${QUESTS[id].title}`);
  }
  // 做完一步。最後一步要確定紀錄寫好，才收走物品和付獎勵
  function pass(id, step, words) {
    if (own.paid[id]) return ['這件事已經辦好了。'];
    supply(id); progress();
    const q = QUESTS[id], last = q.steps.at(-1).id === step.id;
    if (last && lacks(id).length) return ['東西好像還沒有齊。'];
    log.advance(FLOOR, id, step.id);
    if (!last) {
      if (step.take && play.count(step.take)) play.remove(step.take);
      supply(id); progress(); store(); tell(id);
      return words;
    }
    log.claim(FLOOR, id);
    if (!settle(id)) return ['（任務紀錄未能保存。物品仍在你的背包裡，請按 J 查看。）'];
    play.notice(`完成任務：${q.title}　＋${rewardText(q, own.pick[id])}`);
    return words;
  }
  function choose(id, step, c) { if (c.retry) return c.lines; own.pick[id] = c.id; store(); return pass(id, step, c.lines); }

  // 載入時核對兩份存檔
  function mend() {
    for (const id of IDS) {
      if (own.paid[id]) { grant(id); continue; }   // 舊存檔做過的任務沒有經驗，補回
      if (log.state(FLOOR, id) === 'done') { if (settle(id)) late.push(id); continue; }
      const q = QUESTS[id], token = q.give ?? q.token;
      if (token && log.state(FLOOR, id) === 'unknown' && play.count(token)) log.accept(FLOOR, id);
      supply(id);
      // 已找過的地點和手上的物品對不上時，讓地點可以再取一次
      const f = q.steps.find(s => s.type === 'find'); if (f && !play.count(goalOf(f).item)) delete own.seen[id];
    }
    // 任務還沒交，要用的印卻不見了：補回已得到的獎勵
    for (const id of IDS) if (!own.paid[id]) for (const item of Object.keys(QUESTS[id].need ?? {})) {
      const from = IDS.find(k => QUESTS[k].item === item);
      if (from && own.paid[from] && !play.count(item)) play.add(item);
    }
    progress();
  }
  load(); makeLog(); mend();
  play.on('bag', progress);
  play.on('slept', () => { own.picked = {}; store(); });   // 睡一晚後，月見草全部長回
  play.on('reset', () => {
    try { localStorage.removeItem(KEY); } catch { /* 儲存被封鎖時沒有紀錄可刪 */ }
    load(); makeLog(); shut = 0; IDS.forEach(tell);
    if (Object.keys(caps).length) play.setData('questFeatures', { ...caps });
  });

  // ---- 對話選項：先交差，再接新的，最後問路
  const count = s => `${Math.min(s.n, play.count(goalOf(s).item))}／${s.n}`;
  function options(who) {
    const give = [], fresh = [], ask = [];
    for (const id of IDS) {
      const q = QUESTS[id];
      if (open(id)) { if (q.from === who) fresh.push({ label:q.label, run() { accept(id); return q.intro; } }); continue; }
      const s = current(id); if (!s) continue;
      const here = s.who === who && !(q.steps.at(-1).id === s.id && lacks(id).length);
      if (here && s.type === 'choose') give.push(...s.choices.map(c => ({ label:c.label, run:() => choose(id, s, c) })));
      else if (here) give.push({ label:s.label, run:() => pass(id, s, s.lines) });
      else if (q.from === who) ask.push({ label:`「${q.title}」要去哪裡？`, done:true, run:() => [q.hint && !s.who ? q.hint : q.hint ?? `${s.text}。`, ...(GET.includes(s.type) ? [`${play.ITEMS[goalOf(s).item].name}，目前 ${count(s)}。`] : [])] });
    }
    return [...give, ...fresh, ...ask];
  }
  for (const who of Object.keys(CAST)) play.topic(who, () => options(who));
  // 完成任務後，人物會提起的事。dialogue.js 先在招呼時說一次，之後放進閒聊
  play.echoes = who => IDS.flatMap(id => done(id) ? (QUESTS[id].echoes ?? []).map((e, i) => ({ ...e, key:`${id}-${i}` })).filter(e => e.who === who && (!e.pick || e.pick === own.pick[id])) : []);

  // ---- 要在外面找的物品，每處只取一次
  for (const id of IDS) for (const s of QUESTS[id].steps) if (s.type === 'find') {
    const P = goalOf(s), can = i => going(id) && play.count(P.item) < s.n && !own.seen[id]?.[i];
    P.at.forEach(([x, z], i) => play.target({ id:`${id}-${i}`, x, z, range:P.range, prompt:P.prompt, available:() => can(i), use() {
      if (!can(i)) return;
      own.seen[id] = { ...own.seen[id], [i]:1 };
      if (!play.add(P.item)) return;
      store(); play.emit('gathered', { id:P.item, at:i });
      play.notice((P.notes?.[i] ?? `找到${play.ITEMS[P.item].name}`) + (s.n > 1 ? `（${play.count(P.item)}／${s.n}）` : ''));
    } }));
  }
  // 封住的門。畫面由 quest-ui.js 顯示：傳回台詞和選項
  function door(at = 'look') {
    const s = current('door'), seals = !!s && !lacks('door').length, T = BOOK.door;
    if (at === 'place' && seals) return { lines:pass('door', s, s.lines), picks:[] };
    if (at === 'read') return { lines:[T.read], picks:seals ? ['place'] : [] };
    if (done('door')) return { lines:[T.done], picks:[] };
    return seals ? { lines:[T.look], picks:['place', 'read'] } : { lines:[T.locked], picks:['read'] };
  }

  // ---- 採集
  const grown = i => { const t = own.picked[i], now = Date.now(); return !t || t > now || now - t >= REGROW; };
  HERBS.forEach(([x, z], i) => play.target({ id:`herb-${i}`, x, z, range:PLACES.herb.range, prompt:PLACES.herb.prompt, available:() => grown(i), use() {
    if (!grown(i) || !play.add('herb')) return;
    own.picked[i] = Date.now(); store();
    play.emit('gathered', { id:'herb', at:i });
    play.notice(`採到月見草（${play.count('herb')}）`);
  } }));
  const wants = () => going('cure') && !play.count('ovule');
  const [bx, bz] = NEPENTS[BLOOM].at;
  play.target({ id:'nepent-ovule', x:bx, z:bz, range:PLACES.bloom.range, prompt:PLACES.bloom.prompt, available:() => wants() && shut <= 0, use() {
    if (!wants() || shut > 0 || !play.add('ovule')) return;
    play.emit('gathered', { id:'ovule', at:BLOOM });
    play.notice('取得小食人花的胚珠');
  } });
  // 在四公尺內跑步，花就合上二十秒。按 C 慢行便不會嚇到它。靴子會同時加快兩者
  let px = 0, pz = 0, hurry = 0, told = false, look = 0;
  function approach(dt) {
    // 載入時補付的任務，等其他區載入後再通知一次，人物才知道已完成
    if (late.length && (wait -= dt) < 0) { late.forEach(tell); late = []; }
    if ((look -= dt) < 0) { look = 1; survey(); }
    reach();
    const p = kit.hero, step = Math.hypot(p.x - px, p.z - pz), far = Math.hypot(p.x - bx, p.z - bz);
    px = p.x; pz = p.z;
    const was = shut; shut = Math.max(0, shut - dt);
    if (was && !shut) play.emit('nepent', { at:BLOOM, open:true });
    if (play.away || !wants()) { hurry = 0; return; }
    if (far < 15 && !told) { told = true; play.notice('小食人花就在前面。按 C 慢慢走過去'); } else if (far > 40) told = false;
    // 瞬移不算奔跑
    hurry = far < 4 && step < 3 && dt > 0 && step / dt > HURRY * (kit.pace ?? 1) ? hurry + dt : 0;
    if (hurry > .1 && !shut) { shut = SHUT; hurry = 0; play.emit('nepent', { at:BLOOM, open:false }); play.notice('花受驚合上了。等 20 秒，再按 C 慢慢走近'); }
  }
  // 走到指定的地方就算完成。瞬移和飛行經過不算
  const inside = (P, p) => P.at.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < P.range) && (P.y === undefined || Math.abs(p.y - P.y) < 2.5);
  function reach() {
    if (play.away || play.panel) return;
    for (const id of IDS) {
      const s = current(id); if (s?.type !== 'reach' || !inside(goalOf(s), kit.hero)) continue;
      play.emit('scene', { id, step:s.id, lines:pass(id, s, s.lines) });
      return;
    }
  }

  // ---- 目前要做的事
  const goal = { id:null, title:'', text:'', x:0, z:0, y:undefined, lift:2.5, on:null };
  const spot = ([x, z], lift, y) => { goal.on = null; goal.soft = false; goal.x = x; goal.z = z; goal.lift = lift; goal.y = y; };
  const near = (list, from) => list.reduce((a, b) => Math.hypot(b[0] - from.x, b[1] - from.z) < Math.hypot(a[0] - from.x, a[1] - from.z) ? b : a);
  // 還有活怪物的地點。城外的區還沒載入時，當作都在
  function field({ kind, at }) {
    const foes = [...kit.areas?.beasts?.foes ?? [], ...kit.areas?.labyrinth?.foes ?? []].filter(a => a.kind === kind && a.foe?.state !== 'dead');
    const live = at.filter(([x, z]) => foes.some(a => a.home && Math.hypot(a.home[0] - x, a.home[1] - z) < 3));
    return live.length ? live : at;
  }
  // 到了狩獵場，直接指向最近的一隻。goal.on 為該隻，標記跟著牠走
  function prey({ kind }, from) {
    let best = null, d = 75;
    for (const a of [...kit.areas?.beasts?.foes ?? [], ...kit.areas?.labyrinth?.foes ?? []]) {
      if (a.kind !== kind || !a.foe || a.foe.state === 'dead' || a.y !== undefined && from.y !== undefined && Math.abs(a.y - from.y) > 6) continue;
      const far = Math.hypot(a.x - from.x, a.z - from.z); if (far < d) { d = far; best = a; }
    }
    return best;
  }
  // 依指定任務填寫 goal；沒有目標時傳回 null
  function aim(id, from) {
    const q = QUESTS[id];
    goal.id = id; goal.title = q.title;
    if (open(id)) { spot(CAST[q.from].at, 2.5); goal.title = '有人需要幫忙'; goal.text = BOOK.offer(q); return goal; }
    const s = current(id); if (!s) return null;
    goal.text = s.text;
    if (s.who) { spot(CAST[s.who].at, 2.5); return goal; }
    const P = goalOf(s);
    if (s.n > 1) goal.text += ` ${count(s)}`;
    if (s.type === 'hunt') { const a = prey(P, from); if (a) { spot([a.x, a.z], 1.2 + (a.size ?? 1) * 1.1, a.y); goal.on = a; } else spot(near(field(P), from), 3); }
    else if (s.type === 'find') { const left = P.at.filter((_, i) => !own.seen[id]?.[i]); spot(near(left.length ? left : P.at, from), P.lift ?? 3); }
    else if (P === PLACES.herb) { const ripe = P.at.filter((_, i) => grown(i)); spot(near(ripe.length ? ripe : P.at, from), P.lift); if (!ripe.length) goal.text += '（等它再長出來）'; }
    else { spot(near(P.at, from), P.lift ?? 2.6, P.y); goal.soft = P === PLACES.bloom; if (goal.soft && shut) goal.text = `花合上了，等 ${Math.ceil(shut)} 秒`; }
    return goal;
  }
  // 追蹤中的任務；沒有就選其他進行中的，再選可以接的。主線排在前面
  const tracked = () => own.track && going(own.track) ? own.track : IDS.find(going) ?? IDS.find(open) ?? null;
  return {
    IDS, state, going, open, aim, tracked, grown, wants, approach, lacks, count, current,
    // 任務視窗用：每一步的文字和是否已做
    steps(id) { const q = QUESTS[id], ok = done(id) ? q.steps : going(id) ? passed(id) : [], now = current(id); return q.steps.map(s => { const r = { ...s, ...resolve(s, own.pick[id]) }, past = ok.includes(s) && !(now?.lost && now.id === s.id); return { id:s.id, text:r.text ?? '依你的選擇前往', done:past, now:now?.id === s.id, count:r.n > 1 ? past ? `${r.n}／${r.n}` : count(r) : '' }; }); },
    picked:id => choices(QUESTS[id]).find(c => c.id === own.pick[id] && c.short)?.short ?? '',
    reward:id => rewardText(QUESTS[id], own.pick[id]),
    bloom:BLOOM, get shut() { return shut; },
    door,
    // 目標在牆或地壘另一邊時，先指向要經過的門或山口
    goal(from) {
      const id = tracked(), g = id ? aim(id, from) : null, stop = g && firstStop(from, g);
      if (stop) { g.text += `（先到${stop[0]}）`; g.x = stop[1]; g.z = stop[2]; g.y = undefined; g.lift = 5; }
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
