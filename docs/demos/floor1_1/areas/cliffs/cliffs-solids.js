// 地壘的碰撞和落石位置。崖面分五段高度，每段一排沿崖面的長方體；頂部以 8 公尺方格填滿。
import * as THREE from 'three';
import { MOUTH, ZC, smooth, noise } from '../../shared/terrain/cliffs-plan.js';
import { fallLines } from './cliffs-water.js';
import { tunnel } from './cliffs-tunnel.js';

const { min, max, abs, hypot, atan2, PI, cos, sin } = Math;
const BANDS = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 8]];

export function buildSolids(kit, P) {
  const solids = [], cave = tunnel(P), W = 2.5;
  for (const o of P.loops) for (let i = 0, n = Math.round(o.total / W); i < n; i++) {
    const s = (i + .5) * o.total / n, c = P.column(o, s), sides = [P.column(o, s - 1.1), c, P.column(o, s + 1.1)], turn = atan2(c.nx, c.nz);
    const mouth = c.near && abs(c.x - P.mouthX(c.z > ZC ? 1 : -1)) < MOUTH.half + 3;
    const box = (d, y0, y1) => solids.push({ kind:'box', x:c.x + c.nx * (d - 12) / 2, z:c.z + c.nz * (d - 12) / 2, w:o.total / n + .3, d:d + 12, turn, y0, y1 });
    BANDS.forEach(([a, b], k) => {
      // 取這一段最凸出的岩面，鏡頭才不會切進岩石
      let d = -1e9; for (const q of sides) for (let l = a; l <= b; l++) for (const f of k < 2 ? [.1, .5, .9] : [.5]) d = max(d, P.out(q, l, f));
      box(d, mouth && k < 2 ? c.g + MOUTH.spring + MOUTH.half + .6 : k ? P.spot(c, a, 0)[1] : c.g - 3, P.spot(c, b, 1)[1]);
    });
  }
  // 碎石坡：分三段斜面，可以走上去。斜面下填實，由旁邊走近陡處時會擋住
  const CUT = [0, .4, .7, 1];
  for (const o of P.loops) for (let i = 0, n = Math.round(o.total / 1.5); i < n; i++) {
    const c = P.column(o, (i + .5) * o.total / n), [h, run] = P.talus(c); if (h < .5) continue;
    const at = CUT.map(r => { const d = P.APRON - 5 + (run + 5) * (1 - r), x = c.x + c.nx * d, z = c.z + c.nz * d; return { d, y:P.ground(x, z) + P.scree(c, d) }; });
    // 轉角外側的欄距較寬，寬度跟着加大，不留空隙
    const [p, q] = [-1.5, 1.5].map(e => P.column(o, (i + .5) * o.total / n + e)), wide = d => max(1.95, hypot(q.x + q.nx * d - p.x - p.nx * d, q.z + q.nz * d - p.z - p.nz * d) / 2 + .45);
    // 坡頂至崖面是平的
    solids.push({ kind:'box', x:c.x + c.nx * (at[3].d - 5), z:c.z + c.nz * (at[3].d - 5), w:1.95, d:10.06, turn:atan2(c.nx, c.nz), y0:c.g - 2, y1:at[3].y });
    for (let k = 1; k < 4; k++) {
      const a = at[k - 1], b = at[k], m = (a.d + b.d) / 2, s = { x:c.x + c.nx * m, z:c.z + c.nz * m, w:wide(a.d), d:a.d - b.d + .06, turn:atan2(c.nx, c.nz) };
      solids.push({ kind:'ramp', ...s, y0:a.y, y1:b.y });
      if (k > 1) solids.push({ kind:'box', ...s, y0:c.g - 2, y1:a.y - .05 });
    }
  }
  for (let x = -1484; x < 1484; x += 8) for (let z = ZC - 100; z < ZC + 100; z += 8) {
    if (P.depth(x, z) < 6) continue;
    let y0 = P.ground(x, z) - 3;
    const q = cave.at(z); if (abs(x - q.x) < 40 && (x - q.x > -q.west - 11 && x - q.x < q.east + 11)) y0 = q.y + q.high + 2;
    solids.push({ kind:'box', x, z, w:8.02, d:8.02, turn:0, y0, y1:P.top(x, z) - .1 });
  }
  return solids.concat(cave.solids);
}

export function scatterBoulders(kit, P, shapes) {
  const random = kit.randomizer(9107), list = [], q = new THREE.Quaternion(), e = new THREE.Euler();
  const road = kit.terrain.roadAll, pools = fallLines(P).map(f => f.pool), v = new THREE.Vector3();
  // 大石的碰撞：由外形求最小的長方形，和看得見的石面相差不多
  function hull(matrix, form, low) {
    const p = shapes[form][0].attributes.position, pts = []; let high = -1e9, best = null;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(matrix); high = max(high, v.y); if (v.y > low - .4) pts.push([v.x, v.z]); }
    for (let i = 0; i < 12; i++) {
      const t = i / 12 * PI / 2, c = cos(t), n = sin(t); let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9;
      for (const [x, z] of pts) { const u = x * c - z * n, w = x * n + z * c; u0 = min(u0, u); u1 = max(u1, u); w0 = min(w0, w); w1 = max(w1, w); }
      const area = (u1 - u0) * (w1 - w0), u = (u0 + u1) / 2, w = (w0 + w1) / 2;
      if (!best || area < best.area) best = { area, box:{ kind:'box', x:u * c + w * n, z:-u * n + w * c, w:u1 - u0, d:w1 - w0, turn:t, y0:low - 2, y1:high - .12 } };
    }
    return best.box;
  }
  const stones = (x, z, size) => put(x, z, size, .3, true);
  function put(x, z, size, sink = .25, wet = false) {
    if (!wet && pools.some(q => hypot(q.x - x, q.z - z) < q.r * .92 + size * .8 || size > 1.1 && hypot(q.x - x, q.z - z) < q.r + size * 1.6 + 2)) return;
    if (road(x, z) < 5.5 + size || kit.terrain.wetland(x, z) < 2 || hypot(x, z) > 1480) return;
    const floor = P.ground(x, z) + P.rise(x, z), y = floor - size * sink, form = (random() * 3) | 0, matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set((random() - .5) * .7, random() * PI * 2, (random() - .5) * .7)), new THREE.Vector3(size * (.85 + .4 * random()), size * (.8 + .5 * random()), size * (.85 + .3 * random())));
    list.push({ x, y, z, size, matrix, form, solid:size > .7 ? hull(matrix, form, floor) : null });
  }
  for (const o of P.loops) for (let s = 0; s < o.total; s += 5 + 9 * random()) {
    const c = P.column(o, s), thick = smooth(.42, .75, noise(s / 34 + o.id * 7, 8.8));
    if (c.near > .2 || random() > .22 + .78 * thick) continue;
    const [, run] = P.talus(c), big = .4 + 2.7 * random() ** 3 * (.4 + thick), d = P.APRON + run * .8 + random() * (c.pass ? 2 : 7), x = c.x + c.nx * d, z = c.z + c.nz * d;
    put(x, z, big);
    for (let k = 0, n = 2 + 4 * random(); k < n; k++) { const a = random() * PI * 2, r = big * 1.2 + random() * 2.6; put(x + cos(a) * r, z + sin(a) * r, .18 + .4 * random() ** 2); }
  }
  // 坡面的碎石：上段細小，下段較大
  for (const o of P.loops) for (let s = 0; s < o.total; s += 1.5) {
    const c = P.column(o, s), [h, run] = P.talus(c); if (h < 1 || random() < .25) continue;
    const f = random() ** .8, d = P.APRON + run * f; put(c.x + c.nx * d, c.z + c.nz * d, .13 + (.12 + .42 * f) * random() ** 2, .2);
  }
  // 水潭邊的石
  for (const q of pools) for (let i = 0, n = Math.round(q.r * 5); i < n; i++) { const a = i / n * PI * 2, r = q.r * (.86 + .1 * random()), size = .3 + .4 * random(), x = q.x + cos(a) * r, z = q.z + sin(a) * r; if (P.inner(x, z) < -8 && P.rise(x, z) < .7) stones(x, z, size); }
  // 山谷裡的倒石
  for (const [x, z, r] of [[73, -243, 3.2], [71.5, -238, 1.6], [111, -345, 3.6], [116, -350, 2], [78, -349, 2.4], [76, -226, 2.1]]) put(x, z, r, .15);
  return list;
}
