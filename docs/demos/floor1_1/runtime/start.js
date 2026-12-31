import * as THREE from 'three';
import { buildWorld } from '../world.js';
import { createKit } from '../kit.js';
import { createLight } from '../light.js';
import { createFilm } from '../techniques/post.js';
import { createRun } from '../play/travel-run.js';
import { createTravel } from '../play/travel.js';
import { createWalk } from '../walk.js';
import { createRooms } from '../rooms.js';
import { createTerrain } from '../terrain.js';
import { createPlay } from '../play/core.js';
import { createUi } from '../play/ui.js';
import { createJourney } from '../play/journey.js';
import { createHero } from '../play/hero.js';
import { createFollow } from '../play/follow.js';
import { createCombat } from '../play/combat.js';
import { AREAS } from '../areas/registry.js';
import { bindInput } from './input.js';
import { loadAreas } from './loading.js';
import { bindQuality } from './quality.js';
import { createLoop } from './frame.js';
import { expose } from './handles.js';

const $ = id => document.getElementById(id), canvas = $('view');
// 戰鬥的數值表同時下載，不等它
const stats = fetch('../../shared/stats/stats-rules.json').then(r => r.json()); stats.catch(() => {});
const plan = await (await fetch('./layout.json?v=1')).json();
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, powerPreference:'high-performance' });
// 正式遊玩不等圖形驅動回傳編譯日誌。?shaders=debug 保留完整診斷。
renderer.debug.checkShaderErrors = new URLSearchParams(location.search).get('shaders') === 'debug';
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;
const terrain = createTerrain(plan), world = buildWorld(plan, terrain), { scene } = world;

const camera = new THREE.PerspectiveCamera(60, 1, .3, 6000);
const [TX, TZ] = plan.town.at, P = plan.places, V = plan.town.view;
// x, y, z, 朝向（0 為北，90 為東），俯仰，視角
const spots = {
  '城鎮全景':[TX, V.height, TZ - V.back, 180, -V.pitch, V.fov],
  '北門外':[TX, 6, TZ - 640, 180, 4], '北門大路（人的視線）':[TX, 1.7, TZ - 470, 180, 2],
  '水池花園':[TX + 5, 22, TZ + plan.town.poolN - 30, 180, -10], '轉移門廣場（人的視線）':[TX + 8, 1.7, TZ - 74, 180, 6],
  '黑鐵宮大廳（步行）':[TX, 1.7, TZ + plan.town.palace[0] - 47, 180, 8], '旅館（步行）':[TX - 2, 1.7, TZ - 374.5, 270, 6], '教堂（步行）':[TX + plan.town.church[0] - 32, 1.7, TZ + plan.town.church[1], 90, 9],
  '西北門外（步行）':[TX - 372, 1.7, TZ - 408, 318, 1], '霍倫卡村（步行）':[P.horunka[0] - 14, 1.7, P.horunka[1] + 72, 0, 1],
  '山谷（步行）':[88, 1.7, -160, 0, 5], '梅達伊（步行）':[436, 1.7, 112, 12, 2], '湖畔（步行）':[596, 1.7, 118, 128, 0], '拱橋（步行）':[480, 3.7, 438, 95, 0], '雲瀑台（步行）':[864, 5.8, 1212, 100, -6], '遺跡群（步行）':[866, 1.7, -140, 66, 4],
  '托爾巴納（步行）':[392, 1.7, -556, 100, 4], '迷宮塔前（步行）':[458, 1.7, -874, 350, 12], '北之洞窟（步行）':[-690, 1.7, -196, 0, 3], '雷傑爾（步行）':[-920, 1.7, 740, 225, 2],
  '商店街（步行）':[-51, 1.7, 800, 180, 4],
  '城鎮俯瞰':[TX - 560, 330, TZ - 620, 138, -26], '整層俯瞰':[0, 1500, 2350, 0, -38],
  '霍倫卡':[P.horunka[0] + 60, 32, P.horunka[1] + 170, 340, -10], '山谷':[plan.horst.gap - 10, 8, plan.horst.z + 260, 0, 3],
  '梅達伊與遺跡':[P.medai[0] - 60, 60, P.medai[1] + 190, 45, -10], '托爾巴納':[P.tolbana[0] - 70, 75, P.tolbana[1] + 215, 14, -17],
  '迷宮塔':[P.labyrinth[0] + 20, 5, P.labyrinth[1] + 420, 357, 10], '雷傑爾':[P.raizel[0] + 130, 28, P.raizel[1] + 120, 310, -8],
};
// 玩家和鏡頭分開：eye 為玩家的眼睛，步行時由它走路；鏡頭跟在後面。飛行和到達鏡頭時兩者相同
const eye = new THREE.Vector3(), seen = new THREE.Vector3();
const view = { yaw:0, pitch:0, flying:true, keys:{}, drag:null, dirty:true, solidView:false, distant:0, flow:0 };
const going = new THREE.Vector3();
const press = (id, on) => $(id).setAttribute('aria-pressed', String(on));
// 步行時，觸控的「升」「降」沒有用途，「降」改為跑步
const runKey = $('pad').querySelector('[data-key=KeyQ]'), riseKey = $('pad').querySelector('[data-key=KeyE]');
let journey = null, combat = null, run, travel = null;
function setFlying(on) { journey?.stop(); mode(on); }
function mode(on) { run?.stop(); const afoot = !view.flying && camera.position.equals(seen); view.flying = on; if (on) combat?.leave(); press('fly', on); runKey.textContent = on ? '降' : '跑'; runKey.dataset.key = on ? 'KeyQ' : 'ShiftLeft'; riseKey.textContent = on ? '升' : '自跑'; if (on) return; if (camera.fov < 50) lens(60); if (afoot) return; camera.position.y = Math.min(camera.position.y, world.height(camera.position.x, camera.position.z) + 40); eye.copy(camera.position); seen.copy(eye); follow.snap(true); hero.turnTo(view.yaw); }
// 把玩家放到一處，y 為腳底。鏡頭即時就位
function place(x, y, z) { run?.stop(); going.set(0, 0, 0); eye.set(x, y + 1.7, z); camera.position.copy(eye); seen.copy(eye); follow.snap(); }
function lens(fov) {
  camera.fov = fov;
  camera.updateProjectionMatrix();
  const k = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * (innerHeight < 600 ? .46 : .4);
  for (const s of names.children) s.scale.set(k, k * .225, 1);
}
function go(name) {
  const [x, y, z, heading, tilt, fov = 60] = spots[name];
  journey?.stop(); play.close(); combat?.leave();
  camera.position.set(x, y === 1.7 ? world.height(x, z) + 1.7 : y, z);
  view.yaw = -THREE.MathUtils.degToRad(heading); view.pitch = THREE.MathUtils.degToRad(tilt);
  lens(fov); setFlying(y !== 1.7 && !name.includes('步行')); view.keys = {}; if (!view.flying) follow.snap();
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
  s.position.set(x, y, z); s.userData.wide = g.measureText(text).width / 320;
  names.add(s);
}
// 步行時，地名不蓋住 45 公尺內的人，戰鬥中不顯示
const spot = new THREE.Vector3(), folkBoxes = [], taken = [];
function screen(x, y, z) { spot.set(x, y, z).project(camera); return spot.z < 1; }
function hush() {
  const fighting = combat.armed || combat.falling || !!areas.beasts?.engaged || !!areas.labyrinth?.engaged, k = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect; folkBoxes.length = 0;
  if (!fighting) for (const p of areas.folk?.people ?? []) {
    const far = Math.hypot(p.x - camera.position.x, p.z - camera.position.z); if (far > 45 || !screen(p.x, p.y + (p.tall ?? 1.7) + .45, p.z)) continue;
    const x = spot.x, top = spot.y; if (screen(p.x, p.y, p.z)) folkBoxes.push([x, .5 / Math.max(.5, far) / k, top, spot.y]);
  }
  // 近的地名先佔位置，後面重疊的不顯示。已顯示的稍為優先，免得閃動
  const rank = s => Math.hypot(s.position.x - camera.position.x, s.position.z - camera.position.z) * (s.visible ? .8 : 1);
  taken.length = 0;
  for (const s of [...names.children].sort((a, b) => rank(a) - rank(b))) {
    let on = !fighting && Math.hypot(s.position.x - camera.position.x, s.position.z - camera.position.z) < 700;   // 更遠的看地圖
    if (on && screen(s.position.x, s.position.y, s.position.z)) {
      const w = s.scale.x / 2 / k, h = s.scale.y / 2 / k * camera.aspect, x = spot.x, y = spot.y, half = w * (s.userData.wide ?? 1);
      if (folkBoxes.some(b => Math.abs(x - b[0]) < w + b[1] && y - h < b[2] && y + h > b[3]) || taken.some(t => Math.abs(x - t[0]) < half + t[2] && Math.abs(y - t[1]) < h * 1.5)) on = false;
      else taken.push([x, y, half]);
    }
    s.visible = on;
  }
}
// 地名在後製之後才畫，不受空氣和調色影響
const overlay = new THREE.Scene().add(names);

// ?off=houses,gate 保留指定區的方塊；?only=gate 只載入指定區。
const query = new URLSearchParams(location.search), wants = name => (query.get(name) ?? '').split(',').filter(Boolean);
// 飛行、方塊、天花、效能和地點選單是開發工具，只在 ?debug 出現。?start 和 ?shaders 也屬測試網址
const tools = ['debug', 'start', 'shaders'].some(k => query.has(k));
const live = { get play() { return play; }, get follow() { return follow; }, get run() { return run; }, get combat() { return combat; }, get journey() { return journey; } };
const { toggles, dialog } = bindInput({ view, live, $, canvas, names, world, setFlying, press, riseKey, camera, THREE, eye, plan, query, lens, place, tools });
const kit = createKit({ plan, renderer, scene, camera, terrain }), areas = {};
const light = createLight(renderer, scene, kit), film = createFilm(renderer, light), { sun, aim } = light;
const play = createPlay(kit), ui = createUi(play);
Object.assign(kit, { sun, aim, play, ui, areas });
play.on('panel', () => { view.keys = {}; run?.stop(); });
sun.castShadow = true;
sun.shadow.normalBias = .12;
light.dress(scene);
const chosen = AREAS.filter(a => !wants('off').includes(a) && (!query.has('only') || wants('only').includes(a)));
const walk = createWalk(kit, world.height), rooms = createRooms(kit, scene);
kit.walk = walk;   // 供村民和牲口避開牆和欄
// 玩家的身體和跟隨鏡頭。kit.hero 為玩家的腳底和朝向，見 play/hero.js
kit.rooms = rooms;
const hero = createHero(kit, scene), follow = createFollow(kit, rooms);
kit.hero = hero; kit.follow = follow;
combat = kit.combat = createCombat({ kit, play, ui, stats, fall:done => journey.fall(done) });
run = createRun(kit, eye);
play.on('use', t => { if (Number.isFinite(t?.x)) { hero.face(t); clearTimeout(turned); turned = setTimeout(() => { if (!play.panel) hero.face(null); }, 900); } });
play.on('talk', () => follow.talk(hero.facing));
// 開窗前會先關舊窗，所以等這一輪事件完結才判斷對話是否結束
play.on('panel', name => { if (!name) queueMicrotask(() => { if (!play.panel) { hero.face(null); follow.talk(null); } }); });
// 光源數目須在載入各區前定好，否則所有材質會重新編譯一次
kit.lantern = new THREE.PointLight('#ffb066', 0, 17, 1.5);
kit.lantern.name = '提燈'; kit.lantern.position.set(TX, 1.2, TZ); scene.add(kit.lantern);
let turned = 0;
const { near, ready, swap } = loadAreas({ view, live, $, canvas, press, world, areas, rooms, chosen, kit, light, film, scene, camera, walk, TX, TZ, play });
const { quality, setQuality, setHour, HOURS } = bindQuality({ view, $, kit, film, sun, light, canvas, renderer, camera, lens });
const loop = createLoop({ view, live, $, THREE, camera, renderer, sun, aim, world, eye, TX, TZ, ready, seen, going, combat, dialog, play, run, kit, hero, follow, walk, plan, rooms, swap, light, film, areas, ui, scene, names, hush, overlay });
$('quality').value = quality;
setQuality(quality);
go(Object.keys(spots)[0]);
// 到達和舊位置。?start=fly 由高空的參觀鏡頭開始，不到達也不回到舊位置
const PLAZA = '轉移門廣場（人的視線）';
journey = createJourney({ kit, play, ui, walk, off:query.get('start') === 'fly', plaza:[spots[PLAZA][0], spots[PLAZA][2], spots[PLAZA][3], spots[PLAZA][4]], view:{
  place, look(y, p) { view.yaw = y; view.pitch = p; hero.turnTo(y); }, now:() => ({ yaw:view.yaw, pitch:view.pitch, flying:view.flying, flow:view.flow > 0 }), lens,
  walk() { lens(60); mode(false); $('spot').selectedIndex = -1; }, spot() { $('spot').value = PLAZA; },
  hour(h, on) { light.setHour(h, true); view.flow = on ? 1 / 60 : 0; $('hour').value = on ? '流動' : Object.keys(HOURS).find(n => HOURS[n] !== null && Math.abs(HOURS[n] - h) < .2) ?? ''; view.dirty = true; },
} });
if (tools && innerWidth <= 760) $('perf').click();
canvas.focus();
// 第一幅要用的著色器一次全部送出，同時編譯；逐支等候需時約半秒
film.prepare(); film.compile(scene, scene, camera).catch(() => {});
travel = kit.travel = createTravel(kit, { place,
  look(y, p) { view.yaw = y; view.pitch = p; hero.turnTo(y); }, walk() { lens(60); mode(false); $('spot').selectedIndex = -1; },
  free:() => view.solidView ? '方塊檢視中不能傳送' : journey.mode !== 'free' || combat.falling ? '現在不能傳送' : run.fighting() ? '戰鬥結束後才能傳送' : '' });
renderer.setAnimationLoop(loop.frame);
expose({ view, loop, travel, run, play, terrain, THREE, scene, areas, near, ready, kit, walk, rooms, hero, follow, combat, eye, place, setQuality, setHour, light, film, camera, setFlying, journey, lens, go, spots, renderer, world, toggles });
