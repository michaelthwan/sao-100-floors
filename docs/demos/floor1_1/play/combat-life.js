// 戰鬥的開始和結束：拔劍、收劍、受傷、倒下、醒來、獎勵、存檔和提示。AI 協作，human_reviewed: false。
import { QUIET, WEAPONS, MOVES, TECHS, PLAYS, HOLD, SLIDE, AIM } from './combat-data.js?v=23';

const { sin, cos, exp, hypot } = Math;
// C 為 combat.js 的共用狀態。fall(醒來時執行) 由 journey.js 送玩家回廣場
export function createLife(C, { play, terrain, touch, fall, areas }) {
  const { hero } = C;
  let readyAt = 0, busyAt = 0, hint = '', told = false, slide = 0, hunted = false, mendAt = 0; const MEND = { wait:5, share:.02 };
  const HEARTH = { x:468, z:-1143, r:13, wait:1.5, share:.12 }; let warm = false;   // 迷宮休息室的營火：坐一會便回滿
  // 只可在西北草原和樹林拔劍，霍倫卡村內除外
  const V = terrain.VILLAGE, inField = (x = hero.x, z = hero.z) => terrain.wild(x, z) && hypot(x - V.x, z - V.z) > V.r + 16 || Object.values(areas).some(area => area?.inBattle?.(x, z, hero.y));
  const owned = () => Object.keys(WEAPONS).filter(id => play.count(id) > 0);
  const save = () => play.setData('combat', C.fight.save());
  function choose() { const have = owned(); if (C.fight && have.length && !have.includes(C.fight.weapon)) C.fight.equip(have.at(-1)); }

  // ---- 拔劍和收劍
  function draw() {
    if (!C.fight || C.falling) return;
    if (!owned().length) { play.notice('你身上沒有劍'); return; }
    if (!inField()) { play.notice('這裡不能拔劍。到西北門外的草原才可以戰鬥'); return; }
    choose(); C.on = told = true; busyAt = C.clock; hush(); readyAt = C.clock + HOLD.draw; C.action.unlink(); hero.play('draw', PLAYS.draw);
  }
  // 拔劍後收起「這裡可以戰鬥」的提示
  const hush = () => { const n = document.getElementById('notice'); if (hint && n?.textContent === hint) n.classList.remove('on'); };
  // 未拔劍便出招：劍即時在手，不播拔劍的動作。不可戰鬥的地方不作聲，因為按一下畫面也會來到這裡
  function ready() {
    if (C.on) return true; if (!C.fight || C.falling || !inField() || !owned().length) return false;
    choose(); C.on = told = true; busyAt = readyAt = C.clock; hush(); C.action.unlink(); hero.hold(true); return true;
  }
  // 收劍不會令野豬罷手，牠追得太遠才回家。quick 為飛行和瞬移：真正脫離戰鬥，不播動作
  function sheathe(quick) {
    if (C.falling) return;
    if (quick || C.fight?.state !== 'ready') C.fight?.disengage(); if (quick) C.disengage(); C.input.clear(); C.action.clear(); C.impact.clear(); hero.face(null); C.fx.rest();
    C.lock = null; if (!C.on) return;
    C.on = false; if (quick) { hero.stop(); hero.hold(false); } else hero.play('sheath', PLAYS.sheath);
  }
  function toggle() { if (C.on) { if (C.fight.state === 'ready') sheathe(); } else draw(); }

  // ---- 受傷和倒下
  // 輕擊：沒有別的動作時才退縮一下
  function hurt(e) { if (e.light) { if (C.on && !hero.doing) hero.play('flinch', { ...PLAYS.flinch }); return; } C.input.clear(); C.action.halt(); if (e.hp > 0) { if (!C.on) hero.hold(false); hero.play('hurt', { ...PLAYS.hurt, way:e.push }); } }
  // 倒下：立刻記下滿血的存檔，再由 journey 送回廣場
  function down() {
    save(); C.falling = true; C.input.clear(); C.action.halt(); C.impact.clear(); C.disengage(); hero.play('fall', { during:() => C.falling }); C.fx.rest(); slide = SLIDE.far;
    // 面向撞來的野豬，向後倒
    let near = 4, by = null; for (const a of C.foes()) { const d = hypot(a.x - hero.x, a.z - hero.z); if (a.foe.state !== 'dead' && d < near) { near = d; by = a; } }
    hero.face(by && { x:by.x, z:by.z }, AIM.fall);
    fall(() => { C.falling = false; C.on = false; hero.stop(); hero.face(null); hero.hold(false); C.fight.revive(); hero.play('wake', PLAYS.wake); });
  }

  // ---- 獎勵和其他事件
  play.on('kill', ({ kind }) => {
    const got = C.fight?.reward(kind); if (!got) return;
    play.pay(got.col); const item = play.ITEMS[got.item] && play.add(got.item) ? play.ITEMS[got.item].name : '';
    C.hud.gain([`+${got.xp} 經驗`, `+${got.col} 珂爾`, item].filter(Boolean).join('　'));
  });
  // 任務欠下的經驗。戰鬥資料未載入時先記在存檔，載入後再加
  function collect() { const n = play.data('xp') ?? 0; if (!C.fight || !n) return; play.setData('xp', 0); C.fight.gain(n); }
  play.on('xp', collect);
  play.on('bag', ({ id, n }) => { if (!WEAPONS[id] || !C.fight) return; if (n > 0) { if (id === 'anneal_blade' || !C.fight.weapon) C.fight.equip(id); } else if (C.on && !owned().length) sheathe(); choose(); });
  // 只有畫面：在背包喝下飲品、對話中交出物品。正在做別的動作時不播，不影響規則和走路
  play.on('bag', ({ id, n }) => {
    if (n > 0 || !C.afoot || C.falling || hero.doing) return;
    if (play.panel === 'bag' && (id === 'potion' || id === 'milk')) hero.play('drink', PLAYS.drink); else if (play.panel === 'talk') hero.play('give', PLAYS.give);
  });
  play.on('slept', () => C.fight?.heal(9999));
  play.on('talk', () => { if (C.on) sheathe(); });
  play.on('reset', () => { if (!C.fight) return; sheathe(true); C.fight.load(undefined); });
  // 戰鬥途中離開頁面也保留 HP
  addEventListener('pagehide', () => { if (C.fight && (C.on || play.data('combat'))) save(); });

  return {
    collect, draw, ready, sheathe, toggle, hurt, down, save, choose, inField, owned, get readyAt() { return readyAt; },
    level(n) { const fresh = TECHS.find(id => MOVES[id].level === n); play.notice(`升到等級 ${n}，HP 已回滿` + (fresh ? `。學會${MOVES[fresh].name}，按 ${MOVES[fresh].key}` : '')); },
    // 每幀：倒下時向後滑；走進和離開草原
    slip(dt) { if (C.falling && slide > .01) { const k = slide * (1 - exp(-SLIDE.rate * dt)); slide -= k; hero.push(sin(hero.yaw) * k, cos(hero.yaw) * k); } },
    roam() {
      const field = inField();
      const chased = C.foes().some(a => !['idle', 'dead', 'back'].includes(a.foe.state)); if (chased || C.fight.state !== 'ready') busyAt = C.clock;
      // 沒有敵人追趕滿 5 秒後，傷口慢慢癒合：每秒 2%
      const near = hypot(hero.x - HEARTH.x, hero.z - HEARTH.z) < HEARTH.r, rest = near ? HEARTH : MEND;
      if (near && !warm && C.fight.hp < C.fight.hpMax) play.notice('營火旁很安全。歇一會，生命恢復得很快');
      warm = near;
      if (C.clock - busyAt > rest.wait && C.clock > mendAt && C.fight.hp < C.fight.hpMax) { mendAt = C.clock + 1; C.fight.heal(Math.ceil(C.fight.hpMax * rest.share)); }
      // 有敵人主動撲來時自動拔劍，每次交手一次。之後按 R 收起也不再拔出
      if (chased && !hunted && !C.on && field && !hero.doing && owned().length) draw(); hunted = chased;
      if (C.on && field && C.clock - busyAt > QUIET) sheathe();
      if (C.on && !field) { sheathe(); play.notice('離開戰鬥區域，劍已收好'); }
      if (!C.on && field && !told && owned().length) { told = true; play.notice(hint = touch ? '這裡可以戰鬥。按右下的劍出招' : '這裡可以戰鬥。按左鍵出招'); }
    },
  };
}
