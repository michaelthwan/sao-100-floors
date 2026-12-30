// Shopping street on the sample lane. Every sign belongs to a shop that trades. Two looks: 'iron' (wrought-iron arm, free-hanging object) and 'wood' (thick oak board, object fixed on it).
// Photographed CC0 materials and props from Poly Haven (market/CREDITS.md). Shapes of arms, boards, stalls and four emblems are cut in code. No text, no generated pictures. human_reviewed: false
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MARKET, LANE } from './market-plan.js?v=4';
const { sin, cos, PI, min, max, abs, hypot, floor, round } = Math, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);

export async function buildMarket(kit, light, walk, style = 'wood') {
  const get = u => fetch(u), [front, list, raw] = await Promise.all([get('./street-fronts.json').then(r => r.json()), get('./market/props.json').then(r => r.json()), get('./market/props.bin').then(r => r.arrayBuffer()).then(b => new Float32Array(b))]);
  const rnd = kit.randomizer(7719), R = (a, b) => a + (b - a) * rnd(), X = LANE.x, ground = (x, z) => kit.height(x, z), tint = new THREE.Color();
  const wall = (s, z, y, span = .4) => { const g = s < 0 ? front.left : front.right, i = floor((z - front.z0) / front.step), j = floor(y / .25), k = floor(span / front.step); let a = 99; for (let u = i - k; u <= i + k; u++) { const v = g[u]?.[j]; if (v === undefined || v === null) return null; a = min(a, v); } return a < 9.4 ? a : null; };

  // ---- materials
  const loader = new THREE.TextureLoader(), files = [], map = (name, colour) => { const t = loader.load(`./market/${name}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (name.startsWith('props')) t.flipY = false; if (colour) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const cloth = (name, o = {}) => ({ map:map(name + '_diff', true), normalMap:map(name + '_nor'), roughnessMap:map(name + '_rough'), vertexColors:true, ...o });
  const wind = { value:0 };
  const make = {
    oak:new THREE.MeshStandardMaterial(cloth('oak', { roughness:1.15 })), plank:new THREE.MeshStandardMaterial(cloth('planks')),
    linen:new THREE.MeshStandardMaterial(cloth('linen', { side:THREE.DoubleSide, roughness:1 })),
    iron:new THREE.MeshStandardMaterial({ vertexColors:true, normalMap:map('rust_nor'), roughnessMap:map('rust_rough'), roughness:.95, metalness:.55, normalScale:new THREE.Vector2(.7, .7) }),
    gilt:new THREE.MeshStandardMaterial({ vertexColors:true, normalMap:map('rust_nor'), roughnessMap:map('rust_rough'), roughness:.75, metalness:.72, normalScale:new THREE.Vector2(.45, .45) }),
    prop:new THREE.MeshStandardMaterial({ map:map('props_diff', true), normalMap:map('props_nor'), roughnessMap:map('props_orm'), metalnessMap:map('props_orm'), roughness:1, metalness:.8, vertexColors:true }),
    glow:new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.35, metalness:0 }),
    // sign paint on wood, and leaf gilding that stays bright in the shade
    paint:new THREE.MeshStandardMaterial(cloth('oak', { roughness:1.1 })), leaf:new THREE.MeshStandardMaterial({ vertexColors:true, normalMap:map('rust_nor'), roughnessMap:map('rust_rough'), roughness:.7, metalness:.35, normalScale:new THREE.Vector2(.3, .3) }),
  };
  // linen photo is blue: use only its weave. Gilding is worn: dark brown shows in noise-shaped patches and in the hollows below
  const patch = (m, key, edit, vertex) => { m.customProgramCacheKey = () => 'market-' + key; m.onBeforeCompile = s => { s.uniforms.uLamp = kit.lamp; s.uniforms.uWind = wind; if (vertex) s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex); s.fragmentShader = 'uniform float uLamp;\n' + edit(s.fragmentShader); }; };
  patch(make.linen, 'linen', f => f.replace('#include <map_fragment>', 'float weave=dot(texture2D(map,vMapUv).rgb,vec3(.33)); float worn=dot(texture2D(map,vMapUv*.11).rgb,vec3(.33)); diffuseColor.rgb*=.42+1.0*weave*(.35+1.35*worn);')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n reflectedLight.indirectDiffuse+=directionalLights[0].color*.10*BRDF_Lambert(diffuseColor.rgb);\n#endif'), 'transformed.y+=.012*sin(uWind*1.3+position.z*2.1+position.x)*step(.5,color.g*0.+1.);');
  patch(make.gilt, 'gilt', f => f.replace('#include <color_fragment>', '#include <color_fragment>\n float rub=texture2D(roughnessMap,vRoughnessMapUv*.37).g; float bare=smoothstep(.40,.72,rub); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.045,.025),bare*.62);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-.6*bare);'));
  // the oak photo is reddish: keep its grain, take the colour from the part
  patch(make.oak, 'oak', f => f.replace('#include <map_fragment>', 'vec3 grain=texture2D(map,vMapUv).rgb; float grey=dot(grain,vec3(.45,.4,.15)); diffuseColor.rgb*=mix(vec3(grey*1.5),grain,.18);'));
  // street signs hang in the shade for most of the day: a share of the sun comes back from the paving
  const bounce = f => f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n reflectedLight.indirectDiffuse+=directionalLights[0].color*.13*BRDF_Lambert(diffuseColor.rgb);\n#endif');
  patch(make.paint, 'paint', f => bounce(f).replace('#include <map_fragment>', 'vec3 grain=texture2D(map,vMapUv).rgb; float grey=dot(grain,vec3(.45,.4,.15)), old=dot(texture2D(map,vMapUv*.31).rgb,vec3(.45,.4,.15)); float worn=1.-smoothstep(.055,.115,grey*.6+old*.4);').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb*(.95+1.5*grey),vec3(.13,.075,.04),worn*.38);'));
  patch(make.leaf, 'leaf', f => bounce(f).replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=.72+.5*texture2D(roughnessMap,vRoughnessMapUv*.37).g;'));
  patch(make.glow, 'glow', f => f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.55,.22)*(.10+2.6*uLamp);'));

  const bins = Object.fromEntries(Object.keys(make).map(k => [k, []]));
  // box projection in the part's own space, long side along the grain. scale: metres per picture
  function skin(g, scale) {
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, uv = new Float32Array(p.count * 2), a = V(), b = V(), c = V(), n = V(); g.computeBoundingBox(); const z = g.boundingBox.getSize(V()), long = z.x >= z.y && z.x >= z.z ? 0 : z.y >= z.z ? 1 : 2, ou = rnd(), ov = rnd();
    for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.subVectors(b, a).cross(c.clone().sub(a)); const q = [abs(n.x), abs(n.y), abs(n.z)], flat = q.indexOf(max(...q)), u = flat === long ? (long + 1) % 3 : long, v = 3 - flat - u; for (let k = 0; k < 3; k++) { const at = [a, b, c][k].toArray(); uv[(i + k) * 2] = at[u] / scale + ou; uv[(i + k) * 2 + 1] = at[v] / scale + ov; } }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
  }
  const base = new THREE.Matrix4(), own = new THREE.Matrix4(), stack = [new THREE.Matrix4()];
  const within = (m, run) => { stack.push(stack.at(-1).clone().multiply(m)); run(); stack.pop(); };
  const at = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), typeof s === 'number' ? V(s, s, s) : V(...s));
  let leafed = false;   // on wood signs all gilding is leaf
  function put(kind, g, m, color = '#fff', scale = 1, { shade, uv } = {}) { if (leafed && kind === 'gilt') kind = 'leaf'; const gain = { oak:3.4, plank:1.25, iron:1.5, gilt:1.25 }[kind] ?? 1;
    if (!uv && kind !== 'prop') g = skin(g, scale); else if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count, c = new Float32Array(n * 3), k = gain * (1 + R(-.07, .07)); tint.set(color); for (let i = 0; i < n; i++) { const d = k * (shade ? shade(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)) : 1); c.set([tint.r * d, tint.g * d, tint.b * d], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.applyMatrix4(own.multiplyMatrices(stack.at(-1), m ?? base.identity())); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (own.determinant() < 0) for (const a of Object.values(g.attributes)) for (let i = 0; i < n; i += 3) for (let e = 0; e < a.itemSize; e++) { const t = a.array[(i + 1) * a.itemSize + e]; a.array[(i + 1) * a.itemSize + e] = a.array[(i + 2) * a.itemSize + e]; a.array[(i + 2) * a.itemSize + e] = t; }
    g.morphAttributes = {}; bins[kind].push(g);
  }
  // timber with softened edges
  function timber(kind, m, w, h, d, color, b = .012) { const s = new THREE.Shape(), a = w / 2 - b, e = h / 2 - b; s.moveTo(-a, -e); s.lineTo(a, -e); s.lineTo(a, e); s.lineTo(-a, e); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth:max(.004, d - 2 * b), bevelEnabled:true, bevelSize:b, bevelThickness:b, bevelSegments:1, curveSegments:1 }); g.translate(0, 0, -max(.004, d - 2 * b) / 2); put(kind, g, m, color, .9); }
  const cache = {};
  function prop(id, m, { color = '#fff', only, kind = 'prop' } = {}) { for (const p of list) if (p.id === id && (!only || p.name.includes(only))) { const n = p.count, k = p.start * 8, g = new THREE.BufferGeometry(), a = cache[p.start] ??= [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 2)].map((t, e) => { const w = [3, 3, 2][e], o = [0, 3, 6][e]; for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) t[i * w + j] = raw[k + i * 8 + o + j]; return t; });
    g.setAttribute('position', new THREE.BufferAttribute(a[0].slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(a[1].slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(a[2].slice(), 2)); put(p.glass ? 'glow' : kind, g, m, p.glass ? '#ffcf94' : color, .5, { uv:kind === 'prop' && !p.glass }); } }
  // bar of forged iron along a line, square section with a taper
  function bar(kind, pts, r, color = '#2b2826', { taper = 0, sides = 6, flat = 1, closed = false } = {}) {
    const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), n = max(2, round(curve.getLength() / .035)), g = new THREE.TubeGeometry(curve, min(n, 64), r, sides, closed), p = g.attributes.position, q = V();
    const steps = g.parameters.tubularSegments; for (let i = 0; i <= steps; i++) { const t = i / steps, k = 1 - taper * t; curve.getPointAt(min(1, t), q); for (let j = 0; j <= sides; j++) { const e = i * (sides + 1) + j; p.setXYZ(e, q.x + (p.getX(e) - q.x) * k, q.y + (p.getY(e) - q.y) * k, q.z + (p.getZ(e) - q.z) * k * flat); } }
    put(kind, g, null, color, .35);
  }
  const volute = (cx, cy, r, from, turns, dir, end = .25) => Array.from({ length:round(turns * 14) + 1 }, (_, i, a) => { const t = i / round(turns * 14), q = r * (1 - (1 - end) * t), g = from + dir * TAU * turns * t; return V(cx + cos(g) * q, cy + sin(g) * q, 0); });
  const ball = (kind, x, y, z, r, color, k = 1) => put(kind, new THREE.SphereGeometry(r, 10, 7), at(x, y, z, 0, 0, 0, [1, k, 1]), color, .4);
  const lathe = (kind, prof, m, color, sides = 20) => put(kind, new THREE.LatheGeometry(prof.map(v => new THREE.Vector2(...v)), sides), m, color, .4);

  // ---- emblems, about .6 m, hanging from y = 0, facing z
  const GOLD = '#c9964a', IRON = '#2b2826', PEWTER = '#8d8f8c';
  const emblem = {
    bread() {   // pretzel, the bakers' sign for centuries, under a small crown
      const p = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = PI * (-.5 + 3 * t) , u = t * 2 - 1; const x = .30 * sin(u * PI * 1.18) * (1 - .18 * u * u) , y = -.36 + .24 * cos(u * PI * 1.18) * -1 - .0 * a; p.push(V(x, y, .034 * sin(u * PI * 3))); }
      const q = []; const K = (x, y, z = 0) => q.push(V(x, y, z)); K(.17, -.58, .035); K(.10, -.46, .04); K(-.02, -.34, .035); K(-.18, -.17, 0); K(-.30, -.20, 0); K(-.345, -.34, 0); K(-.25, -.50, 0); K(0, -.61, 0); K(.25, -.50, 0); K(.345, -.34, 0); K(.30, -.20, 0); K(.18, -.17, 0); K(.02, -.34, -.035); K(-.10, -.46, -.03); K(-.17, -.58, .0);
      bar('gilt', q, .043, GOLD, { sides:9 }); for (const s of [-1, 1]) ball('gilt', s * .17, -.585, s > 0 ? .035 : 0, .05, GOLD); bar('iron', [V(0, 0, 0), V(-.10, -.1, 0), V(-.19, -.17, 0)], .009); bar('iron', [V(0, 0, 0), V(.10, -.1, 0), V(.19, -.17, 0)], .009);
    },
    potion() {   // mortar and pestle
      within(at(0, -.60, 0), () => { lathe('gilt', [[0, 0], [.15, 0], [.165, .025], [.12, .055], [.085, .10], [.10, .14], [.17, .20], [.205, .30], [.215, .40], [.24, .425], [.235, .45], [.205, .45], [.18, .38], [.13, .24], [0, .20]], null, GOLD, 26); for (const s of [-1, 1]) bar('gilt', [V(s * .19, .36, 0), V(s * .28, .35, 0), V(s * .27, .27, 0), V(s * .185, .24, 0)], .016, GOLD); lathe('gilt', [[0, 0], [.035, .02], [.03, .1], [.018, .2], [.022, .34], [.04, .37], [.035, .41], [0, .43]], at(.03, .22, 0, 0, 0, -.42), GOLD, 12); });
      bar('iron', [V(0, 0, 0), V(-.12, -.10, 0), V(-.22, -.16, 0)], .009); bar('iron', [V(0, 0, 0), V(.12, -.10, 0), V(.22, -.16, 0)], .009);
    },
    smith() {   // horseshoe with a real hammer hanging in it
      const p = []; for (let i = 0; i <= 26; i++) { const a = PI * (.5 - .82) + PI * 1.64 * i / 26; p.push(V(cos(a) * .27, -.33 + sin(a) * .29, 0)); } bar('iron', p, .042, '#4a4541', { flat:.55, sides:8 });
      prop('cross_pein_hammer', at(-.01, -.40, .0, 0, 0, 0, 1.75)); bar('iron', [V(0, 0, 0), V(0, -.10, 0)], .012);
    },
    boots() { prop('rubber_boots', at(.0, -.66, 0, PI / 2, 0, 0, 1.55).multiply(at(.30, 0, 0)), { only:'boots_l', kind:'gilt', color:GOLD }); bar('iron', [V(0, 0, 0), V(0, -.14, 0)], .010); },
    tavern() {   // pewter tankard with a lid
      within(at(-.03, -.62, 0), () => { lathe('gilt', [[0, 0], [.205, 0], [.215, .03], [.185, .06], [.178, .16], [.186, .165], [.186, .185], [.176, .19], [.160, .40], [.170, .41], [.172, .435], [.150, .445], [.13, .485], [.05, .515], [.025, .53], [.03, .56], [0, .575]], null, PEWTER, 28); bar('gilt', [V(.15, .41, 0), V(.27, .42, 0), V(.33, .30, 0), V(.29, .13, 0), V(.18, .09, 0)], .024, PEWTER, { sides:8, taper:.25 }); bar('gilt', [V(.12, .47, 0), V(.17, .50, 0), V(.21, .56, 0)], .016, PEWTER); });
      bar('iron', [V(0, 0, 0), V(-.03, -.08, 0)], .010);
    },
    goods() { prop('wooden_lantern_01', at(0, -.68, 0, PI / 4, 0, 0, 1.28)); },
    grocer() { prop('wicker_basket_01', at(0, -.52, 0, 0, 0, 0, [1.55, 1.7, 1.55]), { kind:'gilt', color:GOLD }); for (let i = 0; i < 9; i++) prop('food_apple_01', at(-.18 + (i % 5) * .09, -.40 + (i > 4 ? .08 : 0), (i % 2 ? .07 : -.07), i, 0, 0, 1.25), { kind:'gilt', color:'#b9803a' }); bar('iron', [V(0, 0, 0), V(-.16, -.12, 0), V(-.29, -.34, 0)], .009); bar('iron', [V(0, 0, 0), V(.16, -.12, 0), V(.29, -.34, 0)], .009); },
    armour() { for (const s of [-1, 1]) prop('antique_estoc', at(s * .30, -.70, -.045, 0, 0, s * .60, .62)); const face = k => { const s = new THREE.Shape(); s.moveTo(-.19 * k, .17 * k); s.quadraticCurveTo(0, .225 * k, .19 * k, .17 * k); s.bezierCurveTo(.2 * k, -.04 * k, .13 * k, -.19 * k, 0, -.29 * k); s.bezierCurveTo(-.13 * k, -.19 * k, -.2 * k, -.04 * k, -.19 * k, .17 * k); return s; }, slab = (s, d) => { const g = new THREE.ExtrudeGeometry(s, { depth:d, bevelEnabled:true, bevelSize:.008, bevelThickness:.008, bevelSegments:2 }); g.translate(0, 0, -d / 2); return g; };
      put('gilt', slab(face(1.08), .03), at(0, -.36, 0), '#ffffff', .5); put('iron', slab(face(.92), .05), at(0, -.36, 0), '#b9c2ca', .5); for (const [w, h, y] of [[.04, .40, -.40], [.30, .04, -.30]]) put('gilt', new THREE.BoxGeometry(w, h, .078), at(0, y, 0), '#ffffff', .5); for (const z of [-1, 1]) put('gilt', new THREE.SphereGeometry(.045, 14, 8), at(0, -.30, z * .035), '#ffffff', .5); bar('iron', [V(0, 0, 0), V(0, -.12, 0)], .012); },
  };
  const link = (x, y) => { bar('iron', Array.from({ length:12 }, (_, i) => V(x + cos(i / 12 * TAU) * .018, y - .03 + sin(i / 12 * TAU) * .032, 0)), .006, IRON, { closed:true, sides:4 }); bar('iron', Array.from({ length:12 }, (_, i) => V(x, y - .08 + sin(i / 12 * TAU) * .032, cos(i / 12 * TAU) * .018)), .006, IRON, { closed:true, sides:4 }); };
  // local frame of a sign: x = 0 at the wall, x grows towards the lane, faces look along the lane
  function ironSign(id, reach) {
    const L = reach, W = [V(.02, -.62, 0), V(.02, .34, 0)];
    timber('iron', at(.012, -.12, 0), .024, 1.02, .07, IRON, .006); for (const y of [.30, -.54]) ball('iron', .03, y, 0, .024, '#3a3532');
    bar('iron', [V(.02, .16, 0), V(L * .5, .16, 0), V(L + .10, .16, 0)], .017); ball('gilt', L + .13, .16, 0, .034, GOLD, 1.25); bar('iron', [V(L + .15, .16, 0), V(L + .23, .175, 0), V(L + .27, .20, 0)], .012, IRON, { taper:.85 });
    // big S below the bar, C on top, small leaves
    const S = [...volute(.17, -.40, .115, PI * 1.05, 1.1, -1).reverse(), V(.42, -.30, 0), V(L * .52, -.02, 0), ...volute(L * .52 + .14, .025, .10, PI * .95, 1.05, -1)]; bar('iron', S, .013);
    bar('iron', [...volute(.20, .30, .085, -PI / 2, 1.15, 1).reverse(), V(.36, .215, 0), V(L * .52, .30, 0), V(L * .74, .215, 0), ...volute(L * .86, .285, .068, -PI / 2, 1.1, 1)], .011);
    for (const [x, y, a] of [[L * .52, .30, .2], [.44, -.27, -.7]]) for (const s of [-1, 1]) { const f = new THREE.Shape(); f.moveTo(0, 0); f.quadraticCurveTo(.045, .035, .02, .12); f.quadraticCurveTo(-.03, .06, 0, 0); put('gilt', new THREE.ExtrudeGeometry(f, { depth:.006, bevelEnabled:true, bevelSize:.004, bevelThickness:.004, bevelSegments:1 }), at(x, y, 0, 0, 0, a + s * .55), GOLD, .3); }
    const x = L * .74; link(x, .15); within(at(x, .04, 0), () => emblem[id]());
  }
  // plain muted grounds, deep under gold and pewter, pale under dark iron, so the emblem reads from across the street
  const GROUND = { bread:'#8a2f22', smith:'#ddd2b8', grocer:'#3f6136', boots:'#27506a', potion:'#1f5f55', goods:'#dccb9c', armour:'#7c2926', tavern:'#28456e' };
  function woodSign(id, reach) {
    const L = reach, x = L * .60, w = .80, h = .86;
    timber('oak', at(L / 2, .22, 0), L + .06, .10, .10, '#7a6552', .016); timber('oak', at(.05, -.04, 0), .10, .78, .11, '#7a6552', .016); const len = .56; timber('oak', at(.27, -.03, 0, 0, 0, .88), len, .075, .075, '#6d5a49', .012);
    for (const s of [-1, 1]) { bar('iron', [V(x + s * .28, .20, 0), V(x + s * .28, .06, 0)], .010); timber('iron', at(x + s * .28, .22, 0), .035, .125, .118, IRON, .004); }
    // three planks with an arched head, two iron straps
    const W3 = w / 3; for (let i = 0; i < 3; i++) { const a = -w / 2 + i * W3 + .004, b = a + W3 - .008, top = u => .05 - .11 * (u / (w / 2)) ** 2 - (abs(u) > w * .42 ? .03 : 0), low = -h + R(-.012, .012), s = new THREE.Shape(); s.moveTo(a, low); s.lineTo(b, low); for (let k = 0; k <= 6; k++) { const u = b + (a - b) * k / 6; s.lineTo(u, top(u)); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth:.045, bevelEnabled:true, bevelSize:.007, bevelThickness:.007, bevelSegments:1 }); g.translate(0, 0, -.0225 + R(-.004, .004)); put('oak', g, at(x, 0, 0), ['#cdaa86', '#b99877', '#d2b18e'][i], .9); }
    for (const y of [-.10, -h + .10]) { timber('iron', at(x, y, 0), w + .02, .038, .068, IRON, .004); for (let i = -2; i <= 2; i++) for (const z of [-1, 1]) ball('iron', x + i * .17, y, z * .036, .012, '#45403b'); }
    // painted field with notched corners inside a gilt moulding, on both faces
    const fw = .345, f0 = -.722, f1 = -.138, r = .055, field = k => { const q = new THREE.Shape(), a = fw + k, y0 = f0 - k, y1 = f1 + k; q.moveTo(-a + r, y0); q.lineTo(a - r, y0); q.absarc(a, y0, r, PI, PI / 2, true); q.lineTo(a, y1 - r); q.absarc(a, y1, r, -PI / 2, -PI, true); q.lineTo(-a + r, y1); q.absarc(-a, y1, r, 0, -PI / 2, true); q.lineTo(-a, y0 + r); q.absarc(-a, y0, r, PI / 2, 0, true); return q; };
    for (const z of [-1, 1]) { put('paint', new THREE.ExtrudeGeometry(field(0), { depth:.006, bevelEnabled:false, curveSegments:5 }), at(x, 0, z * .034 - .003), GROUND[id], .9); const edge = field(-.004).getSpacedPoints(90).slice(0, -1).map(p => V(x + p.x, p.y, z * .040)); put('leaf', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true), 110, .0115, 6, true), null, '#d9a441', .4); }
    // small lantern at the end of the beam
    bar('iron', [V(L + .0, .17, 0), V(L + .0, .06, 0)], .008); prop('wooden_lantern_01', at(L + .0, -.27, 0, PI / 4, 0, 0, .62));
    leafed = true; for (const z of [-1, 1]) within(at(x, -.105, z * .062, z > 0 ? 0 : PI, 0, 0, [.84, .84, id === 'goods' || id === 'armour' ? .5 : .55]), () => emblem[id]()); leafed = false;
  }

  // ---- stalls. Local frame: x towards the lane, z along it, origin on the ground at the middle of the counter
  const solids = [], targets = [], lamps = [], stats = { shops:0, triangles:0 };
  function canopy(w, dye, { back = 1.0, out = .95, high = 2.62, low = 2.08 } = {}) {
    const nx = 10, nz = 18, p = [], uv = [], idx = [], c = [], y0 = (u, v) => high + (low - high) * u - .10 * sin(PI * u) * (.7 + .3 * cos((v * 2 - 1) * PI)) - .035 * abs(sin(v * PI * 3)) * u + .02 * sin(v * 23 + u * 5);
    for (let i = 0; i <= nx + 3; i++) for (let k = 0; k <= nz; k++) { const v = k / nz, u = min(1, i / nx), drop = max(0, i - nx) / 3; p.push(-back + (back + out) * u + .015 * drop * sin(v * 31), y0(u, v) - drop * (.21 + .025 * sin(v * 17) + .012 * sin(v * 53)), (v - .5) * w); uv.push(u * 2.2 + drop * .25, v * w / 1.1); tint.set(dye); const k2 = .92 + .12 * sin(v * 9 + u * 4) - .10 * drop; c.push(tint.r * k2, tint.g * k2, tint.b * k2); }
    for (let i = 0; i < nx + 3; i++) for (let k = 0; k < nz; k++) { const a = i * (nz + 1) + k, b = a + 1, d = a + nz + 1, e = d + 1; idx.push(a, b, d, b, e, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); const q = g.toNonIndexed(); q.applyMatrix4(stack.at(-1)); bins.linen.push(q);
  }
  const heap = (id, x, y, z, w, d, n, s = 1, o = {}) => { for (let i = 0; i < n; i++) { const u = (i % round(Math.sqrt(n * w / d)) + .5) / round(Math.sqrt(n * w / d)), v = (floor(i / round(Math.sqrt(n * w / d))) + .5) / Math.ceil(n / round(Math.sqrt(n * w / d))); prop(id, at(x + (u - .5) * w + R(-.012, .012), y + R(0, .03), z + (v - .5) * d + R(-.012, .012), R(0, TAU), R(-.5, .5), R(-.5, .5), s * R(.9, 1.1)), o); } };
  const crate = (x, y, z, a = 0, tilt = 0, s = 1) => prop('wooden_crate_01', at(x, y, z, a, 0, tilt, s));
  const vial = (x, y, z, c, s = 1) => { lathe('glow', [[0, 0], [.045, .005], [.055, .04], [.045, .085], [.018, .115], [.018, .15], [.026, .155]], at(x, y, z, 0, 0, 0, s), c, 12); lathe('oak', [[0, .15], [.017, .15], [.02, .185], [0, .188]], at(x, y, z, 0, 0, 0, s), '#a88860', 8); };
  // T places things on the table top (y .92 in here), E is the free end of the table, D the depth of the things on the ground
  const anvil = m => { const s = new THREE.Shape([[-.36, .30], [-.20, .27], [-.09, .20], [-.075, .10], [-.17, .04], [-.17, 0], [.17, 0], [.17, .04], [.075, .10], [.09, .20], [.24, .22], [.24, .33], [-.20, .33]].map(v => new THREE.Vector2(...v))), g = new THREE.ExtrudeGeometry(s, { depth:.12, bevelEnabled:true, bevelSize:.012, bevelThickness:.012, bevelSegments:1 }); g.translate(0, 0, -.06); within(m, () => { put('iron', g, at(0, .50, 0), '#5a5652', .5); put('oak', new THREE.CylinderGeometry(.24, .27, .50, 14), at(0, .25, 0), '#7d6852', .9); }); };
  const swords = (x, z) => { prop('wine_barrel_01', at(x, 0, z, 0, 0, 0, .8)); for (let i = 0; i < 5; i++) prop('antique_estoc', at(x + R(-.15, .15), 1.08, z + R(-.15, .15), R(0, 6), PI + R(-.16, .16), 0, .85)); };
  const stock = {
    bread(T, E, D) { T(() => { for (const [z, x] of [[-.80, 0], [-.22, .02], [.36, -.02]]) { prop('wicker_basket_01', at(x, .92, z, PI / 2 + R(-.1, .1), 0, 0, 1.4)); heap('croissant', x, 1.02, z, .28, .42, 11, 1.15, { color:['#ffffff', '#ecd2b2', '#d9b088'][floor(rnd() * 3)] }); } prop('carved_wooden_plate', at(.02, .92, .88, 0, 0, 0, 1.2)); heap('croissant', .02, .95, .88, .14, .14, 4, 1.1); }); crate(D, 0, E + .42, PI / 2 + .1); heap('croissant', D, .26, E + .42, .22, .55, 9, 1.3); return [[D, E + .42, .36, .35]]; },
    potion(T, E, D) { const tone = ['#8c2226', '#8c2226', '#35664a', '#42598a', '#96742c']; T(() => { for (let i = 0; i < 14; i++) vial(-.16 + floor(i / 7) * .15, .92, -1.0 + (i % 7) * .15 + R(-.02, .02), tone[(i * 3) % 5], R(1.0, 1.35)); for (const [z, id, s] of [[.22, 'ceramic_vase_01', .8], [.48, 'ceramic_vase_03', .9], [.70, 'ceramic_vase_01', .65]]) prop(id, at(-.08, .92, z, R(0, 6), 0, 0, s)); prop('brass_pot_01', at(.05, .92, .95, 1, 0, 0, .85)); for (const z of [.30, .58]) prop('wooden_bowl_02', at(.16, .92, z, 0, 0, 0, 1.3)); }); prop('wicker_basket_02', at(D, 0, E + .30, 0, 0, 0, 1.7)); prop('ceramic_vase_03', at(D - .1, 0, E + .62, 0, 0, 0, 1.5)); return [[D, E + .42, .30, .5]]; },
    smith(T, E, D) { T(() => { for (let i = 0; i < 4; i++) prop('cross_pein_hammer', at(.02, .945, -1.05 + i * .24, PI / 2, PI / 2, 0, 1.15)); for (let i = 0; i < 3; i++) prop('wooden_axe_03', at(.02, .955, .02 + i * .26, 0, 0, PI / 2, .9)); prop('ornate_war_hammer', at(-.2, .95, .95, PI / 2, PI / 2)); }); swords(D, -E - .42); anvil(at(D + .05, 0, E + .55, 1.1)); return [[D, -E - .42, .31, .75], [D + .05, E + .55, .32, .85]]; },
    boots(T, E, D) { T(() => { for (let i = 0; i < 3; i++) prop('rubber_boots', at(.30, .92, -.92 + i * .46, 0, 0, 0, .98)); for (let i = 0; i < 3; i++) put('prop', leather(new THREE.CylinderGeometry(.065, .065, .5, 14)), at(0, .985 + (i === 2 ? .11 : 0), .62 + (i === 2 ? .07 : i * .14), 0, 0, PI / 2), ['#ffffff', '#b98d68', '#dcb48c'][i], 1, { uv:true }); }); crate(D, 0, E + .40, PI / 2 + .1); prop('rubber_boots', at(D + .30, .26, E + .32, .2, .15, 0)); return [[D, E + .40, .36, .35]]; },
    tavern(T, E, D) { T(() => { for (let i = 0; i < 6; i++) within(at(.10 - (i % 2) * .2, .92, -.7 + i * .2, R(0, 6), 0, 0, .34), () => { lathe('gilt', [[0, 0], [.205, 0], [.215, .03], [.185, .06], [.160, .40], [.170, .43], [.15, .43], [.145, .10], [0, .08]], null, PEWTER, 14); bar('gilt', [V(.15, .38, 0), V(.30, .36, 0), V(.28, .15, 0), V(.18, .11, 0)], .022, PEWTER); }); prop('carved_wooden_plate', at(.0, .92, .70, 0, 0, 0, 1.2)); heap('croissant', 0, .95, .70, .13, .2, 4); prop('ceramic_vase_01', at(-.05, .92, .98, 0, 0, 0, .8)); }); const q = [[D, -E - .48, 1], [D, E + .48, 1], [D, E + 1.32, .92]]; for (const [x, z, k] of q) prop('wine_barrel_01', at(x, 0, z, R(0, 6), 0, 0, k)); prop('wine_barrel_01', at(D, .87, E + .48, 1, 0, 0, .55)); return q.map(([x, z, k]) => [x, z, .38 * k, .88]); },
    goods(T, E, D) { T(() => { for (let i = 0; i < 3; i++) prop('wooden_lantern_01', at(.05, .92, -.92 + i * .32, R(0, 6), 0, 0, .8)); prop('brass_pot_01', at(-.02, .92, .12, 0, 0, 0, .9)); prop('brass_pan_01', at(.1, .92, .50, PI / 2)); prop('wooden_bowl_02', at(.05, .92, .72, 0, 0, 0, 1.6)); prop('wicker_basket_02', at(0, .92, .98, 0, 0, 0, 1.1)); }); prop('wooden_bucket_01', at(D, 0, E + .30, .4)); prop('wooden_bucket_01', at(D - .06, 0, E + .74, 1.2)); return [[D, E + .5, .34, .5]]; },
    grocer(T, E, D) { const list = [['food_apple_01', 1.05, -1.02], ['lemon', 1.15, -.52], ['food_pomegranate_01', .95, 0], ['yellow_onion', 1.15, .52], ['sweet_potato', 1.4, 1.02]]; T(() => { for (const [id, k, z] of list) within(at(.0, .95, z, 0, 0, -.13), () => { prop('wooden_crate_01', at(0, 0, 0, PI / 2, 0, 0, [.62, .55, 1.0])); heap(id, 0, .10, 0, .32, .42, 20, k); }); }); crate(D, 0, E + .42, PI / 2); heap('sweet_potato', D, .25, E + .42, .28, .62, 26, 1.7); prop('wicker_basket_02', at(D, 0, -E - .3, 0, 0, 0, 1.7)); heap('food_apple_01', D, .29, -E - .3, .17, .17, 5, 1.1); return [[D, E + .42, .36, .35], [D, -E - .3, .24, .4]]; },
    armour(T, E, D) { T(() => { for (let i = 0; i < 3; i++) prop('antique_estoc', at(-.30, .95, -.95 + i * .2, PI / 2, PI / 2, 0, .62)); prop('ornate_war_hammer', at(-.2, .95, .0, PI / 2, PI / 2)); prop('kite_shield', at(.0, .97, .66, 0, -PI / 2 + .0, 0, .62)); }); for (const z of [-.72, 0, .72]) prop('kite_shield', at(D + .20, .72, z, PI / 2, -.20, 0, .80)); swords(D, E + .42); return [[D, E + .42, .31, .75]]; },
  };
  // leather for rolls: a clean spot of the boots' tile in the atlas
  function leather(g) { g = g.toNonIndexed(); const boot = list.find(p => p.id === 'rubber_boots'), u = raw[boot.start * 8 + 6], v = raw[boot.start * 8 + 7], n = Math.ceil(Math.sqrt(26)), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, (floor(u * n) + .1 + .8 * a.getX(i)) / n, (floor(v * n) + .1 + .4 * a.getY(i)) / n); return g; }
  function stall(id, w, dye) {
    const deep = .92, oak = '#8b745d';
    for (const e of [-1, 1]) { timber('oak', at(.86, .97, e * (w / 2 - .05)), .085, 1.94, .085, oak); timber('oak', at(-.94, 1.23, e * (w / 2 - .05)), .085, 2.46, .085, oak); timber('oak', at(-.04, 2.17, e * (w / 2 - .05), 0, 0, -.285), 1.86, .06, .06, oak); timber('oak', at(.70, 1.76, e * (w / 2 - .05), 0, 0, -.8), .42, .05, .05, oak); }
    timber('oak', at(.86, 1.95, 0), .07, .08, w, oak); timber('oak', at(-.94, 2.46, 0), .07, .08, w, oak);
    // counter: plank front, thick top
    const n = 6; for (let i = 0; i < n; i++) timber('plank', at(.40, .43, (i - (n - 1) / 2) * w * .93 / n), .035, .84, w * .93 / n - .012, ['#d9c8b2', '#c4b29c', '#e0d0bb'][i % 3], .005); for (const e of [-1, 1]) timber('plank', at(0, .43, e * w * .465), .78, .84, .035, '#c4b29c', .005);
    for (let i = 0; i < 3; i++) timber('oak', at(-.31 + i * .31, .895, 0), .305, .05, w, ['#a48b70', '#977e64', '#ab9277'][i], .008); for (const y of [.14, .76]) timber('oak', at(.425, y, 0), .03, .07, w * .95, '#75614d', .006);
    canopy(w + .30, dye); const sides = stock[id](run => run(), w / 2, .56);
    // small lantern under the front beam
    for (const e of [-1, 1]) within(at(.74, 1.36, e * (w / 2 - .34)), () => { prop('wooden_lantern_01', at(0, 0, 0, .4 * e, 0, 0, .62)); bar('iron', [V(0, .31, 0), V(0, .55, 0)], .006); });
    return sides;
  }
  // goods in front of a real shop window: x = 0 at the wall
  // what stands on the window sill itself, x = .32 is the middle of the board
  const window_ = {
    boots(y) { for (const [z, a, k] of [[-.98, .1, .86], [-.12, -.15, .78], [.62, .2, .86]]) prop('rubber_boots', at(.34, y, z, a, 0, 0, k)); for (let i = 0; i < 3; i++) put('prop', leather(new THREE.CylinderGeometry(.05, .05, .36, 12)), at(.32, y + .05 + (i === 2 ? .085 : 0), 1.02 + (i === 2 ? 0 : i ? .055 : -.055), 0, 0, PI / 2), ['#ffffff', '#b98d68', '#dcb48c'][i], 1, { uv:true }); },
    potion(y) { const tone = ['#8c2226', '#35664a', '#42598a', '#96742c']; for (let i = 0; i < 9; i++) vial(.27 + (i % 2) * .13, y, -1.08 + i * .125, tone[(i * 3) % 4], R(1.1, 1.5)); prop('ceramic_vase_01', at(.33, y, .22, 1, 0, 0, .75)); prop('ceramic_vase_03', at(.33, y, .55, 0, 0, 0, .8)); prop('brass_pot_01', at(.33, y, .95, 2, 0, 0, .7)); },
    goods(y) { for (const [z, k] of [[-1.0, .72], [-.66, .6]]) prop('wooden_lantern_01', at(.33, y, z, R(0, 6), 0, 0, k)); prop('brass_pot_01', at(.33, y, -.22, 0, 0, 0, .8)); prop('wooden_bowl_02', at(.32, y, .16, 0, 0, 0, 1.3)); prop('wicker_basket_02', at(.32, y, .60, 0, 0, 0, .95)); prop('ceramic_vase_01', at(.33, y, 1.02, 0, 0, 0, .7)); },
    armour(y) { for (const z of [-.86, 0, .86]) prop('kite_shield', at(.36, y + .24, z, PI / 2, -.22, 0, .46)); for (const z of [-.43, .43]) prop('cross_pein_hammer', at(.34, y + .03, z, PI / 2 + .3, PI / 2, 0, 1)); },
  };
  function frontage(id, w, dye, sill) {
    const n = w > 4 ? 2 : 1, each = w / n, oak = '#8b745d', tw = min(2.3, w - .3), top = .70, x0 = .84;
    for (let i = 0; i < n; i++) within(at(0, 0, (i - (n - 1) / 2) * each), () => { canopy(each - .04, dye, { back:0, out:1.42, high:2.86, low:2.20 }); timber('oak', at(.03, 2.80, 0), .06, .09, each, oak); timber('iron', at(1.38, 2.02, 0), .03, .03, each - .06, '#2b2826', .004); for (const e of [-1, 1]) { bar('iron', [V(.02, 1.92, e * (each / 2 - .06)), V(.7, 1.96, e * (each / 2 - .06)), V(1.38, 2.02, e * (each / 2 - .06))], .012); bar('iron', [V(.02, 2.66, e * (each / 2 - .06)), V(1.38, 2.03, e * (each / 2 - .06))], .010); } });
    for (const e of [-1, 1]) for (const q of [-.21, .21]) timber('oak', at(x0 + q, top / 2 - .02, e * (tw / 2 - .22), 0, 0, q * .5), .055, top - .02, .06, oak); for (const e of [-1, 1]) timber('oak', at(x0, .28, e * (tw / 2 - .22)), .42, .06, .035, oak);
    for (let i = 0; i < 3; i++) timber('oak', at(x0 - .205 + i * .205, top, 0), .20, .042, tw, ['#a48b70', '#977e64', '#ab9277'][i], .007);
    if (sill) window_[id](sill);
    const sides = stock[id](run => within(at(x0, top + .021 - .92, 0), run), tw / 2, x0); for (const e of [-1, 1]) within(at(1.25, 1.50, e * (w / 2 - .25)), () => { prop('wooden_lantern_01', at(0, 0, 0, .4 * e, 0, 0, .62)); bar('iron', [V(0, .31, 0), V(0, .56, 0)], .006); });
    return { sides, tw, x0, top };
  }

  for (const shop of MARKET) {
    const { s, z, w, id, front:fx } = shop, turn = s < 0 ? 0 : PI, near = fx !== undefined ? s * (fx - X) : wall(s, z, 1.5, w / 2 - .3) ?? wall(s, z, 1.5, .3) ?? 5.6, cx = fx ?? X + s * max(3.6, min(near, 6.1) - 1.06), g = max(ground(cx - s * .8, z), ground(cx - s * .8, z + w / 2)) + .01; let sides, tw, x0 = 0, top = .92;
    within(at(cx, g, z, turn), () => { if (fx === undefined) { sides = stall(id, w, shop.dye); tw = w; } else ({ sides, tw, x0, top } = frontage(id, w, shop.dye, shop.sill)); });
    const [sz, sy] = shop.sign, y = ground(X, z) + sy, reach = style === 'wood' ? 1.36 : 1.28, size = style === 'wood' ? 1.28 : 1, face = wall(s, sz, sy, .1) ?? wall(s, sz, sy - .5, .1) ?? near;
    within(at(X + s * (face - .01), y + (size - 1) * .6, sz, turn, 0, 0, size), () => (style === 'wood' ? woodSign : ironSign)(id, reach));
    shop.at = [cx, z]; shop.look = [X + s * (face - .8), y - .35, sz];
    const C = cos(turn), S = sin(turn), world = (u, v) => [cx + u * C + v * S, z - u * S + v * C], block = (u, v, a, b, h) => { const [x, q] = world(u, v); solids.push({ kind:'box', x, z:q, w:a, d:b, turn, y0:g - .3, y1:g + h, of:id }); };
    if (fx === undefined) { block(0, 0, .95, w, 1.02); for (const e of [-1, 1]) { block(.86, e * (w / 2 - .05), .10, .10, 1.95); block(-.94, e * (w / 2 - .05), .10, .10, 2.4); } } else block(x0, 0, .64, tw, 1.0);
    for (const [u, v, r, h] of sides) { const [x, q] = world(u, v); solids.push({ kind:'drum', x, z:q, r, y0:g - .3, y1:g + max(h, .72), of:id }); }
    const [tx, tz] = world(x0 + .45, 0); targets.push({ id:'market-' + id, x:tx, z:tz, range:w > 4 ? 3 : 2.3, prompt:shop.verb, use:() => kit.trade.open(shop.shop) });
    const [lx, lz] = world(x0 + .7, 0); lamps.push([lx, lz, 5.4, .62, 1.9]); const [mx, mz] = world(1.2, sz - z); lamps.push([mx, mz, 3.4, .55, sy]); stats.shops++;
  }
  // ropes with a few lanterns, only where houses stand on both sides
  for (const z of [809.0, 843.2, 857.4]) { const y = 5.9, a = wall(-1, z, y, .2) ?? wall(-1, z, 4.6, .3), b = wall(1, z, y, .2) ?? wall(1, z, 4.6, .3); if (!a || !b) continue; const g = ground(X, z), A = X - a, B = X + b, f = t => g + y - 1.0 * 4 * t * (1 - t) * .55; const pts = Array.from({ length:15 }, (_, i) => V(A + (B - A) * i / 14, f(i / 14), z)); bar('iron', pts, .011, '#5a4c3c', { sides:4 }); for (const t of [.2, .4, .6, .8]) { const x = A + (B - A) * t; prop('wooden_lantern_01', at(x, f(t) - .33, z, R(0, 6), 0, 0, .62)); } lamps.push([X, z, 6.5, .34, 4.6]); }

  const group = new THREE.Group(); group.name = 'market';
  for (const [k, l] of Object.entries(bins)) { if (!l.length) continue; const mesh = new THREE.Mesh(mergeGeometries(l), make[k]); mesh.name = 'market-' + k; mesh.castShadow = k !== 'glow'; mesh.receiveShadow = true; mesh.geometry.computeBoundingSphere(); group.add(mesh); stats[k] = mesh.geometry.attributes.position.count / 3; stats.triangles += stats[k]; }
  const before = kit.lamps.length; for (const [x, z, radius, power, y] of lamps) kit.addLamp(x - kit.TX, z - kit.TZ, { y, radius, power, color:'#ffb066' }); const own2 = kit.lamps.splice(before);
  light.dress(group); kit.scene.add(group); walk.add('market', solids.map(s => ({ ...s, x:s.x - kit.TX, z:s.z - kit.TZ })));
  for (const t of targets) kit.play.target(t); stats.solids = solids.length; let haze = 0;
  return { group, stats, solids, targets, plan:MARKET, tick(p) { wind.value = performance.now() / 1000 % 3600; const d = hypot(p.x - X, p.z - max(795, min(870, p.z))); group.visible = haze > 0 && d < 420; kit.film.grade.uniforms.nearHaze.value = .6 * haze * (1 - THREE.MathUtils.smoothstep(d, 20, 90)); },
    show(on) { group.visible = on; for (const l of own2) { const i = kit.lamps.indexOf(l); if (on && i < 0) kit.lamps.push(l); if (!on && i >= 0) kit.lamps.splice(i, 1); } light.paintLamps(); haze = on ? 1 : 0; kit.renderer.shadowMap.needsUpdate = true; } };
}
