// 黑鐵宮外觀和前庭。北面（Z 負向）朝向廣場。
import * as THREE from 'three';
import { archLine, at, sculptor, plated, leafy, side, steady, KIND } from '../../shared/buildings/palace-tools.js';
import { lean } from '../../shared/buildings/lean.js';
import { buildCourt } from './palace-court.js';
import { buildHall, FLOOR } from './palace-hall.js';
import { palaceSolids } from './palace-solids.js';

const { sin, cos, abs, sqrt, PI } = Math;

export async function build(kit) {
  const { mats } = kit, [centre] = kit.town.palace, group = kit.townGroup();
  // 色調取自共用鐵色，稍為提亮，背光面仍可看清接縫。
  const shade = (mat, k) => mat.color.clone().multiplyScalar(k);
  // 金屬、玻璃、火焰合為一個網格，兩種石材合為一個網格，省下的繪製次數給殿堂使用。
  const state = { time:{ value:0 }, hall:{ value:0 } }, iron = [.43, .42, KIND.metal], still = matchMedia('(prefers-reduced-motion: reduce)');
  const plate = plated(kit, state), green = leafy(mats.grass()), rock = steady(mats.paleStone());
  rock.color.set('#ffffff'); rock.vertexColors = true;
  const T = {
    wall:{ mat:plate, color:shade(mats.iron(), 1.75), plates:true, make:iron }, front:{ mat:plate, color:shade(mats.ironPale(), .8), plates:true, make:iron },
    dome:{ mat:plate, color:shade(mats.ironPale(), .95), plates:true, make:iron }, dark:{ mat:plate, color:shade(mats.ironDark(), 1.6), make:iron },
    pale:{ mat:plate, color:shade(mats.ironPale(), 1.45), make:iron }, rib:{ mat:plate, color:shade(mats.iron(), 2.05), make:iron },
    brass:{ mat:plate, color:mats.brass().color, make:[mats.brass().roughness, mats.brass().metalness, KIND.metal] },
    glass:{ mat:plate, color:mats.glass().color, plates:true, make:[mats.glass().roughness, mats.glass().metalness, KIND.window] },
    flame:{ mat:plate, color:new THREE.Color('#3a1c08'), plates:true, make:[1, 0, KIND.flame] }, lantern:{ mat:plate, color:new THREE.Color('#d8b47a'), make:[.4, 0, KIND.lantern] },
    plug:{ mat:plate, color:new THREE.Color('#05070a'), plates:true, make:[1, 0, KIND.plug] },
    base:{ mat:rock, color:mats.darkStone().color }, stone:{ mat:rock, color:mats.paleStone().color }, paving:{ mat:mats.paving() },
    lawn:{ mat:green, color:mats.grass().color }, hedge:{ mat:green, color:mats.hedge().color },
  };
  const S = sculptor(T), { box, lathe, sheet, hoop, wall, rib, band } = S;
  const Z = centre, spot = (x, y, z, yaw = 0) => at(x, y, Z + z, yaw);
  const NORTH = PI, EAST = PI / 2, SOUTH = 0, WEST = -PI / 2;

  const CORNICE = [[0, 0], [.35, .25], [.35, .6], [1, 1.15], [1, 1.75], [.8, 1.9], [0, 2.1]];
  const COURSE = [[0, 0], [.42, .2], [.42, .75], [0, .95]];
  const PLINTH = [[1, 0], [1, 1.5], [.72, 1.75], [.72, 2.2], [.3, 2.6], [0, 2.62]];
  const FILLET = [[.05, 0], [.5, .05], [.5, .4], [.05, .45]];
  const finial = (x, y, z, k = 1) => {
    const m = spot(x, y, z);
    lathe('brass', m, [[.75, 0], [.8, .25], [.3, .55], [.22, 1], [.62, 1.45], [.62, 1.75], [.2, 2.2], [.13, 3], [.3, 3.3], [.1, 3.65], [.001, 5.4]].map(p => p.map(c => c * k)), { n:8, soft:true });
  };
  // 圓頂：半徑、高、肋數。只建立 from 至 to 的一段。
  function dome(m, r, high, { ribs, n, rows = 9, from = 0, to = PI * 2, wide = .6, lift = .3 }) {
    const line = Array.from({ length:rows + 1 }, (_, i) => { const t = i / rows * PI / 2; return [i === rows ? .001 : r * cos(t), high * sin(t)]; });
    lathe('dome', m, line, { n, from, to, soft:true, round:true, unit:ribs * 4.1 });
    for (let i = 0; i < ribs; i++) {
      const a = (i + .5) / ribs * PI * 2, from2 = (a - from) % (PI * 2);
      if (from2 >= 0 && from2 <= to - from) rib('rib', m, line.slice(0, -1), a, wide, lift);
    }
    lathe('brass', m, [[r + .1, .5], [r + .45, .6], [r + .45, 1], [r - .05, 1.15]], { n, from, to, soft:true });
  }

  // ---- 多邊形翼樓：基座、三層拱窗、壁柱、簷口
  function lobe(x, z, yaw, apothem, n, half, tiers = k => [1, 1, 1], open = -1) {
    const step = PI * 2 / n, w = side(apothem, n), m = spot(x, 0, z, yaw);
    for (let k = -half; k <= half; k++) {
      const [low, mid, high] = tiers(k), lights = [];
      if (low) lights.push({ y:4.6, r:.95, s:3.3, n:3, bars:1 });
      if (mid) lights.push({ y:13.1, r:1.5, s:5.2, bars:3, rim:.38 });
      if (high) for (const q of [-1.35, 1.35]) lights.push({ x:q, y:23.7, r:.68, s:1.9, n:3, bars:1, rim:.24 });
      const y0 = abs(k) <= open ? 24 : 2;
      wall('wall', new THREE.Matrix4().multiplyMatrices(m, at(apothem * sin(k * step), 0, apothem * cos(k * step), k * step)), w, y0, 28.4, lights);
    }
    // open：門廊後面的開間，低處留空
    for (const [a, b] of open < 0 ? [[-half, half]] : [[-half, -open - 1], [open + 1, half]]) {
      band('base', m, apothem, n, a, b, PLINTH);
      for (const y of [10.7, 21.6]) band('dark', m, apothem, n, a, b, COURSE.map(([o, h]) => [o, h + y]));
      band('brass', m, apothem, n, a, b, FILLET.map(([o, h]) => [o, h + 11.75]));
    }
    band('pale', m, apothem, n, -half, half, CORNICE.map(([o, h]) => [o * 1.15, h + 28]));
    lathe('dome', m, [[(apothem + .9) / cos(PI / n), 29.95], [apothem * .9, 30.35]], { n:half * 2 + 1, from:-(half + .5) * step, to:(half + .5) * step });
    const R = apothem / cos(PI / n);
    for (let j = -half; j <= half + 1; j++) {
      if (abs(j - .5) < open + .4) continue;
      const a = (j - .5) * step, p = new THREE.Matrix4().multiplyMatrices(m, at(R * sin(a), 0, R * cos(a), a));
      box('rib', p, 1.05, 25.4, .9, 'flr', 0, 2.6, .12);
      box('pale', p, 1.35, .7, 1.2, 'flrtu', 0, 27.3, .12);
      box('pale', p, 1.4, .6, 1.2, 'flrt', 0, 2.5, .12);
    }
  }
  const C = 33.6, D = 39.4;
  // 正面中央三面被門廊遮住，不開窗
  lobe(0, -34.8, NORTH, 19.4, 20, 6, k => abs(k) < 2 ? [0, 0, 0] : [1, 1, 1], 1);
  lobe(0, 34.8, SOUTH, 19.4, 20, 6);
  lobe(32.5, 0, EAST, 17.3, 18, 5); lobe(-32.5, 0, WEST, 17.3, 18, 5);
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const yaw = Math.atan2(sx, sz);
    lobe(sx * C, sz * D, yaw, 12.2, 12, 4);
    const m = spot(sx * C, 30.2, sz * D);
    lathe('pale', m, [[12, 0], [12, .9], [11.5, 1.1]], { n:36, soft:true });
    dome(at(sx * C, 31, Z + sz * D), 11.6, 9.9, { ribs:12, n:36, rows:8, wide:.75, lift:.32 });
    finial(sx * C, 40.7, sz * D, .75);
  }
  for (const [x, z, yaw, r] of [[0, -34.8, NORTH, 19.4], [0, 34.8, SOUTH, 19.4], [32.5, 0, EAST, 17.2], [-32.5, 0, WEST, 17.2]]) {
    const span = { n:40, from:-2.15, to:2.15 };
    lathe('pale', spot(x, 30, z, yaw), [[r + .25, 0], [r + .25, 1], [r - .3, 1.2]], { ...span, soft:true });
    dome(spot(x, 31, z, yaw), r - .2, r * .8, { ...span, ribs:20, rows:9, wide:.85, lift:.36 });
  }

  // ---- 主體方牆，只在翼樓之間露出
  function bay(m, w, lamps) {
    const lights = lamps.flatMap(x => [{ x, y:4.6, r:1, s:3.3, n:3, bars:1 }, { x, y:13.1, r:1.35, s:5.2, bars:3, rim:.38 }]);
    wall('wall', m, w, 2, 23.4, lights);
    const run = (tone, list) => { for (let i = 1; i < list.length; i++) { const [a, y0] = list[i - 1], [b, y1] = list[i], X = w / 2; S.face(tone, m, [[-X, y0, a], [X, y0, a], [X, y1, b], [-X, y1, b]]); } };
    run('base', PLINTH); run('dark', COURSE.map(([o, h]) => [o, h + 10.7])); run('pale', CORNICE.map(([o, h]) => [o, h + 22.2]));
  }
  for (const s of [1, -1]) for (const [yaw, z] of [[NORTH, -46], [SOUTH, 46]]) bay(spot(s * 19.8, 0, z, yaw), 10.5, [0]);
  for (const s of [1, -1]) for (const q of [1, -1]) {
    const m = spot(s * 41.5, 0, q * 22.4, s * EAST);
    bay(m, 18.5, [-3.9, 3.9]);
    // 階梯式扶壁
    for (const [w, h, d] of [[3.2, 12, 3.6], [2.7, 19, 2.6], [2.2, 25, 1.7]]) {
      box('wall', m, w, h, d, 'flr', 0, 0, d / 2);
      box('pale', m, w + .5, .5, d + .4, 'flru', 0, h, d / 2);
      box('dark', m, w + .5, 1.1, d + .4, 'flrt', 0, h + .5, d / 2, .72);
    }
    box('base', m, 3.9, 2.3, 4.2, 'flrt', 0, 0, 2.1);
  }
  // 屋面和上層方座
  const roof = (x0, x1, z0, z1, y) => S.face('dome', spot(0, 0, 0), [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]);
  // 只鋪外面看得見的四角。整片鋪會橫過大廳和弧龕
  for (const s of [1, -1]) for (const q of [1, -1]) {
    const flat = (x0, x1, z0, z1) => roof(Math.min(s * x0, s * x1), Math.max(s * x0, s * x1), Math.min(q * z0, q * z1), Math.max(q * z0, q * z1), 24.1);
    flat(18, 42.4, 34.6, 46.9); flat(34.6, 42.4, 16.2, 34.6);
    const rim = [[34.8, 16.2], ...[27, 38, 50, 60].map(d => [31.8 * cos(d * PI / 180), 31.8 * sin(d * PI / 180)]), [18, 34.8]];
    for (let i = 1; i < rim.length; i++) {
      const tri = [[34.8, 34.8], rim[i - 1], rim[i]].map(([x, z]) => [s * x, 33, q * z]);
      if (s * q < 0) tri.reverse();
      S.face('dome', spot(0, 0, 0), tri, tri.map(([x, , z]) => [x, z]));
    }
  }
  for (const yaw of [NORTH, EAST, SOUTH, WEST]) {
    const m = new THREE.Matrix4().multiplyMatrices(spot(0, 0, 0, yaw), at(0, 0, 34.6)), high = [];
    if (abs(yaw) === EAST) for (const x of [-24.3, -20.3, 20.3, 24.3]) high.push({ x, y:26, r:.95, s:2.6, n:3, bars:1 });
    // 中段在半圓頂之內，不建
    const cut = abs(yaw) === EAST ? 16.2 : 18, wide = 34.6 - cut, mid = cut + wide / 2;
    for (const s of [1, -1]) wall('wall', new THREE.Matrix4().multiplyMatrices(m, at(s * mid, 0, 0)), wide, 24, 32, high.filter(o => o.x * s > 0).map(o => ({ ...o, x:o.x - s * mid })));
    for (const s of [1, -1]) { box('pale', m, wide + .9, .8, 1, 'flru', s * (mid + .45), 31.7, .1); box('pale', m, wide + .4, .7, .6, 'ft', s * (mid + .2), 32.5, 0); }
  }
  // 四角墩座，托住鼓座
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const m = spot(sx * 34, 0, sz * 24.5, sx * EAST);
    box('wall', m, 5.4, 13, 5.4, 'fblr', 0, 24.1); box('pale', m, 6.2, .9, 6.2, 'fblrtu', 0, 36.8);
    box('dome', m, 5.6, 2.6, 5.6, 'fblr', 0, 37.7, 0, .02);
    lathe('brass', spot(sx * 34, 40, sz * 24.5), [[.32, 0], [.42, .4], [.1, .8], [.001, 2]], { n:6, soft:true });
  }

  // ---- 鼓座和大圓頂
  const N = 32, drum = 32.6, step = PI * 2 / N, hub = spot(0, 0, 0);
  for (let k = 0; k < N; k++) {
    const a = k * step, x = drum * sin(a), z = drum * cos(a);
    // 被半圓頂遮住的開間不開窗
    const hid = [[0, 34.8, 19.2, 15.5], [0, -34.8, 19.2, 15.5], [32.5, 0, 17, 13.8], [-32.5, 0, 17, 13.8]].some(([cx, cz, r, h]) => { const q = 1 - ((x - cx) ** 2 + (z - cz) ** 2) / r ** 2; return q > 0 && 31 + h * sqrt(q) > 38.5; });
    wall('wall', spot(x, 0, z, a), side(drum, N), 32.8, 41.4, hid ? [] : [{ y:34.6, r:1.5, s:3.4, rim:.42, d:.8, bars:2 }]);
    const b = a + step / 2, R = drum / cos(PI / N), fin = spot(R * sin(b), 0, R * cos(b), b);
    box('rib', fin, 1.5, 8.4, 2.6, 'flr', 0, 32.8, .35); box('pale', fin, 1.9, .5, 3, 'flru', 0, 41.2, .35);
    box('dark', fin, 1.9, 1.5, 3, 'fblrt', 0, 41.7, .35, .4);
  }
  band('brass', hub, drum, N, 0, N - 1, FILLET.map(([o, h]) => [o, h + 33.3]));
  band('pale', hub, drum, N, 0, N - 1, CORNICE.map(([o, h]) => [o * 1.1, h * .9 + 40.2]));
  lathe('pale', hub, [[33, 42.05], [32.7, 42.9], [32.2, 43]], { n:96, soft:true });
  dome(spot(0, 42, 0), 32, 27.2, { ribs:32, n:96, rows:16, wide:1.15, lift:.5 });
  // 頂冠
  lathe('pale', spot(0, 68.4, 0), [[4.4, -.3], [4.4, .6], [3.7, .95], [3.3, 1.5], [2.2, 1.9], [1.2, 2.3], [.001, 2.4]], { n:24, soft:true });
  lathe('brass', spot(0, 68.4, 0), [[4.45, .1], [4.7, .2], [4.7, .5], [4.3, .65]], { n:24, soft:true });
  finial(0, 70.5, 0, 1.15);

  portal();
  for (const sx of [1, -1]) for (const sz of [1, -1]) minaret(sx * 56.8, sz * 55.1);
  const court = buildCourt(kit, S, group);
  kit.addLamp(0, Z - 56, { y:6, radius:15, color:'#ffb066', power:.9 });
  // 小圓頂的肋和翼樓的壁柱有幾段穿進大廳，外面看不見，殿內卻看得見
  S.finish(group, (x, y, z) => {
    const u = abs(x), v = abs(z - Z);
    for (const [cx, cz, r] of [[0, 34.8, 18.2], [32.5, 0, 16.2]]) {
      const far = Math.hypot(u - cx, z - Z - cz);
      if (y > 1.3 && (cz ? z - Z : u) > 31 && (y < 29.4 ? far < r : (far / r) ** 2 + ((y - 29.4) / (r * .8)) ** 2 < 1)) return true;
    }
    if (y < 33) return y > 1.3 && Math.max(u, v, (u + v) * Math.SQRT1_2) < 31.7;
    return y < 67 && Math.hypot(u, v) < (y < 42 ? 31.6 : 31.5 * sqrt(1 - ((y - 42) / 26.2) ** 2));
  });
  const cuts = group.children.filter(mesh => mesh.isMesh && !mesh.isBatchedMesh && !mesh.isInstancedMesh).map(mesh => lean(mesh));
  const hall = buildHall(kit, group, Z, state, still);
  const eye = new THREE.Vector3();
  await Promise.all(cuts);
  return {
    group, solids:[...palaceSolids(Z), ...hall.solids, ...court.solids], rooms:hall.rooms,
    update(dt, elapsed, camera) {
      if (!still.matches) state.time.value = court.sway.value = elapsed;
      eye.copy(camera.position).sub(group.position);
      hall.update(eye, elapsed);
      court.plants.update(eye);
    },
  };

  // 火焰：收尖的旋轉體，著色器令它擺動
  function flame(m, y, k = 1) {
    S.pen.tag = (S.pen.tag * 7.13 + .2137) % 1;
    lathe('flame', m, [[.2, 0], [.34, .22], [.28, .55], [.12, .95], [.001, 1.35]].map(([r, h]) => [r * k, y + h * k]), { n:8, soft:true, round:true });
  }

  // ---- 門廊：四層退縮拱、鐵門、銅飾
  function portal() {
    const m = spot(0, 0, -57.2, NORTH), floor = FLOOR, radii = [6.7, 6, 5.3, 4.6], spring = 9.2;
    sheet('front', m, [[-11, 0], [11, 0], [11, 24], [-11, 24]], 0, [archLine(radii[0], spring, 8).map(([x, y]) => [x, y + floor])]);
    for (const s of [1, -1]) box('front', m, .02, 24, 10, s > 0 ? 'r' : 'l', s * 11, 0, -5);
    box('dome', m, 22, .1, 10, 't', 0, 24.6, -5);
    radii.forEach((r, i) => {
      const next = radii[i + 1], z = -i * 1.05, o = { y:floor, r, s:spring, n:8 };
      // 每層的內側面和下一層的正面
      hoop(i % 2 ? 'pale' : 'rib', m, { ...o, r:r - .001 }, .001, z, z, z - 1.05);
      if (next) hoop(i % 2 ? 'wall' : 'front', m, { ...o, r:next }, r - next + .02, z - 1.05, z - 1.05);
      hoop(i === 1 ? 'brass' : 'dark', m, { ...o, r:r - .04 }, .26, z + .16, z - .02, z - .1);
      if (i) for (const s of [1, -1]) {
        const c = new THREE.Matrix4().multiplyMatrices(m, at(s * (r + .36), floor, z + .3));
        lathe('pale', c, [[.42, 0], [.42, .5], [.27, .7], [.25, 8.2], [.42, 8.7], [.48, 9.2]], { n:8, soft:true });
        lathe('brass', c, [[.27, 7.7], [.36, 7.8], [.36, 8.05], [.27, 8.15]], { n:8, soft:true });
      }
    });
    // 門扇已打開，做在殿堂內。這裡只有門楣、扇形窗和遠看用的門內景
    const back = -4.15, half = 4.6;
    S.pen.tag = .07;
    sheet('glass', m, archLine(half, .01, 8).map(([x, y]) => [x, y + floor + spring]), back - .1);
    box('plug', m, half * 2, spring, .3, 'f', 0, floor, back - .25);
    box('pale', m, half * 2, .7, .5, 'ftu', 0, floor + spring - .5, back + .1);
    // 扇形窗的銅線
    for (let i = 1; i < 8; i++) {
      const a = i / 8 * PI, long = i === 4 ? 5.3 : 4.75 + .3 * sin(a);
      const c = new THREE.Matrix4().multiplyMatrices(m, at(0, floor + spring, back + .05)).multiply(new THREE.Matrix4().makeRotationZ(a - PI / 2));
      box('brass', c, .16, long - .2, .12, 'flr', 0, .1);
    }
    for (const r of [1.5, 3.1]) for (let i = 0; i < 12; i++) {
      const a = (i + .5) / 12 * PI, c = new THREE.Matrix4().multiplyMatrices(m, at(0, floor + spring, back + .05)).multiply(new THREE.Matrix4().makeRotationZ(a - PI / 2));
      box('brass', c, r * PI / 12 + .06, .16, .14, 'ftu', 0, r);
    }
    // 門楣、盲拱、簷口、城齒
    box('dark', m, 22.3, .55, .5, 'flrtu', 0, 19.3, .1); box('brass', m, 22.4, .22, .6, 'flrtu', 0, 19.85, .1);
    for (let i = -6; i <= 6; i++) { hoop('pale', m, { x:i * 1.42, y:20.5, r:.45, s:1.3, n:3 }, .17, .2, 0); sheet('dark', m, archLine(.45, 1.3, 3).map(([x, y]) => [x + i * 1.42, y + 20.5]), .14); }
    for (const [w, h, d, y] of [[22.8, .5, .9, 22.9], [23.6, .6, 1.5, 23.4], [24.2, .5, 1.9, 24]]) box('pale', m, w, h, d + 8, 'flrtu', 0, y, (d - 8) / 2);
    for (let i = -7; i <= 7; i++) box('front', m, .95, 1.35, .7, 'fblrt', i * 1.36, 24.5, .35, .82);
    // 兩側門墩和小圓頂
    for (const s of [1, -1]) {
      const x = s * 9.65;
      box('base', m, 3.7, 2.6, 2.6, 'flrt', x, 0, .9); box('front', m, 2.9, 22, 1.7, 'flr', x, 2.6, .85);
      for (const y of [2.6, 11, 19.2]) box('pale', m, 3.4, .55, 2.2, 'flrtu', x, y, .85);
      for (const [y, h] of [[3.9, 5.2], [12.3, 5.2]]) { hoop('pale', m, { x, y, r:.72, s:h, n:4 }, .2, 1.86, 1.68); sheet('dark', m, archLine(.72, h).map(([a, b]) => [a + x, b + y]), 1.83); box('brass', m, .14, h, .1, 'flr', x, y + .3, 1.9); }
      const t = new THREE.Matrix4().multiplyMatrices(m, at(x, 24.5, .6));
      lathe('front', t, [[1.75, 0], [1.75, 3.2]], { n:8 }); lathe('pale', t, [[1.75, 3], [2.15, 3.4], [2.15, 3.8], [1.8, 3.95]], { n:8 });
      lathe('dome', t, [[1.85, 3.9], [1.75, 4.6], [1.3, 5.5], [.6, 6.2], [.15, 6.9], [.001, 7]], { n:16, soft:true, round:true });
      lathe('brass', t, [[.2, 6.6], [.36, 7], [.12, 7.4], [.001, 8.9]], { n:6, soft:true });
      for (let k = 0; k < 8; k++) { const a = k * PI / 4, f = new THREE.Matrix4().multiplyMatrices(t, at(1.63 * sin(a), 0, 1.63 * cos(a), a)); S.pen.tag = .07; sheet('glass', f, archLine(.32, 1.5, 3).map(([p, q]) => [p, q + .7]), .12); }
    }
    // 拱頂徽章：無文字的八芒銅盤
    const seal = new THREE.Matrix4().multiplyMatrices(m, at(0, 20.78, .5, 0, PI / 2)).scale(new THREE.Vector3(.9, 1, .9));
    lathe('dark', seal, [[2, -.2], [2, .25], [1.7, .3], [.001, .3]], { n:24 }); lathe('brass', seal, [[2.05, .1], [2.2, .2], [2.05, .42], [1.75, .42], [1.72, .28]], { n:24, soft:true });
    for (let i = 0; i < 8; i++) { const a = i * PI / 4, l = i % 2 ? .92 : 1.42, q = m.clone().multiply(at(0, 20.78, .95)); S.face('brass', q, [[-.24 * cos(a), .24 * sin(a), 0], [.24 * cos(a), -.24 * sin(a), 0], [l * sin(a), l * cos(a), .02]]); }
    // 台階：六級，兩側矮牆和銅火盆
    box('stone', m, 22, floor, 3.4, 'flrt', 0, 0, 1.7); box('stone', m, 13.8, floor, 4.4, 't', 0, 0, -2.2);
    for (let i = 0; i < 6; i++) box('stone', m, 17.6, floor - (i + 1) * .172, .52, 'ft', 0, 0, 3.4 + i * .5 + .25);
    for (const s of [1, -1]) {
      box('base', m, 1.7, 1.55, 3.5, 'flrt', s * 9.7, 0, 5); box('stone', m, 2, .28, 3.8, 'fblrt', s * 9.7, 1.55, 5, .95);
      const c = m.clone().multiply(at(s * 9.7, 1.8, 5.6));
      lathe('dark', c, [[.62, 0], [.62, .2], [.2, .45], [.16, 1.5], [.3, 1.7]], { n:8 }); lathe('brass', c, [[.24, 1.6], [.75, 1.95], [.95, 2.4], [.82, 2.42], [.5, 2.1], [.001, 2.05]], { n:12, soft:true });
      flame(c, 2.1, 1.25);
      kit.addLamp(-s * 9.7, Z - 62.8, { y:4.6, radius:17, power:1.3 });
    }
  }
  // ---- 喚拜塔：八角基座、凹槽塔身、三層陽台、尖頂
  function minaret(x, z) {
    const m = spot(x, 0, z), n = 12;
    lathe('base', m, [[5.6, 0], [5.6, 1.4], [5.2, 1.8], [5.2, 3]], { n:8, from:PI / 8, to:PI * 2 + PI / 8 });
    lathe('wall', m, [[4.9, 3], [4.7, 12]], { n:8, from:PI / 8, to:PI * 2 + PI / 8, unit:32 });
    lathe('pale', m, [[4.8, 11.6], [5.3, 12.1], [5.3, 12.7], [4, 14.6]], { n:8, from:PI / 8, to:PI * 2 + PI / 8 });
    for (let k = 0; k < 8; k++) { const a = k * PI / 4, f = m.clone().multiply(at(4.42 * sin(a), 0, 4.42 * cos(a), a)); hoop('pale', f, { y:4.4, r:.9, s:4.6, n:3 }, .24, .38, -.2); sheet('dark', f, archLine(.9, 4.6, 3).map(([p, q]) => [p, q + 4.4]), .26); }
    const R = y => 3.95 - (y - 14) * .0165, shaft = (a, b) => {
      lathe('wall', m, [[R(a), a], [R(b), b]], { n, unit:n * 2.05 });
      for (let k = 0; k < n; k++) { const t = k * PI * 2 / n; const P = (y, u, o) => [(R(y) + o) * sin(t) + u * cos(t), y, (R(y) + o) * cos(t) - u * sin(t)]; const w = .3;
        S.face('rib', m, [P(a, -w, .24), P(a, w, .24), P(b, w, .24), P(b, -w, .24)]); S.face('rib', m, [P(a, w, .24), P(a, w, -.1), P(b, w, -.1), P(b, w, .24)]); S.face('rib', m, [P(a, -w, -.1), P(a, -w, .24), P(b, -w, .24), P(b, -w, -.1)]); }
    };
    let from = 14;
    for (const y of [30, 47, 63]) {
      shaft(from, y);
      const r = R(y);
      lathe('dark', m, [[r, y - 1.2], [r + .45, y - .7], [r + .45, y - .2], [r + 1.1, y + .5], [r + 1.1, y + .8], [r + 1.75, y + 1.5]], { n:16 });
      lathe('pale', m, [[r + 1.75, y + 1.5], [r + 1.95, y + 1.6], [r + 1.95, y + 2], [r - .2, y + 2.02]], { n:16 });
      lathe('brass', m, [[r + .1, y - 1.75], [r + .5, y - 1.65], [r + .5, y - 1.3], [r + .1, y - 1.2]], { n });
      // 欄杆
      lathe('pale', m, [[r + 1.75, y + 2.95], [r + 1.95, y + 2.95], [r + 1.95, y + 3.2], [r + 1.6, y + 3.2], [r + 1.6, y + 2.95]], { n:16 });
      for (let k = 0; k < 16; k++) { const a = (k + .5) * PI / 8, q = r + 1.74; box('dark', m.clone().multiply(at(q * sin(a), y + 2, q * cos(a), a)), .5, 1, .16, 'fblr'); }
      from = y + 2;
    }
    lathe('wall', m, [[2.75, 65], [2.7, 69.4]], { n, unit:n * 2.05 });
    for (let k = 0; k < 6; k++) { const a = k * PI / 3 + PI / 12, f = m.clone().multiply(at(2.66 * sin(a), 0, 2.66 * cos(a), a)); hoop('pale', f, { y:65.6, r:.36, s:2, n:3 }, .16, .14, -.1); S.pen.tag = k % 2 ? .07 : .1; sheet('glass', f, archLine(.36, 2, 3).map(([p, q]) => [p, q + 65.6]), .12); }
    lathe('pale', m, [[2.7, 68.9], [3.7, 69.6], [3.7, 70.1], [3.2, 70.3]], { n:16 }); lathe('brass', m, [[3.2, 70.2], [3.45, 70.3], [3.45, 70.6], [3.05, 70.75]], { n:16, soft:true });
    const cap = [[3.3, 70.5], [2.75, 72], [2.15, 74.6], [1.4, 78.6], [.7, 82.6], [.16, 85.6]];
    lathe('dome', m, cap, { n:16, soft:true, round:true, unit:16 * 1.4 });
    for (let k = 0; k < 8; k++) rib('rib', m, cap, k * PI / 4, .42, .13);
    lathe('brass', m, [[.18, 85.2], [.5, 85.6], [.5, 85.9], [.16, 86.3], [.3, 86.7], [.1, 87], [.001, 88.4]], { n:8, soft:true });
  }
}

export default { name:'palace', group:'town', priority:5, visible:distance => distance < 2, space:'town', build };
