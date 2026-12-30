// 到達、記住位置、旅館過夜。鏡頭和時間由 main.js 以 view 交出，這裡不直接碰場景。
// 第一次到訪：全景 → 短鏡頭 → 轉移門廣場步行。按任意鍵、按一下或觸碰可略過。
// 再次到訪：回到上次步行的位置、方向和時間。位置走不到時改到廣場。
// 記錄：play.data('place') 為 { x, y（腳底）, z, yaw, pitch, hour, flow }，只在步行時寫入。
const CSS = `
#arrive { position:fixed; left:0; right:0; bottom:max(17vh,calc(env(safe-area-inset-bottom) + 100px)); text-align:center; color:white; font-size:26px; font-weight:600; letter-spacing:.12em; text-shadow:0 1px 4px #081420,0 0 16px #081420; pointer-events:none }
#arrive small { display:block; margin-top:4px; font-size:14px; font-weight:400; letter-spacing:.04em }
@media (pointer:coarse) { #arrive { bottom:270px } }
body.arriving #quest-line, body.arriving #hint, body.arriving #stats { visibility:hidden }
#fade { position:fixed; inset:0; display:grid; place-items:center; background:#05080c; color:#f2e6c8; font-size:20px; opacity:0; visibility:hidden; transition:opacity .8s,visibility 0s .8s }
#fade.on { opacity:1; visibility:visible; transition:opacity .8s }
@media (prefers-reduced-motion:reduce) { #fade, #fade.on { transition:none } }`;
const LONG = 8, EVERY = 2, PRICE = 20, WAKE = 7;
const wait = ms => new Promise(done => setTimeout(done, ms));

export function createJourney({ kit, play, ui, walk, view, plaza, off = false }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const title = document.createElement('div'); title.id = 'arrive'; title.hidden = true; ui.root.append(title);
  const fade = document.createElement('div'); fade.id = 'fade'; fade.setAttribute('role', 'status'); document.body.append(fade);
  const { camera, hero } = kit, calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer:coarse)').matches;
  // back：等候載入後回到舊位置；wide：全景等候載入；shot：到達鏡頭；free：交還玩家
  let mode = 'free', clock = 0, loaded = false, late = EVERY, last = '', falling = false;
  const sound = p => p && [p.x, p.y, p.z, p.yaw, p.pitch, p.hour].every(Number.isFinite) && Math.hypot(p.x, p.z) < kit.plan.radius && p.y > -50 && p.y < 200 && p.hour >= 0 && p.hour < 24 && Math.abs(p.pitch) <= 1.55;

  function free() { mode = 'free'; title.hidden = true; document.body.classList.remove('arriving'); }
  function atPlaza() {
    const [x, z, heading, tilt] = plaza;
    view.place(x, kit.height(x, z), z);
    view.look(-heading * Math.PI / 180, tilt * Math.PI / 180); view.walk();
  }
  function land() {
    free(); atPlaza(); view.spot();
    play.notice(touch ? '轉移門廣場到了。用左下的按鈕走動，拖曳畫面環視' : '轉移門廣場到了。按 WASD 走動，按住滑鼠拖曳環視');
    wait(6500).then(() => { if (mode === 'free' && !play.panel && !play.away) play.notice(touch ? '跟著左上的箭頭，去找第一位委託人' : '跟著左上的箭頭，去找第一位委託人。走近後按 E'); });
  }
  // 走不到、會墜落或會被推開的位置都不算安全
  function safe(p) {
    const at = { x:p.x, y:p.y + 1.7, z:p.z };
    for (let i = 0; i < 60; i++) at.y = walk.step(at, 0, 0, .02) + 1.7;
    view.place(at.x, at.y - 1.7, at.z);
    return Math.hypot(at.x - p.x, at.z - p.z) < 1.5 && Math.abs(at.y - 1.7 - p.y) < 1.2;
  }

  // ---- 記住位置
  function keep(more) {
    const at = hero, r = n => Math.round(n * 100) / 100, v = view.now(), turn = Math.atan2(Math.sin(v.yaw), Math.cos(v.yaw));
    const place = { x:r(at.x), y:r(walk.feet), z:r(at.z), yaw:r(turn), pitch:r(v.pitch), hour:Math.round(kit.hour.value * 100) / 100 % 24, flow:v.flow, ...more }, text = JSON.stringify(place);
    if (text === last) return;
    last = text; play.setData('place', place);
  }
  const mayKeep = () => loaded && mode === 'free' && !falling && !view.now().flying && walk.grounded && play.panel !== 'sleep';
  const leave = () => { if (mayKeep()) keep(); };
  addEventListener('pagehide', leave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
  play.on('reset', () => { last = ''; });

  // ---- 開始
  const kept = play.data('place');
  if (!off) {
    if (sound(kept)) {
      mode = 'back'; title.innerHTML = '<small>載入中，正在回到上次的位置</small>'; title.hidden = false;
      view.hour(kept.hour, !!kept.flow);
      view.place(kept.x, kept.y, kept.z); view.look(kept.yaw, kept.pitch); view.walk();
    } else {
      mode = 'wide'; document.body.classList.add('arriving');
      title.innerHTML = '第 1 層　起點之鎮<small></small>'; title.hidden = false;
      title.lastChild.textContent = touch ? '載入中，輕觸可直接開始' : '載入中，按任意鍵可直接開始';
    }
  }
  const skip = e => { if ((mode === 'wide' || mode === 'shot') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) land(); };
  for (const name of ['keydown', 'pointerdown']) addEventListener(name, skip, true);

  // 由北門上空沿大路滑下，停在廣場。走線靠近大路正中，不會穿過房屋和拱門
  const [px, pz, heading, tilt] = plaza, floor = kit.height(px, pz) + 1.7;
  const slide = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * b + t * t * c;
  function shoot(t) {
    const k = t * t * (3 - 2 * t);
    camera.position.set(px - 6 * (1 - k * k), slide(120, 14, floor, k), slide(pz - 370, pz - 120, pz, k));
    view.look(-heading * Math.PI / 180, (-15 + (tilt + 15) * k) * Math.PI / 180);
  }

  // 醒來的地方：迷宮內為休息室，其他為最近一座到過的傳送石碑，預設為廣場
  function refuge() {
    const { x, z } = kit.hero, far = ([u, v]) => Math.hypot(u - x, v - z), [px, pz, heading, tilt] = plaza;
    if (kit.inside === '迷宮塔第一層') return { name:'迷宮的休息室', x:468, y:10.2, z:-1135, yaw:0, pitch:-.06 };
    const s = (kit.travel?.STONES ?? []).filter(s => s.id !== 'plaza' && kit.travel.has(s.id)).sort((a, b) => far(a.arrive) - far(b.arrive))[0];
    if (s && far(s.arrive) < far([px, pz])) return { name:s.name + '的傳送石碑旁', x:s.arrive[0], y:kit.height(...s.arrive), z:s.arrive[1], yaw:Math.atan2(s.arrive[0] - s.stone[0], s.arrive[1] - s.stone[1]), pitch:-.1 };
    return { name:'轉移門廣場', x:px, y:kit.height(px, pz), z:pz, yaw:-heading * Math.PI / 180, pitch:tilt * Math.PI / 180 };
  }
  // ---- 倒下：回到最近的安全地方，不失去任何東西。先記下該處，途中重新載入也會回到那裡。revive 在畫面全黑時執行
  async function fall(revive) {
    if (falling) return;
    falling = true; play.open('fall');
    const to = refuge(), r = n => Math.round(n * 100) / 100;
    keep({ x:r(to.x), y:r(to.y), z:r(to.z), yaw:r(to.yaw), pitch:r(to.pitch) });
    await wait(1300);
    fade.textContent = '你倒下了'; fade.classList.add('on');
    await wait(1500);
    document.getElementById('plan').close(); free(); view.place(to.x, to.y, to.z); view.look(to.yaw, to.pitch); view.walk(); if (to.x === plaza[0]) view.spot(); revive();
    await wait(700);
    fade.classList.remove('on'); falling = false;
    if (play.panel === 'fall') play.close();
    play.notice(`你在${to.name}醒來。HP 已回滿，物品和珂爾都沒有少`);
  }

  // ---- 旅館過夜
  async function sleep() {
    if (!play.pay(-PRICE)) return;
    play.close(); play.open('sleep');
    // 付款後立即記下早上，中途關閉頁面也不會白付
    keep({ hour:WAKE });
    fade.textContent = ''; fade.classList.add('on');
    await wait(900);
    view.hour(WAKE, view.now().flow); fade.textContent = '早上 7 時';
    play.emit('slept');
    await wait(1300);
    fade.classList.remove('on');
    if (play.panel === 'sleep') play.close();
    play.notice('漢娜：「早安！粥在鍋裡，吃飽再出門。今天也要平安回來喔。」');
  }
  play.topic('hanna', () => [{ label:`住一晚（${PRICE} 珂爾）`, run() {
    if (play.col() < PRICE) return [`哎喲，還差 ${PRICE - play.col()} 珂爾呢。先坐下暖暖手，存夠了再來。`];
    sleep();
  } }]);

  return {
    get mode() { return mode; },
    // 其他操作接手鏡頭時呼叫，例如地點選單和飛行
    stop:free, fall,
    // 城內各區載入完成。上次停在城內的玩家可立即開始，其餘的人等 ready
    near() {
      if (mode === 'back' && Math.hypot(kept.x - kit.TX, kept.z - kit.TZ) < kit.R - 60) { free(); loaded = true; if (!safe(kept)) { atPlaza(); play.notice('上次的位置已走不到，先回到轉移門廣場'); } }
      else if (mode === 'wide') title.lastChild.textContent = touch ? '起點已備妥，輕觸即可開始' : '起點已備妥，按任意鍵即可開始';
    },
    // 各區載入完成。此後才有碰撞，可以核對舊位置
    ready() {
      loaded = true;
      if (mode === 'back') {
        free();
        if (!safe(kept)) { atPlaza(); play.notice('上次的位置已走不到，先回到轉移門廣場'); }
      } else if (mode === 'wide') {
        if (calm.matches) { land(); return; }
        mode = 'shot'; clock = 0; view.lens(60);
        title.lastChild.textContent = touch ? '輕觸可略過' : '按任意鍵略過';
      }
    },
    // 每幀。傳回 true 時鏡頭由這裡控制，玩家不能移動
    update(dt) {
      if (mode === 'shot') { clock += dt; if (clock >= LONG) land(); else shoot(clock / LONG); }
      if (mode === 'free' && (late -= dt) < 0) { late = EVERY; leave(); }
      return mode !== 'free';
    },
  };
}
