// 守層房的首領戰：進場、四條血、召來斧兵、最後一條血換刀，以及地上的預警圈和畫面上方的血條。
// 打法在 foe-kobold-mind.js 的 LORD，骨架在 foe-kobold-rig.js。AI 協作，human_reviewed: false。
import * as THREE from 'three';
import { FOES } from '../play/combat-data.js?v=20';
import { bindFoes } from './beasts-fight.js?v=20';
import { BLADE } from './foe-mind.js?v=9';
import { ROOMS } from './maze-plan.js?v=2';

const { min, max, hypot, ceil, PI, sin } = Math, HALL = ROOMS.find(r => r.id === 'throne');
const HOME = [-7, -102], SIDES = [[-25, -84], [11, -84], [-25, -104], [11, -104]];   // 領主的位置；斧兵由柱後出來
const CSS = `
#lord { position:fixed; left:50%; top:max(66px,calc(env(safe-area-inset-top) + 60px)); width:min(620px,78vw); transform:translateX(-50%); color:#fff; font:600 14px/1.3 "Segoe UI","Microsoft JhengHei",system-ui,sans-serif; text-shadow:0 1px 2px #06121ccc,0 0 7px #06121c99; pointer-events:none; opacity:0; visibility:hidden; transition:opacity .5s,visibility 0s .5s }
#lord.on { opacity:1; visibility:visible; transition:opacity .5s }
#lord p { display:flex; justify-content:space-between; margin:0 2px 6px } #lord b { font-size:17px; letter-spacing:.08em } #lord span { opacity:.9 }
#lord .row { display:grid; grid-template-columns:repeat(4,1fr); gap:5px } #lord .row div { position:relative; height:9px; overflow:hidden; border-radius:2px; background:#1a0b0a9e; box-shadow:0 0 0 1px #ffffff4d }
#lord i { position:absolute; inset:0; transform-origin:0 0; background:#ffe2c2 } #lord i + i { background:linear-gradient(#ff8a5c,#d9402e) } #lord .row div:first-child i + i { background:linear-gradient(#ffd070,#f08a28) }
#won { position:fixed; inset:0; display:grid; place-content:center; text-align:center; color:#fff; font:700 clamp(30px,6vw,68px)/1.25 "Segoe UI","Microsoft JhengHei",system-ui,sans-serif; letter-spacing:.12em; text-shadow:0 2px 18px #3a78c8,0 1px 3px #06121c; pointer-events:none; opacity:0; transition:opacity .8s } #won.on { opacity:1 } #won small { display:block; margin-top:.5em; font-size:.34em; font-weight:600; letter-spacing:.06em }
body.arriving #lord { visibility:hidden } @media (prefers-reduced-motion:reduce) { #lord, #won { transition:none } }`;

export function throne(kit, group, ground, inner, random, chance, [CX, CZ]) {
  const troops = [], foes = [], y = HALL.y, state = { asked:false, bars:4, won:0, started:false, armed:false }; let lord = null, adds = [], pack = null, ui = null, lag = 1, words = '';
  // 地上的預警：圓或扇形，由內向外填滿時便出招
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2), new THREE.ShaderMaterial({ transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-8, uniforms:{ uHow:{ value:new THREE.Vector4() }, uLean:{ value:new THREE.Vector2() } },
    vertexShader:'varying vec2 at;void main(){at=vec2(position.x,position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec4 uHow;uniform vec2 uLean;varying vec2 at;void main(){float r=length(at),a=abs(atan(at.x,at.y)),e;if(uHow.w>0.){r=at.y;float d=min(at.x+uHow.w-uLean.x*r,uHow.w+uLean.y*r-at.x);if(r<0.||d<0.)discard;e=smoothstep(.95,.985,r)+smoothstep(.04,.0,d);}else{if(r>1.||a>uHow.x)discard;e=smoothstep(.95,.985,r)+smoothstep(.05,.0,(uHow.x-a)*r)*step(uHow.x,3.);}float f=smoothstep(uHow.y+.01,uHow.y-.01,r);gl_FragColor=vec4(mix(vec3(.9,.16,.06),vec3(1.,.62,.3),e),(.13+.17*f+.55*min(1.,e))*uHow.z);}' }));
  pad.name = 'lord-warning'; pad.renderOrder = 3; pad.visible = false; pad.frustumCulled = false; group.add(pad);

  function screen() {
    const style = document.createElement('style'), bar = document.createElement('div'), won = document.createElement('div'); style.textContent = CSS; document.head.append(style);
    bar.id = 'lord'; bar.innerHTML = `<p><b>${FOES.lord.name}</b><span></span></p><div class="row">${'<div><i></i><i></i></div>'.repeat(4)}</div>`; won.id = 'won'; won.setAttribute('role', 'status'); document.body.append(bar, won);
    ui = { bar, won, say:bar.querySelector('span'), cells:[...bar.querySelectorAll('.row div')].map(d => d.children) };
  }
  async function load() {
    try {
      const { kobolds } = await import('./foe-kobold.js?v=4'), at = ([x, z], yaw = 0) => [x + CX, z + CZ, 1.2, true, yaw];
      const [big, small] = await Promise.all([kobolds('lord', [at(HOME)], group, ground, inner, random), kobolds('trooper', SIDES.map(p => at(p)), group, ground, inner, random)]);
      await kit.warm?.(group)?.catch?.(() => {});
      [lord] = big.animals; adds = small.animals; const all = [lord, ...adds]; all.forEach(a => { a.others = all; }); pack = bindFoes(inner, all, ground, chance);
      adds.forEach(a => { a.summon = true; }); vanish(true); troops.push(big, small); foes.push(...all); lord.phase = 1; screen();
      kit.play?.on('reset', () => { state.won = 0; settle(); });
    } catch (error) { console.warn('[maze] 沒有領主', error); }
  }
  // 斧兵退場。now 為 true 時不播碎片
  function vanish(now) { for (const a of adds) if (a.foe.state !== 'dead' || now) { a.foe.state = 'dead'; a.foe.t = now ? 9 : 0; a.foe.order = null; a.foe.span = null; a.foe.look.burst = now ? 1 : 0; a.burst = now; } }
  function settle() { vanish(true); lord.phase = 1; state.bars = 4; state.started = state.armed = false; lag = 1; if (lord.foe.state !== 'dead') lord.foe.wake(CX + HOME[0], CZ + HOME[1], y); lord.yaw = lord.aim = 0; }
  function summon(list) { for (const i of list) { const a = adds[i], [x, z] = SIDES[i]; if (a.foe.state !== 'dead') continue; a.burst = false; a.foe.wake(CX + x, CZ + z, y); a.foe.call(.6 + i * .3); } }
  const say = (text, long = 3) => { words = text; ui.say.textContent = text; state.said = long; };

  return {
    foes, troops, get pack() { return pack; }, get ready() { return !!lord; }, get lord() { return lord; }, state,
    ask() { if (!state.asked) { state.asked = true; load(); } },
    // 在各隻的 think 之前。hero 為 { x, z }，held 表示正在看對話或背包
    // gone 表示已打倒牠、還沒回報。這時重新載入也不再出現
    update(dt, hero, held, gone) {
      if (!lord) return; const f = lord.foe; if (gone && f.state !== 'dead' && !state.started) { f.state = 'dead'; f.t = 9; f.order = f.span = null; f.look.burst = 1; lord.burst = true; }
      const u = hero.x - CX, v = hero.z - CZ, inside = hero.y > y - 1 && u > HALL.x0 && u < HALL.x1 && v > HALL.z0 && v < HALL.z1 - 1.5, down = kit.fight?.state === 'down' || kit.fight?.hp <= 0;
      if (f.state === 'dead') {
        if (state.started) { state.started = false; state.won = 6; vanish(false); ui.won.innerHTML = '守層房，突破<small>往第二層的路，打開了</small>'; }
      } else {
        if (state.started && (!inside && v > HALL.z1 - 1 || f.state === 'back' || f.state === 'idle')) settle();
        // 由門口走進來、走近或先動手才開戰，免得在廳內讀檔便捱打
        if (!inside || hypot(hero.x - lord.x, hero.z - lord.z) < 9 || f.state !== 'idle') state.armed = true;
        if (!state.started && state.armed && inside && !held && !down && v < HALL.z1 - 6 && kit.combat?.falling !== true) { state.started = true; f.call(); f.roar(); say('', 0); kit.play?.emit('beast', { name:'roar', x:lord.x, y:lord.y, z:lord.z, yaw:lord.yaw, size:1.95, power:1 }); }
        if (state.started) {
          const n = max(1, ceil(f.hp / f.max * 4 - 1e-6));
          if (n < state.bars) {
            state.bars = n; f.roar(); kit.play?.emit('beast', { name:'roar', x:lord.x, y:lord.y, z:lord.z, yaw:lord.yaw, size:1.95, power:1 });
            if (n > 1) { summon(n === 3 ? [0, 1] : [0, 1, 2]); say('斧兵從柱後出來了', 4); } else { vanish(false); lord.phase = 2; say('牠丟掉了斧和盾', 5); }
          }
        }
      }
      // 預警圈
      const W = f.span, w = W?.swing, arc = w?.trace, cut = w?.cut;
      pad.visible = !!(state.started && w && !(f.state === 'charge' && f.spent) && (f.state === 'warn' || f.state === 'charge' && f.t < (arc?.end ?? cut?.at(-3) ?? w.at)));
      if (pad.visible) {
        // 橫掃時只保留兵器還沒掃過的扇形。迴旋斬的角度不中途折回。
        const r = cut ? Math.max(...cut.filter((_, i) => i % 3 === 2)) : w.far * lord.size, t = f.state === 'warn' ? f.t : W.warn + f.t, fill = min(1, t / (W.warn + (arc?.start ?? cut?.[0] ?? w.at)));
        const from = arc ? arc.angle(t - W.warn) : -w.wide, to = arc?.to ?? w.wide, wide = Math.abs(to - from) / 2;
        // 畫在踏步之後真正出手的位置。踏步起步約慢 0.065 秒，貼近玩家便停
        const go = max(0, min((W.dash ?? 0) * (w.at - max(.065, t - W.warn)), Math.hypot(hero.x - lord.x, hero.z - lord.z) - 1.15 * lord.size));
        pad.position.set(lord.x + Math.sin(lord.yaw) * go, y + .05, lord.z + Math.cos(lord.yaw) * go); pad.rotation.y = lord.yaw + (from + to) / 2; pad.scale.set(r, 1, r);
        pad.material.uniforms.uHow.value.set(wide >= PI ? 9 : wide, fill, min(1, t * 5), cut ? BLADE / r : 0);
        if (cut) pad.material.uniforms.uLean.value.set(min(0, cut[1]), cut.at(-2));
      }
      // 血條
      const k = f.state === 'dead' ? 0 : f.hp / f.max, show = state.started; ui.bar.classList.toggle('on', show); lag = lag > k ? max(k, lag - dt * .12) : k;
      if (show) ui.cells.forEach(([a, b], i) => { const cut = q => min(1, max(0, q * 4 - i)); a.style.transform = `scaleX(${cut(lag).toFixed(3)})`; b.style.transform = `scaleX(${cut(k).toFixed(3)})`; });
      if (state.said > 0 && (state.said -= dt) <= 0) ui.say.textContent = '';
      if (state.won > 0) { state.won -= dt; ui.won.classList.toggle('on', state.won > .8 && state.won < 5.2); }
    },
    leave() { if (lord && lord.foe.state !== 'dead') settle(); if (ui) { ui.bar.classList.remove('on'); ui.won.classList.remove('on'); } pad.visible = false; },
  };
}
