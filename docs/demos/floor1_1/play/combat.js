// 玩家的戰鬥：把規則、輸入、動作、生死、手感和畫面接在一起，並交出 main.js 使用的介面。各部分：
//   combat-rules.js 規則　combat-data.js 數字　combat-input.js 按鍵和記住的招式　combat-action.js 出招和閃避
//   combat-life.js 拔劍、收劍、倒下、獎勵　combat-feel.js 頓幀和震動　combat-fx.js 刀光　combat-hud.js 介面　combat-sound.js 音效
// 只讀 kit.hero 的腳底和朝向，不讀鏡頭位置。AI 協作，human_reviewed: false。
import { createFight } from './combat-rules.js?v=25';
import { createSounds } from './combat-sound.js?v=2';
import { createBodies } from './bodies.js?v=23';
import { createImpact } from './combat-feel.js?v=20';
import { createFx } from './combat-fx.js?v=5';
import { createHud } from './combat-hud.js?v=20';
import { createInput } from './combat-input.js?v=20';
import { createAction } from './combat-action.js?v=24';
import { PERFECT, TECHS } from './combat-data.js?v=23';
import { createLife } from './combat-life.js?v=23';

export function createCombat({ kit, play, ui, stats, fall }) {
  const { hero, terrain } = kit, touch = matchMedia('(pointer:coarse)').matches, dialog = document.getElementById('plan');
  // 各部分共用的狀態。on 為已拔劍，afoot 為步行中，aim 為鏡頭方向，going 為玩家想走的方向
  // 區域自管生命週期。走路前收齊，保留原物件讓命中去重、鎖定和碰撞共用。
  const foes = [], grounds = new WeakMap();
  function collect() {
    foes.length = 0;
    for (const area of Object.values(kit.areas)) {
      const list = area?.foes; if (!list) continue;
      for (const a of list) { foes.push(a); grounds.set(a, area.ground); }
    }
  }
  const C = { hero, lock:null, fight:null, on:false, falling:false, afoot:false, clock:0, aim:0, going:{ x:0, z:0 }, paused:() => !!play.panel || dialog.open, foes:() => foes, disengage:() => { for (const area of Object.values(kit.areas)) if (area?.foes) area.disengage ? area.disengage() : area.foes.forEach(a => a.foe.leave()); } };
  const sound = createSounds(kit), bodies = createBodies((x, z, a) => !a.rooted && (grounds.get(a)?.free(x, z, a.home?.[3]) ?? false));
  const impact = C.impact = createImpact(), hud = C.hud = createHud({ kit, ui }), fx = C.fx = createFx({ kit });
  const input = C.input = createInput(C), action = C.action = createAction(C), life = C.life = createLife(C, { play, terrain, touch, fall, areas:kit.areas });
  // 看準的閃避：野獸慢下來一刻，玩家照常。main.js 的時間不變
  let slow = 0, praised = null; C.perfect = () => { if (praised === C.fight.roll) return; praised = C.fight.roll; slow = PERFECT.long; C.fight.ward(PERFECT.long + PERFECT.soon - PERFECT.long * PERFECT.rate + .04); hud.say('看準了'); fx.evade(); sound.play('perfect'); };
  let still = 0; const free = { x:0, z:0, free:true, turn:0 };

  // ---- 規則的事件，分派給各部分
  const events = {
    swing(e) { const w = action.swing(e); fx.swing(w, e.move, e.link); sound.play(e.move === 'slash' ? ['swing', 'swing2', 'swing3', 'swing4'][e.link] ?? 'swing' : e.move === 'arc' ? 'swing4' : 'slant'); if (e.move === 'leap') sound.play('dodge'); },
    dodge(e) { input.clear(); action.dodge(e); sound.play('dodge'); },
    hit(e) { const heavy = e.move !== 'slash' && e.last, step = e.move === 'slash' ? e.link : 2; impact.hit(heavy, e.kill, step); fx.hit(e); kit.follow.kick(fx.along, impact.weight); hud.hit(e, heavy, step); sound.play(heavy || step === 3 ? 'heavy' : 'hit'); if (e.kill) sound.play('kill'); },
    evade(e) { if (e.t < PERFECT.late) C.perfect(); else if (!slow) hud.say('閃開了'); },
    hurt(e) { impact.hurt(); sound.play('hurt'); hud.hurt(); life.hurt(e); },
    down() { life.down(); }, level(e) { life.level(e.level); }, save() { life.save(); },
  };
  stats.then(data => {
    C.fight = kit.fight = createFight({ stats:data, training:kit.training, saved:play.data('combat'), weapon:life.owned()[0] ?? 'iron_sword', on:(name, e) => { events[name]?.(e); kit.training?.record(name, e); } }); life.choose(); hud.bind(C.fight); life.collect();
  }).catch(error => console.error('[combat]', error));

  const api = {
    get armed() { return C.on; }, sound, bodies, get falling() { return C.falling; }, get fight() { return C.fight; }, inField:life.inField, view:fx, hud, feel:impact.feel, action, strike:input.strike, dodge:input.dodge, toggle:life.toggle, leave:() => life.sheathe(true),
    get lock() { return C.lock; }, press:input.press, release:input.release,
    // 閃避後按着不放：繼續奔跑
    get running() { return input.running && C.afoot; },
    // 代替 walk.step，另外擋住野豬
    step:(walk, eye, dx, dz, dt) => bodies.step(walk, eye, dx, dz, dt, C.foes()),
    // 每幀，在 walk.step 之前。move 為玩家想走的方向（世界座標），yaw 為鏡頭方向
    // 傳回 { free, dt }：free 為 false 時不接受走路，dt 為身體動作的時間，頓幀時為 0
    update(dt, walking, move, yaw) {
      collect(); if (C.lock && (!walking || !C.on && !life.inField())) C.lock = null;
      if (C.afoot && !walking && C.on && !C.falling) life.sheathe(true);
      C.afoot = walking; C.clock += dt; C.aim = yaw; C.going.x = move.x; C.going.z = move.z;
      const stop = C.paused(); impact.tick(dt); if (!stop) slow = Math.max(0, slow - dt); kit.slow = slow ? PERFECT.rate : 1; still = stop || impact.frozen ? 0 : dt; kit.hold = stop && !C.falling || impact.frozen;
      life.slip(dt); free.turn = stop || C.falling || !walking ? 0 : action.follow(dt);
      const { fight } = C; if (!fight) { free.free = true; free.dt = dt; return free; }
      if (walking && !stop) { life.roam(); input.tick(); }
      kit.follow.battle(C.on && walking, C.on ? action.target : null);
      const s = fight.tick(still, hero, walking ? C.foes() : []);
      if (s.x || s.z) hero.push(s.x, s.z);
      action.tick();
      free.free = s.free && !C.falling; free.dt = impact.frozen ? 0 : dt;
      return free;
    },
    // 每幀，在身體和鏡頭就位之後。傳回鏡頭的震動
    after(dt, camera, walking) {
      if (C.fight) {
        fx.update(still, camera, C.fight, C.paused() ? 0 : dt);
        hud.update(dt, camera, { on:C.on && walking, walking, field:walking && !!life.owned().length && life.inField(), paused:C.paused(), lock:C.lock, foes:C.foes(), falling:C.falling });
      }
      return impact.shake(dt, C.paused());
    },
  };
  hud.act({ slash:() => input.strike('slash'), ...Object.fromEntries(TECHS.map(id => [id, () => input.strike(id)])), dodge:input.dodge, draw:() => { if (C.afoot && !C.paused()) { if (C.on) life.toggle(); else input.strike('slash'); } } });
  return api;
}
