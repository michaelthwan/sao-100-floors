// 房屋的配置。每棟按固定佔地拆成一至數個體塊，再決定門窗、店面和屋頂雜物。
// 結果全部寫入資料表，之後不再改動。單位為公尺，原點在廣場中心，北為 Z 負向。
const { sin, cos, PI, hypot, min, max, floor, abs, round } = Math;
export const COLS = 6, MARGIN = .7, PARAPET = .42;

// 牆色以白為主，約四成為米黃、赭、暖灰和灰粉。鄰近的房屋略帶同一種色調。
const WHITES = [0xf3efe5, 0xeeeade, 0xe9e8e1, 0xf1e9d8, 0xe6e6df], HUES = [
  [0xe6d3ab, 0xdcc394, 0xe9dcc0, 0xd3b27c], [0xcfc6b6, 0xbdb3a2, 0xd8d1c4, 0xb3aa9c], [0xdcb9a6, 0xcfa390, 0xe4cab9, 0xc6937f], [0xd6cdb0, 0xc5c5ab, 0xe2d6bd, 0xcdb48e]];
const BASES = [0x9a8c76, 0x8b8273, 0xa3937a, 0x857866, 0x94897c];
const FLATS = [0xefeade, 0xded8ca, 0xc9c3b6, 0xb4b1a9], TILES = [0xbc5e39, 0xac5133, 0xc66e42, 0x9f4c32, 0xb86e4c, 0xac5e3f];
const SHUTTERS = [0x5a7f98, 0x5d8a68, 0x46898c, 0xa9573d, 0x85633f, 0x7b8d9a, 0xc29a48];
const CLOTHS = [0xe2583e, 0x3d86c6, 0xf0b63a, 0x4fa35a, 0xe9803a, 0x35a3a0, 0xc94f6a, 0x5b6fc0];
const DOORS = [0x7a5233, 0x6b4a34, 0x3f6d78, 0x4d7050, 0x8d4433, 0x8a6a45];
const FLOWERS = [0xe2566b, 0xf2c84b, 0xf0f0ea, 0xb06fc4, 0xee8a4a];

// 各類零件的可見距離。由遠到近排列，更新時可以提早停止。
export const KINDS = {
  awning:900, tree:760, dormer:520, chimney:430, pergola:175, laundry:172, balcony:170, shop:150, hatch:150, ivy:135,
  well:130, crates:95, pots:90, band:112, window:0, door:0, shutters:0, hood:0, kerb:85, lantern:75, pipe:75,
};
export const NEAR = 112;
for (const k in KINDS) KINDS[k] ||= NEAR;
const ORDER = Object.keys(KINDS).sort((a, b) => KINDS[b] - KINDS[a]);

// 改建為旅館的一棟，面向北門大路，近水池花園
const INN = { house:236, eave:5.95, rise:2.7 };
// 一扇窗的亮度。著色器用同一條算式，遠近才會一致。
const glowOf = (v, k) => { const t = v.seed * .98 * 57 + k * .371; return .3 + .7 * (t - floor(t)); };

export function planTown(town, randomizer) {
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
    for (const s of streets) if (s !== skip) {
      const u = (x - s.x0) * s.dx + (z - s.z0) * s.dz, v = abs((x - s.x0) * s.dz - (z - s.z0) * s.dx);
      best = min(best, hypot(max(0, -u, u - s.l), v) - s.half);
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
  const volumes = [], owners = [], lamps = [];
  let inn;
  town.houses.forEach(([x, z, w, d, lean, high, roof], i) => {
    if (i === INN.house) {
      // 旅館自己建模，這裡只留佔地
      const a = lean * PI / 180, v = { x, z, a, c:cos(a), s:sin(a), w, d, h:INN.eave, y0:0, rise:INN.rise, inn:true };
      volumes.push(v); inn = v;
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
      volumes.push(v); house.volumes.push(v);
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

  // ---- 某點上方最高的體塊
  const grid = new Map(), cell = 9, spot = (i, j) => i * 4096 + j;
  for (const v of volumes) {
    const e = hypot(v.w, v.d) / 2;
    for (let i = floor((v.x - e) / cell); i <= floor((v.x + e) / cell); i++) for (let j = floor((v.z - e) / cell); j <= floor((v.z + e) / cell); j++) {
      const k = spot(i, j);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(v);
    }
  }
  const cover = (x, z, m = 0) => {
    let top = 0;
    for (const v of grid.get(spot(floor(x / cell), floor(z / cell))) ?? []) {
      const a = x - v.x, b = z - v.z;
      if (abs(a * v.c + b * v.s) < v.w / 2 + m && abs(b * v.c - a * v.s) < v.d / 2 + m) top = max(top, v.y0 + v.h + v.rise * .6);
    }
    return top;
  };

  // ---- 門窗。面的次序為 +z、-z、+x、-x，和著色器相同。
  const FACE = [[0, 1, 0], [0, -1, PI], [1, 0, PI / 2], [-1, 0, -PI / 2]];
  function cells(v) {
    const list = [];
    FACE.forEach(([fx, fz, turn], face) => {
      const across = face < 2 ? v.w : v.d, deep = (face < 2 ? v.d : v.w) / 2, n = v.cols[face < 2 ? 0 : 1], span = across - MARGIN;
      for (let c = 0; c < n; c++) {
        const u = (c + .5) / n * span - span / 2, lx = fx ? fx * deep : u, lz = fz ? fz * deep : u;
        const x = v.x + lx * v.c - lz * v.s, z = v.z + lx * v.s + lz * v.c, nx = fx * v.c - fz * v.s, nz = fx * v.s + fz * v.c;
        list.push({ v, face, c, x, z, nx, nz, turn:turn - v.a, wide:span / n });
      }
    });
    return list;
  }
  const clear = (e, y, reach) => {
    for (let t = .3; t <= reach; t += .45) if (cover(e.x + e.nx * t, e.z + e.nz * t) > y) return t - .3;
    return reach;
  };
  const white = 0xffffff;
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
    const doors = [], taken = new Set();
    for (const e of low) {
      if (doors.length > 1 || e.open < (doors.length ? 1.6 : .75)) break;
      if (doors.some(o => o.v === e.v) || e.wide < 1.5 || foreign(e.x + e.nx * .66, e.z + e.nz * .66)) continue;
      doors.push(e); taken.add(e);
      e.v.mask[e.face] += (e.c + 1) * 2 ** 18;
      const tall = min(2.15, e.v.fh - .22);
      on(e, 'door', 0, 0, 1, tall / 2.1, 1, house.door, e.v.wall);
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
    for (const e of low) {
      if (taken.has(e) || shops > 1 || e.open < 3.2 || e.wide < 1.9 || e.v.fh < 2.4) continue;
      if (r() > (e.road < 3 ? .5 : .13)) continue;
      const wide = min(1.12, (e.wide - .1) / 2.4), tip = foreign(e.x + e.nx * 1.4, e.z + e.nz * 1.4) ? .56 : 1;
      if (doors.some(o => o.v === e.v && o.face === e.face && abs(o.c - e.c) === 1) && e.wide < 2.2) continue;
      taken.add(e); shops++;
      on(e, 'shop', 0, 0, wide, min(1, e.v.fh / 2.75), 1, house.door, house.cloth, 0, r() < .72 ? .55 + r() * .45 : 0);
      on(e, 'awning', min(2.42, e.v.fh - .12), .04, wide, 1, tip, shops > 1 ? CLOTHS[floor(r() * 8)] : house.cloth);
      if (r() < .5 && tip === 1) on(e, 'crates', 0, .75, .8, .8, .8, white, house.flower, (r() - .5) * 1.2);
    }
    for (const e of all) {
      const { v } = e;
      for (let f = 0; f < v.floors; f++) {
        const y = f * v.fh, sill = y + v.sill;
        if (f === 0 && taken.has(e) || r() < (v.shed ? .45 : .09)) continue;
        const open = clear(e, v.y0 + sill + .1, f ? 3.2 : 1.2);
        if (open < .4) continue;
        const bit = 2 ** (f * COLS + e.c), lamp = !v.shed && r() < house.home ? glowOf(v, f * COLS + e.c) : 0;
        v.mask[e.face] += bit;
        if (lamp) v.lit[e.face] += bit;
        on(e, 'window', sill, 0, v.ww, v.wh / 1.2, 1, v.wall, r() < .35 ? 0xe8dfcc : 0xc8d4d8, 0, lamp);
        if (v.style & 1) on(e, 'shutters', sill, .012, v.ww, v.wh / 1.2, 1, house.shutter);
        if (house.hood && f === v.floors - 1) on(e, 'hood', sill + v.wh + .1, 0, v.ww, 1, 1, house.timber ? 0x8a6a4a : 0xe3d9c4);
        if (f && !v.shed && open > 2 && r() < .1 && !foreign(e.x + e.nx, e.z + e.nz)) on(e, 'balcony', y + v.sill - .72, 0, min(1.1, (e.wide - .1) / 2), 1, 1, house.flower);
        else if (open > .8 && r() < .16) on(e, 'pots', sill - .2, .2, .92 * v.ww, .6, .52, house.flower);
      }
    }
    for (const v of house.volumes) {
      if (v.shed) continue;
      // 樓層線腳、排水管、爬藤
      FACE.forEach(([fx, fz, turn], face) => {
        const half = (face < 2 ? v.d : v.w) / 2, long = face < 2 ? v.w : v.d, at = (u, out) => {
          const lx = fx ? fx * (half + out) : u, lz = fz ? fz * (half + out) : u;
          return [v.x + lx * v.c - lz * v.s, v.z + lx * v.s + lz * v.c];
        };
        const [mx, mz] = at(0, .5), free = cover(mx, mz) < v.y0 + v.fh;
        if (!free) return;
        if (v.seed > .35) for (let f = 1; f < v.floors; f++) add('band', ...swapY(at(0, 0), v.y0 + f * v.fh - .06), turn - v.a, long + .1, 1, 1, house.timber || v.style & 16 ? 0x7d5f43 : 0xddd0b6);
        if (v.y0) return;
        const end = (r() < .5 ? -1 : 1) * (long / 2 - .2);
        if (r() < .28) add('pipe', ...swapY(at(end, 0), 0), turn - v.a, 1, (v.h - (v.rise ? .15 : .6)) / 3);
        else if (r() < .09) add('ivy', ...swapY(at(end * .72, 0), 0), turn - v.a, 1 + r() * .5, min(1.2, v.h / 5));
      });
      const top = v.y0 + v.h - PARAPET, place = (lx, lz) => [v.x + lx * v.c - lz * v.s, v.z + lx * v.s + lz * v.c], bare = (x, z) => cover(x, z) < v.y0 + v.h + v.rise + .2;
      if (v.rise) {
        if (r() < .85) {
          const lx = (r() < .5 ? -1 : 1) * v.w * (.2 + r() * .2), lz = (r() - .5) * v.d * .4;
          add('chimney', ...swapY(place(lx, lz), v.y0 + v.h + v.rise * (1 - abs(lz) / v.d * 2) - .5), -v.a, .9 + r() * .3, 1, .9 + r() * .3, v.wall);
        }
        if (v.w > 6 && r() < .42) for (const s of [1, -1]) if (r() < .7) for (const q of v.w > 9 ? [-.24, .24] : [0]) {
          const lz = s * v.d * .3;
          add('dormer', ...swapY(place(q * v.w, lz), v.y0 + v.h + v.rise * .4), (s > 0 ? 0 : PI) - v.a, 1, 1, 1, v.wall, v.roof);
        }
        const y = v.y0 + v.h + .28;
        if (v.rise > 1.7) for (const s of [1, -1]) {
          const [x, z] = place(s * (v.w / 2 + .5), 0);
          if (cover(x, z) < y) add('hatch', ...swapY(place(s * v.w / 2, 0), y), s * PI / 2 - v.a, .85, .9, 1, house.shutter, v.wall);
        }
      } else {
        const spotAt = m => { const lx = (r() - .5) * (v.w - m), lz = (r() - .5) * (v.d - m), [x, z] = place(lx, lz); return bare(x, z) && [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([p, q]) => { const c = place(lx + p * m * .42, lz + q * m * .42); return cover(...c) < v.y0 + v.h + .2; }) ? [x, z] : null; };
        if (r() < .42) {
          const p = place((r() < .5 ? -1 : 1) * (v.w / 2 - .62), (r() - .5) * (v.d - 2));
          if (bare(...p)) add('chimney', ...swapY(p, top - .1), -v.a, .8 + r() * .3, .95 + r() * .25, .8 + r() * .3, v.wall);
        }
        if (min(v.w, v.d) > 3.6 && r() < (v === house.main ? .26 : .5)) {
          const p = spotAt(3.4), s = min(1, min(v.w, v.d) / 4.4);
          if (p) r() < .5 ? add('pergola', ...swapY(p, top), -v.a, s, 1, s, r() < .5 ? house.cloth : 0xf4efe2) : add('laundry', ...swapY(p, top), -v.a, s, 1, 1, house.cloth, CLOTHS[floor(r() * 8)]);
        }
        for (let i = 0; i < 2; i++) if (r() < .34) { const p = spotAt(1.6); if (p) add(r() < .7 ? 'pots' : 'crates', ...swapY(p, top), -v.a + (r() < .5 ? PI / 2 : 0), .9, .9, .9, r() < .5 ? house.flower : white, white); }
      }
    }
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
  for (const s of streets) for (const side of [1, -1]) for (let u = step / 2; u < s.l; u += step) {
    const x = s.x0 + s.dx * u - s.dz * side * s.half, z = s.z0 + s.dz * u + s.dx * side * s.half;
    if (hypot(x, z) > R - 8 || foreign(x, z, .6) || cover(x, z, .35) || toStreet(x, z, s) < .2) continue;
    scatter('kerb', x, 0, z, -Math.atan2(s.dz, s.dx), 1, .85 + random() * .3, 1, random() < .5 ? 0xffffff : 0xe9e6de);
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
  for (const o of owners) for (const p of o.parts) if (p.kind === 'door' && p.y < .6) for (const t of [.35, .7, 1]) for (const u of [-.4, 0, .4]) fronts.add(half(p.x + sin(p.turn) * t + cos(p.turn) * u, p.z + cos(p.turn) * t - sin(p.turn) * u));
  const barring = p => { for (const u of [-.75, -.4, 0, .4, .75]) for (const t of [-.45, 0, .45]) if (fronts.has(half(p.x + cos(p.turn) * u * p.sx + sin(p.turn) * t, p.z - sin(p.turn) * u * p.sx + cos(p.turn) * t))) return true; return false; };
  for (const v of volumes) if (!v.inn) solids.push({ kind:'box', x:v.x, z:v.z, w:v.w, d:v.d, turn:-v.a, y0:v.y0, y1:v.y0 + v.h - (v.rise ? 0 : PARAPET) });
  for (const o of owners) for (const p of o.parts) if (p.y < .1) {
    if (p.kind === 'well') solids.push({ kind:'drum', x:p.x, z:p.z, r:1, y0:0, y1:.95 });
    else if (p.kind === 'tree') solids.push({ kind:'drum', x:p.x, z:p.z, r:.3 * p.sx, y0:0, y1:3 });
    else if (p.kind === 'crates' && !barring(p)) solids.push({ kind:'box', x:p.x, z:p.z, w:1.35 * p.sx, d:.75 * p.sz, turn:p.turn, y0:0, y1:.8 });
    else if (p.kind === 'pots' && !barring(p)) solids.push({ kind:'box', x:p.x, z:p.z, w:p.sx, d:.45 * p.sz, turn:p.turn, y0:0, y1:.7 });
    else if (p.kind === 'shop') solids.push({ kind:'box', x:p.x + sin(p.turn) * .22, z:p.z + cos(p.turn) * .22, w:2.4 * p.sx, d:.45, turn:p.turn, y0:0, y1:2.3 });
  }

  // ---- 寫成表格。全部零件放在同一張表，每組只記起點和數量。
  const parts = [], counts = {};
  for (const o of owners) {
    o.spans = [];
    for (const kind of ORDER) {
      const mine = o.parts.filter(p => p.kind === kind);
      if (mine.length) { o.spans.push({ kind, from:parts.length, count:mine.length }); parts.push(...mine); counts[kind] = (counts[kind] ?? 0) + mine.length; }
    }
    delete o.parts;
  }
  return { volumes, owners, parts, counts, streets, foreign, toStreet, green, cover, sealed, yards, lamps, solids, inn };
}
