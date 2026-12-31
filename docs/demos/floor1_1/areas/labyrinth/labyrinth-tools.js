// 迷宮塔的建模工具。座標以塔心為原點，+Z 為正門（南），y 為世界高度，單位公尺。
import * as THREE from 'three';
import { maker } from '../../shared/villages/horunka-tools.js';

const { sqrt, min, max, sin, cos, PI } = Math;
export const CENTRE = [420, -1130], GROUND = 3, BAYS = 24, STEP = PI * 2 / BAYS, HALF = Math.tan(STEP / 2);
// 表面種類。extra 為遮蔽的深淺，0 為開闊，1 為最暗；藤葉的 extra 為由根到末端的比例
export const CARVED = 0, BLOCK = 1, SLAB = 2, GLASS = 3, METAL = 4, IVY = 5, RUNE = 6;
export const TONE = { wall:'#a5b2be', pale:'#d0d5d6', dark:'#7f8d9b', deep:'#566576', warm:'#c1bcae', ivy:'#7b9450', ivyDark:'#5f7c46', blue:'#36aaff', amber:'#ffb066' };

// 尖拱的輪廓，由左腳經拱頂到右腳
export function arch(x, hw, foot, spring, n = 5) {
  const c = hw * .5, r = hw + c, top = Math.acos(c / r), left = [[x - hw, foot]];
  for (let i = 0; i <= n; i++) { const a = top * i / n; left.push([x + c - r * cos(a), spring + r * sin(a)]); }
  return [...left, ...left.slice(0, -1).reverse().map(([u, v]) => [2 * x - u, v])];
}
export const apex = (hw, spring) => spring + hw * sqrt(2);

export function mason(random, inside = false) {
  const o = maker(random, inside);
  // 多個四邊形或三角形。點由正面看為逆時針
  function faces(list, hex, more = {}) {
    const v = [];
    for (const f of list) for (const i of f.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) v.push(...f[i]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.length, 3));
    o.add(g, hex, { surf:BLOCK, ...more });
  }
  // 靠牆的石塊，不畫背面和底面。zf 為正面，可向上收窄或外挑
  function block(x, y0, y1, zb, zf0, zf1, w0, w1, hex, { under = false, ...more } = {}) {
    const a = w0 / 2, b = w1 / 2, p = [[x - a, y0, zf0], [x + a, y0, zf0], [x + b, y1, zf1], [x - b, y1, zf1]], q = [[x - a, y0, zb], [x + a, y0, zb], [x + b, y1, zb], [x - b, y1, zb]];
    const f = [p, [p[1], q[1], q[2], p[2]], [q[0], p[0], p[3], q[3]], [p[3], p[2], q[2], q[3]]];
    if (under) f.push([q[0], q[1], p[1], p[0]]);
    faces(f, hex, more);
  }
  // 有孔的牆面，孔的側壁深 depth
  function pierced(outline, holes, z, depth, hex, more = {}) {
    const shape = new THREE.Shape(outline.map(p => new THREE.Vector2(...p)));
    for (const h of holes) shape.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p))));
    o.add(new THREE.ShapeGeometry(shape).translate(0, 0, z), hex, { surf:BLOCK, ...more });
    if (depth) for (const h of holes) reveal(h, z, depth, hex, more);
  }
  function reveal(line, z, depth, hex, { open = false, ...more } = {}) {
    const f = [];
    for (let i = 0; i < line.length - (open ? 1 : 0); i++) {
      const a = line[i], b = line[(i + 1) % line.length];
      f.push([[...b, z], [...b, z - depth], [...a, z - depth], [...a, z]]);
    }
    faces(f, hex, { ...more, extra:max(.3, more.extra ?? 0) });
  }
  // 兩條相同點數的輪廓之間的帶，正面和外側有厚度
  function band(outer, inner, z, depth, hex, more = {}) {
    const f = [];
    for (let i = 1; i < outer.length; i++) {
      const a = outer[i - 1], b = outer[i], c = inner[i], d = inner[i - 1];
      f.push([[...a, z], [...d, z], [...c, z], [...b, z]]);
      if (depth) f.push([[...a, z - depth], [...a, z], [...b, z], [...b, z - depth]], [[...d, z], [...d, z - depth], [...c, z - depth], [...c, z]]);
    }
    faces(f, hex, { surf:CARVED, ...more });
  }
  const panel = (line, z, hex, more = {}) => o.add(new THREE.ShapeGeometry(new THREE.Shape(line.map(p => new THREE.Vector2(...p)))).translate(0, 0, z), hex, { surf:BLOCK, ...more });
  // 落石：削去數角的石塊
  function rubble(x, y, z, s, hex = TONE.wall, more = {}) {
    const g = new THREE.IcosahedronGeometry(.62, 0), p = g.attributes.position, k = random() * 20, sx = s * (.8 + .7 * random()), sy = s * (.55 + .4 * random()), sz = s * (.7 + .5 * random());
    for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), f = 1 + .22 * sin(a * 9 + k + b * 5) * cos(c * 8 + k); p.setXYZ(i, a * f * sx, b * f * sy, c * f * sz); }
    o.add(g, hex, { surf:CARVED, tone:.3, x, y:y + sy * .25, z, ry:random() * 6.3, rz:(random() - .5) * .8, ...more });
  }
  // 垂藤：由 y 向下 long 公尺，寬 wide，邊緣不齊
  function ivy(x, y, z, wide, long, { up = false, lean = 0 } = {}) {
    const k = random() * 30;
    o.sheet(5, 5, (u, v) => {
      const t = up ? v : 1 - v, w = wide * (1 - .55 * t * t) * (1 + .16 * sin(t * 9 + k)), s = (u - .5) * w + .5 * sin(t * 3 + k) * t;
      return [x + s, up ? y + t * long : y - t * long, z + .18 * sin(u * 7 + k) + .12 * sin(t * 11 + k) + lean * t, s + k, t * long];
    }, random() < .5 ? TONE.ivy : TONE.ivyDark, { surf:IVY, tone:.2, extra:b => min(1, b / long) });
  }
  return { ...o, random, spread:(a, b) => a + (b - a) * random(), faces, block, pierced, reveal, band, panel, rubble, ivy };
}
