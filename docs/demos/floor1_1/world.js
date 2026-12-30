// 第 1 層的方塊版本。所有位置來自 layout.json，單位為公尺，原點在樓層中心，北為 Z 負向。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 起點之鎮分成八區。每區有自己的方塊替身，正式模型載入後才換走。
export const AREAS = ['gate', 'houses', 'garden', 'plaza', 'palace', 'street', 'parks', 'life',
  // 城外
  'terrain', 'meadow', 'woods', 'wayside', 'horunka', 'beasts',
  'water', 'forest', 'cliffs', 'rim', 'tolbana', 'labyrinth', 'hamlets', 'ruins',
  // 遊玩
  'folk', 'shops', 'quests',
  // 精細店鋪
  'fine'];

const { sin, cos, PI, hypot, sqrt, floor } = Math;
const rad = THREE.MathUtils.degToRad;
const ROOFS = ['#f5f3ed', '#e8e6df', '#dcdad3', '#cbc9c4', '#dd8358', '#c96f45'];

function randomizer(seed) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// 把上色的零件合成一個網格。
function collector() {
  const parts = [], colour = new THREE.Color();
  function add(geometry, hex, place) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    if (place) g.applyMatrix4(place);
    colour.set(hex);
    const c = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < c.length; i += 3) colour.toArray(c, i);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    parts.push(g);
  }
  return { add, parts, geometry:() => mergeGeometries(parts) };
}

const at = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
// 底部貼地的長方體。turn 為地圖上的順時針角度。
function box(set, x, z, w, h, d, hex, y = 0, turn = 0) {
  set.add(new THREE.BoxGeometry(w, h, d), hex, at(x, y + h / 2, z, -turn));
}
function drum(set, x, z, r, h, hex, y = 0, top = r, sides = 32) {
  set.add(new THREE.CylinderGeometry(top, r, h, sides), hex, at(x, y + h / 2, z));
}
function dome(set, x, y, z, r, hex, squash = .85) {
  set.add(new THREE.SphereGeometry(r, 28, 10, 0, PI * 2, 0, PI / 2).scale(1, squash, 1), hex, at(x, y, z));
}

export function buildWorld(plan, terrain) {
  const scene = new THREE.Scene();
  const random = randomizer(41), spread = (a, b) => a + (b - a) * random();
  const { town, places, horst, roads } = plan, [TX, TZ] = town.at;
  const polar = (r, deg) => [TX + r * sin(rad(deg)), TZ - r * cos(rad(deg))];

  // ---- 地面。全部在最低處，按次序疊畫並關閉深度測試，遠看不會閃爍。
  // 每區的地面分開，次序不變。替身收在 stand 之內，按區隱藏。
  const stand = Object.fromEntries([...AREAS, 'land'].map(name => [name, new THREE.Group()]));
  for (const [name, g] of Object.entries(stand)) { g.name = 'block-' + name; scene.add(g); }
  const grounds = {}, solids = {};
  let ground, solid, layer = -20;
  const paint2d = name => { ground = grounds[name] ??= Object.assign(collector(), { order:layer++ }); };
  const area = name => { solid = solids[name] ??= collector(); };
  paint2d('land'); area('land');
  function flat(points, hex) {
    const pts = points.map(p => new THREE.Vector2(p[0], p[1]));
    if (THREE.ShapeUtils.isClockWise(pts)) pts.reverse();
    const pos = [], normal = [];
    for (const f of THREE.ShapeUtils.triangulateShape(pts, [])) for (const i of [f[0], f[2], f[1]]) { pos.push(pts[i].x, 0, pts[i].y); normal.push(0, 1, 0); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    ground.add(g, hex);
  }
  const oval = (x, z, a, b = a, n = 48, wobble = 0) => Array.from({ length:n }, (_, i) => {
    const t = i / n * PI * 2, k = 1 + spread(-wobble, wobble);
    return [x + a * k * cos(t), z + b * k * sin(t)];
  });
  function ribbon(points, width, hex) {
    const left = [], right = [];
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      const dx = b[0] - a[0], dz = b[1] - a[1], l = hypot(dx, dz) || 1;
      left.push([p[0] - dz / l * width / 2, p[1] + dx / l * width / 2]);
      right.push([p[0] + dz / l * width / 2, p[1] - dx / l * width / 2]);
    });
    for (let i = 1; i < points.length; i++) flat([left[i - 1], left[i], right[i], right[i - 1]], hex);
  }
  const local = list => list.map(([x, z]) => [TX + x, TZ + z]);

  flat(oval(0, 0, plan.radius, plan.radius, 128), '#a9cf86');
  flat(oval(0, 0, plan.radius, plan.radius, 128).filter(p => p[1] < horst.z), '#8fbc78');
  flat(oval(-1000, 90, 540, 390, 40, .05), '#7fb06c');
  flat(oval(-150, 190, 370, 190, 40, .08), '#c9cf7e');
  ribbon(plan.river.filter(p => hypot(...p) < plan.radius), 26, '#58aebf');
  for (const [x, z, a, b] of plan.lakes) flat(oval(x, z, a, b, 28, .08), '#58aebf');
  for (const name of ['raizel', 'west', 'east']) ribbon(roads[name], 8, '#e6d3a1');
  for (const name of ['main', 'last']) ribbon(roads[name], 12, '#e8cc8c');
  // 農田、牧場
  const [hx, hz] = places.horunka;
  flat(oval(hx, hz, 95, 95, 32), '#b8d391');
  [['#d9c37e', -78], ['#b9cf7f', -28], ['#cda56b', 22]].forEach(([c, x]) => flat([[hx + x, hz + 52], [hx + x + 44, hz + 52], [hx + x + 44, hz + 96], [hx + x, hz + 96]], c));
  const [rx, rz] = places.raizel;
  flat(oval(rx, rz, 190, 130, 32, .1), '#d8c79a');

  flat(oval(TX, TZ, town.radius + 35, town.radius + 35, 128), '#6cbacb');
  flat(oval(TX, TZ, town.radius + 9, town.radius + 9, 128), '#8f8b83');
  paint2d('streets');
  for (const [x0, z0, x1, z1, w] of town.streets) ribbon(local([[x0, z0], [x1, z1]]), w, '#cdc3b1');
  for (const deg of town.gates) ribbon([polar(town.radius - 12, deg), polar(town.radius + 40, deg)], 18, '#dccfae');
  for (const [x, z, a, b] of town.patches) flat(oval(TX + x, TZ + z, a, b, 24), '#79b062');
  const { aveN, aveS, poolN, poolS, plaza } = town, R = town.radius;
  paint2d('street');
  ribbon(local([[0, -R], [0, poolN]]), aveN * 2, '#ece2cf');
  ribbon(local([[0, poolS], [0, -plaza + 8]]), aveS * 2, '#79b062');
  ribbon(local([[0, poolS - 6], [0, -plaza + 14]]), aveS * 2 - 10, '#ece2cf');
  const panel = (poolN + R - 22) / 7;
  for (let i = 0; i < 7; i++) for (const s of [1, -1]) {
    const z = -R + 16 + i * panel;
    ribbon(local([[s * (aveN - 2.6), z], [s * (aveN - 2.6), z + panel - 4]]), 4, '#82c065');
  }
  paint2d('garden');
  flat(local(town.garden), '#5f9a4c');
  flat(local(town.walk), '#e8d8c6');
  flat(local(town.water), '#52b7c2');
  for (const [x, z, a, b] of town.isles) flat(oval(TX + x, TZ + z, a, b, 20), '#7cc25c');
  ribbon(local([...town.isles.map(i => i.slice(0, 2)), town.shore]), 2, '#efe6d2');
  paint2d('plaza');
  flat(oval(TX, TZ, plaza, plaza, 72), '#efe6d6');
  for (const r of [70, 50, 30]) { flat(oval(TX, TZ, r, r, 64), '#dccfb4'); flat(oval(TX, TZ, r - 1.2, r - 1.2, 64), '#efe6d6'); }
  const [palaceZ, palaceW] = town.palace;
  paint2d('palace');
  flat(local([[-palaceW - 8, plaza - 4], [palaceW + 8, plaza - 4], [palaceW + 8, palaceZ + palaceW + 10], [-palaceW - 8, palaceZ + palaceW + 10]]), '#79b062');
  ribbon(local([[0, plaza - 14], [0, palaceZ - palaceW * .8]]), aveS * 2 - 10, '#ece2cf');
  const groundPaint = new THREE.MeshLambertMaterial({ vertexColors:true, depthTest:false, depthWrite:false });
  // 塗色的地面不寫深度。城外補一片只寫深度的地面，空氣透視才知道遠近
  const rim = new THREE.Shape(oval(0, 0, plan.radius, plan.radius, 128).map(p => new THREE.Vector2(p[0], -p[1])));
  rim.holes.push(new THREE.Path(oval(TX, TZ, town.radius + 60, town.radius + 60, 96).map(p => new THREE.Vector2(p[0], -p[1]))));
  const depth = new THREE.Mesh(new THREE.ShapeGeometry(rim).rotateX(-PI / 2).translate(0, -.04, 0), new THREE.MeshBasicMaterial({ colorWrite:false }));
  depth.renderOrder = -21;
  stand.land.add(depth);
  for (const [name, set] of Object.entries(grounds)) {
    const mesh = new THREE.Mesh(set.geometry(), groundPaint);
    mesh.renderOrder = set.order;
    mesh.receiveShadow = true;
    (stand[name] ?? stand.land).add(mesh);
  }

  // 城外起伏的替身
  {
    const S = 15, n = Math.ceil(plan.radius * 2 / S), pos = [], col = [], index = [], c = new THREE.Color();
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = -plan.radius + i * S, z = -plan.radius + j * S;
      pos.push(x, terrain.height(x, z), z);
      c.set(terrain.brook(x, z) < 5 || terrain.pond(x, z) < 1 || terrain.wetland(x, z) < 0 ? '#58aebf' : terrain.roadAll(x, z) < 7 ? '#e6d3a1' : terrain.mountain(x, z) > 14 ? '#b0a48c' : '#a9cf86'); col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1;
      if ([a, b, d, e].some(k => pos[k * 3 + 1] > 0)) index.push(a, d, b, b, d, e);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors:true })); m.receiveShadow = true;
    stand.terrain.add(m);
  }

  // ---- 大型建築
  area('gate');
  // 城牆，每段 3 度，城門處留洞
  const apart = (a, b) => Math.abs((a - b + 540) % 360 - 180);
  const gap = THREE.MathUtils.radToDeg(9 / R), H = town.wall;
  for (let d = 0; d < 360; d += 3) {
    const edges = town.gates.some(g => apart(g, d + 1.5) < 5) ? [] : [[d, d + 3]];
    for (const [a, b] of edges) wall(a, b, 0, H);
    if (edges.length && d % 6 === 0 && town.gates.every(g => apart(g, d) > 6)) { const [x, z] = polar(R, d); box(solid, x, z, 13, H + 3, 18, '#b5a584', 0, rad(d)); }
  }
  function wall(a, b, y, h) {
    const m = (a + b) / 2, [x, z] = polar(R, m);
    box(solid, x, z, rad(b - a) * R + .7, h, 11, '#bfb08d', y, rad(m));
    box(solid, x, z, rad(b - a) * R + .7, 1.4, 12.4, '#d9ceb4', y + h, rad(m));
  }
  for (const g of town.gates) {
    const covered = [];
    for (let d = 0; d < 360; d += 3) if (apart(g, d + 1.5) < 5) covered.push(apart(g, d) < apart(g, d + 3) ? apart(g, d + 3) : apart(g, d));
    // 補回城門兩側到塔的城牆，門洞上方為門楣
    for (const s of [1, -1]) {
      let far = 0;
      for (let d = 0; d < 360; d += 3) if (apart(g, d + 1.5) < 5) for (const e of [d, d + 3]) { const v = (e - g + 540) % 360 - 180; if (v * s > far) far = v * s; }
      s > 0 ? wall(g + gap, g + far, 0, H) : wall(g - far, g - gap, 0, H);
      const [x, z] = polar(R, g + s * THREE.MathUtils.radToDeg(town.tower / R));
      drum(solid, x, z, 10, H + 6, '#cfbf9a', 0, 10, 20);
      drum(solid, x, z, 12, 20, '#d9683c', H + 6, .2, 20);
    }
    wall(g - gap, g + gap, 17, H - 17);
  }
  // 廣場迴廊、鐘塔
  area('plaza');
  const opening = Math.asin((aveS - 4) / plaza);
  for (const [from, to] of [[opening, PI - opening], [PI + opening, PI * 2 - opening]]) {
    const n = 40;
    for (let i = 0; i < n; i++) {
      const t = from + (to - from) * (i + .5) / n, w = (to - from) / n * plaza + .4;
      const x = TX + sin(t) * (plaza - 4.5), z = TZ - cos(t) * (plaza - 4.5);
      box(solid, x, z, w, 5, 9, '#d8c9a3', 13, t);
      box(solid, x, z, w, 1.6, 11, '#d9794f', 18, t);
    }
    for (let i = 0; i <= 60; i++) for (const r of [plaza - 8, plaza - 1]) {
      const t = from + (to - from) * i / 60;
      box(solid, TX + sin(t) * r, TZ - cos(t) * r, 1.4, 13, 1.4, '#cbbb95', 0, t);
    }
  }
  box(solid, TX, TZ, 13, 2, 13, '#cdbf9f'); box(solid, TX, TZ, 5, 30, 5, '#cfc09b', 2); box(solid, TX, TZ, 7, 6, 7, '#b98a4a', 32); drum(solid, TX, TZ, 5, 9, '#8a6a3c', 38, .1, 4);
  // 黑鐵宮
  area('palace');
  const pz = TZ + palaceZ, pw = palaceW;
  box(solid, TX, pz, pw * 1.6, 32, pw * 1.8, '#6d7a82');
  box(solid, TX, pz - pw * .93, 22, 24, 6, '#7f8c93'); box(solid, TX, pz - pw * .985, 13, 17, 1, '#2f373d');
  drum(solid, TX, pz, pw * .58, 9, '#7c8a92', 32); dome(solid, TX, 41, pz, pw * .56, '#93a2a8');
  for (const s of [1, -1]) {
    dome(solid, TX, 30, pz + s * pw * .6, pw * .34, '#86959c'); dome(solid, TX + s * pw * .56, 30, pz, pw * .3, '#86959c');
    for (const q of [1, -1]) {
      dome(solid, TX + s * pw * .58, 31, pz + q * pw * .68, pw * .2, '#7c8a92');
      drum(solid, TX + s * pw * .98, pz + q * pw * .95, 4.2, 66, '#66747c', 0, 3.4, 12); drum(solid, TX + s * pw * .98, pz + q * pw * .95, 4.4, 22, '#4f5c64', 66, .1, 12);
    }
  }
  // 水池別墅、教堂
  area('garden');
  const [mx, mz, mw, md] = town.mansion;
  box(solid, TX + mx, TZ + mz, mw, 6.5, md, '#f3f1ea'); box(solid, TX + mx, TZ + mz, mw + 1, 2.2, md + 1, '#e2773f', 6.5);
  area('parks');
  const [cx, cz] = town.church;
  box(solid, TX + cx, TZ + cz, 38, 12, 12, '#eceae4'); box(solid, TX + cx + 9, TZ + cz, 10, 12, 26, '#eceae4'); box(solid, TX + cx + 9, TZ + cz, 7, 26, 7, '#dddad2'); drum(solid, TX + cx + 9, TZ + cz, 5, 10, '#c96f45', 26, .1, 4);

  area('cliffs');
  // 達爾哈里地壘。三個通道：洞窟、山谷、遺跡
  function cliff(x0, x1, y0 = 0) {
    for (let x = x0; x < x1; x += 48) {
      const w = Math.min(48, x1 - x), z = horst.z + spread(-8, 8), h = spread(38, 48);
      box(solid, x + w / 2, z, w + 1, h - y0, 140 + spread(-12, 12), random() < .5 ? '#9b8f80' : '#a79c8d', y0);
    }
  }
  const edge = sqrt(plan.radius ** 2 - (horst.z - 80) ** 2);
  cliff(-edge, horst.cave - 13); cliff(horst.cave - 13, horst.cave + 13, 15); cliff(horst.cave + 13, horst.gap - 45); cliff(horst.gap + 45, horst.ruins - 60); cliff(horst.ruins + 60, edge);
  area('ruins');
  for (let i = 0; i < 46; i++) {
    const x = horst.ruins + 20 + spread(-160, 160), z = horst.z + 90 + spread(-120, 110);
    if (Math.abs(x - horst.ruins) < 40 || z < horst.z + 90 && Math.abs(x - horst.ruins) > 55) continue;
    box(solid, x, z, spread(4, 26), spread(3, 14), spread(3, 9), '#cfc5b1', terrain.height(x, z), spread(0, PI));
  }
  // 山已是地形的一部分。保留亂數次序，其他替身才不會改變位置
  for (let i = 0; i < plan.mountains.length * 6; i++) random();
  area('labyrinth');
  // 迷宮塔，直徑 300、高 100
  const [lx, lz] = places.labyrinth, top = plan.ceiling;
  drum(solid, lx, lz, 150, top, '#9aa4ae', 0, 146, 48);
  for (let y = 5; y < top; y += 5) drum(solid, lx, lz, y % 25 ? 150.6 : 153, y % 25 ? .7 : 2.4, '#7d8791', y, y % 25 ? 150.6 : 153, 48);
  box(solid, lx, lz + 150, 34, 30, 14, '#7d8791'); box(solid, lx, lz + 157.4, 16, 21, 1, '#22292f');
  area('rim');
  // 樓層外緣與支柱
  for (let i = 0; i < 96; i++) { const t = i / 96 * PI * 2; box(solid, sin(t) * (plan.radius + 40), -cos(t) * (plan.radius + 40), 105, 5, 80, '#b3bbc3', -1, t); }
  for (let i = 0; i < 6; i++) { const t = rad(i * 60 + 30); const x = sin(t) * (plan.radius + 60), z = -cos(t) * (plan.radius + 60);
    drum(solid, x, z, 21, top + 6, '#a5afb8', 0, 21, 12); drum(solid, x, z, 34, 12, '#98a3ad', 0, 22, 12); drum(solid, x, z, 22, 5, '#b4bdc5', top + 1, 26, 12); for (const y of [32, 58]) drum(solid, x, z, 22.5, 2.4, '#8d98a3', y, 22.5, 12); }

  // ---- 房屋
  const houses = town.houses.map(h => ({ x:TX + h[0], z:TZ + h[1], w:h[2], d:h[3], turn:-rad(h[4]), h:h[5], y:0, roof:h[6], town:true }));
  function village(x, z, count, r, roof, y = 0, clear = 0) {
    for (let i = 0; i < count; i++) {
      const t = i * 2.4, q = clear + (r - clear) * sqrt((i + .8) / count);
      houses.push({ x:x + q * cos(t), z:z + q * sin(t), w:spread(7, 11), d:spread(6, 8), h:spread(3.5, 5.5), turn:spread(-.5, .5), y, roof });
    }
  }
  const hy = terrain.height(hx - 10, hz);
  village(hx - 10, hz, 10, 42, 5, hy, 12); area('horunka'); drum(solid, hx - 10, hz, 1.8, 1.1, '#7b8790', hy);
  const owned = (name, make) => { const from = houses.length; make(); for (let i = from; i < houses.length; i++) houses[i].area = name; };
  for (const h of houses) if (hypot(h.x - hx, h.z - hz) < 70) h.area = 'horunka';
  owned('hamlets', () => { village(...places.medai, 12, 52, 4, terrain.height(...places.medai), 14); village(rx, rz, 7, 42, 5, terrain.height(rx, rz), 12); });
  // 托爾巴納：兩座高台、吊橋、風車、圓形劇場
  const [tx, tz] = places.tolbana, DECK = 12;
  area('tolbana');
  box(solid, tx + 34, tz, 24, .5, 3, '#8b6a42', DECK);
  owned('tolbana', () => { village(tx - 34, tz + 14, 24, 50, 5, DECK, 20); village(tx + 78, tz, 11, 28, 5, DECK, 8); });
  drum(solid, tx - 34, tz + 14, 5, 1.2, '#6cbacb', DECK);
  for (let i = 0; i < 5; i++) solid.add(new THREE.CylinderGeometry(24 - i * 4, 24 - i * 4, 1.3, 24, 1, false, PI / 2, PI), i % 2 ? '#d9cdb0' : '#eadfc6', at(tx - 38, DECK + 6 - i * 1.3, tz - 66));
  for (const [x, z] of [[-74, -48], [-14, -78], [66, -62], [84, -56]]) {
    drum(solid, tx + x, tz + z, 4, 14, '#e6dac0', DECK, 2.8, 10); drum(solid, tx + x, tz + z, 3.4, 3.4, '#a8674c', DECK + 14, .1, 10);
    for (const r of [PI / 4, -PI / 4]) solid.add(new THREE.BoxGeometry(1.6, 20, .4), '#6f5a42', new THREE.Matrix4().makeRotationZ(r).setPosition(tx + x, DECK + 13, tz + z + 4));
  }
  const stone = new THREE.MeshLambertMaterial({ vertexColors:true });
  for (const [name, set] of Object.entries(solids)) {
    if (!set.parts.length) continue;
    const mass = new THREE.Mesh(set.geometry(), stone);
    mass.castShadow = mass.receiveShadow = true;
    stand[name].add(mass);
  }

  // color.r 標記屋頂，color.g 標記門窗。屋頂用每棟的顏色，牆身統一。
  function painted(list) {
    const g = mergeGeometries(list.map(([geo, r, d]) => {
      const n = geo.index ? geo.toNonIndexed() : geo, c = new Float32Array(n.attributes.position.count * 3);
      for (let i = 0; i < c.length; i += 3) { c[i] = r; c[i + 1] = d; }
      n.deleteAttribute('uv');
      n.setAttribute('color', new THREE.BufferAttribute(c, 3));
      return n;
    }));
    g.computeVertexNormals();
    return g;
  }
  const cube = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const gable = () => {
    const s = new THREE.Shape([[-.54, 0], [.54, 0], [0, .42]].map(p => new THREE.Vector2(...p)));
    return new THREE.ExtrudeGeometry(s, { depth:1.06, bevelEnabled:false }).translate(0, .8, -.53).rotateY(PI / 2);
  };
  const body = pitched => [[cube(1, pitched ? .8 : .94, 1, 0, pitched ? .4 : .47, 0), 0, 0], [pitched ? gable() : cube(1.05, .08, 1.05, 0, .96, 0), 1, 0]];
  const shapes = [painted(body(false)), painted(body(true))];
  const paint = new THREE.MeshLambertMaterial({ vertexColors:true });
  paint.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
    #ifdef USE_INSTANCING_COLOR
      vColor = mix(vec3(.60, .60, .57), instanceColor, color.r) * (1. - .72 * color.g);
    #endif`);
  };
  const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  // 按格分組，畫面外的格不繪製。
  function cells(items, size, key, make, into, ox = 0, oz = 0) {
    const groups = new Map();
    for (const it of items) {
      const k = key(it) + '/' + floor((it.x + ox) / size) + '/' + floor((it.z + oz) / size);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(it);
    }
    return [...groups.values()].map(list => {
      const mesh = make(list);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      into(list[0]).add(mesh);
      return mesh;
    });
  }
  // 每區的房屋合成一批。三角形很少，分格反而令載入時的繪製次數超標
  cells(houses, Infinity, h => (h.town ? 't' : h.area ?? 'v') + (h.roof > 3 ? 1 : 0), list => {
    const pitched = list[0].roof > 3 ? 1 : 0, mesh = new THREE.InstancedMesh(shapes[pitched], paint, list.length);
    list.forEach((h, i) => {
      mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(h.x, h.y, h.z), turn.setFromAxisAngle(up, h.turn), new THREE.Vector3(h.w, h.h, h.d)));
      mesh.setColorAt(i, tint.set(ROOFS[h.roof]));
    });
    return mesh;
  }, h => stand[h.town ? 'houses' : h.area ?? 'land']);

  // ---- 樹
  const trees = town.trees.map(([x, z, r]) => ({ x:TX + x, z:TZ + z, r, pine:0,
    area:Math.abs(x) < 85 && z > poolN - 10 && z < poolS + 3 ? 'garden' : Math.abs(x) < aveS + 5 && z > poolS && z < 0 ? 'street' : 'parks' }));
  const line = Object.values(roads).flat(), wet = plan.river;
  const busy = (x, z) => hypot(x, z) > plan.radius - 25 || hypot(x - TX, z - TZ) < R + 50 || Math.abs(z - horst.z) < 85
    || hypot(x - lx, z - lz) < 170 || hypot(x - tx, z - tz) < 130 || hypot(x - hx, z - hz) < 108 || hypot(x - places.medai[0], z - places.medai[1]) < 75 || hypot(x - rx, z - rz) < 90
    || line.some(p => hypot(x - p[0], z - p[1]) < 17) || wet.some(p => hypot(x - p[0], z - p[1]) < 30)
    || plan.lakes.some(([u, v, a, b]) => ((x - u) / a) ** 2 + ((z - v) / b) ** 2 < 1.25);
  for (let i = 0; i < 26000; i++) {
    const x = spread(-1500, 1500), z = spread(-1500, 1500);
    const west = z > horst.z && x < -330 && ((x + 1000) / 620) ** 2 + ((z - 90) / 390) ** 2 < 1;
    const tower = Math.abs(x - lx) < 330 && z > -1000 && z < -690, north = z < horst.z - 80;
    if (random() > (west || tower ? .85 : north ? .24 : .02) || busy(x, z)) continue;
    const tree = { x, z, r:spread(3.2, 5.6), pine:north && random() < .6 ? 1 : 0 };
    tree.y = terrain.height(x, z); tree.area = 'forest';
    if (terrain.wild(x, z)) { if (terrain.brook(x, z) < 9 || terrain.pond(x, z) < 1.25) continue; tree.area = 'woods'; } else if (terrain.mountain(x, z) > 45) continue;
    trees.push(tree);
  }
  const leaf = pine => {
    const c = collector();
    if (pine) { drum(c, 0, 0, .13, .7, '#6b5238', 0, .1, 4); drum(c, 0, 0, .8, 2.9, '#3f7350', .5, .01, 6); }
    else { drum(c, 0, 0, .16, 1.1, '#77593a', 0, .12, 4); c.add(new THREE.SphereGeometry(1, 6, 4), '#5c9a4e', at(0, 1.7, 0)); }
    return c.geometry();
  };
  const leaves = [leaf(false), leaf(true)], bark = new THREE.MeshLambertMaterial({ vertexColors:true });
  // 格線的位置令城鎮連同陰影範圍落在同一格，抵達時少畫遠處的樹
  cells(trees, 1250, t => t.pine + (t.area ?? 'land'), list => {
    const mesh = new THREE.InstancedMesh(leaves[list[0].pine], bark, list.length);
    list.forEach((t, i) => mesh.setMatrixAt(i, matrix.compose(new THREE.Vector3(t.x, t.y ?? 0, t.z), turn.setFromAxisAngle(up, i), new THREE.Vector3(t.r, t.r, t.r))));
    return mesh;
  }, t => stand[t.area ?? 'land'], 625, 780);

  // ---- 人，高 1.7 公尺，用來看比例
  const crowd = [];
  for (let i = 0; i < 260; i++) { const t = spread(0, PI * 2), r = 12 + 66 * sqrt(random()); crowd.push([TX + r * cos(t), TZ + r * sin(t)]); }
  for (let i = 0; i < 60; i++) crowd.push([TX + spread(-aveN + 6, aveN - 6), TZ + spread(-R + 10, poolN - 4)], [TX + spread(-aveS + 7, aveS - 7), TZ + spread(poolS, -plaza)]);
  const people = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.26, 1.18, 2, 6).translate(0, .85, 0), new THREE.MeshLambertMaterial(), crowd.length);
  crowd.forEach(([x, z], i) => { people.setMatrixAt(i, matrix.makeTranslation(x, 0, z)); people.setColorAt(i, tint.setHSL(random(), .35, .4)); });
  stand.street.add(people);

  // ---- 第 2 層底部，只從下方可見
  const ceiling = new THREE.Mesh(new THREE.CircleGeometry(plan.radius + 80, 96).rotateX(PI / 2).translate(0, top, 0), new THREE.MeshBasicMaterial({ color:'#77838f' }));
  ceiling.visible = false;
  scene.add(ceiling);

  const { height } = terrain;
  return {
    scene, stand, ceiling, height, houses:houses.length, trees:trees.length,
  };
}
