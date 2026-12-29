// 街屋的外形和石木細節。佔地、門和碰撞都由 houses-plan.js 決定，這裡不會改動。
// restyle：把臨街的房屋改成斜瓦頂、外挑樓層和交叉屋頂。trim：在牆上放角石、牆腳石、破口灰泥、木架和瓦片。
const { sin, cos, PI, atan2, min, max, floor, abs, round, hypot, sign } = Math;
const TILES = [0xbc5e39, 0xa84a30, 0xc97a4c, 0x8f4a34, 0xb8704e, 0x9c6044, 0xc2653a, 0xa5563f];
// 相鄰的房屋用不同的牆色
const COATS = [0xfaf2e0, 0xf2d598, 0xf7e7c4, 0xe0a088, 0xfbf4e6, 0xeed49c, 0xf5e2bc, 0xecbda4, 0xfaeed6, 0xecc688, 0xf8ecd2, 0xf2cfb6, 0xf6eacc, 0xdf9f80];
const STONES = [0xe9d9b6, 0xdfd0ae, 0xdecfb2, 0xe8d6b0, 0xdfca9f, 0xd6c8ab], BEAMS = [0x86684c, 0x755841, 0x8f7253, 0x6a513d, 0x7f6c55, 0x7b5c43];
export const EAVE = .62, GABLE = .46, THICK = .13;
// style 的記號
export const TIMBER = 16, UNDER = 32, UPPER = 64;
export const FACE = [[0, 1, 0], [0, -1, PI], [1, 0, PI / 2], [-1, 0, -PI / 2]];
const hash = (i, k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - floor(v); };
export const stream = seed => { let k = seed; return (a = 0, b = 1) => { k = sin(k * 91.7 + 12.9898) * 43758.5453; k -= floor(k); return a + (b - a) * k; }; };
export const outward = (v, face) => { const [x, z] = FACE[face]; return [x * v.c - z * v.s, x * v.s + z * v.c]; };
const half = (v, face) => (face < 2 ? v.d : v.w) / 2, long = (v, face) => face < 2 ? v.w : v.d;
export const wallAt = (v, face, u, out = 0) => {
  const [fx, fz] = FACE[face], h = half(v, face) + out, lx = fx ? fx * h : u, lz = fz ? fz * h : u;
  return [v.x + lx * v.c - lz * v.s, v.z + lx * v.s + lz * v.c];
};
const has = (n, bit) => floor(n / bit) % 2 === 1;

// 每棟臨街的房屋。回傳是否臨街。w 為 { toStreet, foreign, cover, volumes }
export function restyle(house, i, w) {
  const main = house.main, near = v => {
    let best = null, least = 40;
    for (let f = 0; f < 4; f++) { 
      // 向大路的一面優先，其次是向小巷或院子的一面，前方要有 3.4 公尺空地
      if ([.6, 1.4, 2.3, 3.4].some(t => w.cover(...wallAt(v, f, 0, t)))) continue;
      const [x, z] = wallAt(v, f, 0, 2.2), [p, q] = wallAt(v, f, 0, 4.2), away = w.foreign(p, q) ? .5 : max(0, w.toStreet(x, z)); if (away < least) { least = away; best = f; } }
    return best;
  };
  const front = near(main), q = k => hash(i, k);
  house.stone = STONES[floor(q(1) * 6)]; house.beam = BEAMS[floor(q(2) * 6)];
  house.opening = q(3) < .56 ? 'arch' : q(3) < .9 ? 'lintel' : '';
  house.gate = q(4) < .55; house.corners = q(5) < .74 || has(main.style, 2); house.street = front !== null; house.fresh = i * .618 % 1 * 90 + 1;
  if (front === null) return false;
  const [nx, nz] = outward(main, front), body = house.volumes.filter(v => !v.shed && !v.y0);
  function pitch(v, turnRidge) {
    const h = v.h - .45, flip = turnRidge ? v.w >= v.d : v.w < v.d;
    v.h = h; v.roof = TILES[floor(hash(i, 6 + (v === main ? 0 : 1)) * 8)];
    if (flip) { v.a += PI / 2; v.c = cos(v.a); v.s = sin(v.a); [v.w, v.d] = [v.d, v.w]; v.cols.reverse(); v.flip = true; }
    v.rise = min(4.1, (.36 + .18 * q(19)) * v.d);
    Object.assign(v.plot, { h, rise:v.rise });
  }
  const coat = COATS[floor((i * .618034 % 1) * 14)], old = house.wall; house.wall = coat;
  for (const v of house.volumes) if (v.wall === old) v.wall = coat;
  // 簷口高低不一。層高改變，門窗的橫向位置不變
  if (main.fh >= 2.45) { const fh = max(2.45, main.fh * (.93 + .27 * q(18))), more = (fh - main.fh) * main.floors; main.fh = fh; main.h += more; main.plot.h = main.h; }
  if (!main.rise && q(8) < .66 && min(main.w, main.d) > 3.4) {
    // 屋脊多沿長邊，近方形的有四成把山牆向街
    const ratio = max(main.w, main.d) / min(main.w, main.d);
    pitch(main, ratio < 1.6 && q(9) < .5);
    if (house.hut) { w.drop(house.hut); house.volumes.splice(house.volumes.indexOf(house.hut), 1); house.hut = null; }
    if (!main.y0) for (const v of body) if (v !== main && !v.rise && min(v.w, v.d) > 3 && hash(i, 10 + v.seed) < .55) pitch(v, false);
  }
  // 石砌底層由 masonry 分配。角石由牆面先畫底色，近處再加立體石塊
  for (const v of house.volumes) if (!v.shed) {
    const set = (bit, on) => { if (has(v.style, bit) !== on) v.style += on ? bit : -bit; };
    set(2, house.corners);
  }
  house.rocky = has(main.style, 4) ? q(20) * .5 : main.floors > 1 ? .5 + q(20) * .5 : 9;
  if (!main.rise) return true;
  if (main.y0 || main.floors < 2 || main.fh < 2.45) return true;
  const face = [0, 1, 2, 3].reduce((a, f) => { const n = outward(main, f), m = outward(main, a); return n[0] * nx + n[1] * nz > m[0] * nx + m[1] * nz ? f : a; }, 0);
  const free = (width, reach) => { for (let u = -width / 2 + .2; u <= width / 2; u += .8) for (const t of [.2, .7, reach]) { const [x, z] = wallAt(main, face, u, t); if (w.cover(x, z) || w.foreign(x, z)) return false; } return true; };
  const wide = long(main, face), kind = q(12);
  if (kind < .52 && free(wide, 1.2)) {
    // 上層外挑。下層留在原位，門和店面不變
    const out = .36 + q(13) * .18, low = { ...main, y0:0, h:main.fh, rise:0, floors:1, cols:[...main.cols], style:main.style - (has(main.style, UNDER) ? UNDER : 0) + UNDER, over:out, overFace:face };
    low.style -= has(low.style, TIMBER) ? TIMBER : 0;
    house.volumes[house.volumes.indexOf(main)] = low; w.volumes.push(low); house.volumes.push(main);
    main.y0 = main.fh; main.h -= main.fh; main.floors--; main.x += nx * out / 2; main.z += nz * out / 2; main[face < 2 ? 'd' : 'w'] += out;
    // 前後坡度不變，只有屋脊略為前移
    main.style += UPPER; if (has(main.style, 4)) main.style -= 4; if (!has(main.style, TIMBER) && q(14) < .6) main.style += TIMBER;
    main.jetty = face; main.under = low;
    main.cols = [main.w, main.d].map((l, k) => max(1, min(6, floor((l - .7) / house.pitch))));
  } else if (face < 2 && main.w > 5 && kind < .93) {
    // 交叉屋頂：凸出的上層小室，屋脊與主屋脊垂直
    const cw = min(4.1, max(2.7, main.w * .46)), out = .74, u = (q(15) - .5) * (main.w - cw - 1), lift = (main.floors - 1) * main.fh, l = out + cw / 2 + .7;
    let ok = lift > 2.4;
    for (const s of [-.5, 0, .5]) for (const t of [.2, .7, 1.3]) { const [x, z] = wallAt(main, face, u + s * (cw + .8), t); if (w.cover(x, z) || w.foreign(x, z)) ok = false; }
    if (ok) {
      const [x, z] = wallAt(main, face, u, out - l / 2), a = atan2(nz, nx);
      const bay = { ...main, x, z, a, c:cos(a), s:sin(a), w:l, d:cw, y0:lift, h:main.h - lift, rise:main.rise / main.d * cw, floors:1, cols:[1, max(1, floor((cw - .7) / house.pitch))], flip:false, bay:true, seed:hash(i, 16),
        style:main.style - (has(main.style, 4) ? 4 : 0) + UPPER + (!has(main.style, TIMBER) && q(17) < .6 ? TIMBER : 0) };
      delete bay.plot;
      house.volumes.push(bay); w.volumes.push(bay); house.bay = bay; bay.at = u; bay.host = main; bay.hostFace = face;
    }
  }
  return true;
}

// 臨街屋約四分之一有石砌底層，原本就砌石的優先。相連的石屋最多兩棟，街上才有暖色的灰泥相間
export function masonry(owners) {
  const street = owners.filter(o => o.street), wish = street.filter(o => o.rocky < 2).sort((a, b) => a.rocky - b.rocky), picked = [], want = round(street.length * .25);
  const low = o => o.volumes.filter(v => !v.y0 && !v.shed), touch = (a, b) => {
    if (hypot(a.x - b.x, a.z - b.z) > 34) return false;
    const near = (v, w) => { for (let f = 0; f < 4; f++) for (const k of [-.5, -.25, 0, .25, .5]) { const [x, z] = wallAt(v, f, k * long(v, f)), p = x - w.x, q = z - w.z; if (abs(p * w.c + q * w.s) < w.w / 2 + 3.5 && abs(q * w.c - p * w.s) < w.d / 2 + 3.5) return true; } return false; };
    return low(a).some(v => low(b).some(w => near(v, w) || near(w, v)));
  };
  for (const o of wish) {
    if (picked.length >= want) break;
    const beside = picked.filter(p => touch(o, p));
    if (beside.length > 1 || beside.some(p => p.pair)) continue;
    if (beside.length) { o.pair = beside[0]; beside[0].pair = o; }
    picked.push(o);
  }
  const chosen = new Set(picked);
  for (const o of street) for (const v of low(o)) { const on = chosen.has(o); if (has(v.style, 4) !== on) v.style += on ? 4 : -4; if (on && has(v.style, 8)) v.style -= 8; }
}

// 牆上的點是否被同一棟的凸出部分包住
export const buried = (house, v, x, z, y) => house.volumes.some(o => o !== v && (o.bay || o.jetty !== undefined || v.bay) && y > o.y0 && y < o.y0 + o.h && abs((x - o.x) * o.c + (z - o.z) * o.s) < o.w / 2 && abs((z - o.z) * o.c - (x - o.x) * o.s) < o.d / 2);

// taken：每面已放的門窗 [u, 半寬, 下, 上]，key 為 v 的 face
export function trim(house, w, taken) {
  const r = stream(house.fresh), add = (kind, [x, z], y, turn, sx = 1, sy = 1, sz = 1, a = house.stone, b = house.stone, lit = 0) => house.parts.push({ kind, x, y, z, turn, sx, sy, sz, a, b, lit, seed:r() });
  const { beam } = house, street = house.street;
  for (const v of house.volumes) {
    if (v.shed) continue;
    const timber = has(v.style, TIMBER), upper = has(v.style, UPPER), stoneLow = has(v.style, 4), lowest = !v.y0;
    FACE.forEach(([, , t], face) => {
      const turn = t - v.a, len = long(v, face), rects = taken.get(v)?.[face] ?? [];
      const open = [-.36, 0, .36].map(k => { const [x, z] = wallAt(v, face, k * len, .5); return w.cover(x, z); });
      const free = min(...open) < v.y0 + v.fh * .6 && !(v.bay && face === 3), clear = y => max(...open) < y;
      if (!free) return;
      const at = (u, out = 0) => wallAt(v, face, u, out), hits = (u, hw, y0, y1) => rects.some(q => abs(q[0] - u) < q[1] + hw && q[2] < y1 && q[3] > y0);
      const seen = (u, y) => { const [x, z] = at(u, .12); return !buried(house, v, x, z, y) && w.cover(x, z) < y; };
      // 木架
      if (timber) for (let f = upper ? 0 : 1; f < v.floors; f++) {
        const y = v.y0 + f * v.fh, run = len - .24, n = max(2, floor(run / 1.25)), cell = run / n;
        if (clear(y + v.fh * .5) && !(v.jetty === face && !f)) add('sill', at(0), y + .09, turn, len + .12, .72, .8, beam);
        const last = f === v.floors - 1; if (last && face < 2 && v.rise && clear(y + v.fh * .5)) add('sill', at(0), v.y0 + v.h - .07, turn, len + .12, .72, .8, beam);
        const posts = []; for (let k = 0; k <= n; k++) { const u = k * cell - run / 2; posts[k] = !hits(u, .1, f * v.fh + .1, (f + 1) * v.fh) && seen(u, y + 1); if (posts[k]) add('post', at(u), y + .1, turn, 1, v.fh - .08, 1, beam); }
        // 斜撐只放在兩根柱之間，由下樑接到上樑
        for (let k = 0; k < n; k++) { const u = (k + .5) * cell - run / 2, end = k === 0 || k === n - 1; if (posts[k] && posts[k + 1] && end && !hits(u, cell * .42, f * v.fh + .2, (f + 1) * v.fh - .1)) add('brace', at(u), y + .17, turn, cell * (u < 0 ? 1 : -1), v.fh - .16, 1, beam); }
      }
      // 大片光牆要有來由：封起的舊窗，或地面層的爬藤。其餘留白
      if (street) for (let f = 0; f < v.floors; f++) {
        if (timber && (f || upper) || v.bay) continue;
        const y0 = f * v.fh, row = rects.filter(q => q[2] < y0 + 2 && q[3] > y0 + .7).sort((a, b) => a[0] - b[0]), corner = house.corners ? .62 : .2; let edge = -len / 2 + corner, blind = 0;
        for (const q of [...row, [len / 2 - corner, 0]]) {
          const gap = q[0] - q[1] - edge, u = edge + gap / 2, y = v.y0 + y0; edge = max(edge, q[0] + q[1]);
          if (gap < 1.75 || blind || !seen(u, y + 1) || !seen(u - .6, y + 1) || !seen(u + .6, y + 1)) continue;
          if (!f && lowest && gap > 2.2 && r() < .34) { add('ivy', at(u), 0, turn, .8 + r() * .5, min(1.1, v.h / 5)); rects.push([u, .9, 0, 2.4]); }
          else if (r() < (gap > 3 ? 1 : f ? .6 : .8)) { const s = min(1.12, v.fh / 2.75), two = gap > 4.4; for (const w of two ? [u - gap * .22, u + gap * .22] : [u]) { add('niche', at(w), y + .74 * s, turn, s, s, 1, house.stone, v.wall); rects.push([w, .8, y0 + .4, y0 + 2.4]); } blind++; }
        }
      }
      // 托架和外挑的邊木
      if (v.over && v.overFace === face) {
        const n = max(2, round(len / 1.5));
        for (let k = 0; k <= n; k++) { const u = (k / n - .5) * (len - .3); if (!hits(u, .12, 1.5, v.fh)) add('bracket', at(u), v.fh - .13, turn, 1, 1, v.over / .47); }
      }
      if (v.jetty !== undefined) add('sill', at(0), v.y0 - .02, turn, len + .14, 1, 1, beam);
      if (v.bay && face === 2) {
        add('sill', at(0), v.y0 - .02, turn, len + .1, 1, 1, beam);
        for (const s of [1, -1]) { const u = v.at + s * (v.d / 2 - .22), hit = (taken.get(v.host)?.[v.hostFace] ?? []).some(q => abs(q[0] - u) < q[1] + .1 && q[3] > v.y0 - .7 && q[2] < v.y0); if (!hit) add('bracket', wallAt(v.host, v.hostFace, u), v.y0 - .13, turn, 1.1, 1.2, 1.4); }
      }
      if (v.rise && face > 1 && street && clear(v.y0 + v.h + v.rise * .4) && !(v.bay && face === 3)) add('truss', at(0), v.y0 + v.h, turn, v.d / 2, v.rise, 1, beam);
    });
    // 角石
    if (house.corners && !v.bay && (street || r() < .3)) for (const [sx, sz, t] of [[1, 1, 0], [1, -1, PI / 2], [-1, -1, PI], [-1, 1, -PI / 2]]) {
      const lx = sx * v.w / 2, lz = sz * v.d / 2, p = (a, b) => [v.x + (lx + a) * v.c - (lz + b) * v.s, v.z + (lx + a) * v.s + (lz + b) * v.c];
      const height = max(w.cover(...p(sx * .2, -sz * .3)), w.cover(...p(-sx * .3, sz * .2)), w.cover(...p(sx * .2, sz * .2)));
      for (let f = 0; f < v.floors; f++) {
        if (timber && (f || upper) || height > v.y0 + f * v.fh + .6) continue;
        const [x, z] = p(sx * .1, sz * .1); if (buried(house, v, x, z, v.y0 + f * v.fh + 1)) continue;
        const tall = f === v.floors - 1 ? v.h - f * v.fh - (v.rise ? .02 : .18) : v.fh;
        add('quoin', p(0, 0), v.y0 + f * v.fh, t - v.a, 1, tall / 2.7, 1, house.stone, v.wall);
      }
    }
    // 瓦片。lit 為負代表斜度
    if (v.rise && street) {
      const k = v.rise / (v.d / 2), run = v.d / 2 + EAVE + .07, slope = hypot(1, k), rows = max(1, round(run * slope / 2.4)), cols = max(1, round((v.w + GABLE * 2) / 2.16)), sz = run / rows, sx = (v.w + GABLE * 2) / cols;
      for (const face of [0, 1]) { const s = face ? -1 : 1; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const lx = (i + .5) * sx - v.w / 2 - GABLE, lz = s * j * sz;
        if (v.bay && lx + v.w / 2 < -.2) continue;
        add('tiles', [v.x + lx * v.c - lz * v.s, v.z + lx * v.s + lz * v.c], v.y0 + v.h + v.rise + THICK - .02 - j * sz * k, FACE[face][2] - v.a, sx / 2.16, 1, sz, v.roof, v.roof, -k);
      } }
    }
  }
}
