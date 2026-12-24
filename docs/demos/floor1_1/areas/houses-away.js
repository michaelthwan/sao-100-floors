// 把 houses-worker.js 的工作交給背景執行緒。開不到執行緒時在主執行緒計算，結果相同
let worker, last = 0;
const waiting = new Map();
const here = async (name, input) => name === 'survey' ? (await import('./houses-survey.js?v=1')).survey(input) : (await import('./horunka-plan.js?v=2')).paintGround(input);
function open() {
  try { worker = new Worker(new URL('./houses-worker.js?v=1', import.meta.url), { type:'module' }); } catch { worker = null; return; }
  worker.onmessage = ({ data }) => { const job = waiting.get(data.id); waiting.delete(data.id); if (data.error) here(job.name, job.input).then(job.ok, job.bad); else job.ok(data.out); if (!waiting.size) { worker.terminate(); worker = undefined; } };
  worker.onerror = () => { worker.terminate(); worker = null; const left = [...waiting.values()]; waiting.clear(); for (const job of left) here(job.name, job.input).then(job.ok, job.bad); };
}
export function away(name, input) {
  if (worker === undefined) open();
  if (!worker) return here(name, input);
  return new Promise((ok, bad) => { const id = ++last; waiting.set(id, { name, input, ok, bad }); worker.postMessage({ id, name, input }); });
}
