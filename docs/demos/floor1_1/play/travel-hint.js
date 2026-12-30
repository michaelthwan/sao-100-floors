// 目標在城牆或地壘另一邊時，先指向要經過的門或山口，箭頭才不會穿牆。
const TOWN = [-120, 960], WALL = 500, RIDGE = -300;
const GATES = [['北門', -120, 420], ['西北門', -481, 559], ['東北門', 268, 585]];
const PASSES = [['北之洞窟', -690, RIDGE], ['山谷', 90, RIDGE], ['遺跡群', 930, RIDGE]];
const far = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz), within = (x, z) => far(x, z, ...TOWN) < WALL;
const over = (ax, az, bx, bz) => (az < RIDGE) !== (bz < RIDGE);
// 由一點經山口到另一點的最短路程和山口
function pass(ax, az, bx, bz) {
  if (!over(ax, az, bx, bz)) return [far(ax, az, bx, bz), null];
  return PASSES.map(p => [far(ax, az, p[1], p[2]) + far(p[1], p[2], bx, bz), p]).reduce((a, b) => b[0] < a[0] ? b : a);
}
// 傳回 [名稱, x, z]；可以直接去時傳回 null
export function firstStop(from, goal) {
  const a = [from.x, from.z], b = [goal.x, goal.z];
  if (within(...a) !== within(...b)) {
    const long = g => pass(...a, g[1], g[2])[0] + pass(g[1], g[2], ...b)[0], gate = GATES.reduce((p, q) => long(q) < long(p) ? q : p);
    if (!within(...a)) { const p = pass(...a, gate[1], gate[2])[1]; if (p) return p; if (far(...a, gate[1], gate[2]) < 45) return null; }
    return gate;
  }
  return pass(...a, ...b)[1];
}
