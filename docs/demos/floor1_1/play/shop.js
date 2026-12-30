// 三間店的買賣。規則用共用商店核心，畫面為一個視窗。由對話選項打開。
import { createShop } from '../../../shared/shop/shop.js';
import { TRADE } from '../market-plan.js?v=4';
import { dressPanel, el, button, row, purse, keepFocus } from './bag-look.js?v=3';

// sells 為出售的物品。buys 為收購的物品和基準價，實付一半
const SHOPS = {
  ...TRADE,
  mira:{ title:'米菈麵包店', sells:['black_bread', 'cream', 'milk'], buys:{} },
  dorn:{ title:'多恩雜貨店', sells:['lantern', 'boots', 'black_bread'], buys:{ lantern:80, boots:150, boar_hide:24 } },
  selka:{ title:'賽爾卡藥草店', sells:['potion'], buys:{ herb:36, potion:30 } },
};
const WHY = { not_enough_col:'珂爾不足。', bag_full:'你已經有一件了。', not_enough_items:'你沒有這件物品。', key_item:'任務物品不能賣出。', out_of_stock:'已經賣完了。' };
const PAUSE = 500;   // 成交後多久才接受下一次按下，擋住連按兩下

export function createShops(kit) {
  const { play, ui } = kit, { ITEMS } = play, shops = {};
  let show = null, busy = 0;
  dressPanel();
  // 交易編號跨存檔也不可重複
  const ticket = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  function start() {
    const kept = play.data('shops') ?? {};
    for (const [who, s] of Object.entries(SHOPS)) {
      shops[who] = createShop({
        id:`floor1_1-${who}`, shelf:Object.fromEntries(s.sells.map(id => [id, { price:ITEMS[id].price }])),
        basePrice:id => s.buys[id], isKey:id => ITEMS[id]?.kind === 'key', now:() => Date.now(),
        wallet:{ col:play.col, add:play.pay },
        // 用具只需一件
        inventory:{ count:play.count, add:play.add, remove:play.remove, canAdd:(id, n) => ITEMS[id].kind !== 'tool' || play.count(id) + n <= 1 },
        // 瀏覽器不能儲存時，core 會提示並在記憶體中繼續，交易照樣有效
        persist(state) { play.setData('shops', { ...play.data('shops'), [who]:state }); },
      });
      if (kept[who]) shops[who].load(kept[who]);
    }
  }
  function open(who) {
    const s = SHOPS[who], shop = shops[who], body = ui.open('shop', s.title, { close() { show = null; } }), top = purse(body, '你持有的珂爾'), rows = [];
    busy = performance.now() + 300;   // 對話選項連按兩下時，第二下不會落在貨品上
    const trade = (way, id, amount) => () => {
      const now = performance.now();
      if (now < busy) return;
      const n = amount(), r = n > 0 ? shops[who][way](id, n, { txId:ticket() }) : { ok:false, reason:'not_enough_items' };
      if (!r.ok) { top.say(WHY[r.reason] ?? '這次交易沒有完成。', true); return; }
      busy = now + PAUSE;
      const what = `${n} ${UNIT[id] ?? '件'}${ITEMS[id].name}`;
      top.say(way === 'buy' ? `買了 ${what}，付出 ${r.cost} 珂爾。` : `賣出 ${what}，收到 ${r.gain} 珂爾。`);
      if (way === 'buy' && !r.duplicate) play.emit('bought', { id, n });
      refresh();
    };
    const list = title => { const h = el('h3', '', title), ul = el('ul', 'goods'); body.append(h, ul); return ul; };
    const buying = s.sells.length ? list('買入') : null;
    for (const id of s.sells) {
      const one = button('買 1', trade('buy', id, () => 1)), acts = [one], tool = ITEMS[id].kind === 'tool';
      one.setAttribute('aria-label', `買 1 ${UNIT[id] ?? '件'}${ITEMS[id].name}`);
      const five = tool ? null : button('買 5', trade('buy', id, () => 5));
      if (five) { five.setAttribute('aria-label', `買 5 ${UNIT[id] ?? '件'}${ITEMS[id].name}`); acts.push(five); }
      const r = row(id, ITEMS[id], acts); buying.append(r.li);
      rows.push(() => {
        const price = shop.quote(id).buy, have = play.count(id), full = tool && have > 0;
        r.cost.textContent = `${price} 珂爾`; r.own.textContent = have ? `已有 ${have}` : '';
        one.setAttribute('aria-disabled', full || play.col() < price); five?.setAttribute('aria-disabled', play.col() < price * 5);
        if (tool) one.textContent = full ? '已擁有' : '買 1';
      });
    }
    const wanted = Object.keys(s.buys);
    if (wanted.length) {
      const selling = list('賣出'), none = el('p', 'none', `這裡收購${wanted.map(id => ITEMS[id].name).join('、')}。你現在沒有。`); body.append(none);
      for (const id of wanted) {
        const one = button('賣 1', trade('sell', id, () => 1)), all = button('全部賣出', trade('sell', id, () => play.count(id)));
        one.setAttribute('aria-label', `賣 1 ${UNIT[id] ?? '件'}${ITEMS[id].name}`); all.setAttribute('aria-label', `賣出全部${ITEMS[id].name}`);
        const r = row(id, ITEMS[id], [one, all]); selling.append(r.li);
        rows.push(() => { const have = play.count(id); r.li.hidden = !have; all.hidden = have < 2; r.own.textContent = `持有 ${have}`; r.cost.textContent = `每${UNIT[id] ?? '件'} ${shop.quote(id).sell} 珂爾`; });
      }
      rows.push(() => { none.hidden = wanted.some(play.count); });
    }
    function refresh() { top.col(play.col()); for (const f of rows) f(); if (document.activeElement?.closest?.('[hidden]')) document.activeElement.blur(); keepFocus(); }
    show = refresh; refresh();
  }
  start();
  play.on('reset', () => { start(); if (show) play.close(); });
  for (const name of ['col', 'bag']) play.on(name, () => show?.());
  for (const who in SHOPS) play.topic(who, () => [{ label:'看看貨品', last:true, run:() => { open(who); } }]);
  return { open };
}
const UNIT = { black_bread:'個', cream:'罐', milk:'瓶', potion:'瓶', lantern:'盞', boots:'雙', herb:'株', boar_hide:'張' };
