// 黑鐵宮外殼的碰撞。殿堂內部的柱、碑和地台見 palace-hall.js。
import { side } from '../../shared/buildings/palace-tools.js';

const { sin, cos, PI } = Math;

export function palaceSolids(Z) {
  const list = [], box = (x, z, w, d, turn = 0, y1 = 30, y0 = 0) => list.push({ kind:'box', x, z:Z + z, w, d, turn, y0, y1 });
  const drum = (x, z, r, y1, y0 = 0) => list.push({ kind:'drum', x, z:Z + z, r, y0, y1 });
  // 四角翼樓和喚拜塔為實心
  for (const sx of [1, -1]) for (const sz of [1, -1]) { drum(sx * 33.6, sz * 39.4, 13.4, 40); drum(sx * 56.8, sz * 55.1, 5.7, 80); }
  // 四面的弧牆，逐面圍起，內側留給殿堂
  const lobe = (cx, cz, yaw, ap, n, half, thick, skip = -1) => {
    for (let k = -half; k <= half; k++) {
      if (Math.abs(k) <= skip) continue;
      const a = yaw + k * PI * 2 / n, r = ap + 1 - thick / 2;
      box(cx + r * sin(a), cz + r * cos(a), side(ap + 1, n) + .1, thick, a);
    }
  };
  lobe(0, 34.8, 0, 19.4, 20, 6, 2.7); lobe(0, -34.8, PI, 19.4, 20, 6, 2.7, 1);
  lobe(32.5, 0, PI / 2, 17.3, 18, 5, 2.6); lobe(-32.5, 0, -PI / 2, 17.3, 18, 5, 2.6);
  // 翼樓之間的直牆和扶壁
  for (const s of [1, -1]) for (const q of [1, -1]) {
    box(s * 20.5, q * 44.2, 10, 5.4); box(s * 39.6, q * 22.4, 5.6, 18.5); box(s * 43.5, q * 22.4, 4.2, 3.9);
  }
  // 門廊：門洞淨闊 9.2 公尺
  for (const s of [1, -1]) {
    box(s * 9.2, -54.9, 5.1, 4.8); box(s * 7.9, -52.6, 6.6, 1.1); box(s * 9.65, -58.1, 3.7, 2.6); box(s * 9.7, -62.2, 2, 3.8, 0, 1.83);
  }
  // 平台和台階
  box(0, -58.9, 22, 3.4, 0, 1.2); box(0, -55, 13.4, 5, 0, 1.2);
  list.push({ kind:'ramp', x:0, z:Z - 62.1, w:17.6, d:3.2, turn:PI, y0:0, y1:1.2 });
  return list;
}
