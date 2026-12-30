// 遊玩的共用狀態：物品、金錢、旗標、互動目標、視窗和存檔。不含畫面內容。
// 對話、商店、任務各自接在這裡，彼此不直接引用。
import { createInteractTargets } from '../../../shared/interact/target.js';
import { ITEMS } from './items.js?v=7';

const KEY = 'floor1_1-play', START = { v:1, col:200, bag:{ iron_sword:1 }, flags:{}, data:{} };   // 一開始就有劍

export function createPlay(kit) {
  let state = structuredClone(START), saved = true, panel = null;
  try { const kept = JSON.parse(localStorage.getItem(KEY)); if (kept?.v === 1) { state = { ...state, ...kept }; if (!state.bag?.iron_sword && !state.bag?.anneal_blade) state.bag = { ...state.bag, iron_sword:1 }; } } catch { /* 存檔損壞或被封鎖時由頭開始 */ }
  const heard = new Map(), targets = new Map(), topics = new Map();
  const emit = (name, detail) => { for (const fn of heard.get(name) ?? []) try { fn(detail); } catch (error) { console.error(`[play:${name}]`, error); } };
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); saved = true; return true; } catch { if (saved) emit('notice', '瀏覽器未能儲存進度'); saved = false; return false; }
  }
  const pick = createInteractTargets({ margin:.4, range:2.6, blocked:() => !!panel || play.away });
  const whole = n => Number.isSafeInteger(n) && n > 0;

  const play = {
    ITEMS, away:true,
    // ---- 事件：on 傳回取消函式。名稱見 PLAY.md
    on(name, fn) { if (!heard.has(name)) heard.set(name, new Set()); heard.get(name).add(fn); return () => heard.get(name).delete(fn); },
    emit,
    // ---- 物品和金錢。失敗傳回 false，不改變任何東西
    count:id => state.bag[id] ?? 0,
    bag:() => ({ ...state.bag }),
    add(id, n = 1) { if (!ITEMS[id] || !whole(n)) return false; state.bag[id] = play.count(id) + n; save(); emit('bag', { id, n }); return true; },
    remove(id, n = 1) {
      if (!whole(n) || play.count(id) < n) return false;
      state.bag[id] -= n; if (!state.bag[id]) delete state.bag[id];
      save(); emit('bag', { id, n:-n }); return true;
    },
    col:() => state.col,
    pay(n) { if (!Number.isSafeInteger(n) || state.col + n < 0) return false; state.col += n; save(); emit('col', { n }); return true; },
    // ---- 旗標和各模組自己的資料，值須可轉為 JSON
    flag:name => state.flags[name],
    setFlag(name, value = true) { if (state.flags[name] === value) return; state.flags[name] = value; save(); emit('flag', { name, value }); },
    data:name => structuredClone(state.data[name]),
    setData(name, value) { state.data[name] = value; return save(); },
    reset() { state = structuredClone(START); save(); emit('reset'); },
    // ---- 互動目標。座標為世界座標。available、prompt 可為函式
    target(t) { targets.set(t.id, t); return () => targets.delete(t.id); },
    // ---- 對話選項：各模組為人物加選項。make 傳回 [{ label, run, done? }]，可為空
    topic(who, make) { if (!topics.has(who)) topics.set(who, []); topics.get(who).push(make); },
    topics:who => (topics.get(who) ?? []).flatMap(make => make() ?? []),
    talk(who) { emit('talk', who); },
    notice(text) { emit('notice', text); },
    // ---- 視窗。同時只有一個；開啟時停止移動和互動。close 為玩家按 Esc 時執行
    open(name, close) { if (panel && panel.name !== name) play.close(); panel = { name, close }; pick.clear(); emit('panel', name); },
    close() { const was = panel; panel = null; was?.close?.(); emit('panel', null); },
    get panel() { return panel?.name ?? null; },
    get current() { return pick.current; },
    use() { const t = pick.getInteractTarget(); if (t) emit('use', targets.get(t));   // t 為編號
      return t ? pick.dispatch({ id:'world.interact', target:t }) : null; },
    // 每幀。walking 為是否步行。距離由玩家的腳計，不由鏡頭計
    update(camera, walking) {
      play.away = !walking;
      const p = kit.hero, near = [];
      if (walking && !panel) for (const t of targets.values()) {
        const x = t.x - p.x, z = t.z - p.z, far = Math.hypot(x, z);
        if (far > (t.range ?? 2.6) || Math.abs((t.y ?? kit.height(t.x, t.z)) - p.y) > 2) continue;
        // 只選面前的物件：身體或鏡頭朝向它便算
        const ahead = yaw => -Math.sin(yaw) * x - Math.cos(yaw) * z, look = Math.max(ahead(camera.rotation.y), ahead(p.yaw));
        if (far > .9 && look < far * .35) continue;
        near.push({ id:t.id, distance:far, range:t.range ?? 2.6, available:() => typeof t.available === 'function' ? t.available() : t.available ?? true, prompt:typeof t.prompt === 'function' ? t.prompt() : t.prompt, use:t.use });
      }
      return pick.update(near);
    },
  };
  return play;
}
