// Old stone watchtowers, seen from far along the west road. One mesh per material for all of them. Shafts use the town's stone scan (fabric.js);
// quoins, corbels, merlons and broken courses are single cut stones. AI collaboration, human_reviewed: false
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { visibleRange } from '../visible-range.js?v=1';
import { TOWERS } from './towers-plan.js?v=1';
import { planCliffs } from './cliffs-plan.js?v=5';

const { sin, cos, PI, min, max, abs, hypot, round } = Math, TAU = PI * 2, SIDES = 18;

export function buildTowers(kit) {
  const P = planCliffs(kit), group = new THREE.Group(), solids = [], bins = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  // stone patterns are measured from the foot of each tower: world metres are too coarse for the pattern's direction on a facet
  let home = [0, 0, 0];
  const painted = (mat, side = THREE.FrontSide) => { mat.vertexColors = true; mat.side = side; return mat; };
  const local = mat => { const before = mat.onBeforeCompile, key = mat.customProgramCacheKey(); mat.customProgramCacheKey = () => key + '-towers'; mat.onBeforeCompile = (sh, renderer) => { before.call(mat, sh, renderer);
    sh.vertexShader = 'attribute vec3 home;\n' + sh.vertexShader.replace('fabAt=(modelMatrix*vec4(position,1.)).xyz;', 'fabAt=position-home;'); sh.fragmentShader = sh.fragmentShader.replace('normalize(cross(dFdx(fabAt),dFdy(fabAt)))', 'normalize(fabUp)'); }; return painted(mat); };
  const mats = {
    wall:local(kit.ashlar('#c4b79c', 1.5, .62)), cut:local(kit.cutStone('#c9bda4')), roof:local(kit.shingle('#6b7f8c', .5, .5)),
    wood:painted(new THREE.MeshStandardMaterial({ color:'#6a4b33', roughness:.86 })), iron:painted(new THREE.MeshStandardMaterial({ color:'#3a4047', roughness:.5, metalness:.6 })),
    dark:painted(new THREE.MeshStandardMaterial({ color:'#15161a', roughness:1, emissive:'#ff9a3c', emissiveIntensity:0 })), fire:painted(new THREE.MeshStandardMaterial({ color:'#3b2114', roughness:1, emissive:'#ff7a22', emissiveIntensity:.5 })),
    cloth:painted(new THREE.MeshStandardMaterial({ color:'#8e3a30', roughness:.95 }), THREE.DoubleSide),
  };
  // tone(y) darkens and greens the stone near the ground and under ledges
  function add(bin, g, x, y, z, turn = 0, { rx = 0, rz = 0, tint = 1, tone } = {}) {
    if (g.index) g = g.toNonIndexed(); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, turn, rz, 'YXZ')), one));
    const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = tone?.(p.getX(i), p.getY(i), p.getZ(i)) ?? [1, 1, 1]; for (let k = 0; k < 3; k++) c[i * 3 + k] = t[k] * tint; }
    const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) out.setAttribute(k, g.attributes[k]); out.setAttribute('color', new THREE.BufferAttribute(c, 3)); { const o = new Float32Array(p.count * 3); for (let i = 0; i < o.length; i++) o[i] = home[i % 3]; out.setAttribute('home', new THREE.BufferAttribute(o, 3)); } out.userData.block = home; (bins[bin] ??= []).push(out);
  }

  TOWERS.forEach((t, n) => {
    const random = kit.randomizer(7100 + n * 31), spread = (a, b) => a + (b - a) * random(), cut = kit.stoneCutter(900 + n), { x:X, z:Z, r, h } = t, ground = t.cliff ? (x, z) => P.top(x, z) : kit.height;
    let y0 = 1e9; for (let i = 0; i < 12; i++) y0 = min(y0, ground(X + r * 1.3 * cos(i * TAU / 12), Z + r * 1.3 * sin(i * TAU / 12))); const top = y0 + h; home = [X, y0, Z];
    const damp = (x, y, z) => { const low = max(0, 1 - (y - y0) / 7), under = max(0, 1 - max(0, top - y) / 6), s = .5 + .5 * sin(x * 1.3 + z * 1.7 + y * .21), k = 1 - .30 * low - .20 * under * s - .10 * s; return [k * (1 - .10 * low), k, k * (1 - .22 * low)]; };
    // a point on the wall: angle, height, distance out ; at = radius of the wall at a height
    const profile = [[1.42, -7], [1.42, .4], [1.30, 1.1], [1.18, h * .10], [1.08, h * .22], [1.01, h * .42], [.95, h * .7], [.92, h]].map(([k, y]) => [k * r, y]);
    const at = y => { for (let i = 1; i < profile.length; i++) if (y <= profile[i][1]) { const [a, b] = [profile[i - 1], profile[i]]; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); } return profile.at(-1)[0]; };
    const flat = cos(PI / SIDES), face = i => (i + .5) / SIDES * TAU;
    const piece = (bin, g, a, y, out, more = {}) => add(bin, g, X + sin(a) * out, y0 + y, Z + cos(a) * out, a + (more.spin ?? 0), { tone:damp, ...more });
    const lathe = (bin, list, sides = SIDES, more = {}) => add(bin, kit.turned(list, sides), X, y0, Z, 0, { tone:damp, ...more });
    const shaft = []; for (let y = -7; y < h; y += 2.2) shaft.push([at(y), y]); shaft.push([at(h), h]); lathe('wall', shaft);
    // plinth and string courses, cut stone by stone
    const course = (y, high, deep, wide, bin = 'cut') => { const R = at(y), count = round(TAU * R / wide); for (let i = 0; i < count; i++) piece(bin, cut(TAU * R / count * 1.02, high * spread(.92, 1.06), deep * 2), (i + .5 * random() * .2) / count * TAU, y + high / 2, R * flat + spread(-.04, .05), { tint:spread(.86, 1.1) }); };
    course(1, .55, .42, 1.5); course(h * .34, .42, .34, 1.3); course(h * .67, .42, .34, 1.3);
    // windows: a dark opening in a frame of cut stones
    function slit(a, y, w, high, sill = true) {
      const R = at(y) * flat; piece('dark', new THREE.BoxGeometry(w, high, .3), a, y, R - .08);
      for (const s of [-1, 1]) for (let k = 0, m = max(2, round(high / .6)); k < m; k++) piece('cut', cut((k % 2 ? .34 : .5), high / m * 1.01, .6).translate(s * (w / 2 + (k % 2 ? .17 : .25)), 0, 0), a, y - high / 2 + (k + .5) * high / m, R + .02, { tint:spread(.9, 1.1) });
      for (let k = -1; k <= 1; k++) piece('cut', cut(w * .5 + .16, .5, .68).rotateZ(-k * .34).translate(k * (w * .42 + .06), -abs(k) * .13, 0), a, y + high / 2 + .24, R + .05, { tint:spread(.95, 1.14) });
      if (sill) piece('cut', cut(w + 1.1, .28, .9), a, y - high / 2 - .14, R + .08);
    }
    const turnOf = k => face(round((t.door + k) / TAU * SIDES)); for (let k = 0; k < 7; k++) slit(turnOf(1.2 + k * 1.95), h * (.2 + .098 * k), .42 + .12 * (k % 2), 1.9);
    // door towards the road, with steps
    { const a = turnOf(0), R = at(1.6) * flat, w = 1.7, high = 2.7; piece('dark', new THREE.BoxGeometry(w + .3, high + 1.1, .5), a, high / 2 + .55, R - .02);
      for (let k = -3; k <= 3; k++) piece('wood', new THREE.BoxGeometry(w / 7 * .94, high + .85 - .05 * k * k, .14).translate(k * w / 7, -.025 * k * k, 0), a, high / 2 + .4, R + .27, { tint:spread(.8, 1.15), tone:null });
      for (const y of [.8, 2.3]) piece('iron', new THREE.BoxGeometry(w, .13, .05), a, y, R + .36, { tone:null });
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) piece('cut', cut(k % 2 ? .55 : .85, high / 5 * 1.01, 1.1).translate(s * (w / 2 + (k % 2 ? .27 : .42)), 0, 0), a, (k + .5) * high / 5, R + .14, { tint:spread(.92, 1.12) });
      for (let k = 0; k < 9; k++) { const b = (k - 4) / 4.5 * PI / 2; piece('cut', cut(.46, .72, 1.16).rotateZ(-b).translate(sin(b) * (w / 2 + .36), cos(b) * (w / 2 + .36), 0), a, high - .05, R + .17, { tint:k === 4 ? 1.16 : spread(.9, 1.1) }); }
      const out = R + 1.3, step = ground(X + sin(a) * (out + 1), Z + cos(a) * (out + 1)) - y0; for (let k = 0; k < 3; k++) piece('cut', cut(3.1 + k * .7, .8, 1), a, min(.0, step) - .42 - k * .2 + .3, R + .7 + k * .62, { tint:spread(.9, 1.05) }); }

    const R = at(h);
    if (t.crown === 'broken') {
      // the upper storey has fallen on one side: single stones up to an uneven edge
      const lost = t.door + 1.2, edge = a => max(0, 7.5 * (.5 + .5 * cos(a - lost - PI)) ** 1.3 + 1.1 * sin(a * 5 + n) + .5 * sin(a * 8)), high = .66;
      for (let row = 0; row < 14; row++) { const count = round(TAU * R / 1.35); for (let i = 0; i < count; i++) { const a = (i + (row % 2) / 2) / count * TAU, y = row * high; if (y > edge(a)) continue;
        piece('cut', cut(TAU * R / count * 1.02, high * 1.01, 1.15), a, h + y + high / 2, R * flat - .5 + spread(-.05, .05), { tint:spread(.8, 1.08) }); } }
      add('dark', new THREE.CircleGeometry(R * .93, SIDES).rotateX(-PI / 2), X, top + .05, Z);
      for (let i = 0; i < 26; i++) { const a = lost + spread(-.9, .9), d = r * 1.5 + spread(0, 6) * random() ** .6, s = spread(.45, 1.5), x = X + sin(a) * d, z = Z + cos(a) * d; add('cut', cut(s * 1.3, s * .8, s), x, ground(x, z) + s * .2, z, spread(0, TAU), { rx:spread(-.4, .4), rz:spread(-.5, .5), tint:spread(.72, .98) }); }
      // two charred beams of the lost floor
      for (const s of [-1, 1]) add('wood', new THREE.BoxGeometry(.4, .45, R * 1.1), X - sin(lost) * R * .25 + cos(lost) * s * R * .3, top + 1.6, Z - cos(lost) * R * .25 - sin(lost) * s * R * .3, lost, { rx:.2, tint:.5 });
    } else {
      // corbels, walkway, parapet and merlons
      const W = R + 1.25, count = 24; for (let i = 0; i < count; i++) { const a = i / count * TAU; piece('cut', cut(.62, .7, 1.1), a, h - .95, R + .15, { tint:.9 }); piece('cut', cut(.62, .66, 1.8), a, h - .3, R + .42, { tint:.96 }); }
      lathe('wall', [[R - .3, h - .02], [W, h], [W + .04, h + 1.25], [W - .6, h + 1.25], [W - .6, h + .2], [.02, h + .22]]);
      for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU; piece('cut', cut(W * TAU / 12 * .56, 1.15, .62), a, h + 1.8, W - .3, { tint:spread(.9, 1.08) }); piece('cut', cut(W * TAU / 12 * .62, .2, .84), a, h + 2.45, W - .3, { tint:1.1 }); }
      if (t.crown === 'cone') {
        const q = R * .74, up = 6.4; lathe('wall', [[q, h], [q, h + up / 2], [q, h + up]]); lathe('cut', [[q, h + up - .5], [q + .5, h + up - .15], [q + .5, h + up + .1]]);
        for (let i = 0; i < 6; i++) { const a = face(i * 3); piece('dark', new THREE.BoxGeometry(.8, 2, .2), a, h + 3.5, q * flat - .02); for (const s of [-1, 1]) piece('cut', cut(.32, 2.1, .4).translate(s * .56, 0, 0), a, h + 3.5, q * flat + .05); piece('cut', cut(1.6, .36, .5), a, h + 4.7, q * flat + .08); }
        const H = r * 2.1; lathe('roof', kit.spireShape(q * 1.16, H).map(([a, y]) => [a, y + h + up]), SIDES, { tone:(x, y) => { const s = .9 + .16 * sin(x * 2 + y); return [s, s, s]; } }); lathe('iron', [[.16, h + up + H - .5], [.3, h + up + H], [.08, h + up + H + .5], [.05, h + up + H + 3.2]], 8, { tone:null });
        const f = []; for (let i = 0; i < 6; i++) { const u = i / 6, v = (i + 1) / 6, w = k => .35 * sin(k * 5), high = k => .62 * (1 - k * .8), a = [u * 3.4, high(u), w(u)], b = [v * 3.4, high(v), w(v)], c = [v * 3.4, -high(v), w(v)], d = [u * 3.4, -high(u), w(u)]; f.push(...a, ...d, ...c, ...a, ...c, ...b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f, 3)); g.computeVertexNormals(); add('cloth', g, X, y0 + h + up + H + 2.4, Z, .7);
      } else {
        // open lantern: eight piers, a low roof and an iron fire basket
        const q = R * .72, up = 4.6; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; for (let k = 0; k < 6; k++) piece('cut', cut(k % 5 ? .8 : 1.1, up / 6 * 1.01, k % 5 ? .8 : 1.1), a, h + .2 + (k + .5) * up / 6, q, { tint:spread(.9, 1.1) }); }
        lathe('wall', [[q - .55, h + up], [q + .65, h + up], [q + .7, h + up + .9], [q - .5, h + up + .95]]); lathe('roof', [[q * 1.22, h + up + .85], [q * .95, h + up + 1.5], [q * .5, h + up + 3.1], [.05, h + up + 5]]); lathe('iron', [[.14, h + up + 4.7], [.26, h + up + 5.2], [.03, h + up + 6.6]], 8, { tone:null });
        lathe('cut', [[1.5, h + .2], [1.1, h + .8], [.8, h + 1.1], [.02, h + 1.1]], 10); lathe('iron', [[.7, h + 1.1], [1.3, h + 1.9], [1.35, h + 2]], 10, { tone:null }); for (let i = 0; i < 9; i++) add('fire', new THREE.DodecahedronGeometry(spread(.28, .5)), X + spread(-.7, .7), y0 + h + 1.95 + spread(0, .35), Z + spread(-.7, .7), spread(0, 6));
      }
    }
    solids.push({ kind:'drum', x:X, z:Z, r:r * 1.44, y0:y0 - 6, y1:top + 6 });
  });

  for (const [name, list] of Object.entries(bins)) { const g = mergeGeometries(list); const m = new THREE.Mesh(g, mats[name]); m.name = 'towers-' + name; m.castShadow = name !== 'dark' && name !== 'fire'; m.receiveShadow = true; g.computeBoundingSphere(); visibleRange(m, list); group.add(m); }
  group.name = 'towers';
  return { group, solids, update(elapsed) { const n = kit.lamp.value; mats.dark.emissiveIntensity = n * .9; mats.fire.emissiveIntensity = .45 + n * (4 + .6 * sin(elapsed * 9) + .4 * sin(elapsed * 14.3)); } };
}
