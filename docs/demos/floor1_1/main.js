import * as THREE from 'three';
import { AREAS, buildWorld } from './world.js?v=3';
import { createKit } from './kit.js?v=2';
import { hang } from './sky.js?v=1';

const $ = id => document.getElementById(id), canvas = $('view');
const plan = await (await fetch('./layout.json?v=1')).json();
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;
const world = buildWorld(plan), { scene } = world;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const aim = new THREE.Vector3(-150, 200, -190), sky = hang(renderer, scene, aim), { sun } = sky;
sun.castShadow = true;
sun.shadow.mapSize.setScalar(matchMedia('(pointer:coarse)').matches ? 1024 : 2048);
sun.shadow.normalBias = .12;

const camera = new THREE.PerspectiveCamera(60, 1, .5, 6000);
const [TX, TZ] = plan.town.at, P = plan.places, V = plan.town.view;
// x, y, z, 朝向（0 為北，90 為東），俯仰，視角
const spots = {
  '動畫截圖角度':[TX, V.height, TZ - V.back, 180, -V.pitch, V.fov],
  '北門外':[TX, 6, TZ - 640, 180, 4], '北門大路（人的視線）':[TX, 1.7, TZ - 470, 180, 2],
  '水池花園':[TX + 5, 22, TZ + plan.town.poolN - 30, 180, -10], '轉移門廣場（人的視線）':[TX + 8, 1.7, TZ - 74, 180, 6],
  '城鎮俯瞰':[TX - 560, 330, TZ - 620, 138, -26], '整層俯瞰':[0, 1500, 2350, 0, -38],
  '霍倫卡':[P.horunka[0] + 60, 32, P.horunka[1] + 170, 340, -10], '山谷':[plan.horst.gap - 10, 8, plan.horst.z + 260, 0, 3],
  '梅達伊與遺跡':[P.medai[0] - 60, 60, P.medai[1] + 190, 45, -10], '托爾巴納':[P.tolbana[0] - 70, 75, P.tolbana[1] + 215, 14, -17],
  '迷宮塔':[P.labyrinth[0] + 20, 5, P.labyrinth[1] + 420, 357, 10], '雷傑爾':[P.raizel[0] + 130, 28, P.raizel[1] + 120, 310, -8],
};
let yaw = 0, pitch = 0, flying = true, keys = {}, drag, dirty = true;
const press = (id, on) => $(id).setAttribute('aria-pressed', String(on));
function setFlying(on) { flying = on; press('fly', on); if (!on && camera.fov < 50) lens(60); }
function lens(fov) {
  camera.fov = fov;
  camera.updateProjectionMatrix();
  const k = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (innerHeight < 600 ? .42 : .32);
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
  g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = '#fffefa'; g.strokeText(text, 160, 37); g.fillStyle = '#143b5c'; g.fillText(text, 160, 37);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest:false, fog:false, sizeAttenuation:false }));
  s.position.set(x, y, z);
  names.add(s);
}
scene.add(names);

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
  if ($('plan').open || e.ctrlKey || e.metaKey || e.altKey || e.target === $('spot')) return;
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

// ---- 七區。每區的檔案匯出 build(kit)，傳回 { group, update? }。未完成或出錯時保留方塊。
// ?off=houses,gate 保留指定區的方塊；?only=gate 只載入指定區。
const query = new URLSearchParams(location.search), wants = name => (query.get(name) ?? '').split(',').filter(Boolean);
const kit = createKit({ plan, renderer, scene, camera, sun, aim }), areas = {};
const chosen = AREAS.filter(a => !wants('off').includes(a) && (!query.has('only') || wants('only').includes(a)));
let solidView = false;
function swap() {
  for (const a of AREAS) {
    const done = !!areas[a] && !solidView;
    world.stand[a].visible = !done;
    if (areas[a]) areas[a].group.visible = done;
  }
  dirty = true;
}
$('blocks').onclick = () => {
  solidView = !solidView;
  press('blocks', solidView);
  swap();
  canvas.focus();
};
const ready = Promise.all(chosen.map(async name => {
  try {
    const module = await import(`./areas/${name}.js?v=2`), made = await module.build(kit);
    if (!made?.group) return;
    made.group.name = name;
    // 先在背景編譯著色器，加入場景時才不會停頓
    await renderer.compileAsync(made.group, camera, scene);
    scene.add(made.group);
    areas[name] = made;
    swap();
  } catch (error) { console.error(`[${name}]`, error); }
}));

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2600000 / (w * h))));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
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
  sun.position.copy(aim).multiplyScalar(4).add(focus);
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
  camera.position.addScaledVector(move, (flying ? fast ? 360 : 90 : fast ? 8.4 : 4.6) * dt / Math.max(1, move.length()));
  const p = camera.position, base = world.height(p.x, p.z) + 1.7;
  scene.fog.near = 500 + p.y * 1.3; scene.fog.far = 4600 + p.y * 3;
  p.y = flying ? THREE.MathUtils.clamp(p.y, base, 2500) : base;
  elapsed += dt;
  sky.follow(camera);
  if (!solidView) for (const a in areas) areas[a].update?.(dt, elapsed, camera);
  if (kit.takeShadowRequest()) dirty = true;
  shade();
  renderer.info.reset();
  let q;
  if (timer && queries.length < 5) { q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); }
  renderer.render(scene, camera);
  if (q) { gl.endQuery(timer.TIME_ELAPSED_EXT); queries.push(q); }
  calls = renderer.info.render.calls; tris = renderer.info.render.triangles;
  while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) { const d = queries.shift(); if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(d, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(d); }
  if (ms > 0 && ms < 1000) frames.push(ms);
  if (frames.length) report(now);
}
resize();
go(Object.keys(spots)[0]);
canvas.focus();
renderer.setAnimationLoop(frame);
// 測試用
globalThis.floor1_1 = { THREE, scene, areas, ready, kit, sky, camera, setFlying, lens, aim(heading, tilt) { yaw = -THREE.MathUtils.degToRad(heading); pitch = THREE.MathUtils.degToRad(tilt); }, go, spots, renderer, world, toggles, get state() { return { flying, calls, tris }; } };
