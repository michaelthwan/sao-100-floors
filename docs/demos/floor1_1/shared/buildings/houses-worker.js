// 背景執行緒：不需要 three 的逐點計算
import { survey } from './houses-survey.js';
import { paintGround } from '../villages/horunka-plan.js';
const jobs = { survey, paintGround };
onmessage = ({ data:{ id, name, input } }) => {
  try { const out = jobs[name](input); postMessage({ id, out }, [out.buffer]); } catch (error) { postMessage({ id, error:String(error) }); }
};
