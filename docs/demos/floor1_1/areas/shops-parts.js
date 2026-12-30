// 攤位的建模工具。零件都上頂點色，合成一個幾何，一個攤位只畫一次。
// fx 三個分量：入夜發光、光澤、隨風擺動（公尺）
import * as THREE from 'three';

const { sin, cos, PI, max } = Math, TAU = PI * 2;
const PLAIN = [.5, .08];   // 圖集的白色區，沒有字的零件都取這一點

export function createParts(random) {
  const list = [], tone = new THREE.Color();
  // vary 為每件的明暗差。shade(x, y, z) 可再改明暗
  function add(geometry, hex, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, glow = 0, gloss = 0, sway = 0, shade, vary = .07, uv } = {}) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const p = g.attributes.position, n = p.count, colour = new Float32Array(n * 3), fx = new Float32Array(n * 3), at = uv ? g.attributes.uv.array : new Float32Array(n * 2), own = 1 + (random() - .5) * 2 * vary;
    tone.set(hex);
    for (let i = 0; i < n; i++) {
      const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), foot = Y < .45 ? .7 + .3 * max(0, Y) / .45 : 1, k = own * foot * (shade ? shade(X, Y, Z) : 1);
      colour.set([tone.r * k, tone.g * k, tone.b * k], i * 3);
      fx.set([glow, gloss, typeof sway === 'function' ? sway(X, Y, Z) : sway], i * 3);
      if (!uv) at.set(PLAIN, i * 2);
    }
    list.push([p.array, g.attributes.normal.array, colour, fx, at]);
  }
  const box = (hex, x, y, z, w, h, d, more) => add(new THREE.BoxGeometry(w, h, d), hex, x, y, z, more);
  // 四邊有倒角的厚木板
  function slab(hex, x, y, z, w, h, d, b = .02, more) {
    const s = new THREE.Shape([[-w / 2 + b, -d / 2], [w / 2 - b, -d / 2], [w / 2, -d / 2 + b], [w / 2, d / 2 - b], [w / 2 - b, d / 2], [-w / 2 + b, d / 2], [-w / 2, d / 2 - b], [-w / 2, -d / 2 + b]].map(p => new THREE.Vector2(...p)));
    add(new THREE.ExtrudeGeometry(s, { depth:h - 2 * b, bevelSize:b, bevelThickness:b, bevelOffset:-b, bevelSegments:1 }).translate(0, 0, b - h / 2).rotateX(-PI / 2), hex, x, y, z, more);
  }
  // 旋轉成形。LatheGeometry 的法線在折角會平滑，瓶罐正好適用
  const lathe = (hex, profile, sides, x, y, z, more) => add(new THREE.LatheGeometry(profile.map(q => new THREE.Vector2(max(q[0], .001), q[1])), sides), hex, x, y, z, more);
  const ball = (hex, x, y, z, w, h, d, sides = 9, rows = 6, more) => add(new THREE.SphereGeometry(.5, sides, rows).scale(w, h, d), hex, x, y, z, more);
  const rod = (hex, x, y, z, r, len, sides = 6, more) => add(new THREE.CylinderGeometry(r, r, len, sides), hex, x, y, z, more);
  function face(hex, points, more) {
    const v = [];
    for (let i = 2; i < points.length; i++) v.push(...points[0], ...points[i - 1], ...points[i]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    add(g, hex, 0, 0, 0, more);
  }
  function finish() {
    const g = new THREE.BufferGeometry();
    ['position', 'normal', 'color', 'fx', 'uv'].forEach((name, k) => {
      const all = new Float32Array(list.reduce((n, p) => n + p[k].length, 0));
      let at = 0;
      for (const p of list) { all.set(p[k], at); at += p[k].length; }
      g.setAttribute(name, new THREE.BufferAttribute(all, k === 4 ? 2 : 3));
    });
    g.computeBoundingSphere();
    return g;
  }

  // ---- 貨品
  const basket = (x, y, z, r, h, hex = '#b58a52') => {
    lathe(hex, [[r * .74, 0], [r * .92, h * .45], [r, h], [r * .93, h], [r * .84, h * .55], [0, h * .5]], 12, x, y, z, { shade:(X, Y, Z) => .8 + .3 * Math.abs(sin(Math.atan2(X - x, Z - z) * 3 + (Y - y) * 40)) });
    add(new THREE.TorusGeometry(r * .97, .016, 4, 12), '#946b3a', x, y + h, z, { rx:PI / 2 });
  };
  const kit = {
    basket,
    // 長形麵包，上有刀痕
    loaf(x, y, z, len, hex, ry = 0) {
      ball(hex, x, y, z, len, len * .42, len * .46, 8, 5, { ry, shade:(X, Y) => .74 + .4 * max(0, (Y - y) / (len * .21)) });
      for (const k of [-.24, 0, .24]) box('#edcf98', x + k * len * cos(ry), y + len * (.2 - .16 * k * k), z - k * len * sin(ry), len * .05, .012, len * .24, { ry:ry + .5 });
    },
    // 圓形黑麵包，面上有麵粉十字
    round(x, y, z, r, hex = '#6d4529', ry = 0) {
      ball(hex, x, y, z, r * 2, r * 1.16, r * 2, 8, 5, { shade:(X, Y) => .75 + .4 * max(0, (Y - y) / r) });
      for (const a of [0, PI / 2]) box('#d9c5a2', x, y + r * .565, z, r * 1.05, .012, r * .13, { ry:ry + a });
    },
    // 長棍，插在籃中
    stick(x, y, z, len, rx, rz) { add(new THREE.CapsuleGeometry(.038, len, 2, 6), '#c98b45', x, y, z, { rx, rz }); },
    milk(x, y, z, s = 1) { lathe('#f8f5ea', [[0, 0], [.055 * s, 0], [.058 * s, .13 * s], [.028 * s, .19 * s], [.028 * s, .235 * s]], 7, x, y, z, { gloss:.85 }); lathe('#4f86b8', [[.034 * s, .225 * s], [.034 * s, .255 * s], [0, .258 * s]], 7, x, y, z); },
    cream(x, y, z, s = 1) { lathe('#7fa9c4', [[0, 0], [.045 * s, 0], [.075 * s, .05 * s], [.082 * s, .085 * s]], 10, x, y, z, { gloss:.7 }); lathe('#fff6df', [[.078 * s, .08 * s], [.07 * s, .105 * s], [.045 * s, .11 * s], [.046 * s, .135 * s], [.018 * s, .145 * s], [0, .18 * s]], 9, x, y, z); },
    jar(x, y, z, r, h, hex, lid = '#8a6443') { lathe(hex, [[0, 0], [r * .8, 0], [r, h * .2], [r, h * .72], [r * .7, h * .88]], 6, x, y, z, { gloss:.6 }); lathe(lid, [[r * .8, h * .86], [r * .8, h], [0, h * 1.02]], 6, x, y, z); },
    potion(x, y, z, s, hex) {
      lathe(hex, [[0, 0], [.05 * s, 0], [.075 * s, .04 * s], [.075 * s, .09 * s], [.03 * s, .14 * s]], 7, x, y, z, { gloss:1, glow:.12 });
      lathe('#dfe8e4', [[.028 * s, .135 * s], [.026 * s, .19 * s], [.036 * s, .195 * s]], 6, x, y, z, { gloss:1 }); rod('#a9794a', x, y + .205 * s, z, .022 * s, .045 * s, 5);
    },
    // 提燈，掛鉤在 y
    lantern(x, y, z, s = 1, lit = 3, sides = 6) {
      sides = Math.min(sides, 5); const at = q => q.map(([r, h]) => [r * s, h * s]);
      rod('#3b444d', x, y - .04 * s, z, .008 * s, .1 * s, 4);
      lathe('#3b444d', at([[0, -.08], [.05, -.1], [.12, -.18], [.12, -.2], [0, -.2]]), sides, x, y, z);
      lathe('#ffe3a6', at([[.08, -.2], [.1, -.3], [.08, -.42]]), sides, x, y, z, { glow:lit, gloss:.6, vary:0 });
      for (let i = 0; i < sides; i++) { const a = i / sides * TAU; box('#3b444d', x + .1 * s * sin(a), y - .31 * s, z + .1 * s * cos(a), .012 * s, .24 * s, .012 * s, { ry:a }); }
      lathe('#b98c42', at([[.11, -.42], [.12, -.44], [.09, -.48], [0, -.48]]), sides, x, y, z, { gloss:.7 });
    },
    boot(x, y, z, s, hex, ry) {
      const put = (dx, dz) => [x + dx * cos(ry) + dz * sin(ry), z - dx * sin(ry) + dz * cos(ry)], [a, b] = put(0, -.03 * s), [c, d] = put(0, .07 * s), [e, f] = put(0, .035 * s);
      lathe(hex, [[.05 * s, .02 * s], [.046 * s, .12 * s], [.062 * s, .28 * s], [.05 * s, .285 * s], [.04 * s, .2 * s]], 8, a, y, b);
      ball(hex, c, y + .05 * s, d, .1 * s, .1 * s, .2 * s, 8, 5, { ry }); box('#3a2a1f', e, y + .012 * s, f, .1 * s, .024 * s, .27 * s, { ry });
      lathe('#d8b98a', [[.066 * s, .25 * s], [.069 * s, .285 * s], [.052 * s, .29 * s]], 8, a, y, b);
    },
    rope(x, y, z, r, rx = 0) { for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(r - i * .006, .022, 4, 8), '#c9ab74', x, y + (rx ? 0 : i * .036), z + (rx ? i * .03 : 0), { rx:rx ? 0 : PI / 2 }); },
    cloth(x, y, z, hex, len, rx = PI / 2) { rod(hex, x, y, z, .062, len, 9, { rx }); },
    // 一束倒掛的乾草藥
    bundle(x, y, z, hex, flower, s = 1) {
      rod('#c9ab74', x, y - .03 * s, z, .02 * s, .05 * s, 6);
      for (let i = 0; i < 11; i++) { const a = i * 2.4, r = (.03 + .055 * (i % 3) / 2) * s, h = (.26 + .1 * random()) * s, w = .017 * s; face(i % 3 ? hex : '#8aa860', [[x - w * cos(a), y - .02, z + w * sin(a)], [x + r * sin(a) - w * 1.6 * cos(a), y - h * .7, z + r * cos(a) + w * 1.6 * sin(a)], [x + r * 1.3 * sin(a), y - h, z + r * 1.3 * cos(a)], [x + r * sin(a) + w * 1.6 * cos(a), y - h * .7, z + r * cos(a) - w * 1.6 * sin(a)]]); if (flower && i % 2) add(new THREE.OctahedronGeometry(.024 * s), flower, x + r * 1.3 * sin(a), y - h, z + r * 1.3 * cos(a)); }
    },
    // 盆栽。葉由盆心散開
    plant(x, y, z, s, leaf, flower) {
      lathe('#b9653f', [[0, 0], [.07 * s, 0], [.1 * s, .14 * s], [.115 * s, .14 * s], [.115 * s, .17 * s], [.09 * s, .17 * s], [0, .15 * s]], 7, x, y, z);
      for (let i = 0; i < 16; i++) { const a = i * 2.4, r = (.06 + .1 * random()) * s, h = (.3 + .12 * random() - r * .5 / s) * s, w = .03 * s, b = y + .15 * s; face(i % 3 ? leaf : '#86b958', [[x, b, z], [x + r * .7 * sin(a) - w * cos(a), b + h * .55, z + r * .7 * cos(a) + w * sin(a)], [x + r * 1.35 * sin(a), b + h * .85, z + r * 1.35 * cos(a)], [x + r * .7 * sin(a) + w * cos(a), b + h * .55, z + r * .7 * cos(a) - w * sin(a)]], { sway:.004 }); if (flower && i % 3 === 0) ball(flower, x + r * sin(a), b + h, z + r * cos(a), .06 * s, .045 * s, .06 * s, 5, 3); }
    },
    sack(x, y, z, r, hex, fill) { lathe(hex, [[r * .8, 0], [r, r * .5], [r * .92, r * 1.2], [r * 1.02, r * 1.4], [r * .9, r * 1.42], [r * .8, r * 1.2]], 11, x, y, z, { shade:(X, Y, Z) => .9 + .12 * sin(Math.atan2(X - x, Z - z) * 7) }); ball(fill, x, y + r * 1.18, z, r * 1.7, r * .5, r * 1.7, 10, 5); },
    // 傾斜的木盤，盤底向前低
    tray(x, y, z, w, d, hex = '#b08a5e') { const o = { rx:.3 }, c = cos(.3), s = sin(.3); box(hex, x, y, z, w, .025, d, o); for (const k of [1, -1]) { box('#8a6443', x + k * w / 2, y + .04, z, .025, .11, d + .02, o); box('#8a6443', x, y + .04 * c - k * d / 2 * s, z + k * d / 2 * c, w, .11, .025, o); } },
    barrel(x, y, z, r, h) { lathe('#8a6443', [[r * .8, 0], [r * .96, h * .28], [r, h * .5], [r * .96, h * .72], [r * .8, h], [r * .74, h], [r * .74, h - .05], [0, h - .05]], 14, x, y, z, { shade:(X, Y, Z) => .84 + .3 * Math.abs(sin(Math.atan2(X - x, Z - z) * 7)) }); for (const k of [.18, .76]) lathe('#4a5660', [[r * .92, 0], [r * .985, .02], [r * .985, .05]], 14, x, y + h * k, z, { gloss:.5 }); },
  };
  return { add, box, slab, lathe, ball, rod, face, finish, random, ...kit };
}
