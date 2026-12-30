// 路旁景點的位置。由 layout.json 的道路中線推算；s 為沿路距離，off 為離中線的距離，side 為 1（右）或 -1（左）。
// 其他區可讀 KEEP 避開：[世界 x, 世界 z, 半徑]。
const { hypot, atan2, PI } = Math;

export function route(points) {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = at[at.length - 1];
  // 傳回位置和前進方向。side、off 為向右的偏移；轉角附近用平均方向，免得忽然偏轉
  function point(s) { let i = 1; while (i < at.length - 1 && at[i] < s) i++; const t = (s - at[i - 1]) / (at[i] - at[i - 1]), a = points[i - 1], b = points[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  return {
    total,
    at(s, side = 1, off = 0) {
      const a = point(s - 6), b = point(s + 6), l = hypot(b[0] - a[0], b[1] - a[1]), fx = (b[0] - a[0]) / l, fz = (b[1] - a[1]) / l, p = point(s);
      return { s, x:p[0] - fz * side * off, z:p[1] + fx * side * off, fx, fz, side, off };
    },
  };
}
// 局部 +Z 朝向 (dx, dz) 的 rotation.y；局部 +X 朝向 (dx, dz) 的 rotation.y
export const faceZ = (dx, dz) => atan2(dx, dz);
export const faceX = (dx, dz) => atan2(-dz, dx);
// 正面朝向道路，bias 為再向來路轉多少
export const toRoad = (p, bias = 0) => faceZ(p.fz * p.side, -p.fx * p.side) + bias;

// 西路由西北門到霍倫卡
export const WEST = {
  signs:[{ s:16, side:1, off:4.6 }, { s:188, side:1, off:5 }, { s:384, side:1, off:4.6 }],
  shrine:{ s:112, side:-1, off:7 }, ruins:{ s:150, side:1, off:25 }, rest:{ s:246, side:1, off:6.5 }, lookout:{ s:318, side:1, off:15 }, camp:{ s:312, side:-1, off:14 },
  hay:{ s:68, side:1, off:7 }, broken:{ s:446, side:-1, off:7 }, lanterns:[{ s:216, side:-1, off:4.4 }, { s:418, side:1, off:4.4 }, { s:482, side:-1, off:4.6 }],
  fences:[{ from:36, to:84, side:-1, off:6 }, { from:76, to:98, side:1, off:7 }, { from:258, to:292, side:-1, off:6 }, { from:426, to:472, side:1, off:6 }, { from:456, to:474, side:-1, off:6.5 }],
};
// 主街道由北門到 (22, 43)
export const MAIN = {
  signs:[{ s:22, side:1, off:5.2 }, { s:405, side:1, off:5 }],
  hay:{ s:98, side:-1, off:8 }, rest:{ s:172, side:1, off:7 }, columns:{ s:246, side:-1, off:17 }, lookout:{ s:352, side:1, off:30 },
  lanterns:[{ s:60, side:-1, off:5 }, { s:206, side:-1, off:5 }, { s:300, side:1, off:5 }, { s:388, side:-1, off:5 }],
  fences:[{ from:76, to:122, side:1, off:7 }, { from:104, to:126, side:-1, off:8 }, { from:270, to:318, side:-1, off:7 }, { from:372, to:398, side:1, off:7.5 }],
};
// 遺跡各件的局部位置：[x, z, 半徑]。拱門的朝向由 ruinTurn 決定
export const ruinTurn = t => faceZ(-t.fx * .62 + t.fz * .78, -t.fz * .62 - t.fx * .78);
const RUINS = [[-5, 0, 1.3], [-3, 0, 1.4], [0, .6, 2.4], [3, 0, 1.3], [4.6, 0, 1], [0, 3, 2], [.6, -4.4, 2], [-4.6, -6.2, 1], [4.4, -6.8, 1], [5.4, 6, 1], [-7, 4.3, 1.1], [-5, 3.2, 1.1], [7, -5, 1.2], [7.8, -2.4, 1.2], [8.6, .2, 1.2]];
const COLUMNS = [[-3.4, 0, 1], [.4, -.6, 1], [4, -.2, 1], [-1, 4.5, 1], [1, 5.2, 1.2], [-2, -4.6, 1.1], [.6, -4.6, 1.1], [3, -4.6, 1.1], [.4, 1.6, 1.8]];
// 樹木避開 keep；草只須避開 bare，可長到石塊旁邊
export function bare(plan) { return keep(plan, true); }
export function keep(plan, tight = false) {
  const out = [];
  for (const [name, set] of [['west', WEST], ['main', MAIN]]) {
    const r = route(plan.roads[name]), add = (t, radius) => { const p = r.at(t.s, t.side, t.off); out.push([p.x, p.z, radius]); };
    for (const t of set.signs) add(t, 2); for (const t of set.lanterns) add(t, 1.2);
    for (const [k, radius] of [['shrine', 4], ['ruins', 10], ['lookout', tight ? 3.8 : 6.5], ['camp', 7.5], ['hay', 4], ['broken', 4], ['rest', 4], ['columns', 7]]) {
      if (!set[k]) continue;
      if (!tight || k !== 'ruins' && k !== 'columns') { add(set[k], radius); continue; }
      const t = r.at(set[k].s, set[k].side, set[k].off), a = k === 'ruins' ? ruinTurn(t) : toRoad(t, .5), c = Math.cos(a), n = Math.sin(a);
      for (const [x, z, q] of k === 'ruins' ? RUINS : COLUMNS) out.push([t.x + x * c + z * n, t.z - x * n + z * c, q]);
    }
    for (const f of set.fences) for (let s = f.from; s <= f.to; s += 2.5) add({ s, side:f.side, off:f.off }, .9);
  }
  return out;
}
