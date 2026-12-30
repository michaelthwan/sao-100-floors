// 迷宮塔第一層的樣子。房間、柱和火的位置在 maze-plan.js，和碰撞同源；材質見 maze-skin.js。
// 每段有自己的火色：藍火是前室和守層房，青色晶簇在苔廊，暖火在避難所，紅火是狗頭人的營地。
import * as THREE from 'three';
import { CARVED, BLOCK, SLAB, METAL, IVY, RUNE, TONE, mason } from './labyrinth-tools.js?v=2';
import { CLOTH, WOOD, ROCK, mazeSkin } from './maze-skin.js?v=3';
import { fireworks } from './labyrinth-skin.js?v=6';
import { guardian } from './labyrinth-guardian.js?v=2';
import { FIRES, PILLARS, RISE, ROOMS, boundaries, floorAt } from './maze-plan.js?v=2';

const { sin, cos, PI, abs, min, max, round, hypot, atan2 } = Math, TAU = PI * 2;
const FLAME = { blue:'#3f9cff', teal:'#3fe0b8', amber:'#ff9a48', red:'#ff6a2c' }, IRON = '#4a5058', BRONZE = '#b07c42', OAK = '#6d4c33', GOLD = '#e8b04a';
const R = Object.fromEntries(ROOMS.map(r => [r.id, r]));

// 拱頂：低而闊的橢圓。長邊的牆只到起拱線
function vault(r) {
  const high = r.top - r.y, hw = (r.across ? r.d : r.w) / 2, spring = r.y + (high >= 11 ? max(high * .62, 9.25) : high * .52), apex = r.top - .3, n = hw > 8 ? 14 : 10;
  return { hw, spring, apex, line:(k = 1, drop = 0) => Array.from({ length:n + 1 }, (_, i) => { const a = PI - PI * i / n; return [hw * k * cos(a), spring + (apex - spring - drop) * sin(a)]; }) };
}

export function maze(kit, solids) {
  const doors = [], group = new THREE.Group(), clock = { value:0 }, m = mason(kit.randomizer(5301), true), fire = fireworks(kit, clock), { random, spread } = m;
  const solid = (x, z, w, d, h, turn = 0, base = floorAt(x, z)) => solids.push({ kind:'box', x, z, w, d, y0:base - .1, y1:base + h, turn });
  const quad = (x0, z0, x1, z1, y, hex, more) => m.faces([[[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]], hex, more);
  const ring = (x, y, z, r0, r1, hex, more, n = 40) => { const f = []; for (let i = 0; i < n; i++) { const a = TAU * i / n, b = TAU * (i + 1) / n; f.push([[x + r0 * sin(a), y, z + r0 * cos(a)], [x + r1 * sin(a), y, z + r1 * cos(a)], [x + r1 * sin(b), y, z + r1 * cos(b)], [x + r0 * sin(b), y, z + r0 * cos(b)]]); } m.faces(f, hex, more); };

  // ---- 牆、門洞、地面和拱頂
  for (const r of ROOMS) {
    const V = vault(r), big = r.top - r.y >= 11 && r.id !== 'stair', tone = { east:TONE.warm, vault:TONE.warm, gallery:TONE.dark, branch:TONE.dark }[r.id] ?? TONE.wall;
    const wall = ({ x, z, rot, w, y, top, cross }) => m.group(x, 0, z, rot, () => {
      const end = cross === r.across, h = end ? top : V.spring + .1, a = w / 2;
      if (!big || w < 4) { m.panel([[-a, y - .4], [a, y - .4], [a, h], [-a, h]], 0, tone); }
      else {
        // 壁龕和壁柱
        const n = max(1, round(w / 5.4)), s = w / n, holes = [], nh = min(5.6, s * 1.35), nw = min(1.35, s * .3);
        for (let i = 0; i < n; i++) { const c = -a + s * (i + .5), line = [[c - nw, y + 1.3]]; for (let k = 0; k <= 8; k++) { const t = PI - PI * k / 8; line.push([c + nw * cos(t), y + nh - nw + nw * 1.25 * sin(t)]); } line.push([c + nw, y + 1.3]); holes.push(line); }
        m.pierced([[-a, y - .4], [a, y - .4], [a, h], [-a, h]], holes, 0, .5, tone);
        for (const o of holes) { m.panel(o, -.5, TONE.dark, { extra:.42 }); const c = (o[0][0] + o.at(-1)[0]) / 2; m.block(c, y + .98, y + 1.32, 0, .34, .4, nw * 2.5, nw * 2.6, TONE.pale, { surf:CARVED, under:true }); const out = o.map(([u, v]) => [c + (u - c) * 1.2, v + (v > y + 2 ? .26 : 0)]); m.band(out, o, .16, .16, TONE.pale); }
        for (let i = 0; i <= n; i++) { const c = min(a - .45, max(-a + .45, -a + s * i)); m.block(c, y - .1, y + 1.05, 0, .75, .62, 1.25, 1.1, TONE.dark, { surf:CARVED }); m.block(c, y + 1.05, V.spring - .9, 0, .45, .42, .86, .82, TONE.pale); m.block(c, V.spring - .9, V.spring + .1, 0, .45, .95, .84, 1.35, TONE.pale, { surf:CARVED, under:true }); }
        m.block(0, y + nh + .62, y + nh + .98, 0, .12, .3, w, w, TONE.pale, { surf:CARVED, under:true });
      }
      m.block(0, y - .1, y + .62, 0, .26, .16, w, w, TONE.dark, { surf:CARVED });
      m.block(0, V.spring - .32, V.spring + .06, 0, .14, .36, w, w, TONE.pale, { surf:CARVED, under:true });
    });
    const lintel = o => {
      const q = o.to, U = vault(q), base = max(q.y, o.y === undefined ? q.y : r.y), a = o.w / 2;
      m.group(o.x, 0, o.z, o.rot, () => {
        m.panel([[-a, o.y], [a, o.y], [a, o.top], [-a, o.top]], 0, tone);
        const line = U.line(a / U.hw), wide = line.map(([u, v]) => [u * 1.14, U.spring + (v - U.spring) * 1.14 + .12]), f = [];
        for (let i = 1; i < line.length; i++) f.push([[...line[i - 1], 0], [...line[i], 0], [line[i][0], o.y, 0], [line[i - 1][0], o.y, 0]]);
        m.faces(f, tone); m.band(wide, line, .34, .5, TONE.pale); m.block(0, U.apex - .15, U.apex + 1.05, 0, .5, .72, .7, 1.05, TONE.warm, { surf:CARVED, under:true });
        for (const s of [1, -1]) { const c = s * a * 1.07; m.block(c, base - .1, base + .9, -.1, .62, .5, a * .14 + .7, a * .14 + .55, TONE.dark, { surf:CARVED }); m.block(c, base + .9, U.spring - .35, -.1, .36, .34, a * .14 + .3, a * .14 + .3, TONE.pale); m.block(c, U.spring - .35, U.spring + .15, -.1, .38, .6, a * .14 + .3, a * .14 + .7, TONE.pale, { surf:CARVED, under:true }); }
      });
    };
    boundaries(r, wall, lintel);

    // 地面
    if (r.id === 'stair') for (let i = 0; i < 24; i++) { const w = r.w / 24, x = r.x1 - (i + .5) * w, y = r.y + RISE * (i + 1) / 24; m.box(x + .03, y - .3, r.z, w + .06, .6, r.d, i % 6 === 5 ? TONE.warm : TONE.pale, { surf:CARVED, tone:.12 }); }
    else quad(r.x0, r.z0, r.x1, r.z1, r.y, r.id === 'gallery' || r.id === 'branch' ? TONE.dark : TONE.wall, { surf:SLAB });

    // 拱頂和肋
    const long = r.across ? r.w : r.d, line = V.line(), thin = V.line((V.hw - .42) / V.hw, .42), ribs = max(1, round(long / (big ? 5.4 : 4.2)));
    m.group(r.x, 0, r.z, r.across ? PI / 2 : 0, () => {
      const f = []; for (let i = 1; i < line.length; i++) f.push([[...line[i - 1], long / 2], [...line[i], long / 2], [...line[i], -long / 2], [...line[i - 1], -long / 2]]);
      m.faces(f, TONE.dark, { extra:.2 });
      for (let i = 0; i <= ribs; i++) { const z = -long / 2 + long * i / ribs; m.band(line, thin, min(long / 2 - .02, max(-long / 2 + .72, z + .35)), .7, TONE.pale); }
      if (big) m.box(0, V.apex - .2, 0, .8, .4, long, TONE.pale, { surf:CARVED });
    });
  }

  // ---- 柱
  for (const [id, list] of Object.entries(PILLARS)) for (const [x, z, w] of list) {
    const r = R[id], V = vault(r), off = abs(r.across ? z - r.z : x - r.x) / V.hw, top = V.spring + (V.apex - V.spring) * Math.sqrt(max(0, 1 - off * off)), y = r.y, d = (a, b, u, v, hex, n = 8, surf = CARVED) => m.drum(x, y + a, z, u, b - a, hex, n, v, { surf });
    d(-.1, .55, w * 1.5, w * 1.45, TONE.dark); d(.55, 1.15, w * 1.3, w * 1.04, TONE.pale); d(1.15, top - y - 1.9, w, w * .93, TONE.wall, 10, BLOCK); d(4.1, 4.5, w * 1.1, w * 1.1, TONE.pale); d(top - y - 1.9, top - y - .8, w * .95, w * 1.5, TONE.pale); d(top - y - .8, top - y + .3, w * 1.62, w * 1.7, TONE.pale);
  }

  // ---- 火
  const flat = (x, z) => ROOMS.find(r => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
  function crystal(x, y, z, size, hex, glow) {
    for (let i = 0; i < 9; i++) { const a = i * 2.4 + random(), q = i ? spread(.18, .72) * size : 0, h = size * (i ? spread(.45, 1.1) : 1.75), w = size * spread(.12, .2), lean = i ? .15 + q * .5 : .06, bx = x + sin(a) * q, bz = z + cos(a) * q; m.rod([bx, y - .1, bz], [bx + sin(a) * h * lean, y + h, bz + cos(a) * h * lean], w * 2, w * 2, hex, { surf:RUNE, glow:glow * spread(.6, 1.15), round:6, end:.12 }); }
    for (let i = 0; i < 6; i++) m.rubble(x + spread(-.9, .9) * size, y, z + spread(-.9, .9) * size, size * spread(.3, .7), TONE.dark, { surf:ROCK });
  }
  const roots = (x, z, y, n, long) => { for (let i = 0; i < n; i++) { let p = [x + spread(-.8, .8), y, z + spread(-.8, .8)]; const l = long * spread(.5, 1), k = 5; for (let j = 0; j < k; j++) { const q = [p[0] + spread(-.35, .35), p[1] - l / k, p[2] + spread(-.35, .35)]; m.rod(p, q, .13 * (1 - j / k) + .03, .13 * (1 - j / k) + .03, '#4d3b2b', { surf:WOOD, round:5 }); p = q; } } };
  // 頂上的破洞：亮的天空、參差的石邊、樹根，地上有落石和草
  const beams = []; function crown(x, z, k) {
    const r = flat(x, z), V = vault(r), off = abs(r.across ? z - r.z : x - r.x) / V.hw, y = V.spring + (V.apex - V.spring) * Math.sqrt(1 - off * off) - .12, n = 15, rad = i => k * (1.15 + .38 * sin(i * 2.7 + x) + .2 * sin(i * 5.1)), edge = (i, q, dy) => { const a = TAU * i / n; return [x + sin(a) * rad(i % n) * q, y + dy, z + cos(a) * rad(i % n) * q]; };
    m.faces(Array.from({ length:n }, (_, i) => [[x, y - .05, z], edge(i, 1, -.05), edge(i + 1, 1, -.05)]), '#f2ffe2', { surf:RUNE, glow:1.7 });
    for (let i = 0; i < n; i++) { const p = edge(i, 1.12, -.12); m.rubble(p[0], p[1] - .2, p[2], spread(.5, .95), TONE.dark, { surf:ROCK }); }
    roots(x + rad(3), z, y, 5, 4.4); roots(x - rad(9), z + .6, y, 3, 3); beams.push([x, floorAt(x, z), y - .1, z, k]);
    for (let i = 0; i < 12; i++) { const a = random() * TAU, q = spread(.3, 2.6); m.rubble(x + sin(a) * q, floorAt(x, z) - .05, z + cos(a) * q, spread(.2, .7), TONE.wall, { surf:ROCK }); }
    for (let i = 0; i < 90; i++) { const a = random() * TAU, q = 2.6 * Math.sqrt(random()), gx = x + sin(a) * q, gz = z + cos(a) * q, h = spread(.2, .62), t = random() * TAU; m.faces([[[gx - .035 * cos(t), r.y, gz - .035 * sin(t)], [gx + .035 * cos(t), r.y, gz + .035 * sin(t)], [gx + spread(-.16, .16), r.y + h, gz + spread(-.16, .16)]]], random() < .5 ? '#6f9a3c' : '#8bb450', { surf:CLOTH }); }
  }
  for (const [x, h, z, c, k, kind] of FIRES) {
    const y = floorAt(x, z), hex = FLAME[c];
    if (kind === 'b') {
      m.drum(x, y - .1, z, .62, .35, TONE.dark, 8, .56, { surf:CARVED }); m.drum(x, y + .25, z, .3, .75, TONE.wall, 8, .24, { surf:CARVED }); m.lathe(x, y + .95, z, [[.12, 0], [.34, .06], [.58, .3], [.68, .58], [.6, .6], [.42, .42], [0, .4]], c === 'red' ? '#3a332e' : IRON, 12, { surf:METAL, smooth:false, extra:.6 });
      for (let i = 0; i < 7; i++) m.rubble(x + spread(-.32, .32), y + 1.42, z + spread(-.32, .32), .26, hex, { surf:RUNE, glow:1.5 });
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; m.rod([x + sin(a) * .5, y + 1.15, z + cos(a) * .5], [x + sin(a) * .78, y + 1.95, z + cos(a) * .78], .07, .07, IRON, { surf:METAL, end:.4 }); }
      fire.flame(x, y + 1.4, z, 1.15 + k * .25, hex, 1);
    } else if (kind === 't') {
      const r = flat(x, z), side = [[x - r.x0, -1, 0], [r.x1 - x, 1, 0], [z - r.z0, 0, -1], [r.z1 - z, 0, 1]].sort((a, b) => a[0] - b[0])[0], [d, sx, sz] = side;
      m.box(x + sx * (d - .08), y + h - .75, z + sz * (d - .08), sx ? .12 : .3, .8, sz ? .12 : .3, IRON, { surf:METAL }); m.rod([x + sx * d, y + h - .95, z + sz * d], [x, y + h - .45, z], .08, .08, IRON, { surf:METAL });
      m.rod([x, y + h - .75, z], [x, y + h, z], .12, .12, OAK, { surf:WOOD, round:6, end:1.3 }); m.lathe(x, y + h - .12, z, [[.09, 0], [.19, .12], [.22, .3], [.17, .28], [0, .2]], IRON, 8, { surf:METAL, smooth:false });
      fire.flame(x, y + h, z, .72, hex, 1);
    } else if (kind === 's') { crown(x, z, k); } else if (kind === 'c') crystal(x, y, z, .8 + k * .35, FLAME.teal, 1.25);
    else {
      for (let i = 0; i < 11; i++) { const a = TAU * i / 11; m.rubble(x + sin(a) * 1.05, y - .04, z + cos(a) * 1.05, .52, TONE.dark, { surf:ROCK }); }
      for (let i = 0; i < 5; i++) { const a = TAU * i / 5 + .3; m.rod([x + sin(a) * .85, y + .08, z + cos(a) * .85], [x - sin(a) * .12, y + .62, z - cos(a) * .12], .2, .2, '#3b2a20', { surf:WOOD, round:6 }); }
      for (let i = 0; i < 8; i++) m.rubble(x + spread(-.5, .5), y, z + spread(-.5, .5), .28, hex, { surf:RUNE, glow:1.6 });
      fire.flame(x, y + .15, z, 1.5, hex, 1); fire.flame(x + .3, y + .1, z - .25, 1.05, hex, 1);
    }
  }

  // ---- 擺設的零件
  const bits = (r, n, a = .25, b = .8, edge = 1.6) => { for (let i = 0; i < n; i++) { const e = random() < .5, x = e ? spread(r.x0 + .4, r.x1 - .4) : (random() < .5 ? r.x0 + spread(.3, edge) : r.x1 - spread(.3, edge)), z = e ? (random() < .5 ? r.z0 + spread(.3, edge) : r.z1 - spread(.3, edge)) : spread(r.z0 + .4, r.z1 - .4); if (ROOMS.some(q => q !== r && x > q.x0 - 1 && x < q.x1 + 1 && z > q.z0 - 2 && z < q.z1 + 2)) continue; m.rubble(x, floorAt(x, z), z, spread(a, b), random() < .5 ? TONE.wall : TONE.dark, { surf:ROCK }); } };
  // 旗：上邊有木桿，下邊破爛
  const banner = (x, y, z, rot, w, h, hex, mark, torn = .7) => m.group(x, 0, z, rot, () => {
    m.rod([-w / 2 - .25, y, .16], [w / 2 + .25, y, .16], .09, .09, OAK, { round:6 });
    m.sheet(4, 8, (u, v) => [(u - .5) * w * (1 - .05 * sin(v * 7)), y - (1 - v) * h, .2 + .09 * sin(u * 9 + v * 4), u, v], hex, { surf:CLOTH, extra:b => torn * min(1, (1 - b) * 1.5) });
    if (mark === '#1d1512') for (const k of [-1, 0, 1]) m.sheet(1, 5, (u, v) => { const t = v * 2 - 1; return [k * w * .2 + t * w * .14 + (u - .5) * w * .13 * (1 - t * t), y - h * .42 + t * h * .2, .335, u, 1]; }, mark, { surf:CLOTH });
    else if (mark) { const dia = (k, c, z) => m.faces([[[0, y - h * .4 - w * k * 1.4, z], [w * k, y - h * .4, z], [0, y - h * .4 + w * k * 1.4, z], [-w * k, y - h * .4, z]]], c, { surf:CLOTH }); dia(.3, mark, .335); dia(.21, hex, .345); dia(.1, mark, .355); for (const e of [-1, 1]) m.sheet(1, 6, (u, v) => [e * w * (.41 + (u - .5) * .05), y - .1 - (1 - v) * h * .8, .325 + .05 * sin(v * 4), u, 1], mark, { surf:CLOTH }); }
  });
  const crate = (x, z, s, turn = 0, y = floorAt(x, z)) => { m.group(x, y, z, turn, () => { m.box(0, s / 2, 0, s * .94, s * .94, s * .94, '#7a5a3c', { surf:WOOD }); for (const a of [-1, 1]) for (const b of [-1, 1]) { m.box(a * s * .46, s / 2, b * s * .46, s * .13, s, s * .13, OAK, { surf:WOOD }); m.box(0, s * (.5 + .45 * a), b * s * .48, s, s * .12, s * .08, OAK, { surf:WOOD }); m.box(b * s * .48, s * (.5 + .45 * a), 0, s * .08, s * .12, s, OAK, { surf:WOOD }); } }); if (y === floorAt(x, z)) solid(x, z, s, s, s, turn); };
  const barrel = (x, z, h = 1.1) => { const y = floorAt(x, z); m.lathe(x, y, z, [[h * .3, 0], [h * .38, h * .3], [h * .39, h * .55], [h * .31, h], [0, h]], '#79573a', 12, { surf:WOOD, smooth:false }); for (const k of [.16, .5, .84]) m.drum(x, y + h * k - .03, z, h * (.345 + .045 * sin(k * PI)) + .02, .07, IRON, 12, undefined, { surf:METAL }); solids.push({ kind:'drum', x, z, r:h * .4, y0:y - .1, y1:y + h }); };
  const urn = (x, z, h, hex = '#a4694a', y = floorAt(x, z)) => m.lathe(x, y, z, [[h * .16, 0], [h * .34, h * .3], [h * .36, h * .52], [h * .17, h * .84], [h * .22, h], [h * .15, h * .98]], hex, 12, { surf:CARVED });
  const blade = (x, y, z, rx, rz, l = 1.2) => { m.group(x, y, z, rz, () => { m.rod([0, 0, 0], [sin(rx) * l, cos(rx) * l, 0], .1, .03, '#9aa4ac', { surf:METAL, end:.6 }); m.rod([-.2 * cos(rx) + sin(rx) * l, .2 * sin(rx) + cos(rx) * l, 0], [.2 * cos(rx) + sin(rx) * l, -.2 * sin(rx) + cos(rx) * l, 0], .07, .07, IRON, { surf:METAL }); m.rod([sin(rx) * l, cos(rx) * l, 0], [sin(rx) * (l + .3), cos(rx) * (l + .3), 0], .06, .06, OAK, { surf:WOOD }); }); };
  const rack = (x, z, rot) => { const y = floorAt(x, z); m.group(x, y, z, rot, () => { for (const s of [-1, 1]) { m.rod([s, 0, -.3], [s, 1.7, 0], .13, .13, OAK); m.rod([s, 0, .3], [s, 1.7, 0], .13, .13, OAK); } m.rod([-1.15, 1.35, 0], [1.15, 1.35, 0], .1, .1, OAK); m.rod([-1.1, .45, .12], [1.1, .45, .12], .1, .1, OAK); }); for (let i = 0; i < 4; i++) { const k = -.75 + i * .5; blade(x + cos(rot) * k, y + .08, z - sin(rot) * k, spread(-.09, .09), rot, spread(1, 1.35)); } solid(x, z, 2.3, .7, 1.5, rot); };
  const bone = (x, y, z, l) => { const a = random() * TAU, b = [x + sin(a) * l, y + spread(.03, .16), z + cos(a) * l]; m.rod([x, y + .05, z], b, .09, .09, '#d8cfb6', { surf:CARVED, round:5 }); for (const p of [[x, y + .05, z], b]) m.rubble(p[0], p[1] - .06, p[2], .15, '#d8cfb6'); };
  const skull = (x, y, z, s = .3) => { m.lathe(x, y, z, [[s * .5, 0], [s * .8, s * .5], [s * .85, s * .95], [s * .5, s * 1.45], [0, s * 1.6]], '#ddd4bc', 9, { surf:CARVED }); for (const e of [-1, 1]) m.box(x + e * s * .34, y + s * .85, z + s * .72, s * .32, s * .34, s * .3, '#17130f', { surf:CARVED, extra:.9 }); m.box(x, y + s * .15, z + s * .8, s * .7, s * .38, s * .6, '#cfc5ab', { surf:CARVED }); };
  const spill = (x, z, n, r, hex = GOLD) => { const y = floorAt(x, z); for (let i = 0; i < n; i++) { const a = random() * TAU, q = r * Math.sqrt(random()), h = max(0, 1 - q / r) * r * .42; m.drum(x + sin(a) * q, y + h * random(), z + cos(a) * q, .085, .03, hex, 8, undefined, { surf:METAL }); } };

  // ---- 前室和長廊：剛進塔，整齊莊嚴
  { const r = R.entry, y = r.y; ring(0, y + .02, 93, 3.7, 3.86, TONE.blue, { surf:RUNE, glow:1.1 }); ring(0, y + .02, 93, 2.5, 2.58, TONE.blue, { surf:RUNE, glow:.9 }); ring(0, y + .012, 93, 2.6, 3.65, TONE.pale, { surf:CARVED });
    for (let i = 0; i < 12; i++) { const a = TAU * i / 12; m.group(sin(a) * 3.12, y + .025, 93 + cos(a) * 3.12, a, () => { m.box(0, 0, 0, .09, .02, .7, TONE.blue, { surf:RUNE, glow:1 }); if (i % 3 === 0) m.box(.2, 0, .1, .3, .02, .08, TONE.blue, { surf:RUNE, glow:1 }); }); }
    for (const s of [-1, 1]) for (const z of [89.5, 97]) banner(s * 10.55, y + 8.6, z, -s * PI / 2, 2, 5.2, '#2c4f8c', '#d9c48a', .55); bits(r, 16); }
  for (const s of [-1, 1]) quad(s * 2.6 - .06, 58.2, s * 2.6 + .06, 81.8, R.hall.y + .015, TONE.blue, { surf:RUNE, glow:.8 });
  bits(R.hall, 9, .2, .5, .8);

  // ---- 第一哨室：守衛的崗位，地上有劍痕
  { const r = R.west, y = r.y; ring(0, y + .015, 44, 6.2, 6.6, TONE.pale, { surf:CARVED }, 48); ring(0, y + .02, 44, 5.9, 6, TONE.blue, { surf:RUNE, glow:.75 }, 48);
    rack(-12.8, 48.6, PI / 2); rack(12.8, 39.4, -PI / 2); crate(12.4, 50.6, 1.2, .2); crate(12.7, 49.1, 1, -.15); crate(12.5, 50.2, .9, .6, y + 1.2); barrel(-12.6, 39.6); barrel(-12.8, 38.3, 1); barrel(11.4, 52);
    for (const s of [-1, 1]) banner(s * 13.5, y + 8.7, 44, -s * PI / 2, 2.6, 5.4, '#7d2a26', '#d7a94e', .85); bits(r, 26);
    for (let i = 0; i < 4; i++) blade(spread(-6, 6), y - .12, spread(40, 49), spread(-.35, .35), random() * 6, 1.1); }

  // ---- 苔廊：頂穿了，樹根垂下來
  { const r = R.gallery, y = r.y; for (const [x, z] of [[-4, 18.5], [8, 13], [21, 18], [34, 14.5], [44, 18.5], [55, 14]]) roots(x, z, r.top - .5, 4, 5.2);
    for (let i = 0; i < 26; i++) { const s = random() < .5 ? 1 : -1, x = spread(-11, 59); if (s > 0 && abs(x) < 6 || s < 0 && abs(x - 48) < 6) continue; m.group(x, 0, s > 0 ? r.z1 - .1 : r.z0 + .1, s > 0 ? PI : 0, () => m.ivy(0, y + spread(6, 9.4), .16, spread(1.4, 3), spread(3, 7.4))); }
    // 倒下的石柱斷成三節
    for (const [x, z, a, l] of [[35.6, 12.6, 1.2, 2.2], [33.1, 13.1, 1.5, 1.8], [30.9, 12.4, .9, 1.2]]) { m.rod([x - sin(a) * l / 2, y + .62, z - cos(a) * l / 2], [x + sin(a) * l / 2, y + .62, z + cos(a) * l / 2], 1.5, 1.5, TONE.wall, { surf:CARVED, round:10 }); solid(x, z, 1.4, l, 1.3, a); }
    for (let i = 0; i < 40; i++) { const x = spread(-11, 59), s = random() < .5, z = s ? spread(8.3, 10) : spread(21.6, 23.7); if (s ? abs(x - 48) < 6 : abs(x) < 6) continue; const h = spread(.12, .42); m.drum(x, y, z, h * .14, h, '#cfe0c4', 6, h * .1, { surf:CARVED }); m.lathe(x, y + h, z, [[h * .5, 0], [h * .42, h * .16], [h * .2, h * .3], [0, h * .34]], '#4fe3bd', 8, { surf:RUNE, glow:.7 }); }
    bits(r, 46, .25, 1); }

  // ---- 西支廊和藏庫：木架撐住快塌的頂，盡頭有寶箱
  { const r = R.branch, y = r.y; for (const x of [-16, -22, -28, -34, -40]) { for (const z of [12.5, 19.5]) { m.rod([x, y - .1, z], [x + spread(-.1, .1), y + 5.3, z], .36, .36, OAK); m.rod([x, y + 4, z], [x, y + 5.2, z + (z < 16 ? 1.3 : -1.3)], .2, .2, OAK); solid(x, z, .5, .5, 5); } m.box(x, y + 5.45, 16, .4, .4, 7.8, OAK, { surf:WOOD }); }
    bits(r, 30, .3, 1.1, 1.3); roots(-25, 16, r.top - .6, 4, 3); }
  { const r = R.vault, y = r.y, x = -56.6; m.box(-56.4, y + .15, 16, 5, .3, 6.4, TONE.pale, { surf:CARVED }); m.box(-56.8, y + .42, 16, 3.8, .26, 4.8, TONE.warm, { surf:CARVED }); solid(-56.4, 16, 5, 6.4, .3); solid(-56.8, 16, 3.8, 4.8, .55);
    // 箱蓋打開，金光照上去
    m.group(x, y + .55, 16, PI / 2, () => { m.box(0, .42, 0, 1.7, .84, 1, '#7d4c2a', { surf:WOOD }); for (const s of [-.78, 0, .78]) { m.box(s, .42, 0, .14, .9, 1.06, GOLD, { surf:METAL }); } m.box(0, .82, 0, 1.76, .1, 1.06, GOLD, { surf:METAL }); m.box(0, .5, .54, .3, .36, .08, GOLD, { surf:METAL }); m.box(0, .845, 0, 1.5, .06, .84, '#ffc24d', { surf:RUNE, glow:1.3 });
      m.group(0, .86, -.52, 0, () => { const n = 7; for (let i = 0; i < n; i++) { const a = PI * .28 + PI * .75 * i / n, b = PI * .28 + PI * .75 * (i + 1) / n, p = t => [-.1 - .42 * cos(t) * .9 + .3, .42 * sin(t) + .1]; const [z0, y0] = p(a), [z1, y1] = p(b); m.faces([[[-.85, y0, z0 - .25], [.85, y0, z0 - .25], [.85, y1, z1 - .25], [-.85, y1, z1 - .25]]], i % 3 ? '#7d4c2a' : GOLD, { surf:i % 3 ? WOOD : METAL }); } }); });
    solid(x, 16, 1.1, 1.8, 1.7);
    for (const [a, b, n, q] of [[-55, 14, 90, .9], [-55.2, 18.1, 110, 1], [-58.4, 18.6, 60, .7]]) spill(a, b, n, q);
    for (const z of [8.4, 23.6]) for (let i = 0; i < 6; i++) { const u = -55 + i * 2; urn(u, z + spread(-.2, .2), spread(.7, 1.35), random() < .5 ? '#a4694a' : '#6f7f86'); }
    for (const z of [11, 21]) { m.box(-47, y + .4, z, 3, .8, 1.4, TONE.wall, { surf:CARVED }); m.box(-47, y + .95, z, 3.3, .3, 1.7, TONE.pale, { surf:CARVED, rz:.02 }); m.box(-47, y + 1.13, z, 2.4, .1, .24, TONE.dark, { surf:CARVED }); solid(-47, z, 3.3, 1.7, 1.1); } bits(r, 12); }

  // ---- 休息室：前面的隊伍留下來的營地
  { const r = R.rest, y = r.y; for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, x = 48 + sin(a) * 3.4, z = -13 + cos(a) * 3.4; m.rod([x - cos(a) * 1.3, y + .32, z + sin(a) * 1.3], [x + cos(a) * 1.3, y + .32, z - sin(a) * 1.3], .62, .62, '#70513a', { surf:WOOD, round:9 }); solid(x, z, 2.6, .7, .6, a); }
    for (const [x, z, a, c] of [[38.2, -14.6, .1, '#8d3b34'], [38.4, -11.6, -.12, '#3e5f86'], [57.7, -13.6, .06, '#5d6f42'], [57.5, -10.9, -.1, '#8a6a3b']]) { m.group(x, y, z, a, () => { m.box(0, .1, 0, 2.3, .16, 1, c, { surf:CLOTH }); m.box(-.95, .24, 0, .42, .2, .8, '#cfc4a8', { surf:CLOTH }); m.box(.3, .2, 0, 1.5, .1, 1.08, c, { surf:CLOTH }); }); }
    // 水盆，牆上的獅口流出一線水光
    m.group(60.9, 0, -13, -PI / 2, () => { m.block(0, y, y + .95, 0, 1.4, 1.5, 3, 3.2, TONE.pale, { surf:CARVED }); m.faces([[[-1.35, y + .97, 1.3], [1.35, y + .97, 1.3], [1.35, y + .97, .2], [-1.35, y + .97, .2]]], '#5fc8e8', { surf:RUNE, glow:.35 }); m.block(0, y + 2, y + 2.8, 0, .5, .4, .9, .7, TONE.warm, { surf:CARVED, under:true }); m.box(0, y + 1.55, .5, .08, 1.15, .05, '#a9e6f7', { surf:RUNE, glow:.6 }); }); solid(60.1, -13, 1.7, 3.2, .95);
    m.box(41.6, y + .82, -3.6, 2.6, .12, 1.2, '#7c5a3d', { surf:WOOD }); for (const a of [-1.1, 1.1]) for (const b of [-.45, .45]) m.box(41.6 + a, y + .4, -3.6 + b, .12, .8, .12, OAK, { surf:WOOD }); solid(41.6, -3.6, 2.6, 1.2, .88); urn(41, -3.6, .34, '#d6c79f', y + .88); m.drum(42.2, y + .88, -3.4, .2, .06, '#d9a860', 10, undefined, { surf:WOOD }); m.drum(41.7, y + .88, -3.9, .07, .16, '#8d6a48', 8, undefined, { surf:WOOD });
    crate(54.6, -3.4, 1.1, .1); crate(56, -3.5, .9, -.2); barrel(57.6, -3.6); barrel(37, -22.4); crate(38.8, -22.4, 1, .3);
    banner(35.45, y + 7.6, -13, PI / 2, 2.2, 4, '#3d6b4d', '#e2d2a0', .3); bits(r, 8, .2, .45); }

  // ---- 第二哨室：狗頭人的營地
  { const r = R.east, y = r.y; const tent = (x, z, a, s) => { m.group(x, y, z, a, () => { const n = 9, h = 3 * s, w = 1.9 * s; for (let i = 0; i < n; i++) { const p = .42 + (TAU - .84) * i / n, q = .42 + (TAU - .84) * (i + 1) / n; m.sheet(1, 5, (u, v) => { const t = p + (q - p) * u, k = w * (1 - v * .93) * (1 - .12 * sin(v * PI)); return [sin(t) * k, v * h, cos(t) * k]; }, i % 2 ? '#8a6a48' : '#755538', { surf:CLOTH, extra:.25 }); } for (let i = 0; i < 6; i++) { const t = TAU * i / 6 + .3; m.rod([sin(t) * w * 1.03, 0, cos(t) * w * 1.03], [-sin(t) * .28, h * 1.16, -cos(t) * .28], .1, .1, OAK, { round:5 }); } }); solids.push({ kind:'drum', x, z, r:1.75 * s, y0:y - .1, y1:y + 2.6 * s }); };
    tent(37.4, -52, 1.7, 1.15); tent(58.8, -51.2, -1.8, 1.05); tent(59, -57.6, -1.3, 1.15); 
    // 尖木柵
    for (const [x0, x1, z] of [[37, 42.4, -41.6], [53.6, 59, -41.6], [52.6, 58.4, -65.4]]) { for (let x = x0; x <= x1; x += .52) { const h = spread(1.5, 2.2), t = spread(-.12, .12); m.rod([x, y - .1, z], [x + t, y + h, z + .35], .27, .27, '#6b4c34', { surf:WOOD, round:6, end:.75 }); m.rod([x + t, y + h, z + .35], [x + t * 1.2, y + h + .35, z + .42], .2, .2, '#a5825a', { surf:WOOD, round:6, end:.08 }); } for (const h of [.6, 1.25]) m.rod([x0 - .2, y + h, z + .06 + h * .16], [x1 + .2, y + h, z + .06 + h * .16], .12, .12, OAK); solid((x0 + x1) / 2, z + .15, x1 - x0 + .4, .6, 1.8); }
    // 營火上的大鍋
    for (const s of [-1, 1]) { m.rod([48 + s * 1.5, y, -54.9], [48 + s * 1.35, y + 2.3, -54], .13, .13, OAK); m.rod([48 + s * 1.5, y, -53.1], [48 + s * 1.35, y + 2.3, -54], .13, .13, OAK); } m.rod([46.4, y + 2.2, -54], [49.6, y + 2.2, -54], .12, .12, OAK); m.lathe(48, y + .95, -54, [[.1, 0], [.5, .1], [.66, .42], [.56, .78], [.64, .84], [.5, .8], [0, .7]], '#2e2c2b', 12, { surf:METAL, smooth:false }); m.rod([48, y + 1.7, -54], [48, y + 2.2, -54], .05, .05, IRON, { surf:METAL });
    rack(33.2, -46.8, PI / 2); rack(62.8, -62, -PI / 2); crate(61.8, -46, 1.2, .2); crate(62, -44.6, 1, .5); barrel(60.6, -45.2); barrel(35.4, -64.4); barrel(36.6, -65.1, 1); crate(44, -68.4, 1.2, .1); crate(45.4, -68.5, 1, .4);
    for (const [x, z] of [[43.6, -40.6], [52.4, -40.6]]) { m.rod([x, y, z], [x, y + 2.9, z], .15, .15, OAK, { round:6 }); m.rod([x - .5, y + 2.3, z], [x + .5, y + 2.3, z], .1, .1, OAK, { round:6 }); skull(x, y + 2.8, z, .36); solid(x, z, .3, .3, 2.5); }
    for (const z of [-46, -62]) banner(63.5, y + 9, z, -PI / 2, 2.8, 5.4, '#8f2f22', '#1d1512', .95); banner(32.5, y + 9, -45, PI / 2, 2.4, 4.6, '#8f2f22', '#1d1512', .95); banner(32.5, y + 9, -63, PI / 2, 2.4, 4.6, '#8f2f22', '#1d1512', .95);
    for (let i = 0; i < 34; i++) bone(spread(35, 61), y, spread(-68, -41), spread(.25, .6)); for (let i = 0; i < 6; i++) skull(spread(43, 53), y - .02, spread(-50, -58) - (i % 2) * 6, .2); bits(r, 30); }

  // ---- 西階
  for (const z of [R.stair.z0 + .5, R.stair.z1 - .5]) for (let i = 0; i < 8; i++) { const x = 30.6 - i * 2.75, y = floorAt(x, -54); m.box(x, y + .55, z, 2.76, 1.5, .8, TONE.wall, { surf:CARVED }); m.box(x, y + 1.36, z, 2.8, .16, 1, TONE.pale, { surf:CARVED }); solid(x, z, 2.76, .8, 1.4, 0, y - .5); }
  for (const s of [-1, 1]) for (let i = 0; i < 24; i++) { const x = 32 - (i + .5) * R.stair.w / 24, y = R.stair.y + RISE * (i + 1) / 24; m.box(x + .05, y + .012, -54 + s * 2.2, .7, .02, .09, TONE.blue, { surf:RUNE, glow:.7 }); }

  // ---- 守層房前廳和青銅門
  { const r = R.bronze, y = r.y, gx = -7, z = r.z0;
    quad(gx - 1.9, z + 1.4, gx + 1.9, -44, y + .012, '#6d2f2c', { surf:CLOTH, extra:.1 }); for (const s of [-1, 1]) quad(gx + s * 1.9 - .1, z + 1.4, gx + s * 1.9 + .1, -44, y + .016, GOLD, { surf:METAL });
    quad(9.8, -55.9, -5.1, -52.1, y + .011, '#6d2f2c', { surf:CLOTH, extra:.1 });
    ring(gx, y + .02, -54, 4.4, 4.56, TONE.blue, { surf:RUNE, glow:1.2 }, 56); ring(gx, y + .018, -54, 3.1, 4.35, TONE.pale, { surf:CARVED }, 56); ring(gx, y + .02, -54, 2.95, 3.05, TONE.blue, { surf:RUNE, glow:1 }, 48);
    const leaves = [1, -1].map(() => mason(kit.randomizer(5302), true)); doors.push(...leaves);
    m.group(gx, 0, z, 0, () => {
      const hw = 4.3, H = 10.4, arc = (w, h, k = 12) => [[-w, y], ...Array.from({ length:k + 1 }, (_, i) => { const a = PI - PI * i / k; return [w * cos(a), y + h - w * .62 + w * .62 * sin(a)]; }), [w, y]];
      const a = arc(hw, H), b = arc(hw + .9, H + .8), c = arc(hw + 1.9, H + 1.7);
      for (const s of [-1, 1]) m.block(s * 5.55, y - .1, y + 13.4, 0, .7, .7, 2.5, 2.5, TONE.dark); m.block(0, y + 10.5, y + 13.4, 0, .7, .7, 8.7, 8.7, TONE.dark); m.band(c, b, 1.05, .4, TONE.pale); m.band(b, a, 1.3, .6, TONE.warm);
      // 兩扇門各自一個網格，以門軸為原點，才能推開
      for (const s of [1, -1]) leaves[s > 0 ? 0 : 1].group(-s * hw, 0, -.8, 0, () => { const m = leaves[s > 0 ? 0 : 1], half = a.map(([u, v]) => [s * max(0, s * u), v]).filter((p, i, l) => !i || p[0] !== l[i - 1][0] || p[1] !== l[i - 1][1]);
        m.panel(half, .74, '#7d5630', { surf:METAL, extra:.4 }); m.group(0, 0, 0, PI, () => m.panel(half.map(([u, v]) => [-u, v]), -.5, '#5d4128', { surf:METAL, extra:.5 })); m.box(s * 2.12, y + 4.6, .62, 4, .5, .2, BRONZE, { surf:METAL }); m.box(s * .05, y + H / 2, .78, .1, H, .06, '#241a12', { surf:METAL });
        for (const [y0, h] of [[.5, 2.1], [3, 2.6], [6, 2]]) { const x = s * 2.12, w = 3.5; for (const e of [-1, 1]) { m.box(x + e * w / 2, y + y0 + h / 2, .86, .2, h + .2, .22, BRONZE, { surf:METAL, extra:.8 }); m.box(x, y + y0 + h / 2 + e * h / 2, .86, w, .2, .22, BRONZE, { surf:METAL, extra:.8 }); } }
        for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) m.add(new THREE.SphereGeometry(.13, 8, 6), GOLD, { surf:METAL, smooth:true, x:s * (.62 + j * 3), y:y + [.28, 2.78, 5.8, 8.3, 1.5, 4.3][i], z:.92 });
        m.add(new THREE.TorusGeometry(.52, .09, 8, 20), GOLD, { surf:METAL, smooth:true, x:s * 1.05, y:y + 3.9, z:1.05 }); m.add(new THREE.SphereGeometry(.24, 10, 8), BRONZE, { surf:METAL, smooth:true, x:s * 1.05, y:y + 4.4, z:.98 });
        // 下格：交叉的斧，上格：狗頭人王的側臉
        for (const e of [-1, 1]) { m.rod([s * 2.12 - e * 1.1, y + .75, .95], [s * 2.12 + e * 1.1, y + 2.35, .95], .12, .1, BRONZE, { surf:METAL }); m.group(s * 2.12 + e * .95, y + 2.2, .95, 0, () => m.add(new THREE.CylinderGeometry(.42, .42, .1, 12, 1, false, e > 0 ? .4 : 2.3, 1.9).rotateX(PI / 2), BRONZE, { surf:METAL, extra:.7 })); }
        const face = [[.1, 0], [1, .15], [1.55, .5], [1.5, .72], [.85, .95], [.75, 1.5], [.42, 1.15], [.1, 1.9], [-.35, 1.3], [-.7, 1], [-.75, .2]].map(([u, v]) => [s * 2.12 - s * u * .95, y + 3.35 + v]); m.add(new THREE.ExtrudeGeometry(new THREE.Shape(face.map(q => new THREE.Vector2(...q))), { depth:.12, bevelThickness:.07, bevelSize:.06, bevelSegments:2 }), GOLD, { surf:METAL, z:.84, extra:.1 }); m.box(s * 1.62, y + 4.12, 1.05, .24, .1, .05, '#ff5a2c', { surf:RUNE, glow:2 });
      const seam = (r0, r1, a0, a1, cy = y + 7.1) => { const n = 18, p = q => Array.from({ length:n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [q * sin(t), cy + q * cos(t)]; }); m.band(p(r1), p(r0), .95, .05, TONE.blue, { surf:RUNE, glow:1.9 }); };
      if (s > 0) { seam(1.35, 1.47, 0, PI); seam(.98, 1.06, .5, PI); seam(.55, .64, 2.2, PI); seam(.55, .64, 0, 1.62); } else { seam(1.35, 1.47, PI, TAU); seam(.98, 1.06, PI, 5.2); seam(.55, .64, PI, TAU); }
      });
    });
    solids.push({ kind:'box', x:gx, z:z + .2, w:8.8, d:.9, y0:y - .1, y1:y + 13, turn:0, gate:'bronze' }); for (const s of [-1, 1]) solid(gx + s * 5.55, z + .4, 2.5, .9, 13, 0, y);
    for (const s of [-1, 1]) { m.group(0, y - .6, 0, 0, () => guardian(m, gx + s * 10.2, 7.4, z + 3.6, 0, .36, true)); solid(gx + s * 10.2, z + 3.4, 3.4, 3.4, 7.5, 0, y); }
    for (const s of [-1, 1]) banner(r.x + s * 12.6, y + 11, r.z1 - .5, PI, 2.8, 6.4, '#5c2530', GOLD, .5); banner(r.x0 + .5, y + 11, r.z, PI / 2, 2.8, 6.4, '#5c2530', GOLD, .5); bits(r, 14); }
  // ---- 王座廳：領主的地方。中間空出來打，柱子可以擋住視線
  { const r = R.throne, y = r.y, cx = -7, back = r.z0; quad(R.sill.x0 + 2.4, R.sill.z0, R.sill.x1 - 2.4, R.sill.z1, y + .011, '#6d2f2c', { surf:CLOTH, extra:.1 });
    quad(cx - 2.1, -107.5, cx + 2.1, r.z1, y + .012, '#6d2f2c', { surf:CLOTH, extra:.35 }); for (const s of [-1, 1]) quad(cx + s * 2.1 - .1, -107.5, cx + s * 2.1 + .1, r.z1, y + .016, GOLD, { surf:METAL });
    ring(cx, y + .02, -90, 13.4, 13.7, '#c2452c', { surf:RUNE, glow:.55 }, 72); ring(cx, y + .018, -90, 12.6, 13.3, TONE.dark, { surf:CARVED }, 72); ring(cx, y + .02, -90, 5.2, 5.32, '#c2452c', { surf:RUNE, glow:.5 }, 48);
    for (let i = 0; i < 16; i++) { const a = TAU * i / 16; m.group(cx + sin(a) * 9.2, y + .019, -90 + cos(a) * 9.2, a, () => m.box(0, 0, 0, i % 4 ? .1 : .3, .02, i % 4 ? 5.4 : 7, i % 4 ? TONE.dark : '#8d3a28', { surf:CARVED })); }
    // 三級台和骨座
    for (let i = 0; i < 3; i++) { const w = 17 - i * 3.4, d = 7.4 - i * 1.7, h = .3 * (i + 1); m.box(cx, y + h / 2, back + d / 2, w, h, d, i % 2 ? TONE.pale : TONE.warm, { surf:CARVED }); solid(cx, back + d / 2, w, d, h, 0, y); }
    m.group(cx, y + .9, back + 1.7, 0, () => {
      m.box(0, .75, .1, 3.1, 1.5, 2.1, TONE.dark, { surf:CARVED }); m.box(0, 1.56, .15, 2.6, .16, 1.9, '#7d2a26', { surf:CLOTH }); m.panel([[-1.7, 0], [1.7, 0], [1.9, 4.8], [1.1, 5.7], [0, 6.6], [-1.1, 5.7], [-1.9, 4.8]], -.72, TONE.dark, { surf:CARVED }); m.box(0, 2.9, -.98, 3.3, 5.6, .5, TONE.dark, { surf:CARVED }); m.box(0, 3.1, -.68, 2.1, 2.9, .1, '#7d2a26', { surf:CLOTH });
      for (const s of [-1, 1]) { m.box(s * 1.62, 1.55, .15, .62, 2.3, 2.3, TONE.warm, { surf:CARVED }); m.box(s * 1.62, 2.78, .2, .8, .2, 2.5, GOLD, { surf:METAL });
        // 椅背兩側插滿獸骨
        for (let i = 0; i < 6; i++) { const a = .16 + i * .23, l = 3.2 - i * .28; m.rod([s * (1.3 + i * .1), 3.2 + i * .1, -.9], [s * (1.3 + i * .1 + sin(a) * l), 3.2 + cos(a) * l + i * .1, -.75], .26, .07, '#d8cfb6', { surf:CARVED, round:7, end:.12 }); } }
      m.group(0, 5.1, -.55, 0, () => skull(0, 0, 0, .78)); });
    solid(cx, back + 1.3, 4.2, 2.6, 7, 0, y + .9);
    for (const s of [-1, 1]) { banner(cx + s * 9.8, y + 15.2, back + .5, 0, 4, 9.5, '#8f2f22', '#1d1512', .95); for (const z of [-83.5, -94.5]) banner(s > 0 ? r.x1 - .5 : r.x0 + .5, y + 13.4, z - 5.4, -s * PI / 2, 3, 6.6, '#8f2f22', '#1d1512', .95); }
    banner(cx, y + 17.4, back + .45, 0, 5.4, 6.4, '#5c2530', GOLD, .5);
    for (const [x, z, a] of [[-30.5, -81, PI / 2], [16.5, -103, -PI / 2]]) rack(x, z, a);
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) blade(cx + s * spread(11.5, 21), y - .12, spread(-113.5, -109.5), spread(-.4, .4), random() * 6, spread(1, 1.5));
    for (const [x, z] of [[-28.6, -112.4], [14.6, -112.6]]) { for (let i = 0; i < 26; i++) bone(x + spread(-1.7, 1.7), y + spread(0, .5), z + spread(-1.6, 1.6), spread(.3, .8)); for (let i = 0; i < 7; i++) skull(x + spread(-1.5, 1.5), y + spread(0, .35), z + spread(-1.2, 1.2), spread(.22, .34)); solid(x, z, 3.4, 3.2, .8, 0, y); }
    for (let i = 0; i < 26; i++) { const a = random() * TAU, q = spread(14, 21); const x = cx + sin(a) * q, z = -91 + cos(a) * q; if (x > r.x0 + 1 && x < r.x1 - 1 && z > -108 && z < r.z1 - 1) bone(x, y, z, spread(.25, .6)); }
    bits(r, 44, .25, .95, 2.4); }
  bits(R.restIn, 5, .2, .5, .8); bits(R.restOut, 9, .2, .7, .8); bits(R.pass, 4, .2, .5, .8);

  const hall = R.bronze, skin = mazeSkin(clock), leaf = doors.map((d, i) => { const o = new THREE.Mesh(d.finish(), skin), s = i ? -1 : 1; o.name = 'maze-door' + i; o.position.set(-7 + s * 4.3, 0, hall.z0 + .8); group.add(o); return o; }); let swing = 0;
  const mesh = new THREE.Mesh(m.finish(), skin); mesh.name = 'maze-stone'; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; group.add(mesh);
  const flames = fire.finish(); flames.name = 'maze-fire'; group.add(flames); group.add(chalk()); group.add(shafts(beams, clock));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  return { group, clock, update(dt, elapsed, open, z) {
    if (!calm.matches) clock.value = elapsed;
    // 青銅門：很重，先慢後快，向內推開。遠處不畫
    const to = open ? 1 : 0; swing = calm.matches ? to : swing + max(-dt / 2.6, min(dt / 2.6, to - swing)); const q = swing * swing * (3 - 2 * swing);
    leaf.forEach((o, i) => { o.rotation.y = (i ? 1 : -1) * 1.52 * q; o.visible = z < -30; }); kit.walk?.setGate('bronze', swing > .62);
  } };
}

// 粉筆記號：前一隊人留下的回程箭頭，和休息室牆上的字
function chalk() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 512;
  g.strokeStyle = g.fillStyle = '#efe9da'; g.lineWidth = 17; g.lineCap = g.lineJoin = 'round';
  g.beginPath(); g.moveTo(450, 132); g.bezierCurveTo(330, 118, 210, 142, 66, 124); g.moveTo(66, 124); g.lineTo(150, 58); g.moveTo(66, 124); g.lineTo(158, 196); g.stroke();
  g.lineWidth = 11; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(600 + i * 46, 60 + i * 4); g.lineTo(588 + i * 46, 190); g.stroke(); } g.beginPath(); g.moveTo(560, 172); g.lineTo(780, 84); g.stroke();
  g.font = '700 170px "KaiTi","DFKai-SB","Noto Serif TC","Microsoft JhengHei",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.save(); g.translate(512, 390); g.rotate(-.03); g.fillText('先喘口氣', 0, 0); g.restore();
  // 粉筆的粗糙邊
  const d = g.getImageData(0, 0, 1024, 512); for (let i = 3; i < d.data.length; i += 4) if (d.data[i]) { const x = (i >> 2) % 1024, y = (i >> 2) / 1024 | 0; d.data[i] *= .5 + .5 * abs(sin(x * 1.7 + y * 2.9) * cos(x * .63 - y * 1.31)); } g.putImageData(d, 0, 0);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const at = [], uv = [], put = (x, y, z, rot, w, h, u0, v0, u1, v1) => { const ax = cos(rot) * w / 2, az = -sin(rot) * w / 2; for (const [a, b] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { at.push(x + ax * a, y + b * h, z + az * a); uv.push(a < 0 ? u0 : u1, b ? v1 : v0); } };
  const y = ROOMS[0].y, arrow = (x, z, rot, flip, up = 0) => put(x, y + 1.35 + up, z, rot, 1.5, .75, flip ? .5 : 0, .5, flip ? 0 : .5, 1);
  // 箭頭指向來路。轉角、休息室南口、休息室北口、西階下、青銅門旁
  arrow(4.62, 25.2, -PI / 2, true); arrow(6.2, 23.66, PI, true); arrow(43.86, 5, PI / 2, false); arrow(43.86, -34, PI / 2, false); arrow(33.1, -47.6 - 12.9, PI / 2, false); arrow(11.5, -49.4, PI, false, RISE * .95);
  put(48, y + 9.4, -23.6, 0, 4.4, 1.5, .1, .04, .9, .46); put(35.42, y + 1.5, -9.6, PI / 2, 1.3, .8, .53, .56, .78, .94);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent:true, depthWrite:false, color:'#b9aa92', polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 })); mesh.name = 'maze-chalk'; return mesh;
}

// 天光的光柱，光裡有慢慢飄的塵
function shafts(list, clock) {
  const at = [], uv = [], n = 20;
  for (const [x, y0, y1, z, k] of list) for (const g of [.72, 1, 1.25]) for (let i = 0; i < n; i++) {
    const p = (j, t) => { const a = PI * 2 * j / n, r = k * g * (.95 + .75 * (1 - t)); return [x + sin(a) * r + (1 - t) * .5, y0 + (y1 - y0) * t, z + cos(a) * r]; };
    for (const [j, t] of [[i, 0], [i + 1, 0], [i + 1, 1], [i, 0], [i + 1, 1], [i, 1]]) { at.push(...p(j, t)); uv.push(j / n, t); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, uniforms:{ uTime:clock },
    vertexShader:'varying vec2 at; varying float edge; varying vec3 w; void main(){ at=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; vec3 e=normalize(cameraPosition-p.xyz); e.y=0.; edge=abs(dot(normalize(e),normalize(vec3(normal.x,0.,normal.z)))); gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader:'uniform float uTime; varying vec2 at; varying float edge; varying vec3 w; float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} void main(){ float k=pow(edge,1.8)*smoothstep(0.,.25,at.y)*(.35+.65*at.y)*(.8+.2*sin(at.x*31.+uTime*.2)); vec2 g=vec2(at.x*34.,w.y*2.2+uTime*.12),c=floor(g); float d=smoothstep(.10,.0,length(fract(g)-.5-.3*sin(vec2(h(c)*6.+uTime*.3,h(c+3.)*6.))))*step(.82,h(c)); gl_FragColor=vec4(vec3(.80,.95,.66)*k*(.052+d*.32),1.); }' }));
  mesh.name = 'maze-light'; mesh.renderOrder = 5; mesh.frustumCulled = false; return mesh;
}
