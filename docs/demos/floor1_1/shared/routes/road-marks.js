// 五段長路上地標的位置和接法。座標由 layout.json 的道路中線推算後固定，其他區經 ruins-plan.js 的 KEEP 避開。
// 每項：[種類, 道路, 里程, 哪一邊（1 右、-1 左、0 路中）, 離中線, 額外轉角, 留空半徑]
export const MARKS = [
  // 雷傑爾岔路：草原到紅土的分界
  ['redrock0', 'raizel', 132, -1, 14, .4, 7], ['redrock1', 'raizel', 143, 1, 12.5, 2.1, 6], ['windpump', 'raizel', 184, 1, 11.5, -.5, 6.5], ['redrock2', 'raizel', 226, -1, 17, 1, 6], ['redrock1', 'raizel', 262, 1, 16, .2, 6], ['windpump', 'raizel', 312, -1, 12, .5, 6.5], ['redrock0', 'raizel', 338, 1, 19, 3, 7],
  ['pennon', 'raizel', 116, 1, 5.2, 0, 1], ['pennon', 'raizel', 164, -1, 5.2, 0, 1], ['pennon', 'raizel', 212, 1, 5.2, 0, 1], ['pennon', 'raizel', 246, -1, 5.2, 0, 1], ['pennon', 'raizel', 288, 1, 5.2, 0, 1],
  // 東北草坡：坡頂的門
  ['roadgate', 'east', 112, 0, 0, 0, 14],
  // 東路河岸：花田邊的鴿塔、蜂箱和稻草人
  ['dovecote', 'east', 318, 1, 15, .3, 6], ['hives', 'east', 292, 1, 8.6, 0, 3], ['scarecrow', 'east', 284, -1, 14, .3, 1], ['scarecrow', 'east', 330, -1, 22, -.4, 1], ['scarecrow', 'east', 346, 1, 24, .2, 1],
  // 北麓長路：倒樹、避雨亭、柴堆
  ['trunk', 'west', 1432, 0, 0, 0, 0], ['shelter', 'west', 1586, 1, 8.4, 0, 5], ['woodpile', 'west', 1601, 1, 8, .2, 3.5], ['woodpile', 'west', 1522, -1, 7.6, -.2, 3.5],
];
// 湖區北道：跨路的舊水道，向古城延伸。[第幾拱, 狀態]
export const OLD_WATER = { road:'east', s:852, pitch:10.8, states:[[-4, 'stub'], [-3, 'pier'], [-2, 'half'], [-1, 'whole'], [0, 'whole'], [1, 'half'], [2, 'pier'], [4, 'stub']] };
const STRAY = [['pier', 'east', 918, 1, 15], ['stub', 'east', 940, 1, 12], ['half', 'east', 772, -1, 34]];

// roads 為 route() 的結果。傳回每件的世界位置
export function markPlan(roads, { faceX, faceZ }) {
  const list = MARKS.map(([kind, road, s, side, off, bias, room]) => { const t = roads[road].at(s, side || 1, off), turn = side ? faceZ(t.fz * side, -t.fx * side) + bias : faceX(-t.fz, t.fx); return { kind, x:t.x, z:t.z, turn, room, t }; });
  const o = OLD_WATER, c = roads[o.road].at(o.s, 1, 0), turn = faceX(-c.fz, c.fx), at = q => [c.x - c.fz * q, c.z + c.fx * q];
  for (const [k, state] of o.states) { const [x, z] = at((k - .5) * o.pitch); list.push({ kind:'arch-' + state, x, z, turn, room:7, base:[c.x, c.z] }); }
  for (const [state, road, s, side, off] of STRAY) { const t = roads[road].at(s, side, off); list.push({ kind:'arch-' + state, x:t.x, z:t.z, turn:turn + side * .2, room:6 }); }
  return list;
}
export function markKeep(list) {
  const out = []; for (const m of list) { if (m.kind === 'trunk') for (const x of [-20, -15, -10, 9, 13]) out.push([m.x + x * Math.cos(m.turn), m.z - x * Math.sin(m.turn), 4.6]); else if (m.kind === 'roadgate') for (const x of [-11, -6.5, 6.5, 11]) out.push([m.x + x * Math.cos(m.turn), m.z - x * Math.sin(m.turn), 3.6]); else out.push([m.x, m.z, m.room]); }
  return out;
}
