// 草地的地面資料。以鏡頭為中心的 384 公尺方格，每公尺一點，分塊填入並循環使用。
// field：高度、疏密、高矮、花。tone：地面顏色（開方儲存）。
import { createLands } from './meadow-lands.js';
import { CAST, NEPENTS, HERBS } from '../../play/cast.js';

const { min, max, floor, hypot, imul } = Math;
export const SPAN = 384, TILE = 16, CELL = 4;
const N = SPAN / TILE, PER = TILE / CELL, C = SPAN / CELL;
export const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const hash = (i, j) => { let h = imul(i, 374761393) + imul(j, 668265263) | 0; h = imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(x, z) {
  const i = floor(x), j = floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}

// 其他區的配置只用來避開，讀不到時照常鋪草
async function others(plan) {
  const [way, village, woods] = await Promise.all(['../../shared/routes/wayside-spots.js', '../../shared/villages/horunka-plan.js', '../../shared/plants/woods-plan.js'].map(f => import(f).catch(() => null)));
  return { spots:(way?.bare ?? way?.keep)?.(plan) ?? [], village:village?.HOUSES && village.toRect ? village : null, trail:woods?.trail ?? null };
}

export async function createField(kit, groundColour) {
  const { spots, village, trail } = await others(kit.plan);
  const { THREE, terrain, TX, TZ, R } = kit, { VILLAGE, BRIDGE } = terrain;
  const data = new Uint16Array(SPAN * SPAN * 4), paint = new Uint8Array(SPAN * SPAN * 4), half = THREE.DataUtils.toHalfFloat;
  const map = (array, type) => {
    const t = new THREE.DataTexture(array, SPAN, SPAN, THREE.RGBAFormat, type);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  };
  const field = map(data, THREE.HalfFloatType), tone = map(paint, THREE.UnsignedByteType);
  // 只上傳剛填好的一塊。不用 copyTextureToTexture：它每次向顯示卡查詢狀態，會令畫面停頓
  const bits = [[data, new Uint16Array(TILE * TILE * 4), field], [paint, new Uint8Array(TILE * TILE * 4), tone]], { renderer } = kit, gl = renderer.getContext();
  function send(tx, tz) {
    const sx = mod(tx, N) * TILE, sz = mod(tz, N) * TILE;
    for (const [whole, part, to] of bits) {
      for (let j = 0; j < TILE; j++) { const k = ((sz + j) * SPAN + sx) * 4; part.set(whole.subarray(k, k + TILE * 4), j * TILE * 4); }
      if (!renderer.properties.get(to).__webglTexture) { renderer.initTexture(to); continue; }
      renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(to).__webglTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, sx, sz, TILE, TILE, gl.RGBA, to === field ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, part);
      renderer.state.unbindTexture();
    }
  }
  const keyX = new Int32Array(N * N).fill(1e9), keyZ = new Int32Array(N * N).fill(1e9), born = new Float32Array(N * N);
  const lands = createLands(kit, noise), step2 = 2, L = TILE / step2 + 3, grid = new Float32Array(L * L), wild = { cover:0, tall:0, flower:0, dry:0, wood:0 };
  // 每格最密的草和花，以及平均高度，供鏡頭裁切
  const cover = new Float32Array(C * C), bloom = new Float32Array(C * C), level = new Float32Array(C * C), fern = new Float32Array(C * C);

  // 要留空的圓：x, z, 半徑
  const clear = [...Object.values(CAST).filter(c => c.at).map(c => [...c.at, 1.1]), ...NEPENTS.map(n => [...n.at, 1.5]), ...HERBS.map(h => [...h, .7]), [BRIDGE.x, BRIDGE.z, 6.5], ...spots];
  const rooms = village ? [...village.HOUSES, village.HOME, village.BARN, village.SHED, ...village.FIELDS].filter(Boolean) : [];
  const near = [], out = { cover:0, tall:0, flower:0 }, colour = new THREE.Color(), lawn = new THREE.Color('#7db24a');

  // join 為 1 時是草原本身；邊緣一帶減到 0，由 lands 接上
  let roadFar = false, waterFar = false, uncut = 0;
  function sample(x, z, h) {
    out.cover = out.tall = out.flower = out.join = 0;
    const inside = terrain.inside(x, z), rough = noise(x / 3.1, z / 3.1);
    if (inside <= 0) return out;
    out.join = smooth(0, .12, inside - .06 * rough);
    let c = smooth(R + 46, R + 56, hypot(x - TX, z - TZ) - 5 * rough);
    const v = hypot(x - VILLAGE.x, z - VILLAGE.z);
    // 村內只在屋、田、路、廣場之間留短草
    const yard = 1 - smooth(46, 60, v + 7 * (rough - .5));
    if (yard > 0) {
      if (!village) c *= 1 - yard;
      else {
        const a = x - VILLAGE.x, b = z - VILLAGE.z;
        for (const r of rooms) c *= smooth(.5, 1.5, village.toRect(r, a, b));
        for (const [w, line] of village.PATHS) c *= smooth(w + .2, w + 1.3, village.toLine(line, a, b) + .6 * (rough - .5));
        if (village.MILL) c *= smooth(village.MILL.r + .5, village.MILL.r + 1.6, hypot(a - village.MILL.x, b - village.MILL.z));
        c *= smooth(1.02, 1.2, village.plaza(a, b) + .12 * (rough - .5));
      }
    }
    if (c <= 0) return out;
    const road = roadFar ? 28 : terrain.road(x, z), edge = 3.5 + 1.1 * noise(x / 2.3 + 40, z / 2.3);
    c *= smooth(edge, edge + 1.3, road);
    const wide = noise(x / 31 + 3, z / 31 + 8), mid = noise(x / 9.5, z / 9.5 + 20), drift = noise(x / 17 + 60, z / 17 + 11), region = noise(x / 71 + 7, z / 71 + 2);
    let tall = .12 + .44 * wide * wide + .30 * mid * mid;
    // 路邊未被踏平的一帶
    const verge = smooth(edge + .3, edge + 1.6, road) * (1 - smooth(7.5, 13, road + 3 * mid));
    tall += verge * (.18 + .42 * mid);
    const brook = waterFar ? 28 : terrain.brook(x, z), pond = waterFar ? 2 : terrain.pond(x, z);
    if (brook < 15 || pond < 1.5) {
      c *= smooth(.05, .30, h - max(0, uncut - .55));
      const bank = max(1 - smooth(4.5, 11, brook), 1 - smooth(1.04, 1.28, pond));
      tall += bank * (.30 + .40 * mid);
    }
    // 西面樹林：樹蔭下較疏較矮
    const wood = (1 - smooth(-800, -745, x)) * smooth(-70, -25, z) * (1 - smooth(215, 260, z));
    c *= 1 - wood * .45 * smooth(.35, .7, mid);
    if (wood > 0 && trail) c *= 1 - wood * .92 * (1 - smooth(.7, 1.7, trail(x, z) + .5 * (rough - .5)));
    tall *= (1 - .35 * wood) * (1 - .6 * yard);
    // 稀疏的淺草斑
    c *= 1 - .5 * smooth(.70, .86, noise(x / 13 + 90, z / 13 + 31));
    for (const [px, pz, r] of near) c *= smooth(r, r + .9, hypot(x - px, z - pz));
    out.cover = c; out.tall = min(1, tall);
    const bed = smooth(.44, .64, drift) * smooth(.30, .50, region + .18 * rough);
    const flower = c * min(1, bed + .45 * verge * smooth(.52, .74, mid) + .16 * smooth(.62, .8, noise(x / 5 + 7, z / 5 + 70))) * (1 - .7 * wood) * (1 - .75 * yard);
    out.flower = flower < .06 ? 0 : flower;
    return out;
  }

  function fill(tx, tz, slot, now) {
    const x0 = tx * TILE, z0 = tz * TILE, sx = mod(tx, N) * TILE, sz = mod(tz, N) * TILE;
    near.length = 0;
    for (const p of clear) if (p[0] > x0 - 9 && p[0] < x0 + TILE + 9 && p[1] > z0 - 9 && p[1] < z0 + TILE + 9) near.push(p);
    for (let j = 0; j < PER; j++) for (let i = 0; i < PER; i++) { const k = (sz / CELL + j) * C + sx / CELL + i; cover[k] = bloom[k] = level[k] = fern[k] = 0; }
    // 四角和中心都在草原深處時，只用原來的算法
    let least = 1, most = 0;
    for (const [i, j] of [[0, 0], [TILE, 0], [0, TILE], [TILE, TILE], [TILE / 2, TILE / 2]]) { const v = terrain.inside(x0 + i, z0 + j); least = min(least, v); most = max(most, v); }
    const pure = least > .2, mx = x0 + TILE / 2, mz = z0 + TILE / 2;
    // 遠離道路和溪水的方塊不必逐點量距離，高度也可用格點內插
    roadFar = terrain.road(mx, mz) > 28; waterFar = terrain.brook(mx, mz) > 30 && terrain.pond(mx, mz) > 1.9;
    if (!pure) lands.prepare(tx, tz);
    const land = waterFar ? terrain.height : terrain.bank;
    // 高度每 2 公尺取一點，外加一圈以求坡度
    for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) grid[j * L + i] = land(x0 + (i - 1) * step2, z0 + (j - 1) * step2);
    for (let j = 0; j < TILE; j++) for (let i = 0; i < TILE; i++) {
      const x = x0 + i + .5, z = z0 + j + .5, k = ((sz + j) * SPAN + sx + i) * 4;
      const s = out, u = (i + .5) / step2 + 1, v = (j + .5) / step2 + 1, p = floor(u), r = floor(v), a = u - p, b = v - r, n = r * L + p, g0 = grid[n], g1 = grid[n + 1], g2 = grid[n + L], g3 = grid[n + L + 1];
      let h = (g0 * (1 - a) + g1 * a) * (1 - b) + (g2 * (1 - a) + g3 * a) * b;
      const slope = hypot(g1 - g0 + g3 - g2, g2 - g0 + g3 - g1) / (2 * step2);
      // 溪水附近：由未挖的地面扣去溪床，與 terrain.js 的 height 同一算式
      if (!waterFar) { uncut = h; h = max(0, h - max(1.25 * (1 - smooth(1.5, 5.2, terrain.brook(x, z))), 1.7 * (1 - smooth(.62, 1.04, terrain.pond(x, z))))); }
      if (most > 0 || pure) sample(x, z, h); else out.cover = out.tall = out.flower = out.join = 0;
      // 地面顏色和長草程度來自地形區，裸土上的草仍用綠色
      const green = groundColour(x, z, colour);
      if (pure || out.join >= 1) { const rich = smooth(.12, .62, green); s.cover *= rich; s.flower *= rich; if (green < 1) colour.lerp(lawn, 1 - green); }
      else {
        const w = lands.sample(x, z, h, slope, wild), t = out.join, rich = lands.dress(green, colour, w);
        s.cover = (w.cover + (s.cover - w.cover) * t) * rich; s.tall = w.tall + (s.tall - w.tall) * t; s.flower = (w.flower + (s.flower - w.flower) * t) * rich;
        if (w.wood > .3) { const f = floor((sz + j) / CELL) * C + floor((sx + i) / CELL); fern[f] = max(fern[f], w.wood * s.cover); }
      }
      data[k] = half(h); data[k + 1] = half(s.cover); data[k + 2] = half(s.tall); data[k + 3] = half(s.flower);
      paint[k] = Math.sqrt(colour.r) * 255; paint[k + 1] = Math.sqrt(colour.g) * 255; paint[k + 2] = Math.sqrt(colour.b) * 255; paint[k + 3] = noise(x / 5 + 13, z / 5) * 255;
      const q = floor((sz + j) / CELL) * C + floor((sx + i) / CELL);
      cover[q] = max(cover[q], s.cover); bloom[q] = max(bloom[q], s.flower, s.tall > .56 ? s.cover * .5 : 0); level[q] += h / (CELL * CELL);
    }
    keyX[slot] = tx; keyZ[slot] = tz; born[slot] = now;
  }

  // 其他區載入後才知道建築位置，重新鋪一次
  function useWoods(plan) { lands.useWoods(plan); keyX.fill(1e9); }
  function avoid(solids, extra) { lands.avoid(solids, extra); keyX.fill(1e9); }

  // 由近至遠補上缺少的方塊，每幀只用少許時間
  // 先補行進方向的前方。離開視線範圍的草已預先鋪好，不會在眼前長出
  let wasX = 0, wasZ = 0, goX = 0, goZ = 0;
  function follow(x, z, reach, now, budget, seen = reach) {
    const start = performance.now(), dx = x - wasX, dz = z - wasZ, went = hypot(dx, dz);
    wasX = x; wasZ = z; if (went > .02 && went < 40) { goX += (dx / went - goX) * .2; goZ += (dz / went - goZ) * .2; } else { goX *= .9; goZ *= .9; }
    let last = 1e9;
    do {
      const a = floor((x - reach) / TILE), b = floor((x + reach) / TILE), c = floor((z - reach) / TILE), d = floor((z + reach) / TILE);
      let best = 1e9, bx = 0, bz = 0, slot = -1, true_ = 0;
      for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) {
        const s = mod(j, N) * N + mod(i, N);
        if (keyX[s] === i && keyZ[s] === j) continue;
        const ex = (i + .5) * TILE - x, ez = (j + .5) * TILE - z, e0 = hypot(ex, ez), e = e0 - .45 * (ex * goX + ez * goZ);
        if (e < best) { best = e; true_ = e0; bx = i; bz = j; slot = s; }
      }
      if (slot < 0) break;
      fill(bx, bz, slot, now); send(bx, bz); last = true_;
      // 還在視線範圍外的方塊，每幀只補一塊
      if (true_ > seen + 11) break;
      // 只有剛到達新地點時，近處才會缺塊，這時多用一點時間
    } while (performance.now() - start < (last < 40 ? budget * 3 : budget));
  }
  // 格子所屬方塊的填入時間。未填為 -1
  function age(cx, cz) {
    const i = floor(cx / PER), j = floor(cz / PER), s = mod(j, N) * N + mod(i, N);
    return keyX[s] === i && keyZ[s] === j ? born[s] : -1;
  }
  const index = (cx, cz) => mod(cz, C) * C + mod(cx, C);
  return { field, tone, cover, bloom, level, fern, avoid, useWoods, wetland:lands.shore, fill, send, follow, age, index, hash };
}
