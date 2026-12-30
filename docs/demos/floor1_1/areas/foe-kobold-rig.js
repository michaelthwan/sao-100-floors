// 狗頭人的骨架，斧兵和哨兵共用。原點在兩腳之間，+Z 朝前，左手在 +X。手和兵器先定目標，再由兩節骨反推手肘。
// AI 協作，human_reviewed: false。
import { mul, put, turn, limb, sub, len, smooth, clamp, mix, spring, pull } from './foe-rig.js?v=1';
const { sin, cos, atan2, PI, abs, min, max, exp, sqrt, hypot } = Math;
export const BONES = 22, LORD_BONES = 23;
// 0 髖 1 胸 2 頸 3 頭 4 頜 5 尾 6 7 耳 8–10 左臂 11–13 右臂 14–16 左腿 17–19 右腿 20 兵器 21 盾 22 領主的長刀
export const J = [[0, .72, 0], [0, .88, 0], [0, 1.14, .04], [0, 1.25, .09], [0, 1.27, .20], [0, .72, -.13], [.12, 1.45, .06], [-.12, 1.45, .06],
  [.215, 1.08, .01], [.33, .87, -.02], [.40, .66, .09], [-.215, 1.08, .01], [-.33, .87, -.02], [-.40, .66, .09],
  [.105, .70, 0], [.135, .40, .055], [.14, .085, -.035], [-.105, .70, 0], [-.135, .40, .055], [-.14, .085, -.035], [-.40, .66, .09], [.40, .66, .09], [-.40, .66, .09]];
export const FEET = [[.15, .02], [-.15, .02]];
const unit = v => { const l = hypot(...v) || 1; return v.map(e => e / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const spin = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[4] * v[0] + m[5] * v[1] + m[6] * v[2], m[8] * v[0] + m[9] * v[1] + m[10] * v[2]];
// 把靜止時 Y 向上、Z 向前的零件，放到 at，Y 指向 d，Z 盡量指向 e
function place(rest, at, d, e) { const y = unit(d), k = dot(e, y), z = unit([e[0] - y[0] * k, e[1] - y[1] * k, e[2] - y[2] * k]), x = cross(y, z), m = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0], q = put(m, rest); m[3] = at[0] - q[0]; m[7] = at[1] - q[1]; m[11] = at[2] - q[2]; return m; }

// 揮動的軌跡：手的位置、兵器的方向、刃的方向。t 為弧度
const down = t => ({ p:[-.22 + .16 * smooth(.3, 1.9, t), 1.02 + .44 * cos(t), .06 + .47 * sin(t)], d:[.05 + .14 * smooth(.5, 2, t), cos(t + .42), sin(t + .42)], e:[0, -sin(t + .42), cos(t + .42)] });
const across = (t, h = .92, tilt = .2) => ({ p:[-.06 + .50 * sin(t), h - .05 * sin(t), .10 + .48 * cos(t)], d:[sin(t + .25), tilt, cos(t + .25)], e:[cos(t + .25), 0, -sin(t + .25)] });
const poke = z => ({ p:[-.20, .90, z], d:[.10, .06 + .40 * max(0, z), 1], e:[0, -1, 0] });
const tuck = { p:[-.42, .92, -.04], d:[-.18, .72, .66], e:[0, -.5, .85] };
// 每招：預警時的蓄勢、出招時的軌跡（u 為 0 至 1）、上身的扭轉和前傾
const ACTS = {
  chop:{ wind:k => down(mix(.75, -.85, k)), go:u => down(mix(-.85, 2.05, u)), twist:[-.42, .38], pitch:[-.24, .40], crouch:[.02, .14] },
  sweep:{ wind:k => across(mix(-.75, -2.05, k)), go:u => across(mix(-2.05, 1.35, u)), twist:[-.72, .66], pitch:[.06, .16], crouch:[.10, .12] },
  leap:{ wind:k => down(mix(.75, -1.05, k)), go:u => down(mix(-1.05, 2.15, smooth(.25, .95, u))), twist:[-.3, .3], pitch:[.22, .46], crouch:[.24, .10], jump:.5 },
  thrust:{ wind:k => poke(mix(.2, -.22, k)), go:u => poke(mix(-.22, .66, u)), twist:[-.66, .50], pitch:[.02, .26], crouch:[.12, .15] },
  // 領主。長刀的拔刀斬、連斬、迴旋斬，和雙手舉斧的裂地
  draw:{ wind:k => across(mix(-.4, -2.35, k), .84, -.12), go:u => across(mix(-2.35, 1.45, u), .92, .06), twist:[-.86, .74], pitch:[.24, .20], crouch:[.24, .16] },
  cross:{ wind:k => across(mix(.6, 1.75, k), .98, .10), go:u => across(mix(1.75, -1.5, u), .94, .02), twist:[.66, -.62], pitch:[.08, .18], crouch:[.10, .14] },
  fell:{ wind:k => down(mix(.6, -.95, k)), go:u => down(mix(-.95, 2.0, u)), twist:[-.2, .24], pitch:[-.26, .48], crouch:[.0, .20] },
  whirl:{ wind:k => across(mix(-.6, .7, k), .80, 0), go:() => across(.7, .86, 0), twist:[.3, .3], pitch:[.20, .14], crouch:[.22, .18], whirl:1 },
  quake:{ wind:k => down(mix(.75, -1.15, k)), go:u => down(mix(-1.15, 2.2, smooth(.3, .95, u))), twist:[-.22, .24], pitch:[-.30, .56], crouch:[.26, .24], jump:.42 },
  // 盾擊、舉盾衝撞、跳開
  bash:{ wind:() => tuck, go:() => tuck, left:[[.38, 1.00, .06], [.08, 1.06, .66]], twist:[.62, -.52], pitch:[-.06, .30], crouch:[.12, .12] },
  rush:{ wind:() => tuck, go:() => tuck, left:[[.20, .98, .40], [.10, 1.00, .54]], twist:[-.16, -.22], pitch:[.26, .44], crouch:[.24, .16] },
  hop:{ wind:() => tuck, go:() => tuck, left:[[.24, .96, .38], [.24, .96, .38]], twist:[0, 0], pitch:[.24, .10], crouch:[.24, .06], jump:.34 },
  slam:{ wind:k => down(mix(.75, -1.0, k)), go:u => down(mix(-1.0, 2.12, u)), twist:[-.3, .32], pitch:[-.32, .52], crouch:[-.02, .22] },
};

const GONE = new Array(12).fill(0), BACK = place(J[22], [-.235, 1.36, -.245], [.60, -.795, -.06], [-.795, -.60, 0]);   // 收起的兵器；長刀背在背後
export function koboldBody(a, { both = false, lord = false } = {}) {
  const COUNT = lord ? LORD_BONES : BONES, out = new Float32Array((COUNT + 1) * 12), bone = [], foot = FEET.map(([x, z]) => [x, 0, z]), air = [0, 0], hit = { n:0, x:0, z:0 };
  const S = Object.fromEntries('y z pitch twist roll head look tilt jaw ears glow tail px py pz dx dy dz ex ey ez lx ly lz'.split(' ').map(n => [n, spring()])), v = n => S[n].v;
  let clock = a.seed, was = 'idle', oldYaw = a.yaw, turnRate = 0, first = true;
  a.top = both ? 1.78 : lord ? 1.86 : 1.72;
  function step(dt) {
    // 領主最後一條血時丟掉斧和盾，雙手拔出長刀
    const blade = lord && a.phase === 2; if (lord) both = blade;
    const f = a.foe, s = f?.state ?? 'idle', L = f?.look, t = f?.t ?? 0, fight = s !== 'idle' && s !== 'back' && s !== 'dead', W = f?.span, A = ACTS[W?.pose ?? f?.move] ?? ACTS.chop;
    if (s !== was) { if (was === 'dead') first = true; if (s === 'charge') a.cue?.('kick', a.x, a.y, a.z, .5); was = s; }
    clock += dt; const speed = hypot(a.speed, a.lat ?? 0), run = smooth(2.6, 5, speed), move = smooth(.05, 1.1, speed), phase = a.clock * 2 * PI, stride = sin(phase), sn = sin(a.yaw), cs = cos(a.yaw), delta = a.yaw - oldYaw; oldYaw = a.yaw;
    turnRate += (clamp(atan2(sin(delta), cos(delta)) / dt, -6, 6) - turnRate) * (1 - exp(-dt * 10));
    const breathe = sin(clock * (fight ? 4.2 : 2.1));
    if (L?.hit && L.hit.n !== hit.n) { const k = L.hit.power; hit.n = L.hit.n; hit.x = -sin(L.hit.angle); hit.z = -cos(L.hit.angle); S.twist.u += hit.x * 9 * k; S.pitch.u += hit.z * 6 * k; S.look.u += hit.x * 14 * k; S.tilt.u -= hit.x * 10 * k; S.head.u -= 8 * k; S.jaw.u += 10 * k; S.py.u -= 1.5 * k; }

    // 平常：駝背，兵器垂在身旁；交手：半蹲，兵器舉在身前
    let y = -.035 * move * abs(stride) - .03, z = 0, pitch = .13 + .16 * run, twist = .13 * stride * move, roll = -.02 * turnRate * min(2, speed), head = -.08, look = a.look * .8, tilt = 0, jaw = .05, ears = .1 + .5 * run, glow = 0, tail = .2 * run, stiff = 15, hand = 20;
    let g = { p:[-.37, .70 + .03 * stride * move, .16 - .13 * stride * move], d:both ? [-.05, .98, .20] : [-.10, -.12, 1], e:both ? [0, -.2, 1] : [0, -1, -.1] }, l = [.37, .70 - .03 * stride * move, .12 + .15 * stride * move];
    if (both) l = null;
    if (fight) {
      y -= .075; pitch += .06; jaw = .16 + .06 * breathe; ears = .5; head = -.14;
      g = both ? { p:[-.28, .74, .10 + .02 * breathe], d:[.52, .50, .69], e:[0, -.6, .7] } : { p:[-.36, .92 + .02 * breathe, .24], d:[.12, .82, .52], e:[0, -.5, .85] }; if (!both) l = [.20, .96 + .02 * breathe, .38];
    }
    if (s === 'notice') { const k = sin(PI * clamp(t / .5)); y += .10 * k; pitch = -.12; head = -.38; jaw = .5; ears = -.3; g = both ? { p:[-.34, 1.0, .18], d:[.1, 1, .1], e:[0, 0, 1] } : { p:[-.42, 1.28, .12], d:[-.3, .95, .1], e:[0, 0, 1] }; stiff = 18; }
    else if (s === 'warn' && W) { const k = smooth(0, .62, t / W.warn), shake = .012 * sin(t * 46) * smooth(.45, 1, t / W.warn); g = A.wind(k); g.p[0] += shake; twist = A.twist[0] * k; pitch = mix(pitch, A.pitch[0], k); y = -.03 - A.crouch[0] * k; z = -.07 * k; glow = smooth(.12, .5, t / W.warn); jaw = .5 * k; head = -.16 - .1 * k; look = -A.twist[0] * k * .8; ears = .9; hand = 22; stiff = 19; if (!both) l = A.left ? mix3([.30, .94, .34], A.left[0], k) : [.30, .94, .34 + .08 * k]; }
    else if (s === 'charge' && W) {
      // 在命中的一刻，兵器剛好掃到正前方
      const at = W.swing?.at ?? W.charge * .5, u = t < at ? .56 * smooth(0, 1, t / at) ** 1.5 : .56 + .44 * smooth(0, 1, (t - at) / max(.05, (W.follow ?? W.charge - at) * .8)), k = smooth(.05, .8, u);
      g = A.go(u); twist = mix(A.twist[0], A.twist[1], k); pitch = mix(A.pitch[0], A.pitch[1], k); y = -.03 - mix(A.crouch[0], A.crouch[1], k) + (A.jump ? A.jump * sin(PI * clamp(t / (at * 1.1))) : 0); z = .09 * k; glow = 1 - .6 * u; jaw = .75; head = -.12; look = -twist * .7; ears = 1; hand = 60; stiff = 34; if (!both) l = A.left ? mix3(A.left[0], A.left[1], k) : mix3([.30, .94, .42], [.46, .80, -.10], k);
    } else if (s === 'rest' && W) { const k = 1 - smooth(.25, .85, t / W.rest); if (k > 0) { const e = A.go(1); g = { p:mix3(g.p, e.p, k), d:mix3(g.d, e.d, k), e:mix3(g.e, e.e, k) }; } twist = A.twist[1] * k; pitch = mix(pitch, A.pitch[1], k); y -= A.crouch[1] * k; jaw = .35 + .15 * sin(clock * 7); head = .10 * k; hand = 13; stiff = 12; if (!both) l = mix3(l, [.42, .74, .02], k); }
    else if (s === 'roar') { const k = smooth(0, .25, t) * (1 - smooth(1.35, 1.75, t)); y += .03 * k; pitch = mix(pitch, -.34, k); head = -.55 * k; jaw = .95 * k + .05 * sin(clock * 38) * k; ears = -.4; twist = .05 * sin(clock * 33) * k; glow = .5 * k; tail = .8 * k; if (blade) { const q = smooth(.45, 1.0, t); g = { p:mix3([-.24, 1.30, -.12], [-.44, 1.20, .16], q), d:mix3([-.35, .92, .1], [-.55, .8, .24], q), e:[0, -.4, .9] }; } else { g = { p:[-.52, 1.12, .10], d:[-.55, .80, .2], e:[0, 0, 1] }; l = [.54, 1.10, .10]; } stiff = 14; hand = 16; }
    else if (s === 'stagger') { const k = 1 - smooth(.25, .6, t); pitch = -.30 * k; twist = hit.x * .5 * k; y -= .12 * k; z = -.10 * k; head = -.35 * k; look = hit.x * .5 * k; jaw = .7 * k; ears = .9; g = { p:[-.46, .82, -.02], d:[-.6, .5, .4], e:[0, 0, 1] }; if (!both) l = [.46, .98, .06]; stiff = 17; }
    else if (s === 'dead') { const k = smooth(0, .3, t); y = -.42 * k; pitch = -.62 * k; twist = hit.x * .5 * k; head = -.5 * k; jaw = .8; z = -.16 * k; g = { p:[-.50, .95, -.12], d:[-.7, .4, -.2], e:[0, 0, 1] }; if (!both) l = [.50, 1.0, -.08]; stiff = 18; hand = 16; }

    const pose = { y, z, pitch, twist, roll, head, look, tilt, jaw, ears, glow, tail, px:g.p[0], py:g.p[1], pz:g.p[2], dx:g.d[0], dy:g.d[1], dz:g.d[2], ex:g.e[0], ey:g.e[1], ez:g.e[2] }; if (l) Object.assign(pose, { lx:l[0], ly:l[1], lz:l[2] });
    for (const key in pose) { if (first) { S[key].v = pose[key]; S[key].u = 0; continue; } const arm = key.length === 2 && 'pdel'.includes(key[0]); pull(S[key], pose[key], arm ? hand : key === 'jaw' || key === 'glow' ? 28 : stiff, arm ? .92 : key === 'tail' || key === 'ears' ? .6 : .82, dt); }
    first = false;

    // 髖在下、胸在上，前傾由兩節分擔
    const hips = turn(J[0], v('pitch') * .35 + a.pitch * .3, v('twist') * .3, v('roll') * .5); hips[7] += v('y') + .006 * breathe; hips[11] += v('z') - .05 * v('pitch');
    bone[0] = hips; bone[1] = mul(hips, turn(J[1], v('pitch') * .65, v('twist') * .7, v('roll') * .5, 1 + .008 * breathe));
    bone[2] = mul(bone[1], turn(J[2], -v('pitch') * .35 + v('head') * .4, v('look') * .45, v('tilt') * .4)); bone[3] = mul(bone[2], turn(J[3], -v('pitch') * .35 + v('head') * .6, v('look') * .55, v('tilt') * .6));
    bone[4] = mul(bone[3], turn(J[4], max(0, v('jaw')) * .75)); bone[5] = mul(hips, turn(J[5], .25 * sin(clock * 2.1) * .3 - v('tail'), .28 * sin(clock * 2.7 + a.seed) + .06 * turnRate));
    for (const i of [6, 7]) { const e = i === 6 ? 1 : -1; bone[i] = mul(bone[3], turn(J[i], -.45 * v('ears') + .05 * sin(clock * 3 + i) ** 9, 0, -e * .5 * v('ears'))); }

    // 右手和兵器
    const D = unit(spin(bone[1], [v('dx'), v('dy'), v('dz')])), E = spin(bone[1], [v('ex'), v('ey'), v('ez')]), side = [hips[0], hips[4], hips[8]]; let grip = put(bone[1], [v('px'), v('py'), v('pz')]);
    // 兵器的尖端不可插入地面
    const reach = blade ? 1.5 : both ? 1.02 : lord ? .74 : .5, low = grip[1] + D[1] * reach; if (low < .06) { const lift = .06 - low; D[1] += lift / reach; const n = hypot(...D); D[0] /= n; D[1] /= n; D[2] /= n; }
    grip = arm(11, grip, -1, side); bone[20] = blade ? GONE : place(J[20], grip, D, E); if (lord) bone[22] = blade ? place(J[22], grip, D, E) : mul(bone[1], BACK); bone[13] = place(J[13], grip, D, E);
    // 左手：哨兵握住長柄，斧兵持盾
    let left = both ? [0, 1, 2].map(k => grip[k] + D[k] * (blade ? -.24 : .42)) : put(bone[1], [v('lx'), v('ly'), v('lz')]); left = arm(8, left, 1, side);
    const out3 = unit(spin(bone[1], [.25, 0, 1])), up3 = spin(bone[1], [-.15, 1, .1]); bone[10] = both ? place(J[10], left, D, E) : place(J[10], left, up3, out3); bone[21] = blade ? GONE : both ? bone[10] : place(J[21], left, up3, out3);

    for (let i = 0; i < 2; i++) {
      const p = a.feet[i], dx = (p.x - a.x) / a.size, dz = (p.z - a.z) / a.size; foot[i][0] = dx * cs - dz * sn; foot[i][1] = (p.y - a.y) / a.size + (A.jump && s === 'charge' ? max(0, v('y')) * .8 : 0); foot[i][2] = dx * sn + dz * cs;
      air[i] += ((p.down ? 0 : sin(PI * p.s)) - air[i]) * (1 - exp(-dt * 30)); leg(i ? 17 : 14, foot[i], air[i], i ? -1 : 1, side);
    }
    if (A.whirl && s === 'charge') { const arc = W.swing.trace, q = turn([0, 0, 0], 0, arc.angle(t) - arc.from); for (let i = 0; i < COUNT; i++) if (bone[i] !== GONE) bone[i] = mul(q, bone[i]); }
    for (let i = 0; i < COUNT; i++) out.set(bone[i], i * 12);
    out.set([L?.flash ?? 0, L?.burst ?? 0, L?.rage ?? 0, v('glow'), -.006 * turnRate, 0, -.004 * speed, lord && !blade ? 1 : 0, hit.x, hit.z, 0, 0], COUNT * 12);
    const top = put(bone[3], [0, both ? 1.74 : 1.66, .08])[1] + .1; a.top += (top - a.top) * (1 - exp(-dt * 12));
  }
  const mix3 = (p, q, k) => [mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)];
  // 兩節骨。hint 為關節拱出的方向，傳回末端實際到達的位置
  function solve(start, end, l1, l2, hint) {
    let d = sub(end, start), D = len(d); const most = (l1 + l2) * 1.12; if (D > most) { const k = most / D; end = start.map((e, j) => e + d[j] * k); d = sub(end, start); D = len(d); }
    const k = max(1, D / ((l1 + l2) * .995)), p = l1 * k, q = l2 * k, dir = d.map(e => e / D), h = clamp((p * p - q * q + D * D) / (2 * D), -p, p), w = sqrt(max(0, p * p - h * h)), c = dot(hint, dir), n = unit([hint[0] - dir[0] * c, hint[1] - dir[1] * c, hint[2] - dir[2] * c]);
    return [start.map((e, j) => e + dir[j] * h + n[j] * w), end];
  }
  function arm(i, target, s, side) {
    const start = put(bone[1], J[i]), [elbow, end] = solve(start, target, len(sub(J[i + 1], J[i])), len(sub(J[i + 2], J[i + 1])), spin(bone[1], [s * .75, -.75, -.45]));
    bone[i] = limb(J[i], J[i + 1], start, elbow, side); bone[i + 1] = limb(J[i + 1], J[i + 2], elbow, end, side); return end;
  }
  function leg(i, F, lift, s, side) {
    const start = put(bone[0], J[i]), tip = lift * .55, ankle = [F[0], F[1] + J[i + 2][1] + .03 * lift, F[2] - .055], [knee, end] = solve(start, ankle, len(sub(J[i + 1], J[i])), len(sub(J[i + 2], J[i + 1])), [s * .28, 0, 1]);
    bone[i] = limb(J[i], J[i + 1], start, knee, side); bone[i + 1] = limb(J[i + 1], J[i + 2], knee, end, side); const m = turn(J[i + 2], tip, s * .16); m[3] += end[0] - J[i + 2][0]; m[7] += end[1] - J[i + 2][1]; m[11] += end[2] - J[i + 2][2]; bone[i + 2] = m;
  }
  step(1 / 60);
  return { step, out, bone, S };
}
