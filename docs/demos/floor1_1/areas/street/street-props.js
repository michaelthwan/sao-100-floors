// 大路兩側的設施：路燈、旗、長椅、攤位、手推車、木箱、花邊和草叢。
// 同類零件只建一次，收進一個 BatchedMesh，逐件剔除並按距離換級。
import * as THREE from 'three';

const { sin, cos, PI, hypot, atan2 } = Math;
const TAU = PI * 2;
const C = { iron:'#4a5660', ironDark:'#333c44', brass:'#c79a4b', wood:'#8a6443', woodDark:'#5d4330', woodPale:'#b08a5e', stone:'#d3c7ae', stoneDark:'#a89d88', glass:'#ffe9b8', cloth:'#f3eee0', linen:'#d8c9a6', leaf:'#6aa544', leafDark:'#4f8a38' };

// 上色零件的收集器。sway 為隨風擺動的幅度（公尺），glow 為入夜後的發光強度。
const WOODS = new Set([C.wood, C.woodDark, C.woodPale, '#9c7450']), STONES = new Set([C.stone, C.stoneDark]);
function parts() {
  const list = [], tone = new THREE.Color(); let piece = 0;
  function add(geometry, hex, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sway = 0, glow = 0, shade, up, around, mat = WOODS.has(hex) ? 1 : STONES.has(hex) ? 2 : 0 } = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry;
    // 紋理座標：沿最長邊、橫向、種類（1 木、2 石）
    const own = g.attributes.position, grain = new Float32Array(own.count * 3), slip = ++piece * 1.618 % 7; g.computeBoundingBox(); const size = g.boundingBox.getSize(new THREE.Vector3()), l = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2, get = [i => own.getX(i), i => own.getY(i), i => own.getZ(i)];
    for (let i = 0; i < own.count; i++) { grain[i * 3] = get[l](i) + slip; grain[i * 3 + 1] = get[(l + 1) % 3](i) + get[(l + 2) % 3](i) * .7 + slip * 3; grain[i * 3 + 2] = mat; }
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
    if (up) { const q = g.attributes.normal; for (let i = 0; i < q.count; i++) q.setXYZ(i, 0, 1, 0); }
    // 樹冠的葉片用由中心向外的法線，明暗才圓
    if (around) { const q = g.attributes.normal, o = g.attributes.position; for (let i = 0; i < q.count; i++) { const a = o.getX(i) - around[0], b = o.getY(i) - around[1], c = o.getZ(i) - around[2], l = hypot(a, b, c) || 1; q.setXYZ(i, a / l, Math.min(.98, b / l), c / l); } }
    const n = g.attributes.position.count, p = g.attributes.position, colour = new Float32Array(n * 3), move = new Float32Array(n), fire = new Float32Array(n).fill(glow);
    tone.set(hex);
    for (let i = 0; i < n; i++) {
      const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1;
      colour[i * 3] = tone.r * k; colour[i * 3 + 1] = tone.g * k; colour[i * 3 + 2] = tone.b * k;
      move[i] = typeof sway === 'function' ? sway(p.getX(i), p.getY(i), p.getZ(i)) : sway;
    }
    list.push([p.array, g.attributes.normal.array, colour, move, fire, grain]);
  }
  const box = (hex, x, y, z, w, h, d, more) => add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, more);
  // 有倒角的木板或石塊
  function slab(hex, x, y, z, w, h, d, b = .025, more) {
    const s = new THREE.Shape([[-w / 2 + b, -d / 2], [w / 2 - b, -d / 2], [w / 2, -d / 2 + b], [w / 2, d / 2 - b], [w / 2 - b, d / 2], [-w / 2 + b, d / 2], [-w / 2, d / 2 - b], [-w / 2, -d / 2 + b]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth:h - 2 * b, bevelSize:b, bevelThickness:b, bevelOffset:-b, bevelSegments:1 });
    add(g.translate(0, 0, b - h / 2).rotateX(-PI / 2), hex, x, y, z, more);
  }
  // 車削件。十邊以上沿圓周平滑；輪廓轉角小於 50 度才平滑，箍和邊線保持清楚
  const lathe = (hex, profile, sides, x = 0, y = 0, z = 0, more) => {
    const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(Math.max(p[0], .001), p[1])), sides).toNonIndexed(); g.computeVertexNormals();
    if (sides > 9) {
      const own = profile.slice(1).map((q, i) => { const a = q[1] - profile[i][1], b = profile[i][0] - q[0], l = hypot(a, b) || 1; return [a / l, b / l]; }), o = g.attributes.position, n = g.attributes.normal, rows = own.length;
      const near = (y, r, k) => hypot(y - profile[k][1], r - Math.max(profile[k][0], .001));
      for (let v = 0; v < o.count; v += 3) {
        const seg = (v / 6 | 0) % rows, me = own[seg];
        for (let k = v; k < v + 3; k++) { const r = hypot(o.getX(k), o.getZ(k)), end = near(o.getY(k), r, seg) > near(o.getY(k), r, seg + 1), other = own[seg + (end ? 1 : -1)], soft = other && me[0] * other[0] + me[1] * other[1] > .64; let a = me[0] + (soft ? other[0] : 0), b = me[1] + (soft ? other[1] : 0); const l = hypot(a, b) || 1; if (r > .002) n.setXYZ(k, o.getX(k) / r * a / l, b / l, o.getZ(k) / r * a / l); }
      }
    }
    add(g, hex, x, y, z, more); };
  const face = (hex, points, more) => { const v = []; for (let i = 2; i < points.length; i++) v.push(...points[0], ...points[i - 1], ...points[i]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); add(g, hex, 0, 0, 0, more); };
  function finish() {
    const g = new THREE.BufferGeometry(), size = [3, 3, 3, 1, 1, 3];
    ['position', 'normal', 'color', 'sway', 'glow', 'grain'].forEach((name, k) => {
      const all = new Float32Array(list.reduce((n, p) => n + p[k].length, 0));
      let at = 0;
      for (const p of list) { all.set(p[k], at); at += p[k].length; }
      g.setAttribute(name, new THREE.BufferAttribute(all, size[k]));
    });
    return g;
  }
  return { add, box, slab, lathe, face, finish };
}

export function buildProps(kit, roads = []) {
  const { randomizer, R, plazaR, poolN, poolS } = kit, random = randomizer(77), spread = (a, b) => a + (b - a) * random();
  const kinds = {}, items = [], taken = [], solids = [], lamps = [];
  // 步行碰撞。dx、dz 為局部偏移
  const block = (x, z, w, d, turn, y1, dx = 0, dz = 0) => solids.push({ kind:'box', x:x + dx * cos(turn) + dz * sin(turn), z:z - dx * sin(turn) + dz * cos(turn), w, d, turn, y0:0, y1 });
  const post = (x, z, r, y1) => solids.push({ kind:'drum', x, z, r, y0:0, y1 });
  // 每種設施：[各級幾何], [換級距離]。最後一級之外不顯示時，距離表與級數等長。
  const kind = (name, steps, ...builds) => { kinds[name] = { steps, shapes:builds.map(b => { const p = parts(); b(p); return p.finish(); }) }; };
  const put = (name, x, z, turn = 0, { y = .02, size = 1, tint } = {}) => items.push({ kind:name, x, y, z, turn, size, tint });

  // ---- 路燈，高 3.9 公尺
  kind('lamp', [14, 420], p => {
    p.slab(C.stone, 0, .09, 0, .56, .18, .56, .03); p.lathe(C.stone, [[.21, 0], [.21, .1], [.16, .16], [.15, .34], [.18, .4], [0, .4]], 8, 0, .18);
    p.lathe(C.iron, [[.1, .56], [.1, .66], [.062, .74], [.05, 1.4], [.07, 1.45], [.07, 1.53], [.045, 1.58], [.036, 2.85], [.075, 2.93], [.05, 3], [.11, 3.1], [0, 3.1]], 8);
    for (const s of [1, -1]) { p.box(C.iron, s * .2, 2.72, 0, .4, .035, .035); p.box(C.brass, s * .41, 2.72, 0, .05, .07, .05); }
    p.lathe(C.glass, [[.105, 3.13], [.17, 3.5]], 6, 0, 0, 0, { glow:1 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.add(new THREE.BoxGeometry(.022, .4, .022), C.ironDark, .142 * sin(a), 3.315, .142 * cos(a), { ry:0, rx:cos(a) * .17, rz:-sin(a) * .17 }); }
    p.lathe(C.ironDark, [[.13, 3.08], [.13, 3.13], [.1, 3.13]], 6); p.lathe(C.ironDark, [[.225, 3.49], [.21, 3.54], [.09, 3.7], [.05, 3.78], [0, 3.8]], 6); p.add(new THREE.OctahedronGeometry(.05), C.brass, 0, 3.86, 0);
  }, p => {
    p.lathe(C.stone, [[.27, 0], [.2, .58]], 4); p.lathe(C.iron, [[.06, .58], [.04, 3.1]], 3); p.lathe(C.glass, [[.11, 3.1], [.17, 3.5]], 4, 0, 0, 0, { glow:1 }); p.lathe(C.ironDark, [[.22, 3.5], [0, 3.85]], 4);
  });
  // 旗桿橫臂與掛旗。旗身另作一件，逐件上色。
  const flutter = (x, y) => Math.max(0, 2.62 - y) * .11;
  kind('arm', [40, 420], p => {
    p.box(C.iron, .45, 2.68, 0, .9, .045, .045); p.box(C.iron, .3, 2.5, 0, .5, .03, .03, { rz:.62 }); p.add(new THREE.OctahedronGeometry(.06), C.brass, .93, 2.68, 0);
    for (const s of [1, -1]) {
      p.face('#f2d58a', [[.52, 2.24, s * .012], [.52 + s * .13, 2.04, s * .012], [.52, 1.84, s * .012], [.52 - s * .13, 2.04, s * .012]], { sway:flutter });
      p.face('#fffaf0', [[.52, 2.15, s * .02], [.52 + s * .065, 2.04, s * .02], [.52, 1.93, s * .02], [.52 - s * .065, 2.04, s * .02]], { sway:flutter });
    }
  }, p => { p.face(C.iron, [[0, 2.66, 0], [.92, 2.66, 0], [.92, 2.71, 0], [0, 2.71, 0]]); p.face('#f2d58a', [[.52, 2.24, .012], [.65, 2.04, .012], [.52, 1.84, .012], [.39, 2.04, .012]]); p.face('#f2d58a', [[.52, 2.24, -.012], [.39, 2.04, -.012], [.52, 1.84, -.012], [.65, 2.04, -.012]]); });
  const banner = (nx, ny) => p => {
    const at = (i, j) => { const x = .2 + .64 * i / nx, e = Math.abs(i / nx * 2 - 1); return [x, 2.66 - (j / ny) * (1.42 + .2 * e), .02 * sin(i * 2 + j)]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) p.face(nx > 2 && (i === 0 || i === nx - 1) || j === ny - 1 ? '#cfc6b4' : '#ffffff', [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], { sway:flutter });
  };
  kind('banner', [40, 420], banner(6, 7), banner(2, 1));
  // ---- 長椅，石座木面
  kind('bench', [14, 200], p => {
    for (const s of [1, -1]) { p.slab(C.stone, s * .68, .2, 0, .2, .4, .46, .025); p.box(C.iron, s * .68, .68, -.24, .05, .52, .05, { rx:-.16 }); p.box(C.iron, s * .82, .6, .02, .04, .035, .42); p.box(C.iron, s * .82, .52, .2, .035, .18, .035); }
    for (let i = 0; i < 4; i++) p.slab(i % 2 ? C.wood : C.woodPale, 0, .43, -.17 + i * .125, 1.8, .05, .112, .01);
    for (let i = 0; i < 3; i++) p.slab(i % 2 ? C.woodPale : C.wood, 0, .6 + i * .13, -.235 - i * .022, 1.8, .105, .04, .01);
  }, p => { p.box(C.wood, 0, .43, .02, 1.8, .06, .5); p.box(C.woodPale, 0, .73, -.26, 1.8, .34, .05); for (const s of [1, -1]) p.box(C.stone, s * .68, .2, 0, .2, .4, .44); });
  // ---- 攤位，闊 3 公尺，正面向 z 正向
  const canopy = u => 2.62 - .62 * u - .10 * sin(u * PI);
  const strips = (odd, rows) => p => {
    const n = 11, w = 3.3 / n;
    for (let i = odd; i < n; i += 2) {
      const x = -1.65 + i * w;
      for (let j = 0; j < rows; j++) { const a = j / rows, b = (j + 1) / rows, z = u => -.95 + 2.2 * u; p.face('#ffffff', [[x, canopy(a), z(a)], [x, canopy(b), z(b)], [x + w, canopy(b), z(b)], [x + w, canopy(a), z(a)]], { sway:(X, Y, Z) => Math.max(0, .02 * sin((Z + .95) / 2.2 * PI)) }); }
      const y = canopy(1);
      p.face('#ebe5d8', rows > 1 ? [[x, y, 1.25], [x, y - .15, 1.262], [x + w * .25, y - .22, 1.27], [x + w * .75, y - .22, 1.27], [x + w, y - .15, 1.262], [x + w, y, 1.25]] : [[x, y, 1.25], [x, y - .2, 1.26], [x + w, y - .2, 1.26], [x + w, y, 1.25]], { sway:(X, Y) => (y - Y) * .16 });
    }
  };
  kind('awning', [30, 460], strips(0, 5), strips(0, 1));
  kind('stall', [15, 460], p => {
    strips(1, 5)(p);
    for (const s of [1, -1]) {
      p.slab(C.woodDark, s * 1.48, 1.28, -.88, .1, 2.56, .1, .012); p.slab(C.woodDark, s * 1.48, .98, 1.1, .09, 1.96, .09, .012);
      p.box(C.wood, s * 1.48, 2.1, .12, .06, .08, 2.1, { rx:.27 }); p.box(C.wood, s * 1.3, 1.7, 1.1, .045, .5, .045, { rz:s * -.8 });
      p.box(C.woodPale, s * 1.4, .47, .35, .05, .8, 1);
    }
    // 簷下兩盞紙燈籠
    for (const s of [1, -1]) { p.lathe('#f3d9a4', [[.04, 0], [.078, .035], [.088, .085], [.078, .135], [.04, .17]], 14, s * 1.12, 1.74, 1.02, { glow:.26 }); for (const y of [1.725, 1.905]) p.lathe(C.woodDark, [[.043, 0], [.043, .02], [0, .02]], 8, s * 1.12, y, 1.02); p.box(C.ironDark, s * 1.12, 1.945, 1.02, .01, .05, .01); }
    p.box(C.wood, 0, 1.96, 1.1, 3, .07, .06); p.box(C.wood, 0, 2.5, -.88, 3, .07, .06);
    // 櫃台：直板嵌在木框內，角柱包鐵，前面掛一幅布，櫃下放籃和袋
    for (let i = 0; i < 9; i++) p.slab(['#9c7450', C.wood, C.woodPale, C.wood][(i * 5) % 4], -1.24 + i * .31, .47, .83 + (i * 7 % 3) * .004, .298, .72, .035, .008);
    for (const s of [1, -1]) { p.slab(C.woodDark, s * 1.43, .46, .87, .11, .92, .10, .014); for (const y of [.12, .80]) p.box(C.ironDark, s * 1.43, y, .872, .125, .045, .112); p.slab(C.wood, s * .50, .46, .868, .085, .72, .05, .010); }
    p.slab(C.woodDark, 0, .10, .875, 2.78, .12, .075, .012); p.slab(C.woodDark, 0, .82, .875, 2.78, .10, .075, .012);
    for (let i = 0; i < 4; i++) p.slab(i % 2 ? C.woodPale : '#9c7450', 0, .905 + (i % 2) * .003, .02 + i * .285, 3.08 - (i * 3 % 2) * .03, .055, .278, .012); p.slab(C.wood, 0, .872, 1.03, 3.0, .04, .05, .008);
    // 檯布：中間一幅，下緣摺邊
    { const n = 10, X = u => -.56 + u * 1.12, Zz = u => .985 + .018 * sin(u * 19); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, y = u => .46 - .05 * sin(u * PI) - .02 * sin(u * 25); p.face('#e9dcc0', [[X(a), .942, Zz(a) + .02], [X(a), y(a), Zz(a) + .035], [X(b), y(b), Zz(b) + .035], [X(b), .942, Zz(b) + .02]]); p.face('#a8453a', [[X(a), y(a) + .10, Zz(a) + .038], [X(a), y(a) + .05, Zz(a) + .04], [X(b), y(b) + .05, Zz(b) + .04], [X(b), y(b) + .10, Zz(b) + .038]]); p.face('#e9dcc0', [[X(a), .942, .62], [X(a), .942, Zz(a) + .02], [X(b), .942, Zz(b) + .02], [X(b), .942, .62]]); } }
    p.box(C.wood, 0, 1.5, -.86, 2.9, .05, .3); for (let i = 0; i < 7; i++) p.lathe(['#b9653f', '#6f93a6', '#d9c08a'][i % 3], [[.05, 0], [.085, .07], [.07, .17], [.035, .2], [.045, .25], [0, .25]], 16, -1.2 + i * .4, 1.525, -.86);
  }, p => {
    strips(1, 1)(p);
    for (const s of [1, -1]) { p.box(C.woodDark, s * 1.48, 1.28, -.88, .1, 2.56, .1); p.box(C.woodDark, s * 1.48, .98, 1.1, .09, 1.96, .09); }
    p.box(C.wood, 0, .44, .32, 2.86, .86, 1.0); p.box(C.woodPale, 0, .905, .42, 3.08, .06, 1.16);
    for (let i = 0; i < 9; i += 2) p.box('#9c7450', -1.24 + i * .31, .47, .83, .29, .72, .035); for (const s of [1, -1]) p.box(C.woodDark, s * 1.43, .46, .86, .11, .92, .10); for (const y of [.10, .82]) p.box(C.woodDark, 0, y, .865, 2.78, .11, .075);
    p.box('#e9dcc0', 0, .69, 1.005, 1.12, .52, .03); p.box('#a8453a', 0, .50, 1.012, 1.12, .05, .03);
    // 遠看的貨物：檯上幾堆顏色和後架的陶罐
    for (let i = 0; i < 4; i++) { p.add(new THREE.SphereGeometry(.24, 6, 4, 0, TAU, 0, PI / 2).scale(1, .55, .9), ['#c9543c', '#d9a441', '#86a44a', '#b98753'][i], -1.05 + i * .7, .93, .42); p.box(C.woodPale, -1.05 + i * .7, .96, .42, .60, .07, .55); } p.box(C.wood, 0, 1.5, -.86, 2.9, .05, .3); for (let i = 0; i < 5; i++) p.lathe(['#b9653f', '#6f93a6', '#d9c08a'][i % 3], [[.05, 0], [.085, .08], [.04, .24]], 5, -1.15 + i * .56, 1.525, -.86);
    for (const s of [1, -1]) p.lathe('#f3d9a4', [[.02, 0], [.09, .085], [.02, .17]], 4, s * 1.12, 1.74, 1.02, { glow:.26 });
  });
  // 三種貨品，放在櫃面
  // 果子：頂上有凹窩和蒂，上亮下暗
  const heap = (p, x, z, colours, r, n) => { for (let i = 0; i < n; i++) { const row = i % 4, line = i / 4 | 0, R = r * (.9 + .2 * random()), X = x - .2 + row * .135 + (line % 2) * .05, Y = 1.02 + r * .6 + line * .045, Z = z + .2 - line * .12;
    p.lathe(colours[i % colours.length], [[.02, -.94], [.45, -.88], [.82, -.55], [1, -.02], [.90, .50], [.55, .84], [.28, .90], [.02, .74]].map(q => [q[0] * R, q[1] * R]), 11, X, Y, Z, { ry:i * 1.7, rx:.35 * sin(i * 2.3), shade:(a, b) => .74 + .34 * Math.min(1, Math.max(0, (b - Y) / R * .5 + .5)) }); p.box('#5a4326', X, Y + R * .95, Z, .008, R * .42, .008, { rz:.3 }); if (i % 3 === 0) p.face('#6fa045', [[X, Y + R * .95, Z], [X + .03, Y + R * 1.12, Z + .015], [X + .065, Y + R * .98, Z]]); } };
  const tray = (p, x) => { p.box(C.woodPale, x, .98, .42, .62, .03, .6, { rx:.32 }); for (const s of [1, -1]) p.box(C.wood, x + s * .31, 1.02, .42, .025, .1, .6, { rx:.32 }); p.box(C.wood, x, .945, .72, .64, .09, .025); };
  const lots = hues => p => hues.forEach((h, i) => { const x = -1.05 + i * .7; p.box(C.woodPale, x, .98, .42, .62, .05, .6, { rx:.32 }); p.add(new THREE.SphereGeometry(.27, 8, 4, 0, TAU, 0, PI / 2).scale(1, .5, .95), h, x, .99, .42, { rx:.32 }); });
  kind('fruit', [14], p => { [[-1.05, ['#d9472f', '#c93a2b']], [-.35, ['#eaa02e', '#f0b545']], [.35, ['#7fae3f', '#93bd4c']], [1.05, ['#8a4a86', '#734078']]].forEach(([x, c]) => { tray(p, x); heap(p, x, .42, c, .075, 16); }); });
  kind('goods', [14], p => {
    ['#3f6f9e', '#b5483c', '#d9a441', '#4e8a63', '#7d5c98', '#d8cfb8'].forEach((c, i) => { for (let j = 0; j < 2; j++) p.add(new THREE.CylinderGeometry(.075, .075, .85, 8), c, -1.2 + i * .28, 1.01 + j * .135, .42 + j * .02, { rx:PI / 2 + .1 }); });
    for (let i = 0; i < 6; i++) p.lathe(['#c9d8dc', '#d7a86a'][i % 2], [[.09, 0], [.13, .09], [.1, .2], [.05, .24], [.065, .29]], 16, .55 + (i % 3) * .3, .935, .25 + (i / 3 | 0) * .34);
  });
  kind('bread', [14], p => {
    for (let i = 0; i < 9; i++) p.add(new THREE.SphereGeometry(.13, 7, 5).scale(1.5, .62, .85), i % 2 ? '#c98a45' : '#b87637', -1.15 + (i % 3) * .34, 1.0 + (i / 3 | 0) * .02, .16 + (i / 3 | 0) * .26, { ry:i });
    for (const x of [.15, .72, 1.2]) { p.lathe('#a9834f', [[.17, 0], [.23, .16], [.21, .17], [.1, .1]], 18, x, .935, .45); for (let i = 0; i < 6; i++) p.add(new THREE.SphereGeometry(.07, 10, 8), x > 1 ? '#f1e4c8' : x > .5 ? '#d9b35c' : '#c98a45', x + .09 * sin(i * 1.05), 1.07, .45 + .09 * cos(i * 1.05)); }
  });
  // ---- 手推車
  const sackAt = (p, x, y, z, r, hex = C.linen) => {
    const prof = [[.02, 0], [.72, .01], [.96, .14], [1.02, .36], [.98, .62], [.84, .88], [.60, 1.08], [.34, 1.21], [.20, 1.29], [.19, 1.34], [.30, 1.44], [.37, 1.55], [.30, 1.56], [.05, 1.40]], g = new THREE.LatheGeometry(prof.map(q => new THREE.Vector2(q[0] * r, q[1] * r)), 22), o = g.attributes.position;
    for (let i = 0; i < o.count; i++) { const a = atan2(o.getX(i), o.getZ(i)), h = o.getY(i) / r, k = 1 + .045 * sin(a * 3 + x * 9) + (h > .7 ? .075 * sin(a * 9) * Math.min(1, (h - .7) * 3) : .02 * sin(a * 7 + h * 6)); o.setX(i, o.getX(i) * k); o.setZ(i, o.getZ(i) * k * .92); }
    g.computeVertexNormals(); p.add(g, hex, x, y, z); p.add(new THREE.TorusGeometry(r * .205, r * .035, 5, 14), '#8a6d3f', x, y + r * 1.315, z, { rx:PI / 2 });
  };
  const CARGO = [[-.22, .77, -.45, .28, C.linen], [.23, .77, -.38, .26, '#c6b48c'], [-.02, .77, .16, .29, C.linen], [.02, 1.10, -.36, .24, '#c6b48c']];
  kind('cart', [18, 220], p => {
    for (const s of [1, -1]) {
      const x = s * .62;
      p.add(new THREE.TorusGeometry(.455, .032, 6, 28).scale(1, 1, 1.5), C.woodDark, x, .5, 0, { ry:PI / 2 }); p.add(new THREE.CylinderGeometry(.494, .494, .06, 28, 1, true), C.ironDark, x, .5, 0, { rz:PI / 2 }); p.add(new THREE.CylinderGeometry(.085, .085, .17, 14), C.woodDark, x, .5, 0, { rz:PI / 2 }); p.add(new THREE.CylinderGeometry(.045, .045, .21, 12), C.ironDark, x, .5, 0, { rz:PI / 2 });
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p.box(C.wood, x, .5 + .25 * sin(a), .25 * cos(a), .03, .4, .04, { rx:PI / 2 - a }); }
      p.box(C.wood, s * .46, .66, 1.35, .06, .07, 1.5, { rx:-.06 }); p.box(C.woodPale, s * .5, .92, 0, .04, .3, 1.7); p.box(C.woodDark, s * .5, .9, .85, .06, .42, .06); p.box(C.woodDark, s * .5, .9, -.85, .06, .42, .06);
    }
    p.box(C.ironDark, 0, .5, 0, 1.2, .05, .05); p.box(C.woodDark, 0, .32, .8, .06, .64, .06);
    for (let i = 0; i < 5; i++) p.box(i % 2 ? C.wood : C.woodPale, -.39 + i * .195, .74, 0, .185, .05, 1.7);
    p.box(C.woodPale, 0, .92, -.84, 1, .28, .04);
    CARGO.forEach(q => sackAt(p, ...q));
  }, p => { p.box(C.woodPale, 0, .86, 0, 1.04, .36, 1.75); for (const s of [1, -1]) { p.add(new THREE.CylinderGeometry(.48, .48, .06, 14), C.woodDark, s * .62, .5, 0, { rz:PI / 2 }); p.box(C.wood, s * .46, .66, 1.35, .06, .07, 1.5); } for (const [x, y, z, r, hex] of CARGO) p.add(new THREE.SphereGeometry(r, 9, 6).scale(1, .75, .95), hex, x, y + r * .7, z); });
  // ---- 木箱、木桶
  // 木箱：每面三至四塊有縫的板、四邊框、斜撐和釘。open 為沒有蓋、裝了貨的箱
  const crate = (p, x, y, z, s, turn, open = null) => {
    const at = (u, v) => [x + u * cos(turn) + v * sin(turn), z - u * sin(turn) + v * cos(turn)], piece = (hex, u, h, v, w, t, d, more = {}) => { const [a, b] = at(u, v); p.slab(hex, a, y + h, b, w, t, d, Math.min(w, t, d) * .22, { ry:turn, ...more }); };
    const tones = [C.wood, '#9c7450', C.woodPale, C.wood, '#9c7450']; p.box(C.woodDark, x, y + s * .47, z, s * .88, s * .86, s * .88, { ry:turn });
    for (const e of [1, -1]) for (const side of [0, 1]) {
      const put = (hex, u, h, w, t, d, out, more) => side ? piece(hex, e * (s * .455 + out), h, u, d, t, w, more) : piece(hex, u, h, e * (s * .455 + out), w, t, d, more);
      for (let i = 0; i < 4; i++) put(tones[(i * 2 + side + (e > 0 ? 1 : 0)) % 5], 0, s * (.14 + i * .235), s * .90, s * .215, s * .035, (i * 7 % 3) * .003);
      for (const k of [1, -1]) put(C.woodDark, k * s * .43, s * .49, s * .13, s * .96, s * .055, .022); for (const h of [.055, .925]) put('#9c7450', 0, s * h, s * .76, s * .10, s * .05, .022);
      for (const k of [1, -1]) for (const h of [.10, .88]) { const [a, b] = side ? at(e * (s * .455 + .022 + s * .03), k * s * .43) : at(k * s * .43, e * (s * .455 + .022 + s * .03)); p.box(C.ironDark, a, y + s * h, b, .018, .018, .018, { ry:turn }); }
    }
    if (open) for (let i = 0; i < 12; i++) { const [a, b] = at((-.28 + (i % 4) * .19) * s, (-.26 + (i / 4 | 0) * .26) * s); p.add(new THREE.SphereGeometry(s * .115, 8, 6), open[i % open.length], a, y + s * (.92 + .03 * sin(i * 5)), b); }
    else for (let i = 0; i < 4; i++) piece(tones[(i * 3) % 5], (-.36 + i * .24) * s, s * .955, 0, s * .225, s * .055, s * .97);
  };
  // 木桶：十六塊弧板、四道鐵箍和凹入的蓋
  const barrel = (p, x, z, r, h) => {
    const n = 16, prof = [[.80, 0], [.90, .16], [.98, .36], [1, .5], [.98, .64], [.90, .84], [.80, 1]];
    for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, hue = [C.wood, '#9c7450', C.wood, '#7d5a3c'][(i * 5) % 4], at = (t, k, q) => [x + sin(t) * r * k * q, k && 0, z + cos(t) * r * k * q];
      const g = new THREE.PlaneGeometry(1, 1, 3, 6), o = g.attributes.position; for (let k = 0; k < o.count; k++) { const u = o.getX(k) + .5, v = Math.round((o.getY(k) + .5) * 6), t = a + (b - a) * u, q = r * prof[v][0] * (u < .01 || u > .99 ? .972 : 1); o.setXYZ(k, sin(t) * q, prof[v][1] * h, cos(t) * q); } g.computeVertexNormals(); p.add(g, hue, x, 0, z, { mat:1 }); }
    for (const [y, q] of [[.06, .845], [.27, .955], [.70, .965], [.92, .865]]) p.lathe(C.ironDark, [[r * q, 0], [r * q + .012, .004], [r * q + .012, h * .052], [r * q, h * .056]], 24, x, h * y, z);
    p.lathe(C.woodDark, [[r * .80, h], [r * .73, h], [r * .73, h - .045]], 20, x, 0, z); p.add(new THREE.CircleGeometry(r * .74, 20), C.wood, x, h - .045, z, { rx:-PI / 2 }); for (let i = -1; i <= 1; i++) p.box(C.woodDark, x + i * r * .36, h - .043, z, .008, .006, r * 1.3); p.box('#9c7450', x, h - .03, z, r * 1.38, .02, r * .24);
  };
  const keg = (p, x, z, r, h, n) => { p.lathe(C.wood, [[r * .8, 0], [r * .97, h * .33], [r * .97, h * .67], [r * .8, h], [0, h - .02]], n, x, 0, z); for (const y of [.24, .70]) p.lathe(C.ironDark, [[r * .955, 0], [r * .97, h * .06]], n, x, h * y, z); };
  const caseMid = (p, x, y, z, s, turn) => { p.box(C.wood, x, y + s / 2, z, s * .94, s * .94, s * .94, { ry:turn }); for (const e of [1, -1]) for (const [u, v, w, d] of [[e * .47, 0, .05, 1], [0, e * .47, 1, .05]]) for (const h of [.09, .91]) p.box('#9c7450', x + (u * cos(turn) + v * sin(turn)) * s, y + s * h, z + (v * cos(turn) - u * sin(turn)) * s, w * s, s * .14, d * s, { ry:turn }); };
  const APPLES = ['#c23b2c', '#d8622f', '#b93428'], CABBAGE = ['#8fae58', '#a3bf6c', '#7d9d4a'];
  // 每種雜物三款，佔地相同，按位置輪流使用
  kind('crates', [16, 48, 200], p => { crate(p, -.42, 0, 0, .72, .12); crate(p, .42, 0, -.06, .62, -.22, APPLES); crate(p, -.3, .72, .02, .5, .5); barrel(p, .3, .66, .28, .78); }, p => { caseMid(p, -.42, 0, 0, .72, .12); caseMid(p, .42, 0, -.06, .62, -.22); caseMid(p, -.3, .72, .02, .5, .5); keg(p, .3, .66, .28, .78, 12); p.box('#c23b2c', .42, .63, -.06, .46, .05, .46, { ry:-.22 }); }, p => { p.box(C.wood, -.42, .36, 0, .74, .72, .74, { ry:.12 }); p.box(C.woodPale, .42, .31, -.06, .64, .62, .64, { ry:-.22 }); p.box(C.wood, -.3, .97, .02, .52, .5, .52, { ry:.5 }); keg(p, .3, .66, .28, .78, 7); });
  kind('crates1', [16, 48, 200], p => { crate(p, .36, 0, 0, .74, -.10, CABBAGE); crate(p, -.44, 0, .04, .56, .28); sackAt(p, -.42, .56, .02, .26); sackAt(p, -.12, 0, .62, .27, '#c6b48c'); sackAt(p, .42, 0, .66, .24); }, p => { caseMid(p, .36, 0, 0, .74, -.10); caseMid(p, -.44, 0, .04, .56, .28); p.box('#8fae58', .36, .74, 0, .56, .07, .56, { ry:-.1 }); for (const [x, y, z] of [[-.42, .56, .02], [-.12, 0, .62], [.42, 0, .66]]) p.add(new THREE.SphereGeometry(.25, 8, 6).scale(1, .85, 1), C.linen, x, y + .20, z); }, p => { p.box(C.wood, .36, .37, 0, .74, .74, .74, { ry:-.1 }); p.box(C.woodPale, -.44, .28, .04, .56, .56, .56, { ry:.28 }); for (const [x, y, z] of [[-.42, .56, .02], [-.12, 0, .62], [.42, 0, .66]]) p.add(new THREE.OctahedronGeometry(.26), C.linen, x, y + .2, z); });
  kind('barrels', [16, 48, 200], p => { barrel(p, -.36, 0, .32, .92); barrel(p, .36, .1, .3, .86); sackAt(p, .05, 0, .66, .26); }, p => { keg(p, -.36, 0, .32, .92, 14); keg(p, .36, .1, .3, .86, 14); p.add(new THREE.SphereGeometry(.26, 8, 6).scale(1, .9, .9), C.linen, .05, .22, .68); }, p => { keg(p, -.36, 0, .32, .92, 8); keg(p, .36, .1, .3, .86, 8); p.add(new THREE.OctahedronGeometry(.3), C.linen, .05, .24, .68); });
  kind('barrels1', [16, 48, 200], p => { barrel(p, .34, 0, .33, .94); barrel(p, -.30, .30, .25, .62); crate(p, -.34, 0, -.18, .46, .3, APPLES); p.lathe('#a9834f', [[.13, 0], [.20, .13], [.19, .15], [.10, .10]], 14, .18, 0, .58); for (let i = 0; i < 7; i++) p.add(new THREE.SphereGeometry(.055, 7, 5), '#d9a441', .18 + .09 * sin(i * .9), .15 + (i === 6 ? .05 : 0), .58 + .09 * cos(i * .9)); }, p => { keg(p, .34, 0, .33, .94, 14); keg(p, -.30, .30, .25, .62, 12); caseMid(p, -.34, 0, -.18, .46, .3); }, p => { keg(p, .34, 0, .33, .94, 8); keg(p, -.30, .30, .25, .62, 7); p.box(C.wood, -.34, .23, -.18, .46, .46, .46, { ry:.3 }); });
  // ---- 花。每段 2 公尺，鋪在草地邊
  const petals = [['#f7f3ea', '#f4d35e'], ['#e86a8a', '#f7b7c8'], ['#f2c335', '#ee8a3a'], ['#8f79d6', '#d9d0f5']];
  petals.forEach((tones, k) => kind('flower' + k, [11, 46, 340], p => {
    for (let i = 0; i < 74; i++) { const x = spread(-1, 1), z = spread(-.16, .16), a = spread(0, TAU), h = spread(.1, .22), w = spread(.014, .028), dx = cos(a) * w, dz = sin(a) * w, ox = -sin(a) * h * .45, oz = cos(a) * h * .45; p.face(i % 3 ? C.leaf : C.leafDark, [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + ox, h, z + oz]], { up:true, sway:(X, Y) => Y * .12 }); }
    for (let i = 0; i < 24; i++) {
      const x = spread(-.97, .97), z = spread(-.14, .14), y = spread(.17, .32), r = spread(.035, .058), a = spread(0, 1.2), lean = spread(-.3, .3);
      const ring = Array.from({ length:5 }, (_, j) => [x + r * cos(a + j * 1.257), y + lean * r * cos(j * 1.257) + (j % 2 ? .012 : 0), z + r * sin(a + j * 1.257)]).reverse();
      p.face(tones[random() < .68 ? 0 : 1], ring, { up:true, sway:y * .12 });
    }
  }, ...[[3, 5], [2, 3]].map(([round, dabs]) => p => { p.add(new THREE.CylinderGeometry(.16, .16, 2, round, 1, true, 0, PI).rotateZ(PI / 2).scale(1, .75, 1), '#6fa94a', 0, 0, 0, { up:true, sway:.002 }); for (let i = 0; i < dabs; i++) { const x = (i + .5) / dabs * 2 - 1; p.face(tones[i % 3 === 2 ? 1 : 0], [[x - .15, .13, -.09], [x - .1, .13, .1], [x + .15, .13, .08], [x + .1, .13, -.11]], { up:true, sway:.002 }); } })));
  // 草葉，只在鏡頭附近出現
  kind('tuft', [11], p => { for (let i = 0; i < 44; i++) { const x = spread(-.7, .7), z = spread(-.7, .7), a = spread(0, TAU), h = spread(.05, .13), w = spread(.008, .014), dx = cos(a) * w, dz = sin(a) * w; p.face(['#6fae48', '#83bf57', '#5d9a3f'][i % 3], [[x - dx, 0, z - dz], [x + dx, 0, z + dz], [x - sin(a) * h * .5, h, z + cos(a) * h * .5]], { up:true, sway:(X, Y) => Y * .14 }); } });
  // 排水口鐵柵
  kind('grate', [36], p => { for (const s of [1, -1]) { p.box(C.ironDark, s * .15, 0, 0, .03, .03, .7); p.box(C.ironDark, 0, 0, s * .335, .3, .03, .03); } for (let i = 0; i < 7; i++) p.box(C.iron, 0, 0, -.25 + i * .083, .28, .026, .03); });
  // 大花盆，三款：陶甕、方木箱、石瓶。原來的造型用了 260 個亂數，照樣取走，其後的佈置才不會改變
  for (let i = 0; i < 260; i++) random();
  const own = randomizer(7741), between = (a, b) => a + (b - a) * own();
  // 一朵花：花瓣面向外上方（a 為方向，lean 為傾斜），平視也看得見
  const petal = (p, hue, x, y, z, R, a, lean, sides = 10, heart = true) => {
    const ca = cos(a), sa = sin(a), cl = cos(lean), sl = sin(lean), at = (r, t, d) => { const u = r * cos(t), v = r * sin(t); return [x + u * -sa + v * -ca * cl + ca * sl * d, y + v * sl + cl * d, z + u * ca + v * -sa * cl + sa * sl * d]; };
    p.face(hue, Array.from({ length:sides }, (_, j) => at(R * (sides > 6 && j % 2 ? .62 : 1), j / sides * TAU, 0)), { up:true, sway:.03 });
    if (heart) p.face('#f7d777', Array.from({ length:5 }, (_, j) => at(R * .28, j / 5 * TAU, .008)), { up:true, sway:.03 });
  };
  // 花叢：圓頂的葉、三層花。top 為泥面高度
  const bloom = (p, r, top, high, n, hues, leaves = n * 2) => {
    p.add(new THREE.SphereGeometry(r * .86, 12, 6, 0, TAU, 0, PI / 2).scale(1, high / r * .78, 1), '#3f6f2c', 0, top, 0, { sway:(X, Y) => (Y - top) * .05 });
    for (let i = 0; i < leaves; i++) { const a = i * 2.399, k = Math.sqrt((i + .5) / leaves), q = r * k, y = top + high * Math.sqrt(1 - k * k * .92) * .86, l = between(.07, .12), w = .035, b = a + between(-.6, .6), x = q * cos(a), z = q * sin(a); p.face(['#5f9a3c', '#4c8433', '#79b04c'][i % 3], [[x - w * sin(b), y, z + w * cos(b)], [x + l * .5 * cos(b), y + .035, z + l * .5 * sin(b)], [x + w * sin(b), y, z - w * cos(b)], [x + l * cos(b), y - .015, z + l * sin(b)]].slice(0, 3).concat([[x - w * .2, y - .02, z]]), { up:true, sway:(X, Y) => (Y - top) * .08 }); }
    for (let i = 0; i < n; i++) { const a = i * 2.399 + .7, k = Math.sqrt((i + .5) / n) * .95, q = r * k, y = top + high * Math.sqrt(1 - k * k * .9) * .90 + between(.01, .05), R = between(.040, .060), x = q * cos(a), z = q * sin(a); petal(p, hues[i % hues.length], x + .02 * cos(a), y + .01, z + .02 * sin(a), R, a, .25 + k * .85); }
  };
  const urn = (p, sides) => { p.lathe('#c0704a', [[.20, 0], [.215, .02], [.19, .05], [.235, .16], [.30, .32], [.335, .44], [.33, .50], [.355, .52], [.375, .55], [.375, .60], [.35, .625], [.315, .60], [.30, .54], [0, .54]], sides, 0, 0, 0, { mat:2 }); };
  const HUES = [['#e2574c', '#f0887a', '#f7e6da'], ['#f0b83f', '#f7dc7c', '#ee8a3a'], ['#8f79d6', '#c3b5ee', '#f3eefc']];
  const round = hues => p => { p.lathe(C.leaf, [[.33, .56], [.30, .74], [.17, .92], [0, .97]], 8); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .28 * Math.sqrt(i / 9), y = .99 - r * r * 2.6; petal(p, hues[i % 3], r * 1.15 * cos(a), y + .02, r * 1.15 * sin(a), .085, a, .3 + r * 2.6, 5, false); } };
  kind('pot', [14, 60, 200], p => { urn(p, 28); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; p.add(new THREE.SphereGeometry(.020, 5, 4), '#d38a62', .332 * sin(a), .455, .332 * cos(a)); } bloom(p, .36, .58, .34, 26, HUES[0]); }, p => { urn(p, 10); round(HUES[0])(p); }, p => { p.lathe('#c0704a', [[.2, 0], [.36, .58]], 6); p.lathe(C.leaf, [[.36, .6], [.3, .85], [0, .95]], 6); });
  kind('pot1', [14, 60, 200], p => { for (const e of [1, -1]) for (const q of [0, 1]) for (let i = 0; i < 3; i++) p.slab([C.wood, '#9c7450', C.woodPale][(i + q) % 3], q ? e * .31 : 0, .13 + i * .165, q ? 0 : e * .31, q ? .035 : .62, .155, q ? .62 : .035, .008); for (const a of [1, -1]) for (const b of [1, -1]) { p.slab(C.woodDark, a * .315, .30, b * .315, .075, .62, .075, .012); p.add(new THREE.SphereGeometry(.036, 8, 6), C.woodDark, a * .315, .645, b * .315); } p.box('#4a3524', 0, .52, 0, .58, .02, .58); bloom(p, .36, .53, .40, 26, HUES[1]); }, p => { p.box(C.wood, 0, .28, 0, .64, .56, .64); for (const a of [1, -1]) for (const b of [1, -1]) p.box(C.woodDark, a * .31, .30, b * .31, .08, .62, .08); round(HUES[1])(p); }, p => { p.box(C.wood, 0, .28, 0, .66, .56, .66); p.lathe(C.leaf, [[.36, .56], [.3, .85], [0, .95]], 6); });
  const vase = [[.27, 0], [.27, .06], [.20, .09], [.13, .15], [.12, .20], [.18, .25], [.30, .34], [.37, .46], [.385, .54], [.41, .56], [.41, .60], [.36, .61], [.34, .56], [0, .55]];
  kind('pot2', [14, 60, 200], p => { p.lathe(C.stone, vase, 28); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; p.add(new THREE.SphereGeometry(.045, 6, 5).scale(.7, 1.6, .5), C.stone, .300 * sin(a), .385, .300 * cos(a), { rx:0 }); } bloom(p, .38, .57, .30, 28, HUES[2]); }, p => { p.lathe(C.stone, vase.filter((_, i) => i % 2 === 0), 10); round(HUES[2])(p); }, p => { p.lathe(C.stone, [[.22, 0], [.14, .18], [.38, .58]], 6); p.lathe(C.leaf, [[.36, .6], [.3, .85], [0, .95]], 6); });

  // ---- 廣場設施：石砌花壇（有樹、無樹）、佈告欄、高旗桿
  const RIM = [[1.26, 0], [1.34, .03], [1.34, .13], [1.22, .17], [1.19, .22], [1.19, .46], [1.24, .50], [1.36, .53], [1.38, .57], [1.38, .63], [1.35, .66], [1.10, .66], [1.07, .62], [1.07, .54]];
  const basin = (p, sides) => {
    p.lathe(C.stone, RIM, sides, 0, 0, 0, { mat:2 }); p.add(new THREE.CircleGeometry(1.1, sides), '#4a3524', 0, .55, 0, { rx:-PI / 2 });
    if (sides < 30) return;
    // 石塊接縫、壁柱和圓飾
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; p.slab(C.stoneDark, 1.205 * sin(a), .34, 1.205 * cos(a), .13, .30, .05, .012, { ry:a }); const b = a + PI / 12; p.add(new THREE.TorusGeometry(.075, .014, 6, 16), C.stoneDark, 1.197 * sin(b), .34, 1.197 * cos(b), { ry:b }); p.add(new THREE.SphereGeometry(.03, 8, 6), C.stoneDark, 1.20 * sin(b), .34, 1.20 * cos(b)); p.box('#8d8168', 1.366 * sin(a), .60, 1.366 * cos(a), .008, .10, .04, { ry:a }); }
  };
  // 壇中的樹由 garden-trees.js 種植，和公園的橡樹同一批繪製。原來的樹冠用了這麼多亂數，照樣取走，其後的佈置才不會改變
  const spend = n => { for (let i = 0; i < n; i++) own(); };
  const bed = (p, hues, n) => { for (let i = 0; i < n; i++) { const a = i * 2.399, q = .30 + .72 * Math.sqrt((i + .5) / n), x = q * cos(a), z = q * sin(a), y = .60 + between(.05, .16), R = between(.05, .075); if (i % 2) for (let k = 0; k < 3; k++) { const b = a + k * 2.1; p.face(k % 2 ? '#5f9a3c' : '#4c8433', [[x - .03 * sin(b), .56, z + .03 * cos(b)], [x + .13 * cos(b), .72, z + .13 * sin(b)], [x + .03 * sin(b), .56, z - .03 * cos(b)]], { up:true, sway:.02 }); }
    petal(p, hues[i % 3], x, y + .05, z, R * 1.15, a, .35 + q * .5); } };
  const bedFar = (p, hues) => { p.lathe('#4c8433', [[1.06, .58], [.9, .68], [0, .72]], 10); for (let i = 0; i < 12; i++) { const a = i * 2.4, q = .3 + .65 * Math.sqrt(i / 12), x = q * cos(a), z = q * sin(a); petal(p, hues[i % 3], x, .76, z, .12, a, .35 + q * .5, 5, false); } };
  kind('grove', [17, 60, 420], p => { basin(p, 40); spend(5200); bed(p, HUES[0], 84); }, p => { basin(p, 16); spend(920); bedFar(p, HUES[0]); }, p => { p.lathe(C.stone, [[1.3, 0], [1.2, .2], [1.36, .62], [1, .62]], 9); p.lathe('#4c8433', [[1.06, .6], [0, .75]], 7); });
  // 無樹的花壇：中央疊起一座小石盆
  const tier = (p, n) => { p.lathe(C.stone, [[.30, .55], [.30, .66], [.17, .74], [.13, .92], [.18, 1.02], [.40, 1.14], [.56, 1.28], [.60, 1.33], [.60, 1.38], [.54, 1.40], [.50, 1.34], [0, 1.32]], n, 0, 0, 0, { mat:2 }); };
  kind('flowerbed', [17, 60, 420], p => { basin(p, 40); tier(p, 32); bed(p, HUES[1], 110); bloom(p, .56, 1.34, .42, 64, HUES[2], 120); }, p => { basin(p, 16); tier(p, 12); bedFar(p, HUES[1]); p.lathe('#4c8433', [[.56, 1.36], [.5, 1.58], [.26, 1.76], [0, 1.8]], 10); for (let i = 0; i < 10; i++) { const a = i * 2.4, q = .46 * Math.sqrt(i / 10), y = 1.82 - q * q * .9; petal(p, HUES[2][i % 3], q * 1.1 * cos(a), y + .02, q * 1.1 * sin(a), .10, a, .3 + q * 1.6, 5, false); } }, p => { p.lathe(C.stone, [[1.3, 0], [1.2, .2], [1.36, .62], [1, .62]], 9); p.lathe(HUES[1][0], [[1.06, .6], [0, .75]], 7); p.lathe(C.stone, [[.2, .6], [.16, 1], [.6, 1.38]], 6); p.lathe('#6f9d58', [[.56, 1.36], [.4, 1.7], [0, 1.8]], 6); });
  // 佈告欄：雙柱、小屋頂、釘著的紙。正面向 z 正向
  const PAPERS = [[-.82, 1.72, .34, .44, -.03], [-.40, 1.62, .30, .40, .05], [-.02, 1.76, .36, .30, -.02], [.42, 1.66, .32, .46, .03], [.84, 1.74, .30, .36, -.06], [-.72, 1.22, .40, .32, .04], [-.20, 1.20, .34, .42, -.04], [.26, 1.18, .30, .34, .06], [.74, 1.22, .38, .40, .02]];
  kind('notice', [18, 200], p => {
    for (const s of [1, -1]) { p.slab(C.stone, s * 1.22, .13, 0, .36, .26, .36, .03); p.slab(C.woodDark, s * 1.22, 1.30, 0, .13, 2.30, .13, .018); p.slab(C.wood, s * 1.0, 2.22, 0, .50, .07, .07, .012, { rz:s * .8 }); }
    for (let i = 0; i < 7; i++) p.slab([C.woodPale, '#9c7450', C.wood][i % 3], 0, .98 + i * .165, -.02 + (i * 3 % 2) * .004, 2.32, .158, .035, .008);
    for (const y of [.86, 2.10]) p.slab(C.woodDark, 0, y, .01, 2.46, .10, .10, .014);
    for (const s of [1, -1]) { for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) p.slab(['#a65138', '#b8604a', '#96452f'][(i * 5 + j * 2) % 3], -1.45 + i * .264, 2.70 - j * .115, s * (.09 + j * .185), .256, .03, .24, .008, { rx:s * .56 }); p.slab(C.woodDark, 0, 2.38, s * .46, 3.1, .06, .05, .01); }
    p.slab('#a65138', 0, 2.79, 0, 3.22, .07, .13, .02); for (const s of [1, -1]) p.face(C.wood, [[s * 1.34, 2.36, -.44], [s * 1.34, 2.36, .44], [s * 1.34, 2.72, 0]]);
    PAPERS.forEach(([x, y, w, h, r], i) => { const c = cos(r), q = sin(r), at = (u, v, d) => [x + u * c - v * q, y + u * q + v * c, .022 + d], hue = ['#f3e8cb', '#eadcb8', '#f7f0dc'][i % 3]; p.face(hue, [at(-w / 2, h / 2, .002), at(-w / 2, -h / 2, .022), at(w / 2, -h / 2, .014), at(w / 2, h / 2, .002)]); p.box('#b5382f', x - q * h * .42, y + h * .42 * c, .032, .028, .028, .02);
      for (let k = 0; k < 5; k++) { const v = h * (.24 - k * .13), a = w * (k ? .38 : .26), e = k === 4 ? w * .05 : a, z = .010 + (h / 2 - v) / h * .016; p.face(k ? '#7b6a55' : '#8c2f27', [at(-a, v + (k ? .006 : .012), z), at(-a, v - (k ? .006 : .012), z), at(e, v - (k ? .006 : .012), z), at(e, v + (k ? .006 : .012), z)]); } });
    p.box(C.iron, -1.22, 2.0, .16, .03, .03, .26); p.lathe(C.glass, [[.05, 1.70], [.08, 1.90]], 6, -1.22, 0, .28, { glow:1 }); p.lathe(C.ironDark, [[.10, 1.90], [0, 2.0]], 6, -1.22, 0, .28); p.lathe(C.ironDark, [[.07, 1.66], [.07, 1.70], [0, 1.70]], 6, -1.22, 0, .28);
  }, p => { for (const s of [1, -1]) p.box(C.woodDark, s * 1.22, 1.25, 0, .14, 2.4, .13); p.box(C.wood, 0, 1.48, -.01, 2.34, 1.2, .05); for (const y of [.86, 2.1]) p.box(C.woodDark, 0, y, .01, 2.46, .1, .1); for (const s of [1, -1]) p.box('#a65138', 0, 2.57, s * .27, 3.2, .05, .66, { rx:s * .56 }); for (const [x, y, w, h] of PAPERS) p.face('#f3e8cb', [[x - w / 2, y + h / 2, .03], [x - w / 2, y - h / 2, .03], [x + w / 2, y - h / 2, .03], [x + w / 2, y + h / 2, .03]]); });
  // 高旗桿 7.4 公尺，長旗另作一件上色
  const streamer = (x, y) => Math.max(0, 6.55 - y) * .06;
  kind('mast', [22, 420], p => {
    p.lathe(C.stone, [[.62, 0], [.62, .12], [.50, .16], [.46, .22], [.42, .62], [.48, .68], [.48, .78], [.30, .84], [.16, .92], [0, .92]], 8, 0, 0, 0, { mat:2 });
    p.lathe('#6b4a30', [[.085, .85], [.075, 3.5], [.055, 7.0], [0, 7.0]], 14, 0, 0, 0, { mat:1 }); for (const y of [.94, 2.6, 4.6, 6.44, 6.92]) p.lathe(C.brass, [[.07, 0], [.105, .02], [.105, .07], [.07, .09]], 14, 0, y);
    p.add(new THREE.SphereGeometry(.10, 14, 10), C.brass, 0, 7.12, 0); p.lathe(C.brass, [[.05, 7.18], [.075, 7.28], [0, 7.62]], 8); p.add(new THREE.CylinderGeometry(.03, .03, 1.5, 8), C.woodDark, 0, 6.62, .09, { rz:PI / 2, mat:1 }); for (const s of [1, -1]) p.add(new THREE.SphereGeometry(.055, 10, 8), C.brass, s * .78, 6.62, .09);
    for (const s of [1, -1]) p.add(new THREE.CylinderGeometry(.008, .008, .85, 4), '#cdb98a', s * .36, 6.80, .045, { rz:s * 1.09 });
  }, p => { p.lathe(C.stone, [[.6, 0], [.44, .2], [.48, .78], [0, .92]], 6); p.lathe('#6b4a30', [[.08, .85], [.055, 7.0]], 5); p.lathe(C.brass, [[.05, 7], [.11, 7.12], [0, 7.6]], 5); p.box(C.woodDark, 0, 6.62, .09, 1.5, .06, .06); });
  const drape = (nx, ny) => p => {
    const X = i => -.62 + 1.24 * i / nx, at = (i, j, d = 0) => { const u = i / nx, v = j / ny, e = Math.abs(u * 2 - 1); return [X(i), 6.60 - v * (3.5 - .55 * e), .10 + d + .055 * v * sin(u * 11 + v * 3) + .05 * sin(v * 5)]; };
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) p.face(nx > 4 && (i === 0 || i === nx - 1 || j === ny - 1) ? '#e2c47a' : nx > 4 && (i === 1 || i === nx - 2) ? '#c9c2b4' : '#ffffff', [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], { sway:streamer });
  };
  kind('streamer', [30, 420], drape(10, 14), drape(2, 3));
  // 圖案不跟旗色相乘，所以另作一件
  const crest = (nx) => p => {
    const near = nx > 4, on = (x, y, s) => { const u = (x + .62) / 1.24, e = Math.abs(u * 2 - 1), v = (6.60 - y) / (3.5 - .55 * e); return [x, y, .10 + s * .012 + (near ? .055 * v * sin(u * 11 + v * 3) + .05 * sin(v * 5) : 0) + (near ? 0 : s * .05)]; };
    for (const s of [1, -1]) for (const [y, w, h] of near ? [[5.86, .07, .20], [5.62, .17, .15], [5.42, .27, .15], [5.22, .36, .15], [5.02, .30, .14], [4.84, .20, .13], [4.64, .08, .20]] : [[5.70, .15, .34], [5.22, .36, .48], [4.80, .16, .30]]) { const n = near ? 6 : 1; for (let i = 0; i < n; i++) { const a = -w + 2 * w * i / n, b = -w + 2 * w * (i + 1) / n; p.face('#ffeebb', [on(a, y + h / 2, s), on(a, y - h / 2, s), on(b, y - h / 2, s), on(b, y + h / 2, s)], { sway:streamer }); } }
    if (near) for (const s of [1, -1]) for (const e of [1, -1]) for (let i = 0; i < 14; i++) { const y = j => 6.56 - 2.9 * j / 14; p.face('#e2c47a', [on(e * .56, y(i), s), on(e * .56, y(i + 1), s), on(e * .52, y(i + 1), s), on(e * .52, y(i), s)], { sway:streamer }); }
  };
  kind('crest', [30, 420], crest(10), crest(2));

  // ================= 佈置
  const CLOTHS = ['#b8383a', '#2f62a0', '#c98a2b', '#2f7d5b'], AWNINGS = ['#d2473b', '#3f7fc0', '#e8a531', '#4f9a56', '#c9603a', '#5a6fb5'];
  const panel = (poolN + R - 22) / 7, face = s => -s * PI / 2, goods = ['fruit', 'goods', 'bread'];
  let shop = 0;
  function stall(s, x, z) {
    const turn = face(s);
    put('stall', s * x, z, turn); put('awning', s * x, z, turn, { tint:AWNINGS[shop % 6] }); put(goods[shop++ % 3], s * x, z, turn);
    block(s * x, z, 3.1, 2.1, turn, 2.6, 0, .1); kit.addLamp(s * (x - 1.05), z, { y:1.75, radius:6.5, power:.55 });
    for (const k of [-1, 1]) taken.push({ x:s * x, z:z + k * .9, r:1.3 });
    // host 為攤主位置，guest 為顧客位置
    taken.push({ x:s * x, z, r:1.3, turn, host:[s * (x + .42), z + .3], guest:[s * (x - 1.95), z + spread(-.6, .4)] });
  }
  function bench(s, x, z) {
    put('bench', s * x, z, face(s)); block(s * x, z, 1.85, .6, face(s), .95);
    taken.push({ x:s * x, z, r:1 }, ...[-.42, .42].map(k => ({ seat:true, chance:.42, x:s * (x - .04), z:z + k, turn:face(s) })));
  }
  const FOOTING = { cart:[1.35, 1.9, 1.35, 0, 0], crates:[1.75, .85, 1.2, -.03, 0], barrels:[1.4, .8, .95, 0, .05] };
  let nth = 0; const KINDS = { crates:['crates', 'crates1'], barrels:['barrels', 'barrels1'], pot:['pot', 'pot2', 'pot1'] };
  const thing = (name, x, z, turn, r = .95) => {
    const list = KINDS[name] ?? [name], j = nth++; put(list[(j + (j / 5 | 0)) % list.length], x, z, turn, name === 'pot' ? { size:.96 + (j * 7 % 5) * .025 } : {});
    if (name === 'pot') post(x, z, .42, .95); else { const [w, d, h, dx, dz] = FOOTING[name]; block(x, z, w, d, turn, h, dx, dz); }
    taken.push({ x, z, r }); };
  function lamp(s, x, z, i, y) { put('lamp', s * x, z, s > 0 ? 0 : PI, { y }); post(s * x, z, .3, 3.9); kit.addLamp(s * x, z, { y:3.35, radius:13, power:x < 8 ? .68 : 1 }); lamps.push([s * x, z, 13]); taken.push({ x:s * x, z, r:.4 }); if (i % 2 === 0) { put('arm', s * x, z, s > 0 ? 0 : PI, { y }); put('banner', s * x, z, s > 0 ? 0 : PI, { y, tint:CLOTHS[(i / 2 + (s > 0 ? 0 : 1)) % 4 | 0] }); } }
  const grass = (x0, x1, z0, z1, y) => { const nx = Math.max(1, Math.round((x1 - x0) / 1.25)), nz = Math.round((z1 - z0) / 1.3); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) put('tuft', x0 + (i + .5) * (x1 - x0) / nx, z0 + (j + .5) * (z1 - z0) / nz, (random() * 4 | 0) * PI / 2 + spread(-.2, .2), { y }); };
  // 其他大路的路燈，款式相同，遠處提早隱去
  kinds.roadlamp = { steps:[14, 190], shapes:kinds.lamp.shapes };
  for (const road of roads) for (const [x, z] of road.lamps) { put('roadlamp', x, z, road.turn); post(x, z, .3, 3.9); kit.addLamp(x, z, { y:3.35, radius:19, power:1.2 }); lamps.push([x, z, 16]); }
  // 北段。草地之間的空位輪流放攤位、長椅和貨物。
  const north = ['bench', 'stall', 'cargo', 'bench', 'stall', 'pots'];
  for (let i = 0; i < 7; i++) for (const s of [1, -1]) {
    const z0 = -R + 16 + i * panel, z1 = z0 + panel - 4;
    lamp(s, 4.95, z0 + .75, i, .1);
    if (s > 0) grass(4.7, 8.05, z0 + .3, z1 - .3, .1);
    for (let k = 0; k < 5; k++) { put('flower' + (i + (s > 0 ? 0 : 2)) % 4, s * 4.83, z0 + 2.4 + k * 2.05, PI / 2, { y:.1 }); }
    for (const z of [z0 + .42, z1 - .42]) put('flower' + (i + (s > 0 ? 1 : 3)) % 4, s * 7, z, 0, { y:.1 });
    if (i === 6) continue;
    const mid = z1 + 2, use = north[(i + (s > 0 ? 0 : 3)) % 6];
    if (use === 'bench') { bench(s, 7.7, mid); thing('pot', s * 7.8, mid - 1.5, 0, .5); thing('pot', s * 7.8, mid + 1.5, 0, .5); }
    if (use === 'stall') stall(s, 6.7, mid);
    if (use === 'cargo') { thing('cart', s * 7.2, mid + .3, .35 * s, 1.35); thing('barrels', s * 8.1, mid - 1.3, 1.2 * s); }
    if (use === 'pots') { thing('crates', s * 7.7, mid + .9, -.4 * s); thing('pot', s * 5.4, mid - 1.3, 0, .5); thing('pot', s * 7.8, mid - 1.4, 0, .5); }
    put('grate', s * 4.1, mid, 0, { y:.025 });
  }
  // 負 x 側的草叢由對稱位置補上
  for (const t of items.filter(t => t.kind === 'tuft')) items.push({ ...t, x:-t.x, turn:t.turn + 1 });
  // 南段。路燈在鋪面邊緣，攤位背向綠籬。
  // 綠籬的缺口。最後一個對着麵包店的正門（fine.js）
  const paths = [-209.1, -173.1, -137.1, -107.4];
  for (const s of [1, -1]) {
    for (let i = 0; i < 8; i++) lamp(s, 10.02, -230.1 + i * 18, i, .02);
    const shops = s > 0 ? [-236, -217.5, -190, -163, -153.6, -118] : [-225.5, -198.5, -182, -146, -126, -113];
    const seats = s > 0 ? [-224, -200, -181, -144.5, -127.5, -112] : [-235, -216.5, -189.5, -164, -154.5, -117.5];
    for (const z of shops) { stall(s, 8.9, z); if (random() < .75) thing(random() < .5 ? 'crates' : 'barrels', s * 9.2, z + 2.55, spread(-.5, .5) + (s > 0 ? PI / 2 : -PI / 2)); }
    for (const z of seats) { bench(s, 9.72, z); thing('pot', s * 9.75, z + 1.5, 0, .5); }
    thing('cart', s * 9, s > 0 ? -205 : -142, .3 * s, 1.35); thing('cart', s * 9.1, s > 0 ? -131.8 : -169.5, PI - .4 * s, 1.35);
    for (let z = poolS + 1.4; z < -97; z += 2.02) if (paths.every(p => Math.abs(p - z) > 2.6)) put('flower' + (((z + 246) / 14 | 0) + (s > 0 ? 0 : 2)) % 4, s * 11.12, z, PI / 2, { y:.1 });
    for (let k = 0; k <= paths.length; k++) { const a = k ? paths[k - 1] + 1.7 : poolS + .4, b = k < paths.length ? paths[k] - 1.7 : -96.4; for (const t of [[12.35, 15.45]]) { const from = items.length; grass(t[0], t[1], a, b, .1); if (s < 0) for (let i = from; i < items.length; i++) items[i].x *= -1; } }
    for (let i = 0; i < 9; i++) put('grate', s * 10.4, -238 + i * 17, 0, { y:.025 });
  }

  // 廣場。各組在步行圈之間（半徑 23、34、45、55、63），中央大路左右 9 公尺留空。用另一組亂數。
  {
    const COLOURS = ['#a33238', '#2c5593', '#a33238', '#2f6f58'];
    const seat = (x, z, turn) => { put('bench', x, z, turn); block(x, z, 1.85, .6, turn, .95); taken.push({ x, z, r:1 }, ...[-.42, .42].map(k => ({ seat:true, chance:.55, x:x + k * cos(turn) + .04 * sin(turn), z:z - k * sin(turn) + .04 * cos(turn), turn }))); };
    const cluster = (x, z, i) => {
      const a = atan2(x, z), tx = cos(a), tz = -sin(a), tree = i % 2 === 0; put(tree ? 'grove' : 'flowerbed', x, z, a + i * .7, { size:tree ? between(.96, 1.08) : 1 }); post(x, z, 1.36, tree ? 3 : 1.6); taken.push({ x, z, r:1.5 });
      // 長椅在花壇左右和內側，椅背向花壇
      const list = i % 3 === 0 ? [PI / 2, -PI / 2] : i % 3 === 1 ? [PI / 2, PI] : [-PI / 2, PI]; for (const d of list) seat(x + 2.0 * sin(a + d), z + 2.0 * cos(a + d), a + d);
      for (const d of [PI / 4 * 3, -PI / 4 * 3]) { const px = x + 2.05 * sin(a + d), pz = z + 2.05 * cos(a + d); put(['pot', 'pot2', 'pot1'][i % 3], px, pz, a); post(px, pz, .42, .95); taken.push({ x:px, z:pz, r:.5 }); }
      // 花壇旁聚着一群人
      const s = i % 2 ? 1 : -1, far = between(5.0, 5.8); taken.push({ x:x + tx * s * far, z:z + tz * s * far, r:0, crowd:3 + i % 3 }); if (i % 3 === 0) taken.push({ x:x - tx * s * 5.2, z:z - tz * s * 5.2, r:0, crowd:2 + i % 2 });
    };
    let i = 0; for (const n of [-1, 1]) for (const s of [1, -1]) { for (const [x, z] of [[20.3, 19.7], [19.2, 34.5], [21.2, 45.4], [48.6, 12]]) cluster(s * x, n * z, i++);
      [[12, 57.8], [12, 48.5], [12, 37.6], [12, 25.8]].forEach(([x, z], k) => { const turn = n < 0 ? PI : 0; put('mast', s * x, n * z, turn); put('streamer', s * x, n * z, turn, { tint:COLOURS[(k + (n > 0 ? 1 : 0)) % 4] }); put('crest', s * x, n * z, turn); post(s * x, n * z, .6, 7); taken.push({ x:s * x, z:n * z, r:.8 }); });
      // 佈告欄面向大路外側的入口，前面有人看
      const x = s * 18.6, z = n * 56, turn = n < 0 ? PI : 0; put('notice', x, z, turn); block(x, z, 2.7, .4, turn, 2.7); kit.addLamp(x + 1.22 * (n < 0 ? 1 : -1), z + n * .3, { y:1.8, radius:6, power:.5 }); taken.push({ x, z, r:1.6 }, { x, z:z + n * 1.75, r:0, readers:2 + (i % 3), turn:turn + PI }); }
  }

  // ================= 組成一個網格
  const uniforms = { gust:{ value:0 }, lampOn:kit.lamp };
  const material = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.8, side:THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'uniform float gust;attribute float sway,glow;attribute vec3 grain;varying vec3 vFibre;varying vec3 vGrain;varying float vLeaf,vGlow;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 home=batchingMatrix[3].xyz; vGrain=position; vFibre=grain; vGlow=glow; vLeaf=step(.99,normal.y);
      float own=home.x*.35+home.z*.23;
      transformed.z+=sway*(.55*sin(gust*1.5+own+position.x*2.5-position.y*1.8)+.3*sin(gust*2.7+own*1.7+position.x*4.));
      transformed.x+=sway*.35*sin(gust*1.2+own);`);
    shader.fragmentShader = 'uniform float lampOn;varying vec3 vFibre;varying vec3 vGrain;varying float vLeaf,vGlow;\nfloat fibreHash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);} float fibre(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fibreHash(i),fibreHash(i+vec2(1,0)),f.x),mix(fibreHash(i+vec2(0,1)),fibreHash(i+vec2(1)),f.x),f.y);}\n' + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vGlow*lampOn*vec3(4.6,2.15,.72);')
      // 花葉的法線一律向上，背面不可反轉，否則會發黑
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(vLeaf>.5)normal=normalize(vNormal);').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 cell=floor(vGrain*vec3(83.,5.,83.)), fine=fract(sin(vec3(dot(cell,vec3(12.9,78.2,37.7))))*43758.5);
      float near=1.-smoothstep(.02,.06,fwidth(vGrain.x)+fwidth(vGrain.y)+fwidth(vGrain.z));
      diffuseColor.rgb*=1.+near*(.12*fine.x-.06);
      if(vFibre.z>.5){
        float w=length(fwidth(vFibre.xy)), f1=1.-smoothstep(.006,.022,w), f2=1.-smoothstep(.02,.09,w);
        if(vFibre.z<1.5){ float a=fibre(vec2(vFibre.x*2.2,vFibre.y*46.)), b=fibre(vec2(vFibre.x*1.1+4.,vFibre.y*13.)); diffuseColor.rgb*=1.+f1*(a-.5)*.42+f2*(b-.5)*.44; }
        else { float a=fibre(vGrain.xz*21.+vGrain.y*17.), b=fibre(vGrain.xz*4.+vGrain.y*5.+vFibre.x); diffuseColor.rgb*=1.+f1*(a-.5)*.24+f2*(b-.5)*.26; }
      }`);
  };
  // 花草另成一組，不投影，免得細葉互相遮黑。
  const soft = name => name === 'tuft' || name.startsWith('flower');
  const matrix = new THREE.Matrix4(), spin = new THREE.Quaternion(), at = new THREE.Vector3(), scale = new THREE.Vector3(), tint = new THREE.Color();
  function assemble(name, wanted, shadow) {
    const mine = Object.entries(kinds).filter(([k]) => soft(k) === wanted).map(([, k]) => k), shapes = mine.flatMap(k => k.shapes), list = items.filter(t => soft(t.kind) === wanted);
    const mesh = new THREE.BatchedMesh(list.length, shapes.reduce((n, g) => n + g.attributes.position.count, 0), 0, material);
    mesh.name = name; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.sortObjects = false; mesh.frustumCulled = false;
    for (const k of mine) k.ids = k.shapes.map(g => mesh.addGeometry(g));
    for (const t of list) {
      t.id = mesh.addInstance(kinds[t.kind].ids[0]); t.mesh = mesh; t.level = 0; t.shown = true;
      mesh.setMatrixAt(t.id, matrix.compose(at.set(t.x, t.y, t.z), spin.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.turn), scale.setScalar(t.size)));
      mesh.setColorAt(t.id, tint.set(t.tint ?? '#ffffff'));
    }
    return mesh;
  }
  // 陰影圖的一格約十二公分，投影用簡一級的形狀便足夠
  function plain(mesh) {
    const mine = items.filter(t => t.mesh === mesh), before = mesh.onBeforeShadow, after = mesh.onAfterShadow;
    // 棚下的水果有一萬個三角形，影子落在自己的攤台上。水溝蓋與地面齊平
    const mute = mine.filter(t => t.kind === 'fruit' || t.kind === 'grate');
    let lent = [];
    mesh.onBeforeShadow = function (...a) {
      lent = kit.detail.value > 1 ? [] : mine.filter(t => t.shown && t.level < kinds[t.kind].ids.length - 1);
      for (const t of lent) { const { ids } = kinds[t.kind], far = hypot(t.x - seen.x, t.z - seen.z) > 10; mesh.setGeometryIdAt(t.id, ids[far ? ids.length - 1 : t.level + 1]); }
      for (const t of mute) if (t.shown) mesh.setVisibleAt(t.id, false);
      before.apply(this, a);
    };
    mesh.onAfterShadow = function (...a) { for (const t of lent) mesh.setGeometryIdAt(t.id, kinds[t.kind].ids[t.level]); for (const t of mute) if (t.shown) mesh.setVisibleAt(t.id, true); after.apply(this, a); };
    return mesh;
  }
  const meshes = [plain(assemble('street-props', false, true)), assemble('street-flowers', true, false)];
  const seen = new THREE.Vector3(1e9, 0, 0);
  let tight = 0;
  return {
    // 樹壇的樹：[x, y, z, 大小]
    trees:items.filter(t => t.kind === 'grove').map(t => [t.x, t.y + .5, t.z, t.size * .80]),
    parts:meshes, taken, solids, lamps, paths, panel,
    update(clock, camera) {
      uniforms.gust.value = clock;
      const k = kit.detail.value * (kit.phone ? .7 : 1);
      if (k === tight && camera.distanceToSquared(seen) < 1) return;
      tight = k;
      seen.copy(camera);
      items.forEach(t => {
        const { steps, ids } = kinds[t.kind], d = hypot(t.x - camera.x, t.y - camera.y, t.z - camera.z);
        let level = 0;
        while (level < steps.length && d > steps[level] * tight + (t.level > level ? -.8 : .8)) level++;
        if (level === t.level) return;
        const shown = level < ids.length;
        if (shown) t.mesh.setGeometryIdAt(t.id, ids[level]);
        if (shown !== t.shown) { t.mesh.setVisibleAt(t.id, shown); t.shown = shown; }
        t.level = level;
      });
    },
  };
}
