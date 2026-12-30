// 農舍。露木、灰泥、石腳，配厚茅草頂或陶瓦頂。局部座標 +Z 為正面，屋脊沿 X。
import * as THREE from 'three';
import { PAINT, PLASTER, STONE, TILE, THATCH, WOOD, METAL, GLAZE, LEAF } from './horunka-tools.js?v=2';

const { sin, cos, hypot, PI, abs, max, min, round, floor } = Math;
const OAK = '#785536', DARK = '#5e422d', PALE = '#8e6a45', ROCK = '#9c9180', IRON = '#3c4247', STRAW = '#b0925e';

// 屋頂。以 v 由簷口 0 到屋脊 1；hip 為茅草山牆上部的斜切
export function roof(m, { w, d, h, rise, kind, tile, ox = kind === 'thatch' ? .75 : .55, oz = kind === 'thatch' ? .7 : .6, seed }, random) {
  const thatch = kind === 'thatch', X = w / 2, Z = d / 2, k = rise / Z, thick = thatch ? .42 : .15, L = X + ox, W = Z + oz, low = h - oz * k, top = h + rise, slope = hypot(1, k), ph = seed * 1.7;
  const vh = thatch ? .60 : 1, hip = thatch ? 1.55 : 0, up = thick * slope, sag = thatch ? .24 : .11, surf = thatch ? THATCH : TILE, hex = thatch ? STRAW : tile;
  const end = v => L - hip * max(0, (v - vh) / (1 - vh || 1));
  const bow = (x, v) => -sag * (1 - (x / L) ** 2) * v + (thatch ? (.075 * sin(x * .9 + ph) + .045 * sin(x * 2.3 + ph * 3) - .10 * (1 - (x / L) ** 2)) * (1 - v) + .03 * sin(x * 3.1 + ph * 2) : .012 * sin(x * 2.2 + ph));
  // 外皮在 v 處的點。茅草簷口圓而略翹
  const skin = (x, v, s) => { const round = thatch ? .16 * max(0, 1 - v * 9) : 0; return [x, low + (top - low) * v + up * (thatch && v > .93 ? 1 - (v - .93) * 3 : 1) + bow(x, v) - round, s * W * (1 - v) + s * (thatch ? -.05 * max(0, 1 - v * 9) : 0)]; };
  const under = (x, v, s) => [x, low + (top - low) * v + bow(x, v), s * W * (1 - v)];
  const run = v => v * W * slope;
  m.far(() => {
    for (const s of [1, -1]) {
      m.sheet(thatch ? 20 : 10, thatch ? 11 : 5, (u, v) => { const x = (u * 2 - 1) * end(v), p = skin(x, v, s); return [...p, x + ph * 3, run(v)]; }, hex, { surf, flip:s < 0 });
      // 簷口的厚度
      m.sheet(thatch ? 20 : 6, thatch ? 4 : 1, (u, v) => { const x = (u * 2 - 1) * L, a = under(x, 0, s), b = skin(x, 0, s), out = thatch ? .10 * sin(v * PI) - .06 * (1 - v) : 0, low = thatch ? -.07 * (1 - v) * (1 + .5 * sin(x * 5.1 + ph)) : 0; return [x, a[1] + (b[1] - a[1]) * v + low, a[2] + (b[2] - a[2]) * v + s * out, x, v * .3]; }, thatch ? '#94774a' : hex, { surf:thatch ? THATCH : WOOD, flip:s < 0 });
      for (const e of [1, -1]) m.sheet(1, 5, (u, v) => { const t = v * vh, a = under(e * L, t, s), b = skin(e * L, t, s); return [e * L, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, u * .4, run(t)]; }, thatch ? '#94774a' : OAK, { surf:thatch ? THATCH : WOOD, flip:s * e < 0 });
    }
    if (thatch) for (const e of [1, -1]) {
      m.sheet(8, 4, (u, v) => { const t = vh + (1 - vh) * v, s = u * 2 - 1, p = skin(e * end(t), t, 1); return [p[0] + e * .16 * (1 - s * s) * (1 - v), p[1] - .10 * (1 - s * s) * (1 - v), p[2] * s, p[2] * s, run(t)]; }, STRAW, { surf, flip:e > 0 });
      m.sheet(6, 1, (u, v) => { const s = u * 2 - 1, p = skin(e * L, vh, 1); return [e * (X - .1 + (ox + .1 + .16 * (1 - s * s)) * v), p[1] - .10 * (1 - s * s) * v, p[2] * s, p[2] * s, v]; }, '#7f6641', { surf, flip:e < 0 });
    }
  });
  // 簷底
  for (const s of [1, -1]) m.sheet(4, 1, (u, v) => { const x = (u * 2 - 1) * L, p = under(x, v * vh, s); return [...p, x, run(v)]; }, thatch ? '#6f5836' : PALE, { surf:thatch ? THATCH : WOOD, flip:s > 0 });
  if (thatch) {
    // 屋脊的扇邊草束和壓條
    const cap = end(1) + .22, teeth = 9;
    for (const s of [1, -1]) m.sheet(36, 2, (u, v) => {
      const x = (u * 2 - 1) * cap, cut = .20 + .07 * abs(sin((u * teeth) * PI)), q = v > .9 ? 0 : v > .4 ? cut : cut + .004, p = skin(min(end(1 - q), max(-end(1 - q), x)), 1 - q, s);
      return [x * (abs(x) > end(1 - q) ? 1 : 1), p[1] + (v < .4 ? -.02 : v > .9 ? .16 : .10), p[2] * 1.02, x * 1.6, q * 4 + v * .3];
    }, '#a38650', { surf, flip:s < 0 });
    m.fine(() => {
      for (const s of [1, -1]) { let last = null; for (let i = 0; i <= 18; i++) { const x = (i / 9 - 1) * (end(.9) - .1), p = skin(x, i % 2 ? .955 : .85, s); p[1] += .13; if (last) m.rod(last, p, .035, .035, '#6d4d2a'); last = p; }
        for (const v of [.955, .85]) { const a = skin(-end(.9), v, s), b = skin(end(.9), v, s), c = skin(0, v, s); for (const p of [a, b, c]) p[1] += .14; m.rod(a, c, .035, .035, '#7a5832'); m.rod(c, b, .035, .035, '#7a5832'); } }
    });
  } else {
    // 脊瓦、封簷板
    const n = Math.round(L * 2 / .42);
    for (let i = 0; i < n; i++) { const x = -L + (i + .5) * L * 2 / n; m.add(new THREE.CylinderGeometry(.15, .165, .46, 6, 1, true, 0, PI).rotateZ(PI / 2).rotateX(PI / 2 * 0), hex, { surf:0, tone:.3, x, y:top + up - .07 + bow(x, 1), z:0, rx:-PI / 2 + PI / 2 }); }
    for (const e of [1, -1]) for (const s of [1, -1]) m.rod(under(e * (L + .02), 0, s).map((v, i) => i === 1 ? v + .06 : v), under(e * (L + .02), 1, s).map((v, i) => i === 1 ? v + .06 : v), .07, .26, OAK);
  }
  // 茅草簷口垂下的草束，長短不一
  if (thatch) m.fine(() => {
    const straw = (p, d, l, hex) => { const w = .010 + random() * .018, g = new THREE.BufferGeometry(), [x, y, z] = p, [dx, dy, dz] = d, tx = abs(dz) > abs(dx) ? 1 : 0, tz = 1 - tx, q = (random() - .5) * .10; g.setAttribute('position', new THREE.Float32BufferAttribute([x - w * tx, y, z - w * tz, x + w * tx, y, z + w * tz, x + dx * l + q * tx, y + dy * l, z + dz * l + q * tz], 3)); m.add(g, hex, { surf:PAINT, tone:.35 }); };
    const hues = ['#8f7645', '#7a623a', '#9d834d', '#665130'];
    for (const s of [1, -1]) { for (let i = 0, n = round(L * 2 / .045); i < n; i++) { const x = -L + (i + random()) * L * 2 / n, a = under(x, 0, s), b = skin(x, 0, s), v = random() * .55; straw([x, a[1] + (b[1] - a[1]) * v - .02, a[2] + (b[2] - a[2]) * v + s * (.10 * sin(v * PI) - .06 * (1 - v) + .006)], [0, -.9, s * .32], .10 + random() * .16, hues[i % 4]); }
      for (const e of [1, -1]) for (let i = 0; i < 130; i++) { const t = random() * vh, a = under(e * L, t, s), b = skin(e * L, t, s), v = random() * .6; straw([e * (L + .006), a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * v], [e * .12, -.95, s * .10], .10 + random() * .14, hues[i % 4]); } }
  });
  // 椽頭
  m.fine(() => { for (const s of [1, -1]) for (let i = 0, n = Math.round(w / .8); i <= n; i++) { const x = -X + i * w / n; m.rod([x, h - .06, s * Z], [x, low - .02 + bow(x, 0), s * (W - .1)], .09, .12, DARK); } });
  return { L, W, low, top, slope, up, k, gable:h + rise * (vh - oz / W * vh) , cut:thatch ? skin(L, vh, 1)[1] + .02 : null };
}

function windowAt(m, u, y, w, h, z, { shutter, lit, box, random, wall }) {
  m.far(() => m.add(new THREE.PlaneGeometry(w, h), '#1c2a30', { surf:GLAZE, glow:-lit, x:u, y, z:z + .015 }));
  // 框深 17 公分，玻璃退在裏面
  for (const s of [1, -1]) { m.hewn(u + s * (w / 2 + .065), y, z, .14, h + .1, .17, DARK); m.add(new THREE.PlaneGeometry(.17, h).rotateY(-s * PI / 2), DARK, { surf:WOOD, x:u + s * w / 2, y, z:z + .085 }); }
  m.hewn(u, y + h / 2 + .08, z, w + .42, .17, .23, DARK); m.beam(u, y - h / 2 - .05, z + .14, w + .44, .11, .30, OAK);
  if (wall) m.cast(1, (p, v) => [u + (p - .5) * (w + .44), y - h / 2 - .05 + (v - .5) * .1], z, .28, wall.eave, wall.half, wall.hex);
  m.box(u, y, z + .035, .05, h, .05, PALE); m.box(u, y + h * .12, z + .035, w, .045, .05, PALE);
  // 木窗扉：三塊直板、兩條橫檔和鐵鉸，開合角度略有不同
  for (const s of [1, -1]) {
    const open = .12 + random() * .25;
    m.group(u + s * (w / 2 + .15), y, z + .15, s * -open, () => {
      for (let i = 0; i < 3; i++) m.hewn(s * w * (.09 + i * .165), 0, -.02, w * .16, h + .02 - (i === 1 ? .025 : 0), .045, shutter, { tone:.24 }); m.add(new THREE.PlaneGeometry(w * .5, h).rotateY(PI), shutter, { surf:WOOD, along:1, x:s * w * .25, z:-.02 });
      m.fine(() => { for (const k of [-.32, .32]) { m.box(s * w * .25, h * k, .035, w * .46, .09, .03, shutter, { tone:.3 }); m.box(s * w * .13, h * k, .056, w * .24, .03, .012, IRON, { surf:METAL }); } });
    });
  }
  if (box) {
    m.box(u, y - h / 2 - .22, z + .29, w + .12, .2, .26, PALE); m.fine(() => { for (const s of [1, -1]) m.rod([u + s * w * .35, y - h / 2 - .3, z + .38], [u + s * w * .35, y - h / 2 - .56, z + .02], .05, .06, DARK); });
    m.fine(() => flowers(m, random, w * 1.05, (t) => [u + (t - .5) * w, y - h / 2 - .09, z + .30], 13));
  }
}
const BLOOMS = ['#d8493c', '#f0c23c', '#f3e9dc', '#d978a6', '#7b6bc4'];
export function leaf(m, x, y, z, l, w, yaw, tilt, hex, more = {}) {
  const a = sin(yaw), b = cos(yaw), c = cos(tilt), s = sin(tilt), p = new Float32Array(18), q = new Float32Array(18);
  const at = [x, y, z, x + a * l * .5 * c + b * w / 2, y + l * .5 * s, z + b * l * .5 * c - a * w / 2, x + a * l * c, y + l * s * .8, z + b * l * c, x + a * l * .5 * c - b * w / 2, y + l * .5 * s, z + b * l * .5 * c + a * w / 2];
  const n = more.normal ?? [a * .35, .93, b * .35];
  // 兩個三角形：0 1 2、0 2 3
  for (let i = 0; i < 6; i++) { const from = (i < 3 ? i : i === 3 ? 0 : i - 2) * 3, o = i * 3; for (let k = 0; k < 3; k++) { p[o + k] = at[from + k]; q[o + k] = n[k]; } }
  const g = { attributes:{ position:{ array:p, count:6 }, normal:{ array:q } } };
  m.add(g, hex, { surf:LEAF, smooth:true, along:0, tone:.3, extra:.008, ...more });
}
export function flowers(m, random, wide, place, n, hue = null) {
  const kind = hue ?? BLOOMS[Math.floor(random() * BLOOMS.length)];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = place((i + random() * .8) / n), a = random() * 6.3;
    for (let k = 0; k < 2; k++) leaf(m, x, y, z, .2, .1, a + k * 2.6, .5 + random() * .6, '#5e8a34');
    const r = .055 + random() * .03, h = .08 + random() * .12, px = x + (random() - .5) * .1, pz = z + (random() - .5) * .12;
    for (let k = 0; k < 2; k++) leaf(m, px - r * sin(a + k * 1.57), y + h, pz - r * cos(a + k * 1.57), r * 2, r * 1.5, a + k * 1.57, .15, kind, { extra:.012 });
  }
}

// 一面牆的木構架。openings 為 [中心, 寬, 種類]
function frame(m, len, z, y0, y1, openings, opt, random) {
  const H = len / 2, sill = y0 + .92, head = min(y1 - .28, y0 + 2.12), door = openings.find(o => o[2] === 'door'), face = { eave:opt.eave, half:H - .02, hex:opt.wall };
  // 木料凸出灰泥 9 至 15 公分，各帶一條影
  const put = (x, y, w, h, out, hex = DARK, cut = 0) => { m.hewn(x, y, z, w, h, out, hex); m.cast(1, (u, v) => [x + (u - .5) * w, y - h / 2 + cut + v * (h - cut)], z, out, face.eave, face.half, face.hex); };
  const curve = (a, b, bulge, w, out, hex = OAK) => { const g = m.bent(a, b, z, bulge, w, out, hex); m.cast(4, (u, v) => g(u, .5 - v), z, out, face.eave, face.half, face.hex); };
  const rail = (y, t, cut, out) => { const spans = cut && door ? [[-H, door[0] - door[1] / 2 - .1], [door[0] + door[1] / 2 + .1, H]] : [[-H, H]]; for (const [a, b] of spans) if (b - a > .1) cut ? m.hewn((a + b) / 2, y, z, b - a, t, out, DARK) : put((a + b) / 2, y, b - a, t, out); };
  rail(y0 + .06, .22, true, .15); rail(y1 - .1, .22, false, .14);
  const posts = [-H + .10, H - .10]; for (const [u, w] of openings) posts.push(u - w / 2 - .20, u + w / 2 + .20);
  posts.sort((a, b) => a - b);
  const all = [posts[0]], gaps = [];
  for (let i = 1; i < posts.length; i++) {
    const a = posts[i - 1], b = posts[i], opening = openings.some(o => o[0] > a && o[0] < b), n = opening ? 1 : max(1, Math.round((b - a) / 1.35));
    for (let k = 1; k <= n; k++) { all.push(a + (b - a) * k / n); if (!opening) gaps.push([a + (b - a) * (k - 1) / n, a + (b - a) * k / n]); else { const o = openings.find(o => o[0] > a && o[0] < b); if (o[2] !== 'door') put(o[0], sill - .18, b - a, .14, .10); } }
  }
  for (const u of all) { put(u, (y0 + y1) / 2, .19, y1 - y0 - .1, .12, DARK, .2); m.fine(() => { m.peg(u, y0 + .1, z + .15); m.peg(u, y1 - .1, z + .14); }); }
  // 較寬的空格放彎木斜撐，隔格加一條橫木
  gaps.forEach(([a, b], i) => { if (b - a < .7) return; const k = (a + b) / 2 < 0 ? 1 : -1, lo = y0 + .18, hi = y1 - .22; curve([k > 0 ? a + .1 : b - .1, lo], [k > 0 ? b - .1 : a + .1, hi], k * .20, .13, .09); if (i % 2) put((a + b) / 2, (lo + hi) / 2, b - a, .12, .08, OAK); m.fine(() => { m.peg(k > 0 ? a + .16 : b - .16, lo + .14, z + .09); m.peg(k > 0 ? b - .16 : a + .16, hi - .14, z + .09); }); });
  for (const [u, w, kind] of openings) {
    if (kind === 'door') doorAt(m, u, w, y0 - .06, z, opt, random);
    else windowAt(m, u, (sill + head) / 2, w, head - sill, z, { shutter:opt.shutter, lit:random() < .78 ? .75 + random() * .6 : .04, box:opt.boxes && random() < .7, random, wall:face });
  }
}
export function lantern(m, x, y, z) {
  m.box(x, y, z, .15, .22, .15, '#ffd9a0', { surf:METAL * 0, glow:-5.5, tone:0 }); m.box(x, y - .13, z, .21, .04, .21, IRON, { surf:METAL });
  m.add(new THREE.ConeGeometry(.17, .14, 4).rotateY(PI / 4), IRON, { surf:METAL, x, y:y + .18, z });
  for (const a of [1, -1]) for (const b of [1, -1]) m.box(x + a * .085, y, z + b * .085, .022, .24, .022, IRON, { surf:METAL });
}
function doorAt(m, u, w, y, z, opt, random) {
  const H = 2.12;
  if (!opt.hole) {
    m.far(() => m.box(u, y + H / 2, z + .02, w, H, .06, '#6a4329', { along:1 }));
    m.fine(() => { for (let i = 1; i < 6; i++) m.box(u - w / 2 + i * w / 6, y + H / 2, z + .055, .018, H, .012, '#2c1d13'); for (const k of [.4, 1.7]) m.box(u - .06, y + k, z + .065, w * .82, .07, .025, IRON, { surf:METAL }); m.add(new THREE.TorusGeometry(.055, .013, 5, 10), IRON, { surf:METAL, x:u + w * .34, y:y + 1.05, z:z + .09 }); });
  }
  for (const s of [1, -1]) { m.beam(u + s * (w / 2 + .09), y + H / 2, z + .09, .2, H + .1, .24, OAK); m.fine(() => m.rod([u + s * w / 2, y + H - .34, z + .16], [u + s * (w / 2 - .30), y + H - .01, z + .16], .09, .10, OAK)); }
  m.beam(u, y + H + .11, z + .11, w + .66, .24, .30, OAK); m.fine(() => { for (const s of [1, -1]) m.peg(u + s * (w / 2 + .1), y + H + .1, z + .26); });
  m.box(u, .06, z + .45, w + .5, .16, .72, '#a79c88', { surf:STONE });
  m.rod([u + w / 2 + .3, y + 2.12, z + .05], [u + w / 2 + .3, y + 2.12, z + .42], .05, .05, IRON, { surf:METAL }); lantern(m, u + w / 2 + .3, y + 1.88, z + .4);
}
// 毛石煙囪，傳回煙口高度
function chimney(m, x, z, y0, y1, random) {
  let y = y0; const n = Math.ceil((y1 - y0) / .5);
  m.far(() => m.box(x, (y0 + y1) / 2, z, .82, y1 - y0, .82, ROCK, { surf:STONE }));
  m.box(x, y1 + .04, z, 1.02, .16, 1.02, '#aba08b', { surf:STONE }); m.box(x, y1 + .2, z, .84, .18, .84, ROCK, { surf:STONE });
  m.drum(x, y1 + .28, z, .22, .36, '#9a5a3c', 10, .18); m.drum(x, y1 + .62, z, .15, .03, '#1a1512', 10);
  return [x, y1 + .75, z];
}

export function woodpile(m, random, x, y, z, w, rows) {
  for (let r = 0; r < rows; r++) for (let i = 0, n = Math.floor(w / .2) - r % 2; i < n; i++) {
    const s = .085 + random() * .02, a = x - w / 2 + .1 + i * .2 + (r % 2) * .1, b = y + .1 + r * .17;
    m.add(new THREE.CylinderGeometry(s, s, .5 + random() * .08, 6).rotateX(PI / 2).rotateZ(random()), i * 7 % 3 ? '#8a6843' : '#75532f', { surf:WOOD, tone:.35, along:2, x:a, y:b, z:z + (random() - .5) * .05 });
  }
}

// 整棟農舍。傳回煙口和門燈（局部座標）
export function house(m, h, random) {
  const { w, d, floors = 1 } = h, X = w / 2, Z = d / 2, y0 = .42, split = floors > 1 ? 2.75 : h.h, opt = { shutter:h.shutter, boxes:true, hole:h.hole, wall:h.wall, eave:h.h };
  const R = roof(m, { ...h, kind:h.roof }, random), wall = { surf:PLASTER, extra:h.h, tone:0 };
  m.far(() => {
    if (h.hole) { // 只有村屋有真的門洞，在東面山牆
      const [u, hw] = h.hole, t = .22;
      m.box(0, h.h / 2, Z - t / 2, w, h.h, t, h.wall, wall); m.box(0, h.h / 2, -Z + t / 2, w, h.h, t, h.wall, wall); m.box(-X + t / 2, h.h / 2, 0, t, h.h, d - .02, h.wall, wall);
      const a = -u - hw / 2, b = -u + hw / 2;
      m.box(X - t / 2, h.h / 2, (-Z + a) / 2, t, h.h, a + Z, h.wall, wall); m.box(X - t / 2, h.h / 2, (Z + b) / 2, t, h.h, Z - b, h.wall, wall); m.box(X - t / 2, (h.h + 2.18) / 2, (a + b) / 2, t, h.h - 2.18, hw, h.wall, wall);
    } else { m.box(0, h.h / 2, 0, w, h.h, d, h.wall, wall); if (floors > 1) m.box(0, (split + h.h) / 2, 0, w + .3, h.h - split, d + .5, h.wall, wall); }
    // 山牆
    const top = R.cut ? min(h.rise, R.cut - h.h) : h.rise, half = Z * (1 - top / h.rise), shape = new THREE.Shape([[-Z, 0], [Z, 0], [half, top], [-half, top]].map(p => new THREE.Vector2(...p)));
    for (const e of [1, -1]) { const push = floors > 1 ? .15 : 0; m.add(new THREE.ExtrudeGeometry(shape, { depth:.2, bevelEnabled:false }).rotateY(PI / 2), h.wall, { surf:PLASTER, extra:h.h + h.rise + 1, x:e > 0 ? X - .2 + push : -X - push, y:h.h - .02 }); }
  });
  // 石腳，門前留空
  const door = [...h.front, ...h.right ?? []].find(o => o[2] === 'door'), stone = (a, b, z) => { m.far(() => m.box((a + b) / 2, .14, z - .02, b - a, .52, .14, '#7d7466', { surf:STONE }));
    // 一塊塊的石腳，大小和突出各不同
    for (let r = 0; r < 2; r++) { let x = a; while (x < b - .05) { const w = min(b - x, .32 + random() * .34), l = b - x - w < .18 ? b - x : w; m.hewn(x + l / 2, .02 + r * .27, z + .04, l - .02, .26, .06 + random() * .06, ['#a79c88', '#958b7a', '#b3a893', '#8b8376'][floor(random() * 4)], { surf:PAINT, tone:.16, rough:1.5 }); x += l; } } };
  const sides = [[0, w, Z, h.front], [PI, w, Z, h.back ?? [[-w * .28, 1], [w * .2, 1]]], [PI / 2, d, X, h.right ?? [[d * .18, .9]]], [-PI / 2, d, X, h.left ?? [[-d * .15, .9]]]];
  for (const [ry, len, off, list] of sides) m.group(0, 0, 0, ry, () => {
    const gate = list.find(o => o[2] === 'door');
    if (gate) { stone(-len / 2 - .05, gate[0] - gate[1] / 2 - .1, off + .03); stone(gate[0] + gate[1] / 2 + .1, len / 2 + .05, off + .03); } else stone(-len / 2 - .05, len / 2 + .05, off + .03);
    frame(m, len, off, y0, split, list, opt, random);
    if (floors > 1) {
      const out = ry === 0 || abs(ry) > 3 ? .25 : .15, l = len + (out > .2 ? .3 : .5);
      m.beam(0, split, off + out, l + .1, .26, .22, OAK); m.fine(() => { for (let i = 0, n = Math.round(l / .75); i <= n; i++) m.box(-l / 2 + .1 + i * (l - .2) / n, split - .16, off + out * .6, .14, .15, .4 + out, DARK); });
      frame(m, l, off + out, split + .1, h.h, list.map(([u, ww]) => [u, min(ww, 1.05)]), { ...opt, boxes:ry === 0 }, random);
    }
  });
  // 山牆的構架
  for (const e of [1, -1]) m.group(0, 0, 0, e * PI / 2, () => {
    const z = X + (floors > 1 ? .15 : 0) + .03, up = v => h.h + h.rise * v, half = v => Z * (1 - v), lim = R.cut ? .62 : .96;
    const at = z - .03, put = (x, y, w, hh, out) => { m.hewn(x, y, at, w, hh, out, DARK); m.cast(1, (u, v) => [x + (u - .5) * w, y + (v - .5) * hh], at, out, h.h + h.rise + 1, max(.1, half((y - hh / 2 - h.h) / h.rise) - .04), h.wall); };
    put(0, up(.03), d + .1, .22, .15); put(0, up(.36), half(.36) * 2, .16, .12); put(0, up(lim / 2), .19, h.rise * lim, .12);
    for (const s of [1, -1]) { m.rod([s * half(.02), up(.02), z + .02], [s * half(lim), up(lim), z + .02], .16, .19, DARK); put(s * half(.36) * .62, up(.19), .15, h.rise * .3, .11); const a = [s * half(.36) * .62, up(.08)], b = [s * .10, up(.34)], g = m.bent(a, b, at, s * -.16, .13, .09, OAK); m.cast(4, (u, v) => g(u, .5 - v), at, .09, h.h + h.rise + 1, half(.36), h.wall); m.fine(() => { m.peg(s * half(.36) * .62, up(.33), at + .11); m.peg(s * half(.36) * .62, up(.06), at + .14); m.peg(0, up(.36) + s * .04, at + .12); }); }
    if (!R.cut) for (const s of [1, -1]) m.box(s * .36, up(.53), z + .02, .42, .5, .06, h.shutter, { along:1 });
  });
  // 煙囪貼着背面，穿出屋頂
  const smoke = [];
  if (h.chimney !== undefined) smoke.push(chimney(m, h.chimney, -Z * .42, h.h, R.top + .85, random));
  // 門廊
  if (h.porch) {
    const [u, ww] = door, a = ww / 2 + .75, zz = Z + 1.75;
    for (const s of [1, -1]) { m.beam(u + s * a, 1.2, zz, .17, 2.4, .17, OAK); m.box(u + s * a, .1, zz, .3, .22, .3, ROCK, { surf:STONE }); m.rod([u + s * a, 1.75, zz], [u + s * (a - .5), 2.33, zz], .1, .1, OAK); m.rod([u + s * a, 2.42, zz], [u + s * a, 2.62, Z], .13, .13, OAK); }
    m.beam(u, 2.42, zz, a * 2 + .4, .17, .17, OAK);
    m.sheet(4, 2, (s, v) => { const x = u + (s * 2 - 1) * (a + .4); return [x, 2.42 + v * .72 - .04 * sin(s * PI), zz + .4 - v * 2.1, x, v * 2.2]; }, h.tile ?? '#8d5f45', { surf:h.roof === 'thatch' ? THATCH : TILE });
    m.sheet(1, 1, (s, v) => { const x = u + (1 - s * 2) * (a + .4); return [x, 2.33 + v * .72, zz + .4 - v * 2.1, x, v]; }, PALE, { surf:WOOD });
    m.box(u, 2.35, zz + .4, a * 2 + .8, .1, .05, OAK);
  }
  // 側面的柴棚
  if (h.shed) m.group(h.shed * X, 0, 0, h.shed * PI / 2, () => {
    const out = 2.1, half = d * .36;
    for (const s of [1, -1]) { m.beam(s * half, 1, out - .15, .15, 2, .15, OAK); m.rod([s * half, 1.98, out], [s * half, 2.55, .02], .12, .12, OAK); }
    m.beam(0, 2, out - .15, half * 2 + .5, .14, .14, OAK);
    m.sheet(3, 1, (s, v) => { const x = (s * 2 - 1) * (half + .3); return [x, 1.98 + v * .72, out + .2 - v * 2.2, v * 2.3, x]; }, '#80664a', { surf:WOOD });
    m.sheet(1, 1, (s, v) => { const x = (1 - s * 2) * (half + .3); return [x, 1.9 + v * .72, out + .2 - v * 2.2, v * 2, x]; }, PALE, { surf:WOOD });
    m.fine(() => woodpile(m, random, 0, .02, .5, half * 1.8, 6)); m.box(0, .5, .5, half * 1.7, .96, .4, '#5d4229');
  });
  const lamp = [door[0] + door[1] / 2 + .3, Z + .4];
  return { smoke, lamp, roof:R };
}
