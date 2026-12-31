// 高台外緣：砌石擋土牆、臨谷的岩面、矮牆、三個城門、下谷的石階和吊橋。
import * as THREE from 'three';
import { spun, PAINT, PLASTER, STONE, TILE, WOOD, METAL, CLOTH, BLOCK, CARVE, ROCK, OAK, DARK, PALE, IRON, CREAM, GREY, CLIFF, ROPE } from './tolbana-kit.js';
import { BRIDGE, DECKS, GATES, deckY, edge, mix, smooth } from '../../shared/villages/tolbana-plan.js';
import { lamp, roof } from './tolbana-house.js';
import { leaf } from '../../shared/villages/horunka-house.js';

const { sin, cos, PI, hypot, atan2, max, min, abs, round, floor } = Math;
const hash = (i, j) => { const s = sin(i * 127.1 + j * 311.7) * 43758.5453; return s - floor(s); };
const noise = (x, y) => { const i = floor(x), j = floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
export const nearGate = (x, z, more = 0) => GATES.find(G => hypot(x - G.x, z - G.z) < G.wide / 2 + more);
const bridgeEnd = (x, z) => abs(z) < 4 && (abs(x - BRIDGE.x0) < 3 || abs(x - BRIDGE.x1) < 3);
const kitRandom = seed => { let s = 40 + seed * 91; return () => (s = s * 16807 % 2147483647) / 2147483647; };
// 石階所在的一段牆不放扶壁
const STAIR = { deck:0, t:.335 };

// 高台的輪廓。detail 為每段分割數；同一函數供遠景使用
export function rampart(m, g, D, k, steps, wall = CREAM) {
  const n = D.n * k, at = [], run = [0];
  for (let i = 0; i <= n; i++) { at.push(edge(D, i / n)); if (i) run.push(run[i - 1] + hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1])); }
  const wild = i => { const e = at[i], q = i / n * PI * 2; return max(e[4], nearGate(e[0], e[1], 2.5) ? 0 : smooth(.60, .72, noise(3.5 + 2.6 * cos(q) + D.x, 3.5 + 2.6 * sin(q)))); };
  const point = (i, v) => {
    const [x, z, nx, nz, gap] = at[i], w = wild(i), foot = g(x + nx * 1.6, z + nz * 1.6) - 1, bump = w * (noise(run[i] * .22, v * 3 + D.x) - .32) * 2.6 * sin(min(1, v * 1.5) * PI * .5), out = v * max(0, -foot) * mix(.07, .20, w) + bump;
    const deep = out + v * 8.2, ox = x + nx * mix(out, deep, gap), oz = z + nz * mix(out, deep, gap), slope = v < .06 ? 0 : g(ox, oz) + .18 + .5 * noise(run[i] * .35, v * 5) * sin(v * PI) - (v > .97 ? .7 : 0);
    return [ox, mix(v * foot, min(0, slope), gap), oz, run[i], v * foot];
  };
  // 牆和岩面分開兩種表面，交界處略微重疊
  let from = 0; const rocky = i => wild(min(n, i)) > .5;
  for (let i = 1; i <= n; i++) if (i === n || rocky(i) !== rocky(from) || i - from >= 24) { const a = from, c = i - from, rock = rocky(from); m.sheet(c, steps, (u, v) => point(a + round(u * c), 1 - v), rock ? CLIFF : wall, { surf:rock ? ROCK : BLOCK, flip:true }); from = i; }
  // 網格上的實際表面：s 為沿牆的位置（可帶小數），v 由牆頂 0 到谷底 1
  const surface = (s, v) => { const i = min(n - 1, floor(s)), a = s - i, r = min(steps - 1, floor(v * steps)), b = v * steps - r, p = point(i, r / steps), q = point(i + 1, r / steps), c = point(i, (r + 1) / steps), d = point(i + 1, (r + 1) / steps); return [0, 1, 2].map(k => mix(mix(p[k], q[k], a), mix(c[k], d[k], a), b)); };
  return { at, run, wild, n, point, surface };
}

export function walls(decks, g, random, tufts) {
  const solids = [], lamps = [], block = (x, z, w, d, turn, y0, y1) => solids.push({ kind:'box', x, z, w, d, turn, y0, y1 });
  DECKS.forEach((D, side) => {
    const m = decks[side]; let E; m.far(() => { E = rampart(m, g, D, 2, 7); }); const c = D.n;
    // 臨谷岩面的碰撞：每格一片斜面，與看到的岩面同高
    for (let i = 0; i < c * 2; i++) if (E.at[i][4] > .35 && E.at[i + 1][4] > .35) for (let r = 0; r < 14; r++) {
      const a = E.surface(i + .5, r / 14), b = E.surface(i + .5, (r + 1) / 14 - 1e-6), d = hypot(b[0] - a[0], b[2] - a[2]); if (a[1] - b[1] > d * 1.6 || b[1] > a[1] + .6) continue;
      const p = E.surface(i, (r + .5) / 14), q = E.surface(i + 1 - 1e-6, (r + .5) / 14); solids.push({ kind:'ramp', x:(a[0] + b[0]) / 2, z:(a[2] + b[2]) / 2, w:hypot(q[0] - p[0], q[2] - p[2]) + .04, d:d + .02, turn:atan2(b[0] - a[0], b[2] - a[2]), y0:b[1], y1:a[1] });
    }
    // 岩縫裡的灌木：大小不一的幾叢連在一起，根部埋入岩面
    { const pick = kitRandom(side); for (let i = 2; i < c * 2 - 6; i += 4 + floor(pick() * 5)) if (E.at[i][4] > .6 && E.at[i + 3][4] > .6) {
      const v0 = .22 + pick() * .5, s0 = i + 1.2 + pick(), [x0, , z0] = E.surface(s0, v0); if (abs(z0) < 4) continue;
      // 草皮：中央朝上、邊緣順着坡面，着色器便會由草漸變為岩石
      const R = Array.from({ length:12 }, () => .75 + pick() * .55), on = (a, r) => E.surface(max(0, min(c * 2 - .01, s0 + cos(a) * r * .62)), max(.02, min(.95, v0 + sin(a) * r * .13))), at = [], nn = [], up = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
      const slope = (a, r) => { const p = on(a, r), q = on(a + .5, r), o = on(a, 0); e1.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); e2.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]); up.crossVectors(e1, e2).normalize(); return up.y < 0 ? [-up.x, -up.y, -up.z] : [up.x, up.y, up.z]; };
      for (let r = 0; r < 3; r++) for (let j = 0; j < 12; j++) { const put = (jj, rr) => { const k = jj % 12, a = k / 12 * PI * 2, d = R[k] * rr * .62, p = on(a, d), n = rr < 3 ? [0, 1, 0] : slope(a, d); at.push(p[0], p[1] + (rr < 3 ? .05 : .012), p[2]); nn.push(...n); }; for (const [jj, rr] of [[j, r], [j, r + 1], [j + 1, r + 1], [j, r], [j + 1, r + 1], [j + 1, r]]) put(jj, rr); }
      const patch = new THREE.BufferGeometry(); patch.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); patch.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); m.far(() => m.add(patch, CLIFF, { surf:ROCK, smooth:true, tone:0 }));
      // 靠攏的幾叢，旁邊有草和半埋的石
      for (let k = 0; k < 3; k++) { const [x, y, z] = on(k * 2.3 + v0 * 9, k ? .62 : 0); tufts.push([x, z, y, [.66, .46, .36][k] * (.85 + pick() * .4)]); }
      for (let k = 0; k < 4; k++) { const [x, y, z] = on(k * 1.7 + 1, .9 + pick() * .5), r = .14 + pick() * .2; m.add(new THREE.IcosahedronGeometry(r, 0).scale(1.2, .8, 1), CLIFF, { surf:ROCK, x, y:y + r * .15, z, ry:pick() * 6, rx:pick() }); }
      for (let k = 0; k < 16; k++) { const [x, y, z] = on(pick() * 6.3, .5 + pick() * .9); for (let j = 0; j < 2; j++) leaf(m, x, y - .03, z, .3 + pick() * .3, .07, pick() * 6.3, 1.05, ['#6f9c3a', '#89a94a', '#5e8a34'][k % 3]); }
    } }
    let nextButt = 0;
    for (let i = 0; i < c; i++) {
      const a = E.at[i * 2], b = E.at[i * 2 + 2], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz), turn = atan2(-dz, dx), nx = E.at[i * 2 + 1][2], nz = E.at[i * 2 + 1][3], foot = g(x + nx * 1.6, z + nz * 1.6), gap = E.at[i * 2 + 1][4];
      // 填平邊坡的地台，供站立
      const deep = gap > .5 ? 3 : 10; block(x - nx * deep / 2, z - nz * deep / 2, l + .8, deep, turn, min(foot, -1) - 1, 0);
      if (nearGate(x, z, 1.2) || bridgeEnd(x, z)) continue;
      const rock = E.wild(i * 2 + 1) > .5, gx = x - nx * .35, gz = z - nz * .35, stair = side === STAIR.deck && abs(i / c - STAIR.t) < .006;
      if (stair) continue;
      // 矮牆：城門旁較高
      const near = GATES.reduce((v, G) => min(v, hypot(x - G.x, z - G.z)), 1e9), tall = near < 13 ? 2.5 : 1.02 + .1 * sin(i * 1.7);
      block(gx, gz, l + .3, .6, turn, -.6, max(tall, 1.05));
      if (gap > .5 && i % 2 === 0 || rock && i % 5 === 4) { // 臨谷處改用木欄
        m.group(gx, 0, gz, turn, () => { for (const s of [-1, 0]) m.box(s * l / 2, .55, 0, .17, 1.2, .17, OAK); for (const y of [.5, .95]) m.rod([-l / 2 - .1, y, 0], [l / 2 + .1, y + (random() - .5) * .08, 0], .09, .11, PALE); });
      } else m.group(gx, 0, gz, turn, () => {
        m.far(() => { m.sheet(1, 1, (u, v) => [(u - .5) * (l + .1), -.3 + v * (tall + .3), .27, E.run[i * 2] + u * l, v * tall], CREAM, { surf:BLOCK }); m.sheet(1, 1, (u, v) => [(.5 - u) * (l + .1), -.3 + v * (tall + .3), -.27, E.run[i * 2] + u * l, v * tall], CREAM, { surf:BLOCK }); });
        const k = round(l / .8); for (let j = 0; j < k; j++) m.box(-l / 2 + (j + .5) * l / k, tall + .06, 0, l / k - .025, .17 + random() * .05, .74, '#c7b999', { surf:PAINT, tone:.22, ry:(random() - .5) * .02 });
      });
      if (!rock && E.run[i * 2] > nextButt && foot < -3 && !(side === STAIR.deck && abs(i / c - STAIR.t) < .055)) { // 扶壁
        nextButt = E.run[i * 2] + 13 + random() * 7; const h = -foot + .4, t = atan2(nx, nz);
        m.group(x, 0, z, t, () => m.far(() => { for (let j = 0; j < 3; j++) { const y = foot - .6 + j * h / 3; m.sheet(3, 1, (u, v) => { const p = [[-.9, 0], [-.8, .5 + (3 - j) * .55], [.8, .5 + (3 - j) * .55], [.9, 0]][round(u * 3)]; return [p[0], y + v * h / 3 * 1.02, p[1], u * 4, y + v * h / 3]; }, CREAM, { surf:BLOCK, smooth:false }); m.box(0, y + h / 3 + .04, .3 + (3 - j) * .28, 1.75, .16, .5 + (3 - j) * .56, '#c7b999', { surf:PAINT, rx:.35 }); } }));
      }
      // 牆腳的落石和灌木
      if (gap < .5 && random() < .55) { const r = .5 + random() * 1.1, o = 2 + random() * 2.6, px = x + nx * o, pz = z + nz * o; if (!nearGate(px, pz, 5)) { m.add(new THREE.IcosahedronGeometry(r, 1).scale(1.2, .75, 1), CLIFF, { surf:ROCK, x:px, y:g(px, pz) + r * .1, z:pz, ry:random() * 6, rx:random() * .5 }); if (r > 1) solids.push({ kind:'drum', x:px, z:pz, r:r * .9, y0:g(px, pz) - 1, y1:g(px, pz) + r * .7 }); } }
      if (random() < .5) tufts.push([x - nx * (1 + random()), z - nz * (1 + random())]);
      if (gap < .5 && random() < .6) { const o = 2.2, px = x + nx * o, pz = z + nz * o; tufts.push([px, pz, g(px, pz)]); }
    }
  });

  // 橋頭兩旁的木欄，接上缺口
  let m = decks[1]; for (const [x, l] of [[BRIDGE.x0 + .15, 2.9], [BRIDGE.x1 - .15, 3.9]]) for (const s of [1, -1]) { const z = s * (1.95 + l / 2); block(x, z, .3, l, 0, -.6, 1.05); for (const e of [-1, 1]) m.box(x, .55, z + e * l / 2, .17, 1.2, .17, OAK); for (const y of [.5, .95]) m.box(x, y, z, .09, .11, l + .1, PALE); }

  // ---- 城門。局部 +Z 朝城外
  const pillar = (x, z, w, d, h, y0 = -1.5) => m.group(x, 0, z, 0, () => { for (const [ry, l, o] of [[0, w, d], [PI, w, d], [PI / 2, d, w], [-PI / 2, d, w]]) m.sheet(1, 1, (u, v) => { const a = (u - .5) * l, y = y0 + v * (h - y0), c = cos(ry), s = sin(ry); return [a * c + o / 2 * s, y, -a * s + o / 2 * c, u * l + ry, y]; }, CREAM, { surf:BLOCK }); m.box(0, h + .08, 0, w + .3, .22, d + .3, '#c7b999', { surf:PAINT }); m.box(0, h - .45, 0, w + .14, .14, d + .14, '#c7b999', { surf:PAINT }); });
  const arch = (half, y, depth, wide) => { // 拱石和拱背
    // 楔形拱石沿半徑收口。中央拱心石向兩面突出，拱腹沒有方塊交疊。
    const n = 13;
    for (let i = 0; i < n; i++) {
      const key = i === 6, lo = i * PI / n + .002, hi = (i + 1) * PI / n - .002;
      const inner = half + .025, outer = half + (key ? .73 : .58), len = depth + (key ? .34 : (i % 2) * .075);
      const corner = (a, r) => new THREE.Vector2(-cos(a) * r, y + sin(a) * r);
      const stone = new THREE.Shape([corner(lo, inner), corner(hi, inner), corner(hi, outer), corner(lo, outer)]);
      const geo = new THREE.ExtrudeGeometry(stone, { depth:len, bevelSegments:1, bevelSize:.018, bevelThickness:.025 });
      m.add(geo, key ? '#dfd1ae' : i % 2 ? '#c9bb9c' : '#b9aa8c', { z:-len / 2, surf:CARVE, tone:.16 });
    }
    for (const s of [1, -1]) m.sheet(12, 1, (u, v) => { const a = u * PI, x = -cos(a) * (half + .5), y0 = y + sin(a) * (half + .5); return [mix(x, x / (half + .5) * wide, v), mix(y0, y + half + 1.1, v), s * depth * .45, x, mix(y0, y + half + 1.1, v)]; }, CREAM, { surf:BLOCK });
  };
  for (const G of GATES) {
    m = decks[G.id === 'east' ? 1 : 0]; const half = G.wide / 2, w = 2.4, p = half + w / 2;
    m.group(G.x, 0, G.z, G.turn, () => m.far(() => {
      if (G.id === 'main') { // 門樓：拱門上有木架樓層和陡瓦頂
        for (const s of [1, -1]) pillar(s * p, 0, w, 4.6, 4.9, -3); arch(half, 2.35, 4.5, half + .05); m.box(0, half + 3.62, 0, G.wide + w * 2, .3, 4.9, '#c7b999', { surf:PAINT }); m.box(0, half + 2.8, 0, G.wide, .06, 4.4, PALE);
        const y = half + 3.75, W = G.wide + w * 2 - .5; m.box(0, y + 1.25, 0, W, 2.5, 4.7, '#efdfba', { surf:PLASTER, extra:y + 2.6, tone:0 });
        for (const s of [1, -1]) { for (const yy of [.1, 1.15, 2.4]) m.box(0, y + yy, s * 2.37, W + .1, .2, .14, DARK); for (let i = 0; i <= 6; i++) m.box(-W / 2 + .1 + i * (W - .2) / 6, y + 1.25, s * 2.38, .2, 2.5, .14, DARK); for (const i of [1, 2, 3, 4]) { const x = -W / 2 + (i + .5) * W / 6; m.box(x, y + 1.78, s * 2.36, .8, .95, .05, '#22323a', { surf:7, glow:-1 }); m.box(x, y + 1.78, s * 2.4, .05, .95, .05, PALE); } for (const i of [0, 5]) m.rod([-W / 2 + i * W / 6 + .1, y + .2, s * 2.36], [-W / 2 + (i + 1) * W / 6 - .1, y + 2.3, s * 2.36], .13, .12, DARK); }
        roof(m, { across:4.9, length:W, H:y + 2.5, rise:3.5, hex:'#dc6535', trim:'#6a4a30', seed:3 }); for (const e of [1, -1]) m.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-2.4, 0], [2.4, 0], [1.1, 1.7], [-1.1, 1.7]].map(q => new THREE.Vector2(...q))), { depth:.2, bevelEnabled:false }).rotateY(PI / 2), '#efdfba', { surf:PLASTER, extra:20, x:e > 0 ? W / 2 - .2 : -W / 2, y:y + 2.45 });
        // 屋脊上的小風車，和鎮上的旗
        for (const s of [1, -1]) { m.rod([s * (half + .4), 4.3, 2.3], [s * (half + .4), 4.3, 3.6], .07, .07, IRON, { surf:METAL }); m.sheet(3, 6, (u, v) => [s * (half + .4), 4.25 - (1 - v) * 2.3 + (abs(u - .5) * 2 < .99 ? 0 : .35) * (v < .1 ? 1 : 0), 2.5 + u * 1, u, v], s > 0 ? '#c4502f' : '#e8c777', { surf:CLOTH, extra:.05 }); lamp(m, s * (half - .05), 2.75, 2.55); }
      } else if (G.id === 'north') { // 兩座圓塔
        for (const s of [1, -1]) { spun(m, s * (half + 1.6), 0, 0, [[2.0, -3], [1.75, .3], [1.62, 5.4], [1.95, 5.8], [1.95, 6.6]], CREAM, 14, { surf:BLOCK }); spun(m, s * (half + 1.6), 6.5, 0, [[2.35, 0], [1.9, .5], [1.05, 2.1], [.05, 4.4]], '#d2612f', 14, { surf:TILE }); m.rod([s * (half + 1.6), 10.7, 0], [s * (half + 1.6), 11.8, 0], .05, .05, IRON, { surf:METAL }); lamp(m, s * (half + .1), 2.7, 1.6); for (const a of [0, PI]) m.group(s * (half + 1.6), 0, 0, a, () => m.box(0, 3.9, 1.66, .16, 1.1, .1, '#2a2520', { surf:PAINT })); }
        arch(half, 1.9, 1.7, half + .4); m.box(0, half + 3.1, 0, G.wide + .6, .26, 2, '#c7b999', { surf:PAINT });
      } else { // 小鐘門
        for (const s of [1, -1]) { pillar(s * (half + .7), 0, 1.5, 1.6, 3.9, -3); lamp(m, s * (half - .1), 2.7, 1); } arch(half, 1.9, 1.5, half + .3);
        const y = half + 3; m.box(0, y + .05, 0, G.wide + 3, .3, 1.8, '#c7b999', { surf:PAINT }); for (const s of [1, -1]) m.box(s * .75, y + .95, 0, .4, 1.7, .9, CREAM, { surf:STONE });
        m.lathe(0, y + .45, 0, [[.42, 0], [.33, .16], [.25, .55], [.1, .74], [.02, .78]], '#b98a42', 12, { surf:METAL }); m.rod([-.6, y + 1.3, 0], [.6, y + 1.3, 0], .08, .08, OAK); for (const s of [1, -1]) m.sheet(1, 1, (u, v) => [(u - .5) * 2.6, y + 1.7 + v * .9, s * (1 - v) * .95, u * 2.6, v * 1.3], '#d9683a', { surf:TILE });
      }
      // 由城門外延伸的石路，貼着地形
      m.sheet(6, 14, (u, v) => { const x = (u - .5) * (G.wide + .4), z = 14 - v * 14.5, c = cos(G.turn), s = sin(G.turn), px = G.x + x * c + z * s, pz = G.z - x * s + z * c, side = abs(u - .5) > .49 ? -.35 : 0, y = max(g(px, pz), z < 1.5 ? -.02 : -9); return [x, y + .07 + side, z, x, z]; }, '#a89a82', { surf:STONE });
      for (const z of [5, 11]) for (const s of [1, -1]) { const c = cos(G.turn), n = sin(G.turn), x = s * (half + 1), px = G.x + x * c + z * n, pz = G.z - x * n + z * c, y = g(px, pz); m.box(x, y + .45, z, .42, 1.3, .42, CREAM, { surf:STONE }); m.add(new THREE.IcosahedronGeometry(.3, 1), '#c7b999', { x, y:y + 1.25, z }); solids.push({ kind:'drum', x:px, z:pz, r:.28, y0:y - 1, y1:y + 1.4 }); }
    }));
    const put = (x, w0, d, y1, y0 = -4) => { const c = cos(G.turn), s = sin(G.turn); block(G.x + x * c, G.z - x * s, w0, d, G.turn, y0, y1); };
    if (G.id === 'main') { for (const s of [1, -1]) put(s * p, w, 4.6, 13); put(0, G.wide, 4.6, 9.5, 5); } else if (G.id === 'north') for (const s of [1, -1]) solids.push({ kind:'drum', x:G.x + s * (half + 1.6) * cos(G.turn), z:G.z - s * (half + 1.6) * sin(G.turn), r:1.75, y0:-4, y1:9 }); else for (const s of [1, -1]) put(s * (half + .7), 1.5, 1.6, 5);
    lamps.push([G.x, G.z, 10, 1]);
  }

  // ---- 由西南牆下到山谷的石階：沿牆而下
  {
    m = decks[0]; const D = DECKS[STAIR.deck], e = edge(D, STAIR.t), tx = -e[3], tz = e[2], w = 2, foot = [e[0] + e[2] * 1.4, e[1] + e[3] * 1.4], N = 5;
    let y = 0, px = foot[0], pz = foot[1]; block(px, pz, 2.6, 2.8, atan2(e[2], e[3]), -9, 0); m.group(px, 0, pz, atan2(e[2], e[3]), () => { m.box(0, -4.5, 0, 2.6, 9, 2.8, CREAM, { surf:STONE, tone:0 }); m.box(0, .02, 0, 2.7, .1, 2.9, '#b9aa8c', { surf:PAINT }); });
    // 沿外緣逐段下行，每段對準牆的切線
    let q = STAIR.t; for (let s = 0; s < 6 && y > -9; s++) {
      const t0 = q + (s ? 0 : .0035), step = .0085, a = edge(D, t0, 1.35 + (s ? .1 * s : 0)), b = edge(D, t0 + step, 1.35 + .1 * (s + 1)), l = hypot(b[0] - a[0], b[1] - a[1]), ground = g((a[0] + b[0]) / 2 + e[2] * .6, (a[1] + b[1]) / 2 + e[3] * .6), y1 = max(y - l * .55, ground - .4), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, turn = atan2(b[0] - a[0], b[1] - a[1]);
      solids.push({ kind:'ramp', x:cx, z:cz, w, d:l + .3, turn, y0:y1, y1:y });
      m.group(cx, 0, cz, turn, () => { const k = max(1, round((y - y1) / .18)); for (let i = 0; i < k; i++) { const top = y - (i + .5) * (y - y1) / k; m.box(0, (top - 9.5) / 2, -l / 2 + (i + .5) * l / k, w, top + 9.5, l / k + .02, i % 3 ? CREAM : '#bfb092', { surf:STONE, tone:.08 }); } });
      y = y1; q = t0 + step; if (y1 > y - .01 && y1 <= ground + .05) break;
    }
  }

  // ---- 吊橋
  {
    m = decks[1]; const { x0, x1, z, wide } = BRIDGE, L = x1 - x0, amp = x => .16 * max(0, 4 * (x - x0) / L * (1 - (x - x0) / L)), H = wide / 2 - .05, n = 58;
    for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * L / n; m.box(x, deckY(x) - .02 + (random() - .5) * .025, z + (random() - .5) * .08, L / n - .05, .07, wide - .1 + random() * .16, random() < .15 ? '#7a6248' : PALE, { tone:.4, along:2, extra:amp(x), ry:(random() - .5) * .03 }); }
    const hand = x => deckY(x) + 1.08 + .55 * ((x - (x0 + x1) / 2) / L * 2) ** 2, k = 24;
    for (const s of [1, -1]) for (let i = 0; i < k; i++) {
      const a = x0 + i * L / k, b = a + L / k, c = (amp(a) + amp(b)) / 2, zz = z + s * H;
      m.rod([a, deckY(a) - .1, zz * .96], [b, deckY(b) - .1, zz * .96], .11, .11, ROPE, { round:6, extra:c }); m.rod([a, hand(a), zz + s * .1], [b, hand(b), zz + s * .1], .10, .10, ROPE, { round:6, extra:c }); m.rod([a, (hand(a) + deckY(a)) / 2, zz + s * .05], [b, (hand(b) + deckY(b)) / 2, zz + s * .05], .05, .05, ROPE, { round:4, extra:c });
      m.rod([a, deckY(a) - .1, zz], [a, hand(a), zz + s * .1], .05, .05, ROPE, { round:4, extra:amp(a) }); m.fine(() => m.rod([a, deckY(a) - .05, zz], [b, hand(b), zz + s * .1], .03, .03, '#a88d60', { round:3, extra:c }));
    }
    for (const [x, d] of [[x0, -1], [x1, 1]]) {
      for (const s of [1, -1]) { const zz = z + s * (H + .25); m.box(x + d * .2, 1.0, zz, .42, 4.6, .42, OAK, { along:1 }); m.box(x + d * .2, .2, zz, 1, 1.1, 1, CREAM, { surf:STONE }); m.add(new THREE.ConeGeometry(.36, .5, 4).rotateY(PI / 4), '#c4552f', { surf:PAINT, x:x + d * .2, y:3.5, z:zz }); m.rod([x + d * .3, 2.9, zz], [x + d * 4.2, .05, zz + s * .8], .1, .1, ROPE, { round:6 }); m.box(x + d * 4.2, .15, zz + s * .8, .5, .6, .5, GREY, { surf:STONE }); lamp(m, x + d * .2, 2.3, zz - s * .4); solids.push({ kind:'box', x:x + d * .2, z:zz, w:.9, d:.9, turn:0, y0:-3, y1:3.3 }); }
      m.box(x + d * .2, 2.85, z, .26, .26, wide + 1.5, OAK); m.box(x + d * .2, 3.1, z, .5, .1, wide + 2, '#c4552f', { surf:PAINT }); m.box(x + d * .7, -.03, z, 1.8, .16, wide + .3, '#b9aa8c', { surf:STONE }); lamps.push([x + d, z, 8, 1]);
    }
    const parts = 12; for (let i = 0; i < parts; i++) { const a = x0 + i * L / parts, b = a + L / parts; solids.push({ kind:'ramp', x:(a + b) / 2, z, w:wide, d:L / parts + .1, turn:PI / 2, y0:deckY(b), y1:deckY(a) }); for (const s of [1, -1]) block((a + b) / 2, z + s * (H + .18), L / parts, .16, 0, deckY((a + b) / 2) - .3, deckY((a + b) / 2) + 1.3); }
    for (const [x, d] of [[x0, -1], [x1, 1]]) block(x + d * .9, z, 2.2, wide + .4, 0, -1, 0);
  }
  return { solids, lamps };
}
