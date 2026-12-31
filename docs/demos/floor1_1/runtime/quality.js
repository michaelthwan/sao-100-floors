export function bindQuality({ view, $, kit, film, sun, light, canvas, renderer, camera, lens }) {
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
  view.dirty = true;
  try { localStorage.setItem('floor1_1-quality', name); } catch { /* 同上 */ }
  resize();
}
for (const name in QUALITY) $('quality').append(new Option('畫質：' + name, name));
// ---- 時間。選「流動」時，一天為 24 分鐘。
const HOURS = { 清晨:6.9, 上午:9.5, 午後:16.2, 黃昏:17.9, 夜晚:21, 流動:null };

function setHour(h, now) { view.flow = 0; light.setHour(h, now); }
for (const name in HOURS) $('hour').append(new Option('時間：' + name, name));
$('hour').value = '午後';
$('hour').onchange = e => { const h = HOURS[e.target.value]; if (h === null) view.flow = 1 / 60; else setHour(h); canvas.focus(); };
light.setHour(HOURS['午後'], true);
$('quality').onchange = e => { setQuality(e.target.value); canvas.focus(); };

// ---- 動態模糊，0 至 100。系統要求減少動態時預設關閉
let motion = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 30;
try { const kept = localStorage.getItem('floor1_1-blur'); if (kept !== null && kept >= 0 && kept <= 100) motion = +kept; } catch { /* 同上 */ }
function setMotion(v) { motion = v; $('motion').value = v; $('motion-value').textContent = v || '關'; film.motion(v / 25); }
setMotion(motion);
$('motion').oninput = e => setMotion(+e.target.value);
$('motion').onchange = () => { try { localStorage.setItem('floor1_1-blur', motion); } catch { /* 同上 */ } };
$('motion').onpointerup = () => canvas.focus();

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

return { quality, setQuality, setHour, HOURS };
}
