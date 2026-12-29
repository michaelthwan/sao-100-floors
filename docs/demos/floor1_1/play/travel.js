// 傳送石碑：走近便記下，之後在地圖上按一下就能傳送過去。記錄在 play.data('waymarks')，值為編號的陣列。
// 地圖上的記號由這裡加；石碑的模型見 travel-stones.js。AI 協作，human_reviewed: false。
import { STONES, buildStones } from './travel-stones.js?v=1';

const NEAR = 13, FADE = 420;
const CSS = `
#map .waymark { position:absolute; width:30px; height:30px; margin:-15px; padding:0; border:0; background:none; cursor:pointer; right:auto }
#map .waymark::before { content:''; position:absolute; left:8px; top:3px; width:14px; height:23px; clip-path:polygon(50% 0,100% 32%,50% 100%,0 32%); background:#5d6b73 }
#map .waymark { filter:drop-shadow(0 0 1px #fff) drop-shadow(0 0 1px #fff) drop-shadow(0 0 1px #fff) drop-shadow(0 1px 2px #0a3a4a) }
#map .waymark.open::before { background:linear-gradient(105deg,#c9fbff 45%,#1fb4cd 46%) }
#map .waymark.open:hover::before, #map .waymark:focus-visible::before { transform:scale(1.35) }
#map .waymark:focus-visible { outline:2px solid #0a5a70; border-radius:50% }
#map .waymark:not(.open) { cursor:default }
#map .waymark span { position:absolute; left:50%; top:27px; transform:translateX(-50%); padding:1px 6px; white-space:nowrap; font-size:13px; font-weight:600; color:#0d3d4c; background:#faf9f4ee; border-radius:4px; opacity:0; pointer-events:none }
#map .waymark:hover span, #map .waymark:focus-visible span { opacity:1 }
@media (pointer:coarse) { #map .waymark.open span { opacity:1; font-size:11px } }
#map-note { position:absolute; right:14px; top:54px; z-index:1; text-align:right; font-size:13px; color:#3d5966; pointer-events:none }
#warp { position:fixed; inset:0; pointer-events:none; opacity:0; background:radial-gradient(circle at 50% 62%,#f4ffff 0,#9deeff 26%,#2a8fb4 70%,#0b3b57 100%); transition:opacity ${FADE}ms ease-in }
#warp.on { opacity:1 } @media (prefers-reduced-motion:reduce) { #warp { background:#0b3b57 } }`;
const make = (tag, name) => { const e = document.createElement(tag); if (name) e.className = name; return e; };
const wait = ms => new Promise(done => setTimeout(done, ms));

// view：place、look、walk、free（現在可否傳送，不可時傳回原因）
export function createTravel(kit, view) {
  const { play } = kit, map = document.getElementById('map'), dialog = document.getElementById('plan'), draw = buildStones(kit), marks = new Map();
  let open = new Set(['plaza']), busy = false, wasNear = null;
  const style = make('style'); style.textContent = CSS; document.head.append(style);
  const flash = make('div'); flash.id = 'warp'; document.body.append(flash);
  const note = make('div'); note.id = 'map-note'; dialog.append(note);
  function load() { const kept = play.data('waymarks'); open = new Set(['plaza', ...(Array.isArray(kept) ? kept : [])]); show(); }
  function show() {
    for (const s of STONES) { const b = marks.get(s.id), on = open.has(s.id); b.classList.toggle('open', on); b.querySelector('span').textContent = on ? '傳送到' + s.name : s.name + '　未到過'; b.setAttribute('aria-disabled', String(!on)); }
    note.textContent = `傳送石碑 ${open.size}／${STONES.length}　走近石碑便會記下`;
  }
  for (const s of STONES) {
    const b = make('button', 'waymark'); b.type = 'button'; b.append(make('span'));
    Object.assign(b.style, { left:(s.stone[0] + 1800) / 36 + '%', top:(s.stone[1] + 1960) / 38.7 + '%' });
    b.onclick = e => { e.stopPropagation(); open.has(s.id) ? go(s.id) : play.notice(`還沒有到過${s.name}的石碑`); };
    marks.set(s.id, b); map.append(b);
  }
  async function go(id) {
    const s = STONES.find(o => o.id === id); if (!s || !open.has(id) || busy) return false;
    const why = view.free(); if (why) { dialog.close(); play.notice(why); return false; }
    busy = true; dialog.close(); play.open('warp'); flash.classList.add('on');
    kit.combat.sound.play('perfect');
    await wait(FADE + 40);
    const [x, z] = s.arrive, [u, v] = s.stone;
    view.place(x, kit.height(x, z), z); view.look(Math.atan2(u - x, v - z), -.12); view.walk();
    await wait(260);
    flash.classList.remove('on'); busy = false; if (play.panel === 'warp') play.close();
    play.notice(s.name); play.emit('warp', { id });
    return true;
  }
  play.on('reset', load); load();
  return {
    STONES, go, has:id => open.has(id),
    update(now, walking) {
      const p = kit.hero;
      draw(kit.camera.position, !kit.inside && walking !== null, now);
      if (!walking) return;
      const s = STONES.find(o => Math.hypot(o.stone[0] - p.x, o.stone[1] - p.z) < NEAR);
      if (s && s !== wasNear && !open.has(s.id)) { open.add(s.id); play.setData('waymarks', [...open]); show(); play.notice(`記下傳送石碑：${s.name}。打開地圖即可傳送`); kit.combat.sound.play('perfect'); play.emit('waymark', { id:s.id }); }
      wasNear = s ?? null;
    },
  };
}
