// 從溪橋到霍倫卡。南坡種啤酒花，村口鴿舍收信，窗前種花。
import * as THREE from 'three';
import { vergeKit } from './village-verge.js';
import { leaf, flowers } from '../../shared/villages/horunka-house.js';
import { LEAF, WOOD, STONE, TILE, PLASTER, METAL } from '../../shared/villages/horunka-tools.js';

const { PI, sin, cos } = Math;
const oak = '#71442b', trim = '#482f21', cream = '#f2daaa', violet = '#995091', red = '#ca4b39';
export function approach(kit, skin, g) {
  const road = vergeKit(kit, skin, g, 2790);
  // 棚架兩端落在粗樁上，藤蔓循拉繩向上攀。
  function hops({ m, post, patch, edge, rng, pick }, x, z, angle, n, h) {
    const at = i => [x + i * cos(angle), z - i * sin(angle)];
    let prev;
    for (let i = 0; i <= n; i++) {
      const [u, v] = at(i * 3.65), y = post(u, v, h + rng() * .26, .12, oak);
      if (prev) {
        m.rod(prev, [u, y - .18, v], .13, .16, oak);
        for (let j = 0; j < 3; j++) {
          const t = (j + .5) / 3, [a, b] = at((i - 1 + t) * 3.65), low = g(a, b), top = prev[1] * (1 - t) + (y - .18) * t;
          m.rod([a, low, b], [a, top, b], .035, .035, '#ab8a56');
          const height = top - low, green = pick(['#7d9d34', '#4e7a2c', '#608736']);
          for (let l = 0; l < 50; l++) {
            const k = l / 50, q = l * 2.39, r = .13 + .11 * sin(k * 12);
            leaf(m, a + sin(q) * r, low + k * height, b + cos(q) * r, .42 + rng() * .42, .31 + rng() * .32, q, .35 - rng() * .86, green, { extra:.024 });
            if (l > 11 && l % 4 === 0) m.add(new THREE.OctahedronGeometry(.09).scale(1, 1.85, 1), '#bfd264', { x:a + .35 * sin(q), y:low + k * height - .1, z:b + .35 * cos(q), surf:LEAF, extra:.024 });
          }
        }
      }
      prev = [u, y - .18, v];
      patch(u, v, 1.2, .83 + rng() * .47, i % 2 ? cream : violet);
    }
    edge(x, z, angle, 5 * n);
  }
  road.section(k => {
    hops(k, -8, 274, 2.26, 4, 3.7);
    hops(k, -4, 272, 2.26, 3, 3.1);
    k.patch(-22, 264, 1.9, 1.4, violet, 23);
    k.patch(-30, 241, 2.4, 1.2, cream);
    k.edge(-29, 244, 2.02, 17);
    for (const [u, v, h] of [[-41, 237, 1.6], [-43, 234, 1.2], [-45, 230, 1.9], [-35, 225, 1.15]]) k.patch(u, v, 1.68, h, '#a7773a', 19);
  });
  road.section(k => {
    k.patch(-50, 186, 2.6, 1.3, violet, 24);
    k.edge(-49, 190, 1.68, 26);
    hops(k, -37, 178, 1.42, 4, 4.5);
    hops(k, -33, 176, 1.42, 3, 3.7);
    k.patch(-36, 180, 1.5, 1.45, cream, 18);
    // 壞車旁卸下的短木，斷面朝向來路。
    for (let i = 0; i < 5; i++) {
      const x = -42.6 + i * .47, z = 128 + i * .13, y = g(x, z);
      k.solid(x, z, .25, .91); k.solid(x + .17, z - .64, .25, .91);
      for (let j = 0; j < (i < 4 ? 2 : 1); j++) {
        const u = x + j * .22, v = z + .22 * k.rng(), h = y + .21 + j * .4;
        k.m.rod([u + .24, h, v - 1.04], [u - .06, h, v + .16], .49, .49, '#60452f', { round:9 });
        k.m.rod([u - .06, h, v + .16], [u - .066, h, v + .18], .42, .42, '#e0af76', { round:9 });
      }
    }
    k.patch(-45, 143, 1.4, 1.35, violet);
    k.edge(-45, 142, 1.31, 22);
    k.patch(-43, 136, 2.2, 1.69, red, 32);
    k.patch(-31.5, 127, 1.62, 1.64, red, 21);
    k.patch(-32, 133, 1.8, 1.24, cream);
    k.patch(-30, 129, 1.6, 1.56, violet);
  });
  road.section(({ m, solid, post, patch, edge }) => {
    const x = -6, z = 68, y = g(x, z);
    post(x, z, 5.85, .35, oak);
    solid(x, z, .62, .88); solid(x, z, 1.68, 9, 5.5);
    m.group(x, y, z, -.28, () => {
      m.drum(0, -.15, 0, .65, 1, '#918570', 8, .53, { surf:STONE });
      for (const h of [.88, 4.1, 4.4]) m.drum(0, h, 0, .41, .13, trim, 8, .41, { surf:WOOD });
      for (let i = 0; i < 8; i++) m.group(0, 0, 0, PI * i / 4, () => {
        m.rod([0, 4.32, .24], [0, 5.65, 1.38], .15, .19, oak);
        for (const h of [5.8, 6.84]) {
          m.box(0, h + .48, 1.25, 1.12, 1.03, .18, cream, { surf:PLASTER, extra:h + 1 });
          m.box(.55, h + .48, 1.32, .115, 1.05, .15, oak);
          m.box(0, h + .05, 1.39, 1.23, .13, .33, trim);
          m.box(0, h + .21, 1.52, .67, .085, .5, oak);
          m.add(new THREE.CircleGeometry(.21, 12), '#211b18', { y:h + .53, z:1.351 });
          m.box(0, h + .39, 1.352, .42, .29, .018, '#211b18', { surf:0 });
        }
      });
      m.drum(0, 5.53, 0, 1.49, .28, oak, 8, 1.67, { surf:WOOD });
      m.drum(0, 7.72, 0, 1.92, .21, trim, 8, 2.06, { surf:WOOD });
      for (let j = 0; j < 6; j++) {
        const r = 2.12 - .31 * j;
        m.drum(0, 7.9 + j * .38, 0, r, .42, j % 2 ? '#a34a30' : '#b85c39', 8, r - .39, { surf:TILE });
      }
      m.drum(0, 10, 0, .09, 1.42, trim, 8);
      m.add(new THREE.IcosahedronGeometry(.23, 1), '#d4a04a', { y:10.38, surf:METAL });
      m.sheet(9, 1, (u, v) => [u * 2.1, 10.66 + v * .77 * (1 - u) + .15 * sin(6 * u), sin(u * 7) * .21, u, v], '#bc482d', { surf:8, extra:.06 });
    });
    edge(-11, 75, 1.25, 19); edge(-23, 71, 1.24, 14);
    for (const [u, v, r, h] of [[-6, 68, 2.3, 1.58], [-10, 73, 1.6, 1], [-8, 63, 1.9, 1.4], [-24, 72, 1.7, 1.4], [-20, 65, 2.6, 1.62], [-19, 61, 1.6, 1]]) patch(u, v, r, h, h > 1.3 ? violet : cream, 19);
  }, 262);
  road.section(({ m, rng, patch, edge, pebble, solid }) => {
    for (const [x, z, a, n] of [[-15.6, 39, 1.2, 14], [-4.9, 47, 1.27, 10], [4, 21, 1.23, 12], [-23, 3.5, -.38, 9], [-19, -6, .4, 8], [-6, -12, .05, 10], [6, 4, -.29, 8]]) edge(x, z, a, n);
    for (const [x, z, h] of [[-15, 36, 1.44], [-13, 30, 1], [-4, 44, 1.35], [4, 20, 1.14], [6, 14, .88], [-20, 5, .98], [-22, -5, 1.2], [-6, -12, 1.36], [7, 4, 1.16], [-17, 8, 1.3], [-4.7, 5.8, .7], [5.1, -8.6, .82]]) patch(x, z, 1.43, h, h > 1.18 ? red : violet, 16);
    for (let i = 0; i < 121; i++) {
      const a = rng() * PI * 2, r = .76 + .3 * rng();
      pebble(-10 + 15.5 * r * cos(a), -3 + 12.5 * r * sin(a), .09 + .14 * rng(), .065 + .05 * rng(), .14, a);
    }
    // 藤蔓沿原有橫欄生長，低於樁頭。花團聚在向陽的一端。
    for (const [x, z, u, v] of [[-12.6, 30.5, -15.5, 38], [-3.4, 41, -5.6, 47], [6.2, 14.6, 3.6, 21]]) {
      for (let i = 0; i < 42; i++) {
        const t = i / 42, a = x + (u - x) * t, b = z + (v - z) * t;
        const h = g(a, b) + .81 + .1 * sin(15 * t);
        for (let j = 0; j < 9; j++) leaf(m, a, h - j * .07, b, .35 + rng() * .21, .24, 2.4 * j + i, .48 - j * .12, j % 3 ? '#4c7a34' : '#78a141');
        if (sin(t * 17) > -.3) flowers(m, rng, .5, k => [a + k * .47 - .23, h - .07, b + k * .13], 5, i % 4 ? red : '#ecab55');
      }
    }
    patch(-10.9, 20.4, 2.15, 1.38, red, 29);
    patch(-8.9, 19.6, 1.2, .97, cream, 18);
    edge(-12, 22.5, .38, 9);
    // 井架兩端各懸一個舊藤籃，繫繩避開汲水用的轉柄。
    m.group(-10.5, 0, -4.5, .35, () => {
      for (const s of [-1, 1]) {
        const x = s * 1.34, z = s * .92;
        for (const a of [-1, 1]) m.rod([x, 2.55, z], [x + a * .26, 1.91, z], .021, .021, '#b1905a');
        m.lathe(x, 1.64, z, [[.01, 0], [.18, .01], [.31, .23], [.32, .29], [.29, .29]], '#a37141', 12, { surf:WOOD });
        for (const h of [.08, .14, .2, .26]) m.add(new THREE.TorusGeometry(.183 + h * .51, .019, 4, 12).rotateX(PI / 2), '#d49d63', { x, y:1.64 + h, z });
        flowers(m, rng, .55, t => [x + (t - .5) * .55, 1.91, z + .15 * sin(t * 20)], 18, red);
        for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) {
          const a = i * .79;
          leaf(m, x + sin(a) * .29, 1.94 - j * .058, z + cos(a) * .29, .19, .14, a + .63 * sin(j * 4), -.77, i % 2 ? '#6b9137' : '#9da944');
        }
      }
    });
    // 屋窗下的木槽與垂藤，低於窗臺，保留入門通道。
    for (const [x, z, a, w] of [[-26.14, -2.56, 1.57, 1.8], [-26.14, 2.56, 1.57, 1.65], [7.60, 27.88, -1.36, 1.94], [4.8, 52.16, -1.78, 1.63], [18.6, -3.3, -1.57, 2.3]]) {
      m.group(x, g(x, z), z, a, () => {
        m.box(0, .57, 0, w, .35, .37, oak);
        for (const s of [-1, 1]) {
          m.box(s * w * .37, .3, 0, .11, .72, .28, trim);
          m.box(0, .57 + s * .14, .2, w + .06, .06, .06, '#b08051');
        }
        flowers(m, rng, w, t => [(t - .5) * w, .74, rng() * .2], 17, x > 0 ? violet : red);
        for (let i = 0; i < 4; i++) {
          const u = w * (.5 - i / 3) * .9;
          for (let j = 0; j < 8; j++) leaf(m, u, .78 - .036 * j, .23, .21, .14, j * 2.4, -.55, '#5d8a38');
        }
      });
      for (let j = -1; j <= 1; j++) {
        const u = x + cos(a) * j * w * .35, v = z - sin(a) * j * w * .35;
        solid(u, v, .24, .76);
      }
    }
    // 門楣兩束藤花垂到木牌外側，保留標誌、燈籠與中央淨高。
    m.group(-11.8, 0, 57.5, Math.atan2(-4.3, 15.5), () => {
      for (const s of [-1, 1]) {
        for (let i = 0; i < 18; i++) {
          const x = s * (1.32 + i * .198), length = .26 + .84 * (.54 + .46 * cos(i * .71)) + rng() * .27;
          for (let j = 0; j < 9; j++) {
            const y = 4.81 - j / 9 * length;
            leaf(m, x, y, .5 + .07 * cos(i), .41 - .014 * j, .21, j * 2.4, -.55, j % 3 ? '#588335' : '#88ab41');
          }
          if (i % 2) flowers(m, rng, .2, t => [x, 4.48 - length * t, .72], 7, '#db9760');
        }
      }
    });
  }, 105);
  return road;
}
