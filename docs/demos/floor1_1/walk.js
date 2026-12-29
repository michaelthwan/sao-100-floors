// 步行的碰撞和高度。各區在 build 的結果加上 solids（鎮座標），格式見下。
//   { kind:'box',  x, z, w, d, turn, y0, y1 }   長方體。擋住人；頂面可站立。turn 等同 Three 的 rotation.y
//   { kind:'drum', x, z, r, y0, y1 }            圓柱。擋住人；頂面可站立
//   { kind:'ramp', x, z, w, d, turn, y0, y1 }   斜面或樓梯。局部 +Z 端高 y0，-Z 端高 y1；只供站立
// 腳下 0.5 公尺以內的高差可以直接踏上。
const { abs, min, max, hypot, sqrt, sin, cos, exp, ceil, floor, PI } = Math;
const RADIUS = .35, TALL = 1.8, STEP = .5, FOOT = .2, EYE = 1.7;
const STRIDE = .2, GRAVITY = 20, TERMINAL = 60, EASE = 16;
// 均勻格網，每格 8 公尺。物件按外框加 0.6 公尺登記，查詢時只看腳下一格。
const CELL = 8, SIDE = 512, MID = SIDE / 2, MARGIN = .6;
const BOX = 0, DRUM = 1, RAMP = 2, KINDS = { box:BOX, drum:DRUM, ramp:RAMP };
const F = 9;   // 每件的欄位：x, z, 半寬, 半深, cos, sin, y0, y1, 種類

export function createWalk(kit, base) {
  let data = new Float64Array(F * 4096), count = 0;
  let next = new Int32Array(16384), item = new Int32Array(16384), links = 1;
  const heads = new Int32Array(SIDE * SIDE);
  const edge = (kit.plan?.radius ?? 1e6) - 2;
  const grown = (old, need) => { if (need <= old.length) return old; const a = new old.constructor(max(need, old.length * 2)); a.set(old); return a; };
  const cell = v => min(SIDE - 1, max(0, floor(v / CELL) + MID));

  // 本步的結果，重用以免配置記憶體
  let X = 0, Z = 0, deep = 0;
  let feet = 0, fall = 0, lag = 0, grounded = false, checked = false;
  let lastX = NaN, lastY = NaN, lastZ = NaN;

  // 可開啟的門沿用同一格網，人物與鏡頭同時切換。
  const gates = new Map(), fences = new Map();
  let vault = null;
  function setGate(id, open) {
    const gate = gates.get(id);
    if (!gate || gate.open === open) return;
    gate.open = open;
    data[gate.index + 6] = open ? -1e5 : gate.y0;
    data[gate.index + 7] = open ? -1e5 : gate.y1;
    checked = false;
  }

  function add(name, solids) {
    for (const s of solids) {
      const kind = KINDS[s.kind], drum = kind === DRUM, turn = drum ? 0 : s.turn ?? 0, c = cos(turn), n = sin(turn);
      const hw = drum ? s.r : s.w / 2, hd = drum ? s.r : s.d / 2;
      if (kind === undefined || ![s.x, s.z, hw, hd, turn, s.y0, s.y1].every(Number.isFinite)) { console.warn(`[walk] ${name} 有無效的 solid`, s); continue; }
      data = grown(data, (count + 1) * F);
      data.set([s.x, s.z, hw, hd, c, n, s.y0, s.y1, kind], count * F);
      const ex = (drum ? hw : abs(c) * hw + abs(n) * hd) + MARGIN, ez = (drum ? hw : abs(n) * hw + abs(c) * hd) + MARGIN;
      for (let j = cell(s.z - ez), j1 = cell(s.z + ez); j <= j1; j++) for (let i = cell(s.x - ex), i1 = cell(s.x + ex); i <= i1; i++) {
        next = grown(next, links + 1); item = grown(item, links + 1);
        item[links] = count; next[links] = heads[j * SIDE + i]; heads[j * SIDE + i] = links++;
      }
      if (s.vault === true && kind === BOX && hd <= .25 && !s.gate) fences.set(count * F, s.rail ?? s);
      if (s.gate) gates.set(s.gate, { index:count * F, y0:s.y0, y1:s.y1, open:false });
      count++;
    }
    checked = false;   // 新物件可能蓋住站立處，下一步再檢查
  }

  const head = (x, z) => heads[cell(z) * SIDE + cell(x)];
  const blocks = (o, y) => data[o + 8] !== RAMP && data[o + 7] > y + STEP && data[o + 6] < y + TALL;

  // 腳下最高而又踏得上的面。reach 為可向上踏的高度
  function ground(x, z, y, reach = STEP) {
    let best = base(x + kit.TX, z + kit.TZ);
    for (let l = head(x, z); l; l = next[l]) {
      const o = item[l] * F, kind = data[o + 8], dx = x - data[o], dz = z - data[o + 1], hw = data[o + 2], hd = data[o + 3];
      let top = data[o + 7];
      if (kind === DRUM) { if (dx * dx + dz * dz > (hw + FOOT * .7) ** 2) continue; }
      else {
        const c = data[o + 4], n = data[o + 5], u = dx * c - dz * n, v = dx * n + dz * c;
        if (abs(u) > hw + FOOT * .7 || abs(v) > hd + FOOT * .7) continue;
        if (kind === RAMP) top = data[o + 6] + (top - data[o + 6]) * min(1, max(0, .5 - v / hd / 2));
      }
      if (top > best && top <= y + reach) best = top;
    }
    return best;
  }

  // 會走動的人和牲口：{ x, z, y, r, tall }，世界座標，y 為腳底。每步只看身邊的幾個
  const movers = [], around = [];
  function gather(x, z) { around.length = 0; for (const m of movers) if (!m.off && abs(m.x - kit.TX - x) < 3 && abs(m.z - kit.TZ - z) < 3) around.push(m); }
  const inWay = (m, y) => m.y + m.tall > y + STEP && m.y < y + TALL;

  // 是否有物件和人重疊
  function hits(x, z, y, skin = .002, alive = true, over = -1) {
    const r = RADIUS - skin;
    if (alive) for (const m of around) if (inWay(m, y) && hypot(x + kit.TX - m.x, z + kit.TZ - m.z) < m.r + r) return true;
    if (hypot(x + kit.TX, z + kit.TZ) > edge + .01) return true;
    for (let l = head(x, z); l; l = next[l]) {
      const o = item[l] * F;
      // 翻越時略過矮圍欄，轉角的兩段一起跨過。從地面到弧頂上方都須淨空。
      if (over < 0) { if (!blocks(o, y)) continue; }
      else if (data[o + 7] <= y + .08 || data[o + 6] >= y + TALL + 1.35 ||
        fences.has(o) && data[o + 7] <= feet + 1.3 + 1e-9) continue;
      const dx = x - data[o], dz = z - data[o + 1], hw = data[o + 2];
      if (data[o + 8] === DRUM) { if (dx * dx + dz * dz < (hw + r) ** 2) return true; continue; }
      const c = data[o + 4], n = data[o + 5], a = max(0, abs(dx * c - dz * n) - hw), b = max(0, abs(dx * n + dz * c) - data[o + 3]);
      if (a * a + b * b < r * r) return true;
    }
    return false;
  }

  // 把人推出重疊的物件，保留沿面滑動的分量。推不出來時傳回 false
  function settle(x, z, y) {
    X = x; Z = z;
    const out = hypot(X + kit.TX, Z + kit.TZ);
    if (out > edge) { X = (X + kit.TX) * edge / out - kit.TX; Z = (Z + kit.TZ) * edge / out - kit.TZ; }
    for (let pass = 0; pass < 8; pass++) {
      deep = 0;
      for (const m of around) {
        if (!inWay(m, y)) continue;
        const dx = X + kit.TX - m.x, dz = Z + kit.TZ - m.z, far = hypot(dx, dz) || 1e-6, gap = m.r + RADIUS - far;
        if (gap > 0) { deep = max(deep, gap); X += dx / far * gap; Z += dz / far * gap; }
      }
      for (let l = head(X, Z); l; l = next[l]) {
        const o = item[l] * F;
        if (!blocks(o, y)) continue;
        const dx = X - data[o], dz = Z - data[o + 1], hw = data[o + 2], hd = data[o + 3];
        if (data[o + 8] === DRUM) {
          const far = sqrt(dx * dx + dz * dz), gap = hw + RADIUS - far;
          if (gap <= 0) continue;
          deep = max(deep, gap);
          if (far > 1e-6) { X += dx / far * gap; Z += dz / far * gap; } else X += gap;
          continue;
        }
        const c = data[o + 4], n = data[o + 5], u = dx * c - dz * n, v = dx * n + dz * c;
        const qu = min(hw, max(-hw, u)), qv = min(hd, max(-hd, v)), a = u - qu, b = v - qv, far = sqrt(a * a + b * b);
        let pu = 0, pv = 0;
        if (far > 1e-6) {
          if (far >= RADIUS) continue;
          const gap = RADIUS - far;
          pu = a / far * gap; pv = b / far * gap;
        } else if (hw - abs(u) < hd - abs(v)) pu = (u < 0 ? -1 : 1) * (hw - abs(u) + RADIUS);
        else pv = (v < 0 ? -1 : 1) * (hd - abs(v) + RADIUS);
        deep = max(deep, hypot(pu, pv));
        X += pu * c + pv * n; Z += -pu * n + pv * c;
      }
      if (deep < 1e-5) return true;
    }
    return !hits(X, Z, y);
  }

  // 身處物件之內時：先試頭上 3.2 公尺內的地台，再向外找最近的空位
  function free(x, z, y) {
    X = x; Z = z;
    if (!hits(x, z, y)) return y;
    const up = ground(x, z, y, 3.2);
    if (up > y && !hits(x, z, up)) return up;
    for (let r = .25; r < 60; r += r < 6 ? .25 : .75) for (let i = 0, n = ceil(r * 14); i < n; i++) {
      const a = i / n * PI * 2, u = x + r * sin(a), v = z + r * cos(a);
      if (!hits(u, v, y)) { X = u; Z = v; return y; }
    }
    // 六十公尺內沒有空位：升到最高的面
    X = x; Z = z;
    return max(y, ground(x, z, y, 1e3));
  }

  // 飛行後落在水池、圍起的院子等走不出去的地方時，移到最近的開闊地。只在瞬移後首次着地時計算
  const GAP = .5, SPAN = 512, ROOM = 24000, seen = new Uint32Array(SPAN * SPAN), queue = new Int32Array(ROOM + 4);
  let stamp = 0, fresh = false;
  // 由一格向外擴散。走得到 ROOM 格或窗口邊緣便算開闊
  function open(from, ox, oz, y) {
    let n = 1;
    queue[0] = from; seen[from] = stamp;
    for (let q = 0; q < n; q++) {
      const c = queue[q], i = c % SPAN, j = (c - i) / SPAN;
      if (n >= ROOM || i < 1 || j < 1 || i > SPAN - 2 || j > SPAN - 2) return true;
      for (let k = 0; k < 4; k++) {
        const u = i + (k === 0) - (k === 1), v = j + (k === 2) - (k === 3), d = v * SPAN + u;
        if (seen[d] === stamp || hits(ox + u * GAP, oz + v * GAP, y)) continue;
        seen[d] = stamp; queue[n++] = d;
      }
    }
    return false;
  }
  function escape(x, z, y) {
    X = x; Z = z;
    if (y - base(x + kit.TX, z + kit.TZ) > STEP) return y;
    // 落在湖或河的深處：沿離岸距離增加的方向移到岸上
    const T = kit.terrain, U = x + kit.TX, V = z + kit.TZ;
    const wet = !T?.wetland ? null : T.pond(U, V) < .9 ? (u, v) => (T.pond(u, v) - 1) * 20 : T.wetland(U, V) < -5 ? T.wetland : null;
    if (wet) {
      let u = U, v = V;
      for (let i = 0; i < 260 && wet(u, v) < 2; i++) { const a = wet(u + 1, v) - wet(u - 1, v), b = wet(u, v + 1) - wet(u, v - 1), l = hypot(a, b) || 1; u += a / l; v += b / l || .1; }
      x = u - kit.TX; z = v - kit.TZ;
      const level = ground(x, z, base(u, v));
      y = free(x, z, level); x = X; z = Z;
    }
    stamp++;
    const half = SPAN / 2, ox = x - half * GAP, oz = z - half * GAP;
    if (open(half * SPAN + half, ox, oz, y)) return y;
    for (let r = 1; r < half - 2; r++) for (let i = 0, n = ceil(r * 6.3); i < n; i++) {
      const a = i / n * PI * 2, u = half + Math.round(r * sin(a)), v = half + Math.round(r * cos(a)), d = v * SPAN + u, wx = ox + u * GAP, wz = oz + v * GAP;
      if (seen[d] === stamp) continue;
      const level = base(wx + kit.TX, wz + kit.TZ);
      if (hits(wx, wz, level) || !open(d, ox, oz, level)) continue;
      X = wx; Z = wz;
      return ground(wx, wz, level);
    }
    return y;
  }

  // 由 (x,y,z) 掃一個半徑 r 的球到 (x+dx,y+dy,z+dz)，傳回可走的比例 0..1。世界座標，供跟隨鏡頭和日影使用
  // 起點已在物件內的不算。細柱只在終點落在柱上時才算，鏡頭便不會被每支燈柱推近
  function sight(x, y, z, dx, dy, dz, r = .3, thin = .34) {
    x -= kit.TX; z -= kit.TZ;
    let t = 1;
    const ex = x + dx, ez = z + dz, ey = y + dy;
    for (let j = cell(min(z, ez) - r), j1 = cell(max(z, ez) + r); j <= j1; j++) for (let i = cell(min(x, ex) - r), i1 = cell(max(x, ex) + r); i <= i1; i++) for (let l = heads[j * SIDE + i]; l; l = next[l]) {
      const o = item[l] * F, kind = data[o + 8], hw = data[o + 2], hd = data[o + 3], low = data[o + 6], high = data[o + 7], c = data[o + 4], n = data[o + 5];
      if (max(y, ey) < low - r || min(y, ey) > high + r) continue;
      const px = x - data[o], pz = z - data[o + 1];
      if (kind === DRUM) {
        const R = hw + r, k = px * px + pz * pz - R * R, a = dx * dx + dz * dz, b = px * dx + pz * dz;
        if (b >= 0 || a < 1e-9) continue;
        if (k < 0) { if (hw >= thin && y > low - r && y < high + r && b * b > a * (px * px + pz * pz - hw * hw)) t = 0; continue; }   // 已貼着柱身，再向柱心移便是穿過去
        const q = b * b - a * k; if (q <= 0) continue;
        const h = (-b - sqrt(q)) / a, out = (-b + sqrt(q)) / a; if (h >= t || hw < thin && out < 1) continue;
        const at = y + dy * h; if (at < low - r || at > high + r) continue;
        t = h; continue;
      }
      const u = px * c - pz * n, v = px * n + pz * c, du = dx * c - dz * n, dv = dx * n + dz * c;
      let a = 0, b = t, inside = true, miss = false;
      for (let k = 0; k < 3; k++) {
        const p = k ? k > 1 ? y : v : u, d = k ? k > 1 ? dy : dv : du, lo = k > 1 ? low - r : -(k ? hd : hw) - r, hi = k > 1 ? high + r : (k ? hd : hw) + r;
        if (p < lo || p > hi) inside = false;
        if (abs(d) < 1e-9) { if (p < lo || p > hi) { miss = true; break; } continue; }
        const f = (lo - p) / d, g = (hi - p) / d; a = max(a, min(f, g)); b = min(b, max(f, g));
        if (a > b) { miss = true; break; }
      }
      if (miss) continue;
      if (kind === RAMP) {
        // 斜面：由上方穿到下方才算
        const above = s => y + dy * s - r - (low + (high - low) * min(1, max(0, .5 - (v + dv * s) / hd / 2)));
        const p = above(a), q = above(b); if (p < 0 || q >= 0) continue;
        t = min(t, a + (b - a) * p / (p - q)); continue;
      }
      if (inside) {
        // 起點已貼着牆（少於 r）。向外或沿牆可走，向牆內則不可
        if (min(hw, hd) < .16 && max(hw, hd) < thin) continue;
        const e = .02; let g = 0, h = t, clear = false;
        for (let k = 0; k < 3; k++) {
          const p = k ? k > 1 ? y : v : u, d = k ? k > 1 ? dy : dv : du, lo = k > 1 ? low - e : -(k ? hd : hw) - e, hi = k > 1 ? high + e : (k ? hd : hw) + e;
          if (abs(d) < 1e-9) { if (p < lo || p > hi) { clear = true; break; } continue; }
          const m = (lo - p) / d, w = (hi - p) / d; g = max(g, min(m, w)); h = min(h, max(m, w));
          if (g > h) { clear = true; break; }
        }
        if (!clear && g > 0) t = min(t, max(0, g - r / Math.hypot(dx, dy, dz)));
        continue;
      }
      if (min(hw, hd) < .16 && max(hw, hd) < thin && b < t - 1e-6) continue;
      t = min(t, a);
    }
    return t;
  }

  // 導航提供第一個阻擋點作預查，起跳前再查一次。
  function crossing(p, u, v, probe, limit) {
    const x = p.x - kit.TX, z = p.z - kit.TZ, T = kit.terrain;
    for (let l = head(x + probe * u, z + probe * v); l; l = next[l]) {
      const o = item[l] * F;
      if (!fences.has(o)) continue;
      const c = data[o + 4], s = data[o + 5], h = data[o + 7] - feet, normal = u * s + v * c;
      if (abs(normal) < .64 || h <= STEP || h > 1.3 + 1e-9) continue;
      const a = data[o] - x, b = data[o + 1] - z, d = (a * s + b * c) / normal;
      if (d < RADIUS || d > limit || abs((a - d * u) * c - (b - d * v) * s) > data[o + 2]) continue;
      const span = d + 1.55, n = ceil(span / .16);
      gather(x + u * d, z + v * d);
      for (let i = 0; i <= n; i++) {
        const X = x + u * span * i / n, Z = z + v * span * i / n, U = X + kit.TX, V = Z + kit.TZ;
        if (T?.wetland?.(U, V) <= RADIUS || T?.pond?.(U, V) <= 1.03 || T?.brook?.(U, V) <= 5.4) return null;
        const y = base(U, V);
        if (abs(y - feet) > .16 || hits(X, Z, y, -.02, true, o)) return null;
        if (i === n) {
          if (hits(X, Z, y, -.02)) return null;   // 落腳處不可貼着另一段圍欄
          for (const [dx, dz] of [[RADIUS, 0], [-RADIUS, 0], [0, RADIUS], [0, -RADIUS]]) {
            if (abs(base(U + dx, V + dz) - y) > .08) return null;
          }
          return { x, z, u, v, span, start:feet, end:y, peak:max(.79, h - .08), t:0 };
        }
      }
    }
    return null;
  }
  function launch(p, dx, dz) {
    const speed = hypot(dx, dz);
    if (!vault && grounded && speed >= 3 && p.x === lastX && p.z === lastZ)
      vault = crossing(p, dx / speed, dz / speed, 1.1, 1.65);
  }

  // 由 p（眼睛位置，世界座標）移動 dx、dz，回傳新的地面高度
  function step(p, dx, dz, dt) {
    let x = p.x - kit.TX, z = p.z - kit.TZ;
    gather(x, z);
    const moved = !(abs(p.x - lastX) < 1e-4 && abs(p.z - lastZ) < 1e-4 && abs(p.y - lastY) < 1e-3);
    if (moved) vault = null;
    if (vault) {
      const a = vault, t = a.t = min(1, a.t + dt / .55);
      // 貼欄起跑時先向上收腿，再伸展跨出。
      const len = a.span * t - max(0, 2.9 - a.span) * t * (1 - t);
      x = a.x + a.u * len; z = a.z + a.v * len;
      feet = a.start + (a.end - a.start) * t + a.peak * 4 * t * (1 - t);
      lag = fall = 0; grounded = t === 1;
      if (!grounded) {
        p.x = lastX = x + kit.TX; p.z = lastZ = z + kit.TZ; lastY = feet + EYE;
        return feet;
      }
      vault = null; dx = dz = 0;
      gather(x, z);
    }
    if (moved || !checked) {
      if (moved) { feet = p.y - EYE; fall = 0; lag = 0; fresh = true; }
      feet = max(feet, base(p.x, p.z));
      const y = free(x, z, feet);
      x = X; z = Z; feet = y;
      grounded = feet - ground(x, z, feet) < .01;
      checked = true;
    }
    const n = min(64, max(1, ceil(hypot(dx, dz) / STRIDE)));
    for (let i = 0; i < n; i++) {
      if (dx || dz) {
        if (!settle(x + dx / n, z + dz / n, feet)) break;
        const y = ground(X, Z, feet);
        // 踏上去會碰頭時，這一小步作廢
        if (y > feet && hits(X, Z, y)) break;
        x = X; z = Z;
        // 上階、下階時身體跟着地面，眼睛稍後才到
        if (y > feet || grounded && feet - y <= STEP) { lag += feet - y; feet = y; fall = 0; grounded = true; }
        else if (feet - y > STEP) grounded = false;
      }
    }
    const floorY = ground(x, z, feet);
    if (feet - floorY > (grounded ? STEP : 0)) {
      grounded = false;
      fall = min(TERMINAL, fall + GRAVITY * dt);
      const y = max(floorY, feet - fall * dt);
      // 落下時被旁邊的物件推開；縫隙太窄便停在原處，讓人可以走回去
      if (settle(x, z, y)) {
        x = X; z = Z; feet = y;
        if (feet - floorY < 1e-6) { grounded = true; fall = 0; }
      } else { fall = 0; grounded = true; }
    } else {
      lag += feet - floorY; feet = floorY; fall = 0; grounded = true;
      // 停在原處時也處理剛被推近的物件
      if (hits(x, z, feet)) { if (settle(x, z, feet)) { x = X; z = Z; } else { feet = free(x, z, feet); x = X; z = Z; } }
    }
    if (fresh && grounded) { fresh = false; feet = escape(x, z, feet); x = X; z = Z; }
    lag = max(-.45, min(.45, lag * exp(-EASE * dt)));
    p.x = lastX = x + kit.TX; p.z = lastZ = z + kit.TZ;
    lastY = feet + lag + EYE;
    return feet + lag;
  }

  return {
    launch, get lift() { return vault ? vault.peak * 4 * vault.t * (1 - vault.t) : 0; }, get vault() { return vault?.t ?? 0; },
    canVault:(p, u, v, len) => grounded && !!crossing(p, u, v, len, len + .65),
    add, step, sight, setGate, follow:list => { movers.push(...list); },
    // 供測試和其他模組查詢，座標為鎮座標
    blocked:(x, z, y = 0) => hits(x, z, y, .002, false), ground, get count() { return count; }, get feet() { return feet; }, get grounded() { return grounded; },
  };
}
