// 農舍。露木、灰泥、石腳，配厚茅草頂或陶瓦頂。局部座標 +Z 為正面，屋脊沿 X。
import * as THREE from 'three';
import { PLASTER, STONE, TILE, THATCH, WOOD, METAL, GLAZE, LEAF } from './horunka-tools.js?v=1';

const { sin, cos, hypot, PI, abs, max, min } = Math;
const OAK = '#785536', DARK = '#5e422d', PALE = '#8e6a45', ROCK = '#9c9180', IRON = '#3c4247', STRAW = '#b0925e';

// 屋頂。以 v 由簷口 0 到屋脊 1；hip 為茅草山牆上部的斜切
export function roof(m, { w, d, h, rise, kind, tile, ox = kind === 'thatch' ? .75 : .55, oz = kind === 'thatch' ? .7 : .6, seed }, random) {
  const thatch = kind === 'thatch', X = w / 2, Z = d / 2, k = rise / Z, thick = thatch ? .42 : .15, L = X + ox, W = Z + oz, low = h - oz * k, top = h + rise, slope = hypot(1, k), ph = seed * 1.7;
  const vh = thatch ? .60 : 1, hip = thatch ? 1.55 : 0, up = thick * slope, sag = thatch ? .16 : .09, surf = thatch ? THATCH : TILE, hex = thatch ? STRAW : tile;
  const end = v => L - hip * max(0, (v - vh) / (1 - vh || 1));
  const bow = (x, v) => -sag * (1 - (x / L) ** 2) * v + (thatch ? .05 * sin(x * 1.3 + ph) * (1 - v) + .03 * sin(x * 3.1 + ph * 2) : .012 * sin(x * 2.2 + ph));
  // 外皮在 v 處的點。茅草簷口圓而略翹
  const skin = (x, v, s) => { const round = thatch ? .16 * max(0, 1 - v * 9) : 0; return [x, low + (top - low) * v + up * (thatch && v > .93 ? 1 - (v - .93) * 3 : 1) + bow(x, v) - round, s * W * (1 - v) + s * (thatch ? -.05 * max(0, 1 - v * 9) : 0)]; };
  const under = (x, v, s) => [x, low + (top - low) * v + bow(x, v), s * W * (1 - v)];
  const run = v => v * W * slope;
  m.far(() => {
    for (const s of [1, -1]) {
      m.sheet(thatch ? 16 : 10, thatch ? 9 : 5, (u, v) => { const x = (u * 2 - 1) * end(v), p = skin(x, v, s); return [...p, x + ph * 3, run(v)]; }, hex, { surf, flip:s < 0 });
      // 簷口的厚度
      m.sheet(thatch ? 16 : 6, 1, (u, v) => { const x = (u * 2 - 1) * L, a = under(x, 0, s), b = skin(x, 0, s); return [x, a[1] + (b[1] - a[1]) * v, a[2] + (b[2] - a[2]) * v, x, v * .3]; }, thatch ? '#94774a' : hex, { surf:thatch ? THATCH : WOOD, flip:s < 0 });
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
  // 椽頭
  m.fine(() => { for (const s of [1, -1]) for (let i = 0, n = Math.round(w / .8); i <= n; i++) { const x = -X + i * w / n; m.rod([x, h - .06, s * Z], [x, low - .02 + bow(x, 0), s * (W - .1)], .09, .12, DARK); } });
  return { L, W, low, top, slope, up, k, gable:h + rise * (vh - oz / W * vh) , cut:thatch ? skin(L, vh, 1)[1] + .02 : null };
}

function windowAt(m, u, y, w, h, z, { shutter, lit, box, random }) {
  m.far(() => m.add(new THREE.PlaneGeometry(w, h), '#1c2a30', { surf:GLAZE, glow:-lit, x:u, y, z:z + .015 }));
  for (const s of [1, -1]) m.beam(u + s * (w / 2 + .05), y, z + .05, .12, h + .1, .15, DARK);
  m.beam(u, y + h / 2 + .06, z + .06, w + .36, .14, .18, DARK); m.beam(u, y - h / 2 - .05, z + .09, w + .4, .1, .26, OAK);
  m.box(u, y, z + .035, .05, h, .05, PALE); m.box(u, y + h * .12, z + .035, w, .045, .05, PALE);
  // 木窗扉，開合角度略有不同
  for (const s of [1, -1]) {
    const open = .12 + random() * .25;
    m.group(u + s * (w / 2 + .12), y, z + .1, s * -open, () => {
      m.box(s * w * .25, 0, 0, w * .5, h + .02, .045, shutter, { along:1 });
      m.fine(() => { for (const k of [-.32, .32]) m.box(s * w * .25, h * k, .035, w * .46, .09, .03, shutter, { tone:.3 }); });
    });
  }
  if (box) {
    m.box(u, y - h / 2 - .2, z + .24, w + .12, .2, .26, PALE);
    m.fine(() => flowers(m, random, w * 1.05, (t) => [u + (t - .5) * w, y - h / 2 - .07, z + .26], 13));
  }
}
const BLOOMS = ['#d8493c', '#f0c23c', '#f3e9dc', '#d978a6', '#7b6bc4'];
export function leaf(m, x, y, z, l, w, yaw, tilt, hex, more = {}) {
  const a = sin(yaw), b = cos(yaw), c = cos(tilt), s = sin(tilt), g = new THREE.BufferGeometry();
  const at = [x, y, z, x + a * l * .5 * c + b * w / 2, y + l * .5 * s, z + b * l * .5 * c - a * w / 2, x + a * l * c, y + l * s * .8, z + b * l * c, x + a * l * .5 * c - b * w / 2, y + l * .5 * s, z + b * l * .5 * c + a * w / 2];
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(i => at.slice(i * 3, i * 3 + 3)), 3));
  const n = more.normal ?? [a * .35, .93, b * .35];
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3, 4, 5].flatMap(() => n), 3));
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
  const H = len / 2, sill = y0 + .92, head = min(y1 - .28, y0 + 2.12), door = openings.find(o => o[2] === 'door');
  const rail = (y, t, cut) => { const spans = cut && door ? [[-H, door[0] - door[1] / 2 - .1], [door[0] + door[1] / 2 + .1, H]] : [[-H, H]]; for (const [a, b] of spans) if (b - a > .1) m.beam((a + b) / 2, y, z + .03, b - a, t, .13, DARK); };
  rail(y0 + .06, .2, true); rail(y1 - .1, .2, false);
  const posts = [-H + .08, H - .08]; for (const [u, w] of openings) posts.push(u - w / 2 - .17, u + w / 2 + .17);
  posts.sort((a, b) => a - b);
  const all = [posts[0]], gaps = [];
  for (let i = 1; i < posts.length; i++) {
    const a = posts[i - 1], b = posts[i], opening = openings.some(o => o[0] > a && o[0] < b), n = opening ? 1 : max(1, Math.round((b - a) / 1.35));
    for (let k = 1; k <= n; k++) { all.push(a + (b - a) * k / n); if (!opening) gaps.push([a + (b - a) * (k - 1) / n, a + (b - a) * k / n]); else { const o = openings.find(o => o[0] > a && o[0] < b); if (o[2] !== 'door') m.beam(o[0], sill - .16, z + .03, b - a, .13, .12, DARK); } }
  }
  for (const u of all) m.beam(u, (y0 + y1) / 2, z + .035, .17, y1 - y0 - .1, .14, DARK);
  // 斜撐只放在較寬的空格
  m.fine(() => { gaps.forEach(([a, b], i) => { if (b - a < .7) return; const k = (a + b) / 2 < 0 ? 1 : -1, lo = y0 + .15, hi = y1 - .2; m.rod([k > 0 ? a + .08 : b - .08, lo, z + .02], [k > 0 ? b - .08 : a + .08, hi, z + .02], .1, .13, OAK); if (i % 2) m.beam((a + b) / 2, (lo + hi) / 2, z + .02, b - a, .11, .09, OAK); }); });
  for (const [u, w, kind] of openings) {
    if (kind === 'door') doorAt(m, u, w, y0 - .06, z, opt, random);
    else windowAt(m, u, (sill + head) / 2, w, head - sill, z, { shutter:opt.shutter, lit:random() < .78 ? .75 + random() * .6 : .04, box:opt.boxes && random() < .7, random });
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
  for (const s of [1, -1]) m.beam(u + s * (w / 2 + .09), y + H / 2, z + .06, .2, H + .1, .22, OAK);
  m.beam(u, y + H + .11, z + .07, w + .62, .22, .26, OAK);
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
  const { w, d, floors = 1 } = h, X = w / 2, Z = d / 2, y0 = .42, split = floors > 1 ? 2.75 : h.h, opt = { shutter:h.shutter, boxes:true, hole:h.hole };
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
  const door = [...h.front, ...h.right ?? []].find(o => o[2] === 'door'), stone = (a, b, z, len) => m.box((a + b) / 2, .16, z, b - a, .56, .16, ROCK, { surf:STONE });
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
    m.beam(0, up(.03), z, d + .1, .2, .14, DARK); m.beam(0, up(.36), z, half(.36) * 2, .15, .12, DARK); m.beam(0, up(lim / 2), z, .17, h.rise * lim, .12, DARK);
    for (const s of [1, -1]) { m.rod([s * half(.02), up(.02), z], [s * half(lim), up(lim), z], .12, .17, DARK); m.beam(s * half(.36) * .62, up(.19), z, .13, h.rise * .3, .11, OAK); }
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
