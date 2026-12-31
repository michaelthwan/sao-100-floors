import { FALL_VIEW } from '../play/combat-data.js';
export function createLoop({ view, live, $, THREE, camera, renderer, sun, aim, world, eye, TX, TZ, ready, seen, going, combat, dialog, play, run, kit, hero, follow, walk, plan, rooms, swap, light, film, areas, ui, scene, names, hush, overlay }) {
let indoor = 0;
// ---- 陰影跟隨鏡頭，移動夠遠才重算
const focus = new THREE.Vector3(1e9, 0, 0), wanted = new THREE.Vector3(), look = new THREE.Vector3();
let reach = 0, elapsed = 0;
function shade() {
  const y = camera.position.y, r = y < 30 ? 120 : y < 120 ? 280 : 620, step = r * .3;
  camera.getWorldDirection(look);
  const l = Math.hypot(look.x, look.z) || 1, ahead = Math.min(r * .6 + y, 900);
  wanted.set(Math.round((camera.position.x + look.x / l * ahead) / step) * step, 0, Math.round((camera.position.z + look.z / l * ahead) / step) * step);
  if (!view.dirty && r === reach && wanted.equals(focus)) return;
  focus.copy(wanted); reach = r; view.dirty = false;
  sun.target.position.copy(focus);
  sun.position.copy(aim).multiplyScalar(1150).add(focus);
  const c = sun.shadow.camera;
  c.left = c.bottom = -r; c.right = c.top = r; c.near = 100; c.far = 2600;
  c.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}

// ---- 效能
const gl = renderer.getContext(), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), queries = [];
let frames = [], since = performance.now(), last = since, gpu = [], calls = 0, tris = 0;
function report(now) {
  if (now - since < 700) return;
  const sorted = [...frames].sort((a, b) => a - b), mean = frames.reduce((a, b) => a + b, 0) / frames.length;
  const rows = [['FPS', (1000 / mean).toFixed(0)], ['慢幀 P95', sorted[Math.ceil(sorted.length * .95) - 1].toFixed(1) + ' ms'],
    ['GPU 耗時', gpu.length ? (gpu.reduce((a, b) => a + b, 0) / gpu.length).toFixed(1) + ' ms' : '不支援'], ['繪製次數', calls.toLocaleString()], ['三角形', tris.toLocaleString()],
    ['房屋', world.houses.toLocaleString()], ['樹', world.trees.toLocaleString()], ['高度', camera.position.y.toFixed(0) + ' m'], ['離廣場', Math.hypot(eye.x - TX, eye.z - TZ).toFixed(0) + ' m']];
  $('stats').replaceChildren(...rows.map(([k, v]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = v; d.append(k, b); return d; }));
  frames = []; gpu = []; since = now;
}
// 載入期間每秒最多畫十幅，把時間留給建造。玩家已在操作時照常繪畫
let loading = true; ready.finally(() => { loading = false; });
const busy = () => !!view.drag || Object.values(view.keys).some(Boolean);
const move = new THREE.Vector3(), wish = new THREE.Vector3(), held = (...c) => c.some(k => view.keys[k]) ? 1 : 0;
let snug = 0;
// 重擊時視角稍為收窄。鏡頭的 fov 不變，所以和其他視角、改變大小都不衝突
function squeeze(deg) { const zoom = Math.abs(deg) > .01 ? Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad((camera.fov - deg) / 2)) : 1; if (Math.abs(camera.zoom - zoom) > 1e-5) { camera.zoom = zoom; camera.updateProjectionMatrix(); } }
function clip(near) { if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); } }
function frame(now) {
  if (loading && now - last < 100 && !busy()) return;
  const ms = now - last, dt = Math.min(ms / 1000, .05);
  last = now;
  const led = live.journey.update(dt), third = !view.flying && !led;
  if (combat.falling) view.pitch += (FALL_VIEW.pitch - view.pitch) * (1 - Math.exp(-FALL_VIEW.rate * dt));   // 倒下時鏡頭俯視
  // 其他程式直接移動了鏡頭（測試工具、到達鏡頭）：當作移動玩家
  if (!camera.position.equals(seen)) { eye.copy(camera.position); if (third) follow.snap(); }
  camera.rotation.set(view.pitch, view.yaw, 0, 'YXZ');
  move.set(held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'), 0, held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'));
  if (play.panel || led || dialog.open || view.solidView || view.flying) run.stop();
  if (play.panel || led || dialog.open) move.set(0, 0, 0);
  if (run.active) { view.yaw = run.guide(dt, move, view.yaw); camera.rotation.y = view.yaw; }
  // 戰鬥先算：出招和閃避時不接受走路，頓幀時身體停住
  const act = combat.update(dt, third && !view.solidView, wish.copy(move).applyAxisAngle(THREE.Object3D.DEFAULT_UP, view.yaw), view.yaw); if (act.turn && !view.drag) { view.yaw += act.turn; camera.rotation.y = view.yaw; } if (!act.free) { move.set(0, 0, 0); going.multiplyScalar(Math.exp(-22 * dt)); }
  const fast = held('ShiftLeft', 'ShiftRight') || !view.flying && combat.running;
  if (view.flying) {
    move.applyQuaternion(camera.quaternion);
    move.y += held('KeyE', 'Space') - held('KeyQ');
  } else move.applyAxisAngle(THREE.Object3D.DEFAULT_UP, view.yaw);
  // 趕路由慢至快，戰鬥仍為 4.6 與 8.4 公尺／秒
  const p = camera.position;
  move.multiplyScalar((view.flying ? fast ? 360 : 90 : run.pace(dt, fast, move.lengthSq()) * (kit.pace ?? 1) * hero.slow) / Math.max(1, move.length()));
  if (third) {
    // 起步和停步各約 0.15 秒。戰鬥的閃避、擊退由 hero.push 加入，同樣受牆阻擋
    going.lerp(move, 1 - Math.exp(-(run.fighting() ? move.x || move.z ? 14 : 18 : move.lengthSq() ? 17 : 24) * dt)); if (!move.x && !move.z && going.length() < .12) going.set(0, 0, 0);
    const [px, pz] = hero.takePush();
    if (!view.solidView && act.free && !run.fighting() && !hero.drawn && !hero.doing && !px && !pz && move.lengthSq() > 9) walk.launch(eye, going.x, going.z);
    const wasX = eye.x, wasZ = eye.z, feet = combat.step(walk, eye, going.x * dt + px, going.z * dt + pz, dt);
    eye.y = feet + 1.7;
    p.copy(follow.update(eye, view.yaw, view.pitch, dt, !run.fighting() && act.free ? Math.hypot(eye.x - wasX, eye.z - wasZ) / Math.max(.001, dt) : 0));
    const lead = follow.lead; if (lead) { const off = lead.yaw - view.yaw; camera.rotation.y += Math.atan2(Math.sin(off), Math.cos(off)) * lead.k; }
    const near = p.distanceTo(eye), shown = THREE.MathUtils.smoothstep(near, .55, 1.05);
    hero.floor = walk.feet; hero.update(act.dt, { x:eye.x, y:feet, z:eye.z }, eye.x - wasX, eye.z - wasZ, { yaw:view.yaw, pitch:view.pitch, grounded:walk.grounded, show:!view.solidView && !follow.first, fade:shown });
    // 鏡頭貼近牆時縮短近裁面，牆才不會被切開。離開一會才還原
    snug = kit.inside || follow.arm < follow.zoom * .9 ? .6 : snug - dt; clip(snug > 0 && !follow.first ? .1 : .3);
  } else {
    going.set(0, 0, 0); move.multiplyScalar(dt); p.add(move); clip(.3);
    const base = world.height(p.x, p.z) + 1.7;
    p.y = THREE.MathUtils.clamp(p.y, base, 2500); eye.copy(p);
    hero.x = p.x; hero.y = p.y - 1.7; hero.z = p.z; hero.yaw = view.yaw; hero.group.visible = false;
  }
  // 震動加在鏡頭上，不影響玩家的位置
  const jolt = combat.after(dt, camera, third && !view.solidView); if (third) { p.x += jolt.x; p.y += jolt.y; p.z += jolt.z; camera.rotation.z = jolt.roll; } squeeze(third ? jolt.fov - follow.widen : 0);
  seen.copy(p);
  // 以下看鏡頭而不看玩家：看得見甚麼、精細度和陰影範圍都由鏡頭決定
  // 在城外遠處而又低於城牆時，水池花園完全被城牆擋住
  // 在地壘以北的低處，整個城鎮都被地壘擋住
  const beyond = p.z < plan.horst.z - 90 && p.y < 34 ? 2 : p.y < 24 && Math.hypot(p.x - TX, p.z - TZ) > 750 ? 1 : 0;
  if (rooms.update(camera) || beyond !== view.distant) { view.distant = beyond; swap(); }
  elapsed += dt;
  if (light.update(dt, elapsed, camera, view.flow)) view.dirty = true;
  indoor += ((kit.inside ? 1 : 0) - indoor) * Math.min(1, dt * 3);
  film.grade.uniforms.indoor.value = indoor;
  if (!view.solidView) for (const a in areas) areas[a].update?.(dt, elapsed, camera);
  ui.prompt(play.update(camera, !view.flying && !view.solidView && !led));
  kit.travel?.update(elapsed, led || view.solidView ? null : !view.flying);
  if (kit.takeShadowRequest()) view.dirty = true;
  shade();
  renderer.info.reset();
  hero.shadow(renderer);
  let q;
  const measuring = !$('stats').hidden;
  if (measuring && timer && queries.length < 5) { q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
  globalThis.streetSample?.tick(camera.position);
  [calls, tris] = film.render(scene, camera, ms / 1000);
  if (names.visible && !kit.inside && !led) { if (third) hush(); else for (const s of names.children) s.visible = true; renderer.autoClear = false; renderer.render(overlay, camera); renderer.autoClear = true; }
  if (q) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(q); }
  while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) { const d = queries.shift(); if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(d, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(d); }
  if (!measuring) { since = now; return; }
  if (ms > 0 && ms < 1000) frames.push(ms);
  if (frames.length) report(now);
}
return { frame, get calls() { return calls; }, get tris() { return tris; } };
}
