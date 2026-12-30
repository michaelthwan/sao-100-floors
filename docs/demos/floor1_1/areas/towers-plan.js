// The four old watchtowers along the west road: [x, z] in world metres. Places come from sight3.py / sight.py (which stretch of road sees which tower).
// cliff = stands on top of the ridge above the north cave. Other areas read TOWER_KEEP to stay clear. human_reviewed: false
const on = typeof location === 'undefined' || new URLSearchParams(location.search).get('towers') !== '0';
export const TOWERS = !on ? [] : [
  { id:'south', x:-720, z:-296, cliff:true, r:5.2, h:29, crown:'beacon', door:0 },
  { id:'north', x:-640, z:-352, cliff:true, r:5.6, h:27, crown:'broken', door:2.6 },
  { id:'wood', x:-400, z:-620, r:7, h:46, crown:'cone', door:.4 },
  { id:'cross', x:60, z:-560, r:6.4, h:42, crown:'broken', door:.2 },
];
export const TOWER_KEEP = TOWERS.map(t => [t.x, t.z, t.r + 7]);
