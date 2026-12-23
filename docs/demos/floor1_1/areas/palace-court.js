// 黑鐵宮四周的前庭：石板、草坪、樹籬、矮牆和樹。
import * as THREE from 'three';
import { at } from './palace-tools.js?v=4';
import { treeLibrary } from '../../floor-001/vegetation/trees.js';
import { windClock } from '../../floor-001/vegetation/wind.js';

const { sin, sqrt, max, hypot, atan2, ceil, PI } = Math;

export function buildCourt(kit, S, group) {
  const solids = [];
  const { box, lathe, sheet, face } = S, [centre, half] = kit.town.palace, R = kit.plazaR, X = half + 8, north = R - 4, south = centre + half + 10;
  const clear = R + 2.2, random = kit.randomizer(117), here = at(0, 0, 0);
  // 廣場圓形範圍歸 plaza 區，草坪沿圓弧收邊。石板由 north 起，迴廊的台面蓋住重疊部分。
  const arc = (r, x0, x1, n = 14) => Array.from({ length:n + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / n; return [x, max(north, sqrt(max(0, r * r - x * x)))]; });
  const flat = (tone, points, y) => {
    const list = THREE.ShapeUtils.triangulateShape(points.map(p => new THREE.Vector2(...p)), []);
    for (const t of list) {
      const [a, b, c] = t.map(i => [points[i][0], y, points[i][1]]);
      const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
      face(tone, here, up ? [a, b, c] : [a, c, b]);
    }
  };
  flat('paving', [[-X, north], [X, north], [X, south], [-X, south]], .02);

  const solid = (x, z, w, d, turn, y1, y0 = 0) => solids.push({ kind:'box', x, z, w, d, turn, y0, y1 });
  // 草坪：石邊、草面，邊緣可加樹籬
  function bed(points, hedge = []) {
    const n = points.length;
    let area = 0;
    points.forEach((p, i) => { const q = points[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
    flat('lawn', points, .2);
    for (let i = 0; i < n; i++) {
      const p = points[i], q = points[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], l = hypot(dx, dz);
      const m = at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, atan2(-dz, dx));
      box('stone', m, l + .3, .3, .36, 'fbt', 0, 0, 0, 1);
      if (hedge.includes(i)) solid((p[0] + q[0]) / 2 - dz / l * 1.15 * (area > 0 ? 1 : -1), (p[1] + q[1]) / 2 + dx / l * 1.15 * (area > 0 ? 1 : -1), l - .8, 1.2, atan2(-dz, dx), 1.3);
      if (hedge.includes(i)) green(p, q, area > 0 ? 1 : -1, hedge.includes(i - 1) ? 0 : .4, hedge.includes(i + 1) ? 0 : .4);
    }
  }
  // 修剪過的樹籬：圓角剖面，沿線輕微起伏
  function green(p, q, inward, open, close) {
    const dx = q[0] - p[0], dz = q[1] - p[1], l = hypot(dx, dz), steps = max(1, ceil(l / 1.6));
    const nx = -dz / l * inward, nz = dx / l * inward, outline = [[-.55, .1], [-.62, .8], [-.42, 1.18], [0, 1.28], [.42, 1.18], [.62, .8], [.55, .1]];
    const ring = Array.from({ length:steps + 1 }, (_, i) => {
      const t = open + (l - open - close) * i / steps, end = i && i < steps || (i ? !close : !open) ? 1 : .86;
      return outline.map(([o, y]) => { const d = 1.15 + o * end * (.95 + .12 * random()), h = y * (end * .5 + .5) * (.96 + .09 * random()); return [p[0] + dx / l * t + nx * d, h, p[1] + dz / l * t + nz * d]; });
    });
    const lit = inward > 0 ? (a, b, c, d) => [a, d, c, b] : (a, b, c, d) => [a, b, c, d];
    for (let i = 0; i < steps; i++) for (let j = 1; j < outline.length; j++) face('hedge', here, lit(ring[i][j - 1], ring[i + 1][j - 1], ring[i + 1][j], ring[i][j]));
    for (const e of [0, steps]) for (let j = 1; j < outline.length - 1; j++) { const f = [ring[e][0], ring[e][j], ring[e][j + 1]]; face('hedge', here, (e === 0) === (inward > 0) ? f.reverse() : f); }
  }
  const trees = [];
  for (const s of [1, -1]) {
    // 前方兩塊草坪沿廣場弧線，外側連到圍牆
    const front = arc(clear, s * 13.2, s * (X - 2), 9);
    bed([...front, [s * (X - 2), 102.6], [s * 13.2, 102.6]], [...front.keys()].slice(0, -1).concat(front.length + 1));
    for (const [x, z] of [[21, 98.6], [31, 96.8], [42, 97.4], [53, 96.6]]) trees.push([s * x, z, 1.35 + .3 * random()]);
    for (const [a, b] of [[118.5, 159], [170.6, 211.5]]) {
      bed([[s * 54.4, a], [s * (X - 2), a], [s * (X - 2), b], [s * 54.4, b]], [3]);
      for (let i = 0; i < 4; i++) trees.push([s * (60.4 + random()), a + 6 + i * (b - a - 12) / 3, 1.3 + .4 * random()]);
    }
    bed([[s * 7.5, south - 7.4], [s * (X - 2), south - 7.4], [s * (X - 2), south - 2], [s * 7.5, south - 2]], [0]);
    for (const x of [14, 26, 38, 50]) trees.push([s * x, south - 4, 1.2 + .3 * random()]);
  }

  // ---- 圍牆：基腳、牆身、壓頂和墩柱
  function fence(x0, z0, x1, z1) {
    const l = hypot(x1 - x0, z1 - z0), yaw = atan2(-(z1 - z0), x1 - x0), m = at((x0 + x1) / 2, 0, (z0 + z1) / 2, yaw), n = max(1, Math.round(l / 9));
    solid((x0 + x1) / 2, (z0 + z1) / 2, l, .8, yaw, 1.6);
    box('base', m, l, .4, .8, 'fbt'); box('stone', m, l, .95, .5, 'fb', 0, .4);
    box('stone', m, l, .1, .74, 'fbu', 0, 1.35); box('stone', m, l, .14, .74, 'fbt', 0, 1.45, 0, .999);
    for (let i = 0; i <= n; i++) post(m.clone().multiply(at(-l / 2 + l * i / n, 0, 0)), 1);
  }
  function post(m, k) {
    box('base', m, 1.15 * k, .55 * k, 1.15 * k, 'fblrt'); box('stone', m, .9 * k, 1.35 * k, .9 * k, 'fblr', 0, .55 * k);
    box('stone', m, 1.14 * k, .16 * k, 1.14 * k, 'fblrtu', 0, 1.9 * k); box('stone', m, 1.14 * k, .34 * k, 1.14 * k, 'fblr', 0, 2.06 * k, 0, .02);
  }
  const E = X - .7, SO = south - .7;
  for (const s of [1, -1]) {
    fence(s * E, north + .7, s * E, SO); fence(s * 7, SO, s * E, SO);
    fence(s * 32, north + .7, s * E, north + .7);
    const gate = at(s * 6.4, 0, SO);
    post(gate, 1.7); solid(s * 6.4, SO, 2, 2, 0, 4);
    lamp(gate.clone().multiply(at(0, -.6, 0))); kit.addLamp(s * 6.4, SO, { y:4.3, radius:13 });
  }

  // ---- 引道旁的燈柱
  for (const s of [1, -1]) for (const z of [97.5]) {
    const m = at(s * 11.9, 0, z);
    lathe('base', m, [[.55, 0], [.55, .5], [.35, .7]], { n:8 }); lathe('dark', m, [[.2, .7], [.13, 1.2], [.1, 4], [.26, 4.2], [.26, 4.35]], { n:8 });
    lamp(m); kit.addLamp(s * 11.9, z, { y:4.7, radius:14 });
    solids.push({ kind:'drum', x:s * 11.9, z, r:.55, y0:0, y1:5 });
  }

  // ---- 沿用第 1 層的橡樹，樹葉隨風輕擺
  const { geometry, material } = treeLibrary()('oak', 0, 1);
  const mesh = new THREE.InstancedMesh(geometry, material, trees.length), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4();
  trees.forEach(([x, z, k], i) => mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(x, .18, z), q.setFromAxisAngle(up, i * 2.4), new THREE.Vector3(k, k * (1 + .12 * sin(i * 5)), k))));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  for (const [x, z, k] of trees) solids.push({ kind:'drum', x, z, r:.3 * k, y0:0, y1:4 });
  return { sway:windClock, solids };

  // 燈罩、底托和銅蓋
  function lamp(m) {
    lathe('dark', m, [[.12, 4.2], [.3, 4.3], [.3, 4.4]], { n:6 }); lathe('lantern', m, [[.2, 4.35], [.3, 5.05]], { n:6 });
    lathe('brass', m, [[.42, 5.05], [.42, 5.15], [.14, 5.5], [.001, 5.95]], { n:6 });
  }
}
