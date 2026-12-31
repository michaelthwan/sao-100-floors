// 迷宮區塔：直徑約三百公尺，頂住上一層的底。外觀、正門、入口大廳、廣場、營地和第一層迷宮。
import * as THREE from 'three';
import { BAYS, CENTRE, GROUND, STEP, TONE, mason } from './labyrinth-tools.js';
import { LEDGES, bay, buttress, debris, farBay, farButtress, frame } from './labyrinth-tower.js';
import { FLOOR, GATE, STAIR, gate, stairs } from './labyrinth-gate.js';
import { guardian } from './labyrinth-guardian.js';
import { HALL, LAND, SEAL, hall, plate } from './labyrinth-hall.js';
import { CAMP, camp, plaza } from './labyrinth-plaza.js';
import { fireworks, towerSkin } from './labyrinth-skin.js';
import { makeMaterial } from '../../shared/routes/wayside-kit.js';

import { NAME, layout } from './maze-plan.js';
import { maze } from './maze.js';
import { guards as garrison } from './maze-guards.js';

const { sin, cos, PI, hypot, max, abs } = Math;
const BLUE = '#3f9cff', AMBER = '#ff9a48';

export async function build(kit) {
  const group = new THREE.Group(), clock = { value:0 }, [CX, CZ] = CENTRE, solids = [];
  group.name = 'labyrinth'; group.position.set(CX, 0, CZ);
  const box = (x, z, w, d, y0, y1, turn = 0) => solids.push({ kind:'box', x, z, w, d, turn, y0, y1 });

  // ---- 廣場先算，火盆的位置要交給材質
  const p = mason(kit.randomizer(5201)), made = plaza(p, kit), base = kit.height(CX, CZ + 178);
  const statues = [[-26.5, 184, .22, 1.12, false], [26.5, 184, -.22, 1.12, false]];
  const stairFire = [1, -1].map(s => [s * (STAIR.half + 1.6), FLOOR + 1 + 2.6, STAIR.top + 7.4]);
  // 石像台座正面的火盆，尺寸見 labyrinth-guardian.js
  const bowls = statues.map(([x, z, turn, scale]) => { const out = 3.1 * scale + 1.75; return [x + Math.sin(turn) * out, 5.05, z + Math.cos(turn) * out]; });
  const lights = [...stairFire.map(f => [...f, -24]), ...made.fires.map(f => [...f, 15]), ...bowls.map(([x, y, z]) => [x, y + 1, z + 2, 25]), [CAMP.x, base + 1, CAMP.z, 13]];
  const skin = towerSkin(kit, clock, lights, LEDGES, HALL), mesh = (m, name) => { const o = new THREE.Mesh(m.finish(), skin); o.name = 'labyrinth-' + name; o.castShadow = o.receiveShadow = true; o.geometry.computeBoundingSphere(); group.add(o); return o; };

  // ---- 遠景：整座塔一次繪製
  const f = mason(kit.randomizer(5202));
  for (let k = 0; k < BAYS; k++) { frame(f, k, () => farBay(f, k)); frame(f, k + .5, () => farButtress(f, k)); }
  gate(f, true);
  const far = mesh(f, 'far');

  // ---- 近景：六段塔身，和正門分開
  const parts = [];
  for (let s = 0; s < 6; s++) {
    const m = mason(kit.randomizer(5210 + s));
    for (let i = 0; i < 4; i++) { const k = (s * 4 + i - 2 + BAYS) % BAYS; frame(m, k, () => { bay(m, k); if (k) debris(m, k); }); frame(m, k + .5, () => buttress(m, k)); }
    parts.push(mesh(m, 'wall' + s));
  }
  const d = mason(kit.randomizer(5220)); gate(d); stairs(d); parts.push(mesh(d, 'gate'));
  // 兩側石像各有包圍球。從營地回望南方時，剔除鏡頭後方的石像，投影仍可獨立顯示。
  const guards = [false, true].map((low, i) => {
    const random = kit.randomizer(5221);
    return statues.map((s, j) => {
      const g = mason(random); guardian(g, s[0], 7.4, ...s.slice(1, 4), low);
      return mesh(g, 'guard' + i + '-' + j);
    });
  });
  let posed = -1;
  const square = mesh(p, 'plaza');
  // 石板都是封閉的方塊，由背面投影，受光的頂面才沒有條紋
  square.material = towerSkin(kit, clock, lights, LEDGES, HALL); square.material.shadowSide = THREE.BackSide;

  // ---- 塔頂。沒有東西比它高，不接收陰影，才沒有陰影圖的分界和細紋
  const t = mason(kit.randomizer(5240)); roof(t); const top = mesh(t, 'roof'); top.material = towerSkin(kit, clock, lights, LEDGES, HALL); top.receiveShadow = false;

  // ---- 大廳
  const h = mason(kit.randomizer(5230), true), leaf = mason(kit.randomizer(5231), true); hall(h, leaf);
  const gateLeaf = mesh(leaf, 'seal');
  const inner = mesh(h, 'hall'), sign = plate(kit); group.add(sign);

  // ---- 營地
  const tents = camp(kit), { material, uniforms } = makeMaterial(kit, [[CX + CAMP.x, base + 1, CZ + CAMP.z, 12], [CX, -200, CZ, 1]]), count = tents.geometry.attributes.position.count;
  const site = new THREE.BatchedMesh(1, count, 0, material); site.name = 'labyrinth-camp'; site.addInstance(site.addGeometry(tents.geometry)); site.castShadow = site.receiveShadow = true; group.add(site);

  // ---- 火焰和光圈
  const fire = fireworks(kit, clock);
  for (const [x, y, z] of stairFire) { fire.flame(x, y - .25, z, 2.3, BLUE); fire.pool(x * .85, FLOOR + .05 - 3, z + 5, 11, BLUE); }
  for (const [x, y, z] of made.fires) { fire.flame(x, y - .15, z, 1.5, AMBER); fire.pool(x, y - 6.2, z, 9, AMBER); }
  for (const [x, y, z] of bowls) fire.flame(x, y, z, 1.3, AMBER);
  fire.flame(CAMP.x, base + .25, CAMP.z, 1.1, AMBER);
  for (const s of [1, -1]) for (let i = 0; i < HALL.count; i++) fire.flame(s * (HALL.torchX + .35), HALL.torchY - .35, HALL.first - HALL.gap * i, .95, BLUE, 1);
  const flames = fire.finish(); flames.name = 'labyrinth-fire'; group.add(flames);

  // ---- 碰撞
  for (let k = 1; k < BAYS; k++) { const a = k * STEP; box(145.5 * sin(a), 145.5 * cos(a), 39.4, 13, 0, 40, a); box(134 * sin(a), 134 * cos(a), 35.6, 10, 40, 100.6, a); }
  for (let k = 0; k < BAYS; k++) { const a = (k + .5) * STEP; if (k === 0 || k === BAYS - 1) continue; box(158 * sin(a), 158 * cos(a), 13, 17, 0, 6, a); box(156 * sin(a), 156 * cos(a), 10.6, 16, 6, 28, a); box(152 * sin(a), 152 * cos(a), 8, 12, 28, 46, a); }
  solids.push({ kind:'drum', x:0, z:0, r:147, y0:98, y1:100.6 });
  for (const s of [1, -1]) {
    solids.push({ kind:'drum', x:s * 25.6, z:162, r:8.7, y0:0, y1:66 });
    const w = 20 - 11.4; box(s * (11.4 + w / 2), 163, w, 10, 0, 55); box(s * (GATE.hw + 3), 160, 6, 8, 0, 55);      // 拱兩側
    box(s * (HALL.half + .5), 131, 1.8, 52, 0, 40); box(s * (GATE.hw + 6), 156.5, 12, 1.6, 0, 34);                    // 大廳外牆、南牆
    box(s * 11.7, 107, 14.6, 2, 0, 34);
    box(s * (STAIR.half + 1.6), 177.3, 3.2, 19, 0, FLOOR + 1); solids.push({ kind:'drum', x:s * (STAIR.half + 1.6), z:STAIR.top + 7.4, r:1, y0:FLOOR, y1:FLOOR + 3.6 });
    box(s * 8.3, 112, 1.8, 12, 0, LAND + .9); box(s * 8.3, 123.2, 1.8, 10.6, 0, FLOOR + 2.8);
    for (let i = 0; i < HALL.count; i++) solids.push({ kind:'drum', x:s * HALL.col, z:HALL.first - HALL.gap * i, r:1.45, y0:FLOOR - 1, y1:20 });
  }
  box(0, 163, 23, 10, 35, 55); box(0, 131, 38, 52, 33, 36); solids.push({ kind:'box', x:0, z:105, w:9, d:.55, y0:0, y1:34, gate:'seal' });
  box(0, (106 + STAIR.top) / 2, 38, STAIR.top - 106, 0, FLOOR);
  solids.push({ kind:'ramp', x:0, z:STAIR.top + STAIR.steps * STAIR.run / 2, w:STAIR.half * 2, d:STAIR.steps * STAIR.run, turn:0, y0:FLOOR - STAIR.steps * STAIR.rise, y1:FLOOR });
  solids.push({ kind:'ramp', x:0, z:122.2, w:14.8, d:10, turn:0, y0:FLOOR, y1:LAND }); box(0, 111.6, 15, 11.4, FLOOR, LAND);
  for (const [x, z, t, s] of statues) box(x, z, 6.2 * s + 1.4, 6.2 * s + 1.4, 0, 18, t);
  solids.push(...made.solids, ...tents.solids);

  const lit = (x, y, z, power, distance) => ({ x:CX + x, y, z:CZ + z, color:'#b4d8ff', power, distance });
  const room = { name:'迷宮塔入口大廳', x:CX, z:CZ + 131.5, w:36, d:51, turn:0, y0:FLOOR - 1, y1:33, hide:[], lights:[lit(0, FLOOR + 9, 141, 24, 30), lit(0, FLOOR + 9, 124, 24, 30), lit(0, LAND + 6, 113, 26, 20)] };

  const hidden = kit.scene.children.filter(o => o.name.startsWith('block-')).map(o => o.name.slice(6)).filter(n => !['land', 'labyrinth', 'beasts', 'quests'].includes(n));
  const rooms = layout(solids, CX, CZ, hidden), land = kit.scene.getObjectByName('block-land');
  await kit.pause();
  const inside = maze(kit, solids); group.add(inside.group);
  const watch = garrison(kit, group, solids, CENTRE);
  let lift = 0, deep = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); let level = -1;
  function update(dt, elapsed, camera) {
    const c = camera.position, x = c.x - CX, z = c.z - CZ, flat = hypot(x, z), k = kit.detail.value, gap = hypot(max(0, flat - 150), max(0, c.y - 100)), next = gap > 540 * max(.8, k) ? 0 : gap > 130 * k ? 1 : 2;
    const below = kit.inside === NAME;
    if (below !== deep) {
      deep = below; land.visible = !below; top.visible = !below; level = posed = -1;
    }
    const unlocked = kit.areas.quests?.quests.state('door') === 'done';
    lift = !unlocked ? 0 : calm.matches || southOfGate() ? 1 : Math.min(1, lift + dt / 1.9);
    function southOfGate() { return z > 165 || flat > 190; }
    gateLeaf.position.y = -14.2 * lift * lift * (3 - 2 * lift);
    kit.walk.setGate('seal', lift > .56);
    inside.group.visible = below || lift > 0 && z >= 100 && z < 188 && abs(x) < 40;
    if (inside.group.visible) inside.update(dt, elapsed, watch.open, z);
    watch.update(dt, elapsed, below || unlocked && z > 90 && z < 175 && abs(x) < 30);
    if (next !== level) {
      level = next; far.visible = !below && !next;
      for (const o of parts) { o.visible = !below && next > 0; const s = o.geometry.userData.steps; o.geometry.setDrawRange(0, s[next]); }
      kit.refreshShadow();
    }
    // 近景塔身的門洞是通的，所以門洞看得進去的角度都要顯示大廳，不限距離
    const seen = kit.inside === room.name || z > 100 && abs(x) < 30 + max(0, z - 156) * 1.6, south = hypot(x, z - 210, c.y);
    const pose = below || next === 0 ? 2 : hypot(x, z - 184, c.y - 12) < 62 * k ? 0 : 1; if (pose !== posed) { posed = pose; guards.forEach((pair, i) => { for (const o of pair) o.visible = i === pose; }); kit.refreshShadow(); }
    inner.visible = sign.visible = below ? z > 5 && abs(x) < 20 : seen && next > 0;
    gateLeaf.visible = inner.visible && lift < 1;
    square.visible = !below && south < 480 * k; site.visible = !below && south < 210 * k; flames.visible = !below && next > 0 && south < 520;
    if (next && !calm.matches) { clock.value = elapsed; uniforms.wayClock.value = elapsed; uniforms.wayFlicker.value = 1 + .1 * sin(elapsed * 9.1) * sin(elapsed * 5.3); }
  }
  const world = solids.map(s => ({ ...s, x:s.x + CX, z:s.z + CZ }));
  return { group, world:true, solids:world, foes:watch.foes, hall:watch.hall, ground:watch.ground, kinds:watch.kinds, inBattle:watch.inBattle, disengage:watch.disengage, get engaged() { return watch.engaged; }, rooms:[room, ...rooms], get gateY() { return gateLeaf.position.y; }, update };
}

// 塔頂：上一層的底未顯示時，由上方看到的石面
function roof(m) {
  const at = (r, i) => [r * sin((i + .5) * STEP), 100.5, r * cos((i + .5) * STEP)];
  for (let i = 0; i < BAYS; i++) { m.faces([[at(149, i - 1), at(149, i), [0, 100.5, 0]]], TONE.dark, { tone:0 }); }
}

export default { name:'labyrinth', group:'outer', priority:30, visible:distance => true, space:'world', build };
