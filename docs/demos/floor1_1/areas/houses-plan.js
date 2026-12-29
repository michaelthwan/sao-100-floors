// 房屋的配置。每棟按固定佔地拆成一至數個體塊，再決定門窗、店面和屋頂雜物。
// 結果全部寫入資料表，之後不再改動。單位為公尺，原點在廣場中心，北為 Z 負向。
import { buried, masonry, restyle, trim, wallAt } from './houses-dress.js?v=7';
import { SHOPS } from './fine-plots.js?v=1';
const { sin, cos, PI, hypot, min, max, floor, abs, round, sign } = Math;
export const COLS = 6, MARGIN = .7, PARAPET = .42;

// 牆色以白為主，約四成為米黃、赭、暖灰和灰粉。鄰近的房屋略帶同一種色調。
const WHITES = [0xf8f1e2, 0xf6ecd8, 0xf5efe2, 0xf7e9cf, 0xf3ead8], HUES = [
  [0xe6d3ab, 0xdcc394, 0xe9dcc0, 0xd3b27c], [0xf2dfb4, 0xe5c284, 0xf6ead0, 0xd9ac68], [0xe8baa2, 0xdc9f88, 0xf0d2bd, 0xd0896e], [0xf0dcae, 0xe6cf9c, 0xf5e8c8, 0xdcb880]];
const BASES = [0x9a8c76, 0x8b8273, 0xa3937a, 0x857866, 0x94897c];
const FLATS = [0xefeade, 0xded8ca, 0xc9c3b6, 0xb4b1a9], TILES = [0xbc5e39, 0xac5133, 0xc66e42, 0x9f4c32, 0xb86e4c, 0xac5e3f];
const SHUTTERS = [0x5a7688, 0x5c7d63, 0x4a7678, 0x945442, 0x745a40, 0x76858f, 0x9c8050];
const CLOTHS = [0xe2583e, 0x3d86c6, 0xf0b63a, 0x4fa35a, 0xe9803a, 0x35a3a0, 0xc94f6a, 0x5b6fc0];
const DOORS = [0x7a5233, 0x6b4a34, 0x3f6d78, 0x4d7050, 0x8d4433, 0x8a6a45];
const FLOWERS = [0xe2566b, 0xf2c84b, 0xf0f0ea, 0xb06fc4, 0xee8a4a];

// 各類零件的可見距離。由遠到近排列，更新時可以提早停止。
export const KINDS = {
  awning:900, tree:760, dormer:520, chimney:430, pergola:175, laundry:172, balcony:170, shop:150, hatch:150, ivy:135,
  well:130, crates:95, pots:90, band:112, window:0, door:0, shutters:0, hood:0, kerb:85, lantern:75, pipe:75,
  // 近景的石木細節
  gate:0, niche:104, oriel:240, blinds:0, arch:78, lintel:78, truss:112, quoin:92, sill:100, post:84, brace:84, footing:56, patch:60, scar:52, gash:60, damp:64, nook:64, bracket:80, sign:95, deck:150, tiles:46, stair:150,
};
export const NEAR = 112;
for (const k in KINDS) KINDS[k] ||= NEAR;
const ORDER = Object.keys(KINDS).sort((a, b) => KINDS[b] - KINDS[a]);

// 改建為旅館的一棟，面向北門大路，近水池花園
const INN = { house:236, eave:5.95, rise:2.7 };
// 讓給精細店鋪的地，見 fine-plots.js。只擋住雜物和門，不畫也不設碰撞
const plotOf = p => ({ ...p.ground, a:0, c:1, s:0, y0:0, inn:true }), CLEARED = Object.fromEntries(SHOPS.filter(p => p.house !== null).map(p => [p.house, p]));
// 一扇窗的亮度。著色器用同一條算式，遠近才會一致。
const glowOf = (v, k) => { const t = v.seed * .98 * 57 + k * .371; return .3 + .7 * (t - floor(t)); };

// 房屋和炊煙各要一份，同一座城只算一次。
export const planTown = (town, randomizer) => town[KEPT] ??= layOut(town, randomizer);
const KEPT = Symbol.for('house-plan');
function layOut(town, randomizer) {
  const R = town.radius, [palaceZ, palaceW] = town.palace;
  const inside = (x, z, poly) => {
    let odd = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [a, b] = poly[i], [c, d] = poly[j];
      if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) odd = !odd;
    }
    return odd;
  };
  // 其他區的範圍。m 為額外距離。
  const foreign = (x, z, m = 0) => {
    const u = abs(x);
    return z < town.poolN + 1 && u < town.aveN + 1 + m || z > town.poolS - 1 && z < 0 && u < town.aveS + 1 + m
      || hypot(x, z) < town.plaza + 2 + m || u < palaceW + 8 + m && z > 0 && z < palaceZ + palaceW + 10 + m
      || inside(x, z, town.garden) || m > 0 && [[m, 0], [-m, 0], [0, m], [0, -m]].some(([a, b]) => inside(x + a, z + b, town.garden));
  };
  const streets = town.streets.map(([x0, z0, x1, z1, w]) => {
    const l = hypot(x1 - x0, z1 - z0);
    return { x0, z0, dx:(x1 - x0) / l, dz:(z1 - z0) / l, l, half:w / 2 };
  });
  // 到最近街道邊緣的距離，街道內為負
  const toStreet = (x, z, skip) => {
    let best = 99;
    for (let i = 0; i < streets.length; i++) {
      const s = streets[i]; if (s === skip) continue;
      const u = (x - s.x0) * s.dx + (z - s.z0) * s.dz, v = abs((x - s.x0) * s.dz - (z - s.z0) * s.dx), w = max(0, -u, u - s.l);
      // 較遠的街道不必開方
      if (max(v, w) - s.half > best + 1e-6) continue;
      best = min(best, hypot(w, v) - s.half);
    }
    return best;
  };
  const green = (x, z) => min(...town.patches.map(([a, b, p, q]) => (hypot((x - a) / p, (z - b) / q) - 1) * min(p, q)));

  // 平滑的隨機值 0..1，用於成片的色調和燈火
  const spark = (i, j, k) => { const v = sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - floor(v); };
  function drift(x, z, size, k) {
    const u = x / size, v = z / size, i = floor(u), j = floor(v), a = (u - i) ** 2 * (3 - 2 * (u - i)), b = (v - j) ** 2 * (3 - 2 * (v - j));
    return (spark(i, j, k) * (1 - a) + spark(i + 1, j, k) * a) * (1 - b) + (spark(i, j + 1, k) * (1 - a) + spark(i + 1, j + 1, k) * a) * b;
  }

  // ---- 體塊
  // plots 為原本的佔地，門、碰撞和遮擋都按它計算；volumes 為要畫的體塊
  const volumes = [], plots = [], owners = [], lamps = [];
  let inn;
  town.houses.forEach(([x, z, w, d, lean, high, roof], i) => {
    if (CLEARED[i]) { const v = plotOf(CLEARED[i]); volumes.push(v); plots.push(v); return; }
    if (i === INN.house) {
      // 旅館自己建模，這裡只留佔地
      const a = lean * PI / 180, v = { x, z, a, c:cos(a), s:sin(a), w, d, h:INN.eave, y0:0, rise:INN.rise, inn:true };
      volumes.push(v); plots.push(v); inn = v;
      return;
    }
    const r = randomizer(i * 7919 + 13), pick = list => list[floor(r() * list.length)], a = lean * PI / 180;
    const house = { x, z, r, reach:hypot(w, d) / 2 + 1.5, volumes:[], parts:[], cloth:pick(CLOTHS), door:pick(DOORS), flower:pick(FLOWERS),
      shutter:pick(SHUTTERS), shutters:r() < .62, hood:r() < .3, timber:r() < .34, pitch:2.35 + r() * .55, ww:.82 + r() * .26, wall:0, base:pick(BASES) };
    const paint = () => { const k = drift(x, z, 90, 3) * 1.6 - .3 + (r() - .5) * .9; return r() < .5 ? pick(WHITES) : pick(HUES[max(0, min(3, floor(k * 4)))]); };
    house.wall = paint();
    // 有人在家的機會。成片變化，夜裡才有安靜的暗處。
    house.home = max(.06, min(.97, .54 + (drift(x, z, 46, 7) - .5) * 1.9 + (r() - .5) * .5));
    if (toStreet(x, z) < 11) house.home = max(house.home, .34 + i * .618 % 1 * .5);   // 大路兩旁多數人家亮燈
    owners.push(house);
    const stone = r() < .22 ? 4 : 0, quoin = r() < .34 ? 2 : 0, k2 = r(), dado = !stone && k2 < .3 ? 8 : 0, frame = k2 > .88 ? 16 : 0;
    const put = (cx, cz, vw, vd, h, tile, more = {}) => {
      const swap = tile && vw < vd, b = swap ? a + PI / 2 : a, y0 = more.y0 ?? 0, rise = tile ? min(.42 * h, .4 * min(vw, vd)) : 0;
      const wallH = tile ? h - .1 : h - .55, floors = more.shed ? 1 : max(1, min(3, round(wallH / 2.72)));
      const v = { house, x:x + cx * cos(a) - cz * sin(a), z:z + cx * sin(a) + cz * cos(a), a:b, c:cos(b), s:sin(b), w:swap ? vd : vw, d:swap ? vw : vd, h, y0, rise, floors,
        fh:wallH / floors, shed:!!more.shed, wall:more.wall ?? house.wall, roof:tile ? pick(TILES) : FLATS[min(roof, 3)] ?? pick(FLATS), style:(house.shutters && !more.shed ? 1 : 0) + (more.shed ? 0 : quoin + stone + dado + frame), seed:r() };
      v.sill = max(.72, min(1.02, v.fh * .35)); v.wh = max(.8, min(1.42, v.fh - v.sill - .48)); v.ww = house.ww;
      v.cols = [v.w, v.d].map(l => max(1, min(COLS, floor((l - MARGIN) / house.pitch))));
      v.plot = { x:v.x, z:v.z, a:b, c:v.c, s:v.s, w:v.w, d:v.d, y0, h, rise, top:y0 + h - (rise ? 0 : PARAPET) };
      volumes.push(v); house.volumes.push(v); plots.push(v.plot);
      return v;
    };
    // 相鄰房屋有少量重疊，高度錯開才不會閃爍
    const h = high + (r() - .5) * .26, fall = side => (r() < .5 ? -1 : 1) * side, tile = roof > 3, k = r();
    let main;
    if (w > 13.4 && (!tile || k < .6)) {
      // 長屋分成兩至三戶，高低和牆色不同
      const n = w > 16 ? 3 : 2;
      let at = -w / 2;
      for (let j = 0; j < n; j++) {
        const part = j < n - 1 ? w / n * (.9 + r() * .2) : w / 2 - at, tall = j === floor(k * 7) % n;
        const v = put(at + part / 2, 0, part + (j < n - 1 ? .1 : 0), d - (tall ? 0 : .2 + r() * .5), tall ? h : max(3.3, h - .7 - r() * 1.9), tile && j % 2 === 0, { wall:paint() });
        if (tall) main = v;
        at += part;
      }
    } else if (tile) {
      if (k < .5) main = put(0, 0, w, d, h * .8, true);
      else {
        const share = .6 + r() * .14, s = fall(1);
        main = put(s * w * (1 - share) / 2, 0, w * share, d, h * .8, true);
        put(-s * w * share / 2, 0, w * (1 - share) + .1, d - .3 - r() * .5, max(3, h * .8 - 1.6 - r()), false);
      }
    } else if (k < .27) main = put(0, 0, w, d, h, false);
    else if (k < .72) {
      const share = .52 + r() * .16, s = fall(1);
      main = put(s * w * (1 - share) / 2, 0, w * share, d, h, false);
      put(-s * w * share / 2, 0, w * (1 - share) + .1, d - .24 - r() * .6, max(2.95, h - (h > 6.5 ? 2.7 : 1.7) - r() * .5), false, r() < .3 ? { wall:paint() } : {});
    } else {
      // 上層退縮，下層屋頂成為露台
      const low = max(3, h - 2.75), sw = w * (.55 + r() * .15), sd = d * (.62 + r() * .16), sx = fall((w - sw) / 2 - .02), sz = fall((d - sd) / 2 - .02);
      put(0, 0, w, d, low, false);
      main = put(sx, sz, sw, sd, h - low + PARAPET, false, { y0:low - PARAPET });
    }
    house.main = main;
    if (!main.rise && main.w > 5.2 && main.d > 5.6 && r() < .4) {
      const sw = 2.1 + r() * 1.2, sd = 1.9 + r() * .7, u = fall(main.w / 2 - sw / 2 - .5), t = fall(main.d / 2 - sd / 2 - .5);
      const lx = main.x - x, lz = main.z - z, cx = lx * cos(a) + lz * sin(a), cz = -lx * sin(a) + lz * cos(a);
      house.hut = put(cx + u, cz + t, sw, sd, 2.05 + r() * .35, r() < .3, { y0:main.y0 + main.h - PARAPET - .02, shed:true });
    }
  });
  for (const p of SHOPS) if (p.house === null) { const v = plotOf(p); volumes.push(v); plots.push(v); }

  // ---- 某點上方最高的體塊
  const grid = new Map(), cell = 9, spot = (i, j) => i * 4096 + j;
  for (const v of plots) {
    const e = hypot(v.w, v.d) / 2;
    for (let i = floor((v.x - e) / cell); i <= floor((v.x + e) / cell); i++) for (let j = floor((v.z - e) / cell); j <= floor((v.z + e) / cell); j++) {
      const k = spot(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(v);
    }
  }
  const cover = (x, z, m = 0) => {
    let top = 0;
    const list = grid.get(spot(floor(x / cell), floor(z / cell))); if (!list) return 0;
    for (let i = 0; i < list.length; i++) {
      const v = list[i], a = x - v.x, b = z - v.z;
      if (abs(a * v.c + b * v.s) < v.w / 2 + m && abs(b * v.c - a * v.s) < v.d / 2 + m) top = max(top, v.y0 + v.h + v.rise * .6);
    }
    return top;
  };

  // 由一點向外走，通道至少 0.9 公尺闊。四面被房屋圍住的小院走不進去，不放石階
  const seen = new Uint16Array(256 * 256), trail = new Uint16Array(4096); let turnNo = 0;
  const reached = (x, z) => {
    let n = 1; trail[0] = 128 * 256 + 128; seen[trail[0]] = ++turnNo;
    for (let q = 0; q < n; q++) for (const to of [1, -1, 256, -256]) {
      const c = trail[q] + to; if (n > 600) return true;
      if (seen[c] === turnNo) continue;
      seen[c] = turnNo; if (!cover(x + ((c & 255) - 128) * .5, z + ((c >> 8) - 128) * .5, .45)) trail[n++] = c;
    }
    return false;
  };

  // ---- 臨街房屋的外形。plots 只更新高度，佔地不變。
  const drop = v => { volumes.splice(volumes.indexOf(v), 1); plots.splice(plots.indexOf(v.plot), 1); for (const list of grid.values()) { const k = list.indexOf(v.plot); if (k >= 0) list.splice(k, 1); } };
  const site = { toStreet, foreign, cover, volumes, drop };
  let fronts0 = 0, pitched0 = 0;
  owners.forEach((house, i) => { if (restyle(house, i, site)) { fronts0++; if (house.volumes.some(v => v.rise && !v.shed && !v.bay)) pitched0++; } });
  masonry(owners);

  // ---- 門窗。面的次序為 +z、-z、+x、-x，和著色器相同。
  const FACE = [[0, 1, 0], [0, -1, PI], [1, 0, PI / 2], [-1, 0, -PI / 2]];
  function cells(v) {
    const list = [];
    // 轉了屋脊的體塊按原來的次序列出，門才會留在原位
    for (const face of v.flip && !v.y0 ? [2, 3, 1, 0] : [0, 1, 2, 3]) {
      const [fx, fz, turn] = FACE[face], across = face < 2 ? v.w : v.d, deep = (face < 2 ? v.d : v.w) / 2, n = v.cols[face < 2 ? 0 : 1], span = across - MARGIN;
      for (let k = 0; k < n; k++) {
        const c = v.flip && !v.y0 && face > 1 ? n - 1 - k : k, u = (c + .5) / n * span - span / 2, lx = fx ? fx * deep : u, lz = fz ? fz * deep : u;
        const x = v.x + lx * v.c - lz * v.s, z = v.z + lx * v.s + lz * v.c, nx = fx * v.c - fz * v.s, nz = fx * v.s + fz * v.c;
        list.push({ v, face, c, u, x, z, nx, nz, turn:turn - v.a, wide:span / n });
      }
    }
    return list;
  }
  const clear = (e, y, reach) => {
    for (let t = .3; t <= reach; t += .45) if (cover(e.x + e.nx * t, e.z + e.nz * t) > y) return t - .3;
    return reach;
  };
  const white = 0xffffff, r2 = e => spark(floor(e.x * 7), floor(e.z * 7), 5);
  let sealed = 0;
  for (const house of owners) {
    const { r } = house, add = (kind, x, y, z, turn, sx = 1, sy = 1, sz = 1, a = white, b = white, lit = 0) => house.parts.push({ kind, x, y, z, turn, sx, sy, sz, a, b, lit, seed:r() });
    const on = (e, kind, y, out = 0, sx, sy, sz, a, b, side = 0, lit = 0) => add(kind, e.x + e.nx * out + e.nz * side, e.v.y0 + y, e.z + e.nz * out - e.nx * side, e.turn, sx, sy, sz, a, b, lit);
    const all = house.volumes.flatMap(cells), low = all.filter(e => e.v.y0 === 0);
    for (const v of house.volumes) { v.mask = [0, 0, 0, 0]; v.lit = [0, 0, 0, 0]; }
    // 門向著最闊的空地，近街道優先
    for (const e of low) {
      e.open = clear(e, .8, 13);
      e.road = toStreet(e.x + e.nx * 2, e.z + e.nz * 2);
      e.rank = e.open + (e.road < 2.5 ? 5 : 0) + (foreign(e.x + e.nx * 4, e.z + e.nz * 4) ? 4 : 0) + r();
    }
    low.sort((a, b) => b.rank - a.rank);
    const doors = [], taken = new Set(), rects = new Map();
    const mark = (e, hw, y0, y1) => { if (!rects.has(e.v)) rects.set(e.v, [[], [], [], []]); rects.get(e.v)[e.face].push([e.u, hw, y0, y1]); };
    for (const e of low) {
      if (doors.length > 1 || e.open < (doors.length ? 1.6 : .75)) break;
      if (doors.some(o => o.v === e.v) || e.wide < 1.5 || foreign(e.x + e.nx * .66, e.z + e.nz * .66)) continue;
      doors.push(e); taken.add(e);
      e.v.mask[e.face] += (e.c + 1) * 2 ** 18;
      const tall = min(2.15, e.v.fh - .22);
      on(e, house.gate ? 'gate' : 'door', 0, 0, 1, tall / 2.1, 1, house.door, house.stone); mark(e, .98, 0, tall + .5);
      if (e.open > 2 && r() < .5) {
        const side = r() < .5 ? .86 : -.86, y = min(2.1, e.v.fh - .5);
        on(e, 'lantern', y, .02, 1, 1, 1, white, white, side, 1);
        if (e.road < 3.2) lamps.push([e.x + e.nx * .4 + e.nz * side, e.z + e.nz * .4 - e.nx * side, { y:y + .15, radius:7.5, power:.75 }]);
      }
      if (e.open > 2.4 && r() < .4) for (const s of r() < .5 ? [1, -1] : [1]) on(e, 'pots', 0, .36, .62, .8, .8, house.flower, white, s * (1 + r() * .15));
      if (e.open > 2.2 && r() < .26) on(e, 'awning', tall + .28, .02, .62, .8, .62, house.cloth);
    }
    if (!doors.length) sealed++;
    // 店面
    let shops = 0;
    const signs = [];   // 最後才放，免得改動店面用的亂數
    for (const e of low) {
      if (taken.has(e) || shops > 1 || e.open < 3.2 || e.wide < 1.9 || e.v.fh < 2.4) continue;
      if (r() > (e.road < 3 ? .5 : .13)) continue;
      const wide = min(1.12, (e.wide - .1) / 2.4), tip = foreign(e.x + e.nx * 1.4, e.z + e.nz * 1.4) ? .56 : 1;
      if (doors.some(o => o.v === e.v && o.face === e.face && abs(o.c - e.c) === 1) && e.wide < 2.2) continue;
      taken.add(e); shops++; mark(e, 1.32 * wide, 0, 2.75);
      if (r2(e) < .75 && !e.v.over && e.v.floors > 1) signs.push(() => on(e, 'sign', e.v.fh + .32, .02, 1, 1, 1, house.cloth, white, wide * 1.36));
      on(e, 'shop', 0, 0, wide, min(1, e.v.fh / 2.75), 1, house.door, house.cloth, 0, r() < .72 ? .55 + r() * .45 : 0);
      on(e, 'awning', min(2.42, e.v.fh - .12), .04, wide, 1, tip, shops > 1 ? CLOTHS[floor(r() * 8)] : house.cloth);
      if (r() < .5 && tip === 1) on(e, 'crates', 0, .75, .8, .8, .8, white, house.flower, (r() - .5) * 1.2);
    }
    for (const put of signs) put();
    // 屋外石階：牆前要有闊落的空地，離街道和門口都要夠遠
    let stair = null;
    if (house.street && house.stone && r2(house) < .42) for (const v of house.volumes) if (!stair && !v.y0 && !v.shed && !v.over && v.floors > 1 && abs(v.fh - 2.8) < .5) for (let face = 0; face < 4 && !stair; face++) {
      const len = face < 2 ? v.w : v.d; if (len < 5.2) continue;
      const u = max(-len / 2 + 2.5, min(len / 2 - 2.5, (spark(floor(v.x), face, 9) - .5) * len)), lo = u - 2.1, hi = u + 2.1;
      if ((rects.get(v)?.[face] ?? []).some(q => q[0] + q[1] > lo && q[0] - q[1] < hi) || house.bay?.host === v && house.bay.hostFace === face) continue;
      let ok = true;
      for (let k = -2.3; k <= 2.3; k += .57) for (const t of [.2, .8, 1.5, 2.4, 3.4, 4.3]) { const [x, z] = wallAt(v, face, u + k, t); if (cover(x, z) || foreign(x, z, .5) || t < 2 && toStreet(x, z) < .5) { ok = false; break; } }
      if (ok && reached(...wallAt(v, face, u - 2.6, .55))) stair = { v, face, u };
    }
    if (stair) {
      const { v, face, u } = stair, [x, z] = wallAt(v, face, u);
      add('stair', x, 0, z, FACE[face][2] - v.a, 1, v.fh / 2.7, 1, house.stone, house.stone); rects.has(v) || rects.set(v, [[], [], [], []]);
      rects.get(v)[face].push([u, 2.1, 0, v.fh], [u + 1.2, .8, v.fh, v.fh + 2.1]);
    }
    let oriels = false;
    for (const e of all) {
      const { v } = e;
      for (let f = 0; f < v.floors; f++) {
        const y = f * v.fh, sill = y + v.sill;
        if (stair && e.v === stair.v && e.face === stair.face && (f === 0 ? abs(e.u - stair.u) < 2.7 : f === 1 && abs(e.u - stair.u - 1.2) < 1.85)) continue;
        if (f === 0 && taken.has(e) || r() < (v.shed ? .45 : .09)) continue;
        const open = clear(e, v.y0 + sill + .1, f ? 3.2 : 1.2);
        if (open < .4 || buried(house, v, e.x + e.nx * .15, e.z + e.nz * .15, v.y0 + sill + .3)) continue;
        const bit = 2 ** (f * COLS + e.c), lamp = !v.shed && r() < house.home ? glowOf(v, f * COLS + e.c) : 0;
        v.mask[e.face] += bit;
        if (lamp) v.lit[e.face] += bit;
        // 二樓臨街的木凸窗，代替普通的窗。前方要有空位
        if (f === 1 && house.street && !v.bay && !v.shed && !v.y0 && open > 2.2 && v.fh > 2.5 && r2(e) < .16 && e.wide > 1.75 && !oriels && !foreign(e.x + e.nx, e.z + e.nz) && !house.volumes.some(o => o.jetty === e.face)) { oriels = true; on(e, 'oriel', y + .88, 0, 1, min(1, (v.fh - .75) / 1.95), 1, v.house.shutter, white, 0, lamp || .3); mark(e, .95, y - .1, y + 2.8); continue; }
        on(e, 'window', sill, 0, v.ww, v.wh / 1.2, 1, v.wall, r() < .35 ? 0xe8dfcc : 0xc8d4d8, 0, lamp);
        const stone = v.shed ? '' : house.opening, frame = floor(v.style / 16) % 2 && (f || v.style > 63) && stone ? 'lintel' : stone;
        mark(e, (stone ? .78 : .66) * v.ww + (v.style & 1 ? .28 : 0), y + v.sill - .24, sill + v.wh + (frame === 'arch' ? .34 : .28));
        if (frame) on(e, frame, sill, 0, v.ww, v.wh / 1.2, 1, house.stone, white, 0, lamp);
        if (v.style & 1) on(e, frame === 'arch' ? 'blinds' : 'shutters', sill, .012, v.ww, v.wh / 1.2, 1, house.shutter);
        if (house.hood && !frame && f === v.floors - 1) on(e, 'hood', sill + v.wh + .1, 0, v.ww, 1, 1, house.timber ? 0x8a6a4a : 0xe3d9c4);
        if (f && !v.shed && open > 2 && r() < .1 && !foreign(e.x + e.nx, e.z + e.nz)) on(e, v.rise || house.gate ? 'deck' : 'balcony', y + v.sill - .72, 0, min(1.1, (e.wide - .1) / 2), 1, 1, house.flower);
        else if (open > .8 && r() < .16) on(e, 'pots', sill - .2, .2, .92 * v.ww, .6, .52, house.flower);
      }
    }
    for (const v of house.volumes) {
      if (v.shed || v.bay || v.over) continue;
      // 樓層線腳、排水管、爬藤
      FACE.forEach(([fx, fz, turn], face) => {
        const half = (face < 2 ? v.d : v.w) / 2, long = face < 2 ? v.w : v.d, at = (u, out) => {
          const lx = fx ? fx * (half + out) : u, lz = fz ? fz * (half + out) : u;
          return [v.x + lx * v.c - lz * v.s, v.z + lx * v.s + lz * v.c];
        };
        const [mx, mz] = at(0, .5), free = cover(mx, mz) < v.y0 + v.fh;
        if (!free) return;
        if (v.seed > .35) for (let f = 1; f < v.floors; f++) !(v.style & 16) && add('band', ...swapY(at(0, 0), v.y0 + f * v.fh - .06), turn - v.a, long + .1, 1, 1, house.timber || v.style & 16 ? 0x7d5f43 : 0xddd0b6);
        if (v.y0) return;
        const end = (r() < .5 ? -1 : 1) * (long / 2 - .2);
        // 水管和爬藤避開門窗、店面和角石
        const taken2 = rects.get(v)?.[face] ?? [], clash = (u, hw, top) => taken2.some(q => abs(q[0] - u) < q[1] + hw && q[2] < top);
        if (r() < .28) { const u = house.corners && house.street ? sign(end) * (long / 2 - .78) : end; if (!clash(u, .12, v.h)) add('pipe', ...swapY(at(u, 0), 0), turn - v.a, 1, (v.h - (v.rise ? .15 : .6)) / 3); }
        else if (r() < .09) { const u = end * .72, k = 1 + r() * .5; if (!clash(u, .55 * k, 3.4)) { add('ivy', ...swapY(at(u, 0), 0), turn - v.a, k, min(1.2, v.h / 5)); if (!rects.has(v)) rects.set(v, [[], [], [], []]); rects.get(v)[face].push([u, .8, 0, 3.4]); } }
      });
      const top = v.y0 + v.h - PARAPET, place = (lx, lz) => [v.x + lx * v.c - lz * v.s, v.z + lx * v.s + lz * v.c], bare = (x, z) => cover(x, z) < v.y0 + v.h + v.rise + .2;
      if (v.rise) {
        if (r() < .85) {
          const lx = (r() < .5 ? -1 : 1) * v.w * (.2 + r() * .2), lz = (r() - .5) * v.d * .4;
          add('chimney', ...swapY(place(lx, lz), v.y0 + v.h + v.rise * (1 - abs(lz) / v.d * 2) - .5), -v.a, .9 + r() * .3, 1, .9 + r() * .3, v.wall, house.stone);
        }
        if (v.w > 6 && r() < .42 && !house.bay) for (const s of [1, -1]) if (r() < .7) for (const q of v.w > 9 ? [-.24, .24] : [0]) {
          const lz = s * v.d * .3;
          add('dormer', ...swapY(place(q * v.w, lz), v.y0 + v.h + v.rise * .4), (s > 0 ? 0 : PI) - v.a, 1, 1, 1, v.wall, v.roof, spark(floor(v.x * 9), floor(v.z * 9), q * 10 + s) < house.home * .6 ? .8 : 0);
        }
        const y = v.y0 + v.h + .28;
        if (v.rise > 1.7 && !house.street) for (const s of [1, -1]) {
          const [x, z] = place(s * (v.w / 2 + .5), 0);
          if (cover(x, z) < y) add('hatch', ...swapY(place(s * v.w / 2, 0), y), s * PI / 2 - v.a, .85, .9, 1, house.shutter, v.wall);
        }
      } else {
        const spotAt = m => { const lx = (r() - .5) * (v.w - m), lz = (r() - .5) * (v.d - m), [x, z] = place(lx, lz); return bare(x, z) && [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([p, q]) => { const c = place(lx + p * m * .42, lz + q * m * .42); return cover(...c) < v.y0 + v.h + .2; }) ? [x, z] : null; };
        if (r() < .42) {
          const p = place((r() < .5 ? -1 : 1) * (v.w / 2 - .62), (r() - .5) * (v.d - 2));
          if (bare(...p)) add('chimney', ...swapY(p, top - .1), -v.a, .8 + r() * .3, .95 + r() * .25, .8 + r() * .3, v.wall, house.stone);
        }
        if (min(v.w, v.d) > 3.6 && r() < (v === house.main ? .26 : .5)) {
          const p = spotAt(3.4), s = min(1, min(v.w, v.d) / 4.4);
          if (p) r() < .5 ? add('pergola', ...swapY(p, top), -v.a, s, 1, s, r() < .5 ? house.cloth : 0xf4efe2) : add('laundry', ...swapY(p, top), -v.a, s, 1, 1, house.cloth, CLOTHS[floor(r() * 8)]);
        }
        for (let i = 0; i < 2; i++) if (r() < .34) { const p = spotAt(1.6); if (p) add(r() < .7 ? 'pots' : 'crates', ...swapY(p, top), -v.a + (r() < .5 ? PI / 2 : 0), .9, .9, .9, r() < .5 ? house.flower : white, white); }
      }
    }
    trim(house, site, rects);
  }
  function swapY([x, z], y) { return [x, y, z]; }

  // ---- 路緣石和小院。鄰近的放在同一組。
  const random = randomizer(991), clusters = new Map();
  // 教堂內部和門階可以行走，不放任何東西。先抽亂數再略過，其他地方不受影響。
  const nave = (x, z) => { const cx = x - town.church[0], cz = z - town.church[1]; return abs(cx) < 21 && abs(cz) < 8 || abs(cx - 9) < 7 && abs(cz) < 15 || hypot(cx - 19, cz) < 6.5; };
  function scatter(kind, x, y, z, turn, sx = 1, sy = 1, sz = 1, a = white, b = white) {
    const k = floor(x / 14) + '/' + floor(z / 14);
    if (!clusters.has(k)) clusters.set(k, { x:(floor(x / 14) + .5) * 14, z:(floor(z / 14) + .5) * 14, reach:12, volumes:[], parts:[] });
    const seed = random();
    if (!nave(x, z)) clusters.get(k).parts.push({ kind, x, y, z, turn, sx, sy, sz, a, b, lit:0, seed });
  }
  const step = 1.5;
  for (const s of streets) for (const side of [1, -1]) {
   const spots = [];
   for (let u = step / 2; u < s.l; u += step) {
    const x = s.x0 + s.dx * u - s.dz * side * s.half, z = s.z0 + s.dz * u + s.dx * side * s.half;
    spots.push(hypot(x, z) > R - 8 || foreign(x, z, .6) || cover(x, z, .35) || toStreet(x, z, s) < .2 ? null : [x, z]);
   }
   for (const [i, spot] of spots.entries()) if (spot) {
    const [x, z] = spot; let a = i, b = i;
    while (spots[a - 1]) a--; while (spots[b + 1]) b++;
    // 路口中間孤立的兩三塊不放。亂數照抽，其他東西的位置不變
    if (b - a < 3) { random(); random(); random(); continue; }
    scatter('kerb', x, 0, z, -Math.atan2(s.dz, s.dx), 1, .85 + random() * .3, 1, random() < .5 ? 0xffffff : 0xe9e6de);
   }
  }
  let yards = 0;
  for (let gx = -R; gx < R; gx += 4.2) for (let gz = -R; gz < R; gz += 4.2) {
    const x = gx + (random() - .5) * 2.4, z = gz + (random() - .5) * 2.4;
    if (hypot(x, z) > R - 13 || foreign(x, z, 3) || cover(x, z, 1.5) || toStreet(x, z) < 1.6 || green(x, z) < 1) continue;
    // 教堂正門前留空
    if (abs(z - town.church[1]) < 5.5 && x > town.church[0] - 38 && x < town.church[0] - 18) continue;
    const roomy = !cover(x, z, 2.7), k = random(), turn = random() * 6.3;
    if (roomy && k < .4) { const s = .85 + random() * .4; scatter('tree', x, 0, z, turn, s, s * (.9 + random() * .3), s, [0x6fae4e, 0x5c9a47, 0x86b954][floor(random() * 3)]); yards++; }
    else if (roomy && k < .415) scatter('well', x, 0, z, turn);
    else if (k < .56) scatter('crates', x, 0, z, turn, 1, 1, 1, white, FLOWERS[floor(random() * 5)]);
    else if (k > .72) scatter('pots', x, 0, z, turn, 1, 1, 1, FLOWERS[floor(random() * 5)]);
  }
  owners.push(...clusters.values());

  // ---- 步行碰撞。turn 等同 rotation.y。
  const solids = [];
  // 門前一公尺內的小雜物不設碰撞，免得有門走不進
  const fronts = new Set(), half = (x, z) => floor(x / .5) * 4096 + floor(z / .5);
  for (const o of owners) for (const p of o.parts) if ((p.kind === 'door' || p.kind === 'gate') && p.y < .6) for (const t of [.35, .7, 1]) for (const u of [-.4, 0, .4]) fronts.add(half(p.x + sin(p.turn) * t + cos(p.turn) * u, p.z + cos(p.turn) * t - sin(p.turn) * u));
  const barring = p => { for (const u of [-.75, -.4, 0, .4, .75]) for (const t of [-.45, 0, .45]) if (fronts.has(half(p.x + cos(p.turn) * u * p.sx + sin(p.turn) * t, p.z - sin(p.turn) * u * p.sx + cos(p.turn) * t))) return true; return false; };
  for (const v of plots) if (!v.inn) solids.push({ kind:'box', x:v.x, z:v.z, w:v.w, d:v.d, turn:-v.a, y0:v.y0, y1:v.top });
  for (const o of owners) for (const p of o.parts) if (p.y < .1) {
    if (p.kind === 'well') solids.push({ kind:'drum', x:p.x, z:p.z, r:1, y0:0, y1:.95 });
    else if (p.kind === 'tree') solids.push({ kind:'drum', x:p.x, z:p.z, r:.3 * p.sx, y0:0, y1:3 });
    else if (p.kind === 'crates' && !barring(p)) solids.push({ kind:'box', x:p.x, z:p.z, w:1.35 * p.sx, d:.75 * p.sz, turn:p.turn, y0:0, y1:.8 });
    else if (p.kind === 'pots' && !barring(p)) solids.push({ kind:'box', x:p.x, z:p.z, w:p.sx, d:.45 * p.sz, turn:p.turn, y0:0, y1:.7 });
    else if (p.kind === 'stair') {
      // 十級石階，每級一個方塊，可以走上去；平台兩邊有欄杆
      const c = cos(p.turn), n = sin(p.turn), box = (x0, x1, z0, z1, y0, y1) => { const x = (x0 + x1) / 2, z = (z0 + z1) / 2; solids.push({ kind:'box', x:p.x + c * x + n * z, z:p.z - n * x + c * z, w:x1 - x0, d:z1 - z0, turn:p.turn, y0, y1 }); };
      for (let j = 0; j < 10; j++) box(-1.95 + j * .26, j === 9 ? 1.95 : -1.69 + j * .26, 0, 1.15, 0, ((j + 1) * .27 + .008) * p.sy);
      const top = 2.7 * p.sy; box(.5, 1.95, 1.0, 1.08, top, top + .95); box(1.84, 1.92, 0, 1.08, top, top + .95);
    }
    else if (p.kind === 'shop') solids.push({ kind:'box', x:p.x + sin(p.turn) * .22, z:p.z + cos(p.turn) * .22, w:2.4 * p.sx, d:.45, turn:p.turn, y0:0, y1:2.3 });
  }

  // ---- 寫成表格。全部零件放在同一張表，每組只記起點和數量。
  const parts = [], counts = {};
  for (const o of owners) {
    o.spans = [];
    const sorted = new Map(); for (const p of o.parts) { const list = sorted.get(p.kind); list ? list.push(p) : sorted.set(p.kind, [p]); }
    for (const kind of ORDER) {
      const mine = sorted.get(kind);
      if (mine) { o.spans.push({ kind, from:parts.length, count:mine.length }); parts.push(...mine); counts[kind] = (counts[kind] ?? 0) + mine.length; }
    }
    delete o.parts;
  }
  return { volumes, owners, parts, counts, streets, foreign, toStreet, green, cover, sealed, yards, lamps, solids, inn, fronts:fronts0, pitched:pitched0 };
}
