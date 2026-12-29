// 戰鬥的輸入：按鍵、出招和閃避的請求，以及太早按下時先記住。能否出招由 combat-rules.js 決定。AI 協作，human_reviewed: false。
import { HOLD, TECHS } from './combat-data.js?v=20';

const { max } = Math;
// C 為 combat.js 的共用狀態
export function createInput(C) {
  let wait = null, held = null;   // 記住的招式 { move, until }；閃避後仍按着的鍵
  const refuse = (why, move) => { if (why === 'no_sp' || why === 'exhausted') C.hud.tired(); else if (why === 'cooldown') C.hud.cooling(move); else if (why === 'locked') C.hud.unknown(move); };
  function strike(move) {
    if (!C.fight || !C.afoot || C.falling) return;
    if (!C.on && !C.life.ready()) return;   // 未拔劍時按攻擊：劍即時在手，同時出招
    const { clock, action } = C, { readyAt } = C.life;
    if (clock < readyAt || move === 'slash' && action.spent) { wait = { move, until:max(clock + HOLD.keep, readyAt + HOLD.after, action.restAt + HOLD.after) }; return; }
    const r = C.fight.strike(move);
    if (r.ok) { wait = null; return; }
    if (r.reason === 'busy') { if (!wait || wait.move !== move) wait = { move, until:clock + HOLD.keep }; return; }
    wait = null; refuse(r.reason, move);
  }
  // 未拔劍也可閃避，但只限可以戰鬥的地方
  function dodge() {
    if (!C.fight || !C.afoot || C.falling || !C.on && !C.life.inField()) return false;
    const r = C.fight.dodge(C.going.x, C.going.z); if (!r.ok) refuse(r.reason); return true;
  }
  return {
    strike, dodge, clear() { wait = null; },
    // 閃避後按着不放便一直奔跑
    get running() { return held !== null; }, release(code) { if (!code || code === held) held = null; },
    // 每幀：記住的招式過期便放棄，否則再試
    tick() { if (wait) { if (C.clock > wait.until) wait = null; else strike(wait.move); } },
    // 按鍵。傳回 true 表示已處理。滑鼠右鍵由 main.js 以 'Mouse2' 交入
    press(code, again) {
      if (!C.afoot || C.paused() || C.falling) return false;
      if (code === 'KeyR') { if (!again) C.life.toggle(); return true; }
      if (code === 'Space' || code === 'Mouse2') { if (again) return C.on || held !== null; const did = dodge(); if (did) held = code; return did; }
      if (code === 'Tab') return !again && (C.on || C.life.inField()) && C.action.lock();
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1], tech = TECHS[n - 1];
      if (tech && (C.on || C.life.inField())) { if (!again) strike(tech); return true; }
      return false;
    },
  };
}
