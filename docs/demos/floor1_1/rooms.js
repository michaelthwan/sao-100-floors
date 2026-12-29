// 室內。各區在 build 的結果加上 rooms（鎮座標）：
//   { name, x, z, w, d, turn, y0, y1, lights:[{ x, y, z, color, power, distance }], hide:['houses'] }
// 顯示和燈光按鏡頭的位置決定，不按玩家：看到甚麼由鏡頭而定。鏡頭在範圍內時 kit.inside 為名稱，hidden 為要隱藏的區，由 main.js 決定實際顯示。最近的室內可用三盞真實燈光。
import * as THREE from 'three';

export function createRooms(kit, scene) {
  const list = [], lights = [0, 1, 2].map(() => new THREE.PointLight('#ffb060', 0, 20, 1.6));
  scene.add(...lights);
  const local = (r, p) => {
    const dx = p.x - kit.TX - r.x, dz = p.z - kit.TZ - r.z, c = Math.cos(r.turn ?? 0), s = Math.sin(r.turn ?? 0);
    return [Math.abs(dx * c - dz * s) - r.w / 2, Math.abs(dx * s + dz * c) - r.d / 2];
  };
  return {
    list, hidden:[],
    // 某點在哪個房間。kit.inside 以鏡頭為準，主角進門時鏡頭可能仍在門外
    at(p) { for (const r of list) { const [u, v] = local(r, p); if (u < 0 && v < 0 && p.y > (r.y0 ?? 0) && p.y < r.y1) return r.name; } return null; },
    add(rooms) { list.push(...rooms); },
    // 回傳 hidden 是否改變
    update(camera) {
      const p = camera.position;
      let near = null, gap = 45;
      kit.inside = null;
      for (const r of list) {
        const [u, v] = local(r, p), away = Math.hypot(Math.max(u, 0), Math.max(v, 0));
        if (away < gap) { gap = away; near = r; }
        if (u < 0 && v < 0 && p.y > (r.y0 ?? 0) && p.y < r.y1) kit.inside = r.name;
      }
      lights.forEach((l, i) => {
        const on = near?.lights?.[i];
        l.intensity = on ? on.power * (1 - gap / 45) : 0;
        if (on) { l.position.set(kit.TX + on.x, on.y, kit.TZ + on.z); l.color.set(on.color ?? '#ffb060'); l.distance = on.distance ?? 20; }
      });
      const want = kit.inside ? near.hide ?? [] : [];
      if (want.join() === this.hidden.join()) return false;
      this.hidden = want;
      return true;
    },
  };
}
