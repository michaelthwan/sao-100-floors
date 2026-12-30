// 遺跡群、兩處小發現點和各路擺設的位置。世界座標，單位公尺。
// 遺跡以中軸排列：u 由東路向東，v 向南。中軸由殘門經列柱、下沉庭院通往圓頂神殿。
import { faceX, faceZ, route, toRoad } from './wayside-spots.js?v=1';
import { TOWER_KEEP } from './towers-plan.js?v=1';
import { markKeep, markPlan } from './road-marks.js?v=1';

// 長路地標的位置要在讀到道路後才算得出，所以先等 layout.json
const LINES = (await (await fetch(new URL('../layout.json', import.meta.url))).json()).roads, LANES = Object.fromEntries(Object.entries(LINES).map(([k, v]) => [k, route(v)]));
export const LANDMARKS = markPlan(LANES, { faceX, faceZ });

const { cos, sin, hypot, abs, PI, sqrt, floor } = Math;
export const SITE = { x:866, z:-198, turn:faceX(.985, .1725) };
export const site = (u, v) => [SITE.x + u * cos(SITE.turn) + v * sin(SITE.turn), SITE.z - u * sin(SITE.turn) + v * cos(SITE.turn)];
export const TEMPLE = 108, COURT = { u0:42, u1:80, v:15, wide:6, y:1.28 };
export const CIRCLE = { x:-765, z:-651, r:8.6 }, WATCH = { x:840, z:639, r:3.5 };
// 水道：沿 X，路從第 0 拱下通過
export const AQUA = { z:-326, pitch:10.8, road:917.4, from:-4, to:6 };
export const aquaX = k => AQUA.road + (k - .5) * AQUA.pitch;   // 第 k 拱左邊橋墩的中心

// 其他區可讀 KEEP 避開樹木和高草：[世界 x, 世界 z, 半徑]
export const KEEP = [
  [...site(TEMPLE, 0), 26], [...site(61, 0), 26], [...site(30, 0), 14], [...site(63, -31), 15], [...site(62, 33), 17],
  ...Array.from({ length:11 }, (_, i) => [aquaX(i - 4), AQUA.z, 7]), [948, -278, 13], [CIRCLE.x, CIRCLE.z, 14], [WATCH.x, WATCH.z, 11], ...markKeep(LANDMARKS), ...TOWER_KEEP,
];

const far = m => `${Math.max(10, Math.round(m / 10) * 10)} 公尺`;
export function furniture(kit) {
  const { terrain, plan } = kit, { PADS, DECKS } = terrain, roads = Object.fromEntries(Object.entries(plan.roads).map(([k, v]) => [k, route(v)]));
  const { main, last, west, east, raizel } = roads, signs = [], items = [], walls = [];
  // 村鎮的房屋、地壘兩個隘口和遺跡本身不放
  const open = (x, z) => !terrain.wild(x, z) && terrain.wetland(x, z) > 3 && hypot(x - plan.town.at[0], z - plan.town.at[1]) > plan.town.radius + 34
    && hypot(x - PADS.medai[0], z - PADS.medai[1]) > 76 && hypot(x - PADS.raizel[0], z - PADS.raizel[1]) > 92 && hypot(x - PADS.labyrinth[0], z - PADS.labyrinth[1]) > 192
    && DECKS.every(d => sqrt(((x - d.x) / (d.a + 20)) ** 2 + ((z - d.z) / (d.b + 20)) ** 2) > 1) && !(abs(z + 300) < 96 && x < 800)
    && !KEEP.some(k => hypot(x - k[0], z - k[1]) < k[2]);
  // 道路上最接近某點的里程
  const near = (r, x, z) => { let best = 1e9, at = 0; for (let s = 7; s < r.total - 7; s += 3) { const q = r.at(s), d = hypot(q.x - x, q.z - z); if (d < best) { best = d; at = s; } } return at; };
  const medai = near(east, PADS.medai[0], PADS.medai[1]), ruin = near(east, SITE.x, SITE.z), cave = near(west, -690, -300), horunka = near(west, -684, 112), cross = near(main, 110, -440), T = '起點之鎮';
  const tol = main.total + 60, sign = (name, road, s, side, arms, off = 5) => { const t = road.at(s, side, off); if (open(t.x, t.z)) signs.push({ name, t, arms }); };
  const toward = (t, x, z) => { const l = hypot(x - t.x, z - t.z); return [(x - t.x) / l, (z - t.z) / l]; };
  sign('valley', main, 640, 1, [[`托爾巴納 ${far(tol - 640)}`, 1], [`${T} ${far(680)}`, -1]]);
  { const s = cross + 4, t = main.at(s, 1, 5); sign('cross', main, s, 1, [[`托爾巴納 ${far(tol - s)}`, 1], [`北之洞窟 ${far(west.total - cave)}`, 0, toward(t, 70, -458)], [`${T} ${far(s + 40)}`, -1]]); }
  sign('foot', main, 1050, -1, [[`托爾巴納 ${far(tol - 1050)}`, 1], [`${T} ${far(1090)}`, -1]]);
  sign('tower', last, 92, 1, [[`迷宮區 ${far(last.total - 92)}`, 1], [`托爾巴納 ${far(150)}`, -1]]);
  sign('tower2', last, 214, -1, [[`迷宮區 ${far(last.total - 214)}`, 1], [`托爾巴納 ${far(270)}`, -1]]);
  sign('eastgate', east, 60, 1, [[`梅達伊 ${far(medai - 60)}`, 1], [`遺跡群 ${far(ruin - 60)}`, 1], [`${T} ${far(100)}`, -1]]);
  { const t = east.at(222, 1, 5); sign('shore', east, 222, 1, [['湖畔石橋', 0, toward(t, 470, 432)], [`梅達伊 ${far(medai - 222)}`, 1], [`${T} ${far(262)}`, -1]]); }
  sign('medai0', east, medai - 96, 1, [[`梅達伊 ${far(96)}`, 1], [`${T} ${far(medai - 56)}`, -1]]);
  sign('medai1', east, medai + 96, -1, [[`遺跡群 ${far(ruin - medai - 96)}`, 1], [`梅達伊 ${far(96)}`, -1]]);
  { const s = ruin - 26, t = east.at(s, 1, 5), g = site(18, 0); sign('ruins', east, s, 1, [[`遺跡群 ${far(40)}`, 0, toward(t, ...g)], [`托爾巴納 ${far(east.total + 60 - s)}`, 1], [`梅達伊 ${far(s - medai)}`, -1]]); }
  sign('east', east, 1420, 1, [[`托爾巴納 ${far(east.total + 60 - 1420)}`, 1], [`遺跡群 ${far(1420 - ruin)}`, -1]]);
  sign('cave0', west, near(west, -682, -168), 1, [[`北之洞窟 ${far(130)}`, 1], [`霍倫卡村 ${far(near(west, -682, -168) - horunka)}`, -1]]);
  sign('cave1', west, near(west, -668, -416), 1, [[`托爾巴納 ${far(west.total - near(west, -668, -416) + main.total - cross)}`, 1], [`北之洞窟 ${far(120)}`, -1]]);
  sign('north', west, near(west, -300, -534), -1, [[`托爾巴納 ${far(west.total - near(west, -300, -534) + main.total - cross)}`, 1], [`北之洞窟 ${far(near(west, -300, -534) - cave)}`, -1]]);
  sign('raizel0', raizel, 150, 1, [[`雷傑爾 ${far(raizel.total + 40 - 150)}`, 1], [`${T} ${far(350)}`, -1]]);
  sign('raizel1', raizel, raizel.total - 76, -1, [[`雷傑爾 ${far(110)}`, 1], [`霍倫卡村 ${far(raizel.total + 420)}`, -1]]);

  const used = signs.map(s => [s.t.x, s.t.z, 7]);
  const put = (kind, road, s, side, off, turn, room = 5) => {
    if (s < 12 || s > road.total - 12) return;
    const t = road.at(s, side, off);
    if (!open(t.x, t.z) || used.some(u => hypot(u[0] - t.x, u[1] - t.z) < u[2] + room)) return;
    used.push([t.x, t.z, room]); items.push({ kind, x:t.x, z:t.z, turn:turn === undefined ? toRoad(t, .1 * sin(s)) : faceX(t.fx, t.fz) + turn, t });
  };
  // 先放少數大件，再以石燈和里程石填補間隔
  put('haycart', east, medai - 118, -1, 8, -.4); put('haycart', raizel, 210, 1, 8, .5); put('brokencart', east, medai + 330, 1, 7.4, .35); put('brokencart', west, near(west, -545, -510), 1, 7.4, .3); put('brokencart', main, 985, 1, 7.4, -.3);
  put('shrine', west, near(west, -140, -503), 1, 8); put('shrine', east, 1490, -1, 8);
  for (const [road, list] of [[main, [600, 905, 1090]], [last, [160]], [east, [190, 640, 1000, 1310, 1560]], [west, [near(west, -684, -150), near(west, -600, -482), near(west, -20, -477)]], [raizel, [270]]]) list.forEach((s, i) => put('rest', road, s, i % 2 ? 1 : -1, 6.8));
  for (const [n, road] of [main, last, west, east, raizel].entries()) {
    for (let s = 40 + n * 13, i = n; s < road.total; s += 128 + 24 * sin(i * 2.3), i++) put('lantern', road, s, i % 2 ? 1 : -1, 4.6);
    for (let s = 100, i = n; s < road.total; s += 200, i++) put('milestone', road, s, i % 2 ? -1 : 1, 4.4, undefined, 3);
  }
  // 村外的矮石牆和木欄，隨路彎曲，留缺口
  for (const [road, from, to, side, off, kind] of [[east, medai - 150, medai - 84, 1, 7.4, 'drywall'], [east, medai - 138, medai - 80, -1, 11.5, 'fence'], [east, medai + 80, medai + 152, 1, 7.4, 'drywall'], [east, medai + 104, medai + 160, -1, 7, 'fence'], [raizel, raizel.total - 150, raizel.total - 56, 1, 7.2, 'drywall'], [raizel, raizel.total - 128, raizel.total - 86, -1, 7.2, 'drywall'], [main, 1010, 1040, 1, 7, 'fence'], [main, 1058, 1092, -1, 7.4, 'drywall'], [last, 100, 140, -1, 7, 'fence']]) {
    const n = floor((to - from) / 2.6), at = i => road.at(from + i * 2.6, side, off + .5 * sin(i * .5 + from));
    for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2; if ((i * 7 + floor(from)) % 13 === 5 || !open(a.x, a.z) || !open(b.x, b.z) || used.some(u => hypot(u[0] - x, u[1] - z) < u[2] - 1.5)) continue; walls.push({ kind, a, b, x, z, i }); }
  }
  return { signs, items, walls, roads };
}
export { faceX, faceZ, PI };
