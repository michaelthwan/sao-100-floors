// 花園的碰撞。格式見 walk.js，座標為鎮座標。
const { hypot, atan2, sin, cos, PI, sqrt, abs, max } = Math;

export function gardenSolids({ shore, isles, route, stairs, lamps, benches, oaks, fence, town, DECK, ISLE, aveN, FLARE, poolN, poolS }) {
  const out = [], box = (x, z, w, d, turn, y0, y1) => out.push({ kind:'box', x, z, w, d, turn, y0, y1 }), drum = (x, z, r, y0, y1) => out.push({ kind:'drum', x, z, r, y0, y1 });
  // 沿線的薄牆，長邊在局部 Z
  const wall = (a, b, thick, y0, y1, shift = 0) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz), t = atan2(dx, dz);
    if (l > .05) box((a[0] + b[0]) / 2 + dz / l * shift, (a[1] + b[1]) / 2 - dx / l * shift, thick, l + .1, t, y0, y1);
  };
  const onRoute = (x, z, gap) => route.some((p, i) => {
    if (!i) return false;
    const a = route[i - 1], dx = p[0] - a[0], dz = p[1] - a[1], t = max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    return hypot(x - a[0] - dx * t, z - a[1] - dz * t) < gap;
  });
  // ---- 水不可進入：池邊、島邊和堤道兩側各圍一圈看不見的牆
  const TALL = 3;
  for (let i = 0; i < shore.length; i += 3) {
    const a = shore[i], b = shore[Math.min(i + 3, shore.length)] ?? shore[0], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
    if (onRoute(x, z, 2.2)) for (let k = i; k < i + 3; k++) { const p = shore[k % shore.length], q = shore[(k + 1) % shore.length]; if (!onRoute((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 1.5)) wall(p, q, .6, -2, TALL); }
    else wall(a, b, .6, -2, TALL);
  }
  for (const { x, z, a, b, edge } of isles) {
    const n = a > 15 ? 144 : 96, at = k => { const t = k / n * PI * 2, q = edge(t) * .985; return [x + a * q * cos(t), z + b * q * sin(t)]; };
    // 近堤道處用短牆，其餘四段合一
    const open = (p, q) => onRoute((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 1.35);
    for (let k = 0; k < n; k += 4) {
      const p = at(k), q = at(k + 4);
      if (!onRoute((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 4)) wall(p, q, .5, -2, TALL);
      else for (let j = k; j < k + 4; j++) if (!open(at(j), at(j + 1))) wall(at(j), at(j + 1), .4, -2, TALL);
    }
    // 島面以十八條直板拼成
    const strips = 18;
    for (let k = 0; k < strips; k++) { const u = (k + .5) / strips * 2 - 1, d = 2 * b * sqrt(1 - max(0, abs(u) - 1 / strips) ** 2); box(x + a * u, z, a * 2 / strips + .02, d, 0, -2, ISLE); }
  }
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i], l = hypot(b[0] - a[0], b[1] - a[1]);
    if (i > 1) wall(a, b, 2.4, -2, DECK);
    else {
      // 西岸一段先有上坡
      const t = 2.6 / l, m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], turn = atan2(a[0] - b[0], a[1] - b[1]);
      out.push({ kind:'ramp', x:(a[0] + m[0]) / 2, z:(a[1] + m[1]) / 2, w:2.4, d:2.7, turn, y0:.06, y1:DECK });
      wall(m, b, 2.4, -2, DECK);
    }
    // 在水上的部分才需要側牆
    const n = Math.ceil(l / .6);
    for (const s of [-1, 1]) {
      let from = null;
      for (let k = 0; k <= n; k++) {
        const t = k / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], wet = k < n && isles.every(o => hypot((p[0] - o.x) / o.a, (p[1] - o.z) / o.b) > .82);
        if (wet && !from) from = p;
        if (!wet && from) { wall(from, p, .3, -2, TALL, s * 1.3); from = null; }
      }
    }
  }

  // ---- 別墅：平台、涼廊地台、內牆、柱和樓板
  const [mx, mz] = town.mansion, y = ISLE + .1;
  box(mx - .75, mz, 16.6, 11.5, 0, -1, y);
  box(mx, mz, 13.6, 8.7, 0, y, y + .45);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 2; k++) box(mx, mz + s * (4.78 - k * .36), 5.4, .44, 0, y, y + .15 + k * .15);
    for (let k = 0; k < 8; k++) { const u = (k - 3.5) * 1.72; k % 7 ? drum(mx + u, mz + s * 3.8, .21, y, y + 3.4) : box(mx + Math.sign(u) * 6.23, mz + s * 3.78, .5, .5, 0, y, y + 3.4); }
    for (const q of [-1, 1]) box(mx + q * 3.07, mz + s * 4.66, .34, 1.1, 0, y, y + .5);
  }
  for (let k = 0; k < 2; k++) box(mx - 7.23 + k * .36, mz, .44, 2.6, 0, y, y + .15 + k * .15);
  box(mx, mz, 12.9, 5.4, 0, y, y + 6.5);
  box(mx, mz, 12.9, 8, 0, y + 3.3, y + 8.6);

  // ---- 圍牆、石柱、石級旁的花盆、燈、長椅、樹
  for (const s of [-1, 1]) {
    const line = fence(s);
    for (let i = 1; i < line.length; i++) wall(line[i - 1], line[i], .5, 0, .73);
    box(s * (aveN + .7), poolN + .5, 1.06, 1.06, 0, 0, 2.6); box(s * (FLARE + .8), poolS - .5, 1.06, 1.06, 0, 0, 2.6);
  }
  for (const { x, z, side } of stairs) for (const s of [-1, 1]) box(x + s * 3.68, z - side * .42, .6, 1.6, 0, -1, 1.2);
  for (const [x, z] of lamps) drum(x, z, .2, 0, 3.4);
  for (const [x, z, turn] of benches) box(x, z, 1.8, .62, turn, 0, .5);
  for (const p of oaks) if (p.kind === 'oak' || p.kind === 'cypress') { const k = p.matrix.elements, scale = hypot(k[0], k[2]); drum(p.x, p.z, scale * (p.kind === 'oak' ? .23 : .2), p.y - .1, p.y + 3); }
  return out;
}
