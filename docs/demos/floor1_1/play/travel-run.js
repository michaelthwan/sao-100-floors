// 城內外趕路。每次導航只追蹤當時的目標，不替玩家接任務或出手。
// AI 協作，human_reviewed: false。
import { roads, steer, detour } from './travel-road.js?v=5';

const { atan2, sin, cos, hypot, exp, min, max, abs } = Math;
const distance = (p, q) => hypot(p.x - q.x, p.z - q.z);
export function createRun(kit, eye) {
  const route = roads(kit.plan, kit), { play } = kit, pad = document.querySelector('#pad [data-key=KeyE]');
  const label = document.getElementById('cruise');
  let mode = '', stroll = false, path = [], goal = null, boost = 0, noProgress = 0, best = Infinity, check = 0, tries = 0, calm = 0, tidy = 0;   // tidy：剛打完，等收招後收劍才起跑，最多等幾秒
  const hunted = () => kit.combat.falling || !!kit.areas.beasts?.engaged || !!kit.areas.labyrinth?.engaged;
  const fighting = () => kit.combat.armed || hunted();
  function target() {
    const quests = kit.areas.quests?.quests, id = quests?.tracked();
    // aim 重用同一個物件，不能讓它改掉正在跑的終點
    const t = id && quests.aim(id, eye);
    return t ? { ...t } : null;
  }
  // 進屋時記下走過的路，出門便沿原路走。迷宮不記
  let crumbs = [], porch = [];   // porch 為門外最後約 5 公尺
  function remember() {
    const here = { x:eye.x, z:eye.z }, name = kit.rooms?.at(eye), room = name && name !== '迷宮塔第一層';
    if (!room) { crumbs.length = 0; if (!porch.length || distance(porch.at(-1), here) > .8) { if (porch.length && distance(porch.at(-1), here) > 6) porch.length = 0; porch.push(here); if (porch.length > 7) porch.shift(); } return; }
    const back = crumbs.findIndex(c => distance(c, here) < .8);
    if (back >= 0) crumbs.length = back + 1; else if (crumbs.length < 200) crumbs.push(here);
  }
  function plot() {
    if (!crumbs.length || !porch.length || distance(eye, goal) < 9) return route(eye, goal);
    return [...crumbs.slice(0, -1).reverse(), ...porch.toReversed(), ...route(porch[0], goal)];
  }
  function display() {
    pad.setAttribute('aria-pressed', String(!!mode));
    label.hidden = !mode;
    label.textContent = mode === 'road' ? '沿路前往　' + goal.text : '自動奔跑';
  }
  function stop(reason) {
    if (!mode) return;
    mode = ''; path = []; goal = null; display();
    if (reason) play.notice(reason);
  }
  function start(want) {
    if (mode) { stop(); return; }
    if (hunted()) { play.notice('戰鬥結束後才能自動跑'); return; }
    if (kit.combat.armed) kit.combat.toggle();   // 沒有敵人追趕：收劍便起跑
    tidy = kit.combat.armed ? 4 : 0;
    if (want === 'road') {
      goal = target();
      if (!goal) { play.notice('目前沒有追蹤的任務'); return; }
      path = plot();
      // 路很遠而目的地附近有到過的石碑：提醒可以傳送
      const away = distance(eye, goal), stone = away > 320 && (kit.travel?.STONES ?? []).filter(s => kit.travel.has(s.id)).map(s => [Math.hypot(s.arrive[0] - goal.x, s.arrive[1] - goal.z), s]).sort((a, b) => a[0] - b[0])[0];
      if (stone && stone[0] < away * .45) play.notice(`路很遠。按 M 開地圖，可傳送到${stone[1].name}`);
    }
    best = Infinity; noProgress = check = tries = calm = 0; mode = want; display();
  }
  function key(code, repeat) {
    if (repeat) return true;
    if (mode) { stop(); return false; }
    if (code === 'KeyG' || code === 'KeyT') { start(code === 'KeyT' ? 'road' : 'run'); return true; }
    if (code === 'KeyC' && !fighting()) {
      stroll = !stroll; play.notice(stroll ? '慢走　再按 C 恢復跑步' : '跑步'); return true;
    }
    return false;
  }
  // 先改方向，再讓 main 的加減速及 walk 的碰撞接手
  function guide(dt, move, yaw) {
    if (mode && tidy > 0) {
      if (kit.combat.armed && !hunted()) { tidy -= dt; kit.combat.toggle(); move.set(0, 0, 0); return yaw; }
      tidy = 0;
    }
    if (mode && fighting()) stop(mode === 'road' ? '遇到敵人，先停下。打完再按 T 繼續趕路' : '遇到敵人，先停下。打完再按 G 繼續跑');
    if (!mode) return yaw;
    if (!goal) { move.set(0, 0, -1); return yaw; }
    if (kit.walk.vault) { move.set(0, 0, -1); return yaw; }
    check -= dt;
    if (check <= 0) {
      check = .35;
      const t = target();
      // 目標是會走動的怪物時跟著牠
      if (t?.on && t.id === goal.id) Object.assign(goal, t);
      else if (!t || t.id !== goal.id || distance(t, goal) > 3) { stop('任務目標已變更'); return yaw; }
    }
    while (path.length > 1 && distance(eye, path[0]) < (path[0].tight ? .7 : 1.65)) { path.shift(); best = Infinity; }
    const next = path[0], d = distance(eye, next);
    if (next === goal && d < (goal.on ? 4 : 2.3)) { stop(); return yaw; }
    if (best - d > (goal.soft ? .08 : .24)) { best = d; noProgress = 0; } else noProgress += dt;
    const dir = steer(kit, eye, next);
    if (!dir || noProgress > 1.15) {
      const way = tries++ < 3 ? detour(kit, eye, path) : null;
      if (!way) { stop('前方受阻，請改用手動移動'); return yaw; }
      path.splice(0, way.skip, ...way.turns); best = Infinity; noProgress = 0; return yaw;
    }
    if (tries && (calm += dt) > 6) tries = calm = 0;
    const want = atan2(-dir.x, -dir.z), diff = atan2(sin(want - yaw), cos(want - yaw));
    yaw += diff * (1 - exp(-6 * dt));
    // 鏡頭追上時仍沿路走，轉大彎與抵達前減速
    const k = min(1, next === goal ? max(.24, (d - 1.8) / 4) : 1, max(.25, 1 - abs(diff) * .36));
    move.set((dir.x * cos(yaw) - dir.z * sin(yaw)) * k, 0, (dir.x * sin(yaw) + dir.z * cos(yaw)) * k);
    return yaw;
  }
  function pace(dt, fast, moving) {
    remember();
    const fight = fighting();
    boost = !moving || fight || !(fast || mode) ? 0 : min(1, boost + dt / .55);
    // 怕嚇著的花：自動前往時最後一段慢走
    if (mode && goal?.soft && distance(eye, goal) < 8) return 1.6;
    return fight ? fast ? 8.4 : 4.6 : fast || mode ? 6.5 + 4.3 * boost * boost * (3 - 2 * boost) : stroll ? 1.6 : 6.5;
  }
  return { start, key, stop, guide, pace, target, fighting, get active() { return !!mode; } };
}
