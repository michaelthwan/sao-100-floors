// 城外任務的小物件：湖邊的牛鈴、雷傑爾的三支風桿、封住的門上的三個凹槽。
// 每處一至兩次繪製，只在走近時顯示。任務邏輯在 quests/quests.js。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BELL, POLES, DOOR } from '../../play/cast-far.js';

const { PI, sin, cos, hypot } = Math;
const tint = (g, hex) => {
  const c = new THREE.Color(hex), out = g.index ? g.toNonIndexed() : g, n = out.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  out.deleteAttribute('uv'); out.setAttribute('color', new THREE.BufferAttribute(a, 3)); return out;
};

export function buildProps(kit, quests) {
  const group = new THREE.Group(), clock = { value:0 };
  group.name = 'quest-props';
  const paint = (more = {}) => new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.7, side:THREE.DoubleSide, ...more });
  const put = (parts, material, name) => { const m = new THREE.Mesh(mergeGeometries(parts), material); parts.forEach(p => p.dispose()); m.name = name; m.receiveShadow = true; m.visible = false; group.add(m); return m; };

  // ---- 牛鈴：側躺在草地上，皮帶散在旁邊
  const by = kit.height(...BELL), profile = [[.001, .30], [.07, .30], [.095, .27], [.115, .12], [.15, 0], [.138, 0], [.10, .13]].map(p => new THREE.Vector2(...p));
  const tilt = g => g.rotateZ(1.18).rotateY(.7).translate(BELL[0], by + .14, BELL[1]);
  const bell = put([
    tilt(tint(new THREE.LatheGeometry(profile, 20), '#d6a548')), tilt(tint(new THREE.SphereGeometry(.035, 8, 6).translate(0, .02, 0), '#6d5a34')), tilt(tint(new THREE.TorusGeometry(.05, .012, 6, 12, PI).translate(0, .29, 0), '#a87b32')),
tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.12, .06, .04], [-.30, .03, .16], [-.52, .025, .10], [-.66, .03, .26], [-.86, .025, .22]].map(([x, y, z]) => new THREE.Vector3(BELL[0] + x, by + y, BELL[1] + z))), 22, .022, 5), '#6b4326'),
  ], paint({ roughness:.42, metalness:.25, emissive:'#7a5212', emissiveIntensity:.35 }), 'quest-bell');

  // ---- 風桿：木桿、橫木和基石；布條的形狀由 pull 決定，擺動在頂點著色器
  const wood = [], cloth = [], rows = 12;
  for (const { at:[x, z], pull } of POLES) {
    const y = kit.height(x, z);
    wood.push(tint(new THREE.CylinderGeometry(.045, .065, 3.6, 8).translate(x, y + 1.7, z), '#7a5636'), tint(new THREE.SphereGeometry(.08, 10, 7).translate(x, y + 3.54, z), '#c18d2f'), tint(new THREE.CylinderGeometry(.05, .05, .14, 8).translate(x, y + 3.2, z), '#2b8a86'));
    for (let i = 0; i < 6; i++) wood.push(tint(new THREE.DodecahedronGeometry(.13 + .03 * (i % 3)).scale(1, .7, 1).translate(x + .2 * cos(i * 1.05), y + .05, z + .2 * sin(i * 1.05)), i % 2 ? '#b9a27c' : '#a58e6a'));
    // 風由北面吹來，布條向南
    const down = (1 - pull) * PI / 2 * .96, pos = [], move = [], col = [], a = new THREE.Color('#c1502e'), b = new THREE.Color('#f0e4cc');
    const point = (i, s) => { const t = i / rows * 1.7; return [x + s * (.24 - .07 * i / rows) * (.35 + .65 * pull), y + 3.2 - sin(down) * t + s * .13 * (1 - pull) * .2, z + .06 + cos(down) * t]; };
    for (let i = 0; i < rows; i++) for (const [j, s] of [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]]) { pos.push(...point(j, s)); move.push(j / rows, pull, x); (i % 4 < 2 ? a : b).toArray(col, col.length); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('sway', new THREE.Float32BufferAttribute(move, 3)); g.computeVertexNormals();
    cloth.push(g);
  }
  const poles = put(wood, paint(), 'quest-poles');
  const strips = put(cloth, paint({ onBeforeCompile(s) {
    s.uniforms.propClock = clock;
    s.vertexShader = 'uniform float propClock;attribute vec3 sway;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float beat=propClock*(1.2+9.*sway.y)-sway.x*(3.+5.*sway.y)+sway.z;
      transformed.x+=sin(beat)*sway.x*(.03+.13*sway.y); transformed.y+=cos(beat*.8)*sway.x*.09*sway.y;`);
  } }), 'quest-strips');

  // ---- 門上的凹槽：石環和暗底。放上印後，兩個發光
  const [dx, dz] = DOOR.at, slots = [[-1.05, 1.75], [1.05, 1.75], [0, 3.1]], face = dz - .84, stone = [];
  for (const [x, y] of slots) stone.push(tint(new THREE.TorusGeometry(.40, .075, 8, 28).translate(dx + x, DOOR.y + y, face), '#c3cbd0'), tint(new THREE.CylinderGeometry(.38, .38, .04, 28).rotateX(PI / 2).translate(dx + x, DOOR.y + y, face), '#1d2730'));
  const ring = put(stone, paint(), 'quest-door');
  const seals = put(slots.slice(0, 2).flatMap(([x, y], i) => {
    const hex = i ? '#58d0c4' : '#ffc45c', at = g => g.translate(dx + x, DOOR.y + y, face + .05);
    return [tint(at(new THREE.TorusGeometry(.29, .03, 6, 28)), hex), ...(i ? [-.1, 0, .1].map(u => tint(at(new THREE.BoxGeometry(.045, .3, .03).translate(u, 0, 0)), hex)) : [tint(at(new THREE.CylinderGeometry(.06, .15, .26, 14, 1).scale(1, 1, .3)), hex)])];
  }), new THREE.MeshBasicMaterial({ vertexColors:true }), 'quest-seals');

  return { group, update(dt, elapsed, camera) {
    const p = camera.position, k = kit.detail.value;
    clock.value = elapsed % 6283;
    bell.visible = quests.going('bell') && quests.lacks('bell').length > 0 && hypot(p.x - BELL[0], p.z - BELL[1]) < 70 * k;
    poles.visible = strips.visible = hypot(p.x + 982, p.z - 787) < 130 * k;
    ring.visible = kit.inside === '迷宮塔入口大廳' || hypot(p.x - dx, p.z - dz) < 45;
    ring.position.y = seals.position.y = kit.areas.labyrinth?.gateY ?? 0;
    ring.visible &&= ring.position.y > -3.6;
    seals.visible = ring.visible && quests.state('door') === 'done';
  } };
}
