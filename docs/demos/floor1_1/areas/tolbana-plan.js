// 托爾巴納的配置。座標以西面高台中心 (467, -579) 為原點，台面為 0。turn 等同 rotation.y，0 時正面向南。
const { sin, cos, abs, hypot, min, max, sqrt, atan2, PI, round } = Math;
export const ORIGIN = [467, 12, -579];
export const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const DECKS = [{ x:0, z:0, a:58, b:100, side:1, n:132 }, { x:112, z:0, a:34, b:92, side:-1, n:100 }];
export const SQUARE = { x:0, z:14, r:14.5 }, YARD = { x:112, z:0, r:8 };
export const STAGE = { x:-4, z:-68, inner:8.4, row:1.15, rows:7, step:.42, rim:2.3 };
STAGE.outer = STAGE.inner + STAGE.row * STAGE.rows + STAGE.rim; STAGE.top = STAGE.rows * STAGE.step;
// 三個城門：位置、進城方向（單位向量由外向內）、門洞寬
export const GATES = [
  { id:'main', x:-64.6, z:19.6, dir:[.963, -.268], wide:5.4 },
  { id:'north', x:33.2, z:-92.6, dir:[-.168, .986], wide:4.6 },
  { id:'east', x:152.6, z:1.5, dir:[-.985, -.171], wide:4.6 },
].map(g => ({ ...g, turn:atan2(-g.dir[0], -g.dir[1]) }));
export const BRIDGE = { x0:58.6, x1:77.4, z:0, wide:2.6, sag:1.15 };
export const deckY = x => { const t = (x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0); return t < 0 || t > 1 ? 0 : -BRIDGE.sag * 4 * t * (1 - t); };
// 巷道：折線和半寬
export const LANES = [
  [[[-66, 20], [-48, 17], [-30, 13], [-12, 13]], 2.7], [[[12, 11], [34, 3], [59, 0]], 2.4],
  [[[-2, 2], [-6, -16], [-9, -30], [-5, -46]], 2.2], [[[-9, -27], [8, -34], [22, -50], [29, -70], [33, -93]], 2.3],
  [[[25, -61], [18, -70], [10, -70]], 1.7], [[[-31, 13], [-37, -6], [-35, -26], [-28, -44], [-27, -62], [-16, -70]], 1.8],
  [[[-35, -22], [-9, -28]], 1.6], [[[0, 27], [4, 46], [0, 64], [-1, 80]], 2.1],
  [[[-31, 14], [-37, 32], [-31, 50], [-14, 61], [0, 63]], 1.7], [[[13, 17], [32, 24], [37, 42], [25, 57], [1, 63]], 1.7],
  [[[37, 3], [43, -18], [37, -38], [22, -50]], 1.7],
  [[[78, 0], [94, -1], [112, 0], [132, 1], [154, 1.6]], 2.3], [[[110, -76], [106, -50], [113, -26], [112, 0], [108, 24], [114, 48], [111, 72]], 1.9],
];
// 風車：底半徑、塔高、翼長。最南面的大風車可入內
export const MILLS = [
  { x:-2, z:90, r:5, h:15.5, sail:11.6, turn:-.5, open:true, cap:'#c9512e', cloth:'#f3ead4' },
  { x:-38, z:-66, r:4.3, h:13.4, sail:10.6, turn:-.42, cap:'#b8482c', cloth:'#e9d3a6' },
  { x:-47, z:45, r:4.2, h:13, sail:10.2, turn:-.68, cap:'#d2643a', cloth:'#f1e7d3' },
  { x:42, z:60, r:4.1, h:12.4, sail:9.8, turn:-.36, cap:'#c4552f', cloth:'#e6c9a0' },
  { x:121, z:-61, r:4.4, h:13.8, sail:10.8, turn:-.6, cap:'#cd5b34', cloth:'#f3ead4' },
  { x:101, z:63, r:4.1, h:12.6, sail:9.8, turn:-.45, cap:'#bd4d2e', cloth:'#ead7b4' },
].map((m, i) => ({ ...m, id:i }));

// 高台的外緣。t 為 0 至 1 的位置，out 為再向外的距離。傳回 [x, z, 外法線 x, z, 臨深谷的程度]
export function edge(D, t, out = 0) {
  const q = t * PI * 2, x = D.a * cos(q), z = D.b * sin(q), l = hypot(cos(q) / D.a, sin(q) / D.b), nx = cos(q) / D.a / l, nz = sin(q) / D.b / l;
  const gap = (1 - smooth(24, 56, abs(z))) * smooth(.1, .5, cos(q) * D.side);
  const off = mix(7.3 + .7 * sin(q * 5 + D.x) + .4 * sin(q * 11), 1.1, gap) + out;
  return [D.x + x + nx * off, D.z + z + nz * off, nx, nz, gap];
}
export function along(line, x, z) {
  let best = 1e9, bx = 0, bz = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, t = min(1, max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const l = hypot(x - ax - dx * t, z - az - dz * t); if (l < best) { best = l; bx = ax + dx * t; bz = az + dz * t; }
  }
  return [best, bx, bz];
}
export const lane = (x, z) => { let d = 1e9; for (const [line, w] of LANES) d = min(d, along(line, x, z)[0] - w); return min(d, hypot(x - SQUARE.x, z - SQUARE.z) - SQUARE.r, hypot(x - YARD.x, z - YARD.z) - YARD.r); };
// 台緣內側的大約距離，台外為負
export function within(x, z) {
  let d = -1e9;
  for (const D of DECKS) { const p = (x - D.x) / D.a, q = (z - D.z) / D.b, r = hypot(p, q); if (r > 1.6) continue; const t = atan2(q, p) / PI / 2, e = edge(D, t < 0 ? t + 1 : t); d = max(d, (e[0] - x) * e[2] + (e[1] - z) * e[3]); }
  return d;
}

const TILES = ['#e2703f', '#d9602f', '#ea8248', '#cf5630', '#df7a4c'], WALLS = ['#f0e4cb', '#e9cf9e', '#dfb585', '#e8cbb6', '#d3d9cd', '#f4eedf', '#e3d3b0'], STONES = ['#b9ab93', '#a99d8b', '#c4b69c', '#b0a08a'], WOODS = ['#5a3d2a', '#66452d', '#4c382c', '#4f5a50'], SHUTTERS = ['#3f6f78', '#8c3f30', '#5f7a48', '#c08a3a', '#4b5f86', '#7a4a5c'];
const roll = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const corners = (h, grow = 0) => { const c = cos(h.turn), s = sin(h.turn), X = h.w / 2 + grow, Z = h.d / 2 + grow; return [[-X, -Z], [X, -Z], [X, Z], [-X, Z], [0, Z], [0, -Z], [X, 0], [-X, 0]].map(([x, z]) => [h.x + x * c + z * s, h.z - x * s + z * c]); };
const inside = (h, x, z, grow) => { const dx = x - h.x, dz = z - h.z, c = cos(h.turn), s = sin(h.turn); return abs(dx * c - dz * s) < h.w / 2 + grow && abs(dx * s + dz * c) < h.d / 2 + grow; };

function settle() {
  const face = (a, r) => { const x = SQUARE.x + cos(a) * r, z = SQUARE.z + sin(a) * r; return { x, z, turn:atan2(SQUARE.x - x, SQUARE.z - z) }; };
  const list = [
    { id:'tavern', ...face(2.32, 21.6), w:12.4, d:9, up:1, ridge:'x', hollow:true, sign:'mug', tile:'#d65c30', wall:'#efdcb4', shutter:'#5f7a48', balcony:true, dormers:2, chimney:4.6 },
    { id:'inn', ...face(3.93, 21.8), w:13, d:9, up:2, ridge:'x', sign:'bed', turret:-1, tile:'#df6b3a', wall:'#f2e8d2', shutter:'#8c3f30', dormers:3, chimney:3.4, boxes:1 },
    { id:'bakery', ...face(5.42, 20.4), w:9.4, d:8, up:1, ridge:'z', sign:'bread', awning:'#c9503a', tile:'#e67b45', wall:'#e8c08d', shutter:'#c08a3a', chimney:3 },
    { id:'smithy', ...face(.80, 20.8), w:10, d:7.6, up:1, ridge:'x', sign:'anvil', forge:true, tile:'#c9532f', wall:'#d9c9ab', shutter:'#4b5f86', chimney:-3.8 },
  ];
  list.forEach((h, i) => { h.seed = i + 1; h.stone = STONES[i % 4]; h.wood = WOODS[i % 3]; });
  const random = roll(8121), pick = a => a[Math.floor(random() * a.length)];
  const fits = h => {
    for (const [x, z] of corners(h)) if (lane(x, z) < .45 || within(x, z) < 2.4) return false;
    for (const m of MILLS) if (hypot(h.x - m.x, h.z - m.z) < m.r + 5.5 + max(h.w, h.d) * .45) return false;
    if (hypot(h.x - STAGE.x, h.z - STAGE.z) < STAGE.outer + 6 || h.x > -22 && h.x < 15 && h.z < -66) return false;
    for (const o of list) { if (hypot(h.x - o.x, h.z - o.z) > 18) continue; if (corners(h).some(([x, z]) => inside(o, x, z, 1.1)) || corners(o).some(([x, z]) => inside(h, x, z, 1.1))) return false; }
    return true;
  };
  // 兩輪：先沿每條巷道疏落地放，再補空位
  for (const cap of [2, 4]) LANES.forEach(([line, half]) => {
    for (const side of [1, -1]) {
      let made = 0, rest = 0;
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, l = hypot(dx, dz);
        for (let s = 0; s < l; s += 1.2) {
          if (made >= cap || (rest -= 1.2) > 0) continue;
          const up = random() < .3 ? 2 : random() < .8 ? 1 : 0, ridge = up === 0 || random() < .5 ? 'x' : 'z', w = ridge === 'z' ? 6.4 + random() * 1.8 : 7.6 + random() * 2.8, d = ridge === 'z' ? 7.4 + random() * 1.6 : 6.4 + random() * 1.2, back = half + .7 + d / 2 + random() * 1.1, nx = -dz / l * side, nz = dx / l * side;
          const h = { x:ax + dx * s / l + nx * back, z:az + dz * s / l + nz * back, w, d, up, ridge, turn:atan2(-nx, -nz) + (random() - .5) * .12 };
          if (list.filter(o => o.x > 85 === h.x > 85).length >= (h.x > 85 ? 13 : 33) || !fits(h) || GATES.some(g => hypot(h.x - g.x, h.z - g.z) < 11)) continue;
          Object.assign(h, { id:'h' + list.length, seed:list.length + 1, tile:pick(TILES), wall:pick(WALLS), stone:pick(STONES), wood:pick(WOODS), shutter:pick(SHUTTERS), chimney:(random() < .5 ? 1 : -1) * w * .28, dormers:ridge === 'x' && up ? round(random() * 2) : 0, balcony:up > 0 && random() < .35, stair:up === 1 && random() < .22, awning:random() < .16 ? pick(['#c9503a', '#3f7a80', '#d79a3c']) : null });
          list.push(h); made++; rest = 6 + random() * 9;
        }
      }
    }
  });
  return list;
}
export const HOUSES = settle();
// 房屋之間的空地。r 為需要的半徑
export function open(x, z, r) {
  if (within(x, z) < r + 1.6 || lane(x, z) < r + .3) return false;
  if (hypot(x - STAGE.x, z - STAGE.z) < STAGE.outer + r + 1.5 || abs(x - STAGE.x) < 5 && z > -56 && z < -40 || abs(x - STAGE.x) < 15 && z > -82 && z < -66) return false;
  for (const m of MILLS) if (hypot(x - m.x, z - m.z) < m.r + r + 2.2) return false;
  for (const h of HOUSES) { const dx = x - h.x, dz = z - h.z, c = cos(h.turn), s = sin(h.turn), a = max(0, abs(dx * c - dz * s) - h.w / 2 - (h.stair || h.forge ? 3 : 0)), b = max(0, abs(dx * s + dz * c) - h.d / 2); if (hypot(a, b) < r + .8) return false; }
  return true;
}
// 菜圃、樹、晾衣繩和水井的位置
function scatter() {
  const random = roll(5150), taken = [], find = (r, tries, test = () => true) => {
    for (let i = 0; i < tries; i++) { const east = random() < .27, x = east ? 80 + random() * 68 : -62 + random() * 122, z = -102 + random() * 204; if (open(x, z, r) && test(x, z) && taken.every(t => hypot(t.x - x, t.z - z) > t.r + r + .4)) { const p = { x, z, r }; taken.push(p); return p; } }
    return null;
  };
  const near = (x, z) => HOUSES.reduce((b, h) => { const l = hypot(h.x - x, h.z - z); return l < b[0] ? [l, h] : b; }, [1e9, null]), many = (n, r, test, more) => [...Array(n)].map(() => find(r, 900, test ?? undefined)).filter(Boolean).map(p => ({ ...p, ...more?.(p) }));
  const plots = many(9, 3.9, (x, z) => near(x, z)[0] < 12, p => ({ w:6.2, d:4.6, turn:near(p.x, p.z)[1].turn }));
  const lines = many(8, 2.9, (x, z) => near(x, z)[0] < 11, p => ({ turn:near(p.x, p.z)[1].turn }));
  const wells = many(3, 1.9, (x, z) => lane(x, z) < 4), carts = many(6, 1.8, (x, z) => lane(x, z) < 3.6, () => ({ turn:random() * 6.3 })), piles = many(14, 1.1, (x, z) => near(x, z)[0] < 7.5, p => ({ turn:near(p.x, p.z)[1].turn })), trees = many(38, 2.1, null, () => ({ s:.8 + random() * .55, kind:floor3(random()) })), bushes = many(26, .8);
  return { plots, lines, wells, carts, piles, trees, bushes };
}
const floor3 = v => Math.floor(v * 3);
export const SPOTS = scatter();
// 廣場的攤位：角度、布篷顏色、貨物
export const STALLS = [[.45, '#c9503a', 'fruit'], [2.75, '#d79a3c', 'cloth'], [3.45, '#3f7a80', 'pots'], [4.35, '#8a4a6a', 'bread'], [5.05, '#5f7a48', 'fruit'], [1.95, '#c9503a', 'pots'], [1.15, '#4b5f86', 'cloth']].map(([a, hex, goods]) => ({ x:SQUARE.x + cos(a) * 11.4, z:SQUARE.z + sin(a) * 11.4, turn:atan2(-cos(a), -sin(a)), hex, goods }));
// 東面台地南端的小羊圈。門在北面，朝向巷道
export const FOLD = Object.assign([0, 1, 2, 3, 4, 5, 6].map(i => { const a = PI + .45 + i * (PI * 2 - .42) / 6; return [104 + sin(a) * 6.6, 86 + cos(a) * 6]; }), { at:[104, 86] });
export const SHEEP = [[102, 84.6, .8], [106, 87.4, -1.9, 1.05], [103, 88.6, 2.6, .95], [106.6, 84.2, .2, .66]];
