// 有名字的人物：站在 play/cast.js 的位置，會轉身望向走近的玩家，也負責開啟對話視窗。
// 全部人物一次繪製，影子一次，名牌一次。遠處的人不顯示。
import * as THREE from 'three';
import { CAST } from '../../play/cast.js';
import '../../play/cast-far.js';
import { createDialogue } from '../../quests/dialogue.js';
import { OUTLOOK, LEVELS, body } from '../../shared/routes/folk-cast.js';
import { FAR } from './folk-far.js';
import { WIDE, folkMaterial, shadeMaterial } from '../../shared/routes/folk-skin.js';
import { buildNames } from './folk-names.js';

const { sin, cos, PI, hypot, min, max, abs, atan2, round } = Math;
const linear = hex => new THREE.Color('#' + hex).toArray();
// 兩個室內人物的位置，按吧台後方和祭壇台階的實際空位選定。y 為地板高度
const INDOOR = {
  hanna:{ at:[-136.68, 582.54], face:178, y:.12, range:3.2 },
  irene:{ at:[219.3, 901.25], face:270, y:.64 },
};
// 手勢：[左臂抬, 左肘, 右臂抬, 右肘, 左外張, 左內轉, 右外張, 右內轉]，數值沿用 street-people.js
const HOLD = {
  rest:[.02, .20, .03, .24, .02, .15, .02, .15], both:[-.28, 1.62, -.28, 1.62, .62, 1.25, .62, 1.25], crossed:[.42, 1.62, .52, 1.66, .10, 1.12, .10, 1.10], clasp:[.10, 1.02, .12, 1.05, .00, .60, .00, .60],
  think:[.42, 1.60, .55, 2.18, .06, 1.12, .02, .42], tell:[.10, .60, .22, 1.10, .04, .25, .10, .15], spear:[.02, .20, .10, 1.00, .02, .15, .00, .00], cane:[.04, .30, .10, .62, .03, .2, .00, .00], ladle:[.10, 1.05, .18, 1.10, .00, .62, .10, .12],
};
Object.assign(OUTLOOK, FAR);
// 西北門的抄手沿用旅人的服裝與手勢，仍在同一批繪製。
OUTLOOK.man = { ...OUTLOOK.fenn, type:{ ...OUTLOOK.fenn.type, name:'man', girl:true, hair:'tail' }, extra:null,
  size:.92, colours:['CCD9E1','394466','34486A','326777','F2B655'], hair:'412A32', holds:['think','clasp'] };
const REACH = [5.2, 12, 25, 45, 80], SIGHT = 140, INSIDE = 45;
const limit = (v, k) => max(-k, min(k, v)), wrap = a => a - PI * 2 * round(a / (PI * 2)), ease = t => t * t * (3 - 2 * t);

export async function build(kit) {
  const { play, ui } = kit, group = new THREE.Group(), solids = [];
  for (const id in INDOOR) if (CAST[id] && !CAST[id].at) Object.assign(CAST[id], INDOOR[id]);
  const ids = Object.keys(CAST).filter(id => OUTLOOK[id] && CAST[id].at), n = ids.length;
  const data = new Float32Array(n * WIDE * 4);
  const people = ids.map((id, i) => {
    const c = CAST[id], look = OUTLOOK[id], { type } = look, [x, z] = c.at, turn = PI - c.face * PI / 180, colours = look.colours.map(linear);
    const p = { id, i, name:c.name, role:c.role, inside:c.inside, x, z, y:c.y ?? kit.height(x, z), home:turn, turn, size:look.size, wide:look.wide, tall:look.size * (type.spear ? 1.80 : 1.78) + .10, steady:look.steady, holds:look.holds.map(h => HOLD[h]), at:i * WIDE * 4,
      level:LEVELS - 1, mind:0, gaze:0, pace:0, phase:0, talk:0, mouth:0, near:false, seen:false };
    const [top, low, vest, cloak, trim] = colours;
    data.set([...top, i * 1.7, ...low, 0, ...cloak, 0, ...linear(look.hair), 0, ...linear(look.skin), 0, ...p.holds[0], ...linear(look.eyes), type.old ? 3 : type.girl ? 1 : 0, ...vest, 0, ...trim, look.nod ?? 0, 0, 0, 0, 0, 0, look.smile, look.freckles, look.fill ?? 0], p.at);
    solids.push({ kind:'drum', x, z, r:.27, y0:p.y - .5, y1:p.y + 1.8 });
    return p;
  });
  const texture = new THREE.DataTexture(data, WIDE, n, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  const uniforms = { folk:{ value:texture }, beat:{ value:0 }, going:{ value:1 } };
  const shapes = ids.map(id => Array.from({ length:LEVELS }, (_, l) => body(id, l))), all = shapes.flat();
  const mesh = new THREE.BatchedMesh(n, all.reduce((s, g) => s + g.attributes.position.count, 0), all.reduce((s, g) => s + g.index.count, 0), folkMaterial(uniforms));
  mesh.name = 'folk'; mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
  const forms = shapes.map(list => list.map(g => mesh.addGeometry(g)));
  const facts = Object.fromEntries(ids.map((id, i) => [id, shapes[i].map(g => g.index.count / 3)]));
  all.forEach(g => g.dispose());

  const shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 1.25).rotateX(-PI / 2).translate(0, 0, .5), shadeMaterial(), n);
  shadows.name = 'folk-shade'; shadows.receiveShadow = true; shadows.frustumCulled = false; shadows.renderOrder = 2;
  const matrix = new THREE.Matrix4(), spin = new THREE.Quaternion(), slant = new THREE.Quaternion(), lean = new THREE.Quaternion(), place = new THREE.Vector3(), scale = new THREE.Vector3(), up = THREE.Object3D.DEFAULT_UP, normal = new THREE.Vector3();
  const facing = new THREE.Vector3(9, 9, 9);
  let stretch = 1;
  function stand(p) { mesh.setMatrixAt(p.i, matrix.compose(place.set(p.x, p.y + .005, p.z), spin.setFromAxisAngle(up, p.turn), scale.set(p.size * p.wide, p.size, p.size * p.wide))); }
  // 影子平貼地面，斜坡上跟著傾斜。室內沒有陽光，只留腳邊的接觸影
  function shade(p) {
    if (p.inside) lean.identity(); else lean.setFromUnitVectors(up, kit.terrain.normal(p.x, p.z, normal));
    shadows.setMatrixAt(p.i, matrix.compose(place.set(p.x, p.y + .028, p.z), lean.multiply(slant), scale.set(p.seen ? 1 : 0, 1, p.seen ? p.size * 1.73 * stretch : 0)));
    shadows.instanceMatrix.needsUpdate = true;
  }
  for (const p of people) { mesh.addInstance(forms[p.i][p.level]); mesh.setVisibleAt(p.i, false); stand(p); shade(p); }
  const names = buildNames(kit, people), away = new Float32Array(n).fill(1e6);
  group.add(mesh, shadows, names.mesh);

  // ---- 互動和對話
  const byId = new Map(people.map(p => [p.id, p])), marks = new Map();
  let speaker = null, speech = 0;
  for (const p of people) { const t = { id:'talk-' + p.id, x:p.x, z:p.z, y:p.y, range:CAST[p.id].range ?? 2.8, prompt:`和${p.name}交談`, use:() => play.talk(p.id) }; marks.set(p.id, t); play.target(t); }
  createDialogue(play, ui, kit.hour, {
    // 開始說一句話，seconds 為嘴動的時間；who 為 null 時結束
    speak(who, seconds) { speaker = who ? byId.get(who) : null; speech = seconds; },
  });

  // 村屋的地板高度由村莊決定。村莊載入後向下量一次
  let unsettled = people.filter(p => p.inside === 'horunka-house'), tries = 0;
  const ray = new THREE.Raycaster();
  function settle() {
    const village = kit.scene.getObjectByName('horunka');
    if (!village || ++tries > 20) return;
    for (const p of unsettled) {
      ray.set(place.set(p.x, p.y + 1.1, p.z), normal.set(0, -1, 0)); ray.far = 1.4;
      let floor = null;
      try { floor = ray.intersectObject(village, true)[0]?.point.y ?? null; } catch (error) { console.warn('[folk] 未能量度村屋地板', error); }
      if (floor === null || floor < p.y - .1) continue;
      p.y = floor; marks.get(p.id).y = floor; names.place(p.i, floor + p.tall); stand(p); shade(p);
    }
    unsettled = [];
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let clock = 0, wait = 0, dirty = false;
  function tell(at, v) { if (abs(data[at] - v) > 1e-4) { data[at] = v; dirty = true; } }
  // 顯示範圍和精細度
  function sort(eye) {
    const k = kit.detail.value;
    let any = false;
    for (const p of people) {
      const d = hypot(p.x - eye.x, p.y + 1 - eye.y, p.z - eye.z), seen = d < (p.inside ? INSIDE : SIGHT) * (p.inside ? 1 : min(k, 2)) + (p.seen ? 3 : 0);
      if (seen !== p.seen) { p.seen = seen; mesh.setVisibleAt(p.i, seen); shade(p); }
      if (!seen) continue;
      any = true;
      let level = 0;
      while (level < LEVELS - 1 && d - (p.level > level ? 0 : .8) > REACH[level] * k) level++;
      if (p === speaker) level = 0;
      if (level !== p.level) { p.level = level; mesh.setGeometryIdAt(p.i, forms[p.i][level]); }
    }
    mesh.visible = shadows.visible = any;
  }
  function live(p, dt, eye, still) {
    const dx = eye.x - p.x, dz = eye.z - p.z, d = hypot(dx, dz), level = abs(eye.y - 1.7 - p.y) < 2.2, talking = p === speaker;
    const close = level && d < (p.near ? 5.8 : 5) && !(p.inside && !kit.inside);
    p.near = close;
    // 先轉頭，角度大時才轉身；對話時整個人面向玩家
    const to = wrap(atan2(dx, dz) - p.home), goal = close ? p.home + to - limit(to, talking ? .12 : .55) : p.home;
    const swing = limit(wrap(goal - p.turn) * min(1, 5 * dt), 2.4 * dt);
    if (abs(swing) > 1e-5) { p.turn += swing; stand(p); }
    const rate = dt > 0 ? abs(swing) / dt : 0;
    p.phase = (p.phase + abs(swing) * 1.6) % (PI * 2);
    p.pace += (min(.42, rate * .17) - p.pace) * min(1, 8 * dt); if (p.pace < .004) p.pace = 0;
    p.mind += ((close ? 1 : 0) - p.mind) * min(1, 4 * dt); if (p.mind < .002) p.mind = 0;
    p.gaze += ((close ? limit(wrap(atan2(dx, dz) - p.turn), .95) : 0) - p.gaze) * min(1, 7 * dt);
    const says = talking && speech > 0 && !still, beat = clock * 9 + p.i;
    p.talk += ((says && !p.steady ? .75 : 0) - p.talk) * min(1, 4 * dt); if (p.talk < .002) p.talk = 0;
    p.mouth += ((says ? max(0, .35 + .4 * sin(beat) + .35 * sin(beat * 1.73 + 1)) : 0) - p.mouth) * min(1, 18 * dt); if (p.mouth < .004) p.mouth = 0;
    const o = p.at;
    tell(o + 40, p.pace); tell(o + 41, p.phase); tell(o + 42, p.mind); tell(o + 43, p.gaze); tell(o + 15, p.talk); tell(o + 44, p.mouth);
    // 每十多秒換一次手勢
    if (p.holds.length > 1 && !still) {
      const span = 11 + p.i % 4 * 1.7, t = (clock + p.i * 5) / span, k = ease(min(1, (t % 1) * span / 1.1)), now = Math.floor(t) % 2, a = p.holds[1 - now], b = p.holds[now];
      for (let j = 0; j < 8; j++) tell(o + 20 + j, a[j] + (b[j] - a[j]) * k);
    }
  }
  // 對話時鏡頭轉向人物，並把臉放在視窗上方；結束後轉回原來的方向。main.js 每幀先設定方向，這裡只作暫時修正
  let hold = 0, aimed = null;
  function frame(dt, camera, still) {
    if (speaker) aimed = speaker;
    hold = still ? +!!speaker : max(0, min(1, hold + (speaker ? dt : -dt) * 2.6));
    if (!hold || !aimed) return;
    const eye = camera.position, dx = aimed.x - eye.x, dz = aimed.z - eye.z, k = ease(hold);
    const face = atan2(aimed.y + aimed.size * 1.56 - eye.y, max(.3, hypot(dx, dz))), below = Math.atan(.42 * Math.tan(camera.fov * PI / 360));
    camera.rotation.y += wrap(atan2(-dx, -dz) - camera.rotation.y) * k;
    camera.rotation.x += (face - below - camera.rotation.x) * k;
  }
  function update(dt, elapsed, camera) {
    const eye = camera.position, still = calm.matches;
    uniforms.going.value = still ? 0 : 1;
    if (!still) { clock += dt; uniforms.beat.value = clock; }
    if (speech > 0) speech -= dt;
    if (facing.distanceToSquared(kit.aim) > 1e-5) {
      facing.copy(kit.aim); stretch = min(3.2, hypot(facing.x, facing.z) / max(.05, facing.y)); slant.setFromAxisAngle(up, atan2(-facing.x, -facing.z));
      people.forEach(shade);
    }
    if ((wait -= dt) <= 0) { wait = .2; if (unsettled.length) settle(); sort(eye); }
    for (const p of people) { away[p.i] = p.seen && !(p.inside && !kit.inside && hypot(p.x - eye.x, p.z - eye.z) > 7) ? hypot(p.x - eye.x, p.y + 1.5 - eye.y, p.z - eye.z) : 1e6; if (p.seen) live(p, min(dt, .1), eye, still); }
    frame(dt, camera, still);
    names.update(away);
    if (dirty) { texture.needsUpdate = true; dirty = false; }
  }
  return { group, world:true, solids, update, facts, people };
}

export default { name:'folk', group:'outer', priority:10, visible:distance => true, space:'world', build };
