// 道路只提供方向。角色仍逐步走、受碰撞和戰鬥限制，不會直接跳到下一點。
// AI 協作，human_reviewed: false。
const { hypot, min, max, ceil } = Math;
// 托爾巴納兩座高台的外緣：中心和半徑。四周是城牆，只能由城門進出
const TOLBANA = [[467, -579, 65, 107], [579, -579, 41, 99]];
// 迷宮塔第一層的範圍（世界座標 x0, x1, z0, z1）和房間中線（塔心座標）。內外只能經封印門相通
const MAZE = [360, 484, -1246, -1025], HEART = [420, -1130];
const HALLS = [[[0, 215], [0, 158], [0, 106], [0, 70], [0, 27], [0, 16], [48, 16], [48, 3], [48, -31], [48, -54], [21, -54], [-7, -54], [-7, -68], [-7, -90]], [[0, 16], [-27, 16], [-51, 16]]];
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z);

// 接上城內三條大街、攤位前的通道、村路和山口。沿路每 18 公尺都可接入。
export function roads(plan, kit) {
  const { TX, TZ, R, terrain:T } = kit, { RIDGE } = T, OPEN = 1.6;
  // 離開道路的成本：開闊地為 1.6 倍，房屋之間 3 倍，越過城牆、地壘或水面的一段 12 倍
  function wild(a, b) {
    const d = dist(a, b), n = max(1, ceil(d / 12)); let sum = 0, was = null;
    for (let i = 0; i <= n; i++) {
      const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, maze = x > MAZE[0] && x < MAZE[1] && z > MAZE[2] && z < MAZE[3], town = maze ? 5 : hypot(x - TX, z - TZ) < R + 6 ? 1 : TOLBANA.findIndex(([u, v, c, e]) => ((x - u) / c) ** 2 + ((z - v) / e) ** 2 < 1) + 3;   // 1 城內，2 野外，3 和 4 托爾巴納，5 迷宮
      let k = town === 1 ? 3 : maze ? 4 : OPEN;
      if (was !== null && was !== town) k = 60;
      else if (town === 2 && (Math.abs(z - RIDGE.z) < RIDGE.half + 4 && [RIDGE.gap, RIDGE.ruins].every(([u, half]) => Math.abs(x - u) > half) || T.wetland(x, z) < 0)) k = 12;
      was = town; sum += k;
    }
    return d * sum / (n + 1);
  }
  const nodes = [], joint = new Map(), { main, west, east, last, raizel } = plan.roads;
  function line(points) {
    let a;
    for (const [x, z] of points) {
      const key = x + ',' + z;
      if (!joint.has(key)) {
        const p = { x, z, edges:[] };
        joint.set(key, p); nodes.push(p);
      }
      const b = joint.get(key);
      if (a) {
        const n = ceil(dist(a, b) / 18);
        let prev = a;
        for (let i = 1; i <= n; i++) {
          const p = i === n ? b : { x:a.x + (x - a.x) * i / n, z:a.z + (z - a.z) * i / n, edges:[] };
          if (p !== b) nodes.push(p);
          prev.edges.push(p); p.edges.push(prev); prev = p;
        }
      }
      a = b;
    }
  }
  const plaza = [-117, 905], bakery = [-150, 903], fork = [-182.1, 891.1];
  line([[-112, 886], plaza, bakery, fork, [-430, 616], [-437, 609], ...west]);
  // 北大街中間是水池花園：由池邊的東、西步道繞過
  const south = [-120, 684], north = [-120, 615];
  line([south, [-179, 684], [-183, 642], [-184, 616], north]);
  line([plaza, [-120, 874], south, [-64.5, 684], [-62, 643.5], [-61, 616], north, ...main, [501, -579], ...last]);
  line([plaza, [-85, 902], [-53.5, 895.3], [234, 616], ...east, [501, -579]]);
  line([west[2], ...raizel]); line([west.at(-1), main[24]]);
  for (const hall of HALLS) line(hall.map(([x, z]) => [HEART[0] + x, HEART[1] + z]));
  // Dijkstra：離開道路的距離計入接駁成本。短程可直接走。
  return (from, goal) => {
    let best = wild(from, goal), tail = null;
    const open = new Set(nodes);
    for (const p of nodes) { p.cost = wild(from, p); p.prev = null; }
    while (open.size) {
      let a = null;
      for (const p of open) if (!a || p.cost < a.cost) a = p;
      if (a.cost >= best) break;
      open.delete(a);
      const total = a.cost + OPEN * dist(a, goal) < best ? a.cost + wild(a, goal) : Infinity;
      if (total < best) { best = total; tail = a; }
      for (const b of a.edges) {
        const d = a.cost + dist(a, b);
        if (d < b.cost) { b.cost = d; b.prev = a; }
      }
    }
    const path = [goal];
    for (; tail; tail = tail.prev) if (dist(tail, goal) > 3 && dist(tail, from) > 2) path.push(tail);
    return path.reverse();
  };
}

// 某點可否走過。不穿過別的房間：同在一室，或目標就在室內時例外
function passer(kit, from, target) {
  const { walk, TX, TZ, terrain:T } = kit, y = walk.feet, at = p => kit.rooms?.at({ x:p.x, y:y + 1, z:p.z }) ?? null, mine = at(from), its = at(target), probe = { x:0, z:0 };
  const site = n => n && ['黑鐵宮', '迷宮塔'].find(a => n.startsWith(a)), sites = [site(mine), site(its)];   // 同一座建築的房間相連
  return (x, z, floor = y) => {
    if (walk.blocked(x - TX, z - TZ, floor)) return false;
    probe.x = x; probe.z = z; const room = at(probe);
    if (room && room !== mine && room !== its && !(site(room) && sites.includes(site(room)))) return false;
    return z > 500 || T.wetland(x, z) > -2 || walk.ground(x - TX, z - TZ, floor) > T.height(x, z) + .15;
  };
}
// 受阻時的尋路：在四周 45 公尺的格上找一條可走的路，傳回轉角。找不到時傳回 null
export function detour(kit, from, path) {
  const { walk, TX, TZ } = kit, CELL = .7, REACH = 45, WIDE = 160;
  let to = path[0], i = 0; while (i + 1 < path.length && dist(from, path[i + 1]) < REACH * .8) to = path[++i];
  const far = dist(from, to), k = min(1, REACH * .8 / far); to = { x:from.x + (to.x - from.x) * k, z:from.z + (to.z - from.z) * k };
  const clear = passer(kit, from, path[i]), heap = [], cost = new Map(), back = new Map(), level = new Map(), closed = new Set();
  const id = (u, v) => (u + WIDE) * 1000 + v + WIDE, spot = n => ({ x:from.x + (Math.floor(n / 1000) - WIDE) * CELL, z:from.z + (n % 1000 - WIDE) * CELL });
  const push = (f, n) => { let a = heap.length; heap.push([f, n]); while (a) { const b = a - 1 >> 1; if (heap[b][0] <= f) break; heap[a] = heap[b]; a = b; heap[a] = [f, n]; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { let a = 0; for (;;) { let b = a * 2 + 1; if (b >= heap.length) break; if (b + 1 < heap.length && heap[b + 1][0] < heap[b][0]) b++; if (heap[b][0] >= last[0]) break; heap[a] = heap[b]; a = b; } heap[a] = last; } return top[1]; };
  const start = id(0, 0); cost.set(start, 0); level.set(start, walk.feet); push(0, start);
  let end = 0, near = start, gap = dist(from, to);
  for (let n = 0; heap.length && n < 9000; n++) {
    const a = pop(); if (closed.has(a)) { n--; continue; } closed.add(a);
    const p = spot(a), d = dist(p, to), y = level.get(a); if (d < gap) { gap = d; near = a; } if (d < 1.2) { end = a; break; }
    const u = Math.floor(a / 1000) - WIDE, v = a % 1000 - WIDE;
    for (let du = -1; du <= 1; du++) for (let dv = -1; dv <= 1; dv++) {
      if (!du && !dv || Math.hypot(u + du, v + dv) * CELL > REACH) continue;
      const b = id(u + du, v + dv), c = cost.get(a) + (du && dv ? 1.414 : 1) * CELL; if (closed.has(b) || c >= (cost.get(b) ?? Infinity)) continue;
      const q = spot(b), floor = walk.ground(q.x - TX, q.z - TZ, y); if (Math.abs(floor - y) > .75 || !clear(q.x, q.z, floor) || !clear((p.x + q.x) / 2, (p.z + q.z) / 2, floor)) continue;   // 中點也查，免得斜步跨過薄欄
      cost.set(b, c); back.set(b, a); level.set(b, floor); push(c + dist(q, to) * 1.15, b);
    }
  }
  // 目標在牆內或水中時，走到最近的地方也算有進展
  if (!end && gap > dist(from, to) - 6) return null;
  const line = []; for (let n = end || near; n !== undefined; n = back.get(n)) line.push(n); line.reverse();
  // 拉直：看得見更遠的一格便略過中間各格
  const open = (a, b) => { const p = spot(a), q = spot(b), n = ceil(dist(p, q) / .35), y = level.get(a), h = level.get(b); for (let s = 1; s < n; s++) if (!clear(p.x + (q.x - p.x) * s / n, p.z + (q.z - p.z) * s / n, y + (h - y) * s / n)) return false; return true; };
  const turns = []; for (let a = 0; a < line.length - 1;) { let b = a + 1; while (b + 1 < line.length && b - a < 24 && open(line[a], line[b + 1])) b++; turns.push({ ...spot(line[b]), tight:true }); a = b; }
  return turns.length ? { turns, skip:i } : null;
}

// 近處繞行。只查前方一小段，不替玩家穿越牆壁、深水或直接跨過山谷。
export function steer(kit, from, target) {
  const d = dist(from, target);
  if (!d) return null;
  const u = (target.x - from.x) / d, v = (target.z - from.z) / d, clear = passer(kit, from, target);
  const far = min(d, 7), n = ceil(far / .35);
  for (let k = 0; k <= 12; k++) {
    const a = ceil(k / 2) * (k % 2 ? .26 : -.26), c = Math.cos(a), s = Math.sin(a);
    const x = u * c - v * s, z = v * c + u * s;
    let room = 0, floor = kit.walk.feet;   // 橋和石階會升降，逐步跟着地面
    for (let i = 1; i <= n; i++) {
      const len = far * i / n;
      const px = from.x + len * x, pz = from.z + len * z; floor = kit.walk.ground(px - kit.TX, pz - kit.TZ, floor);
      if (!clear(px, pz, floor)) {
        if (!k && !target.soft && d > len + 2 && kit.walk.canVault?.(from, u, v, len)) return { x, z };
        break;
      }
      room = len;
    }
    if (room >= far - .001 || room >= 2.8 && k || room >= d - 2.35 && !k && d < 7) return { x, z };
  }
  return null;
}
