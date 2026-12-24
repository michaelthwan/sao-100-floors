// 在背景計算地形小塊，畫面不會停頓。
import { createTerrain } from '../terrain.js?v=4';
import { buildPair } from './terrain-tile.js?v=1';
let T;
onmessage = ({ data }) => {
  if (data.plan) { T = createTerrain(data.plan); return; }
  for (const { key, x, z, near, rocks } of data.jobs) {
    const made = buildPair(T, x, z, near, rocks);
    postMessage({ key, near, made }, made.flatMap(m => [m.pos.buffer, m.nor.buffer, m.stone.buffer, m.index.buffer]));
  }
};
