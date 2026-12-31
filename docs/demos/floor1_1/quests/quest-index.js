// 資料的唯讀查詢。工具和遊戲共用，不讀寫儲存空間。
(() => {
const book = globalThis.floor1QuestBook, { main, side, PLACES, CAST, ITEMS } = book;
const list = [...main.map(q => ({ ...q, line:'主線' })), ...side];
const quests = Object.fromEntries(list.map(q => [q.id, q]));
const choices = q => q.steps.flatMap(s => s.choices ?? []);
const variants = step => step.routes ? Object.values(step.routes) : [step];
const resolve = (step, pick) => step?.routes?.[pick] ?? step;
const locate = step => step.who ? CAST[step.who] : PLACES[step.place];
const area = step => locate(step)?.area;
const stops = q => [{ who:q.from }, ...q.steps.flatMap(variants)];
const allPeople = q => [...new Set([...stops(q), ...q.echoes ?? []].map(s => s.who).filter(Boolean))];
const offer = q => '到'+CAST[q.from].area+'找'+CAST[q.from].name;
const prize = (q, pick) => {
  const alt = choices(q).find(c => c.id === pick)?.reward, bag = { ...q.bag, ...alt?.bag };
  if (q.item) bag[q.item] = 1;
  return { col:alt?.col ?? q.col, xp:q.xp, bag };
};
const rewardText = (q, pick) => {
  const { col, xp, bag } = prize(q, pick);
  return [xp+' 經驗', col ? col+' 珂爾' : '', ...Object.entries(bag).map(([id, n]) => ITEMS[id].name+(n > 1 ? ' ×'+n : ''))].filter(Boolean).join('、');
};
const partOf = h => h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 16.5 ? 'day' : h >= 16.5 && h < 19.5 ? 'dusk' : 'night';
function blocked(q, done, available) {
  if (q.after && !done(q.after)) return '先完成「'+quests[q.after].title+'」';
  if (q.requires && !available(q.requires)) return q.wait;
  return '';
}
Object.assign(book, { list, quests, choices, variants, resolve, locate, area, stops, allPeople, offer, prize, rewardText, partOf, blocked });
})();
