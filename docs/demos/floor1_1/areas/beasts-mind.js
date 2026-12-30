// 野獸的行動。每隻腳著地後固定在世界座標，直到下次提起，所以不會滑步。
import { clamp, smooth } from './beasts-shapes.js?v=3';
import { applyLook } from './beasts-pose.js?v=2';
import { CAST, NEPENTS, HERBS } from '../play/cast.js?v=4';

const { hypot, sin, cos, atan2, PI, abs, min, max, floor } = Math;
const wrap = a => a - PI * 2 * floor((a + PI) / (PI * 2));
const TURNS = [0, .4, -.4, .8, -.8, 1.25, -1.25, 1.8, -1.8, 2.5, -2.5];

// 可走的地方：避開路、水、村、城和人物的位置。trees 為 [x, z, 半徑]，有資料時一併避開
export function createGround(kit) {
  const T = kit.terrain, keep = [...Object.values(CAST).filter(c => c.at).map(c => c.at), ...NEPENTS.filter(n => n.bloom).map(n => n.at), ...HERBS], grid = new Map();
  const key = (x, z) => floor(x / 8) * 4096 + floor(z / 8);
  return {
    block(x, z, r) { for (let i = floor((x - r - 1) / 8); i <= floor((x + r + 1) / 8); i++) for (let j = floor((z - r - 1) / 8); j <= floor((z + r + 1) / 8); j++) { const k = i * 4096 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(x, z, r); } },
    free(x, z, forest) {
      if (!T.wild(x, z) || hypot(x - T.VILLAGE.x, z - T.VILLAGE.z) < T.VILLAGE.r + 12 || hypot(x - kit.TX, z - kit.TZ) < kit.R + 62) return false;
      if (!forest && x < -768 && z > -45 && z < 225) return false;
      const near = grid.get(key(x, z));
      if (near) for (let i = 0; i < near.length; i += 3) if (hypot(x - near[i], z - near[i + 1]) < near[i + 2] + .95) return false;
      for (const p of keep) if (abs(x - p[0]) < 5 && abs(z - p[1]) < 5) return false;
      return T.road(x, z) > 7 && T.brook(x, z) > 7.5 && T.pond(x, z) > 1.22;
    },
  };
}

// 步態：各腳的先後、著地比例、一個循環走的距離
const WALK = { lag:[0, .5, .75, .25], duty:.66, cycle:.95 }, TROT = { lag:[0, .5, .5, 0], duty:.48, cycle:1.35 }, RUN = { lag:[0, .14, .56, .70], duty:.32, cycle:2.05 };
const REACH = .42;   // 腳離開原位的上限，乘上體型
export const MODES = {
  boar:{ walk:.8, trot:2.3, run:6.6, alarm:8.5, calm:24, turn:2.6, size:[1.25, 1.5], gap:1.9 },
  // 兩腳走路的，步態另計
  trooper:{ walk:.9, trot:2.2, run:5.2, alarm:0, calm:0, turn:3, size:[1.0, 1.07], gap:1.3, gait:[{ lag:[0, .5], duty:.62, cycle:1.0 }, { lag:[0, .5], duty:.52, cycle:1.5 }, { lag:[0, .5], duty:.38, cycle:2.2 }] },
  sentinel:{ walk:.8, trot:2, run:4, alarm:0, calm:0, turn:2.6, size:[1.24, 1.28], gap:1.7, gait:[{ lag:[0, .5], duty:.64, cycle:1.05 }, { lag:[0, .5], duty:.55, cycle:1.55 }, { lag:[0, .5], duty:.42, cycle:2.2 }] },
  lord:{ walk:.8, trot:2.4, run:5, alarm:0, calm:0, turn:2.4, size:[1.95, 1.95], gap:2.4, gait:[{ lag:[0, .5], duty:.66, cycle:.86 }, { lag:[0, .5], duty:.58, cycle:1.15 }, { lag:[0, .5], duty:.42, cycle:1.7 }] },
  wolf:{ walk:1.0, trot:2.7, run:6.9, alarm:20, calm:32, turn:2.8, size:[1.0, 1.12], gap:2.2 },
};

export function createAnimal(kind, home, ground, kit, random, feet) {
  const M = MODES[kind], size = M.size[0] + (M.size[1] - M.size[0]) * random();
  const a = {
    kind, home, size, x:home[0], z:home[1], y:0, yaw:random() * 6.28, speed:0, want:0, aim:0, mode:'graze', wait:random() * 6, goal:null, think:random() * .3, clock:0,
    pitch:0, roll:0, bob:0, tip:0, head:0, look:0, tail:0, lift:0, seed:random() * 100, shown:true,
    feet:feet.map(() => ({ x:0, y:0, z:0, fx:0, fz:0, fy:0, down:true, s:0 })), others:null,
  };
  for (let i = 0; i < 60; i++) { const t = random() * 6.28, r = home[2] * Math.sqrt(random()); const x = home[0] + cos(t) * r, z = home[1] + sin(t) * r; if (ground.free(x, z, home[3])) { a.x = x; a.z = z; break; } }
  a.aim = a.yaw; a.y = kit.height(a.x, a.z);
  const spot = (i, s, c, out) => { const [u, v] = feet[i]; out[0] = a.x + (u * c + v * s) * size; out[1] = a.z + (-u * s + v * c) * size; return out; }, tmp = [0, 0];
  const settle = () => { const s = sin(a.yaw), c = cos(a.yaw); a.feet.forEach((f, i) => { spot(i, s, c, tmp); f.x = tmp[0]; f.z = tmp[1]; f.y = kit.height(f.x, f.z); f.down = true; }); };
  settle();

  const crowded = (x, z) => { if (a.foe && (!a.foe.order || a.foe.state === 'back') && a.near && hypot(x - a.near[0], z - a.near[1]) < min(1.5, hypot(a.x - a.near[0], a.z - a.near[1]))) return true; for (const o of a.others) if (o !== a) { const d = hypot(x - o.x, z - o.z); if (d < M.gap * size && d < hypot(a.x - o.x, a.z - o.z)) return true; } return false; };
  // 向 heading 走，前面不通時選最接近的方向。全部不通時傳回 false
  function steer(heading, pace) {
    const far = pace > 3 ? 6 : 3; let best = 99, pick = null;
    for (const t of TURNS) {
      const h = heading + t, s = sin(h), c = cos(h); let cost = abs(t) + abs(wrap(h - a.yaw)) * .18;
      if (cost >= best) continue;
      for (let i = 1; i <= 5; i++) { const q = i === 1 ? .7 : far * (i - 1) / 4, x = a.x + s * q, z = a.z + c * q; if (!ground.free(x, z, home[3]) || crowded(x, z)) { cost += 8 - i * 1.2; break; } }
      if (cost < best) { best = cost; pick = h; }
    }
    if (pick === null) return false;
    a.aim = pick; return true;
  }
  function roam() {
    for (let i = 0; i < 12; i++) { const t = random() * 6.28, r = home[2] * Math.sqrt(random()), x = home[0] + cos(t) * r, z = home[1] + sin(t) * r; if (hypot(x - a.x, z - a.z) > 5 && ground.free(x, z, home[3])) { a.goal = [x, z]; a.mode = 'walk'; a.want = hypot(x - a.x, z - a.z) > 22 || random() < .3 ? M.trot : M.walk; return; } }
  }
  function decide(px, pz, seen) {
    const dx = a.x - px, dz = a.z - pz, d = seen ? hypot(dx, dz) : 1e9;
    // 有 foe 的動物不逃，平常看一眼便繼續吃草
    if (!a.foe && (d < M.alarm || a.mode === 'flee' && d < M.calm)) {
      if (a.mode !== 'flee') a.wait = 0;
      a.mode = 'flee'; a.want = kind === 'wolf' && d > 13 ? M.trot : M.run + 2.6 * smooth(6, 2.5, d);
      // 離家太遠時稍微向家的方向彎
      const hx = home[0] - a.x, hz = home[1] - a.z, pull = clamp((hypot(hx, hz) - 45) / 60) * .7, l = hypot(hx, hz) || 1;
      if (!steer(d < 1.6 ? a.yaw : atan2(dx / d + hx / l * pull, dz / d + hz / l * pull), a.want)) a.want = 0;
      return;
    }
    if (a.mode === 'flee') { a.mode = 'watch'; a.wait = 2 + random() * 3; a.want = 0; }
    const care = kind === 'wolf' ? 48 : 15;
    if (a.foe && d > care + 6) a.met = false;
    if (d < care && !(a.foe && a.met && a.mode !== 'watch')) {
      a.met = true;
      if (a.mode !== 'watch') { a.mode = 'watch'; a.wait = 3 + random() * 5; a.want = 0; }
      const face = atan2(-dx, -dz); if (abs(wrap(face - a.yaw)) > .9) a.aim = face;
      if (kind === 'wolf' || a.wait > 0) return;
    }
    if (a.mode === 'walk') {
      const gx = a.goal[0] - a.x, gz = a.goal[1] - a.z, l = hypot(gx, gz);
      if (l < 1.6 || !steer(atan2(gx, gz), a.want) || a.wait < -40) { a.mode = 'graze'; a.want = 0; a.aim = a.yaw; a.wait = 5 + random() * 9; }
      return;
    }
    if (a.wait < 0) { if (a.mode === 'graze' && random() < .35) { a.wait = 1.5 + random() * 2; a.mode = 'watch'; } else { a.wait = 0; roam(); if (a.mode !== 'walk') { a.mode = 'graze'; a.wait = 4; } } }
  }

  a.ground = kit.height;
  a.step = (dt, px, pz, seen) => {
    a.time = (a.time ?? 0) + dt * 1000; a.wait -= dt; a.think -= dt;   // 時鐘由 dt 累加，結果可以重現
    // 戰鬥中由 foe 決定方向和速度，下面的腳步計算相同
    const order = a.foe?.order; a.near = a.foe && seen ? beside : null; beside[0] = px; beside[1] = pz;
    if (order) { a.mode = 'fight'; a.want = order.want; if (!order.steer) { a.aim = order.aim; a.think = 0; } else if (a.think <= 0) { a.think = .1; if (!steer(order.aim, order.want)) a.want = a.halt = 0; else a.halt = 1; } if (order.steer) a.want *= a.halt; }
    else if (a.think <= 0) { a.think = a.mode === 'flee' ? .1 : .15; decide(px, pz, seen); }
    const back = !!order?.back;
    // 轉身和前進。急彎時先慢下來
    const off = wrap(a.aim - a.yaw), flee = a.mode === 'flee', sharp = clamp(1.25 - abs(off) * .55, flee ? .4 : .15, 1), goal = back ? -a.want : a.want * sharp;
    a.speed += clamp(goal - a.speed, -(order ? order.gain : 9) * dt, (order ? order.gain : flee ? 13 : 7) * dt);
    const turning = abs(a.speed) > .2 || abs(off) > .12, rate = order ? order.spin : a.speed > .2 ? min(flee ? 4.2 : M.turn, (flee ? 2.4 : .9) + a.speed * .75) : flee ? 3.6 : 1.3, spin = turning ? clamp(off * (order ? 9 : 5), -rate, rate) : 0;
    a.yaw = wrap(a.yaw + spin * dt);
    const s = sin(a.yaw), c = cos(a.yaw), nx = a.x + s * a.speed * dt, nz = a.z + c * a.speed * dt;
    if (a.speed > 0 && !ground.free(nx + s * .5, nz + c * .5, home[3]) && ground.free(a.x, a.z, home[3])) a.speed = max(min(a.speed, .9), a.speed - 30 * dt);
    if (a.speed > 0 && (ground.free(nx, nz, home[3]) || !ground.free(a.x, a.z, home[3]))) { a.x = nx; a.z = nz; } else if (a.speed > 0) {
      // 擦到樹幹或邊界時沿着邊緣滑過，並轉向該方向
      let slid = false;
      for (const t of [.5, -.5, 1, -1, 1.45, -1.45]) { const q = a.speed * cos(t) * dt, x = a.x + sin(a.yaw + t) * q, z = a.z + cos(a.yaw + t) * q; if (ground.free(x, z, home[3])) { a.x = x; a.z = z; a.aim = a.yaw + t; slid = true; break; } }
      if (!slid) a.speed = 0;
    }
    // 面向玩家後退
    if (a.speed < 0) { if (ground.free(nx - s * .5, nz - c * .5, home[3]) && !crowded(nx, nz)) { a.x = nx; a.z = nz; } else a.speed = 0; }
    // 面向一邊、向側面移動，只有兩腳的會用
    const lat = a.lat = (a.lat ?? 0) + clamp((order?.side ?? 0) - (a.lat ?? 0), -12 * dt, 12 * dt); if (abs(lat) > .02) { const x = a.x + c * lat * dt, z = a.z - s * lat * dt; if (ground.free(x + c * .4 * Math.sign(lat), z - s * .4 * Math.sign(lat), home[3]) && !crowded(x, z)) { a.x = x; a.z = z; } else a.lat = 0; }
    const v = hypot(a.speed, a.lat), dir = a.speed < 0 ? -1 : 1, G = M.gait ? M.gait[v > 4 ? 2 : v > 1.5 ? 1 : 0] : v > 4 ? RUN : v > 1.5 ? TROT : WALK, cycle = (G.cycle + max(0, v - 6) * .16) * size;
    let busy = false; for (const f of a.feet) if (!f.down) busy = true;
    // 站着被打退時，也要提腳跟上
    if (a.foe && !busy) for (let i = 0; i < a.feet.length; i++) { spot(i, s, c, tmp); if (hypot(a.feet[i].x - tmp[0], a.feet[i].z - tmp[1]) > .2 * size) busy = true; }
    const stepping = v < .12 && abs(spin) > .2, hz = max(v / cycle, stepping ? 1.5 : busy ? 1.3 : 0);
    a.clock = (a.clock + hz * dt) % 1;
    const stance = G.duty / max(hz, .01), air = min(.4, (1 - G.duty) / max(hz, .01));
    for (let i = 0; i < a.feet.length; i++) {
      const f = a.feet[i], p = (a.clock + G.lag[i]) % 1;
      // 輪到提腳，或身體已離這隻腳太遠
      spot(i, s, c, tmp); const lag = f.down ? hypot(f.x - tmp[0], f.z - tmp[1]) : 0;
      if (f.down && hz > 0 && (p >= G.duty && p < G.duty + .2 || lag > REACH * size)) { f.down = false; f.s = 0; f.fx = f.x; f.fz = f.z; f.fy = f.y; }
      if (f.down) { continue; }
      f.s = min(1, f.s + dt / air * (p < G.duty ? 1.5 : 1));
      // 落點：著地時身體所在，再加半個著地行程
      const left = (1 - f.s) * air + stance * .5 * (v > .12 ? 1 : 0), yaw = a.yaw + spin * min(left, .4), ss = sin(yaw), cc = cos(yaw);
      spot(i, ss, cc, tmp); const tx = tmp[0] + (s * a.speed + c * a.lat) * left, tz = tmp[1] + (c * a.speed - s * a.lat) * left, e = f.s * f.s * (3 - 2 * f.s);
      f.x = f.fx + (tx - f.fx) * e; f.z = f.fz + (tz - f.fz) * e;
      // 半空中的腳不可伸得太遠
      spot(i, s, c, tmp); const ox = f.x - tmp[0], oz = f.z - tmp[1], o = hypot(ox, oz); if (o > REACH * size) { f.x = tmp[0] + ox / o * REACH * size; f.z = tmp[1] + oz / o * REACH * size; }
      const land = kit.height(f.x, f.z);
      if (f.s >= 1) { f.down = true; f.y = land; } else f.y = max(land, f.fy + (land - f.fy) * e) + sin(PI * f.s) * (v > 4 ? .15 : v > 1.5 ? .12 : .065) * size;
    }
    // 身體隨地面傾斜，跑步時起伏
    const L = .33 * size, hf = kit.height(a.x + s * L, a.z + c * L), hb = kit.height(a.x - s * L, a.z - c * L), hl = kit.height(a.x + c * .15, a.z - s * .15), hr = kit.height(a.x - c * .15, a.z + s * .15);
    const ease = 1 - Math.exp(-dt * 9), run = smooth(3, 5.5, v), beat = a.clock * PI * 2;
    a.y += ((hf + hb) / 2 - a.y) * (1 - Math.exp(-dt * 18));
    a.pitch += (atan2(hb - hf, 2 * L) - a.pitch) * ease; a.roll += (atan2(hl - hr, .3) * .6 - a.roll) * ease;
    a.bob = run * .05 * sin(beat + 1.2) + (1 - run) * smooth(.3, 2.2, v) * .018 * sin(beat * 2); a.tip = run * .075 * sin(beat + 2.6);
    // 頭：吃草、張望、跑動
    const d = hypot(px - a.x, pz - a.z), eat = a.mode === 'graze' && v < .3, alert = seen && d < (kind === 'wolf' ? 60 : 22) && a.mode !== 'flee';
    const nod = order ? .02 - a.tip : eat ? (kind === 'boar' ? .72 : .85) + .06 * sin(a.seed + a.clock + a.time * .006) - (kind === 'wolf' ? .85 * (sin(a.time * .0003 + a.seed) > 0 ? 1 : 0) : 0) : a.mode === 'flee' ? (kind === 'wolf' ? .35 : .05) - a.tip : alert ? -.12 : kind === 'wolf' ? .18 : .12;
    const gaze = alert ? clamp(wrap(atan2(px - a.x, pz - a.z) - a.yaw), -.95, .95) : a.mode === 'watch' ? .6 * sin(a.time * .0007 + a.seed) : clamp(off * .5, -.35, .35);
    const soft = 1 - Math.exp(-dt * (a.mode === 'flee' ? 9 : 3.5));
    a.head += (nod - a.head) * soft; a.look += (gaze - a.look) * soft;
    if (a.foe) applyLook(a, a.foe.look);
    a.lift += ((v > 4 ? kind === 'wolf' ? 1 : .4 : 0) - a.lift) * soft;
    a.tail = sin(a.time * (.0025 + v * .0012) + a.seed) * (kind === 'wolf' ? .07 : .05);
  };
  const beside = [0, 0];
  a.act = { tip:0, head:0, look:0, roll:0, bob:0, pawZ:0, pawY:0 }; a.halt = 1;
  a.settle = settle;
  return a;
}

// ---- 草裡的鳥。一群約七隻，人走近時一起飛起，繞一圈後落在另一處
export function createFlock(seat, spots, count, ground, kit, random) {
  const flock = { at:seat, busy:false, birds:[] };
  const birds = flock.birds = Array.from({ length:count }, () => ({ x:0, y:0, z:0, yaw:random() * 6.28, air:0, flap:random() * 6, t:-1, late:0, ax:0, ay:0, az:0, bx:0, by:0, bz:0, side:0, high:0, last:0, peck:0, tilt:0, hop:random() * 3, seed:random() * 100, sx:0, sz:0 }));
  const place = (b, at) => { for (let i = 0; i < 20; i++) { const t = random() * 6.28, r = 4.5 * Math.sqrt(random()), x = at[0] + cos(t) * r, z = at[1] + sin(t) * r; if (ground.free(x, z, true) || i === 19) return [x, kit.height(x, z), z]; } };
  for (const b of birds) { [b.x, b.y, b.z] = place(b, seat); }
  flock.scare = (px, pz) => {
    if (flock.busy) return;
    const next = spots.filter(s => !s.taken && hypot(s[0] - px, s[1] - pz) > 28).sort((p, q) => hypot(p[0] - flock.at[0], p[1] - flock.at[1]) - hypot(q[0] - flock.at[0], q[1] - flock.at[1]));
    const to = next[floor(random() * min(3, next.length))]; if (!to) return;
    flock.at.taken = false; to.taken = true; flock.at = to; flock.busy = true;
    const side = random() < .5 ? -1 : 1;
    for (const b of birds) { b.t = 0; b.late = random() * .55 + hypot(b.x - px, b.z - pz) * .02; [b.ax, b.ay, b.az] = [b.x, b.y, b.z]; [b.bx, b.by, b.bz] = place(b, to); b.side = side * (14 + random() * 9); b.high = 9 + random() * 6; b.last = max(5, hypot(b.bx - b.ax, b.bz - b.az) / 8.5) * (.92 + random() * .16); }
  };
  flock.step = (dt, px, pz, seen) => {
    if (seen && !flock.busy) for (const b of birds) if (hypot(b.x - px, b.z - pz) < 9) { flock.scare(px, pz); break; }
    let flying = false;
    for (const b of birds) {
      if (b.t < 0) {
        // 地上：啄食，偶爾跳一步
        b.hop -= dt; b.air = 0; b.tilt = 0; b.peck = max(0, sin(performance.now() * .004 + b.seed)) ** 6;
        if (b.hop < 0) { b.hop = 1.2 + random() * 3; b.sx = random() < .6 ? b.yaw + (random() - .5) * 1.8 : NaN; b.sz = .22; }
        if (b.sz > 0) { b.sz -= dt; if (b.sx === b.sx) { b.yaw += wrap(b.sx - b.yaw) * min(1, dt * 14); const x = b.x + sin(b.yaw) * dt * .8, z = b.z + cos(b.yaw) * dt * .8; if (ground.free(x, z, true)) { b.x = x; b.z = z; } b.y = kit.height(b.x, b.z) + max(0, sin(b.sz / .22 * PI)) * .05; } }
        else b.y = kit.height(b.x, b.z);
        continue;
      }
      flying = true;
      if (b.late > 0) { b.late -= dt; continue; }
      b.t += dt; const u = min(1, b.t / b.last), e = u * u * (3 - 2 * u) * .35 + u * .65, dx = b.bx - b.ax, dz = b.bz - b.az, l = hypot(dx, dz) || 1, arc = sin(PI * e) * b.side;
      const x = b.ax + dx * e - dz / l * arc + sin(b.t * 2.1 + b.seed) * .35 * sin(PI * u), z = b.az + dz * e + dx / l * arc + cos(b.t * 1.8 + b.seed) * .35 * sin(PI * u);
      const y = b.ay + (b.by - b.ay) * e + b.high * smooth(0, .30, u) * (1 - smooth(.62, 1, u)), run = hypot(x - b.x, z - b.z);
      if (run > 1e-4) { const w = atan2(x - b.x, z - b.z), turn = wrap(w - b.yaw); b.yaw = wrap(b.yaw + turn * min(1, dt * 9)); b.tilt = clamp(-turn * 1.6, -.7, .7); b.peck = -clamp((y - b.y) / run, -1, 1) * .6; }
      b.x = x; b.y = y; b.z = z; b.air = min(smooth(0, .035, u), 1 - smooth(.975, 1, u));
      b.flap += dt * (y > b.by && u > .62 ? 26 : 38);
      if (u >= 1) { b.t = -1; b.air = 0; b.peck = 0; b.y = kit.height(b.x, b.z); }
    }
    if (flock.busy && !flying) flock.busy = false;
  };
  return flock;
}
