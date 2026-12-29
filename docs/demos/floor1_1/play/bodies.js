// 玩家和野豬的身體互不穿過。野豬先讓開，讓不開才推玩家；玩家的位移一律交給 walk.step，所以不會被推進牆裡。
// 不用 Three.js 和 DOM。AI 協作，human_reviewed: false。
import { nearest } from './combat-rules.js?v=22';

const { hypot, sin, cos, min, max, ceil } = Math;
const THICK = .28, ME = .3;          // 野豬身體的半徑（乘體型）和玩家的半徑，公尺
const PIECE = .15;                   // 每次最多走多遠，快速閃避時也不會跳過野豬
const YIELD = 1.6, SLACK = .06;      // 野豬被推開的速度，公尺／秒；容許重疊多少，公尺
const WAYS = [0, .6, -.6, 1.2, -1.2, 1.57, -1.57];

// free(x, z, a) 為野豬可否站在該處
export function createBodies(free) {
  // 重疊多少和推開玩家的方向
  function press(a, x, z) {
    const [mx, mz] = nearest(a, x, z), dx = x - mx, dz = z - mz, d = hypot(dx, dz), deep = THICK * a.size + ME - d;
    if (deep <= 0) return null;
    // 正好在中線上時向身旁離開
    const s = sin(a.yaw), c = cos(a.yaw);
    let nx = d > .02 ? dx / d : c, nz = d > .02 ? dz / d : -s;
    if (a.foe.state === 'charge') { const side = (x - a.x) * c - (z - a.z) * s < 0 ? -1 : 1; nx = nx * .4 + c * side; nz = nz * .4 - s * side; const l = hypot(nx, nz) || 1; nx /= l; nz /= l; }   // 衝過來時擠向一旁，不會推着人走
    return { nx, nz, deep };
  }
  function give(a, nx, nz, far) {
    for (const t of WAYS) {
      const c = cos(t), s = sin(t), x = a.x - (nx * c - nz * s) * far, z = a.z - (nz * c + nx * s) * far;
      if (free(x, z, a)) { a.x = x; a.z = z; return true; }
    }
    return false;
  }
  return {
    // 代替 walk.step(eye, dx, dz, dt)。walk 為 { step }，foes 為野豬。傳回腳底高度
    step(walk, eye, dx, dz, dt, foes) {
      const close = [];
      for (const a of foes) if (a.foe.state !== 'dead' && hypot(a.x - eye.x, a.z - eye.z) < 3 + hypot(dx, dz) && Math.abs(a.y + 1.7 - eye.y) < 1.8) close.push(a);
      if (!close.length) return walk.step(eye, dx, dz, dt);
      const n = min(12, max(1, ceil(hypot(dx, dz) / PIECE))); let feet = 0;
      for (let i = 0; i < n; i++) {
        feet = walk.step(eye, dx / n, dz / n, dt / n); eye.y = feet + 1.7;
        for (const a of close) {
          let p = press(a, eye.x, eye.z); if (!p) continue;
          if (a.foe.state !== 'charge') { give(a, p.nx, p.nz, min(p.deep, YIELD * dt / n)); if (!(p = press(a, eye.x, eye.z))) continue; }
          feet = walk.step(eye, p.nx * p.deep, p.nz * p.deep, 0); eye.y = feet + 1.7;
          // 玩家背後是牆或圍欄：野豬停下並讓出位置，不會把人夾住
          if ((p = press(a, eye.x, eye.z)) && p.deep > SLACK) { a.foe.halt?.(); a.speed = 0; const [x, z] = nearest(a, eye.x, eye.z), l = hypot(eye.x - x, eye.z - z); give(a, l > .02 ? (eye.x - x) / l : p.nx, l > .02 ? (eye.z - z) / l : p.nz, p.deep); }
        }
      }
      return feet;
    },
    press,
  };
}
