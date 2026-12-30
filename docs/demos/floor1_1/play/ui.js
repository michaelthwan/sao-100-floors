// 遊玩畫面的共用外框：互動提示、短訊息和視窗。內容由各模組填入。
export function createUi(play) {
  const root = document.createElement('div'); root.id = 'play';
  root.innerHTML = '<button id="use" type="button" hidden></button><div id="notice" role="status" aria-live="polite"></div><section id="panel" role="dialog" aria-modal="true" aria-labelledby="panel-title" tabindex="-1" hidden><header><h2 id="panel-title"></h2><button id="panel-close" type="button">關閉</button></header><div id="panel-body"></div></section>';
  document.body.append(root);
  const $ = id => root.querySelector('#' + id), use = $('use'), panel = $('panel'), notice = $('notice');
  let timer = 0, text = '';
  use.onclick = () => play.use();
  $('panel-close').onclick = () => play.close();
  play.on('notice', t => { notice.textContent = t; notice.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => notice.classList.remove('on'), Math.max(3600, t.length * 190)); });
  play.on('panel', name => { if (name) return; panel.hidden = true; $('panel-body').replaceChildren(); document.getElementById('view').focus(); });
  // 視窗開啟時，按鍵不傳到場景；Tab 留在視窗內
  panel.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); play.close(); return; }
    if (e.key !== 'Tab') return;
    const all = [...panel.querySelectorAll('button,select,input,[href]')].filter(b => !b.disabled && b.offsetParent), first = all[0], last = all.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last?.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
  });
  // 焦點離開視窗後（例如點了場景），按鍵仍交給視窗
  document.addEventListener('keydown', e => {
    if (panel.hidden || !e.isTrusted || e.defaultPrevented || panel.contains(e.target) || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (['SELECT', 'INPUT'].includes(e.target.tagName) && e.key !== 'Escape') return;
    e.preventDefault(); e.stopPropagation(); panel.focus();
    panel.dispatchEvent(new KeyboardEvent('keydown', { key:e.key, code:e.code, shiftKey:e.shiftKey, bubbles:true, cancelable:true }));
  }, true);
  const touch = matchMedia('(pointer:coarse)').matches;
  return {
    root,
    // 開啟視窗，傳回內容的容器。look 為樣式名稱：talk（畫面下方）或 book（畫面中央）。再次呼叫會換掉內容
    open(name, title, { look = 'book', close } = {}) {
      play.open(name, close);
      panel.className = look; panel.hidden = false;
      $('panel-title').textContent = title;
      const body = $('panel-body'); body.replaceChildren(); body.scrollTop = 0;
      panel.focus();
      return body;
    },
    prompt(target) {
      const next = target?.prompt ?? '';
      if (next === text) return;
      text = next; use.hidden = !next; use.textContent = next ? (touch ? '' : 'E　') + next : '';
    },
  };
}
