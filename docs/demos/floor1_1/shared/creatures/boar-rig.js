// 狂暴野豬的骨架和動作。讀 beasts-mind.js 的位置、腳和 beasts-fight.js 的狀態，算出每根骨的位置。不碰規則，不用 Three.js。
// 單位公尺（乘體型前），前方為 +Z，右手邊的腳先寫。AI 協作，human_reviewed: false。
export const B = { pelvis:0, spine:1, chest:2, neck:3, head:4, jaw:5, earL:6, earR:7, tail:8, tuft:9, legs:[[10, 11, 12, 13], [14, 15, 16, 17], [18, 19, 20, 21], [22, 23, 24, 25]] };
export const BONES = 26;
const FRONT = [[.165, .560, .285], [.160, .400, .205], [.148, .225, .255], [.145, .080, .262]], HIND = [[.125, .570, -.335], [.155, .400, -.265], [.145, .258, -.452], [.140, .080, -.396]];
const other = l => l.map(([x, y, z]) => [-x, y, z]);
export const FEET = [[.145, .27], [-.145, .27], [.14, -.385], [-.14, -.385]];
export const REST = { joints:[[0, .62, -.36], [0, .64, -.08], [0, .66, .20], [0, .70, .44], [0, .68, .58], [0, .53, .70], [.098, .765, .600], [-.098, .765, .600], [0, .69, -.55], [0, .60, -.665], ...FRONT, ...other(FRONT), ...HIND, ...other(HIND)] };

const { sin, cos, min, max, abs, exp, hypot, sqrt, atan2, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
// ---- 3×4 矩陣，一行四個數
const mul = (a, b) => { const r = new Array(12); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0); return r; };
const put = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]];
// 繞 p 轉：先俯仰（正為低頭），再左右，再側傾
function turn(p, x, y = 0, z = 0, grow = 1) {
  const a = cos(x), b = sin(x), c = cos(y), d = sin(y), e = cos(z), f = sin(z), r = [e * c, e * d * b - f * a, e * d * a + f * b, 0, f * c, f * d * b + e * a, f * d * a - e * b, 0, -d, c * b, c * a, 0];
  if (grow !== 1) for (const i of [0, 1, 4, 5, 8, 9]) r[i] *= grow;
  const q = put(r, p); r[3] = p[0] - q[0]; r[7] = p[1] - q[1]; r[11] = p[2] - q[2]; return r;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => hypot(a[0], a[1], a[2]) || 1e-6;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const basis = (d, x) => { const k = dot(x, d), s = [x[0] - d[0] * k, x[1] - d[1] * k, x[2] - d[2] * k], l = len(s); s[0] /= l; s[1] /= l; s[2] /= l; return [s, d, cross(s, d)]; };
// 由 a0→b0 變成 a→b 的一節骨。x 為身體的側向
function limb(a0, b0, a, b, x) {
  const u = sub(b0, a0), v = sub(b, a), l0 = len(u), l = len(v), p = basis(u.map(e => e / l0), [1, 0, 0]), q = basis(v.map(e => e / l), x), k = l / l0, m = new Array(12);
  for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m[i * 4 + j] = q[0][i] * p[0][j] + q[1][i] * p[1][j] * k + q[2][i] * p[2][j]; m[i * 4 + 3] = 0; }
  const o = put(m, a0); m[3] = a[0] - o[0]; m[7] = a[1] - o[1]; m[11] = a[2] - o[2]; return m;
}

// ---- 有重量的跟隨：彈簧，stiff 為快慢，damp 小於 1 時會稍微過頭再回來
const spring = () => ({ v:0, u:0 });
function pull(s, to, stiff, damp, dt) { for (let n = max(1, Math.ceil(dt * 120)), h = dt / n; n--;) { s.u += ((to - s.v) * stiff * stiff - 2 * damp * stiff * s.u) * h; s.v += s.u * h; } return s.v; }
const NAMES = ['y', 'z', 'x', 'pitch', 'roll', 'yaw', 'arch', 'neck', 'head', 'turn', 'tilt', 'jaw', 'ear', 'mane', 'tail', 'liftL', 'liftR', 'sway'];
const J = REST.joints, X = [1, 0, 0];

export function createBody(a) {
  const S = Object.fromEntries(NAMES.map(n => [n, spring()])), foot = FEET.map(([x, z]) => [x, 0, z]), air = [0, 0, 0, 0], spread = [0, 0], out = new Float32Array((BONES * 3 + 3) * 4), old = { speed:0, yaw:a.yaw, hit:0, state:'idle' };
  let time = a.seed, breath = 0, acc = 0, spin = 0, front = 1, rear = 1, flick = 0, flickAt = 2, slide = 0;
  const T = {};
  function targets(dt) {
    const foe = a.foe, s = foe?.state ?? 'idle', t = foe?.t ?? 0, v = abs(a.speed), run = smooth(3, 5.5, v), go = smooth(.2, 1.2, v), calm = s === 'idle';
    for (const n of NAMES) T[n] = 0; T.stiff = calm ? 8 : 17; T.damp = .82; T.rate = calm ? 2 + v * 1.4 : 5; T.deep = calm ? .010 : .014; T.slide = 0; T.paw = 0; T.wide = 0;
    // 走動：由腳的真正位置推出背的屈伸和重心，所以和步伐一定同步
    const f = foot, reachF = (f[0][2] + f[1][2]) / 2 - FEET[0][1], reachH = (f[2][2] + f[3][2]) / 2 - FEET[2][1], gather = (reachH - reachF) / 2;
    T.arch = run * clamp(gather * 1.25, -.30, .34); T.pitch = run * .11 * (front - rear) - clamp(acc * .008, -.10, .10); T.y = run * (.055 * (1 - min(1, front + rear)) - .045) - go * (1 - run) * .012;
    const stepH = (f[2][2] - f[3][2]) * (1 - run), stepF = (f[0][2] - f[1][2]) * (1 - run); T.roll = -spin * v * .012 + stepH * .10; T.yaw = stepH * .12; T.neck = go * (1 - run) * (.07 + .10 * abs(stepF)) + run * .05; T.head = -run * T.pitch;
    T.turn = a.look; T.sway = sin(time * 1.7) * .08;
    if (calm || s === 'back') {
      const low = clamp((a.head - .1) / .6);   // 吃草的程度，由 beasts-mind.js 決定
      const root = low * smooth(-.2, .5, sin(time * .9)), still = 1 - go;
      T.neck += low * .50 * still + min(0, a.head) * 1.2; T.head += low * .30 * still + root * .07 * sin(time * 17); T.pitch += low * .07 * still; T.y -= low * .025 * still; T.turn += root * .16 * sin(time * 3.1); T.jaw = low * .10 * max(0, sin(time * 9)) * still;
      T.ear = low > .3 ? .15 : -.12; T.tail = .15 * sin(time * 2.3); if (s === 'back') { T.ear = .1; }
      T.x = still * .012 * sin(time * .7);   // 站着時輕輕換重心
    } else if (s === 'notice') { const k = t < .13 ? 1 : 0; T.stiff = 24; T.z = -.06 * k; T.y = .035 * k - .02; T.pitch = -.10 * k; T.neck = -.34 * k - .06; T.head = .10; T.ear = -.35; T.mane = .35; T.tail = .5; }
    else if (s === 'near' || s === 'away') { T.neck += .16; T.head -= .06; T.ear = .45; T.mane = .45; T.tail = .5; T.y -= .02; T.pitch += s === 'away' ? .05 : 0; }
    else if (s === 'warn') {
      // 高高仰身、前腿張開 → 重重踏下 → 刨地一下 → 頭甩低，鬃高過頭。由正面和草叢上方都看得到
      T.mane = 1; T.ear = .6; T.tail = .9; T.deep = .02; T.rate = 9; T.wide = 1;
      if (t < .30) { T.stiff = 17; T.damp = .72; T.pitch = -.66; T.y = .15; T.z = -.10; T.neck = -.12; T.head = .46; T.jaw = .8; T.liftL = 1; T.liftR = .85; T.arch = -.10; }
      else if (t < .40) { T.stiff = 32; T.damp = .7; T.pitch = .20; T.y = -.09; T.neck = .55; T.head = .10; T.jaw = .2; }
      else if (t < .55) { T.stiff = 22; T.pitch = .13; T.y = -.06; T.neck = .62; T.head = .06; T.paw = (t - .40) / .15; T.turn += .30 * sin((t - .40) * 42); T.tilt = .22 * sin((t - .40) * 42); }
      else { T.stiff = 24; T.pitch = .15; T.y = -.10; T.z = -.16; T.neck = .60; T.head = .02; T.arch = .16; T.x = .008 * sin(time * 70); }
    } else if (s === 'charge') { const k = 1 - smooth(.05, .22, t); T.stiff = 26; T.damp = .7; T.pitch -= .10 * k; T.z = .08 * k; T.y -= .02; T.neck += .30; T.head += -.16; T.ear = .75; T.mane = .85; T.tail = .7; T.jaw = .12; T.arch -= .12 * k; }
    else if (s === 'rest') {
      const skid = 1 - smooth(.30, .46, t); T.slide = t < .42 && old.fast ? 1 : 0;
      // 煞停：臀部下坐，前腿撐着滑行；之後低頭喘氣，最後甩頭
      T.stiff = mix(9, 20, skid); T.pitch = -.30 * skid + .03; T.y = -.060 * skid - .02; T.z = -.13 * skid; T.arch = .16 * skid; T.ear = mix(.25, -.1, skid); T.mane = mix(.25, .7, skid); T.tail = .4 * skid;
      const shake = smooth(.84, .90, t) * (1 - smooth(1.06, 1.16, t)); T.rate = mix(13, 5, skid); T.deep = mix(.034, .01, skid); T.neck = mix(.32 + .07 * sin(breath), -.16, skid) - shake * .12; T.head = mix(.02, .22, skid); T.jaw = mix(.34 + .12 * sin(breath), .1, skid); T.turn += shake * .5 * sin(time * 38); T.tilt = shake * .35 * sin(time * 38 + 1);
      if (foe.look.toss > .05 && t < .30) { T.neck = -.62; T.head = -.25; T.pitch = -.12; T.jaw = .3; T.stiff = 26; }   // 撞中人時用獠牙向上挑
    } else if (s === 'stagger') { const k = 1 - smooth(.30, .60, t), sag = smooth(.06, .20, t) * k; T.stiff = 13; T.damp = .5; T.y = -.10 * k - .09 * sag; T.neck = -.22 * k + .55 * sag + .1; T.jaw = .4 * k; T.ear = .5; T.mane = .3; T.tail = .2; T.pitch = .10 * k * (hit.z < 0 ? -1 : 1); T.roll = -.32 * k * hit.x; T.tilt = -.4 * k * hit.x; T.turn += .45 * k * hit.x; T.x = .09 * k * hit.x; }
    else if (s === 'dead') { const k = smooth(0, .34, t); T.stiff = 15; T.damp = .7; T.y = -.24 * k; T.roll = -.50 * k * (abs(hit.x) > .3 ? Math.sign(hit.x) : 1); T.pitch = .16 * k; T.neck = -.40 + .42 * k; T.jaw = .5; T.ear = .3; T.arch = .18 * k; }
  }
  const hit = { x:0, z:0 }, told = {};
  // 特效的接口。a.cue(名稱, x, y, z, 強度) 由 beasts.js 設定；名稱：rear 仰身噴氣、slam 踏地、paw 刨地、snort 低頭噴氣、kick 衝刺起步、skid 煞停、fall 倒地
  function cue(name, m, p, power) { if (!a.cue) return; const q = m ? put(m, p) : p, c = cos(a.yaw), s = sin(a.yaw), g = a.size; a.cue(name, a.x + (q[0] * c + q[2] * s) * g, a.y + q[1] * g, a.z + (-q[0] * s + q[2] * c) * g, power); }
  const NOSE = [0, .52, 1.10], BEATS = { warn:[[.10, 'rear', 1, NOSE, .8], [.36, 'slam', 0, [0, 0, .32], 1], [.44, 'paw', 0, [.16, 0, .20], .5], [.56, 'snort', 1, NOSE, 1]], charge:[[.02, 'kick', 0, [0, 0, -.5], 1]], rest:[[.03, 'skid', 0, [0, 0, .5], 1]], dead:[[.22, 'fall', 0, [0, 0, .1], .8]] };
  function beats(state, t) { if (told.state !== state || t < told.t) { told.state = state; told.n = 0; } told.t = t; const list = BEATS[state]; while (list && told.n < list.length && t >= list[told.n][0]) { const [, name, head, p, power] = list[told.n++]; if (name !== 'skid' || old.fast) cue(name, head ? bone[B.head] : null, p, power); } }
  function step(dt) {
    if (!(dt > 0)) return; time += dt;
    const c = cos(a.yaw), s = sin(a.yaw), g = a.size, L = a.foe?.look, state = a.foe?.state ?? 'idle';
    acc += ((a.speed - old.speed) / dt - acc) * (1 - exp(-dt * 12)); let dy = a.yaw - old.yaw; dy -= PI * 2 * Math.floor((dy + PI) / (PI * 2)); spin += (dy / dt - spin) * (1 - exp(-dt * 10)); old.speed = a.speed; old.yaw = a.yaw;
    if (state !== old.state) { if (old.state === 'dead') for (const n of NAMES) S[n].v = S[n].u = 0; if (state === 'rest') old.fast = abs(a.speed) > 3; old.state = state; }
    // 被打：由打的方向給各部一個衝量，重擊約大一倍
    if (L?.hit && L.hit.n !== old.hit) { old.hit = L.hit.n; const k = L.hit.power; hit.x = -sin(L.hit.angle); hit.z = -cos(L.hit.angle); S.roll.u -= hit.x * 8.5 * k; S.x.u += hit.x * 1.9 * k; S.pitch.u += hit.z * 6.5 * k; S.z.u += hit.z * 2.4 * k; S.turn.u += hit.x * 19 * k; S.tilt.u -= hit.x * 14 * k; S.neck.u += (hit.z < -.4 ? -14 : 5) * k; S.y.u -= 1.5 * k; S.jaw.u += 12 * k; S.yaw.u += hit.x * 4.5 * k; }
    // 腳：世界座標換成身體座標。煞停時四腳撐在前方滑行
    targets(dt); slide += (T.slide - slide) * (1 - exp(-dt * (T.slide ? 26 : 40)));
    let nf = 0, nh = 0;
    for (let i = 0; i < 4; i++) {
      const f = a.feet[i], [u, w] = FEET[i];
      if (T.slide && slide > .02) { const lz = w + (i < 2 ? .25 + .05 * (i ? 1 : -1) : .20), px = a.x + (u * 1.12 * c + lz * s) * g, pz = a.z + (-u * 1.12 * s + lz * c) * g, k = 1 - exp(-dt * 30); f.x += (px - f.x) * k; f.z += (pz - f.z) * k; f.y += (a.ground(f.x, f.z) - f.y) * k; f.down = true; f.s = 0; }
      const dx = (f.x - a.x) / g, dz = (f.z - a.z) / g; foot[i][0] = dx * c - dz * s; foot[i][1] = (f.y - a.y) / g; foot[i][2] = dx * s + dz * c;
      air[i] += ((f.down ? 0 : sin(PI * clamp(f.s))) - air[i]) * (1 - exp(-dt * 30)); if (f.down) i < 2 ? nf++ : nh++;
    }
    const e = 1 - exp(-dt * 22); front += (nf / 2 - front) * e; rear += (nh / 2 - rear) * e;
    breath += T.rate * dt;
    for (const n of NAMES) pull(S[n], T[n], n === 'ear' || n === 'jaw' ? 26 : n === 'turn' || n === 'tilt' ? max(12, T.stiff) : n === 'mane' ? 16 : n.startsWith('lift') ? 26 : T.stiff, n === 'mane' ? .5 : T.damp, dt);
    for (const i of [0, 1]) { const up = max(a.feet[i].down ? 0 : air[i], S[i ? 'liftR' : 'liftL'].v); if (up > .12) spread[i] += (T.wide * (up > .5 && T.wide ? .17 : .10) - spread[i]) * (1 - exp(-dt * 22)); }
    // 耳尾不定時抖動
    if ((flickAt -= dt) < 0) { flickAt = 1.2 + 3 * abs(sin(time * 7.3)); flick = 1; } flick = max(0, flick - dt * 3.2);
    build(L); beats(state, a.foe?.t ?? 0);
    // 頭和鬃的最高點，HP 條要高過它
    const high = max(put(bone[B.chest], [0, 1.12 + .10 * S.mane.v, .10])[1], put(bone[B.head], [0, .90 + .13 * S.mane.v, .62])[1], put(bone[B.head], [0, .62, 1.06])[1]) + .13; a.top += (high - a.top) * (1 - exp(-dt * (high > a.top ? 30 : 5)));
  }
  a.top = 1.22;
  const bone = []; let worst = 1, now = 1;   // worst 只供檢查：腳被拉長的最大倍數
  function build(L) {
    const v = n => S[n].v, puff = sin(breath) * T.deep, twitch = sin(flick * PI * 4) * flick;
    const base = turn([0, .60, -.02], v('pitch') + a.pitch, v('yaw'), v('roll') + a.roll); base[3] += v('x'); base[7] += v('y') + puff * .3; base[11] += v('z');
    const pelvis = mul(base, turn([0, .66, -.10], -v('arch'), 0, 0)), chest = mul(base, turn([0, .66, .02], v('arch'), 0, 0, 1 + puff)), side = [base[0], base[4], base[8]];
    let neck, head, up = 0;
    // 鼻尖和下顎不可插進地裡：太低時抬頭
    for (let n = 0; n < 4; n++) { neck = mul(chest, turn([0, .70, .36], (v('neck') - up) * .62, v('turn') * .45, v('tilt') * .4)); head = mul(neck, turn([0, .71, .54], (v('neck') - up) * .38 + v('head'), v('turn') * .55, v('tilt') * .6)); const y = min(put(head, [0, .445, 1.07])[1], put(head, [0, .41, .93])[1]); if (y > .015) break; up += (.02 - y) * 1.9; }
    bone[B.pelvis] = pelvis; bone[B.spine] = base; bone[B.chest] = chest; bone[B.neck] = neck; bone[B.head] = head; bone[B.jaw] = mul(head, turn([0, .555, .66], max(0, v('jaw')) * .75));
    for (const [i, q] of [[B.earL, 1], [B.earR, -1]]) bone[i] = mul(head, turn(J[i], -v('ear') * .9 - .10 * twitch * (q > 0 ? 1 : .3), q * v('ear') * .5, -q * (.25 * max(0, v('ear')) + (q > 0 ? .5 : -.2) * twitch)));
    const swish = v('sway') * 2 + twitch * .5 + S.yaw.u * .1; bone[B.tail] = mul(pelvis, turn(J[B.tail], v('tail') * 1.1, swish * .6, swish * .5)); bone[B.tuft] = mul(bone[B.tail], turn(J[B.tuft], -v('tail') * .5, 0, swish));
    for (let i = 0; i < 4; i++) leg(i, i < 2 ? chest : pelvis, side);
    for (let i = 0; i < BONES; i++) out.set(bone[i], i * 12);
    const k = BONES * 12; out[k] = L?.flash ?? 0; out[k + 1] = L?.burst ?? 0; out[k + 2] = L?.rage ?? 0; out[k + 3] = clamp(v('mane'), -.1, 1.2);
    // 毛尖比身體慢半拍
    out[k + 4] = -S.x.u * .04 - spin * .012 + v('sway') * .02; out[k + 5] = -S.y.u * .035; out[k + 6] = -S.z.u * .03 - clamp(a.speed, -2, 9) * .0045; out[k + 7] = sin(time * 31) * v('mane');
    out[k + 8] = hit.x; out[k + 9] = hit.z;   // 受擊的方向，閃光只落在被打的一側
  }
  // 一隻腳：蹄固定在地，前腿屈腕，後腿屈飛節
  function leg(i, trunk, side) {
    const id = B.legs[i], fore = i < 2, [r0, r1, r2, r3] = id.map(k => J[k]), F = foot[i], home = FEET[i];
    let x = F[0], y = F[1], z = F[2], fold = air[i];
    const up = fore ? max(0, S[i ? 'liftR' : 'liftL'].v) : 0; if (up > .01) { x = mix(x, home[0] * .9, up); y += .30 * up; z = mix(z, home[1] + .05, up); fold = max(fold, up * .8); }
    if (fore) x += Math.sign(home[0]) * spread[i];   // 前腿張開，只在提起時移動，所以不會滑
    if (i === 0 && T.paw > 0) { const u = T.paw, w = u < .35 ? smooth(0, .35, u) : 1 - smooth(.35, 1, u) * 1.9; z += .15 * w; const h = sin(PI * clamp(u / .5)); y += .11 * h; fold = max(fold, h * .8); }
    let start = put(trunk, r0);
    const lean = home[1] - z, tip = clamp(max(0, lean - .06) * 2.6 + fold * (fore ? .9 : .6), 0, 1.25), ct = cos(tip), st = sin(tip), hy = r3[1], hz = r3[2] - home[1] - .05, ankle = [x, y + hy * ct - hz * st, z + .05 + hy * st + hz * ct];
    const a0 = atan2(start[2] - ankle[2], start[1] - ankle[1]), l3 = len(sub(r2, r3)), rest = atan2(r2[2] - r3[2], r2[1] - r3[1]), was = atan2(r0[2] - r3[2], r0[1] - r3[1]);
    const phi = fore ? rest + (a0 - was) * .85 + fold * 1.05 : rest + (a0 - was) * .80 - fold * .45, wrist = [mix(ankle[0], start[0], .3), ankle[1] + cos(phi) * l3, ankle[2] + sin(phi) * l3];
    const l1 = len(sub(r1, r0)), l2 = len(sub(r2, r1)); let d = sub(wrist, start), D = len(d);
    // 夠不到時先讓肩胛或髖滑動，再微微伸長
    const over = D - (l1 + l2) * .985; if (over > 0) { const k = min(over, fore ? .10 : .07) / D; start = [start[0] + d[0] * k, start[1] + d[1] * k, start[2] + d[2] * k]; d = sub(wrist, start); D = len(d); }
    // 最多伸長一成，再遠時蹄離地
    const far = D - (l1 + l2) * 1.10; if (far > 0) { for (let j = 0; j < 3; j++) { const e = d[j] / D * far; wrist[j] -= e; ankle[j] -= e; } d = sub(wrist, start); D = len(d); }
    const k = max(1, D / ((l1 + l2) * .995)); if (k > worst) worst = k; if (k > max(1, now)) now = k; const p = l1 * k, q = l2 * k, dir = d.map(e => e / D), h = clamp((p * p - q * q + D * D) / (2 * D), -p, p), w = sqrt(max(0, p * p - h * h)), way = fore ? -1 : 1, n = [-dir[0] * dir[2] * way, -dir[1] * dir[2] * way, (1 - dir[2] * dir[2]) * way], nl = len(n);
    const elbow = [0, 1, 2].map(j => start[j] + dir[j] * h + n[j] / nl * w);
    bone[id[0]] = limb(r0, r1, start, elbow, side); bone[id[1]] = limb(r1, r2, elbow, wrist, side); bone[id[2]] = limb(r2, r3, wrist, ankle, side);
    const m = turn(r3, tip); m[3] += ankle[0] - r3[0]; m[7] += ankle[1] - r3[1]; m[11] += ankle[2] - r3[2]; bone[id[3]] = m;
  }
  for (const n of ['mane']) S[n].v = 0; targets(.016); build(a.foe?.look);
  return { step, out, foot, S, bone, get reach() { const r = now; now = 1; return r; } };
}
