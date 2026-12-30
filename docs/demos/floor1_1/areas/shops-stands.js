// 三個攤位的造型。局部座標：+Z 向顧客，攤主站在 z = -2.75。單位公尺。
// 平面為 U 形：後排貨架、中間櫃台、左右兩座階梯貨架，中央留給顧客。
import * as THREE from 'three';

const { sin, cos, PI, max } = Math;
export const SIZE = { half:1.85, back:-3.5, front:.35, deskZ:-1.65, deskD:.7, deskW:3.1, rackX:1.5, rackW:.66 };
const W = { dark:'#73543c', mid:'#a87c54', pale:'#cda678', warm:'#bd8f62', stone:'#d3c7ae' };
const EDGE = [-3.8, .82], HALF = 2.05, TIERS = [[-1.02, .84], [-.55, .6], [-.08, .36]];

// 篷頂的高度，t 由後到前
const ROOFS = {
  mira:t => 3.16 - .7 * t - .1 * sin(t * PI),
  dorn:t => { const k = 1 - Math.abs(t * 2 - 1); return 2.48 + .86 * k - .12 * sin(k * PI); },
  selka:t => 2.46 + .78 * Math.pow(max(0, sin(t * PI)), .75),
};
export const STYLE = {
  mira:{ name:'米菈麵包店', cloth:['#d2473b', '#fbf3e2'], trim:'#f2cf86', paint:'#8f2f27', strips:13 },
  dorn:{ name:'多恩雜貨店', cloth:['#3f6fae', '#e9e3d2'], trim:'#d9a441', paint:'#244a78', strips:9 },
  selka:{ name:'賽爾卡藥草店', cloth:['#4c9159', '#dfe8c8'], trim:'#f1e6b4', paint:'#2c5f3c', strips:11 },
};
export const SIGN = { w:2.2, h:.52 };

function canopy(p, who, fine) {
  const { cloth, trim, strips } = STYLE[who], roof = ROOFS[who], w = HALF * 2 / strips, rows = fine ? 10 : 4, zAt = t => EDGE[0] + (EDGE[1] - EDGE[0]) * t;
  // 布在橫樑之間微微下垂
  const dip = x => .035 * (Math.cos(x / HALF * PI * 2) - 1);
  for (let i = 0; i < strips; i++) {
    const x = -HALF + i * w, hex = cloth[i % 2];
    for (let j = 0; j < rows; j++) { const a = j / rows, b = (j + 1) / rows; p.face(hex, [[x, roof(a) + dip(x), zAt(a)], [x, roof(b) + dip(x), zAt(b)], [x + w, roof(b) + dip(x + w), zAt(b)], [x + w, roof(a) + dip(x + w), zAt(a)]], { vary:.015, glow:.05 }); }
    for (const [t, s] of [[1, 1], [0, -1]]) {
      const z = zAt(t), y = roof(t), l = y + dip(x), r = y + dip(x + w), o = { vary:.02, glow:.06, sway:(X, Y) => max(0, y - Y) * .14 };
      const tip = who === 'dorn' ? [[x + w / 2, y - .27, z + s * .02]] : [[x + w * .2, y - .23, z + s * .02], [x + w * .5, y - .26, z + s * .02], [x + w * .8, y - .23, z + s * .02]];
      p.face(hex, [[x, l, z], [x, y - .15, z + s * .01], ...tip, [x + w, y - .15, z + s * .01], [x + w, r, z]], o);
      if (fine && s > 0) p.face(trim, [[x, y - .13, z + .022], [x, y - .16, z + .022], [x + w, y - .16, z + .022], [x + w, y - .13, z + .022]], o);
    }
  }
  // 側面封布
  if (who !== 'mira') for (const s of [1, -1]) for (let j = 0; j < rows; j++) { const a = j / rows, b = (j + 1) / rows, y = roof(0) - .02; p.face(cloth[1], [[s * HALF, y, zAt(a)], [s * HALF, y, zAt(b)], [s * HALF, roof(b), zAt(b)], [s * HALF, roof(a), zAt(a)]], { vary:0, glow:.05 }); }
}

function frame(p, who, fine) {
  const { half, back, front, deskZ, deskD, deskW, rackX, rackW } = SIZE, { cloth, trim, paint } = STYLE[who], roof = ROOFS[who], top = z => roof((z - EDGE[0]) / (EDGE[1] - EDGE[0])) - .06;
  const board = fine ? p.slab : (hex, x, y, z, w, h, d) => p.box(hex, x, y, z, w, h, d);
  canopy(p, who, fine);
  for (const s of [1, -1]) for (const z of [back, front]) {
    const h = top(z); board(W.dark, s * half, h / 2, z, .12, h, .12, .015); board(W.stone, s * half, .08, z, .28, .16, .28, .03);
    if (fine) p.box(W.mid, s * (half - .2), h - .28, z, .05, .62, .05, { rz:s * -.78 });
  }
  for (const z of [back, front]) p.box(W.mid, 0, top(z) - .02, z, half * 2 + .2, .09, .09);
  for (const s of [1, -1]) {
    if (who === 'mira') { const a = top(back), b = top(front), len = front - back; p.box(W.mid, s * half, (a + b) / 2, (front + back) / 2, .07, .08, Math.hypot(len, a - b), { rx:Math.atan2(a - b, len) }); }
    else p.box(W.mid, s * half, top(front) - .03, (front + back) / 2, .07, .08, front - back);
    // 攤主兩側的矮板
    if (fine) for (let i = 0; i < 5; i++) p.box(i % 2 ? W.mid : W.warm, s * half, .5, back + .2 + i * .29, .04, .86 + (i % 3) * .015, .275); else p.box(W.mid, s * half, .5, back + .78, .04, .88, 1.45);
    p.box(W.dark, s * half, .95, back + .78, .08, .05, 1.5);
  }
  // 後牆木板和兩層貨架
  if (fine) for (let i = 0; i < 13; i++) p.box([W.mid, W.warm, '#9b7350'][i % 3], -1.68 + i * .28, 1.04, back - .02, .27, 2 + (i * 7 % 5) * .012, .035); else p.box(W.mid, 0, 1.04, back - .02, 3.6, 2, .035);
  for (const y of [.55, 1.05, 1.52]) { p.box(W.pale, 0, y, back + .17, 3.56, .04, .32); if (fine) for (const s of [-1.1, 0, 1.1]) p.box(W.dark, s, y - .08, back + .06, .04, .12, .12); }
  // 櫃台
  const dz = deskZ + deskD / 2 - .05;
  if (fine) for (let i = 0; i < 11; i++) p.box([W.warm, W.mid, W.pale][i % 3], -deskW / 2 + .17 + i * .276, .46, dz, .264, .84, .045); else p.box(W.mid, 0, .46, dz, deskW - .1, .84, .045);
  for (const s of [1, -1]) p.box(W.mid, s * (deskW / 2 - .06), .46, deskZ, .05, .84, deskD - .1);
  board(W.dark, 0, .07, dz + .015, deskW, .13, .07, .015); board('#c79a68', 0, .92, deskZ, deskW + .06, .075, deskD, .018);
  // 櫃面的長布，垂到前面
  const zf = deskZ + deskD / 2 + .008;
  p.box(cloth[0], 0, .963, deskZ, 1.05, .012, deskD + .02, { vary:0 }); p.face(cloth[0], [[-.525, .966, zf], [-.525, .5, zf + .012], [0, .34, zf + .02], [.525, .5, zf + .012], [.525, .966, zf]], { vary:0 });
  if (fine) { p.face(trim, [[-.525, .56, zf + .018], [-.525, .5, zf + .018], [0, .34, zf + .026], [0, .4, zf + .026]], { vary:0 }); p.face(trim, [[0, .4, zf + .026], [0, .34, zf + .026], [.525, .5, zf + .018], [.525, .56, zf + .018]], { vary:0 }); }
  // 左右階梯貨架，向前逐級降低
  for (const s of [1, -1]) for (const [z, y] of TIERS) {
    if (fine) { for (const k of [1, -1]) p.box(W.dark, s * rackX + k * (rackW / 2 - .03), y / 2, z + .17, .05, y, .05); for (const h of y > .5 ? [.25, .55, .82] : [.3, .7]) p.box(W.warm, s * rackX, y * h, z + .2, rackW, .09, .025); p.tray(s * rackX, y, z, rackW - .03, .44); }
    else { p.box(W.warm, s * rackX, y / 2, z, rackW, y, .44); }
  }
  // 招牌在篷頂前沿之上
  const y = roof(1) + .42, z = .56, o = { rx:.07 };
  for (const s of [1, -1]) p.rod('#3b444d', s * .8, y - .3, z - .05, .022, .55, 6);
  p.box(W.dark, 0, y, z - .035, SIGN.w + .1, SIGN.h + .1, .05, o);
  if (fine) for (const s of [1, -1]) { p.box(trim, 0, y + s * (SIGN.h / 2 + .025), z + s * .02, SIGN.w + .12, .045, .06, o); p.box(trim, s * (SIGN.w / 2 + .035), y, z, .045, SIGN.h + .09, .06, o); }
  const g = new THREE.PlaneGeometry(SIGN.w, SIGN.h), uv = g.attributes.uv, row = Object.keys(STYLE).indexOf(who);
  for (let i = 0; i < 4; i++) uv.setY(i, 1 - (row + 1 - uv.getY(i)) * .25);
  p.add(g, '#ffffff', 0, y, z + .001, { ...o, uv:true, vary:0, glow:.3, shade:() => 1.45 });
  // 簷下兩盞燈
  const hook = roof(1) - .2;
  for (const s of [1, -1]) { p.rod('#3b444d', s * 1.42, (hook + top(front)) / 2, front + .12, .01, top(front) - hook + .06, 4); if (fine) p.lantern(s * 1.42, hook, front + .12, 1); else p.box('#ffe3a6', s * 1.42, hook - .33, front + .12, .19, .24, .19, { glow:3 }); }
  if (fine) p.lantern(0, top(-1.7), -1.7, .9);
  return { signTop:y + SIGN.h / 2 + .05, signZ:z, top, paint };
}

const SHELF = [.57, 1.07, 1.54], DESK = .96;
const GOODS = {
  mira(p, f) {
    const { random:r } = p, bz = SIZE.back + .17, rack = (s, k) => [s * SIZE.rackX, TIERS[k][1], TIERS[k][0]];
    // 貨架：圓黑麵包、長麵包、牛奶
    for (let i = 0; i < 8; i++) p.round(-1.52 + i * .435, SHELF[2] + .07, bz, .125 + r() * .015, i % 3 ? '#70472a' : '#8a5a33', r() * 3);
    for (let i = 0; i < 8; i++) p.loaf(-1.5 + i * .43, SHELF[1] + .075, bz, .34, ['#c98a45', '#b87637', '#d79c55'][i % 3], .5 + r() * .4);
    for (let i = 0; i < 12; i++) p.milk(-1.55 + i * .282, SHELF[0], bz + (i % 2) * .06 - .03, .95);
    // 階梯貨架，每盤一種
    let [x, y, z] = rack(-1, 0); for (let i = 0; i < 6; i++) p.round(x - .2 + (i % 3) * .2, y + .1 + (i < 3 ? .035 : -.03), z + (i < 3 ? -.1 : .11), .1, '#6d4529', i);
    [x, y, z] = rack(-1, 1); for (let i = 0; i < 5; i++) p.loaf(x - .22 + i * .11, y + .08, z, .32, i % 2 ? '#d79c55' : '#c98a45', PI / 2 + .1 * r());
    [x, y, z] = rack(-1, 2); for (let i = 0; i < 9; i++) p.ball(i % 2 ? '#dba75c' : '#cf9348', x - .2 + (i % 3) * .2, y + .07 + (1 - (i / 3 | 0)) * .035, z - .13 + (i / 3 | 0) * .13, .15, .11, .13, 8, 5);
    [x, y, z] = rack(1, 0); for (let i = 0; i < 6; i++) p.cream(x - .2 + (i % 3) * .2, y + .03 + (i < 3 ? .035 : -.03), z + (i < 3 ? -.1 : .11), 1.15);
    [x, y, z] = rack(1, 1); for (let i = 0; i < 4; i++) { const a = x - .16 + (i % 2) * .32, b = z - .1 + (i >> 1) * .2, h = y + .05 - (i >> 1) * .06; p.lathe('#c98a45', [[.09, 0], [.13, .06], [.115, .06], [0, .045]], 10, a, h, b); p.ball(['#c33b35', '#e8a531', '#7a3e78', '#c33b35'][i], a, h + .05, b, .21, .05, .21, 9, 4, { gloss:.6 }); }
    [x, y, z] = rack(1, 2); for (let i = 0; i < 6; i++) p.milk(x - .2 + (i % 3) * .2, y + .02 + (i < 3 ? .035 : -.03), z + (i < 3 ? -.1 : .11), 1);
    // 櫃面：長棍籃、切開的麵包和奶油
    p.basket(-1.17, DESK, -1.7, .2, .26); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = .035 * Math.sqrt(i); p.stick(-1.17 + q * sin(a), DESK + .38 + r() * .05, -1.7 + q * cos(a), .42, q * cos(a) * 2.2, -q * sin(a) * 2.2); }
    p.box('#c49a66', 1.02, DESK + .015, -1.62, .56, .03, .36, { ry:.12 }); p.round(1.12, DESK + .09, -1.64, .12, '#6d4529', .4); for (let i = 0; i < 3; i++) p.box('#a87a4c', .83 + i * .035, DESK + .07, -1.58, .018, .1, .17, { rz:.4 + i * .2 }); p.cream(.66, DESK, -1.5, 1.25);
    p.milk(1.42, DESK, -1.78, 1.3); p.milk(1.3, DESK, -1.86, 1.1);
    // 招牌上的麵包
    p.loaf(0, f.signTop + .13, f.signZ, .62, '#d08f47', 0);
    // 麵粉袋和木桶
    p.sack(2.2, 0, -.55, .25, '#e4d8bd', '#fbf8f0'); p.sack(2.24, 0, -1.12, .23, '#d8c9a6', '#fbf8f0'); p.barrel(-2.24, 0, -.75, .27, .72); p.basket(-2.24, .7, -.75, .24, .16); for (let i = 0; i < 5; i++) p.ball('#cf9348', -2.24 + .12 * sin(i * 1.26), .86, -.75 + .12 * cos(i * 1.26), .15, .11, .15, 7, 5);
  },
  dorn(p, f) {
    const { random:r } = p, bz = SIZE.back + .17, rack = (s, k) => [s * SIZE.rackX, TIERS[k][1], TIERS[k][0]], dyes = ['#3f6f9e', '#b5483c', '#d9a441', '#4e8a63', '#7d5c98', '#d8cfb8'];
    // 貨架：布匹、陶罐、提燈
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) p.cloth(-1.5 + i * .14 + j * .07, SHELF[0] + .065 + j * .11, bz, dyes[(i + j) % 6], .3);
    for (let i = 0; i < 6; i++) p.jar(-.35 + i * .34, SHELF[0], bz, .11, .3, ['#a9603c', '#6f93a6', '#c9b27a'][i % 3]);
    for (let i = 0; i < 4; i++) p.lantern(-1.45 + i * .36, SHELF[1] + .435, bz, .9, .5);
    for (let i = 0; i < 4; i++) for (const k of [-.065, .065]) p.boot(.2 + i * .4 + k, SHELF[1], bz, 1, ['#7a4d2e', '#54402f', '#8c5d36', '#64422c'][i], .1);
    for (let i = 0; i < 5; i++) { const x = -1.5 + i * .3; p.lathe(['#9aa3a8', '#b87a4a'][i % 2], [[0, 0], [.09, 0], [.12, .03], [.125, .13], [.11, .13], [.1, .04]], 11, x, SHELF[2], bz, { gloss:.75 }); p.box('#3b444d', x + .16, SHELF[2] + .11, bz, .12, .02, .03); }
    for (let i = 0; i < 9; i++) p.box(['#8c3b32', '#35597f', '#4f6b3c', '#a87a35'][i % 4], .2 + i * .075, SHELF[2] + .12, bz, .055, .22 + (i % 3) * .02, .17, { rz:i === 8 ? -.2 : 0 }); p.rope(1.25, SHELF[2] + .03, bz, .12); p.rope(1.55, SHELF[2] + .03, bz, .11);
    // 階梯貨架
    let [x, y, z] = rack(-1, 0); for (let i = 0; i < 3; i++) for (const k of [-.05, .05]) p.boot(x - .2 + i * .2 + k, y + .045, z - .02, .92, ['#8c5d36', '#54402f', '#7a4d2e'][i], .05);
    [x, y, z] = rack(-1, 1); for (let i = 0; i < 4; i++) p.cloth(x - .21 + i * .14, y + .08, z, dyes[i + 1], .38, PI / 2 + .3);
    [x, y, z] = rack(-1, 2); for (let i = 0; i < 6; i++) { p.rod('#8a6443', x - .24 + i * .095, y + .06, z + .02, .013, .34, 5, { rx:PI / 2 + .3 }); p.box('#8f9aa0', x - .24 + i * .095, y + .1, z - .14, i % 2 ? .07 : .03, .03, .1, { rx:.3, gloss:.7 }); }
    [x, y, z] = rack(1, 0); for (let i = 0; i < 3; i++) p.lantern(x - .2 + i * .2, y + .47, z, .88, .5);
    [x, y, z] = rack(1, 1); p.rope(x - .15, y + .05, z, .12); p.rope(x + .16, y + .05, z, .12);
    [x, y, z] = rack(1, 2); for (let i = 0; i < 12; i++) p.rod('#f2e6c4', x - .25 + i * .045, y + .05, z, .018, .3, 6, { rx:PI / 2 + .3 });
    // 櫃面：天平、書、提燈
    p.rod('#b98c42', 1.08, DESK + .2, -1.68, .014, .4, 6, { gloss:.8 }); p.lathe('#b98c42', [[.1, 0], [.09, .02], [.02, .04]], 10, 1.08, DESK, -1.68, { gloss:.8 }); p.box('#b98c42', 1.08, DESK + .38, -1.68, .46, .018, .02, { rz:.08, gloss:.8 });
    for (const s of [1, -1]) { const h = DESK + .16 + s * .018; p.lathe('#c79a4b', [[0, 0], [.07, .01], [.09, .035]], 10, 1.08 + s * .22, h, -1.68, { gloss:.8 }); for (const k of [1, -1]) p.box('#6f5a34', 1.08 + s * .22 + k * .04, h + .13, -1.68, .006, .21, .006, { rz:k * .38 }); }
    p.box('#8c3b32', -.8, DESK + .03, -1.62, .3, .05, .22, { ry:.2 }); p.box('#35597f', -.8, DESK + .075, -1.62, .26, .04, .2, { ry:-.1 }); p.lantern(-1.25, DESK + .53, -1.7, 1.1, 1.6); p.jar(1.43, DESK, -1.86, .07, .2, '#6f93a6');
    // 橫樑掛繩圈和鍋
    p.box(W.mid, 0, 2.34, -1.28, 3.6, .05, .05); for (const x of [-1.5, -1.12]) p.rope(x, 2.19, -1.28, .12, 1); for (const x of [1.12, 1.5]) { p.lathe('#59646b', [[0, 0], [.12, 0], [.14, .05], [.12, .05]], 11, x, 2.12, -1.28, { gloss:.6, rx:PI / 2 }); p.box('#3b444d', x, 2.27, -1.26, .025, .16, .02); }
    p.lantern(0, f.signTop + .5, f.signZ, 1);
    p.barrel(-2.24, 0, -.62, .28, .86); for (let i = 0; i < 5; i++) p.rod(i % 2 ? '#8a6443' : '#b08a5e', -2.24 + .1 * sin(i * 1.26), 1.05, -.62 + .1 * cos(i * 1.26), .016, .9, 5, { rx:.1 * cos(i * 1.26), rz:-.1 * sin(i * 1.26) });
    p.slab(W.mid, 2.25, .27, -.95, .56, .54, .56, .02); p.slab(W.warm, 2.22, .73, -.98, .42, .38, .42, .02, { ry:.3 }); for (const h of [.12, .42]) p.box(W.pale, 2.25, h, -.95, .59, .07, .59);
  },
  selka(p, f) {
    const { random:r } = p, bz = SIZE.back + .17, rack = (s, k) => [s * SIZE.rackX, TIERS[k][1], TIERS[k][0]];
    // 貨架：紅色藥水、藥罐、盆栽
    for (let i = 0; i < 15; i++) p.potion(-1.6 + i * .228, SHELF[1], bz + (i % 2) * .08 - .04, 1.15, i % 5 === 4 ? '#3f8fb5' : i % 5 === 2 ? '#d98a2b' : '#c62f38');
    for (let i = 0; i < 10; i++) p.jar(-1.55 + i * .345, SHELF[0], bz, .1, .27 + (i % 3) * .03, ['#d9d2b4', '#7fa56a', '#a9603c', '#8fb0ae'][i % 4]);
    for (let i = 0; i < 6; i++) p.plant(-1.5 + i * .6, SHELF[2], bz, .95, ['#4f8f45', '#5f9f6a', '#6f9a3c'][i % 3], ['#f4e9a6', '#b79be0', null][i % 3]);
    // 階梯貨架：蘑菇、根莖、花草、藥水
    let [x, y, z] = rack(-1, 0); for (let i = 0; i < 6; i++) p.potion(x - .2 + (i % 3) * .2, y + .03 + (i < 3 ? .035 : -.03), z + (i < 3 ? -.1 : .11), 1.25, '#c62f38');
    [x, y, z] = rack(-1, 1); for (let i = 0; i < 8; i++) { const a = x - .22 + (i % 4) * .147, b = z - .09 + (i >> 2) * .18, h = y + .04 - (i >> 2) * .055; p.rod('#efe3c8', a, h + .03, b, .02, .07, 6); p.ball(i % 3 ? '#b5613c' : '#d9b071', a, h + .075, b, .12, .075, .12, 7, 3); }
    [x, y, z] = rack(-1, 2); for (let i = 0; i < 9; i++) p.add(new THREE.ConeGeometry(.032, .24, 6), i % 2 ? '#d98a4a' : '#e6d3a4', x - .24 + i * .06, y + .06, z, { rx:PI / 2 + .3 });
    for (let k = 0; k < 3; k++) { [x, y, z] = rack(1, k); for (let i = 0; i < 3; i++) p.plant(x - .2 + i * .2, y - .01, z, .85, ['#4f8f45', '#6f9a3c', '#5f9f6a'][(i + k) % 3], [['#f4f0ff', '#cfd9ff', '#f4f0ff'], ['#b79be0', '#e58aa8', '#b79be0'], ['#f2c84a', '#f7f3ea', '#f2c84a']][k][i]); }
    // 櫃面：研缽、秤好的月見草、藥水
    p.lathe('#c9c2b2', [[0, 0], [.09, 0], [.08, .03], [.14, .15], [.115, .15], [.05, .06], [0, .05]], 12, .98, DESK, -1.66); p.rod('#e2dccd', 1.05, DESK + .17, -1.66, .02, .26, 7, { rz:-.5 });
    p.box('#e8dfc6', -1.02, DESK + .006, -1.62, .56, .012, .36, { ry:-.1 }); for (let i = 0; i < 12; i++) { const a = -1.22 + i * .034, b = -1.62 + (r() - .5) * .1; p.face(i % 3 ? '#5c9a5e' : '#7db878', [[a, DESK + .02, b + .13], [a - .02, DESK + .045, b], [a, DESK + .03, b - .14], [a + .02, DESK + .045, b]]); if (i % 2) p.ball('#e6ecff', a, DESK + .05, b - .14, .05, .035, .05, 5, 3, { glow:.35 }); }
    for (let i = 0; i < 4; i++) p.potion(1.24 + (i % 2) * .15, DESK, -1.84 + (i >> 1) * .15, 1.2, i === 1 ? '#3f8fb5' : '#c62f38');
    // 倒掛的草束
    p.box(W.mid, 0, 2.34, -1.28, 3.6, .05, .05); [-1.6, -1.34, -1.08, -.82, .82, 1.08, 1.34, 1.6].forEach((x, i) => p.bundle(x, 2.32, -1.28, ['#6f8f4a', '#7f8f52', '#5d8752'][i % 3], ['#b79be0', '#f2c84a', null, '#f4f0ff'][i % 4], .95));
    // 沿前沿和立柱攀爬的藤葉
    for (let i = 0; i < 110; i++) {
      const s = i % 2 ? 1 : -1, up = i < 70, t = r(), x = up ? s * (1.85 + (r() - .5) * .2) : (t - .5) * 4.1, y = up ? .2 + t * 2.3 : ROOFS.selka(1) + .03 + r() * .1, z = up ? SIZE.front + .07 + (r() - .3) * .09 : EDGE[1] - r() * .24, a = r() * 6.28, w = .055 + r() * .035;
      p.face(i % 4 ? '#4f8f45' : '#79ad4c', [[x, y, z], [x + w * cos(a), y - w * .5, z + .05 + w * .3 * sin(a)], [x + w * .3, y - w * 1.5, z + .06], [x - w * .8 * cos(a), y - w * .7, z + .045]], { sway:.006 });
      if (i % 9 === 0) p.ball('#f7f3ea', x, y, z + .07, .07, .05, .05, 6, 4);
    }
    // 招牌上的葉
    for (const a of [-.75, 0, .75]) { const u = sin(a), v = cos(a), y = f.signTop - .02; for (const k of [0, .02]) p.face(a ? '#6fae5a' : '#8cc46c', [[0, y, f.signZ + k], [u * .22 + v * .09, y + v * .22 - u * .09, f.signZ + .04 - k], [u * .42, y + v * .42, f.signZ + k], [u * .22 - v * .09, y + v * .22 + u * .09, f.signZ + .04 - k]], { glow:.3 }); }
    p.plant(-2.22, 0, -.35, 2.1, '#4f8f45', '#f4f0ff'); p.plant(-2.25, 0, -1, 2.5, '#5f9f6a', '#b79be0'); p.plant(2.22, 0, -.4, 2.3, '#6f9a3c', '#f2c84a'); p.sack(2.24, 0, -1.05, .24, '#d8c9a6', '#7f9a55');
  },
};

export function buildStand(p, who) { GOODS[who](p, frame(p, who, true)); return p.finish(); }
// 遠處用。貨品只留色塊
export function buildFar(p, who) {
  frame(p, who, false);
  const tones = { mira:['#c98a45', '#6d4529', '#f2ecdc'], dorn:['#3f6f9e', '#7a4d2e', '#d9a441'], selka:['#4f8f45', '#c62f38', '#b79be0'] }[who];
  for (const s of [1, -1]) TIERS.forEach(([z, y], i) => p.box(tones[(i + (s > 0 ? 1 : 0)) % 3], s * SIZE.rackX, y + .07, z, .55, .13, .34));
  SHELF.forEach((y, i) => { for (const x of [-1.15, 0, 1.15]) p.box(tones[(i + (x ? 1 : 0)) % 3], x, y + .09, SIZE.back + .17, 1, .18, .2); });
  for (const s of [1, -1]) { p.box(tones[1], s * 1.1, DESK + .1, SIZE.deskZ, .5, .18, .3); p.box(W.mid, s * 2.24, .36, -.8, .46, .7, .75); }
  return p.finish();
}

// 碰撞，局部座標 [x, z, 闊, 深, 高]
export const BLOCKS = [
  [0, SIZE.deskZ, SIZE.deskW + .06, SIZE.deskD, .96], [0, SIZE.back + .15, 3.9, .36, 2.05],
  ...[1, -1].flatMap(s => [[s * SIZE.rackX, -.55, SIZE.rackW, 1.42, 1], [s * SIZE.half, -2.65, .14, 1.6, 1], [s * SIZE.half, SIZE.front, .2, .2, 2.2], [s * 2.24, -.8, .56, .95, .8]]),
];
