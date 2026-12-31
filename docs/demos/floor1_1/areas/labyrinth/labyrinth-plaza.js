// 塔前：破損的廣場、弧形柱列、參道和前線玩家的營地。座標以塔心為原點，高度貼著 kit.height。
import * as THREE from 'three';
import { BLOCK, CARVED, CENTRE, METAL, SLAB, TONE } from './labyrinth-tools.js';
import { brazier } from './labyrinth-gate.js';
import { builder } from '../../shared/routes/wayside-kit.js';
import { crate, firepit, logseat, pennon, stores, tent, tripod } from '../../shared/routes/wayside-shapes.js';

const { sin, cos, PI, hypot, abs, atan2, min, max } = Math, [CX, CZ] = CENTRE;
export const CAMP = { x:-21, z:211 }, RING = { z:204, r:37 };

// 參道：由廣場邊沿最後一段路往南，每步傳回位置和方向
export function way(kit, from, to, step) {
  const line = [...kit.plan.roads.last].reverse().map(([x, z]) => [x - CX, z - CZ]), out = []; let gone = 0, next = from;
  for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], l = hypot(bx - ax, bz - az); while (next <= gone + l && next <= to) { const t = (next - gone) / l; out.push({ x:ax + (bx - ax) * t, z:az + (bz - az) * t, dx:(bx - ax) / l, dz:(bz - az) / l, s:next }); next += step; } gone += l; }
  return out;
}

export function plaza(m, kit) {
  const g = (x, z) => kit.height(x + CX, z + CZ), r = m.random, solids = [], fires = [];
  // 參道殘石：四邊收口，缺角與磨圓程度由位置決定。底座埋進土裡。
  function flag(x, y, z, w, h, d, hex, more) {
    const a = w / 2, b = d / 2, wear = .035 + .035 * sin(x * 7 + z) ** 2;
    // 營地周圍的舊石板。打掉一角，保留斷面和受光的斜邊。
    if (w > 2 && hypot(x - CAMP.x, z - CAMP.z) < 21) {
      const cut = .14 + .56 * sin(x * 19 + z * 3) ** 4, sx = cos(x * 4 + z) > 0 ? 1 : -1, sz = sin(z * 9) > 0 ? 1 : -1;
      const layer = (k, y) => {
        const u = a - k, v = b - k;
        const row = [[-u, -v + cut], [-u, v], [u, v], [u, -v], [-u + cut * .68, -v]];
        if (sx !== sz) row.reverse();
        return row.map(([xx, zz]) => [xx * sx, y, zz * sz]);
      };
      const top = layer(wear, h / 2), rim = layer(0, h / 2 - wear), foot = layer(0, -h / 2);
      const faces = [[top[0], top[1], top[2], top[3]], [top[0], top[3], top[4]]];
      for (let i = 0; i < 5; i++) {
        const j = (i + 1) % 5;
        faces.push([top[i], rim[i], rim[j], top[j]], [rim[i], foot[i], foot[j], rim[j]]);
      }
      m.faces(faces, hex, { ...more, x, y, z }); return;
    }
    const ring = (k, t) => [[-a + k, t, -b + k], [-a + k, t, b - k], [a - k, t, b - k], [a - k, t, -b + k]];
    const top = ring(wear, h / 2), rim = ring(0, h / 2 - wear * .7), foot = ring(0, -h / 2), faces = [top];
    top[0][0] += wear * 1.6; top[2][2] -= wear * .8;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      faces.push([top[i], rim[i], rim[j], top[j]], [rim[i], foot[i], foot[j], rim[j]]);
    }
    m.faces(faces, hex, { ...more, x, y, z });
  }
  // 石板：越遠越零落，草由縫中長出
  for (let z = 187.2, row = 0; z < 240; z += 2.3, row++) for (let x = -34 + (row % 2) * 1.3; x < 34; x += 2.7) {
    const d = hypot(x, z - RING.z) / 35, path = max(0, 1 - abs(x - (z - 186) * .42) / 5), lost = d > 1 ? 1 : .05 + .75 * d * d - path * .5;
    if (r() < lost || hypot(x - CAMP.x, z - CAMP.z) < 6) continue;
    const y = g(x, z) + m.spread(.035, .062), tilt = d > .55 ? .013 : .006;
    flag(x + m.spread(-.025, .025), y - .25, z, 2.57 - r() * .12, .5, 2.16 - r() * .1, r() < .25 ? TONE.warm : r() < .3 ? TONE.dark : TONE.pale, { surf:SLAB, tone:.28, rx:m.spread(-tilt, tilt), rz:m.spread(-tilt, tilt), ry:m.spread(-.03, .03) });
  }
  // 弧形柱列，由角塔兩側伸出，留出南面的入口
  for (const s of [1, -1]) for (let i = 0; i < 8; i++) {
    const a = PI - (.98 + i * .2), x = s * RING.r * sin(a), z = RING.z - RING.r * cos(a) * .92 - 6, y = g(x, z), full = [1, 1, .55, 1, .3, 1, .72, .18][(i + (s > 0 ? 0 : 3)) % 8], h = 9.5 * full;
    m.group(x, y, z, atan2(-x, RING.z - z), () => {
      m.box(0, .35, 0, 3, 1.5, 3, TONE.dark, { surf:BLOCK }); m.drum(0, 1.1, 0, 1.25, .5, TONE.pale, 10, 1.05, { surf:CARVED }); m.drum(0, 1.6, 0, .95, h, TONE.wall, 10, .95 - .13 * full, { surf:CARVED });
      if (full === 1) { m.drum(0, 1.6 + h, 0, .85, .8, TONE.pale, 8, 1.35, { surf:CARVED }); m.box(0, 2.7 + h, 0, 2.9, .6, 2.9, TONE.pale, { surf:CARVED }); m.lathe(0, 3 + h, 0, [[1, 0], [.5, .5], [.75, 1.3], [.4, 2.2], [0, 2.6]], TONE.warm, 6, { surf:CARVED, smooth:false }); m.ivy(0, 1.2, 1.05, 1.7, 5, { up:true, lean:-.1 }); }
      else { m.rubble(0, 1.5 + h, 0, 1.2, TONE.wall); const q = m.spread(2.4, 3.4); m.rod([q, .75, m.spread(-2, 2)], [q + m.spread(1.5, 2.5), .8, m.spread(2, 4)], 1.75, 1.75, TONE.wall, { surf:CARVED, round:9 }); for (let j = 0; j < 4; j++) m.rubble(m.spread(-3, 3), 0, m.spread(1.6, 4), m.spread(.4, 1.1)); }
    });
    solids.push({ kind:'box', x, z, w:3, d:3, turn:atan2(-x, RING.z - z), y0:y - 1, y1:y + 1.1 }, { kind:'drum', x, z, r:1.05, y0:y, y1:y + 1.6 + h });
  }
  // 參道：路面殘石、路緣、成對的石柱火盆
  for (const p of way(kit, 92, 236, 2.4)) for (const s of [1, -1]) {
    const e = 3.9 + r() * .3, x = p.x + p.dz * s * e, z = p.z - p.dx * s * e; if (r() < .72) flag(x, g(x, z) - .115, z, .55, .55, 2.1 * m.spread(.7, 1), TONE.dark, { surf:SLAB, ry:atan2(p.dx, p.dz), rz:m.spread(-.08, .08), tone:.3 });
    for (let i = 0; i < 2; i++) if (r() < .5 - (p.s - 92) / 420) { const o = s * (i * 1.8 + .9 + r() * .3), u = p.x + p.dz * o, v = p.z - p.dx * o; flag(u, g(u, v) - .195, v, 1.6, .5, 1.9, r() < .3 ? TONE.warm : TONE.pale, { surf:SLAB, ry:atan2(p.dx, p.dz) + m.spread(-.06, .06), tone:.25 }); }
  }
  for (const [i, p] of way(kit, 98, 230, 26).entries()) for (const s of [1, -1]) {
    const x = p.x + p.dz * s * 6.4, z = p.z - p.dx * s * 6.4, y = g(x, z), broken = (i * 2 + (s > 0 ? 1 : 0)) % 5 === 3;
    m.group(x, y, z, atan2(p.dx, p.dz), () => {
      m.box(0, .3, 0, 2.3, 1.2, 2.3, TONE.dark, { surf:BLOCK }); if (broken) { m.box(0, 1.8, 0, 1.5, 1.9, 1.5, TONE.wall, { surf:BLOCK }); m.rubble(.1, 2.6, 0, 1); m.box(-2.2 * s, .5, 1.4, 1.4, 1.4, 3, TONE.wall, { surf:BLOCK, ry:.5, rz:.2 }); }
      else { for (const [y0, w, h] of [[.9, 1.6, 3.4], [4.3, 2.1, .5]]) m.box(0, y0 + h / 2, 0, w, h, w, y0 > 2 ? TONE.pale : TONE.wall, { surf:y0 > 2 ? CARVED : BLOCK }); m.box(0, 2.8, .82, .5, 1.7, .1, TONE.deep, { surf:CARVED, extra:.5 }); brazier(m, 0, 4.8, 0, .8); m.ivy(.2, .3, 1.1, 1.3, 2.6, { up:true, lean:-.2 }); }
    });
    solids.push({ kind:'box', x, z, w:2.1, d:2.1, turn:atan2(p.dx, p.dz), y0:y - 1, y1:y + (broken ? 2.8 : 5) });
    if (!broken) fires.push([x, y + 6.5, z]);
  }
  return { solids, fires };
}

// 營地。沿用路旁景物的帳篷、木箱和營火
export function camp(kit) {
  const p = builder(kit, 8101, 1), g = (x, z) => kit.height(x + CX, z + CZ), solids = [], V = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  const put = (x, z, ry, run, s = 1, box = null) => {
    const u = CAMP.x + x, v = CAMP.z + z, y = g(u, v); p.within(new THREE.Matrix4().compose(new THREE.Vector3(u, y, v), new THREE.Quaternion().setFromAxisAngle(up, ry), V.clone().multiplyScalar(s)), run);
    if (box) solids.push({ kind:'box', x:u, z:v, w:box[0], d:box[1], turn:ry, y0:y - .5, y1:y + box[2] });
  };
  put(0, 0, 0, () => { firepit(p); tripod(p); }, 1.15, [1.4, 1.4, .5]);
  put(-4.8, -2.6, 1.05, () => tent(p), 1.25, [2.6, 3.4, 1.9]); put(-4.4, 3.4, 2.1, () => tent(p), 1.2, [2.6, 3.3, 1.9]); put(1.2, -5.4, .1, () => tent(p), 1.25, [2.6, 3.4, 1.9]);
  put(2.6, .8, PI / 2 + .2, () => logseat(p), 1, [2, .5, .44]); put(-.4, 2.7, .15, () => logseat(p), 1, [2, .5, .44]);
  put(4.6, -3.8, -.4, () => stores(p), 1.1, [2.3, 1.2, 1.1]); put(4.9, 3.4, .5, () => { crate(p, 0, .3, 0, .2, .6); crate(p, .75, .27, .2, -.3, .54); crate(p, .2, .85, 0, .6, .5); }, 1.2, [1.7, 1, 1.3]);
  put(-1.6, -6.4, 0, () => pennon(p), 1.35); put(6.2, -.6, -.9, () => pennon(p), 1.2);
  // 武器架：三枝長槍、兩面盾
  put(-1.6, 5.6, PI, () => {
    for (const s of [1, -1]) p.log('#6f4f35', [s * 1.1, -.2, 0], [s * 1.1, 1.35, 0], .05); p.log('#6f4f35', [-1.2, 1.2, 0], [1.2, 1.2, 0], .045);
    for (const x of [-.7, -.2, .35]) { p.log('#a98a60', [x, 0, .45], [x + .06, 2.5, -.22], .024); p.turned('#aab4bc', [[.02, 0], [.07, .12], [0, .42]], 5, x + .06, 2.48, -.21); }
    for (const [x, hex] of [[-.55, '#3f6fa8'], [.75, '#a8483a']]) p.turned(hex, [[.5, 0], [.44, .06], [.14, .1], [.12, .17], [0, .19]], 14, x, .52, .42, { rx:PI / 2 - .3 });
  }, 1.1, [2.4, .5, 1.3]);
  // 帳外石縫較深。草根順著接縫生長，營火和營地中央保留踩出的空地。
  for (let row = 8; row <= 20; row++) for (let i = 3; i < 11; i++) {
    const x = -34 + (row % 2) * 1.3 + i * 2.7, z = 187.2 + row * 2.3 + 1.15;
    const r = hypot(x - CAMP.x, z - CAMP.z);
    if (r < 6.3 || r > 20 || p.random() < .46) continue;
    const length = p.spread(.34, 1.1);
    for (let k = 0; k < 5; k++) {
      const u = x + p.spread(-length, length), v = z + p.spread(-.07, .07), y = g(u, v), h = p.spread(.08, .235);
      p.leaves(k % 2 ? '#42542a' : '#736a37', u, y + .028, v, .07, .02, .04, 6, h, [0, 1, 0], { up:.1 });
      if (!k && length > .7) p.rock('#8d8874', u, y, v, .32, .19, .21);
    }
  }
  return { geometry:p.finish(), solids };
}
export { cos, min, METAL };
