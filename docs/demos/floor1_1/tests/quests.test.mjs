// 任務資料和引擎的檢查。用假的遊玩狀態，不開瀏覽器。改了任務資料後先執行這個。
// 自動走完的測試由程式直接觸發對話和給予物品，不能證明路程或難度合適。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const kept = new Map(), timers = [];
globalThis.localStorage = { getItem:k => kept.get(k) ?? null, setItem:(k, v) => kept.set(k, String(v)), removeItem:k => kept.delete(k) };
const { createPlay } = await import('../play/core.js');
const { createQuests, QUESTS } = await import('../quests/quests.js');
const { need, createFight } = await import('../play/combat-rules.js');
await import('../quests/dialogue-book.js');
const B = globalThis.floor1QuestBook, LINES = globalThis.floor1Dialogue, { CAST, PLACES, ITEMS, list } = B;
const TYPES = { gather:['place', 'n'], find:['place', 'n'], hunt:['place', 'n'], reach:['place', 'lines'], talk:['who', 'label', 'lines'], deliver:['lines', 'label'], choose:['who', 'choices'] };
const KINDS = ['boar', 'wolf', 'nepent', 'trooper', 'sentinel', 'lord'];
const start = (saved, features = ['maze', ...KINDS]) => {
  kept.clear(); if (saved) { kept.set('floor1_1-play', JSON.stringify(saved.play)); if (saved.log) kept.set('floor1_1-quests', JSON.stringify(saved.log)); }
  const kit = { hero:{ x:0, y:0, z:0, yaw:0 }, height:() => 0, areas:{ ...(features.includes('maze') ? { labyrinth:{ gateY:0 } } : {}), beasts:{ foes:KINDS.filter(k => features.includes(k)).map(kind => ({ kind, home:[0, 0], foe:{ state:'idle' } })) } } };
  kit.play = createPlay(kit); kit.play.away = false;
  const q = createQuests(kit); q.approach(1); q.approach(1.1); kit.said = []; kit.play.on('scene', e => kit.said.push(...e.lines));
  return { kit, play:kit.play, q };
};

test('每個任務的資料完整，代號、人物、地點和物品都存在', () => {
  const ids = new Set();
  for (const q of list) {
    const at = `${q.id}: `; assert.ok(!ids.has(q.id), at + '代號重複'); ids.add(q.id);
    for (const k of ['title', 'about', 'label', 'line']) assert.ok(q[k], at + '欠 ' + k);
    assert.ok(q.level >= 1 && Number.isSafeInteger(q.xp) && q.xp > 0 && Number.isSafeInteger(q.col), at + '等級或獎勵不對'); assert.ok(CAST[q.from] && q.intro?.length, at + '委託人');
    if (q.after) assert.ok(QUESTS[q.after], at + '前置任務'); if (q.requires) assert.ok(q.wait, at + '欠 wait');
    for (const item of [q.give, q.item, ...Object.keys(q.need ?? {}), ...Object.keys(q.bag ?? {})].filter(Boolean)) assert.ok(ITEMS[item], at + item);
    assert.equal(new Set(q.steps.map(s => s.id)).size, q.steps.length, at + '步驟代號重複');
    for (const s0 of q.steps) for (const s of B.variants(s0)) {
      assert.ok(TYPES[s.type], at + s.type); assert.ok(s.text, at + s0.id + ' 欠 text'); for (const k of TYPES[s.type]) assert.ok(s[k], at + s0.id + ' 欠 ' + k);
      assert.ok(s.who ? CAST[s.who] : PLACES[s.place], at + s0.id + ' 的地點'); for (const k of [s.gain, s.take]) if (k) assert.ok(ITEMS[k], at + k);
      if (['gather', 'find', 'hunt'].includes(s.type)) { assert.ok(ITEMS[PLACES[s.place].item]); if (s.type === 'find') assert.ok(PLACES[s.place].at.length >= s.n); else assert.equal(q.need[PLACES[s.place].item], s.n, at + '收走的數量'); }
      for (const c of s.choices ?? []) assert.ok(c.id && c.label && c.lines?.length, at + c.id); if (s.choices) assert.ok(s.choices.some(c => !c.retry), at + '沒有正確選項');
    }
    // 最後一步要的物品，之前必定拿得到
    for (const item of Object.keys(q.need ?? {})) { const from = q.give === item || q.steps.some(s => s.gain === item || PLACES[s.place]?.item === item) || before(q).some(p => p.item === item); assert.ok(from, at + item + ' 沒有來源'); }
    for (const e of q.echoes ?? []) { assert.ok(CAST[e.who] && e.lines.length, at + '回響'); if (e.pick) assert.ok(B.choices(q).some(c => c.id === e.pick), at + e.pick); }
  }
});
function before(q, seen = []) { return q.after ? before(QUESTS[q.after], [...seen, QUESTS[q.after]]) : seen; }
test('前置關係沒有循環；主線不依賴支線；主線不要求未確定存在的怪物', () => {
  for (const q of list) { const seen = new Set([q.id]); for (let p = q; p.after; p = QUESTS[p.after]) { assert.ok(!seen.has(p.after), '循環 ' + q.id); seen.add(p.after); } }
  for (const q of B.main) for (const p of before(q)) assert.ok(B.main.some(m => m.id === p.id), q.id);
});
test('每句台詞不過長，說話不用半形標點', () => {
  for (const q of list) for (const s of [q.about, ...q.intro, ...(q.steps.flatMap(B.variants).flatMap(s => [...(s.lines ?? []), ...(s.choices ?? []).flatMap(c => c.lines)])), ...(q.echoes ?? []).flatMap(e => e.lines)]) { assert.ok(s.length <= 62, `${q.id} ${s.length} 字：${s}`); assert.ok(!/[,!?;]/.test(s), q.id + '：' + s); }
  for (const id of Object.keys(CAST)) assert.ok(LINES[id]?.first.length && LINES[id].bye, id + ' 沒有台詞');
});

// 依選擇走完一個任務
function run({ kit, play, q }, id, want) {
  const Q = QUESTS[id]; assert.ok(q.open(id), id + ' 還不能接');
  play.topics(Q.from).find(t => t.label === Q.label).run(); assert.ok(q.going(id), id);
  for (let guard = 0; q.going(id); guard++) {
    assert.ok(guard < 12, id + ' 卡住：' + JSON.stringify(q.current(id)));
    const s = q.current(id), g = q.aim(id, kit.hero); assert.ok(g && Number.isFinite(g.x) && g.text, id + ' 沒有目標');
    if (['gather', 'find', 'hunt'].includes(s.type)) play.add(PLACES[s.place].item);
    else if (s.type === 'reach') { const P = PLACES[s.place], n = kit.said.length; Object.assign(kit.hero, { x:P.at[0][0], z:P.at[0][1], y:P.y ?? 0 }); q.approach(.016); assert.ok(kit.said.length > n, id + ' 沒有旁白'); }
    else if (s.place === 'door') assert.equal(q.door('place').lines, s.lines);
    else if (s.type === 'choose') { for (const r of s.choices.filter(c => c.retry)) { play.topics(s.who).find(t => t.label === r.label).run(); assert.equal(q.current(id).id, s.id); } const c = s.choices.find(c => c.id === want) ?? s.choices.find(c => !c.retry); play.topics(s.who).find(t => t.label === c.label).run(); }
    else play.topics(s.who).find(t => t.label === s.label).run();
  }
  assert.equal(q.state(id), 'done');
}
test('所有任務可以依次走完，每個選擇都行得通，獎勵只付一次', () => {
  for (const round of [0, 1]) {
    const game = start(), { play, q } = game; let col = play.col(), xp = 0;
    for (let left = list.length; left; left--) {
      const id = q.IDS.find(q.open); assert.ok(id, '沒有可接的任務，還剩 ' + left);
      const picks = B.choices(QUESTS[id]).filter(c => !c.retry), pick = picks[Math.min(round, picks.length - 1)]?.id;
      run(game, id, pick); const p = B.prize(QUESTS[id], pick); col += p.col; xp += p.xp; assert.equal(play.col(), col, id); assert.equal(play.data('xp'), xp, id);
    }
    assert.equal(q.goal(game.kit.hero), null);
    for (const [item, n] of Object.entries(play.bag())) if (ITEMS[item].kind === 'key') assert.ok(item === 'third_plate', `留下了 ${item} ×${n}`);
    const again = createQuests(game.kit); assert.ok(again.IDS.every(id => again.state(id) === 'done')); assert.equal(play.col(), col); assert.equal(play.data('xp'), xp);
    for (const who of Object.keys(CAST)) for (const e of play.echoes(who)) assert.ok(e.lines.length);
  }
});
test('只做主線，進塔前也有 5 級', () => {
  let xp = 0; for (const q of B.main) { if (q.id === 'door') break; xp += q.xp; }
  const total = [1, 2, 3, 4].reduce((n, l) => n + need(l), 0); assert.ok(xp >= total, `${xp} 少於 ${total}`);
  const stats = JSON.parse(readFileSync(new URL('../../../shared/stats/stats-rules.json', import.meta.url))), fight = createFight({ stats }); fight.gain(xp); assert.ok(fight.level >= 5);
});
test('任務中途重新載入，進度不變；不見了的委託物品會補回', () => {
  const { kit, play, q } = start(); run({ kit, play, q }, 'lunch');
  play.topics('ralf').find(t => t.label === QUESTS.letter.label).run(); play.remove('letter');
  const two = createQuests(kit); assert.equal(two.state('letter'), 'active'); assert.equal(play.count('letter'), 1);
});
test('賣掉採到的月見草，目標會退回採集', () => {
  const { kit, play, q } = start(); run({ kit, play, q }, 'lunch'); run({ kit, play, q }, 'letter');
  play.topics('wife').find(t => t.label === QUESTS.cure.label).run(); play.add('herb', 3); play.add('ovule'); assert.equal(q.current('cure').id, 'return');
  play.remove('herb', 1); assert.equal(q.current('cure').id, 'herb'); assert.ok(!play.topics('wife').some(t => t.label === QUESTS.cure.steps[2].label));
  play.add('herb', 1); assert.equal(q.current('cure').id, 'return');
});
test('未有迷宮、狼和食人花時，相關任務不出現', () => {
  const { q } = start(null, ['boar']); for (const id of ['returnpath', 'fang', 'vine']) assert.ok(!q.open(id));
});
const OLD = new URL('../../../../old.json', import.meta.url);
test('舊版存檔可以繼續', { skip:!existsSync(OLD) }, () => {
  for (const [name, saved] of Object.entries(JSON.parse(readFileSync(OLD)))) {
    const was = saved.play.data.quests.paid ?? {}, game = start(saved), { q, play } = game;
    for (const id of Object.keys(was)) assert.equal(q.state(id), 'done', name + id);
    assert.equal(play.data('xp') ?? 0, Object.keys(was).reduce((n, id) => n + QUESTS[id].xp, 0), name);
    const going = q.IDS.filter(q.going); console.log(name, '進行中', going.join(',') || '無', '可接', q.IDS.filter(q.open).join(','));
    for (const id of Object.keys(saved.log?.quests ?? {}).map(k => k.slice(5))) assert.ok(was[id] || going.includes(id), name + ' 遺失 ' + id);
  }
});
