// 背包視窗，以及物品的效果。B 鍵、畫面按鈕和觸控都可打開。
import { dressPanel, el, button, row, purse, keepFocus } from './bag-look.js?v=3';

const GROUPS = { food:'食物', tool:'用具', gear:'武器', herb:'材料', key:'任務物品' };
const PACE = 1.2, GLOW = 20;
// 回復藥水：規格寫明是緩慢回血（CORE_MECHANICS_SPEC §2），數值為猜測
const SIP = 15, SIPS = 8;

export function createBag(kit) {
  const { play, ui } = kit, { ITEMS } = play;
  dressPanel();
  // 手提燈由 main.js 在載入各區前建立，一直留在場景，熄燈時強度為 0，這樣光源數目不變，著色器不必重新編譯
  const light = kit.lantern;
  // 使用中的用具
  let worn = {}, redraw = null, busy = 0;
  const using = id => play.count(id) > 0 && (ITEMS[id].kind === 'gear' ? kit.fight?.weapon === id : !!worn[id]);
  const setPace = () => { kit.pace = using('boots') ? PACE : 1; };
  function wear(id, on) { worn = { ...worn, [id]:on }; play.setData('bag', worn); setPace(); }
  const restore = () => { worn = play.data('bag') ?? {}; setPace(); };
  restore();
  play.on('reset', () => { restore(); if (redraw) play.close(); });
  play.on('bag', ({ id, n }) => {
    // 新得到的靴直接穿上。賣掉用具後不再使用
    if (id === 'boots' && n > 0) wear(id, true); else if (ITEMS[id]?.kind === 'tool' && !play.count(id)) wear(id, false);
    redraw?.();
  });
  play.on('col', () => redraw?.());

  let sips = 0, clock = 0;
  play.on('reset', () => { sips = 0; });
  // 先回血，確定有效才收走藥水。戰鬥模組較遲建立，所以每次才讀 kit.fight
  function drink(say) {
    const now = performance.now(), f = kit.fight;
    if (now < busy || !play.count('potion')) return;
    if (sips) { say('上一瓶的藥效還沒過，先等一等。'); return; }
    if (!f || !f.heal(SIP)) { say('你沒有受傷，先留著吧。'); return; }
    busy = now + 500; sips = SIPS - 1; clock = 0;
    play.remove('potion'); say(`好苦！不過傷口不那麼痛了。HP ${Math.round(f.hp)}／${f.hpMax}，還會慢慢回復。`);
  }
  function wield(id, say) {
    if (!kit.fight?.equip(id)) return;
    say(`換上${ITEMS[id].name}了。`);
  }
  const sword = id => say => kit.fight ? [[using(id) ? '已裝備' : '裝備', () => using(id) ? say(`${ITEMS[id].name}已經在手上了。`) : wield(id, say), using(id)]] : [];

  const eat = (say, text, ...ids) => () => {
    const now = performance.now();
    if (now < busy || !ids.every(play.count)) return;
    busy = now + 500;
    for (const id of ids) play.remove(id);
    say(text);
  };
  // 每件物品可做的事：[文字, 執行, 是否開啟]
  const acts = {
    black_bread:say => [play.count('cream') && ['抹奶油吃', eat(say, '抹上鮮奶油的黑麵包又香又甜，像一塊蛋糕。你想再吃一個。', 'black_bread', 'cream')], ['吃', eat(say, '麵包很硬，愈嚼愈有麥香。配上鮮奶油會更好。', 'black_bread')]],
    cream:say => [play.count('black_bread') ? ['抹在麵包上', eat(say, '抹上鮮奶油的黑麵包又香又甜，像一塊蛋糕。你想再吃一個。', 'black_bread', 'cream')] : ['嘗一口', eat(say, '鮮奶油又濃又甜。可惜手邊沒有麵包。', 'cream')]],
    milk:say => [['喝', eat(say, '牛奶清甜，喝完精神好多了。', 'milk')]],
    potion:say => [['喝', () => drink(say)]],
    iron_sword:sword('iron_sword'), anneal_blade:sword('anneal_blade'),
    lantern:say => [[using('lantern') ? '熄燈' : '點燈', () => { const on = !using('lantern'); wear('lantern', on); say(!on ? '提燈熄了。' : kit.lamp.value > .3 ? '提燈亮起，照亮身邊的路。' : '提燈點好了，天黑後會照亮身邊的路。'); }, using('lantern')]],
    boots:say => [[using('boots') ? '脫下' : '穿上', () => { const on = !using('boots'); wear('boots', on); say(on ? '輕便靴穿好了，腳步輕快起來。' : '你換回原來的鞋。'); }, using('boots')]],
  };
  function open() {
    const body = ui.open('bag', '背包', { close() { redraw = null; } }), top = purse(body, '你持有的珂爾'), box = el('div');
    body.append(box); busy = performance.now() + 300;
    let say = text => { top.say(text); draw(); };
    function draw() {
      // 重畫後焦點回到同一件物品的同一個按鈕
      const held = document.activeElement?.closest?.('#panel [data-act]')?.dataset.act;
      top.col(play.col()); box.replaceChildren();
      const bag = play.bag();
      for (const [kind, title] of Object.entries(GROUPS)) {
        const ids = Object.keys(ITEMS).filter(id => bag[id] && ITEMS[id].kind === kind);
        if (!ids.length) continue;
        const ul = el('ul', 'goods'); box.append(el('h3', '', title), ul);
        for (const id of ids) {
          const list = (acts[id]?.(say) ?? []).filter(Boolean).map(([text, run, on], i) => { const b = button(text, run); b.dataset.act = `${id}:${i}`; b.setAttribute('aria-label', `${text}：${ITEMS[id].name}`); if (on !== undefined) b.setAttribute('aria-pressed', on); return b; });
          const r = row(id, ITEMS[id], list); r.cost.textContent = `×${bag[id]}`; r.own.textContent = using(id) ? '使用中' : ''; ul.append(r.li);
        }
      }
      if (!box.children.length) box.append(el('p', 'none', '背包是空的。廣場上有麵包、雜貨和藥草三個攤位。'));
      if (held) box.querySelector(`[data-act="${held}"]`)?.focus();
      keepFocus();
    }
    redraw = draw; draw();
  }
  const toggle = () => { if (play.panel === 'bag') play.close(); else if (!play.panel) open(); };
  const b = el('button', '', '背包'), key = el('small', '', '　B'); b.id = 'bag-open'; b.type = 'button'; b.append(key); b.onclick = toggle; ui.root.append(b);
  play.on('panel', name => { b.hidden = !!name; });
  // 視窗會攔住按鍵，所以在捕捉階段聽
  addEventListener('keydown', e => {
    if (e.code !== 'KeyB' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
    if (play.panel && play.panel !== 'bag') return;
    e.preventDefault(); e.stopPropagation(); toggle();
  }, true);

  let level = 0;
  return { open, light, update(dt, camera) {
    // 開著視窗時戰鬥暫停，藥效也暫停。回滿或倒下就停止
    if (sips && !play.panel && !kit.hold && (clock += dt) >= 1) { clock -= 1; sips = kit.fight?.heal(SIP) ? sips - 1 : 0; }
    const want = using('lantern') && !play.away ? Math.max(kit.lamp.value, kit.inside ? .3 : 0) : 0;
    level += (want - level) * Math.min(1, dt * 6);
    light.intensity = level < .003 ? 0 : level * GLOW;
    // 提在右前方，腰間高度
    const p = kit.hero, a = p.yaw;
    light.position.set(p.x + Math.cos(a) * .4 - Math.sin(a) * .7, p.y + 1.25, p.z - Math.sin(a) * .4 - Math.cos(a) * .7);
  } };
}
