// 塔心為原點。各區共用水平邊界，從相鄰矩形推算牆和通口，碰撞與模型同源。
import { LAND } from './labyrinth-hall.js?v=3';

export const NAME = '迷宮塔第一層', RISE = 4;
// 拱頂沿 x 走的房間，其他沿 z
const ACROSS = new Set(['gallery', 'branch', 'vault', 'east', 'stair', 'bronze']);
const UP = new Set(['bronze', 'sill', 'throne']);
export const ROOMS = [
  ['threshold', -4.4, 4.4, 104, 106, 14],
  ['entry', -11, 11, 82, 104, 14],
  ['hall', -4.5, 4.5, 58, 82, 9],
  ['west', -14, 14, 30, 58, 14],
  ['pass', -4.5, 4.5, 24, 30, 9],
  ['gallery', -12, 60, 8, 24, 12],
  ['branch', -42, -12, 12, 20, 8],
  ['vault', -60, -42, 7, 25, 11],
  ['restIn', 43.5, 52.5, -2, 8, 9],
  ['rest', 35, 61, -24, -2, 13],
  ['restOut', 43.5, 52.5, -38, -24, 9],
  ['east', 32, 64, -70, -38, 15],
  ['stair', 10, 32, -59, -49, 14],
  ['bronze', -24, 10, -66, -42, 17],
  ['sill', -11.2, -2.8, -70, -66, 12.4],
  ['throne', -32, 18, -116, -70, 25],
].map(([id, x0, x1, z0, z1, high]) => {
  const y = LAND + (UP.has(id) ? RISE : 0);
  return { id, x0, x1, z0, z1, y, x:(x0 + x1) / 2, z:(z0 + z1) / 2, w:x1 - x0, d:z1 - z0, top:y + high, across:ACROSS.has(id) };
});

// side 為牆朝內的法線方向。rot 讓牆的局部 +Z 朝內。
export function boundaries(r, wall, lintel) {
  for (const cross of [false, true]) for (const s of [-1, 1]) {
    if (r.id === 'threshold' && !cross && s < 0) continue;
    const [a, b, c, d] = cross ? ['z0', 'z1', 'x0', 'x1'] : ['x0', 'x1', 'z0', 'z1'];
    const edge = r[s > 0 ? c : d], opposite = s > 0 ? d : c, rot = cross ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI;
    const span = (lo, hi, y, put, to) => {
      if (lo >= hi || y >= r.top) return;
      const mid = (lo + hi) / 2;
      put({ x:cross ? edge : mid, z:cross ? mid : edge, rot, w:hi - lo, y, top:r.top, cross, s, to });
    };
    let from = r[a];
    for (const q of ROOMS.filter(q => q[opposite] === edge && q[b] > r[a] && q[a] < r[b]).sort((p, q) => p[a] - q[a])) {
      span(from, q[a], r.y, wall);
      from = Math.min(q[b], r[b]);
      span(Math.max(q[a], r[a]), from, q.top, lintel, q);
    }
    span(from, r[b], r.y, wall);
  }
}

// 柱的位置：[x, z, 半徑]。模型和碰撞共用
export const PILLARS = {
  entry:[-7, 7].flatMap(x => [87.5, 98.5].map(z => [x, z, .95])),
  west:[-8.6, 8.6].flatMap(x => [36, 52].map(z => [x, z, 1.15])),
  gallery:[2, 14, 26, 38].map(x => [x, 11.1, .8]),
  rest:[40.5, 55.5].flatMap(x => [-18, -8].map(z => [x, z, .85])),
  east:[39.5, 56.5].flatMap(x => [-62, -46].map(z => [x, z, 1.25])),
  bronze:[-20, 6.4].flatMap(x => [-60.6, -46.8].map(z => [x, z, 1.2])),
  throne:[-26, 12].flatMap(x => [-78, -89, -100].map(z => [x, z, 1.35])),
};
// 火：[x, 離地高, z, 顏色, 強度, 種類]。種類 b 為落地火盆，t 為牆上火把，c 為晶簇，f 為營火
export const FIRES = [
  ...[-9.3, 9.3].flatMap(x => [86, 100].map(z => [x, 1.55, z, 'blue', .82, 'b'])),
  ...[62, 70, 78].flatMap(z => [-4.1, 4.1].map(x => [x, 3.3, z, 'blue', .36, 't'])),
  ...[-11.6, 11.6].flatMap(x => [33, 44, 55].map(z => [x, 1.55, z, 'blue', .78, 'b'])),
  ...[-4.1, 4.1].map(x => [x, 3.3, 27, 'blue', .3, 't']),
  [-9.6, .5, 21.6, 'teal', .85, 'c'], [8.5, .5, 9.4, 'teal', .9, 'c'], [20, .5, 22.4, 'teal', 1, 'c'], [32.4, .5, 9.5, 'teal', .95, 'c'], [41, .5, 22.3, 'teal', .9, 'c'], [57.6, .5, 21.4, 'teal', 1, 'c'], [56.5, .5, 9.6, 'teal', .7, 'c'],
  // s 為由頂上破洞落下的天光
  [4.5, 0, 17.6, 'sky', 1.15, 's'], [26, 0, 15.6, 'sky', 1.3, 's'], [47.6, 0, 16.6, 'sky', 1.1, 's'],
  [-20, 3.1, 12.4, 'amber', .5, 't'], [-34, 3.1, 19.6, 'amber', .5, 't'],
  [-57.4, 1.55, 9.6, 'amber', .85, 'b'], [-57.4, 1.55, 22.4, 'amber', .85, 'b'],
  [44, 3.3, 3, 'amber', .6, 't'], [52.1, 3.3, 3, 'amber', .6, 't'],
  [48, .45, -13, 'amber', 1.5, 'f'], [36.6, 3.2, -6, 'amber', .6, 't'], [59.4, 3.2, -20, 'amber', .6, 't'], [36.6, 3.2, -20, 'amber', .6, 't'], [59.4, 3.2, -6, 'amber', .6, 't'],
  [44, 3.3, -31, 'red', .6, 't'], [52.1, 3.3, -31, 'red', .6, 't'],
  [48, .45, -54, 'red', 1.7, 'f'], [35, 1.55, -41, 'red', .9, 'b'], [61, 1.55, -41, 'red', .9, 'b'], [35, 1.55, -67, 'red', .9, 'b'], [61, 1.55, -67, 'red', .9, 'b'],
  [27, 4.4, -58.6, 'blue', .6, 't'], [15, 6.6, -49.4, 'blue', .6, 't'],
  [-1.6, 1.55, -63.4, 'blue', .9, 'b'], [-12.4, 1.55, -63.4, 'blue', .9, 'b'], [6.6, 1.55, -44.6, 'blue', .85, 'b'], [-21.4, 1.55, -44.6, 'blue', .85, 'b'], [-21.4, 1.55, -63, 'blue', .8, 'b'],
  // 王座廳
  ...[-22, 8].flatMap(x => [-73.4, -83.5, -94.5].map(z => [x, 1.55, z, 'amber', 1.7, 'b'])), ...[-15.5, 1.5].map(x => [x, 1.55, -108.6, 'red', 2.4, 'b']), ...[-31.6, 17.6].flatMap(x => [-83.5, -94.5, -106].map(z => [x, 4.2, z, 'red', 1.1, 't'])),
];
// 地面高度，已扣去塔底
export const floorAt = (x, z) => LAND + (z < -41.9 && x < 32 ? RISE * Math.min(1, Math.max(0, (32 - x) / 22)) : 0);

export function layout(solids, cx, cz, hide) {
  const box = (x, z, w, d, y0, y1, turn = 0) => solids.push({ kind:'box', x, z, w, d, y0, y1, turn });
  for (const [x, h, z, , , kind] of FIRES) if (kind !== 't' && kind !== 's') { const y = floorAt(x, z); solids.push({ kind:'drum', x, z, r:kind === 'b' ? .55 : kind === 'c' ? .8 : 1.15, y0:y - .1, y1:y + (kind === 'b' ? 1.7 : .8) }); }
  return ROOMS.map(r => {
    if (r.id === 'stair') solids.push({ kind:'ramp', x:r.x, z:r.z, w:r.d, d:r.w, turn:Math.PI / 2, y0:r.y, y1:r.y + RISE });
    else box(r.x, r.z, r.w, r.d, 0, r.y);
    const solid = ({ x, z, w, y, top, rot }) => box(x - .32 * Math.sin(rot), z - .32 * Math.cos(rot), w + .04, .74, y, top, rot);
    boundaries(r, solid, solid);
    for (const [x, z, rad] of PILLARS[r.id] ?? []) solids.push({ kind:'drum', x, z, r:rad, y0:r.y - .2, y1:r.top });
    const near = FIRES.filter(f => f[0] > r.x0 && f[0] < r.x1 && f[2] > r.z0 && f[2] < r.z1).sort((a, b) => b[4] - a[4]).slice(0, 3), hue = { blue:'#8cc4ff', teal:'#7fe6d2', sky:'#dff0d8', amber:'#ffb873', red:'#ff9058' };
    const lights = near.map(([x, h, z, c, k]) => ({ x:cx + x + (r.x - x) * .35, y:floorAt(x, z) + h + 1.6, z:cz + z + (r.z - z) * .35, color:hue[c], power:16 * k + 8, distance:Math.max(r.w, r.d) * .9 + 6 }));
    return { lights, name:NAME, x:cx + r.x, z:cz + r.z, w:r.w + .04, d:r.d + .04, y0:r.y - .2, y1:r.top, hide };
  });
}
