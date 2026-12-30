// 兩片森林共用的地被。每一叢只有一個原點，近遠兩級保留相同的花序和葉叢位置。
import * as THREE from 'three';
import { sprig } from './forest-flora.js?v=1';

const { sin, cos, sqrt } = Math;
const tones = [
  ['#203f31', '#438453', '#9fc267'], ['#1e402e', '#397556', '#8ab678'],
  ['#474a22', '#879444', '#c9bc69'], ['#203e20', '#578339', '#99b65a'],
];

function bed(b, form, lod) {
  const p = new THREE.Vector3(), n = p.clone(), c = new THREE.Color();
  const [root, mid, tip] = tones[form].map(h => new THREE.Color(h));
  const point = (x, y, z, col, light = 1) => b.point(p.set(x, y, z), n, col, .02, .97, 0, light);
  // 不等高的苔墊，外緣下沉。稀疏的枯草間露出土色。
  for (let i = 0; i < (form === 2 ? 3 : 7); i++) {
    const a = 2.4 * i + form, r = sqrt(i) * .34, x = cos(a) * r, z = sin(a) * r * .7;
    const w = .39 + .14 * cos(i * 4 + form), h = .063 + .019 * sin(i * 2.7), sides = lod ? 5 : 9;
    n.set(0, 1, 0);
    const o = point(x, h, z, mid, .74);
    for (let j = 0; j < sides; j++) {
      const t = a + j * 6.283 / sides, dx = cos(t), dz = sin(t), rim = w * (1 + .23 * sin(3 * t + i));
      n.set(dx * .45, 1, dz * .45).normalize();
      point(x + dx * rim, -.09, z + dz * rim * .86, root);
      b.index.push(o, o + 1 + (j + 1) % sides, o + 1 + j);
    }
  }
  // 微捲葉片和細草錯生。各級共用葉尖，遠處收成單片。
  for (let i = 0; i < (lod ? 14 : 23); i++) {
    const a = i * 2.4 + form, r = .221 * sqrt(i), x = r * cos(a), z = r * sin(a) * .72;
    const lush = form !== 2 && i % 4 === 0, height = (.175 + .09 * cos(i * 4.7 + form)) * (form === 2 ? 1.32 : 1);
    for (let j = 0; j < (lod ? 4 : 8); j++) {
      const t = a + j * 2.4, dx = cos(t), dz = sin(t), h = height * (.91 + .32 * sin(t * 3.7));
      const w = (lush ? .039 : .019) * (lod ? 1.9 : 1), l = (.14 + .08 * cos(j * 5.4)) * (lush ? 1.5 : .9);
      n.set(.42 * dx, 1, .42 * dz).normalize();
      c.copy(mid).lerp(tip, .52 + .42 * sin(i + j * 4.5));
      const o = point(x - w * dz, -.053, z + w * dx, root);
      const curl = lush ? .76 : 1;
      point(x + l * dx + w * dz * .52, h * curl, z + l * dz - w * dx * .52, c);
      if (!lod && lush) {
        point(x + l * .42 * dx - w * dz, h * .72, z + l * .42 * dz + w * dx, mid);
        point(x + l * .48 * dx + w * dz, h * .75, z + l * .48 * dz - w * dx, mid, .78);
        point(x + l * .54 * dx, h * .94, z + l * .54 * dz, c, .84);
        b.index.push(o, o + 2, o + 4, o, o + 4, o + 3, o + 4, o + 2, o + 1, o + 4, o + 1, o + 3);
      } else {
        point(x + w * dz, -.053, z - w * dx, root);
        b.index.push(o, o + 1, o + 2);
      }
    }
  }
  return b;
}

// 花色在中距離仍辨識得到。保留相同的梗高和花冠寬度，省略葉脈及每朵小鈴。
function distantFlower(b, form) {
  const p = new THREE.Vector3(), n = p.clone().set(0, 1, 0);
  const green = new THREE.Color('#548044'), petal = new THREE.Color(form ? '#eeba61' : '#fc949d');
  const point = (x, y, z, c) => b.point(p.set(x, y, z), n, c, .02, .97);
  const h = form ? .51 : .38;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094, x = cos(a), z = sin(a), o = point(-.02 * z, 0, .02 * x, green);
    point(.02 * z, 0, -.02 * x, green);
    point(0, h, 0, green);
    point(.09 * x, .21, .09 * z, green);
    b.index.push(o, o + 1, o + 2, o, o + 1, o + 3);
  }
  for (let j = 0; j < (form ? 3 : 1); j++) {
    const top = h - j * .073, o = point(0, top, 0, petal);
    for (let i = 0; i < 7; i++) {
      const a = i * .898 + j;
      point(.079 * cos(a), top + (form ? -.104 : .041), .079 * sin(a), petal);
      b.index.push(o, o + 1 + (i + 1) % 7, o + 1 + i);
    }
  }
  return b;
}

export function bedShapes(builder) {
  function plant(form) {
    const b = builder();
    sprig(form, b, new THREE.Vector3(), new THREE.Vector3(), new THREE.Color());
    return b;
  }
  return {
    carpet:{ forms:4, far:[10, 34], make:(f, l) => bed(builder(), f, l) },
    flower:{ forms:2, far:[9.5, 31], make:(f, l) => l ? distantFlower(builder(), f) : plant(f) },
    sprig:{ forms:4, far:[12], make:f => plant(f + 2) },
  };
}
