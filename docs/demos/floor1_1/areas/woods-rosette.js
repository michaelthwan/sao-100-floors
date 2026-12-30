// 林蔭下的闊葉。中央新葉直立，外圈老葉較長，末端向下捲。
import * as THREE from 'three';

const { sin, cos, pow } = Math;
const palette = [
  ['#173635', '#338472', '#8ecb99', '#b5cf78'],
  ['#273f2c', '#5e9249', '#b2c660', '#cd8551'],
];
export function rosette(b, form, lod) {
  const [base, mid, light, edge] = palette[form].map(h => new THREE.Color(h));
  const p = new THREE.Vector3(), n = p.clone(), c = new THREE.Color(), steps = lod ? 3 : 6;
  for (let i = 0; i < (lod ? 10 : 15); i++) {
    const a = i * 2.39996 + form, dx = cos(a), dz = sin(a), upright = (i * 7 % 15) / 15;
    const length = (.81 - .63 * upright) * (1 + .23 * sin(7.2 * i + form)), h = .33 + .19 * upright + .074 * cos(i * 5);
    const width = (.127 - .043 * upright) * (lod ? 1.34 : 1), o = b.count;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, rise = h * sin(t * (2.84 - 1.17 * upright)) - .037;
      const reach = length * pow(t, 1.39), curl = .085 * sin(a * 4) * t * t;
      const w = width * pow(sin(t * Math.PI), .72) * (.47 + t);
      for (const side of [-1, 0, 1]) {
        const s = w * side + curl, crease = w * side * (.22 * sin(t * 6 + a) - side * .28);
        p.set(dx * reach - dz * s, rise + crease, dz * reach + dx * s);
        const bend = .66 * t - .47;
        n.set(dx * bend - dz * side * .46, 1, dz * bend + dx * side * .46).normalize();
        c.copy(base).lerp(mid, Math.min(1, t * 1.7)).lerp(light, t * t * .7);
        if (i % 3 === 0) c.lerp(edge, pow(t, 5));
        b.point(p, n, c, .02, .97, 0, (side ? .88 : 1.22) * (.86 + .18 * cos(i * 3.4)));
      }
      if (j) for (let e = 0; e < 2; e++) {
        const q = o + (j - 1) * 3 + e;
        if (j > 1) b.index.push(q, q + 1, q + 3);
        if (j < steps) b.index.push(q + 1, q + 4, q + 3);
      }
    }
  }
  return b;
}
