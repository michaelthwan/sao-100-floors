// 背景執行緒：建出一間店鋪的一個級數並算好光照，交回可直接使用的陣列。畫面不會因此停頓。
// 收 { url, level, room }；回 { outside, inside, solids, lanterns, ms }。
import { bake } from './fine-bake.js';

export async function make({ url, level, room }) {
  const began = performance.now(), { model } = await import(url), made = model(level, room);
  const sides = [made.outside, made.inside].map(set => set ? [...new Set(Object.values(set))].filter(b => b.idx.length) : []);
  const all = [...new Set(sides.flat())];
  await bake(all.filter(b => !['glass', 'pane', 'glow', 'flame', 'fire'].includes(b.name)), made.lists, { cull:level < 3 });
  // 只交出這一級要用的一側
  return { level, outside:sides[0].filter(b => b.name !== 'pane').map(b => b.pack()), inside:level < 2 ? sides[1].map(b => b.pack()) : [], solids:made.solids, lanterns:made.lists.lanterns, ms:Math.round(performance.now() - began) };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  // 逐件做完才做下一件。id 原樣交回，讓對方認出是哪一件
  let tail = Promise.resolve();
  onmessage = ({ data }) => { tail = tail.then(() => work(data)); };
  const work = async data => {
    try { const out = await make(data), list = [...out.outside, ...out.inside].flatMap(b => Object.values(b).filter(v => v.buffer).map(v => v.buffer)); postMessage({ ...out, id:data.id }, list); }
    catch (error) { postMessage({ id:data.id, error:String(error?.stack ?? error) }); }
  };
}
