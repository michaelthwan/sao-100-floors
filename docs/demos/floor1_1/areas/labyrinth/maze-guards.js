// 迷宮塔第一層的守衛。走近封印門時才下載模型。休息室、藏庫和守層房前廳是安全的地方，敵人不會追進去。
import * as THREE from 'three';
import { FOES } from '../../play/combat-data.js';
import { bindFoes, ANGRY } from '../../shared/creatures/beasts-fight.js';
import { createShards } from '../../shared/creatures/beasts-shards.js';
import { NAME, ROOMS, floorAt } from './maze-plan.js';
import { throne } from './maze-lord.js';

// [種類, x, z, 走動半徑, 面向]，以塔心為原點
const POSTS = [['trooper', -4, 41, 2.6, 0], ['trooper', 5, 37, 2.6, 0], ['trooper', 49.5, -45.5, 2.4, 0], ['trooper', 43, -50, 2.4, .6], ['sentinel', 39, -55, 1.6, 1]];
const WALK = new Set(['west', 'pass', 'hall', 'east', 'restOut', 'stair', 'throne']), CELL = .25, X0 = -36, Z0 = -118, W = 410, H = 804;
const { floor, hypot, sin, cos, min, max, sqrt } = Math;

export function guards(kit, parent, solids, [CX, CZ]) {
  // 可走的格：在准許的房間內，離牆、柱和擺設不少於半個身位
  const mask = new Uint8Array(W * H), cell = (x, z) => { const i = floor((x - CX - X0) / CELL), j = floor((z - CZ - Z0) / CELL); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  for (const r of ROOMS) if (WALK.has(r.id)) for (let z = r.z0; z < r.z1; z += CELL) for (let x = r.x0; x < r.x1; x += CELL) { const c = cell(x + CX + .01, z + CZ + .01); if (c >= 0) mask[c] = 1; }
  for (const s of solids) {
    if (s.kind === 'ramp') continue; const y = floorAt(s.x, s.z); if (s.y0 > y + 1.2 || s.y1 < y + .35) continue;
    const turn = s.turn ?? 0, c = cos(turn), q = sin(turn), hw = (s.r ?? s.w / 2) + .38, hd = (s.r ?? s.d / 2) + .38, R = hypot(hw, hd);
    if (R > 40) continue;
    for (let z = s.z - R; z <= s.z + R; z += CELL) for (let x = s.x - R; x <= s.x + R; x += CELL) { const dx = x - s.x, dz = z - s.z, u = dx * c - dz * q, v = dx * q + dz * c; if (s.r ? hypot(dx, dz) < hw : Math.abs(u) < hw && Math.abs(v) < hd) { const k = cell(x + CX, z + CZ); if (k >= 0) mask[k] = 0; } }
  }
  const ground = { free:(x, z) => { const c = cell(x, z); return c >= 0 && mask[c] === 1; }, block() {} };
  // 塔內的地面和戶外的地形不同高
  const inner = Object.create(kit, { height:{ value:(x, z) => floorAt(x - CX, z - CZ) } }), chance = kit.randomizer(5402), shards = createShards(chance), group = new THREE.Group(); group.name = 'maze-guards'; group.visible = false; parent.add(group);
  // 模型用世界座標，塔的群組已移到塔心
  group.position.set(-CX, 0, -CZ); group.add(shards.mesh);
  const hall = throne(kit, group, ground, inner, kit.randomizer(5403), chance, [CX, CZ]), foes = [], who = { x:0, z:0, near:false, roll:false }; let troops = [], pack = null, asked = false, was = false;

  const pad = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-6,
    vertexShader:'varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader:'varying vec2 at;void main(){float r=dot(at,at);if(r>1.)discard;gl_FragColor=vec4(.01,.015,.025,(1.-r)*(1.-r)*.62);}' }), POSTS.length + 5);
  pad.frustumCulled = false; pad.renderOrder = 2; group.add(pad); const m4 = new THREE.Matrix4();

  async function load() {
    try {
      const { kobolds } = await import('../../shared/creatures/foe-kobold.js'), random = kit.randomizer(5401);
      troops = await Promise.all(['trooper', 'sentinel'].map(kind => kobolds(kind, POSTS.filter(p => p[0] === kind).map(([, x, z, r, yaw]) => [x + CX, z + CZ, r, true, yaw]), group, ground, inner, random)));
      await kit.warm?.(group)?.catch?.(() => {});
      const all = troops.flatMap(t => t.animals); all.forEach(a => { a.others = all; }); pack = bindFoes(inner, all, ground, chance); foes.push(...all);
    } catch (error) { console.warn('[maze] 沒有守衛', error); }
  }
  // 任務「沒人寫的那一頁」接下後，青銅門才會開
  const quest = () => kit.areas.quests?.quests.state('lord');
  let shared = false; const open = () => { const q = quest(); return q === 'active' || q === 'done'; };
  const rest = () => { hall.leave(); for (const a of foes) if (a.foe.state !== 'idle' && a.foe.state !== 'dead') a.foe.rest(); };

  return {
    foes, ground, hall, kinds:['trooper', 'sentinel', 'lord'], get open() { return open(); }, disengage() { pack?.disengage(); hall.leave(); }, get engaged() { return foes.reduce((n, a) => n + ANGRY.has(a.foe.state), 0); },
    // 迷宮內除休息室外都可以拔劍
    inBattle(x, z, y) { const u = x - CX, v = z - CZ; return y > 9 && ROOMS.some(r => r.id !== 'rest' && r.id !== 'threshold' && r.id !== 'bronze' && u > r.x0 && u < r.x1 && v > r.z0 && v < r.z1); },
    update(dt, elapsed, near) {
      if (near && !asked) { asked = true; load(); }
      const on = kit.inside === NAME; group.visible = on; if (!on) { if (was) rest(); was = false; return; } was = true; if (!pack) return;
      pack.time(elapsed); dt = min(dt, .05) * (kit.slow ?? 1); const hero = kit.hero, held = !!kit.play?.panel && kit.play.panel !== 'fall' || !!kit.hold; if (!hero) return;
      who.x = hero.x; who.z = hero.z; who.roll = !!kit.fight?.roll; who.near = Math.abs(hero.y - floorAt(hero.x - CX, hero.z - CZ)) < 3; shards.update(held ? 0 : dt); let n = 0;
      if (open() && hero.z - CZ < -30) hall.ask(); if (hall.ready && !shared) { shared = true; foes.push(...hall.foes); } hall.pack?.time(elapsed); const gone = kit.areas.quests?.quests.current('lord')?.id === 'page'; hall.update(held ? 0 : dt, hero, held, gone);
      for (const t of shared ? [...troops, ...hall.troops] : troops) {
        t.begin();
        for (const a of t.animals) {
          const f = a.foe, far = hypot(a.x - hero.x, a.z - hero.z); if (f.state === 'dead' && !a.summon && !(gone && a.phase)) (a.phase ? hall.pack : pack).revive(a, who.x, who.z, elapsed);
          if (far > 70) { if (f.state !== 'idle' && f.state !== 'dead') f.rest(); continue; }
          if (dt > 0 && !(held && f.state !== 'idle')) { const { x, z } = a; f.think(dt, who); if (f.state !== 'dead') a.step(dt, who.x, who.z, who.near); f.after(dt, x, z); if (f.state === 'dead' && f.look.burst >= 1 && !a.burst) { a.burst = true; shards.burst(a); } a.body.step(dt); }
          if (f.state === 'dead' && f.look.burst >= 1) continue;
          t.draw(a, far < 30, a.size, far / 34); pad.setMatrixAt(n++, m4.makeScale(1.25 * a.size, 1, 1.25 * a.size).setPosition(a.x, a.y + .03, a.z));
        }
        t.end();
      }
      pad.count = n; pad.visible = n > 0; pad.instanceMatrix.needsUpdate = true;
    },
  };
}
