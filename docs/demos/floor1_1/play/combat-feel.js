// 打擊的手感：頓幀、鏡頭震動、視角收縮和手機震動。數字在 combat-data.js。鏡頭的位置和順着刀路的一推在 follow.js。AI 協作，human_reviewed: false。
import { createFeel, browserVibrate } from '../../../shared/feel/feel.js';
import { STOPS, CALMER, SHAKES, SHAKE_LIMITS, PUNCH, KICKS } from './combat-data.js?v=23';

const { max, min } = Math;
export function createImpact() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), feel = createFeel({ vibrate:browserVibrate(), reducedMotion:calm.matches, events:SHAKES, limits:SHAKE_LIMITS, punch:PUNCH }); let freeze = 0, weight = 0;
  calm.addEventListener?.('change', () => feel.setReducedMotion(calm.matches));
  return {
    feel,
    // step 為連斬的第幾刀（0 起）。連斬第四刀和劍技最重，擊倒再多停幾格
    hit(heavy, kill, step = 0) {
      const n = heavy ? 4 : max(0, min(3, step));
      freeze = max(freeze, min(STOPS.most, STOPS.hits[n] + (kill ? STOPS.kill : 0)) / 60 * (calm.matches ? CALMER : 1));
      weight = calm.matches ? 0 : KICKS[n]; feel.emit(kill ? 'kill' : ['hit', 'hit', 'third', 'last', 'heavy'][n]);
    },
    // 最近一次命中時鏡頭要推多少公尺
    get weight() { return weight; },
    hurt() { feel.emit('hurt'); },
    clear() { freeze = 0; },
    // 每幀。frozen 為頓幀中：規則、身體和野豬都停住
    tick(dt) { freeze = max(0, freeze - dt); }, get frozen() { return freeze > 0; },
    shake:(dt, hold) => feel.step(dt, hold),
  };
}
