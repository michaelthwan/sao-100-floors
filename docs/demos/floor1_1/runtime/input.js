export function bindInput({ view, live, $, canvas, names, world, setFlying, press, riseKey, camera, THREE, eye, plan, query, lens, place, tools }) {
// ---- 操作
const toggles = {
  names(on) { names.visible = on; }, ceiling(on) { world.ceiling.visible = on; },
  perf(on) { $('stats').hidden = !on; }, fly:setFlying,
};
for (const [id, run] of Object.entries(toggles)) $(id).onclick = () => {
  const on = $(id).getAttribute('aria-pressed') !== 'true';
  if (id === 'fly' || id === 'blocks') live.play.close();
  press(id, on); run(on); canvas.focus();
};
const quick = { KeyF:'fly', KeyM:'map-open', KeyN:'names', KeyP:'perf' };
addEventListener('keydown', e => {
  if ($('plan').open || live.play.panel || e.ctrlKey || e.metaKey || e.altKey) return;
  // 按 Tab 會把焦點移到上方選單。再按 WASD 便回到遊戲，不會走不動
  if (['SELECT', 'INPUT'].includes(e.target.tagName)) { if (!/^Key[WASD]$/.test(e.code)) return; e.preventDefault(); canvas.focus(); }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  if (!view.flying && !view.solidView && live.journey.mode === 'free' && live.run.key(e.code, e.repeat)) return;
  if (live.combat.press(e.code, e.repeat)) { if (e.code === 'Tab') e.preventDefault(); return; }
  if (e.code === 'KeyE' && !view.flying) { if (!e.repeat) live.play.use(); return; }
  if (quick[e.code]) { if (!e.repeat) $(quick[e.code]).click(); return; }
  view.keys[e.code] = true;
});
addEventListener('keyup', e => { view.keys[e.code] = false; live.combat.release(e.code); });
addEventListener('blur', () => { view.keys = {}; live.combat.release(); live.run.stop(); });
addEventListener('pointerdown', e => { if (e.target !== riseKey) live.run.stop(); }, true);
addEventListener('wheel', () => live.run.stop(), { passive:true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { live.run.stop(); view.keys = {}; live.combat.release(); } });
// 步行時右鍵為閃避，按着不放繼續奔跑
addEventListener('pointerup', e => { if (e.button === 2) live.combat.release('Mouse2'); }); canvas.addEventListener('contextmenu', e => { if (!view.flying) e.preventDefault(); });
// 兩隻手指開合可拉近或拉遠
const fingers = new Map(); let span = 0, tap = null;
const apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); };
canvas.onpointerdown = e => { if (e.button === 2 && !view.flying && !live.play.panel) { live.combat.press('Mouse2'); return; } canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); view.drag = fingers.size > 1 ? null : e; if (fingers.size === 2) span = apart(); tap = fingers.size === 1 && e.button === 0 ? { id:e.pointerId, x:e.clientX, y:e.clientY, t:performance.now() } : null; };
// 拔劍後按一下左鍵出招。按住拖曳仍是轉視角，所以放開時才判斷
canvas.addEventListener('pointerup', e => { if (tap?.id === e.pointerId && e.pointerType === 'mouse' && performance.now() - tap.t < 450 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10 && !view.flying && !live.play.panel) live.combat.strike('slash'); tap = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); if (!view.flying && e.deltaY && !live.play.panel) live.follow.wheel(Math.sign(e.deltaY)); }, { passive:false });
canvas.onpointermove = e => {
  if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e);
  if (fingers.size === 2 && !view.flying) { const now = apart(); if (Math.abs(now - span) > 22) { live.follow.wheel(now > span ? -1 : 1); span = now; } return; }
  if (view.drag?.pointerId !== e.pointerId) return;
  const k = .0045 * camera.fov / 60;
  view.yaw -= (e.clientX - view.drag.clientX) * k;
  view.pitch = THREE.MathUtils.clamp(view.pitch - (e.clientY - view.drag.clientY) * k, -1.55, 1.55);
  view.drag = e;
};
canvas.onlostpointercapture = e => { fingers.delete(e.pointerId); view.drag = null; };
for (const b of $('pad').children) {
  b.onpointerdown = e => {
    if (live.play.panel || dialog.open || live.journey.mode !== 'free') return;
    if (b === riseKey && !view.flying) { live.run.start('run'); return; }
    b.setPointerCapture(e.pointerId); view.keys[b.dataset.key] = true; };
  b.onlostpointercapture = () => { view.keys[b.dataset.key] = false; };
}
// 地圖的 SVG 範圍是 -1800..1800、-1960..1910
const dialog = $('plan'), map = $('map');
$('map-open').onclick = () => {
  live.play.close(); view.keys = {};
  dialog.showModal();
  Object.assign(map.querySelector('i').style, { left:(eye.x + 1800) / 36 + '%', top:(eye.z + 1960) / 38.7 + '%' });
  // 小螢幕的地圖較畫面大，先捲到玩家所在
  dialog.scrollTo((eye.x + 1800) / 3600 * map.offsetWidth - dialog.clientWidth / 2, (eye.z + 1960) / 3870 * map.offsetHeight - dialog.clientHeight / 2);
};
dialog.querySelector('button').onclick = () => dialog.close();
dialog.onclose = () => canvas.focus();
dialog.addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) { e.preventDefault(); e.stopPropagation(); dialog.close(); } });
map.onclick = e => {
  const r = map.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 3600 - 1800, z = (e.clientY - r.top) / r.height * 3870 - 1960;
  if (Math.hypot(x, z) > plan.radius || !query.has('debug') && !view.flying) return;   // 步行時只可用傳送石碑；?debug 可按地圖任何一處
  if (camera.fov < 50) lens(60);
  live.combat.leave();
  if (view.flying) camera.position.set(x, Math.max(40, Math.min(camera.position.y, 260)), z); else place(x, world.height(x, z), z);
  dialog.close();
};

if (!tools) {
  for (const id of ['spot', 'fly', 'blocks', 'ceiling', 'perf', 'stats']) $(id).hidden = true;
  press('perf', false); delete quick.KeyF; delete quick.KeyP;
  $('hint').textContent = $('hint').textContent.replace('F 飛行　', '');
}
return { toggles, dialog };
}
