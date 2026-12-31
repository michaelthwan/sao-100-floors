// 托爾巴納的房屋：石砌底層、外挑的木架樓層、簷口外翹的陡瓦頂。局部座標 +Z 為正面。
import * as THREE from 'three';
import { spun, PAINT, PLASTER, STONE, TILE, WOOD, METAL, GLAZE, CLOTH, BLOCK, OAK, DARK, PALE, IRON, CREAM, GREY, CARVE } from './tolbana-kit.js';
import { flowers, leaf } from '../../shared/villages/horunka-house.js';

const { sin, cos, PI, hypot, abs, max, min, round, floor } = Math;
export const GROUND = 2.95, UPPER = 2.5;
export const size = h => { const H = GROUND + UPPER * h.up, across = h.ridge === 'x' ? h.d + (h.up ? .6 : 0) : h.w + (h.up ? .3 : 0), length = h.ridge === 'x' ? h.w + (h.up ? .3 : 0) : h.d + (h.up ? .6 : 0); return { H, across, length, rise:min(5.2, across * .60) }; };

// 屋頂，屋脊沿 X。山牆頂部斜切，簷口平緩外翹
export function roof(m, { across, length, H, rise, hex, trim, seed, hip = .9 }) {
  const Z = across / 2, X = length / 2, W = Z + .62, L = X + .5, low = H - .50, top = H + rise, VH = .72, f = v => v - .30 * v * (1 - v);
  const end = v => L - hip * max(0, (v - VH) / (1 - VH)), sag = x => -.07 * (1 - (x / L) ** 2), y = (x, v) => low + (top - low) * f(v) + sag(x) * v, run = v => v * hypot(W, top - low);
  m.far(() => { for (const s of [1, -1]) {
    m.sheet(8, 7, (u, v) => { const x = (u * 2 - 1) * end(v); return [x, y(x, v) + .17, s * W * (1 - v), x + seed * 3, run(v)]; }, hex, { surf:TILE, flip:s < 0 });
    m.sheet(1, 4, (u, v) => { const t = v * VH, x = (u * 2 - 1) * L; return [x, y(x, t), s * W * (1 - t), x, run(t)]; }, PALE, { surf:WOOD, flip:s > 0 });
    m.sheet(4, 1, (u, v) => { const x = (u * 2 - 1) * L; return [x, y(x, 0) + .17 * v, s * W, x, v * .2]; }, trim, { surf:WOOD, flip:s < 0 });
    for (const e of [1, -1]) for (let i = 0; i < 3; i++) { const p = i / 3 * VH, q = (i + 1) / 3 * VH; m.rod([e * (L + .02), y(L, p) + .06, s * W * (1 - p)], [e * (L + .02), y(L, q) + .06, s * W * (1 - q)], .08, .27, trim); }
  }
  for (const e of [1, -1]) {
    m.sheet(4, 2, (u, v) => { const t = VH + (1 - VH) * v, k = u * 2 - 1; return [e * end(t), y(L, t) + .17, k * W * (1 - t), k * 2, v * 1.6]; }, hex, { surf:TILE, flip:e > 0 });
    m.rod([e * (L + .02), y(L, VH) + .06, -W * (1 - VH)], [e * (L + .02), y(L, VH) + .06, W * (1 - VH)], .08, .2, trim);
  }
  m.rod([-end(1) - .05, top + .16, 0], [end(1) + .05, top + .16, 0], .3, .22, hex, { surf:PAINT, round:6 }); });
  m.fine(() => { for (let i = 0, n = round(end(1) * 2 / .5); i < n; i++) m.add(new THREE.TorusGeometry(.165, .03, 4, 6, PI).rotateY(PI / 2), hex, { x:-end(1) + (i + .5) * end(1) * 2 / n, y:top + .16 }); for (const s of [1, -1]) for (let i = 0, n = round(X * 2 / .9); i <= n; i++) { const x = -X + i * X * 2 / n; m.rod([x, H - .06, s * (Z - .02)], [x, low + .02, s * (W - .1)], .1, .13, DARK); } });
  return { W, L, low, top, y, f, VH, Z, X };
}
export const roofY = (R, z, x = 0) => { const v = max(0, 1 - abs(z) / R.W); return R.y(x, v) + .17; };

// 山牆：灰泥面和木構架。z 為外面的位置
function gable(m, R, z, H, wall, wood, shutter, big) {
  const n = 5, pts = []; for (let i = 0; i <= n; i++) { const k = R.Z * (1 - i / n * (1 - .30)); pts.push([k, R.y(R.L, 1 - k / R.W) - H]); }
  const shape = new THREE.Shape([[R.Z, 0], ...pts, ...pts.slice().reverse().map(([a, b]) => [-a, b]), [-R.Z, 0]].map(p => new THREE.Vector2(...p)));
  m.add(new THREE.ExtrudeGeometry(shape, { depth:.2, bevelEnabled:false, curveSegments:1 }), wall, { surf:PLASTER, extra:H + 9, y:H - .02, z:z - .2 });
  const top = pts[n][1], half = v => { const y = v * top; for (let i = 1; i <= n; i++) if (pts[i][1] >= y) { const a = pts[i - 1], b = pts[i]; return a[0] + (b[0] - a[0]) * (y - a[1]) / max(.01, b[1] - a[1]); } return pts[n][0]; };
  const eave = H + 9, beam = (x, y, w, h, out = .11) => { m.hewn(x, H + y, z, w, h, out, wood); return [x, y, w, h, out]; }, shade = ([x, y, w, h, out]) => m.tier(1, () => m.cast(1, (u, v) => [x + (u - .5) * w, H + y + (v - .5) * h], z, out, eave, half(max(0, y / top)) - .05, wall));
  shade(beam(0, .1, R.Z * 2 + .1, .24, .15)); shade(beam(0, top * .5, half(.5) * 2, .18, .12)); shade(beam(0, top - .08, half(1) * 2, .16));
  // 彎木沿山牆兩坡拱起，節點有木釘
  for (const s of [1, -1]) { shade(beam(s * half(.5) * .62, top * .28, .16, top * .42));
    for (const [a, b, k] of [[[s * half(.5) * .62, top * .07], [s * half(.12) * .92, top * .36], -.16], [[s * .30, top * .54], [s * half(.8) * .82, top * .92], .13]]) { const at = m.bent([a[0], H + a[1]], [b[0], H + b[1]], z, s * k, .13, .09, wood); m.tier(1, () => m.cast(3, (u, v) => at(u, .5 - v), z, .09, eave, half(.5), wall)); }
    m.fine(() => { m.peg(s * half(.5) * .62, H + top * .5, z + .12); m.peg(s * half(.5) * .62, H + .1, z + .15); m.peg(s * half(1) * .8, H + top - .08, z + .11); }); }
  if (big) { pane(m, 0, H + top * .29, .85, top * .30, z, { lit:.9, wood, shutter:null, wall:{ eave:H + 9, half:2, hex:wall } }); m.beam(0, H + top + .32, z + .55, .2, .22, 1.3, wood); m.fine(() => { m.rod([0, H + top + .25, z + 1.05], [0, H + top - .15, z + 1.05], .03, .03, '#c2a672'); m.add(new THREE.TorusGeometry(.09, .025, 5, 9), IRON, { surf:METAL, y:H + top - .22, z:z + 1.05 }); }); }
  else m.box(0, H + top * .29, z + .02, .5, .55, .07, shutter, { along:1 });
}

// 窗。stone 為石框；其餘為木框
export function pane(m, u, y, w, h, z, { lit = .8, wood = DARK, shutter = null, stone = null, box = false, random = Math.random, wall = null } = {}) {
  m.far(() => m.add(new THREE.PlaneGeometry(w, h), '#22323a', { surf:GLAZE, glow:-lit, x:u, y, z:z + .02 }));
  // 框深 17 公分，玻璃退在裏面
  const c = stone ?? wood, t = stone ? .2 : .13;
  if (stone) {
    // 石框：每邊三塊長短相間，楣石中央有拱心石
    for (const s of [1, -1]) { for (let i = 0; i < 3; i++) m.hewn(u + s * (w / 2 + t / 2 + (i % 2) * .035), y - h / 2 + (i + .5) * h / 3, z, t + (i % 2) * .07, h / 3 - .012, .17, c, { surf:CARVE, tone:.22 }); m.add(new THREE.PlaneGeometry(.17, h).rotateY(-s * PI / 2), c, { surf:CARVE, x:u + s * w / 2, y, z:z + .085 }); }
    for (const s of [1, -1]) m.hewn(u + s * (w / 4 + .16), y + h / 2 + .13, z, w / 2 + .10, .26, .19, c, { surf:CARVE, tone:.2 }); m.hewn(u, y + h / 2 + .15, z, .24, .34, .25, c, { surf:CARVE });
    m.add(new THREE.PlaneGeometry(w, .18).rotateX(PI / 2), c, { surf:CARVE, x:u, y:y + h / 2, z:z + .09 }); m.tab(u, y - h / 2 - .06, z + .14, w + .5, .13, .30, c, { surf:CARVE });
  } else {
    for (const s of [1, -1]) { m.hewn(u + s * (w / 2 + t / 2), y, z, t, h + .1, .17, c); m.add(new THREE.PlaneGeometry(.17, h).rotateY(-s * PI / 2), c, { surf:WOOD, x:u + s * w / 2, y, z:z + .085 }); }
    m.tab(u, y + h / 2 + .07, z + .11, w + .40, .15, .23, c); m.tab(u, y - h / 2 - .06, z + .14, w + .38, .11, .30, c);
  }
  m.strip(u, y, z + .03, .055, h, .07, PALE); m.strip(u, y + h * .14, z + .03, w, .05, .07, PALE);
  if (wall && !stone) for (const [a, b, k, d] of [[u, y - h / 2 - .06, w + .38, .28], ...shutter ? [] : [[u - w / 2 - t / 2, y, 0, .17], [u + w / 2 + t / 2, y, 0, .17]]]) m.cast(1, (p, v) => [a + (p - .5) * (k || t), b + (v - .5) * (k ? .11 : h)], z, d, wall.eave, wall.half, wall.hex);
  if (shutter) for (const s of [1, -1]) m.group(u + s * (w / 2 + t + .02), y, z + .15, -s * (.12 + random() * .3), () => {
    // 三塊直板、兩條橫檔和鐵鉸
    for (let i = 0; i < 3; i++) m.hewn(s * w * (.09 + i * .16), 0, -.02, w * .155, h + .04 - (i === 1 ? .02 : 0), .045, shutter, { tone:.22 }); m.add(new THREE.PlaneGeometry(w * .48, h).rotateY(PI), shutter, { surf:WOOD, x:s * w * .25, z:-.02, along:1 });
    m.fine(() => { for (const k of [-.32, .32]) { m.tab(s * w * .25, h * k, .035, w * .44, .085, .03, shutter, { tone:.35 }); m.tab(s * w * .13, h * k, .056, w * .24, .03, .012, IRON, { surf:METAL }); } });
  });
  if (box) { m.tab(u, y - h / 2 - .26, z + .30, w + .2, .22, .28, PALE); m.fine(() => { for (const s of [1, -1]) m.rod([u + s * w * .35, y - h / 2 - .36, z + .4], [u + s * w * .35, y - h / 2 - .62, z + .02], .05, .06, wood); flowers(m, random, w, k => [u + (k - .5) * w, y - h / 2 - .12, z + .31], 11); }); }
}
export function lamp(m, x, y, z) {
  m.box(x, y, z, .2, .3, .2, '#ffcf8a', { surf:PAINT, glow:-5, tone:0 }); m.box(x, y - .17, z, .28, .05, .28, IRON, { surf:METAL }); m.add(new THREE.ConeGeometry(.22, .2, 4).rotateY(PI / 4), IRON, { surf:METAL, x, y:y + .24, z });
  m.fine(() => { for (const a of [1, -1]) for (const b of [1, -1]) m.box(x + a * .11, y, z + b * .11, .025, .32, .025, IRON, { surf:METAL }); });
}
// 拱頂的木門，石框
export function door(m, u, z, stone, hex, open = false) {
  const w = 1.3, h = 2.15;
  if (!open) { m.box(u, h / 2, z + .02, w, h, .08, hex, { along:1 }); m.fine(() => { for (let i = 1; i < 5; i++) m.box(u - w / 2 + i * w / 5, h / 2, z + .065, .02, h, .015, '#2b1c12'); for (const k of [.45, 1.65]) m.box(u - .08, k, z + .075, w * .8, .08, .025, IRON, { surf:METAL }); m.add(new THREE.TorusGeometry(.06, .015, 5, 9), IRON, { surf:METAL, x:u + .42, y:1.05, z:z + .1 }); }); }
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) m.hewn(u + s * (w / 2 + .13 + (i % 2) * .05), .27 + i * .54, z, .28 + (i % 2) * .1, .525, .22, stone, { surf:CARVE, tone:.2 });
  for (let i = -2; i <= 2; i++) m.hewn(u + i * .37, h + .16 + (i ? 0 : .05), z, .36, .34 + (i ? 0 : .1), .24 + (i ? 0 : .05), stone, { surf:CARVE, tone:.2, rz:-i * .05 });
  m.box(u, .04, z + .5, w + .7, .2, .9, GREY, { surf:STONE });
  m.rod([u + w / 2 + .5, 2.5, z + .03], [u + w / 2 + .5, 2.5, z + .42], .05, .05, IRON, { surf:METAL }); lamp(m, u + w / 2 + .5, 2.2, z + .42);
}
// 招牌，掛在鐵臂上
function sign(m, u, y, z, kind) {
  m.rod([u, y, z], [u, y, z + 1.25], .05, .05, IRON, { surf:METAL }); m.rod([u, y - .5, z], [u, y, z + .6], .035, .035, IRON, { surf:METAL });
  for (const k of [.45, 1.1]) m.rod([u, y, z + k], [u, y - .18, z + k], .02, .02, IRON, { surf:METAL });
  m.group(u, y - .62, z + .78, PI / 2, () => {
    m.add(new THREE.CylinderGeometry(.46, .46, .07, 16).rotateX(PI / 2), '#6b4a2e', { surf:WOOD }); m.add(new THREE.TorusGeometry(.46, .035, 5, 18), IRON, { surf:METAL });
    for (const s of [1, -1]) { const q = s * .05, G = '#f0c768', b = (x, yy, w, h) => m.box(x, yy, q, w, h, .04, G, { surf:PAINT, tone:0 });
      if (kind === 'mug') { b(-.05, -.02, .32, .38); b(-.05, .2, .38, .08); m.add(new THREE.TorusGeometry(.1, .03, 4, 9), G, { x:.16, y:-.02, z:q }); }
      else if (kind === 'bed') { b(0, -.08, .56, .1); b(-.27, 0, .06, .34); b(.27, -.06, .06, .22); b(-.15, .02, .18, .1); }
      else if (kind === 'bread') { m.add(new THREE.SphereGeometry(.26, 9, 6).scale(1.15, .62, .15), G, { z:q }); for (const k of [-.1, 0, .1]) m.box(k, .02, q * 1.5, .03, .2, .04, '#8a5a2c', { surf:PAINT, rz:-.4 }); }
      else { b(-.02, .08, .56, .13); b(0, -.05, .18, .18); b(0, -.17, .38, .08); } }
  });
}
export function awning(m, x, y, z, w, out, hex) {
  const n = round(w / .42); for (let i = 0; i < n; i++) { const a = x - w / 2 + i * w / n, b = a + w / n; m.sheet(1, 3, (u, v) => { const X = a + (b - a) * u; return [X, y - (1 - v) * .75 - .06 * sin(v * PI), z + (1 - v) * out, X, v]; }, i % 2 ? '#f0e5cc' : hex, { surf:CLOTH }); m.box((a + b) / 2, y - .84, z + out, w / n, .2, .02, i % 2 ? '#f0e5cc' : hex, { surf:CLOTH, tone:0 }); }
  for (const s of [1, -1]) m.rod([x + s * (w / 2 - .06), y - .76, z + out - .05], [x + s * (w / 2 - .06), y - 1.35, z + .02], .05, .05, IRON, { surf:METAL });
}

// 轉角石：直角倒圓，每塊深淺不同
function quoin(m, x, y, z, w, h, d, hex) {
  const k = .035, s = new THREE.Shape([[-w / 2 + k, -d / 2], [w / 2 - k, -d / 2], [w / 2, -d / 2 + k], [w / 2, d / 2 - k], [w / 2 - k, d / 2], [-w / 2 + k, d / 2], [-w / 2, d / 2 - k], [-w / 2, -d / 2 + k]].map(p => new THREE.Vector2(...p)));
  m.add(new THREE.ExtrudeGeometry(s, { depth:h - .045, bevelSize:.02, bevelThickness:.018, bevelOffset:-.02, bevelSegments:1 }).translate(0, 0, -h / 2 + .02).rotateX(-PI / 2), hex, { surf:CARVE, tone:.24, x, y, z });
}
export function house(m, h, random) {
  const { w, d, up, wall, stone, wood, shutter } = h, X = w / 2, Z = d / 2, { H, across, length, rise } = size(h), jf = up ? .3 : 0, js = up ? .15 : 0, S = { surf:STONE, tone:0 }, P = { surf:PLASTER, extra:H, tone:0 }, trim = '#6a4a30';
  const n = max(2, round(w / 2.35)), slot = i => -X + (i + .5) * w / n, gate = h.id === 'tavern' ? 2 : Math.floor(random() * n), pale = '#cfc1a4', doorHex = ['#7a4a2c', '#4c6470', '#6d3b30', '#57683f'][h.seed % 4], lamps = [], solids = [];
  const front = up ? Z + jf : Z;
  // 牆身
  m.far(() => { if (h.hollow) {
    const t = .3, u = slot(gate), a = u - .65, b = u + .65, y = GROUND;
    m.box((a - X) / 2, y / 2, Z - t / 2, a + X, y, t, stone, S); m.box((b + X) / 2, y / 2, Z - t / 2, X - b, y, t, stone, S); m.box(u, y - .38, Z - t / 2, 1.3, .8, t, stone, S);
    m.box(0, y / 2, -Z + t / 2, w, y, t, stone, S); for (const s of [1, -1]) m.box(s * (X - t / 2), y / 2, 0, t, y, d - t * 2, stone, S);
  } else m.box(0, GROUND / 2 - .2, 0, w, GROUND + .4, d, stone, S);
  if (up) m.box(0, (GROUND + H) / 2, 0, w + js * 2, H - GROUND, d + jf * 2, wall, P); });
  // 轉角石
  for (const s of [1, -1]) for (const e of [1, -1]) for (let i = 0; i < 5; i++) quoin(m, s * (X - .17 + (i % 2) * .02), .28 + i * .57, e * (Z - .17), .46 + (i % 2) * .16, .555, .46 + (1 - i % 2) * .16, pale);
  // 底層：正面的門窗
  door(m, slot(gate), Z, pale, doorHex, h.hollow); { const u = slot(gate) + 1.15; lamps.push([u, Z + 1, 7.5, .8]); }
  const shop = h.awning || h.sign === 'bread';
  for (let i = 0; i < n; i++) if (i !== gate) pane(m, slot(i), 1.62, shop ? 1.35 : .95, 1.15, Z, { stone:pale, lit:random() < .8 ? .7 + random() * .6 : .05, shutter:shop ? null : shutter, box:random() < .5, random });
  if (shop) awning(m, slot(gate ? 0 : 1) + (n > 2 && gate === n - 1 ? w / n / 2 : 0), 2.95, front, w / n * (n > 2 ? 1.9 : 1), 1.35, h.awning ?? '#c9503a');
  if (h.sign) sign(m, slot(gate) - 1.35, 3.5, front, h.sign);
  for (const [ry, len, off] of [[PI, w, Z], [PI / 2, d, X], [-PI / 2, d, X]]) m.group(0, 0, 0, ry, () => { const k = round(len / 3.2); for (let i = 0; i < k; i++) pane(m, -len / 2 + (i + .5) * len / k, 1.65, .8, 1, off, { stone:pale, lit:random() < .7 ? .8 : .04, shutter:random() < .4 ? shutter : null, random }); });
  // 樓層：木構架凸出灰泥 9 至 16 公分，斜撐用彎木
  const panes = [];
  for (let f = 0; f < up; f++) for (const [ry, len, off] of [[0, w + js * 2, Z + jf], [PI, w + js * 2, Z + jf], [PI / 2, d + jf * 2, X + js], [-PI / 2, d + jf * 2, X + js]]) m.group(0, 0, 0, ry, () => {
    const y0 = GROUND + f * UPPER, y1 = y0 + UPPER, main = ry === 0, k = main ? n : max(2, round(len / 2.6)), at = i => -len / 2 + i * len / k, sill = y0 + .95, ww = .92, head = y0 + 2.08, face = { eave:H, half:len / 2 - .02, hex:wall };
    const put = (x, y, bw, bh, out = .11, shade = true) => { m.hewn(x, y, off, bw, bh, out, wood); if (shade) m.tier(1, () => m.cast(1, (u, v) => [x + (u - .5) * bw, bh > 2 ? y - bh / 2 + .3 + v * (bh - .3) : y + (v - .5) * bh], off, out, H, len / 2 - .02, wall)); };
    const curve = (a, b, bulge, bw = .12, out = .085) => { const g = m.bent(a, b, off, bulge, bw, out, wood); m.tier(1, () => m.cast(4, (u, v) => g(u, .5 - v), off, out, H, len / 2 - .02, wall)); };
    m.far(() => { put(0, y0 + .02, len + .14, .28, .17, false); put(0, y1 - .1, len, .20, .13); for (let i = 0; i <= k; i++) put(max(-len / 2 + .10, min(len / 2 - .10, at(i))), (y0 + y1) / 2, .20, UPPER - .1, .12); });
    m.fine(() => { for (let i = 0; i <= k; i++) for (const y of [y0 + .1, y1 - .1]) m.peg(max(-len / 2 + .10, min(len / 2 - .10, at(i))), y, off + (y < y1 - 1 ? .17 : .13)); });
    // 外挑的樑頭，托着彎形托架
    if (main && f === 0) for (let i = 0, c = round(len / .8); i <= c; i++) { const x = -len / 2 + .12 + i * (len - .24) / c; m.fine(() => m.tab(x, y0 - .2, off - .02, .17, .2, .5, wood)); if (i % 2 === 0) { const ox = off - .30; m.fine(() => m.rod([x, y0 - .72, ox + .03], [x, y0 - .30, ox + .30], .12, .13, wood)); } }
    const balcony = h.balcony && main && f === 0;
    for (let i = 0; i < k; i++) {
      const a = at(i), b = at(i + 1), c = (a + b) / 2, win = main ? true : ry === PI ? random() < .75 : random() < .55, porch = balcony && i > 0 && i < k - (k > 3 ? 1 : 0);
      if (win) {
        for (const s of [1, -1]) put(c + s * (ww / 2 + .20), (y0 + y1) / 2, .12, UPPER - .2, .10);
        if (main) panes.push([c - ww - .3, c + ww + .3, porch ? y0 : sill - .5, head + .2]);
        pane(m, c, porch ? y0 + 1.12 : (sill + head) / 2, ww, porch ? 1.95 : head - sill, off, { wood, lit:random() < .72 ? .7 + random() * .6 : .04, shutter:porch ? null : shutter, box:main && !porch && random() < (h.boxes ?? .55), random, wall:face });
        if (!porch) { put(c, sill - .12, b - a, .14, .10); if (b - a > 1.7) for (const s of [1, -1]) curve([c + s * (ww / 2 + .25), y0 + .16], [s > 0 ? b - .1 : a + .1, sill - .16], s * -.10, .11);
          // 窗下的彎十字撐
          for (const s of [1, -1]) curve([c - s * .40, y0 + .16], [c + s * .40, sill - .19], s * .09, .10, .075 + (s > 0 ? .008 : 0)); }
      } else {
        const s = h.seed % 2 ? 1 : -1; curve(s > 0 ? [a + .1, y0 + .16] : [b - .1, y0 + .16], s > 0 ? [b - .1, y1 - .2] : [a + .1, y1 - .2], s * .22, .15);
        if (h.seed % 2) curve([b - .1, y0 + .16], [a + .1, y1 - .2], -.22, .14, .077); else put(c, (y0 + y1) / 2, b - a, .14, .09);
      }
    }
    if (balcony) { const z = off + .03;
      const a = at(1) - .1, b = at(k > 3 ? k - 1 : k) + .1, c = (a + b) / 2, l = b - a, o = off + 1.15;
      m.box(c, y0 + .02, off + .58, l, .12, 1.2, PALE, { along:0 }); m.box(c, y0 - .08, o, l + .1, .2, .14, wood); m.box(c, y0 + 1.02, o, l + .1, .1, .12, wood);
      for (const s of [1, -1]) { const x = c + s * l / 2; m.box(x, y0 + .55, o, .14, 1.1, .14, wood); m.box(x, y0 + 1.02, off + .6, .1, .1, 1.15, wood); m.rod([x, y0 - .05, o - .1], [x, y0 - .95, off - .28], .13, .13, wood); }
      const c2 = round(l / .24); for (let i = 1; i < c2; i++) m.box(a + i * l / c2, y0 + .53, o, .06, .92, .05, i % 2 ? shutter : wood, { along:1, tone:.1 });
      m.box(c, y0 + .9, o + .18, l * .8, .2, .24, PALE); m.fine(() => flowers(m, random, l * .8, k => [c + (k - .5) * l * .78, y0 + 1.02, o + .2], round(l * 5)));
    }
  });
  // 屋頂
  let R; m.group(0, 0, 0, h.ridge === 'x' ? 0 : PI / 2, () => {
    R = roof(m, { across, length, H, rise, hex:h.tile, trim, seed:h.seed, hip:h.seed % 3 ? .9 : .45 });
    for (const e of [1, -1]) m.group(0, 0, 0, e * PI / 2, () => m.far(() => gable(m, R, length / 2, H, wall, wood, shutter, h.ridge === 'z' && e < 0)));
  });
  for (const i of h.dormers ? [...Array(h.dormers).keys()] : []) {
    const x = (i - (h.dormers - 1) / 2) * (length / (h.dormers + .4)), zf = across / 2 - .55, y = roofY(R, zf, x) - .12, t = 1.35;
    m.far(() => m.box(x, y + t / 2, zf - .9, 1.45, t, 1.8, wall, { surf:PLASTER, extra:H + 9, tone:0 })); pane(m, x, y + .74, .75, .82, zf, { wood, lit:random() < .7 ? 1 : .05, random });
    for (const s of [1, -1]) { m.box(x + s * .66, y + t / 2, zf + .02, .14, t, .1, wood); m.far(() => m.sheet(1, 1, (u, v) => { const k = 1 - v; return [x + s * k * .98, y + t - .12 + v * .92, zf + .3 - (s > 0 ? u : 1 - u) * 2.6, u * 2.6, v * 1.3]; }, h.tile, { surf:TILE })); m.rod([x + s * .98, y + t - .14, zf + .3], [x, y + t + .78, zf + .3], .07, .18, trim); }
    m.add(new THREE.ExtrudeGeometry(new THREE.Shape([[-.7, 0], [.7, 0], [0, .68]].map(p => new THREE.Vector2(...p))), { depth:.1, bevelEnabled:false }), wall, { surf:PLASTER, extra:H + 9, x, y:y + t - .02, z:zf - .06 });
  }
  // 煙囪
  const smoke = [];
  if (h.chimney) { const cx = h.ridge === 'x' ? h.chimney : across * .2 * Math.sign(h.chimney), cz = h.ridge === 'x' ? -across * .18 : -length * .22, top = R.top + .75; m.far(() => m.box(cx, (H + top) / 2 - .2, cz, .85, top - H + .4, .85, stone, { surf:STONE })); m.box(cx, top + .06, cz, 1.06, .18, 1.06, pale, { surf:PAINT }); for (const s of [1, -1]) m.drum(cx + s * .2, top + .14, cz, .15, .5, '#b05a38', 8, .12); smoke.push([cx, top + .7, cz]); }
  // 角樓：石腳、灰泥身、尖頂
  if (h.turret) {
    const x = h.turret * (X + .2), z = Z + .1, r = 1.75, T = H + 1.7; m.far(() => { m.drum(x, -.3, z, r + .12, GROUND + .3, stone, 14, r, { surf:STONE, tone:0 }); m.drum(x, GROUND, z, r, T - GROUND, wall, 14, r, { surf:PLASTER, extra:T, tone:0 }); spun(m, x, T - .2, z, [[r + .5, 0], [r + .1, .45], [r * .62, 2], [r * .3, 3.6], [.05, 5.3]], h.tile, 14, { surf:TILE }); });
    for (const y of [GROUND, GROUND + UPPER, T - .15]) m.add(new THREE.CylinderGeometry(r + .09, r + .09, .2, 14, 1), wood, { surf:WOOD, x, y, z, tone:0 });
    for (let f = 0; f < 3; f++) for (const a of [-1.15, 0, .9]) m.group(x, 0, z, a * -h.turret, () => pane(m, 0, 1.75 + f * 2.65, .6, 1.05, r - .02, { wood, lit:1, random }));
    m.rod([x, T + 5, z], [x, T + 6, z], .05, .05, IRON, { surf:METAL }); m.sheet(5, 1, (u, v) => [x + .05 + u * .9, T + 5.6 + v * .36 * (1 - u * .8), z, u, v], '#3f6f78', { surf:CLOTH, extra:u => .05 });
    solids.push({ kind:'drum', x, z, r:r + .1, y0:-.5, y1:T });
  }
  // 外梯：由屋側上到二樓
  if (h.stair) {
    const s = h.seed % 2 ? 1 : -1, x = s * (X + .75), l = 4.4; m.group(x, 0, -.4, 0, () => {
      for (let i = 0; i < 14; i++) m.box(0, (i + 1) * GROUND / 14 - .05, l / 2 - (i + .5) * l / 14, 1.05, .09, .36, PALE, { along:0 }); for (const e of [1, -1]) { m.rod([e * .5, -.05, l / 2 + .1], [e * .5, GROUND - .1, -l / 2], .1, .26, wood); m.rod([e * .5, .95, l / 2], [e * .5, GROUND + .95, -l / 2], .07, .07, wood); for (const t of [0, .5, 1]) m.box(e * .5, GROUND * t + .45, l / 2 - t * l, .09, 1.05, .09, wood); }
      m.box(0, GROUND - .04, -l / 2 - .5, 1.05, .1, 1.05, PALE, { along:0 }); for (const e of [1, -1]) m.box(e * .45, GROUND / 2 - .1, -l / 2 - .9, .14, GROUND, .14, wood);
    });
    solids.push({ kind:'ramp', x, z:-.4, w:1.1, d:l, turn:0, y0:0, y1:GROUND }, { kind:'box', x, z:-.9 - l / 2, w:1.1, d:1.1, turn:0, y0:GROUND - .2, y1:GROUND }, { kind:'box', x, z:-.9 - l * .28, w:1, d:1.6, turn:0, y0:-.5, y1:1.4 });
  }
  // 鐵匠鋪的工棚
  if (h.forge) m.group(X, 0, 0, PI / 2, () => {
    const o = 3.4, k = d * .42; for (const s of [1, -1]) { m.box(s * k, 1.2, o, .2, 2.4, .2, wood); m.rod([s * k, 2.35, o], [s * k, 2.9, 0], .14, .14, wood); } m.box(0, 2.35, o, k * 2 + .5, .18, .18, wood);
    m.sheet(4, 2, (u, v) => { const x = (u * 2 - 1) * (k + .4); return [x, 2.4 + v * .75, (1 - v) * (o + .4), x, v * 3.5]; }, h.tile, { surf:TILE }); m.sheet(1, 1, (u, v) => { const x = (1 - u * 2) * (k + .4); return [x, 2.32 + v * .75, (1 - v) * (o + .4), x, v * 3]; }, PALE, { surf:WOOD });
    m.box(-k + .9, .5, .9, 1.7, 1, 1.4, stone, { surf:STONE }); m.box(-k + .9, 1.02, .9, 1.2, .08, .9, '#ff7a2a', { surf:PAINT, glow:1.7, tone:0 }); m.box(-k + .9, 1.95, .5, 1.3, 1.1, .8, stone, { surf:STONE });
    m.drum(.7, 0, 1.9, .3, .55, OAK, 9, .27, { surf:WOOD }); m.box(.7, .7, 1.9, .3, .26, .26, IRON, { surf:METAL }); m.box(.7, .88, 1.9, .82, .14, .28, IRON, { surf:METAL }); m.add(new THREE.ConeGeometry(.11, .34, 7).rotateZ(PI / 2), IRON, { surf:METAL, x:.2, y:.88, z:1.9 });
    m.drum(k - .5, 0, 2.4, .36, .75, OAK, 10, .32, { surf:WOOD }); m.fine(() => { for (let i = 0; i < 6; i++) m.rod([-.6 + i * .32, 2.1, .06], [-.6 + i * .32, 1.35 - (i % 3) * .12, .06], .05, .02, '#8b959c', { surf:METAL }); m.box(.2, 2.12, .06, 2.4, .08, .05, wood); });
  });
  if (h.forge) { const o = X + 3.4; for (const s of [1, -1]) solids.push({ kind:'drum', x:o, z:s * d * .42, r:.14, y0:-.5, y1:2.4 }); solids.push({ kind:'box', x:X + .9, z:d * .42 - .9, w:1.4, d:1.7, turn:0, y0:-.5, y1:1.1 }, { kind:'box', x:X + 1.9, z:-.7, w:.4, d:.9, turn:0, y0:-.5, y1:.95 }); lamps.push([X + 1.6, d * .3, 6, .9]); }
  // 攀牆的藤：由牆腳長出藤莖，葉貼着莖和牆，避開門窗
  if (h.seed % 3 === 0) { const s = h.seed % 2 ? 1 : -1, u0 = slot(gate), holes = [...panes, ...[...Array(n).keys()].map(i => i === gate ? [u0 - 1, u0 + 1.4, 0, 2.9] : [slot(i) - 1, slot(i) + 1, .6, 2.6])], free = (x, y) => abs(x) < X + .1 && holes.every(q => x < q[0] || x > q[1] || y < q[2] || y > q[3]);
    for (let k = 0; k < 5; k++) { let x = s * (X - .14 - k * .07), y = -.05, lean = 0; const tall = H - .7 - k * k * .24; let last = null;
      while (y < tall) { const z = y > GROUND - .15 && up ? front : Z, p = [x, y, z + .05]; if (last) { const a = last, b = p; m.rod(a, b, .035, .03, '#5b4a33', { round:4 }); }
        m.fine(() => { for (let i = 0; i < 9; i++) { const q = x + (random() - .5) * .5, r = y + (random() - .5) * .3; if (free(q, r)) leaf(m, q, r, z + .05 + random() * .07 + (y > GROUND && up ? .10 : 0), .19 + random() * .08, .17, random() * 6.3, -.75 + random() * .5, ['#4c7d2e', '#5f9238', '#3f6d2c', '#6d9c40'][floor(random() * 4)], { normal:[.1, .45, .88] }); } });
        last = p; y += .19; lean = max(-.05, min(.05, lean + (random() - .5) * .05)); x = s * max(X - .46, min(X - .06, abs(x + lean))); if (!free(x, y)) x = s * (X - .07); } } }
  // 牆腳的草和石
  m.fine(() => { for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, z = -Z + random() * d, x = side * (X + .12 + random() * .3); for (let k = 0; k < 2; k++) leaf(m, x, 0, z, .3 + random() * .25, .06, random() * 6.3, 1.1 + random() * .3, '#6b9a38'); } });
  return { R, H, lamps, smoke, solids, door:slot(gate) };
}
