// 對話視窗：招呼、閒聊和各模組以 play.topic 加上的選項。不含任務和商店的內容。
// 操作：數字鍵 1 至 9 選擇，Enter 繼續，Esc 離開；滑鼠和觸控直接按選項，按台詞也可繼續。
// 記錄：旗標 met_<人物> 為見過面；play.data('folk') 為每人聊到第幾句。
import { CAST } from './cast.js?v=4';
import { LINES } from './dialogue-lines.js?v=5';

const STYLE = `
#panel.talk .say { display:grid; align-items:center; min-height:84px; margin:0 0 12px; padding:2px 0 12px; border:0; border-bottom:1px solid #d9d2bf; color:#26323b; font-size:18px; line-height:1.75; white-space:pre-line; overflow-wrap:anywhere }
#panel.talk .say.more { cursor:pointer }
#panel.talk .picks { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr)); gap:8px }
#panel.talk .picks button { display:flex; align-items:baseline; gap:10px; min-height:44px; text-align:left; font-weight:600; touch-action:manipulation }
#panel.talk .picks kbd { flex:none; min-width:1.1em; color:#a0641a; font:700 13px/1 "Segoe UI",system-ui,sans-serif; text-align:center }
#panel.talk .picks .past { color:#66737b }
#panel.talk h2 small { margin-left:12px; color:#8a5a1c; font-size:14px; font-weight:600 }
@media (max-width:600px) { #panel.talk .say { min-height:96px; font-size:17px } }`;

export const partOf = h => h >= 5 && h < 10 ? 'morning' : h >= 10 && h < 16.5 ? 'day' : h >= 16.5 && h < 19.5 ? 'dusk' : 'night';

export function createDialogue(play, ui, hour, { speak = () => {} } = {}) {
  const style = document.createElement('style'); style.textContent = STYLE; document.head.append(style);
  let who = null, body = null, pressed = null, ready = 0, shown = [];

  const memory = () => ({ said:{}, ...play.data('folk') });
  play.on('reset', () => { if (play.panel === 'talk') play.close(); });
  // 任務完成時，任務模組會立起旗標 quest_<代號>
  const done = id => !!play.flag('quest_' + id);
  const fits = want => typeof want === 'string' ? partOf(hour.value) === want : want.done ? done(want.done) : want.not ? !done(want.not) : want.has ? play.count(want.has) > 0 : true;

  // 一組台詞拆成句子和條件
  const split = entry => { const lines = [], rules = []; for (const v of entry) (typeof v === 'string' && !['morning', 'day', 'dusk', 'night'].includes(v) ? lines : rules).push(v); return { lines, ok:rules.every(fits), special:rules.length > 0 }; };
  // 任務完成後，人物會提起的事（play/quests.js）
  const echoes = id => (play.echoes?.(id) ?? []).filter(e => !e.time || partOf(hour.value) === e.time);
  function chat(id) {
    const m = memory(), said = m.said[id] ?? {}, all = [...LINES[id].small.map((e, i) => ({ ...split(e), i, at:i })), ...echoes(id).map((e, i) => ({ lines:e.lines, ok:true, special:true, i:e.key, at:100 + i }))].filter(e => e.ok);
    if (!all.length) return [];
    // 先說次數最少的；次數相同時，合乎時段或進度的先說
    all.sort((a, b) => (said[a.i] ?? 0) - (said[b.i] ?? 0) || b.special - a.special || a.at - b.at);
    said[all[0].i] = (said[all[0].i] ?? 0) + 1; m.said[id] = said;
    play.setData('folk', m);
    return all[0].lines;
  }
  const DEEDS = { mira:'lunch', ralf:'lunch', gerrit:'letter', oswin:'letter', wife:'cure', selka:'cure', hanna:'cure', irene:'cure', tomas:'cure', fenn:'cure', dorn:'letter', ivan:'wind', nora:'bell', jamila:'wind', greta:'door' };
  function greet(id) {
    const text = LINES[id];
    if (!play.flag('met_' + id)) { play.setFlag('met_' + id); return text.first; }
    const m = memory(), news = echoes(id).find(e => !m.said[id]?.[e.key]);
    if (news) { m.said[id] = { ...m.said[id], [news.key]:1 }; play.setData('folk', m); return news.lines; }
    const n = m.said[id]?.hi ?? 0, deed = DEEDS[id] && done(DEEDS[id]);
    m.said[id] = { ...m.said[id], hi:n + 1 }; play.setData('folk', m);
    const list = text.hello[partOf(hour.value)];
    return deed && n % 2 === 0 ? text.again : [list[n % list.length]];
  }

  // ---- 視窗
  // 換上新內容後 160 毫秒內不接受選擇，連按兩下不會誤選下一頁
  const guard = run => () => { if (performance.now() < ready) return; run(); };
  function page(line, picks, more = null) {
    ready = performance.now() + 160;
    const say = document.createElement('p'); say.className = 'say'; say.setAttribute('aria-live', 'polite'); say.textContent = line;
    if (more) { say.classList.add('more'); say.onclick = guard(more); }
    const list = document.createElement('div'); list.className = 'picks';
    shown = picks.map((p, i) => {
      const b = document.createElement('button'), key = document.createElement('kbd'), label = document.createElement('span');
      b.type = 'button'; key.textContent = i < 9 ? i + 1 : '·'; key.setAttribute('aria-hidden', 'true'); label.textContent = p.label; b.append(key, label);
      if (p.done) b.classList.add('past');
      b.onclick = guard(p.run); list.append(b);
      return b;
    });
    body.replaceChildren(say, list); body.scrollTop = 0;
    shown[0]?.focus({ preventScroll:true });
    speak(who, Math.min(4.5, .5 + line.replace(/[…，。！？「」—\s]/g, '').length * .11));
  }
  // 逐句顯示，最後一句和選項一起出現
  function tell(lines, i = 0) {
    if (i >= lines.length - 1) { page(lines[i] ?? '……', choices()); return; }
    const next = () => tell(lines, i + 1);
    page(lines[i], [{ label:'繼續', run:next }], next);
  }
  function choices() {
    const id = who, list = [];
    let extra = [];
    try { extra = play.topics(id); } catch (error) { console.error(`[dialogue:${id}]`, error); }
    // 任務先，買賣後。Enter 的預設選項便是要緊的事
    for (const t of [...extra.filter(t => !t?.last), ...extra.filter(t => t?.last)]) if (t?.label) list.push({ label:t.label, done:t.done, run:() => {
      let lines;
      try { lines = t.run?.(); } catch (error) { console.error(`[dialogue:${id}]`, error); lines = ['……抱歉，我一時想不起來。']; }
      // 選項可能已開啟自己的視窗，或已關閉對話
      if (who !== id || play.panel !== 'talk') return;
      if (typeof lines === 'string') lines = [lines];
      tell(Array.isArray(lines) && lines.length ? lines : [shownLine()]);
    } });
    list.push({ label:'閒聊', run:() => tell(chat(id)) }, { label:'先這樣，再見', run:() => { const t = LINES[id]; play.close(); play.notice(`${CAST[id].name}：${t.byeDone && done(DEEDS[id]) ? t.byeDone : t.bye}`); } });
    return list;
  }
  const shownLine = () => body.querySelector('.say')?.textContent ?? '……';
  function open(id) {
    if (!LINES[id] || !CAST[id]) return;
    const { name, role } = CAST[id];
    body = ui.open('talk', name, { look:'talk', close() { who = null; shown = []; speak(null, 0); } });
    who = id;
    const small = document.createElement('small'); small.textContent = role;
    const panel = body.closest('#panel'); panel.querySelector('#panel-title').append(small);
    if (pressed !== panel) { pressed = panel; panel.addEventListener('keydown', keys); }
    tell(greet(id));
  }
  function keys(e) {
    if (play.panel !== 'talk' || !who || e.ctrlKey || e.metaKey || e.altKey) return;
    // 按住不放時不連續選擇
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return; }
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    if (n && !e.repeat) { e.preventDefault(); shown[n - 1]?.click(); return; }
    if (e.key === 'Enter' && e.target === pressed) { e.preventDefault(); shown[0]?.click(); return; }
    const step = { ArrowDown:1, ArrowRight:1, ArrowUp:-1, ArrowLeft:-1 }[e.key];
    if (step && shown.length) { e.preventDefault(); shown[(shown.indexOf(document.activeElement) + step + shown.length) % shown.length].focus(); }
  }
  play.on('talk', open);
  return { open, get who() { return who; } };
}
