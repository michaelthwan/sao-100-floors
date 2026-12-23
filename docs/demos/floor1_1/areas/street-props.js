// 大路兩側的設施：路燈、旗、長椅、攤位、手推車、木箱、花邊和草叢。
// 同類零件只建一次，收進一個 BatchedMesh，逐件剔除並按距離換級。
import * as THREE from 'three';

const { sin, cos, PI, hypot } = Math;
const TAU = PI * 2;
const C = { iron:'#4a5660', ironDark:'#333c44', brass:'#c79a4b', wood:'#8a6443', woodDark:'#5d4330', woodPale:'#b08a5e', stone:'#d3c7ae', stoneDark:'#a89d88', glass:'#ffe9b8', cloth:'#f3eee0', linen:'#d8c9a6', leaf:'#6aa544', leafDark:'#4f8a38' };

// 上色零件的收集器。sway 為隨風擺動的幅度（公尺），glow 為入夜後的發光強度。
function parts() {
  const list = [], tone = new THREE.Color();
  function add(geometry, hex, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, sway = 0, glow = 0, shade, up } = {}) {
    let g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
    if (up) { const q = g.attributes.normal; for (let i = 0; i < q.count; i++) q.setXYZ(i, 0, 1, 0); }
    const n = g.attributes.position.count, p = g.attributes.position, colour = new Float32Array(n * 3), move = new Float32Array(n), fire = new Float32Array(n).fill(glow);
    tone.set(hex);
    for (let i = 0; i < n; i++) {
      const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1;
      colour[i * 3] = tone.r * k; colour[i * 3 + 1] = tone.g * k; colour[i * 3 + 2] = tone.b * k;
      move[i] = typeof sway === 'function' ? sway(p.getX(i), p.getY(i), p.getZ(i)) : sway;
    }
    list.push([p.array, g.attributes.normal.array, colour, move, fire]);
  }
  const box = (hex, x, y, z, w, h, d, more) => add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, more);
  // 有倒角的木板或石塊
  function slab(hex, x, y, z, w, h, d, b = .025, more) {
    const s = new THREE.Shape([[-w / 2 + b, -d / 2], [w / 2 - b, -d / 2], [w / 2, -d / 2 + b], [w / 2, d / 2 - b], [w / 2 - b, d / 2], [-w / 2 + b, d / 2], [-w / 2, d / 2 - b], [-w / 2, -d / 2 + b]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth:h - 2 * b, bevelSize:b, bevelThickness:b, bevelOffset:-b, bevelSegments:1 });
    add(g.translate(0, 0, b - h / 2).rotateX(-PI / 2), hex, x, y, z, more);
  }
  const lathe = (hex, profile, sides, x = 0, y = 0, z = 0, more) => { const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(Math.max(p[0], .001), p[1])), sides).toNonIndexed(); g.computeVertexNormals(); add(g, hex, x, y, z, more); };
  const face = (hex, points, more) => { const v = []; for (let i = 2; i < points.length; i++) v.push(...points[0], ...points[i - 1], ...points[i]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); add(g, hex, 0, 0, 0, more); };
  function finish() {
    const g = new THREE.BufferGeometry(), size = [3, 3, 3, 1, 1];
    ['position', 'normal', 'color', 'sway', 'glow'].forEach((name, k) => {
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
    for (const s of [1, -1]) { p.lathe('#f3d9a4', [[.04, 0], [.078, .035], [.088, .085], [.078, .135], [.04, .17]], 9, s * 1.12, 1.74, 1.02, { glow:.26 }); for (const y of [1.725, 1.905]) p.lathe(C.woodDark, [[.043, 0], [.043, .02], [0, .02]], 8, s * 1.12, y, 1.02); p.box(C.ironDark, s * 1.12, 1.945, 1.02, .01, .05, .01); }
    p.box(C.wood, 0, 1.96, 1.1, 3, .07, .06); p.box(C.wood, 0, 2.5, -.88, 3, .07, .06);
    for (let i = 0; i < 9; i++) p.slab(i % 3 === 1 ? C.wood : i % 3 ? '#9c7450' : C.woodPale, -1.28 + i * .32, .46, .86, .305, .82, .04, .008);
    p.slab(C.woodPale, 0, .9, .42, 3.02, .07, 1.14, .015); p.box(C.woodDark, 0, .1, .87, 2.9, .1, .05);
    p.box(C.wood, 0, 1.5, -.86, 2.9, .05, .3); for (let i = 0; i < 7; i++) p.lathe(['#b9653f', '#6f93a6', '#d9c08a'][i % 3], [[.05, 0], [.085, .07], [.07, .17], [.035, .2], [.045, .25], [0, .25]], 6, -1.2 + i * .4, 1.525, -.86);
  }, p => {
    strips(1, 1)(p);
    for (const s of [1, -1]) { p.box(C.woodDark, s * 1.48, 1.28, -.88, .1, 2.56, .1); p.box(C.woodDark, s * 1.48, .98, 1.1, .09, 1.96, .09); }
    p.box(C.woodPale, 0, .48, .4, 3, .92, 1.1); for (const s of [1, -1]) p.lathe('#f3d9a4', [[.02, 0], [.09, .085], [.02, .17]], 4, s * 1.12, 1.74, 1.02, { glow:.26 });
  });
  // 三種貨品，放在櫃面
  const heap = (p, x, z, colours, r, n) => { for (let i = 0; i < n; i++) { const row = i % 4, line = i / 4 | 0; p.add(new THREE.IcosahedronGeometry(r * (.9 + .2 * random()), 0), colours[i % colours.length], x - .2 + row * .135 + (line % 2) * .05, 1.02 + r * .6 + line * .045, z + .2 - line * .12, { ry:i * 1.7, rx:i }); } };
  const tray = (p, x) => { p.box(C.woodPale, x, .98, .42, .62, .03, .6, { rx:.32 }); for (const s of [1, -1]) p.box(C.wood, x + s * .31, 1.02, .42, .025, .1, .6, { rx:.32 }); p.box(C.wood, x, .945, .72, .64, .09, .025); };
  kind('fruit', [12], p => { [[-1.05, ['#d9472f', '#c93a2b']], [-.35, ['#eaa02e', '#f0b545']], [.35, ['#7fae3f', '#93bd4c']], [1.05, ['#8a4a86', '#734078']]].forEach(([x, c]) => { tray(p, x); heap(p, x, .42, c, .075, 16); }); });
  kind('goods', [12], p => {
    ['#3f6f9e', '#b5483c', '#d9a441', '#4e8a63', '#7d5c98', '#d8cfb8'].forEach((c, i) => { for (let j = 0; j < 2; j++) p.add(new THREE.CylinderGeometry(.075, .075, .85, 8), c, -1.2 + i * .28, 1.01 + j * .135, .42 + j * .02, { rx:PI / 2 + .1 }); });
    for (let i = 0; i < 6; i++) p.lathe(['#c9d8dc', '#d7a86a'][i % 2], [[.09, 0], [.13, .09], [.1, .2], [.05, .24], [.065, .29]], 8, .55 + (i % 3) * .3, .935, .25 + (i / 3 | 0) * .34);
  });
  kind('bread', [12], p => {
    for (let i = 0; i < 9; i++) p.add(new THREE.SphereGeometry(.13, 7, 5).scale(1.5, .62, .85), i % 2 ? '#c98a45' : '#b87637', -1.15 + (i % 3) * .34, 1.0 + (i / 3 | 0) * .02, .16 + (i / 3 | 0) * .26, { ry:i });
    for (const x of [.15, .72, 1.2]) { p.lathe('#a9834f', [[.17, 0], [.23, .16], [.21, .17], [.1, .1]], 9, x, .935, .45); for (let i = 0; i < 6; i++) p.add(new THREE.IcosahedronGeometry(.07, 0), x > 1 ? '#f1e4c8' : x > .5 ? '#d9b35c' : '#c98a45', x + .09 * sin(i * 1.05), 1.07, .45 + .09 * cos(i * 1.05)); }
  });
  // ---- 手推車
  kind('cart', [13, 220], p => {
    for (const s of [1, -1]) {
      const x = s * .62;
      p.add(new THREE.TorusGeometry(.46, .035, 4, 16), C.woodDark, x, .5, 0, { ry:PI / 2 }); p.add(new THREE.CylinderGeometry(.08, .08, .16, 8), C.iron, x, .5, 0, { rz:PI / 2 });
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p.box(C.wood, x, .5 + .25 * sin(a), .25 * cos(a), .03, .4, .04, { rx:PI / 2 - a }); }
      p.box(C.wood, s * .46, .66, 1.35, .06, .07, 1.5, { rx:-.06 }); p.box(C.woodPale, s * .5, .92, 0, .04, .3, 1.7); p.box(C.woodDark, s * .5, .9, .85, .06, .42, .06); p.box(C.woodDark, s * .5, .9, -.85, .06, .42, .06);
    }
    p.box(C.ironDark, 0, .5, 0, 1.2, .05, .05); p.box(C.woodDark, 0, .32, .8, .06, .64, .06);
    for (let i = 0; i < 5; i++) p.box(i % 2 ? C.wood : C.woodPale, -.39 + i * .195, .74, 0, .185, .05, 1.7);
    p.box(C.woodPale, 0, .92, -.84, 1, .28, .04);
    [[-.22, .98, -.45, .3], [.23, .97, -.35, .28], [0, 1.02, .2, .31], [.05, 1.24, -.3, .25]].forEach(([x, y, z, r], i) => { p.add(new THREE.SphereGeometry(r, 8, 6).scale(1, .72, 1.15), i % 2 ? C.linen : '#c6b48c', x, y, z, { ry:i }); p.lathe(C.linen, [[.05, 0], [.09, .09]], 6, x, y + r * .68, z); });
  }, p => { p.box(C.woodPale, 0, .86, 0, 1.04, .36, 1.75); for (const s of [1, -1]) { p.add(new THREE.CylinderGeometry(.48, .48, .06, 8), C.woodDark, s * .62, .5, 0, { rz:PI / 2 }); p.box(C.wood, s * .46, .66, 1.35, .06, .07, 1.5); } p.box(C.linen, 0, 1.1, -.1, .7, .3, 1); });
  // ---- 木箱、木桶
  const crate = (p, x, y, z, s, turn) => {
    const at = (u, v) => [x + u * cos(turn) + v * sin(turn), z - u * sin(turn) + v * cos(turn)];
    p.box(C.wood, x, y + s / 2, z, s * .94, s * .94, s * .94, { ry:turn });
    for (const e of [1, -1]) for (const [u, v, w, d] of [[e * s * .49, 0, .03, s], [0, e * s * .49, s, .03]]) for (const h of [.1, .5, .9]) { const [a, b] = at(u, v); p.box(h === .5 ? '#9c7450' : C.woodPale, a, y + s * h, b, w, s * .17, d, { ry:turn }); }
  };
  const barrel = (p, x, z, r, h) => { p.lathe(C.wood, [[r * .8, 0], [r * .96, h * .28], [r, h * .5], [r * .96, h * .72], [r * .8, h], [r * .74, h], [r * .74, h - .04], [0, h - .04]], 12, x, 0, z, { shade:(a, y, c) => .86 + .28 * Math.abs(sin(Math.atan2(a - x, c - z) * 6 + 1)) }); for (const k of [.2, .78]) p.lathe(C.ironDark, [[r * .93, 0], [r * .965, .05]], 12, x, h * k, z); };
  kind('crates', [15, 200], p => { crate(p, -.42, 0, 0, .72, .12); crate(p, .42, 0, -.06, .62, -.22); crate(p, -.3, .72, .02, .5, .5); barrel(p, .3, .66, .28, .78); }, p => { p.box(C.wood, -.42, .36, 0, .74, .72, .74, { ry:.12 }); p.box(C.woodPale, .42, .31, -.06, .64, .62, .64, { ry:-.22 }); p.box(C.wood, -.3, .97, .02, .52, .5, .52, { ry:.5 }); p.lathe(C.wood, [[.24, 0], [.28, .4], [.22, .78]], 5, .3, 0, .66); });
  kind('barrels', [14, 200], p => { barrel(p, -.36, 0, .32, .92); barrel(p, .36, .1, .3, .86); p.add(new THREE.SphereGeometry(.3, 8, 6).scale(1, .9, .9), C.linen, .05, .24, .68); p.lathe(C.linen, [[.05, 0], [.1, .1]], 6, .05, .48, .68); }, p => { for (const s of [1, -1]) p.lathe(C.wood, [[.25, 0], [.31, .45], [.24, .9], [0, .9]], 6, s * .36, 0, .05); p.add(new THREE.OctahedronGeometry(.3), C.linen, .05, .24, .68); });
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
  // 大花盆
  kind('pot', [12, 200], p => {
    p.lathe(C.stone, [[.24, 0], [.24, .07], [.17, .11], [.3, .34], [.36, .54], [.4, .56], [.4, .62], [.33, .62], [.33, .56], [0, .56]], 10);
    for (let i = 0; i < 60; i++) { const a = spread(0, TAU), r = spread(.02, .34), h = spread(.16, .42), x = r * cos(a), z = r * sin(a), b = spread(0, TAU), w = .045; p.face(i % 3 ? C.leaf : C.leafDark, [[x - w * cos(b), .58, z - w * sin(b)], [x + w * cos(b), .58, z + w * sin(b)], [x * 1.35, .58 + h, z * 1.35]], { up:true, sway:(X, Y) => (Y - .58) * .1 }); }
    for (let i = 0; i < 20; i++) { const a = i * 2.4, r = .08 + .3 * Math.sqrt(i / 20), x = r * cos(a), z = r * sin(a), y = .96 - r * .5 + spread(-.05, .05); p.face(i % 3 ? '#e2574c' : '#f5c04a', Array.from({ length:5 }, (_, j) => [x + .06 * cos(-j * 1.257), y, z + .06 * sin(-j * 1.257)]), { up:true, sway:.03 }); }
  }, p => { p.lathe(C.stone, [[.22, 0], [.38, .6]], 6); p.lathe(C.leaf, [[.36, .6], [.3, .85], [0, .95]], 6); });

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
  const thing = (name, x, z, turn, r = .95) => {
    put(name, x, z, turn);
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
  const paths = [-209.1, -173.1, -137.1];
  for (const s of [1, -1]) {
    for (let i = 0; i < 8; i++) lamp(s, 10.02, -230.1 + i * 18, i, .02);
    const shops = s > 0 ? [-236, -217.5, -190, -163, -153.6, -118] : [-225.5, -198.5, -182, -146, -126, -109];
    const seats = s > 0 ? [-224, -200, -181, -144.5, -127.5, -108] : [-235, -216.5, -189.5, -164, -154.5, -117.5];
    for (const z of shops) { stall(s, 8.9, z); if (random() < .75) thing(random() < .5 ? 'crates' : 'barrels', s * 9.2, z + 2.55, spread(-.5, .5) + (s > 0 ? PI / 2 : -PI / 2)); }
    for (const z of seats) { bench(s, 9.72, z); thing('pot', s * 9.75, z + 1.5, 0, .5); }
    thing('cart', s * 9, s > 0 ? -205 : -142, .3 * s, 1.35); thing('cart', s * 9.1, s > 0 ? -135 : -169.5, PI - .4 * s, 1.35);
    for (let z = poolS + 1.4; z < -97; z += 2.02) if (paths.every(p => Math.abs(p - z) > 2.6)) put('flower' + (((z + 246) / 14 | 0) + (s > 0 ? 0 : 2)) % 4, s * 11.12, z, PI / 2, { y:.1 });
    for (let k = 0; k <= paths.length; k++) { const a = k ? paths[k - 1] + 1.7 : poolS + .4, b = k < 3 ? paths[k] - 1.7 : -96.4; for (const t of [[12.35, 15.45]]) { const from = items.length; grass(t[0], t[1], a, b, .1); if (s < 0) for (let i = from; i < items.length; i++) items[i].x *= -1; } }
    for (let i = 0; i < 9; i++) put('grate', s * 10.4, -238 + i * 17, 0, { y:.025 });
  }

  // ================= 組成一個網格
  const uniforms = { gust:{ value:0 }, lampOn:kit.lamp };
  const material = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.8, side:THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'uniform float gust;attribute float sway,glow;varying vec3 vGrain;varying float vLeaf,vGlow;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 home=batchingMatrix[3].xyz; vGrain=position; vGlow=glow; vLeaf=step(.99,normal.y);
      float own=home.x*.35+home.z*.23;
      transformed.z+=sway*(.55*sin(gust*1.5+own+position.x*2.5-position.y*1.8)+.3*sin(gust*2.7+own*1.7+position.x*4.));
      transformed.x+=sway*.35*sin(gust*1.2+own);`);
    shader.fragmentShader = 'uniform float lampOn;varying vec3 vGrain;varying float vLeaf,vGlow;\n' + shader.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vGlow*lampOn*vec3(4.6,2.15,.72);')
      // 花葉的法線一律向上，背面不可反轉，否則會發黑
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(vLeaf>.5)normal=normalize(vNormal);').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 cell=floor(vGrain*vec3(83.,5.,83.)), fine=fract(sin(vec3(dot(cell,vec3(12.9,78.2,37.7))))*43758.5);
      float near=1.-smoothstep(.02,.06,fwidth(vGrain.x)+fwidth(vGrain.y)+fwidth(vGrain.z));
      diffuseColor.rgb*=1.+near*(.12*fine.x-.06);`);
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
  const meshes = [assemble('street-props', false, true), assemble('street-flowers', true, false)];
  const seen = new THREE.Vector3(1e9, 0, 0);
  let tight = 0;
  return {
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
