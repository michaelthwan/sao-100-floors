// 城牆、城門、護城河的碰撞實體。尺寸和 gate.js 的模型一致，格式見 walk.js。
const { sin, cos, PI, sqrt, abs } = Math;
const rad = d => d * PI / 180;

export function gateSolids({ town, gates, posts, edges, banks, HALF, STAIR, LANDING, R, H, arcaded, lamps }) {
  const out = [], near = (d, g = 0) => abs((d - g + 540) % 360 - 180);
  // 以方位 d 的局部座標加入一件。z 為負的離心距離
  const put = (kind, d, x, z, size, y0, y1, turn = 0) => {
    const t = -rad(d);
    out.push({ kind, x:x * cos(t) + z * sin(t), z:-x * sin(t) + z * cos(t), ...(kind === 'drum' ? { r:size[0] } : { w:size[0], d:size[1], turn:t + turn }), y0, y1 });
  };
  // 一段環帶：角度 a 至 b、半徑 r0 至 r1
  const arc = (a, b, r0, r1, y0, y1) => put('box', (a + b) / 2, 0, -(r0 + r1) / 2 * cos(rad((b - a) / 2)), [2 * r1 * sin(rad((b - a) / 2)) + .05, r1 - r0], y0, y1);
  const holes = [[LANDING[0] + .05, LANDING[1] - .1], [360 - LANDING[1] + .1, 360 - LANDING[0] - .05]];

  // ---- 城牆、走道、兩側女牆
  for (const [a, b] of edges) {
    const m = (a + b) / 2;
    arc(a, b, arcaded(a, b) ? 493.55 : 494.1, 507, 0, H);
    arc(a, b, 505.75, 506.95, 27.9, 33);
    if (!arcaded(a, b) && b - a > 2.5 && Math.round(a) % 6) put('box', a, 0, -493.9, [3.4, 1.4], 0, 28);
    let from = a;
    for (const [p, q] of holes) if (p > a && q < b) { arc(from, p, 493.75, 494.6, 28.9, 31.1); from = q; }
    arc(from, b, 493.75, 494.6, 28.9, 31.1);
  }
  for (const d of posts) {
    put('box', d, 0, -499.7, [13.8, 18.4], 0, 29.95);
    put('box', d, 0, -507.25, [14, 3.1], 29.9, 34.8);
    put('box', d, 0, -492.85, [14, 4], 29.9, near(d) < 60 ? 34.8 : 33.2);
  }
  for (const [d, r] of lamps) put('box', d, 0, -r, [.3, .3], 31, 32.8);

  // ---- 石階：斜面供行走，下方實心，外側有欄
  for (const s of [-1, 1]) {
    const n = 16, [low, high] = STAIR, r0 = 490.9, r1 = 494.7;
    for (let i = 0; i < n; i++) {
      const a = low + (high - low) * i / n, b = low + (high - low) * (i + 1) / n, d = s * (a + b) / 2, l = rad(abs(b - a)) * r1 + .12, y0 = H * i / n, y1 = H * (i + 1) / n;
      const pad = (l - rad(abs(b - a)) * r1) / 2 / l * (y1 - y0);
      put('ramp', d, 0, -(r0 + r1) / 2, [r1 - r0, l], y0 - pad, y1 + pad, s > 0 ? PI / 2 : -PI / 2);
      if (y0 > .6) put('box', d, 0, -(r0 + r1) / 2, [l, r1 - r0], 0, y0 - .1);
      put('box', d, 0, -491.1, [l, .4], 0, y1 + .95);
    }
    const mid = s * (LANDING[0] + LANDING[1]) / 2, wide = rad(LANDING[1] - LANDING[0]) * r1;
    put('box', mid, 0, -(r0 + r1) / 2, [wide, r1 - r0], 0, H);
    put('box', mid, 0, -491.1, [wide, .4], H, H + 1.1);
    put('box', s * LANDING[0], 0, -492.8, [.4, 3.8], H, H + 1.1);
    put('box', s * low, 0, -491.3, [1.5, 1.5], 0, 2.3);
  }

  // ---- 城門
  const tx = town.tower * sin(rad(HALF)) / rad(HALF), tz = -sqrt(R * R - tx * tx);
  for (const g of gates) {
    const box = (x, z, w, d, y0, y1, turn) => put('box', g, x, z, [w, d], y0, y1, turn);
    for (const s of [-1, 1]) {
      const x = s * tx, drum = (r, y0, y1) => put('drum', g, x, tz, [r], y0, y1);
      drum(11.9, -4, 1.5); drum(11, 1.4, 4.4); drum(10.1, 4.3, H + .25);
      // 塔內通道兩側實心，寬 2.4 公尺
      for (const q of [-1, 1]) for (let i = 0; i < 5; i++) {
        const z0 = 1.2 + i * 1.85, half = sqrt(Math.max(1, 10.9 ** 2 - (z0 + .9) ** 2));
        box(x, tz + q * (z0 + .925), half * 2, 1.86, H, 33.3);
      }
      drum(11.2, 33.2, 37);
      for (const [r, y] of [[12.4, 37.6], [10.6, 40], [8.6, 43.4], [6.4, 47.4], [4, 51.8], [1.6, 56]]) drum(r, 36.8, y);
      // 門樓牆身、前後門面、門扇
      box(s * 16.5, (-506.5 - 491) / 2, 15, 15.5, 0, H);
      box(s * 11.5, -507.8, 5, 2.8, 0, 21.4);
      box(s * 11.1, -489.95, 4.2, 2.2, 0, 20.4);
      box(s * (8.52 - 3.9 * sin(rad(4))), -501.6 + 3.9 * cos(rad(4)), .42, 7.9, 0, 11, -s * rad(4));
      for (const z of [-505.7, -491.9]) box(s * 8.8, z, .5, .9, 0, 7.4);
      // 橋欄、橋頭柱、翼牆
      box(s * 9.62, -522.1, .7, 26.2, -3, 1.25);
      for (const [z, w, h] of [[-510, 1.5, 2.7], [-522, 1.25, 2.2], [-535, 1.5, 2.7]]) box(s * 9.7, z, w, w, -3, h);
      box(s * (9.9 + sin(.5) * 2.8), -536 - cos(.5) * 2.8, .75, 5.7, 0, 1.1, -s * .5);
      box(s * (9.9 + sin(.5) * 5.6), -536 - cos(.5) * 5.6, 1.2, 1.2, 0, 1.8);
      box(s * 11.55, -489.4, 4.7, 3.1, 0, .12);
    }
    box(0, -499, 48, 16, 17, H + .2);
    box(0, -507.05, 47, .85, H - 1, 33);
    box(0, -490.55, 47, .85, H - 1, g ? 31.6 : 33);
  }

  // ---- 護城河，連同牆腳走不進去的草帶。不設頂面，由空中落下時會移到岸邊
  for (const [a, b] of banks) arc(a, b, 506.95, 535.9, -4, 1e4);
  return out;
}
