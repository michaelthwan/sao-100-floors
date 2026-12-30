// 各式野怪共用的骨架計算，沿用本層 boar-rig 的 3×4 矩陣。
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
export { mul, put, turn, limb, sub, len, smooth, clamp, mix, spring, pull };
