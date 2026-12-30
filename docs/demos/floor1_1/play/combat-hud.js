// 戰鬥的介面：傷害數字、野豬的名字和血條、玩家的 HP 和體力、斜斬的冷卻，以及觸控按鈕。圖示為原創的簡單 SVG。
// 平時全部隱藏。數字和血條預先建好，戰鬥時不新增元素。AI 協作，human_reviewed: false。
import * as THREE from 'three';
import { MOVES, TECHS, FOES } from './combat-data.js?v=23';

const FACE = '"Segoe UI","Microsoft JhengHei",system-ui,sans-serif', INK = '0 1px 2px #06121ccc,0 0 7px #06121c99';
const CSS = `
#vital { position:fixed; left:50%; bottom:max(16px,calc(env(safe-area-inset-bottom) + 10px)); width:min(300px,72vw); transform:translateX(-50%); color:white; font:600 13px/1.3 ${FACE}; text-shadow:${INK}; font-variant-numeric:tabular-nums; pointer-events:none; opacity:0; visibility:hidden; transition:opacity .3s,visibility 0s .3s }
@media (pointer:fine) { body:not(.armed) #vital { bottom:48px } }
#vital.on { opacity:1; visibility:visible; transition:opacity .2s }
#vital .top { display:flex; justify-content:space-between; align-items:baseline; margin:0 2px 4px } #vital .top b { font-weight:700; font-size:14px } #vital .top span { opacity:.92 }
#vital .bar { height:8px } #vital .wind { width:62%; height:3px; margin:5px auto 0; opacity:0; transition:opacity .35s } #vital .wind.on { opacity:1 }
.bar { position:relative; overflow:hidden; border-radius:5px; background:#08151f9e; box-shadow:0 0 0 1px #ffffff4d }
.bar i { position:absolute; inset:0; border-radius:inherit; transform-origin:0 0; background:var(--tone,#a6dd6c) } .bar i.lag { background:#fff3d6 }
#vital .wind i { --tone:#ffd98a } #vital .wind.tired i { --tone:#ff8a5c }
#vital .got { margin:0 0 7px; min-height:1.3em; text-align:center; color:#ffe9b8; opacity:0; transition:opacity .3s } #vital .got.on { opacity:1 }
#skill { position:fixed; right:max(26px,env(safe-area-inset-right)); bottom:max(84px,calc(env(safe-area-inset-bottom) + 80px)); display:flex; gap:12px; color:white; font:600 12px/1 ${FACE}; text-shadow:${INK}; pointer-events:none; opacity:0; transition:opacity .25s } #skill.on { opacity:1 }
#skill .tech { position:relative; width:56px; height:56px } #skill small { position:absolute; left:50%; bottom:-19px; transform:translateX(-50%); white-space:nowrap } #skill kbd { position:absolute; z-index:2; left:-3px; top:-3px; min-width:17px; font:700 12px/17px ${FACE}; text-align:center; border-radius:9px; background:#0b1b28; box-shadow:0 0 0 1px #ffffff80 } .tech.none { opacity:.5 } .tech.none .dial svg { opacity:.35 } .tech.none b { font-size:13px }
#lock { position:fixed; left:0; top:0; width:44px; height:44px; margin:-22px 0 0 -22px; pointer-events:none; visibility:hidden } #lock svg { width:100%; height:100%; fill:none; stroke:#fff; stroke-width:2; filter:drop-shadow(0 0 3px #ff5a3c) drop-shadow(0 1px 2px #06121c) } #lock.on { visibility:visible } #lock svg { animation:lock .22s ease-out } @keyframes lock { from { transform:scale(1.8) rotate(45deg); opacity:0 } }
.dial { position:absolute; inset:0; border-radius:50%; background:radial-gradient(circle at 50% 42%,#29557ab3,#0b1b28c7 72%); box-shadow:inset 0 0 0 1.5px #ffffff8c } .dial svg { position:absolute; inset:20%; width:60%; height:60%; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round }
.dial::after { content:''; position:absolute; inset:0; border-radius:50%; background:conic-gradient(#06121c00 var(--turn,360deg),#06121cb8 0) } .dial.wait svg { opacity:.5 }
.dial b { position:absolute; inset:0; z-index:1; display:grid; place-items:center; font-weight:700; font-size:17px } .dial.early { box-shadow:inset 0 0 0 2px #ff9a70 } .dial.fresh { animation:fresh .4s ease-out }
@keyframes fresh { 0% { box-shadow:inset 0 0 0 1.5px #fff,0 0 0 0 #a9dcffcc } 100% { box-shadow:inset 0 0 0 1.5px #ffffff8c,0 0 0 11px #a9dcff00 } }
#keys { position:fixed; right:28px; bottom:max(176px,calc(env(safe-area-inset-bottom) + 172px)); color:white; font:600 13px/1.75 ${FACE}; text-align:right; text-shadow:${INK}; pointer-events:none; opacity:0; transition:opacity .6s } #keys.on { opacity:.95 } #keys span { display:block }
.foe { position:fixed; left:0; top:0; width:104px; margin:-26px 0 0 -52px; color:white; font:600 12px/1.45 ${FACE}; text-align:center; text-shadow:${INK}; pointer-events:none; visibility:hidden } .foe small { margin-right:5px; font-size:11px; opacity:.85 } .foe .bar { height:5px } .foe i { --tone:#f2735a }
.blow { position:fixed; left:0; top:0; color:white; font:italic 800 25px/1 ${FACE}; letter-spacing:-.02em; -webkit-text-stroke:3px #0c1f30b8; paint-order:stroke fill; font-variant-numeric:tabular-nums; pointer-events:none; visibility:hidden; will-change:transform } .blow.last { font-size:31px } .blow.heavy { color:#ffd772; font-size:36px } .blow.word { color:#d3f0ff; font-style:normal; font-weight:700; font-size:16px; letter-spacing:0 }
#ouch { position:fixed; inset:0; background:radial-gradient(ellipse at center,transparent 66%,#a51a20); opacity:0; pointer-events:none }
#fight-pad { position:fixed; right:max(12px,env(safe-area-inset-right)); bottom:76px; width:150px; height:150px; display:none; pointer-events:none }
#play #fight-pad button { position:absolute; width:52px; height:52px; min-height:0; padding:0; border:0; border-radius:50%; background:none; color:white; font:600 11px/1 ${FACE}; touch-action:none; user-select:none; -webkit-user-select:none }
#play #fight-pad [data-do=slash] { right:0; bottom:0; width:76px; height:76px } #play #fight-pad [data-do=dodge] { right:86px; bottom:0 } #play #fight-pad [data-do=slant] { right:70px; bottom:62px; width:56px; height:56px } #play #fight-pad :is([data-do=sweep],[data-do=arc],[data-do=leap]) { width:46px; height:46px } #play #fight-pad [data-do=leap] { right:134px; bottom:62px } #play #fight-pad [data-do=arc] { right:118px; bottom:114px } #play #fight-pad [data-do=sweep] { right:66px; bottom:126px } #fight-pad .none { opacity:.45 } #play #fight-pad [data-do=draw] { right:4px; bottom:88px; width:46px; height:46px } #play #fight-pad.away [data-do=draw] { right:0; bottom:0; width:64px; height:64px }
#play:has(#panel:not([hidden])) :is(#fight-pad,#skill,#keys), body.arriving :is(#vital,#fight-pad,#skill,#keys) { visibility:hidden }
body.armed #hint { visibility:hidden }
/* 觸控：左手走動，右手出招 */
/* 右下角留給背包按鈕；手機的背包按鈕移到戰鬥按鈕之上 */ @media (pointer:coarse) { body #play #bag-open { bottom:232px } #pad { left:max(12px,env(safe-area-inset-left)); right:auto } #fight-pad { display:block } #skill, #keys { display:none } #vital { bottom:max(12px,env(safe-area-inset-bottom)) } }
@media (max-width:760px) { body.armed #stats { visibility:hidden } .blow { font-size:21px } .blow.last { font-size:25px } .blow.heavy { font-size:29px } }
@media (prefers-reduced-motion:reduce) { #vital, #vital.on, #vital .got, #skill, #keys, #vital .wind { transition:none } .dial.fresh { animation:none } }`;
// 圖示：斜斬為一道斜弧和兩點火花，斬擊為劍，閃避為兩個箭嘴，收劍為入鞘的劍
const svg = d => `<span class="dial"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><b></b></span>`;
const ICONS = {
  slant:'M4 20C12 18.5 18.5 12 20 4C15.5 10.5 10.5 15.5 4 20ZM5 9l1.6 1.6M9 4.5l1 2M15 19.5l2 .6', slash:'M19.5 4.5L9 15M19.5 4.5l-3.6.5L7.5 13.4M19.5 4.5l-.5 3.6L10.6 16.5M6.4 12.4l5.2 5.2M8.4 15.6L4.5 19.5',
  sweep:'M3.5 9C8 17.5 16.5 18 20.5 9.5C16 14.5 8.5 14.5 3.5 9ZM12 4v4M8 5l1 2.6M16 5l-1 2.6', arc:'M8 3.5C15.5 8 15.5 16 8 20.5C12.5 15 12.5 9 8 3.5ZM16 20V8M13.8 10.6L16 8l2.2 2.6', leap:'M3 17.5C8 17 12 13 20.5 5.5M20.5 5.5l-5 .7M20.5 5.5l-1.5 4.8M4 12.5h4M3 9h6',
  dodge:'M5 6l6 6-6 6M12.5 6l6 6-6 6', draw:'M12 3v9M8.5 12h7M9.5 14.5h5v3.5L12 21l-2.5-3Z' };
const NAMES = { ...Object.fromEntries(TECHS.map(id => [id, MOVES[id].name])), slash:'斬擊', dodge:'閃避', draw:'拔劍' };
const make = (tag, name = '', html = '') => { const e = document.createElement(tag); e.className = name; e.innerHTML = html; return e; };
const { min, max, exp, abs, ceil } = Math, LONG = .7, HELP = 9;   // LONG 為傷害數字的秒數；HELP 為第一次拔劍後按鍵說明顯示多少秒

export function createHud({ kit, ui }) {
  const { hero } = kit, root = ui.root, calm = matchMedia('(prefers-reduced-motion: reduce)');
  document.head.append(make('style', '', CSS));
  const ouch = make('div'); ouch.id = 'ouch'; document.body.insertBefore(ouch, root);
  const vital = make('div', '', '<p class="got"></p><div class="top"><span></span><b></b></div><div class="bar"><i class="lag"></i><i></i></div><div class="bar wind"><i></i></div>'); vital.id = 'vital'; root.prepend(vital);
  const [got, name, hp, lag, life, thin, wind] = ['.got', '.top span', '.top b', '.lag', '.bar i:last-child', '.wind', '.wind i'].map(s => vital.querySelector(s));
  const skill = make('div', '', TECHS.map(id => `<div class="tech">${svg(ICONS[id])}<kbd>${MOVES[id].key}</kbd><small>${MOVES[id].name}</small></div>`).join('')); skill.id = 'skill'; root.append(skill);
  const mark = make('div', '', '<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M22 3v8M22 33v8M3 22h8M33 22h8M12 12l3 3M32 12l-3 3M12 32l3-3M32 32l-3-3"/></svg>'); mark.id = 'lock'; root.prepend(mark);
  const keysHelp = make('div', '', '<span>左鍵　斬擊</span><span>Space　閃避，按住奔跑</span><span>Tab　鎖定，再按換目標</span><span>R　收劍</span>'); keysHelp.id = 'keys'; root.append(keysHelp);
  const bars = Array.from({ length:8 }, () => { const e = make('div', 'foe', `<small></small><span></span><div class="bar"><i class="lag"></i><i></i></div>`); root.prepend(e); return { e, lag:e.querySelector('.lag'), fill:e.querySelector('i:last-child'), k:1, foe:null, shown:false }; });
  const blows = Array.from({ length:10 }, () => { const e = make('div', 'blow'); root.append(e); return { e, t:9, at:new THREE.Vector3(), side:0, lift:0, big:1 }; });
  const pad = make('div', '', [...TECHS, 'slash', 'dodge', 'draw'].map(id => `<button type="button" data-do="${id}" aria-label="${NAMES[id]}">${svg(ICONS[id])}</button>`).join('')); pad.id = 'fight-pad'; root.append(pad);
  const keys = Object.fromEntries([...pad.children].map(b => [b.dataset.do, b])), dials = TECHS.map((id, i) => ({ id, was:0, text:'', early:0, box:[skill.children[i], keys[id]].map(e => ({ own:e, e:e.querySelector('.dial'), n:e.querySelector('.dial b') })) }));

  const spot = new THREE.Vector3(), out = new THREE.Vector3();
  let fight = null, delayed = 1, hurt = 0, gotFor = 0, tiredFor = 0, text = '', shown = false, turn = 0, wasOn = null, pad_ = '', held = null, help = HELP;

  const put = (e, x, y, more = '') => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)${more}`; };
  const project = (v, camera) => { spot.copy(v).project(camera); return spot.z < 1 && abs(spot.x) < 1.1 && abs(spot.y) < 1.1; };
  function blow(words, at, kind = '') { const b = blows[turn = (turn + 1) % blows.length]; b.t = 0; b.at.copy(at); b.side = kind === 'word' ? 0 : [58, 88, 72][turn % 3]; b.lift = kind === 'word' ? 0 : [4, 14, -18][turn % 3]; b.e.textContent = words; b.e.className = 'blow ' + kind; b.big = kind === 'heavy' || kind === 'last' ? 1 : .55; }

  return {
    bind(f) { fight = f; delayed = f.hp / f.hpMax; },
    act(run) { for (const id in keys) { keys[id].onpointerdown = e => { e.preventDefault(); if (e.button === 0) run[id](); }; keys[id].onclick = e => { if (e.detail === 0) run[id](); }; } },   // detail 0 為鍵盤或輔助工具
    // e 為規則的命中事件。數字由身體的上方向右飛起，不遮住接觸的一點
    hit(e, heavy, step = 0) { spot.set(e.foe.x, e.y + .1 * e.foe.size, e.foe.z); blow(String(e.damage), spot, heavy ? 'heavy' : step === 3 ? 'last' : ''); },
    hurt() { hurt = 1; }, say(words) { spot.set(hero.x, hero.y + 1.95, hero.z); blow(words, spot, 'word'); },
    gain(words) { got.textContent = words; got.classList.add('on'); gotFor = 3.2; },
    tired() { tiredFor = .5; },
    // 冷卻未完便按：圓盤的邊變色，剩餘秒數已在圓盤中
    cooling(id) { for (const d of dials) if (d.id === id) d.early = .35; },
    unknown(id) { spot.set(hero.x, hero.y + 1.95, hero.z); blow(`${MOVES[id].name}　${MOVES[id].level} 級學會`, spot, 'word'); },
    update(dt, camera, { on, walking, field, paused, foes, falling, lock }) {
      if (!fight) return;
      // ---- 玩家
      const k = fight.hp / fight.hpMax, show = (on || k < 1 || gotFor > 0) && !falling || falling;
      if (show !== shown) { shown = show; vital.classList.toggle('on', show); }
      if (on !== wasOn) { wasOn = on; document.body.classList.toggle('armed', on); skill.classList.toggle('on', on); }
      if (help > 0 && on) help -= dt; keysHelp.classList.toggle('on', on && help > 0);
      delayed = delayed > k ? max(k, delayed - dt * .45) : k;
      if (show) {
        const words = `Lv.${fight.level}|${fight.hp}|${fight.hpMax}`;
        if (words !== text) { text = words; name.textContent = words.split('|')[0]; hp.textContent = `${fight.hp} / ${fight.hpMax}`; vital.style.setProperty('--tone', k > .5 ? '#a6dd6c' : k > .2 ? '#ffd05c' : '#ff5a47'); }
        life.style.transform = `scaleX(${k.toFixed(3)})`; lag.style.transform = `scaleX(${delayed.toFixed(3)})`;
        const sp = fight.sp / fight.spMax; wind.style.transform = `scaleX(${sp.toFixed(3)})`; tiredFor = max(0, tiredFor - dt); thin.classList.toggle('on', sp < .995); thin.classList.toggle('tired', fight.exhausted || tiredFor > 0);
      }
      // ---- 斜斬的冷卻：圓盤順時針補滿
      for (const d of dials) {
        const M = MOVES[d.id], known = fight.knows(d.id), c = on ? fight.cooling(d.id) : 0; d.early = max(0, d.early - dt);
        const words = `${known}|${ceil(c * 30)}|${d.early > 0}|${on}`; if (words === d.text) continue; d.text = words;
        for (const { own, e, n } of d.box) { own.classList.toggle('none', !known); e.style.setProperty('--turn', `${((1 - min(1, c / M.cooldown)) * 360).toFixed(0)}deg`); e.classList.toggle('wait', c > 0); e.classList.toggle('early', d.early > 0); e.classList.toggle('fresh', on && d.was > 0 && !c || e.classList.contains('fresh') && !c); n.textContent = !known ? `Lv.${M.level}` : c > .05 ? c.toFixed(1) : ''; }
        d.was = c;
      }
      if (gotFor > 0 && (gotFor -= dt) <= 0) got.classList.remove('on');
      if (hurt > 0 || ouch.style.opacity !== '0') { hurt = hurt < .01 ? 0 : hurt * exp(-dt * 5); ouch.style.opacity = hurt ? (hurt * (calm.matches ? .18 : .38)).toFixed(3) : '0'; }

      // ---- 觸控按鈕
      const state = `${on}|${walking && (on || field)}`;
      if (state !== pad_) { pad_ = state; pad.classList.toggle('away', !on); for (const id of ['slash', ...TECHS, 'dodge']) keys[id].hidden = !on; keys.draw.hidden = !(walking && (on || field)); keys.draw.setAttribute('aria-label', on ? '收劍' : '斬擊'); keys.draw.querySelector('path').setAttribute('d', ICONS[on ? 'draw' : 'slash']); }

      // ---- 野豬的名字和血條。仰身時跟着升高，不遮住頭
      const w = innerWidth, h = innerHeight; let n = 0;
      if (walking && !paused) for (const a of foes) {
        const s = a.foe.state; if (n >= bars.length || a.foe.stats?.bars || (s === 'idle' || s === 'back') && a !== lock || s === 'dead' && a.foe.t > .25) continue;
        const b = bars[n];
        if (Math.hypot(a.x - hero.x, a.z - hero.z) > 30 || !project(out.set(a.x, a.y + max(1.22, a.top ?? 0) * a.size, a.z), camera)) continue;
        n++; const r = a.foe.hp / a.foe.max; if (b.foe !== a) { b.foe = a; b.k = r;
          const F = a.foe.stats ?? FOES[a.kind];
          b.e.querySelector('small').textContent = 'Lv.' + F.level; b.e.querySelector('span').textContent = F.name ?? a.kind; } b.k = b.k > r ? max(r, b.k - dt * .7) : r;
        put(b.e, (spot.x * .5 + .5) * w, max(70, (.5 - spot.y * .5) * h)); b.fill.style.transform = `scaleX(${r.toFixed(3)})`; b.lag.style.transform = `scaleX(${b.k.toFixed(3)})`;
        if (!b.shown) { b.shown = true; b.e.style.visibility = 'visible'; }
      }
      for (; n < bars.length; n++) if (bars[n].shown) { bars[n].shown = false; bars[n].foe = null; bars[n].e.style.visibility = 'hidden'; }

      const aimed = lock && walking && !paused && project(out.set(lock.x, lock.y + .55 * max(1.1, lock.top ?? 0) * lock.size, lock.z), camera);
      if (lock !== held) { held = lock; if (lock) { const v = mark.firstChild; v.style.animation = 'none'; v.getBoundingClientRect(); v.style.animation = ''; } }
      mark.classList.toggle('on', !!aimed); if (aimed) put(mark, (spot.x * .5 + .5) * w, (.5 - spot.y * .5) * h);

      // ---- 傷害數字：彈出、稍停、再升起淡去
      for (const b of blows) {
        if (b.t > LONG) { if (b.t < 9) { b.t = 9; b.e.style.visibility = 'hidden'; } continue; }
        b.t += dt; const seen = project(b.at, camera), u = b.t / LONG, still = calm.matches, go = 1 - (1 - min(1, u * 1.6)) ** 3, rise = still ? 0 : 20 * go + 26 * max(0, u - .55), pop = still ? 1 : b.t < .07 ? .5 + (.5 + b.big) * b.t / .07 : 1 + b.big * exp(-(b.t - .07) * 17);
        b.e.style.visibility = seen && !paused ? 'visible' : 'hidden'; b.e.style.opacity = min(1, (1 - u) * 3.5).toFixed(2);
        put(b.e, (spot.x * .5 + .5) * w + (still ? b.side : b.side * (.45 + .55 * go)), (.5 - spot.y * .5) * h - rise - b.lift, ` translate(-50%,-50%) scale(${pop.toFixed(2)})`);
      }
    },
  };
}
