// 樓層外緣的形狀。角度 t 由北起順時針；半徑和高度單位為公尺。
import { planWater } from '../../shared/terrain/water-plan.js';

const { sin, cos, PI, hypot, atan2, min, max, floor, abs } = Math;
export const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let h = Math.imul(i + 917, 374761393) ^ Math.imul(j + 131, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
export const noise = (x, y) => { const i = floor(x), j = floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b); return (hash(i, j) * (1 - s) + hash(i + 1, j) * s) * (1 - t) + (hash(i, j + 1) * (1 - s) + hash(i + 1, j + 1) * s) * t; };
export const RAIL = 1487;           // 欄杆和岩石所在的半徑，人走不過去
export const PILLARS = [30, 90, 150, 210, 270, 330].map(d => d * PI / 180), PILLAR_R = 1560;
export const polar = (t, r) => [sin(t) * r, -cos(t) * r];

export function planRim(kit) {
  const water = planWater(kit), end = water.at(water.to), T0 = atan2(end.x, -end.z);
  // 沿外緣的有向距離，河口為 0，順時針為正（河口的東面）
  const arc = t => { let d = t - T0; d -= Math.round(d / (PI * 2)) * PI * 2; return d * 1500; };
  // 看台在河口西側
  const VIEW = { t:T0 + 43 / 1500, y:4.1 };
  // 河道中線在某半徑的角度偏移，河口略為斜切
  const off = (x, z) => { const u = x - end.x, v = z - end.z; return u * -end.fz + v * end.fx; };   // 到河道中線的有向距離
  const ring = (t, size, k) => noise(sin(t) * 1500 / size + 50 + k * 7.3, cos(t) * 1500 / size + 50 + k * 3.1);
  const nearPillar = t => { let d = 9; for (const p of PILLARS) d = min(d, abs(Math.atan2(sin(t - p), cos(t - p)))); return d * 1500; };
  // 岩石外緣的半徑
  const edge = t => { const a = arc(t), wild = 1503.5 + 15 * ring(t, 44, 0) ** 1.6 + 4 * ring(t, 13, 1) + 5 * smooth(.62, .9, ring(t, 90, 2)); return wild + (1503 - wild) * (1 - smooth(24, 66, abs(a))) ; };
  // 欄外岩丘的高度比例
  const crag = t => smooth(.30, .62, ring(t, 58, 3)) * smooth(30, 80, abs(arc(t))) * smooth(30, 48, nearPillar(t));
  const lip = (t, r, f = 1) => { const [x, z] = polar(t, r), c = crag(t), bump = noise(x / 9 + 80, z / 9 + 80), big = noise(x / 23 + 80, z / 23 + 80); return .25 + .5 * bump + c * (1.1 + 3.6 * big * big + 1.2 * bump) * smooth(1487, 1494, r) * f; };
  return { water, end, T0, arc, off, VIEW, edge, crag, lip, ring, nearPillar };
}
