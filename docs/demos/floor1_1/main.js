import * as THREE from 'three';
import { AREAS, buildWorld } from './world.js?v=6';
import { createKit } from './kit.js?v=3';
import { createLight } from './light.js?v=1';
import { createFilm } from './film.js?v=1';
import { createWalk } from './walk.js?v=1';
import { createRooms } from './rooms.js?v=2';

const $ = id => document.getElementById(id), canvas = $('view');
const plan = await (await fetch('./layout.json?v=1')).json();
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;
const world = buildWorld(plan), { scene } = world;

const camera = new THREE.PerspectiveCamera(60, 1, .3, 6000);
const [TX, TZ] = plan.town.at, P = plan.places, V = plan.town.view;
// x, y, z, 朝向（0 為北，90 為東），俯仰，視角
const spots = {
  '動畫截圖角度':[TX, V.height, TZ - V.back, 180, -V.pitch, V.fov],
  '北門外':[TX, 6, TZ - 640, 180, 4], '北門大路（人的視線）':[TX, 1.7, TZ - 470, 180, 2],
  '水池花園':[TX + 5, 22, TZ + plan.town.poolN - 30, 180, -10], '轉移門廣場（人的視線）':[TX + 8, 1.7, TZ - 74, 180, 6],
  '黑鐵宮大廳（步行）':[TX, 1.7, TZ + plan.town.palace[0] - 47, 180, 8], '旅館（步行）':[TX - 2, 1.7, TZ - 374.5, 270, 6], '教堂（步行）':[TX + plan.town.church[0] - 32, 1.7, TZ + plan.town.church[1], 90, 9],
  '城鎮俯瞰':[TX - 560, 330, TZ - 620, 138, -26], '整層俯瞰':[0, 1500, 2350, 0, -38],
  '霍倫卡':[P.horunka[0] + 60, 32, P.horunka[1] + 170, 340, -10], '山谷':[plan.horst.gap - 10, 8, plan.horst.z + 260, 0, 3],
  '梅達伊與遺跡':[P.medai[0] - 60, 60, P.medai[1] + 190, 45, -10], '托爾巴納':[P.tolbana[0] - 70, 75, P.tolbana[1] + 215, 14, -17],
  '迷宮塔':[P.labyrinth[0] + 20, 5, P.labyrinth[1] + 420, 357, 10], '雷傑爾':[P.raizel[0] + 130, 28, P.raizel[1] + 120, 310, -8],
};
let yaw = 0, pitch = 0, flying = true, keys = {}, drag, dirty = true;
const press = (id, on) => $(id).setAttribute('aria-pressed', String(on));
function setFlying(on) { flying = on; press('fly', on); if (on) return; if (camera.fov < 50) lens(60); camera.position.y = Math.min(camera.position.y, world.height(camera.position.x, camera.position.z) + 40); }
function lens(fov) {
  camera.fov = fov;
  camera.updateProjectionMatrix();
  const k = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (innerHeight < 600 ? .46 : .4);
  for (const s of names.children) s.scale.set(k, k * .225, 1);
}
function go(name) {
  const [x, y, z, heading, tilt, fov = 60] = spots[name];
  camera.position.set(x, y, z);
  yaw = -THREE.MathUtils.degToRad(heading); pitch = THREE.MathUtils.degToRad(tilt);
  lens(fov); setFlying(y !== 1.7); keys = {};
  $('spot').value = name;
}
for (const name of Object.keys(spots)) $('spot').append(new Option(name, name));
$('spot').onchange = e => { go(e.target.value); canvas.focus(); };

// ---- 地名，大小不隨距離改變
const names = new THREE.Group();
for (const [text, x, y, z] of [['起點之鎮', TX, 190, TZ], ['黑鐵宮', TX, 100, TZ + plan.town.palace[0]], ['北門', TX, 64, TZ - plan.town.radius], ['水池花園', TX, 24, TZ + (plan.town.poolN + plan.town.poolS) / 2],
  ['霍倫卡', P.horunka[0], 34, P.horunka[1]], ['梅達伊', P.medai[0], 30, P.medai[1]], ['托爾巴納', P.tolbana[0], 56, P.tolbana[1]], ['迷宮塔', P.labyrinth[0], 122, P.labyrinth[1]], ['雷傑爾', P.raizel[0], 30, P.raizel[1]],
  ['北之洞窟', plan.horst.cave, 66, plan.horst.z], ['山谷', plan.horst.gap, 66, plan.horst.z], ['遺跡群', plan.horst.ruins, 60, plan.horst.z + 60]]) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 320; c.height = 72;
  g.font = '700 42px "Microsoft JhengHei","PingFang TC",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 8; g.lineJoin = 'round'; g.strokeStyle = '#0d2a42'; g.strokeText(text, 160, 37); g.fillStyle = '#fffefa'; g.fillText(text, 160, 37);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest:false, fog:false, sizeAttenuation:false }));
  s.position.set(x, y, z);
  names.add(s);
}
// 地名在後製之後才畫，不受空氣和調色影響
const overlay = new THREE.Scene().add(names);

// ---- 操作
const toggles = {
  names(on) { names.visible = on; }, ceiling(on) { world.ceiling.visible = on; },
  perf(on) { $('stats').hidden = !on; }, fly:setFlying,
};
for (const [id, run] of Object.entries(toggles)) $(id).onclick = () => {
  const on = $(id).getAttribute('aria-pressed') !== 'true';
  press(id, on); run(on); canvas.focus();
};
const quick = { KeyF:'fly', KeyM:'map-open', KeyN:'names', KeyP:'perf' };
addEventListener('keydown', e => {
  if ($('plan').open || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (quick[e.code]) { if (!e.repeat) $(quick[e.code]).click(); return; }
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { keys = {}; });
canvas.onpointerdown = e => { canvas.setPointerCapture(e.pointerId); drag = e; };
canvas.onpointermove = e => {
  if (drag?.pointerId !== e.pointerId) return;
  const k = .0045 * camera.fov / 60;
  yaw -= (e.clientX - drag.clientX) * k;
  pitch = THREE.MathUtils.clamp(pitch - (e.clientY - drag.clientY) * k, -1.55, 1.55);
  drag = e;
};
canvas.onlostpointercapture = () => { drag = null; };
for (const b of $('pad').children) {
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); keys[b.dataset.key] = true; };
  b.onlostpointercapture = () => { keys[b.dataset.key] = false; };
}
// 地圖的 SVG 範圍是 -1800..1800、-1960..1910
const dialog = $('plan'), map = $('map');
$('map-open').onclick = () => {
  keys = {};
  dialog.showModal();
  Object.assign(map.querySelector('i').style, { left:(camera.position.x + 1800) / 36 + '%', top:(camera.position.z + 1960) / 38.7 + '%' });
};
dialog.querySelector('button').onclick = () => dialog.close();
dialog.onclose = () => canvas.focus();
map.onclick = e => {
  const r = map.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 3600 - 1800, z = (e.clientY - r.top) / r.height * 3870 - 1960;
  if (Math.hypot(x, z) > plan.radius) return;
  if (camera.fov < 50) lens(60);
  camera.position.set(x, flying ? Math.max(40, Math.min(camera.position.y, 260)) : 1.7, z);
  dialog.close();
};

// ---- 八區。每區的檔案匯出 build(kit)，傳回 { group, update? }。未完成或出錯時保留方塊。
// ?off=houses,gate 保留指定區的方塊；?only=gate 只載入指定區。
const query = new URLSearchParams(location.search), wants = name => (query.get(name) ?? '').split(',').filter(Boolean);
const kit = createKit({ plan, renderer, scene, camera }), areas = {};
const light = createLight(renderer, scene, kit), film = createFilm(renderer, light), { sun, aim } = light;
Object.assign(kit, { sun, aim });
sun.castShadow = true;
sun.shadow.normalBias = .12;
light.dress(scene);
const chosen = AREAS.filter(a => !wants('off').includes(a) && (!query.has('only') || wants('only').includes(a)));
const walk = createWalk(kit, world.height), rooms = createRooms(kit, scene);
let solidView = false;
// 每區顯示與否只在這裡決定：方塊模式、是否已載入、室內要隱藏的區
function swap(all = false) {
  for (const a of AREAS) {
    const done = !!areas[a] && (all || !solidView);
    world.stand[a].visible = !done;
    if (areas[a]) areas[a].group.visible = done && (all || !rooms.hidden.includes(a));
  }
  dirty = true;
}
$('blocks').onclick = () => {
  solidView = !solidView;
  press('blocks', solidView);
  swap();
  canvas.focus();
};
// 聲音預設關閉，按下按鈕後才開始
let loud = false;
$('sound').onclick = () => { loud = !loud; press('sound', loud); areas.life?.sound?.enable(loud); canvas.focus(); };
const ready = Promise.all(chosen.map(async name => {
  try {
    const module = await import(`./areas/${name}.js?v=5`), made = await module.build(kit);
    if (!made?.group) return;
    made.group.name = name;
    light.dress(made.group);
    // 先在背景編譯著色器，加入場景時才不會停頓
    await film.compile(made.group, scene, camera);
    scene.add(made.group);
    areas[name] = made;
    if (made.solids) walk.add(name, made.solids);
    if (made.rooms) rooms.add(made.rooms);
    if (made.sound) { $('sound').hidden = false; if (loud) made.sound.enable(true); }
    swap();
  } catch (error) { console.error(`[${name}]`, error); }
})).then(() => { light.paintLamps(); swap(true); light.survey(areas); swap(); });

// ---- 畫質。detail 為細節距離的倍數，pixels 為繪圖像素上限，shadow 為陰影圖邊長。
const QUALITY = {
  '流暢':{ detail:.6, pixels:1300000, shadow:1024 }, '標準':{ detail:1, pixels:2600000, shadow:kit.phone ? 1024 : 2048 },
  '高':{ detail:2, pixels:4200000, shadow:4096 }, '極致':{ detail:4, pixels:8300000, shadow:4096 },
};
let quality = '標準';
try { const kept = localStorage.getItem('floor1_1-quality'); if (kept in QUALITY) quality = kept; } catch { /* 瀏覽器封鎖儲存時用預設值 */ }
function setQuality(name) {
  quality = name;
  const { shadow } = QUALITY[name];
  film.quality(name);
  if (sun.shadow.mapSize.x !== shadow) { sun.shadow.mapSize.setScalar(shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  dirty = true;
  try { localStorage.setItem('floor1_1-quality', name); } catch { /* 同上 */ }
  resize();
}
for (const name in QUALITY) $('quality').append(new Option('畫質：' + name, name));
// ---- 時間。選「流動」時，一天為 24 分鐘。
const HOURS = { 清晨:6.9, 上午:9.5, 午後:16.2, 黃昏:17.9, 夜晚:21, 流動:null };
let flow = 0, indoor = 0;
function setHour(h, now) { flow = 0; light.setHour(h, now); }
for (const name in HOURS) $('hour').append(new Option('時間：' + name, name));
$('hour').value = '午後';
$('hour').onchange = e => { const h = HOURS[e.target.value]; if (h === null) flow = 1 / 60; else setHour(h); canvas.focus(); };
light.setHour(HOURS['午後'], true);
$('quality').onchange = e => { setQuality(e.target.value); canvas.focus(); };

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(QUALITY[quality].pixels / (w * h))));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 超寬畫面看到的範圍較大，細節距離相應縮短
  kit.detail.value = QUALITY[quality].detail * Math.min(1, Math.sqrt(2.4 / camera.aspect));
  lens(camera.fov);
}
addEventListener('resize', resize);

// ---- 陰影跟隨鏡頭，移動夠遠才重算
const focus = new THREE.Vector3(1e9, 0, 0), wanted = new THREE.Vector3(), look = new THREE.Vector3();
let reach = 0, elapsed = 0;
function shade() {
  const y = camera.position.y, r = y < 30 ? 120 : y < 120 ? 280 : 620, step = r * .3;
  camera.getWorldDirection(look);
  const l = Math.hypot(look.x, look.z) || 1, ahead = Math.min(r * .6 + y, 900);
  wanted.set(Math.round((camera.position.x + look.x / l * ahead) / step) * step, 0, Math.round((camera.position.z + look.z / l * ahead) / step) * step);
  if (!dirty && r === reach && wanted.equals(focus)) return;
  focus.copy(wanted); reach = r; dirty = false;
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
    ['房屋', world.houses.toLocaleString()], ['樹', world.trees.toLocaleString()], ['高度', camera.position.y.toFixed(0) + ' m'], ['離廣場', Math.hypot(camera.position.x - TX, camera.position.z - TZ).toFixed(0) + ' m']];
  $('stats').replaceChildren(...rows.map(([k, v]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = v; d.append(k, b); return d; }));
  frames = []; gpu = []; since = now;
}
const move = new THREE.Vector3(), held = (...c) => c.some(k => keys[k]) ? 1 : 0;
function frame(now) {
  const ms = now - last, dt = Math.min(ms / 1000, .05);
  last = now;
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
  move.set(held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'), 0, held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'));
  const fast = held('ShiftLeft', 'ShiftRight');
  if (flying) {
    move.applyQuaternion(camera.quaternion);
    move.y += held('KeyE', 'Space') - held('KeyQ');
  } else move.applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
  // 步行速度與第 1 層遊戲相同：4.6 與 8.4 公尺／秒
  const p = camera.position;
  move.multiplyScalar((flying ? fast ? 360 : 90 : fast ? 8.4 : 4.6) * dt / Math.max(1, move.length()));
  let base;
  if (flying) { p.add(move); base = world.height(p.x, p.z) + 1.7; } else base = walk.step(p, move.x, move.z, dt) + 1.7;
  if (rooms.update(camera)) swap();
  p.y = flying ? THREE.MathUtils.clamp(p.y, base, 2500) : base;
  elapsed += dt;
  if (light.update(dt, elapsed, camera, flow)) dirty = true;
  indoor += ((kit.inside ? 1 : 0) - indoor) * Math.min(1, dt * 3);
  film.grade.uniforms.indoor.value = indoor;
  if (!solidView) for (const a in areas) areas[a].update?.(dt, elapsed, camera);
  if (kit.takeShadowRequest()) dirty = true;
  shade();
  renderer.info.reset();
  let q;
  if (timer && queries.length < 5) { q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
  [calls, tris] = film.render(scene, camera);
  if (names.visible) { renderer.autoClear = false; renderer.render(overlay, camera); renderer.autoClear = true; }
  if (q) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(q); }
  while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) { const d = queries.shift(); if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(d, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(d); }
  if (ms > 0 && ms < 1000) frames.push(ms);
  if (frames.length) report(now);
}
$('quality').value = quality;
setQuality(quality);
go(Object.keys(spots)[0]);
canvas.focus();
renderer.setAnimationLoop(frame);
// 測試用
globalThis.floor1_1 = { THREE, scene, areas, ready, kit, walk, rooms, setQuality, setHour, light, film, camera, setFlying, lens, aim(heading, tilt) { yaw = -THREE.MathUtils.degToRad(heading); pitch = THREE.MathUtils.degToRad(tilt); }, go, spots, renderer, world, toggles, get state() { return { flying, calls, tris }; } };
