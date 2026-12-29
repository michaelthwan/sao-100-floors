// 草原橢圓以外的草。按地點決定疏密、高矮和花，並避開道路、水、岩石和建築。
// 同一組花田公式也寫成 GLSL，供草、花和遠看的花田底色使用。
const { min, max, floor, hypot, sqrt, sin, cos, abs } = Math;
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const TILE = 16;

// 花田：中心、半軸、轉角。兩片都由道路穿過。red 為罌粟與薰衣草相間，否則為白花
export const BEDS = [{ x:404, z:302, a:112, b:66, turn:-.12, red:true }, { x:66, z:-122, a:78, b:56, turn:-.18, red:false }];
// 傳回 0 至 1，邊緣呈不規則的舌狀
export function bed(n, x, z) {
  const f = BEDS[n], c = cos(f.turn), s = sin(f.turn), u = x - f.x, v = z - f.z;
  const e = hypot((u * c + v * s) / f.a, (v * c - u * s) / f.b);
  return e > 1.3 ? 0 : 1 - smooth(.80, 1, e + .11 * sin(x * .10 + 1.7 * sin(z * .061)) + .07 * sin(z * .19 + 2 * sin(x * .13)));
}
const g = v => v.toFixed(4);
export const BED_GLSL = `
  float bedOne(vec2 p,vec2 o,vec2 r,vec2 k){ vec2 q=p-o; float e=length(vec2(q.x*k.x+q.y*k.y,q.y*k.x-q.x*k.y)/r);
    return 1.-smoothstep(.80,1.,e+.11*sin(p.x*.10+1.7*sin(p.y*.061))+.07*sin(p.y*.19+2.*sin(p.x*.13))); }
  // x：罌粟與薰衣草；y：白花；z：罌粟與薰衣草的分帶，正為罌粟
  vec3 bedAt(vec2 p){ return vec3(${BEDS.map(f => `bedOne(p,vec2(${g(f.x)},${g(f.z)}),vec2(${g(f.a)},${g(f.b)}),vec2(${g(cos(f.turn))},${g(sin(f.turn))}))`).join(',')},
    sin(dot(p,vec2(.42,.91))*.105+1.5*sin(dot(p,vec2(-.91,.42))*.037)+.5*sin(p.x*.09))); }`;

export function createLands(kit, noise) {
  const { THREE, terrain:T, plan, TX, TZ, R } = kit, { PADS, DECKS, RIDGE, FAR_WATER } = T, sand = PADS.raizel, edge = plan.radius - 13;
  const cut = lines => lines.flatMap(l => l.slice(1).map((b, i) => [...l[i], b[0] - l[i][0], b[1] - l[i][1]]));
  const roads = cut(Object.values(plan.roads)), river = cut([plan.river]);
  const gap = (s, x, z) => { const u = x - s[0], v = z - s[1], t = min(1, max(0, (u * s[2] + v * s[3]) / (s[2] * s[2] + s[3] * s[3]))); return hypot(u - s[2] * t, v - s[3] * t); };
  const nearest = (list, x, z, most) => { let d = most; for (const s of list) d = min(d, gap(s, x, z)); return d; };
  const passes = [RIDGE.gap, RIDGE.ruins], straw = new THREE.Color('#c2ad68'), moss = new THREE.Color('#668f45'), lawn = new THREE.Color('#7db24a'), deckGreen = new THREE.Color().setRGB(.150, .262, .050, THREE.LinearSRGBColorSpace);   // 與 tolbana-kit.js 的草地同色

  // ---- 其他區的 solids，按方塊分組。樹幹和高處的物件不算
  const blocks = new Map();
  let around = null;
  // 其他區提供的留空程度：(世界 x, z) => 0 至 1，1 為完全不長草
  const bare = [];
  // 樹林區的 dense 和 trail。疏密每 4 公尺取一點
  let woods = null, path = false;
  const thick = new Float32Array(25);
  let decked = false;   // 托爾巴納交出地面遮罩後，高台上才長草
  function avoid(solids, extra = []) {
    bare.push(...extra); decked ||= extra.some(f => f.deck);
    for (const s of solids) {
      if (s.kind === 'drum' && s.r < .7) continue;
      const w = s.kind === 'drum' ? s.r : s.w / 2, d = s.kind === 'drum' ? s.r : s.d / 2, r = hypot(w, d) + 1.5;
      if (!(r < 120)) continue;
      const one = { low:s.y0, skip:null, x:s.x, z:s.z, w, d, round:s.kind === 'drum', c:cos(s.turn ?? 0), n:sin(s.turn ?? 0) };
      for (let j = floor((s.z - r) / TILE); j <= floor((s.z + r) / TILE); j++) for (let i = floor((s.x - r) / TILE); i <= floor((s.x + r) / TILE); i++) {
        const k = i + ',' + j; if (!blocks.has(k)) blocks.set(k, []); blocks.get(k).push(one);
      }
    }
  }
  const beside = (o, x, z) => {
    const u = x - o.x, v = z - o.z;
    if (o.round) return hypot(u, v) - o.w;
    return max(abs(u * o.c - v * o.n) - o.w, abs(u * o.n + v * o.c) - o.d);
  };

  // ---- 每個方塊先挑出附近的線段，逐點計算才夠快
  let R1 = [], R2 = [], wet = 1e9, beds = [0, 1];
  function prepare(tx, tz) {
    const x = (tx + .5) * TILE, z = (tz + .5) * TILE;
    around = blocks.get(tx + ',' + tz) ?? null;
    // 崖壁有四萬多個物件，只在首次鋪到這格草時查高度。所有相鄰格共用結果。
    if (around) {
      for (const o of around) if (o.skip === null) o.skip = o.low > T.height(o.x, o.z) + 1.2;
      around = around.filter(o => !o.skip);
    }
    R1 = roads.filter(s => gap(s, x, z) < 28); R2 = river.filter(s => gap(s, x, z) < 58);
    wet = T.wetland(x, z);
    if (woods) {
      path = woods.trail(x, z) < 16;
      for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) thick[j * 5 + i] = min(1, max(0, woods.dense((tx + i / 4) * TILE, (tz + j / 4) * TILE)));
    }
    beds = [0, 1].filter(n => hypot(x - BEDS[n].x, z - BEDS[n].z) < BEDS[n].a + BEDS[n].b);
  }
  function shore(x, z) {
    if (wet > 45) return wet;
    let d = nearest(R2, x, z, 58) - 13;
    for (const [u, v, a, b] of plan.lakes) d = min(d, (hypot((x - u) / a, (z - v) / b) - 1) * min(a, b));
    return d;
  }

  function density(x, z) {
    const u = (x / TILE - floor(x / TILE)) * 4, v = (z / TILE - floor(z / TILE)) * 4, i = min(3, floor(u)), j = min(3, floor(v)), a = u - i, b = v - j, k = j * 5 + i;
    return (thick[k] * (1 - a) + thick[k + 1] * a) * (1 - b) + (thick[k + 5] * (1 - a) + thick[k + 6] * a) * b;
  }

  // slope 為坡度（高差除以距離）。結果寫入 out：cover、tall、flower、dry、wood
  function sample(x, z, h, slope, out) {
    out.cover = out.tall = out.flower = out.dry = out.wood = out.deck = 0;
    const rough = noise(x / 3.1, z / 3.1), far = hypot(x, z);
    let c = smooth(R + 46, R + 56, hypot(x - TX, z - TZ) - 5 * rough) * (1 - smooth(edge - 7, edge, far + 5 * rough));
    if (c <= 0) return out;
    // 地壘的岩體下不長草，兩個露天通道例外。北之洞窟在岩內，同樣不長
    const wall = abs(z - RIDGE.z);
    if (wall < RIDGE.half + 6) {
      let open = 1e9;
      for (const [u, half] of passes) open = min(open, abs(x - u) - half);
      c *= max(smooth(RIDGE.half - 6, RIDGE.half + 5, wall + 5 * rough), 1 - smooth(-7, 0, open + 4 * rough));
    }
    c *= 1 - smooth(.55, .95, slope + .25 * (rough - .5));
    const wide = noise(x / 31 + 3, z / 31 + 8), mid = noise(x / 9.5, z / 9.5 + 20), region = noise(x / 71 + 7, z / 71 + 2), drift = noise(x / 17 + 60, z / 17 + 11);
    const road = R1.length ? nearest(R1, x, z, 28) : 28, rim = 4.3 + 1.3 * noise(x / 2.3 + 40, z / 2.3);
    c *= smooth(rim, rim + 1.4, road);
    if (c <= 0) return out;

    const wood = 1 - smooth(-425, -375, z + 30 * (region - .5)), high = smooth(14, 30, h), dry = 1 - smooth(135, 225, hypot(x - sand[0], z - sand[1]) + 50 * (wide - .5));
    out.dry = dry;
    let tall = .12 + .44 * wide * wide + .30 * mid * mid;
    const verge = smooth(rim + .3, rim + 1.6, road) * (1 - smooth(7.5, 13, road + 3 * mid));
    tall += verge * (.18 + .42 * mid);
    let flower = min(1, smooth(.44, .64, drift) * smooth(.30, .50, region + .18 * rough) + .45 * verge * smooth(.52, .74, mid) + .16 * smooth(.62, .8, noise(x / 5 + 7, z / 5 + 70)));
    c *= 1 - .5 * smooth(.70, .86, noise(x / 13 + 90, z / 13 + 31));

    // 湖岸和河岸：草較高，近水處成叢。水中不長
    const s = shore(x, z);
    if (s < 45) {
      c *= smooth(.8, 3.4, s + 1.4 * (rough - .5) + 2.4 * (mid - .5)) * smooth(.02, .22, h - FAR_WATER);
      const bank = 1 - smooth(7, 26, s + 9 * mid), clump = smooth(.40, .66, noise(x / 4.3 + 5, z / 4.3 + 9));
      tall += bank * (.22 + .34 * mid + .72 * clump * (1 - smooth(4, 12, s)));
      flower *= 1 - .5 * bank;
    }
    // 北面樹林：地面較空，草短而成片
    let forest = wood * (1 - high) * smooth(5, 18, road);
    for (const d of DECKS) {
      const e = (hypot((x - d.x) / d.a, (z - d.z) / d.b) - 1) * min(d.a, d.b);
      // 台面邊緣有圍牆和土坡，向內 3 公尺起才是村裡的短草
      if (e < 0 && decked) { c *= smooth(-2, -4.5, e); tall = .10 + .16 * mid; flower *= .45; forest = 0; out.deck = 1; }
      else c *= smooth(6, 9, e + 2 * rough);
      forest *= smooth(20, 70, e);
    }
    // 林木越密，草越疏越短，蕨越多；空地回復草坡。小徑上不長
    let shade = .5;
    if (woods && wood > 0) {
      shade = smooth(.08, .55, density(x, z)); forest *= .15 + .85 * shade;
      if (path) c *= smooth(1.35, 2.3, woods.trail(x, z) + .5 * (rough - .5));
    }
    out.wood = forest;
    c *= 1 - forest * (.10 + .20 * shade + .40 * smooth(.42, .68, mid));
    tall *= 1 - .55 * forest; flower *= 1 - .72 * forest;
    // 高處和斜坡：短草
    const alpine = max(high, smooth(.32, .6, slope));
    tall *= 1 - .72 * alpine; c *= 1 - .3 * high; flower *= 1 - .45 * alpine;
    // 雷傑爾一帶：沙地上零星的乾草叢
    if (dry > 0) {
      const tuft = smooth(.56, .74, noise(x / 2.7 + 21, z / 2.7 + 4)) * smooth(.34, .62, drift * .6 + mid * .4 + .12);
      c *= 1 - dry + dry * .85 * tuft; tall += (.16 + .34 * mid - tall) * dry; flower *= 1 - .88 * dry;
    }
    // 村、塔、遺跡的平地
    const at = p => hypot(x - p[0], z - p[1]) - p[2] + 6 * (rough - .5);
    const medai = 1 - smooth(-8, 4, at(PADS.medai)), raizel = 1 - smooth(-10, 4, at(sand)), ruin = 1 - smooth(-14, 8, at(PADS.ruins));
    c *= (1 - .55 * medai) * (1 - .8 * raizel) * (1 - .5 * ruin) * smooth(-4, 5, at(PADS.labyrinth));
    tall *= (1 - .75 * medai) * (1 - .45 * ruin); flower *= (1 - .85 * medai) * (1 - .4 * ruin);
    // 花田
    for (const n of beds) {
      const k = bed(n, x, z);
      if (k > 0) { flower += (1 - flower) * k; tall += (.34 + .16 * mid - tall) * k; c += (1 - c) * k * .8 * smooth(rim + .6, rim + 2, road) * step(c); }
    }
    // 留空處的邊緣：草先變疏變矮，不成一條整齊的線
    if (c > 0) for (const b of bare) { const k = b(x, z); if (k > 0) { c *= 1 - k; tall *= 1 - .6 * k; } }
    if (around) for (const o of around) { const d = beside(o, x, z); if (d < 1.5) { c *= smooth(.05, .35 + 1.1 * rough, d); tall *= .55 + .45 * smooth(0, 1.5, d); } }
    out.cover = c; out.tall = min(1.7, tall); out.flower = flower * c < .06 ? 0 : flower * c;
    return out;
  }
  const step = c => c > .02 ? 1 : 0;

  // 由地面色得出草色和長草程度。沙上的乾草不受裸土限制
  function dress(green, colour, out) {
    if (out.deck) { colour.lerp(deckGreen, .8); return 1; }
    const rich = smooth(.12, .62, green), bare = 1 - green;
    if (out.dry > 0) colour.lerp(straw, .55 * out.dry);
    if (bare > 0) colour.lerp(out.wood > .5 ? moss : lawn, bare * (1 - out.dry));
    return max(rich, out.dry);
  }
  return { useWoods(plan) { woods = plan; }, prepare, sample, dress, avoid, shore:T.wetland };
}
