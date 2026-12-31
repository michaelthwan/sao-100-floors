// 北之洞窟的走向和斷面。模型和碰撞共用。
import { MOUTH, smooth, noise } from '../../shared/terrain/cliffs-plan.js';

const { min, max, abs, sin, PI, exp } = Math;
export const NICHE = { z:-322, side:1, deep:9 }, HALL = -292;

export function tunnel(P) {
  // z 處的中心、兩側半寬（人的高度）、拱頂高度、地面
  function at(z) {
    const inside = smooth(0, 16, min(MOUTH.south - z, z - MOUTH.north)), hall = exp(-(((z - HALL) / 22) ** 2)), x = P.caveX(z), rough = s => 2.6 * (noise(z / 9 + s * 11, 4.4) - .5) * inside;
    return { x, hall, inside, y:P.ground(x, z), west:MOUTH.half + .15 + inside * (-.6 + 10 * hall) + rough(1), east:MOUTH.half + .15 + inside * (-.6 + 7 * hall) + rough(2), niche:NICHE.deep * exp(-(((z - NICHE.z) / 4.6) ** 4)), high:14.7 + inside * (-4.4 + 9 * hall + 2 * (noise(z / 7, 8.8) - .5)) };
  }
  const solids = [];
  for (let z = MOUTH.south - 3; z > MOUTH.north; z -= 3) for (const side of [-1, 1]) {
    const q = at(z), w = (side < 0 ? q.west : q.east + q.niche) - .35;
    solids.push({ kind:'box', x:q.x + side * (w + 7), z, w:14, d:3.3, turn:0, y0:q.y - 2, y1:q.y + q.high + 3 });
  }
  return { at, solids };
}
