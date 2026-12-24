// 任務的畫面：左上的追蹤行、目標記號、地圖上的點，和任務視窗（J）。
import { QUESTS } from './quests.js?v=3';
import { CAST } from './cast.js?v=1';
import { DOOR } from './cast-far.js?v=1';

const CSS = `
#quest-line { position:fixed; left:12px; top:58px; max-width:min(300px,62vw); padding:2px 0 3px 11px; border-left:3px solid #ffd98a; color:white; text-shadow:0 1px 3px #081420,0 0 9px #081420c0; line-height:1.45; pointer-events:none }
#quest-line b { display:block; font-size:13px; font-weight:600; color:#ffe6ae }
#quest-line span { display:block; font-size:15px; font-weight:600 }
#quest-line small { display:flex; align-items:center; gap:6px; font-size:13px; font-variant-numeric:tabular-nums }
#quest-line svg { width:14px; height:14px; fill:#ffd98a; filter:drop-shadow(0 1px 2px #081420) }
#quest-mark { position:fixed; left:0; top:0; width:0; height:0; pointer-events:none }
#quest-mark::before { content:''; position:absolute; left:-9px; top:-9px; width:14px; height:14px; border:2px solid #fff8df; border-radius:3px; background:#ffc04d; transform:rotate(45deg); box-shadow:0 0 14px 5px #ffcf6a80 }
#quest-mark span { position:absolute; top:12px; left:0; transform:translateX(-50%); white-space:nowrap; color:white; font-size:12px; font-weight:600; font-variant-numeric:tabular-nums; text-shadow:0 1px 3px #081420,0 0 6px #081420 }
#map .quest-dot { position:absolute; width:clamp(5px,1.4%,12px); aspect-ratio:1; border:2px solid white; border-radius:3px; background:#f0a01e; transform:translate(-50%,-50%) rotate(45deg); box-shadow:0 0 0 clamp(2px,.4vw,5px) #f0a01e45; pointer-events:none }
#map .quest-dot.other { width:clamp(3px,.9%,8px); box-shadow:none }
.quest { padding:0 0 14px; margin:0 0 14px; border-bottom:1px solid #d9d2bf }
.quest:last-child { border:0; margin:0 }
.quest h3 { display:flex; justify-content:space-between; gap:12px; margin:0 0 4px; font-size:16px; color:#17324a }
.quest h3 small { font-size:13px; font-weight:600; color:#7a6a45 } .quest.on h3 small { color:#a85a00 } .quest.done h3 small { color:#3c7a4a }
.quest p { margin:0 0 6px } .quest ul { margin:0 0 8px; padding:0; list-style:none } .quest li::before { content:'○'; display:inline-block; width:1.5em; color:#a85a00 } .quest li.ok { color:#66747b } .quest li.ok::before { content:'✓'; color:#3c7a4a }
.quest-warn { margin:0 0 14px; padding-left:11px; border-left:3px solid #c4472e }
`;
const make = (tag, text = '', name = '') => { const e = document.createElement(tag); e.textContent = text; e.className = name; return e; };

export function createQuestUi(kit, quests) {
  const { play, ui, camera } = kit, map = document.getElementById('map'), nav = document.querySelector('nav');
  document.head.append(make('style', CSS));
  const line = make('div'), mark = make('div'); line.id = 'quest-line'; mark.id = 'quest-mark'; mark.hidden = line.hidden = true;
  line.innerHTML = '<b></b><span></span><small><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1 12 12 7 9.4 2 12z"/></svg><i style="font-style:normal"></i></small>';
  const [title, text, , arrow, far] = ['b', 'span', 'small', 'svg', 'i'].map(s => line.querySelector(s)), label = make('span'); mark.append(label);
  ui.root.prepend(line, mark);
  new ResizeObserver(() => { line.style.top = nav.getBoundingClientRect().bottom + 12 + 'px'; }).observe(nav);

  // ---- 任務視窗
  const button = make('button', '任務'); button.id = 'quest-open'; button.type = 'button'; button.title = 'J';
  document.getElementById('map-open').before(button);
  const WORD = { active:'進行中', ready:'進行中', done:'已完成' };
  function fill(body) {
    body.replaceChildren();
    if (quests.broken) {
      const warn = make('div', '', 'quest-warn'); warn.append(make('p', '任務紀錄無法讀取或保存，暫時不能領取獎勵。背包裡的物品不受影響。'));
      const again = make('button', '重新建立任務紀錄'); again.type = 'button';
      again.onclick = () => { if (!quests.rebuild()) play.notice('瀏覽器不允許保存，未能重建'); draw(); };
      warn.append(again); body.append(warn);
    }
    const now = quests.tracked(), rank = id => quests.going(id) ? 0 : quests.open(id) ? 1 : quests.state(id) === 'done' ? 3 : 2;
    for (const id of [...quests.IDS].sort((a, b) => rank(a) - rank(b))) {
      const q = QUESTS[id], state = quests.state(id), on = quests.going(id);
      if (!on && state !== 'done' && !quests.open(id)) continue;
      const box = make('section', '', 'quest' + (on ? ' on' : state === 'done' ? ' done' : '')), head = make('h3', q.title);
      head.append(make('small', WORD[state] ?? '還沒接下')); box.append(head);
      if (!on && state !== 'done') { box.append(make('p', q.offer + '。')); body.append(box); continue; }
      box.append(make('p', q.about));
      const list = make('ul'), step = (words, ok) => list.append(make('li', words, ok ? 'ok' : ''));
      const done = state === 'done';
      if (id === 'cure') {
        step(`採月見草 ${done ? 3 : Math.min(3, play.count('herb'))}／3`, done || play.count('herb') >= 3);
        step('慢慢走近開花的小食人花，取得胚珠', done || play.count('ovule') > 0);
      }
      if (q.find) step(q.find.list + (q.find.n > 1 ? ` ${done ? q.find.n : play.count(q.find.item)}／${q.find.n}` : ''), done || play.count(q.find.item) >= q.find.n);
      step(q.place ? `把印放進${q.place}` : q.find ? `回去找${CAST[q.to].name}` : `交給${CAST[q.to].name}`, done);
      box.append(list, make('p', done && q.later ? q.later : `報酬　${q.col} 珂爾${q.item ? '、' + play.ITEMS[q.item].name : ''}`));
      if (on) { const b = make('button', id === now ? '追蹤中' : '追蹤這個任務'); b.type = 'button'; b.dataset.track = id; b.disabled = id === now; b.onclick = () => { quests.track(id); }; box.append(b); }
      body.append(box);
    }
  }
  let body = null;
  function draw() { if (play.panel !== 'quests' || !body) return; const inside = body.contains(document.activeElement); fill(body); if (inside) document.getElementById('panel').focus(); }
  function show() { body = ui.open('quests', '任務', { look:'book', close() { body = null; } }); fill(body); }
  button.onclick = show;
  for (const name of ['quest', 'bag', 'reset']) play.on(name, () => { draw(); late = 0; });
  // 視窗會攔住按鍵，所以在捕捉階段處理 J
  addEventListener('keydown', e => {
    if (e.code !== 'KeyJ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.getElementById('plan').open || /^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (play.panel === 'quests') { e.preventDefault(); play.close(); } else if (!play.panel) { e.preventDefault(); show(); }
  }, true);

  // ---- 封住的門。版面和對話視窗相同：數字鍵選擇，Esc 離開
  const PICKS = { place:'放上兩枚印', read:'看凹槽旁的小字' };
  function door(step) {
    const box = ui.open('door', '封住的門', { look:'talk' }), { lines, picks } = quests.door(step);
    const page = i => {
      const list = make('div', '', 'picks'), last = i >= lines.length - 1, ready = performance.now() + 160;
      const all = last ? [...picks.map(p => [PICKS[p], () => door(p)]), ['離開', () => play.close()]] : [['繼續', () => page(i + 1)]];
      all.forEach(([words, run], n) => { const b = make('button'); b.type = 'button'; b.append(make('kbd', String(n + 1)), make('span', words)); b.onclick = () => { if (performance.now() >= ready) run(); }; list.append(b); });
      box.replaceChildren(make('p', lines[i], 'say'), list); list.firstChild.focus({ preventScroll:true });
    };
    page(0);
  }
  play.target({ id:'sealed-door', x:DOOR.at[0], y:DOOR.y, z:DOOR.at[1], range:3.4, prompt:'查看封住的門', use:() => door() });
  document.getElementById('panel').addEventListener('keydown', e => {
    const n = play.panel === 'door' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    if (n) { e.preventDefault(); document.querySelectorAll('#panel .picks button')[n - 1]?.click(); }
  });

  // ---- 地圖上的點
  const dots = new Map(quests.IDS.map(id => { const d = make('b', '', 'quest-dot'); d.hidden = true; map.append(d); return [id, d]; }));
  function plot() {
    const now = quests.tracked();
    for (const [id, dot] of dots) {
      const g = quests.going(id) || id === now ? quests.aim(id, camera.position) : null;
      dot.hidden = !g;
      if (!g) continue;
      dot.classList.toggle('other', id !== now); dot.title = g.text;
      dot.style.left = (g.x + 1800) / 36 + '%'; dot.style.top = (g.z + 1960) / 38.7 + '%';
    }
  }

  // ---- 每幀
  const spot = new kit.THREE.Vector3(), names = document.getElementById('names');
  let late = 0, goal = null, lastX = 1e9, lastY = 1e9, turn = 1e9;
  const write = (node, words) => { if (node.textContent !== words) node.textContent = words; };
  return {
    show,
    update(dt) {
      late -= dt;
      const p = camera.position;
      if (late <= 0) {
        late = .2; plot(); goal = quests.goal(p);
        line.hidden = !goal;
        if (goal) {
          const d = Math.hypot(goal.x - p.x, goal.z - p.z), words = d < 2.4 ? '就在這裡' : Math.round(d) + ' 公尺';
          write(title, goal.title); write(text, goal.text); write(far, words); write(label, d < 2.4 ? '' : words);
        }
      }
      if (!goal) { mark.hidden = true; return; }
      const a = Math.round((Math.atan2(goal.x - p.x, -(goal.z - p.z)) + camera.rotation.y) * 57.2958);
      if (a !== turn) { turn = a; arrow.style.transform = `rotate(${a}deg)`; }
      spot.set(goal.x, kit.height(goal.x, goal.z) + goal.lift, goal.z).applyMatrix4(camera.matrixWorldInverse);
      const ahead = spot.z < -.5;
      spot.applyMatrix4(camera.projectionMatrix);
      const seen = ahead && !play.away && !play.panel && Math.abs(spot.x) < 1 && Math.abs(spot.y) < 1 && names.getAttribute('aria-pressed') === 'true';
      if (mark.hidden === seen) mark.hidden = !seen;
      if (!seen) return;
      const x = Math.round((spot.x + 1) * innerWidth) / 2, y = Math.round((1 - spot.y) * innerHeight) / 2;
      if (x !== lastX || y !== lastY) { lastX = x; lastY = y; mark.style.transform = `translate(${x}px,${y}px)`; }
    },
  };
}
