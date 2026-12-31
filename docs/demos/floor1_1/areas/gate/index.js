// 北門、整圈城牆、西北門、東北門、護城河和三座石橋。
// 先在「正北」建模，再繞廣場轉到所屬方位。角度為地圖順時針度數。
import { createWaterMaterial } from '../../../../shared/water/water-material.js';
import { steady } from '../../shared/buildings/palace-tools.js';
import { lean } from '../../shared/buildings/lean.js';
import { gateSolids } from './gate-solids.js';

const { sin, cos, PI, sqrt, hypot, round, abs, atan2 } = Math;
const rad = d => d * PI / 180, deg = r => r * 180 / PI;
// 石料顏色和 kit 的城牆、淺石、深石一致
const WALL = '#cabb97', PALE = '#e6dcc4', DARK = '#a39b8c', SHAFT = '#e0d3b6';
const WOOD = '#8f6844', WOOD_DARK = '#6b4b33', IRON = '#3f4a54', HOLE = '#27313b', BRASS = '#c79a4b', GRASS = '#7db855';
const SURFACE = -1.9, BED = -3.4;

export async function build(kit) {
  const { THREE, R, TX, TZ, mats, ashlar, shingle, cutStone, stoneCutter, faceted, turned, mergeGeometries, town, phone } = kit;
  const H = town.wall, random = kit.randomizer(1001), spread = (a, b) => a + (b - a) * random();
  const HALF = deg(Math.asin(town.tower / R));          // 城門中線到塔心
  const near = (d, g = 0) => abs((d - g + 540) % 360 - 180);
  const group = kit.townGroup();

  // fabric 的磚層高度取自斜面方向，錐面各片會錯位。這裡改用高度，令磚層和瓦片繞塔對齊。
  const level = code => code.replace('vec2 fab=vec2(dot(fabAt,ft),dot(fabAt,cross(fn,ft)));',
    'vec2 fab=vec2(dot(fabAt,ft),abs(fn.y)>.96?dot(fabAt,cross(fn,ft)):fabAt.y/sqrt(1.-fn.y*fn.y));');
  const tile = shingle('#d9743f', .5, .52), roofing = tile.onBeforeCompile, tileKey = tile.customProgramCacheKey();
  tile.customProgramCacheKey = () => tileKey + 'gate';
  tile.onBeforeCompile = (shader, renderer) => { roofing.call(tile, shader, renderer); shader.fragmentShader = level(shader.fragmentShader); };
  const paving = mats.paving();

  // ---- 材質。石作共用一個材質：頂點色分石種，uv.x 為青苔量
  const bare = ashlar('#ffffff', 1.5, .7);
  bare.vertexColors = true;
  const before = bare.onBeforeCompile, key = bare.customProgramCacheKey();
  bare.customProgramCacheKey = () => key + 'gate';
  bare.onBeforeCompile = (shader, renderer) => {
    before.call(bare, shader, renderer);
    shader.vertexShader = 'varying vec2 mark;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nmark=uv;');
    // 世界座標約一千公尺，用螢幕導數求方位會抖動成雜點。改用頂點帶來的方位角 uv.y。
    shader.fragmentShader = 'varying vec2 mark; uniform vec3 uDaylight, uHalls[6]; uniform float uLamp, uGates[3];\n' + level(shader.fragmentShader)
      .replace('normalize(cross(dFdx(fabAt),dFdy(fabAt)))', 'vec3(sin(mark.y),0.,cos(mark.y))*sqrt(max(0.,1.-pow(normalize(fabUp).y,2.)))+vec3(0.,normalize(fabUp).y,0.)')
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 q=fabAt.xz-vec2(${TX.toFixed(1)},${TZ.toFixed(1)});
        float along=atan(q.x,-q.y)*${R.toFixed(1)}+length(q)*.6, up=fabAt.y;
        // 大片青苔、簷下水痕、近水的潮線
        float patches=fabNoise(vec2(along*.055,up*.075))*.62+fabNoise(vec2(along*.31,up*.17))*.38;
        float moss=smoothstep(.46,.72,patches)*mark.x;
        float drip=smoothstep(.45,.85,fabNoise(vec2(along*.8,up*.05)))*smoothstep(9.,29.,up)*step(up,30.);
        float wet=1.-smoothstep(-1.5,.4,up+fabNoise(vec2(along*.7,3.))*.7);
        float level=dot(diffuseColor.rgb,vec3(.3,.6,.1));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.86,.36)*level*1.12,moss*.72);
        diffuseColor.rgb*=1.-.16*drip;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.58,.36)*level,wet*.75);
      }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      // 地面反光，令背光面不致變成泥色
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(.085,.09,.10)*uDaylight;
      // 共用燈光圖只照到近地面。牆頂走道和塔內通道的燈按已知位置直接計算
      if(uLamp>.01&&fabAt.y>29.5&&fabAt.y<37.){
        vec2 q=fabAt.xz-vec2(${TX.toFixed(1)},${TZ.toFixed(1)});
        float turn=degrees(atan(q.x,-q.y)), slot=radians(floor(turn/3.)*3.+1.5), warm=0.;
        vec3 up=normalize(fabUp), at=vec3(q.x,fabAt.y,q.y), way;
        way=vec3(494.17*sin(slot),32.2,-494.17*cos(slot))-at;
        float open=1.;
        for(int i=0;i<3;i++){float gap=mod(turn-uGates[i]+540.,360.)-180.;open*=smoothstep(4.2,5.2,abs(gap));}
        warm+=open*max(dot(normalize(way),up)*.8+.2,0.)/(1.+.11*dot(way,way));
        for(int i=0;i<6;i++){way=uHalls[i]-at;warm+=max(dot(normalize(way),up)*.5+.1,0.)/(1.+.16*dot(way,way));}
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.47,.17)*warm*uLamp*2.2;
      }`);
    Object.assign(shader.uniforms, { uDaylight:kit.daylight, uLamp:kit.lamp, uHalls:{ value:halls }, uGates:{ value:town.gates } });
  };
  const stone = steady(bare);
  const halls = [];   // 塔內通道的燈，鎮座標
  const block = cutStone('#e3d8bf');
  // 雜項材質：頂點色分物料，uv.x 為入夜後的發光量。火光輕微搖動
  const mixed = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.86, side:THREE.DoubleSide }), clock = { value:0 };
  mixed.customProgramCacheKey = () => 'gate-mixed';
  mixed.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uLamp:kit.lamp, uClock:clock });
    shader.vertexShader = 'varying float glow, phase;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nglow=uv.x; phase=floor(position.x*.5)+floor(position.z*.5)*1.7;');
    shader.fragmentShader = 'varying float glow, phase; uniform float uLamp, uClock;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance+=vec3(1.,.43,.13)*glow*uLamp*(1.+.09*sin(uClock*7.1+phase)+.06*sin(uClock*11.7+phase*2.3));`);
  };
  const lucky = kit.randomizer(77), lampSpots = [];

  // ---- 收集零件，每種材質合成一個網格
  const parts = new Map(), tint = new THREE.Color(), place = new THREE.Matrix4(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  function put(mat, geo, hex, moss = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count;
    if (hex) {
      tint.set(hex);
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) tint.toArray(c, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      if (moss && mat === mixed) for (let i = 0; i < n; i++) g.attributes.uv.setX(i, moss);
    }
    else if (mat !== block) g.deleteAttribute('uv');
    g.applyMatrix4(place);
    if (mat === stone || mat === mixed) g = trim(g);
    if (mat === stone) {
      n = g.attributes.position.count;
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < n; i += 3) {
        A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); B.cross(C);
        const way = atan2(B.x, B.z);
        for (let j = 0; j < 3; j++) uv.setXY(i + j, moss, way);
      }
    }
    if (!parts.has(mat)) parts.set(mat, []);
    parts.get(mat).push(g);
  }
  // 去掉貼地、貼在垛口底和沉在水底的朝下面
  function trim(g) {
    const p = g.attributes.position, keep = [];
    for (let i = 0; i < p.count; i += 3) {
      const y = p.getY(i), flat = abs(y - p.getY(i + 1)) + abs(y - p.getY(i + 2)) < .001;
      if (flat) {
        const up = (p.getZ(i + 1) - p.getZ(i)) * (p.getX(i + 2) - p.getX(i)) - (p.getX(i + 1) - p.getX(i)) * (p.getZ(i + 2) - p.getZ(i));
        if (up < 0 && (y < .3 || y > 31.2 && y < 33.3) || up > 0 && y < BED + .1) continue;
      }
      keep.push(i, i + 1, i + 2);
    }
    if (keep.length === p.count) return g;
    const out = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) {
      const v = new Float32Array(keep.length * a.itemSize);
      keep.forEach((k, i) => { for (let j = 0; j < a.itemSize; j++) v[i * a.itemSize + j] = a.array[k * a.itemSize + j]; });
      out.setAttribute(name, new THREE.BufferAttribute(v, a.itemSize));
    }
    return out;
  }
  // 刪去藏在牆內的面，hidden 以局部法線判斷
  function open(geo, hidden) {
    const { position:p, normal:q } = geo.attributes, v = [], n = [];
    for (let i = 0; i < p.count; i += 3) if (!hidden(q.getX(i), q.getY(i), q.getZ(i))) for (let j = i; j < i + 3; j++) { v.push(p.getX(j), p.getY(j), p.getZ(j)); n.push(q.getX(j), q.getY(j), q.getZ(j)); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    return g;
  }
  const facing = d => place.makeRotationY(-rad(d));
  const box = (mat, hex, x, y, z, w, h, d, ry = 0, moss = 0) => put(mat, new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), hex, moss);
  // 上下尺寸不同的方柱，沒有底面。bottom、top 為 [x0, x1, z0, z1]
  function frustum(mat, hex, bottom, y0, top, y1, moss = 0) {
    const at = ([a, b, c, d], y) => [[a, y, d], [b, y, d], [b, y, c], [a, y, c]], p = at(bottom, y0), q = at(top, y1), pos = [];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; pos.push(p[i], p[j], q[j], p[i], q[j], q[i]); }
    pos.push(q[0], q[1], q[2], q[0], q[2], q[3]);
    put(mat, mesh(pos), hex, moss);
  }
  function mesh(points) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    g.computeVertexNormals();
    return g;
  }
  // 圓身。每段輪廓獨立計算法線：環向平滑，線腳保持分明
  // gap 為 [y0, y1, 半角]：在東西兩側留門洞
  function lathe(mat, x, z, profile, sides, gap) {
    for (let i = 1; i < profile.length; i++) {
      const [r0, y0] = profile[i - 1], [r1, y1, hex = SHAFT] = profile[i], points = [new THREE.Vector2(r0, y0), new THREE.Vector2(r1, y1)];
      const split = gap && y0 >= gap[0] - .01 && y1 <= gap[1] + .01;
      for (const [from, turn] of split ? [[PI / 2 + gap[2], PI - 2 * gap[2]], [PI * 1.5 + gap[2], PI - 2 * gap[2]]] : [[0, PI * 2]])
        put(mat, new THREE.LatheGeometry(points, split ? sides / 2 : sides, from, turn).translate(x, 0, z), hex);
    }
  }
  // 沿城牆掃出的斷面。輪廓由外側底部向上，再到內側底部
  function sweep(mat, profile, edges, hex, moss = 0) {
    for (let i = 1; i < profile.length; i++) {
      const pos = [], [[r0, y0], [r1, y1, own, green = moss]] = [profile[i - 1], profile[i]];
      const at = (r, y, a) => [r * sin(rad(a)), y, -r * cos(rad(a))];
      for (const [a, b] of edges) { const A = at(r0, y0, a), B = at(r1, y1, a), C = at(r0, y0, b), D = at(r1, y1, b); pos.push(A, B, C, B, D, C); }
      place.identity();
      put(mat, mesh(pos), own ?? hex, green);
    }
  }
  const shape = points => new THREE.Shape(points.map(p => new THREE.Vector2(...p)));
  const arc = (r, spring, n = 20) => Array.from({ length:n + 1 }, (_, i) => [r * cos(PI * i / n), spring + r * sin(PI * i / n)]);
  // 拱形環帶和帶拱洞的牆面，厚度沿 z，由 z0 到 z1
  const band = (r0, r1, spring, n, base = 0) => shape([[r1, base], ...arc(r1, spring, n), [-r1, base], [-r0, base], ...arc(r0, spring, n).reverse(), [r0, base]]);
  const pierced = (half, top, r, spring, n) => shape([[-half, 0], [-half, top], [half, top], [half, 0], [r, 0], ...arc(r, spring, n), [-r, 0]]);
  const extrude = (s, z0, z1) => new THREE.ExtrudeGeometry(s, { depth:z1 - z0, bevelEnabled:false }).translate(0, 0, z0);

  // ---- 牆頂垛口：垛身、壓頂和射孔
  function merlon(x, z, ry, w, y, rich) {
    const h = 1.5, turn = g => g.rotateY(ry).translate(x, y, z);
    if (rich) {
      // 中間留射孔
      const s = w / 2 - .11;
      for (const k of [-1, 1]) put(stone, turn(new THREE.BoxGeometry(s, h, .8).translate(k * (w / 4 + .055), h / 2, 0)), SHAFT);
      put(stone, turn(new THREE.BoxGeometry(w, .34, .8).translate(0, h - .17, 0)), SHAFT);
      put(stone, turn(faceted(new THREE.CylinderGeometry(.42, .74, .34, 4, 1).rotateY(PI / 4).scale((w + .3) / 1.045, 1, 1)).translate(0, h + .17, 0)), PALE);
    } else put(stone, turn(new THREE.BoxGeometry(w, h + .2, .8).translate(0, h / 2 + .1, 0)), PALE);
  }
  const bracket = (x, y, z, ry, w = .5, h = 1.3, d = .95) =>
    put(stone, open(extrude(shape([[0, 0], [0, h], [d, h], [d, h * .62], [d * .5, h * .3]]), -w / 2, w / 2), (a, b) => a < -.9 || b > .9).rotateY(ry + PI / 2).translate(x, y, z), DARK);

  // 門、窗：外框突出，黑色窗面在框內。面向 +Z 建模後轉向
  function window_(x, y, z, ry, w, h, bars = true) {
    const r = w / 2, turn = g => g.rotateY(ry).translate(x, y, z);
    put(stone, turn(open(extrude(band(r, r + .38, h - r, 7), -.35, .42), (a, b, c) => c < -.9)), PALE);
    put(mixed, turn(new THREE.ShapeGeometry(shape([[-r, 0], [r, 0], ...arc(r, h - r, 7)])).translate(0, 0, .07)), HOLE, lucky() < .55 ? .5 + 1.1 * lucky() : 0);
    put(stone, turn(open(new THREE.BoxGeometry(w + 1.1, .32, 1).toNonIndexed(), (a, b, c) => c < -.9).translate(0, -.14, .1)), PALE);
    if (bars) { put(mixed, turn(new THREE.BoxGeometry(.09, h, .09).translate(0, h / 2, .18)), IRON); put(mixed, turn(new THREE.BoxGeometry(w, .09, .09).translate(0, h * .5, .18)), IRON); }
  }

  // ---- 圓塔
  function tower(x, rich) {
    const z = -sqrt(R * R - x * x), sides = rich ? 36 : 20, n = rich ? 24 : 16;
    lathe(stone, x, z, [[12.3, BED], [11.9, 1.1, DARK], [11.5, 1.5, PALE], [10.35, 6.4, WALL], [10.35, 6.9, PALE], [10, 7.1, PALE], [9.95, 18.6], [10.3, 18.8, PALE], [10.3, 19.4, PALE], [9.95, 19.6, PALE], [9.9, 29.4],
      [9.9, 30.2], [9.9, 30.9], [11.1, 30.9, DARK], [11.1, 31.5, PALE], [10.8, 31.7, PALE], [10.79, 33.2], [10.75, 36.2], [11.2, 36.4, PALE], [11.5, 36.9, PALE], [11.5, 37.1, PALE]], sides, [30.2, 33.2, .125]);
    corridor(x, z);
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * PI * 2; if (abs(cos(a)) > .17) bracket(x + 9.8 * sin(a), 29.5, z + 9.8 * cos(a), a, .62, 1.42, 1.2); }
    const lights = rich ? 10 : 6;
    for (let i = 0; i < lights; i++) { const a = PI + (i + .5) / lights * PI * 2; if (abs(cos(a)) > .1) window_(x + 10.79 * sin(a), 32.4, z + 10.79 * cos(a), a, 1.35, 2.8, rich); }
    // 射孔只朝外和朝城內，避開兩側城牆
    for (const [a, y] of rich ? [[PI, 11], [PI, 23], [PI + .75, 14.5], [PI - .75, 14.5], [0, 10], [0, 22.5], [.6, 14], [-.6, 14]] : [[PI, 12], [PI, 23], [0, 12]]) window_(x + 9.96 * sin(a), y, z + 9.96 * cos(a), a, .8, 2.7, false);
    // 瓦頂略向外翹，下方有深色簷底
    put(tile, turned([[12.75, 36.9], [11.4, 38.6], [8.2, 44], [4, 51.6], [.25, 58.2]], sides).translate(x, 0, z));
    put(mixed, new THREE.LatheGeometry([[11.2, 37.05], [12.8, 36.85], [12.8, 37.0]].map(p => new THREE.Vector2(...p)), sides).translate(x, 0, z), WOOD_DARK);
    if (rich) for (let i = 0; i < 32; i++) { const a = i / 32 * PI * 2; box(mixed, WOOD, x + 11.9 * sin(a), 36.78, z + 11.9 * cos(a), .28, .3, 1.5, a); }
    put(mixed, new THREE.CylinderGeometry(.09, .16, 4, 6).translate(x, 60, z), IRON);
    put(mixed, new THREE.SphereGeometry(.52, 10, 7).translate(x, 58.5, z), BRASS);
    put(mixed, new THREE.SphereGeometry(.24, 8, 6).translate(x, 62, z), BRASS);
  }

  // 塔內通道，連接城牆走道和門樓頂。淨寬 2.4、淨高約 3 公尺
  function corridor(x, z) {
    const y = H + .25;
    box(stone, PALE, x, y - .25, z, 21.6, .5, 2.7);
    box(stone, SHAFT, x, 33.6, z, 21.4, .5, 3);
    for (const s of [-1, 1]) box(stone, WALL, x, y + 1.57, z + s * 1.38, 21.4, 3.24, .36);
    for (const s of [-1, 1]) {
      for (const q of [-1, 1]) box(stone, PALE, x + s * 10.75, y + 1.57, z + q * 1.5, .9, 3.24, .62);
      box(stone, PALE, x + s * 10.8, 33.65, z, 1.1, .6, 4);
    }
    lantern(x, 32.3, z, 0, false);
    halls.push(new THREE.Vector3(x, 32.6, z).applyMatrix4(place));
    box(mixed, IRON, x, 33.15, z, .06, .5, .06);
  }

  // ---- 城門。局部座標：橋在 -Z，城內在 +Z
  const ARCH = 9, SPRING = 7.4, FRONT = -506.5, BACK = -491;
  function gatehouse(rich) {
    const n = rich ? 26 : 14;
    put(stone, extrude(pierced(24, H, ARCH, SPRING, n), FRONT, BACK), SHAFT, .35);
    // 兩個門面各自突出，拱券逐層後退
    for (const [out, z0, z1, half, top] of [[-1, -509, FRONT + .1, 14, 21], [1, BACK - .1, -489.2, 13.2, 20]]) {
      const face = out < 0 ? z0 : z1, lay = (a, b) => out < 0 ? [face + a, face + b] : [face - b, face - a];
      put(stone, extrude(pierced(half, top, 10.5, SPRING, n), z0, z1), WALL, .3);
      put(stone, extrude(band(ARCH + .06, 9.85, SPRING, n), ...lay(1.3, 2.5)), PALE);
      put(stone, extrude(band(9.75, 10.6, SPRING, n), ...lay(.6, 1.6)), DARK);
      put(stone, extrude(band(12, 12.5, SPRING, n, SPRING - .3), ...lay(-.42, .4)), PALE);
      for (const s of [-1, 1]) {
        box(stone, PALE, s * 12.25, SPRING - .55, face, 1.1, .6, 1.3);
        box(stone, PALE, s * 9.95, SPRING - .1, face - out * 1.25, 1.5, .5, 2.1);
        box(stone, DARK, s * (half + 10.6) / 2, .55, face + out * .1, half - 10.4, 1.1, .7);
      }
      box(stone, PALE, 0, top + .2, (z0 + z1) / 2 + out * .2, half * 2 + .9, .55, abs(z1 - z0) + .5);
      frustum(stone, DARK, [-half - .2, half + .2, z0, z1], top + .45, out < 0 ? [-half - .2, half + .2, z1 - .3, z1] : [-half - .2, half + .2, z0, z0 + .3], top + 1.7);
      if (!rich) { put(stone, extrude(band(10.5, 11.8, SPRING, n), ...lay(-.16, .3)), PALE); continue; }
      // 拱石和門邊石逐件切割，長短交替
      const cut = stoneCutter(out < 0 ? 71 : 172), stones = 21;
      const lay3 = (g, x, y, a = 0) => put(block, g.rotateZ(a).rotateY(out < 0 ? PI : 0).translate(x, y, face + out * .06));
      for (let i = 0; i < stones; i++) {
        const a = PI * (i + .5) / stones, key_ = i === 10, long = key_ ? 2.1 : i % 2 ? 1.36 : 1.5, mid = 10.42 + long / 2;
        const g = cut(PI * 11.1 / stones - .05, long, key_ ? 1.1 : .62), p = g.attributes.position;
        for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) * (1 + p.getY(j) / 11.2));
        g.computeVertexNormals();
        lay3(g, mid * cos(a) , SPRING + mid * sin(a), out < 0 ? PI / 2 - a : a - PI / 2);
      }
      for (const s of [-1, 1]) {
        const row = .795, rows = Math.floor((top - 1.4) / row), room = half + .08 - 10.42;
        for (let i = 0; i < rows; i++) {
          const y = 1.12 + (i + .5) * row, jamb = i % 2 ? 1.2 : 1.7, full = i < 8 && room < 3;
          if (i < 8) lay3(cut(jamb, row + .03, .62), s * (10.42 + jamb / 2), y);
          const w = full ? room - jamb : i % 2 ? 1.6 : 1.05;
          lay3(cut(w, row + .03, .6), s * (half + .08 - w / 2), y);
        }
      }
    }
    // 門面石徽：盾形、圓環和光芒
    if (rich) {
      const z = FRONT - .05;
      for (const s of [-1, 1]) {
        put(stone, extrude(shape([[-1.3, 3.2], [1.3, 3.2], [1.3, 1.3], [.9, .5], [0, -.2], [-.9, .5], [-1.3, 1.3]]), -.35, .1).rotateY(PI).translate(s * 12.4, 15.6, -509), PALE);
        put(stone, new THREE.TorusGeometry(.62, .12, 6, 18).translate(s * 12.4, 17.5, -509.12), DARK);
        box(stone, DARK, s * 12.4, 17.4, -509.12, .14, 2.4, .14);
      }
      for (let i = -2; i <= 2; i++) window_(i * 7.2, 23.6, z, PI, 1.7, 3.5);
      for (const s of [-2, 2]) window_(s * 8.6, 23.4, BACK, 0, 1.6, 3.3);
    } else for (const i of [-1, 0, 1]) { window_(i * 8, 23.8, FRONT, PI, 1.6, 3.2, false); window_(i * 8, 23.8, BACK, 0, 1.6, 3.2, false); }
    // 頂部走道、女牆和牛腿
    box(stone, PALE, 0, H + .1, (FRONT + BACK) / 2, 47, .2, 15.4);
    for (const [z, out] of [[FRONT - .55, -1], [BACK + .45, 1]]) {
      box(stone, DARK, 0, H - .1, z + out * .02, 46, .6, 1.2);
      box(stone, SHAFT, 0, H + .75, z, 46, 1.3, .8);
      box(stone, PALE, 0, H + 1.45, z, 46, .18, 1.05);
      const count = 15;
      for (let i = 0; i < count; i++) if (out < 0 || rich) merlon((i - (count - 1) / 2) * 2.72, z, 0, 1.6, H + 1.5, rich && out < 0);
      for (let i = 0; i < 25; i++) if (out < 0 || rich) bracket((i - 12) * 1.72, H - 1.7, out < 0 ? FRONT + .1 : BACK - .1, out < 0 ? PI : 0, .52, 1.35, 1.1);
    }
    // 城內門腳的石階，補滿路面和房屋區之間的空隙
    for (const s of [-1, 1]) box(stone, PALE, s * 11.55, .05, -489.4, 4.7, .14, 3.1);
    passage(rich);
    for (const s of [-1, 1]) { torch(s * 13.1, 5.4, -509.3, -1); torch(s * 12.3, 5.2, -489, 1); }
  }
  // 牆上的火盆
  function torch(x, y, z, out) {
    box(mixed, IRON, x, y - .5, z + out * .3, .14, .14, .8);
    box(mixed, IRON, x, y - .7, z + out * .06, .34, 1.1, .12);
    put(mixed, new THREE.CylinderGeometry(.42, .16, .6, 8).translate(x, y - .1, z + out * .68), IRON);
    for (const [dx, h, w, g] of [[0, 1.15, .27, 5], [.14, .75, .17, 3.4], [-.13, .85, .18, 3.8]])
      put(mixed, new THREE.SphereGeometry(w, 6, 4).scale(1, h / w / 2, 1).translate(x + dx, y + .2 + h / 2 - .1, z + out * (.68 + dx)), '#ff9a3c', g);
    shine(x, y + .5, z + out * .9, 17, 1.15);
  }
  // 登記一盞燈，位置由局部座標轉到鎮座標
  function shine(x, y, z, radius, power) {
    A.set(x, y, z).applyMatrix4(place);
    kit.addLamp(A.x, A.z, { y:A.y, radius, power, color:'#ffa04a' });
  }

  function passage(rich) {
    // 肋拱落在兩側壁柱
    for (const z of rich ? [-505.7, -502.4, -491.9] : [-500, -495]) put(stone, extrude(band(8.62, 9.1, SPRING, rich ? 26 : 14), z - .45, z + .45), PALE);
    for (const s of [-1, 1]) {
      box(stone, DARK, s * 8.95, .4, -499, .34, .8, 14.6);
      box(stone, PALE, s * 8.95, SPRING, -499, .5, .36, 14.6);
      if (rich) box(mixed, '#57524a', s * 8.99, 4, -504, .1, 6.6, .34);
    }
    // 鐵閘升到拱頂，下緣離地 13 公尺
    const low = 13.2, step = rich ? .74 : 1.5;
    for (let x = 0; x < 6.8; x += step) for (const s of x ? [-1, 1] : [1]) {
      const top = SPRING + sqrt(ARCH * ARCH - x * x) + .2;
      box(mixed, IRON, s * x, (low + top) / 2, -504, .17, top - low, .17);
      if (rich) put(mixed, new THREE.ConeGeometry(.17, .6, 4).rotateX(PI).translate(s * x, low - .3, -504), IRON);
    }
    for (const y of [13.5, 14.4, 15.3]) box(mixed, IRON, 0, y, -504.12, 2 * sqrt(81 - (y - SPRING) ** 2), .19, .12);
    // 門扇向城內打開，貼近側壁
    const planks = rich ? 11 : 3, W = 7.8, swing = rad(4);
    for (const s of [-1, 1]) {
      const at = g => g.rotateY(-s * swing).translate(s * 8.52, 0, -501.6);
      const height = q => 7.4 + .48 * sqrt(Math.max(0, 61 - (W - q) ** 2));
      const leaf = (g, hex) => put(mixed, at(g.translate(-s * .16, 0, 0)), hex);
      for (let i = 0; i < planks; i++) {
        const w = W / planks, q = (i + .5) * w, g = new THREE.BoxGeometry(.26, 1, w - .035).translate(0, .5, q), p = g.attributes.position;
        for (let j = 0; j < p.count; j++) if (p.getY(j) > .5) p.setY(j, height(p.getZ(j))); else p.setY(j, .12);
        g.computeVertexNormals();
        leaf(g, i % 3 === 1 ? '#86603f' : i % 3 ? WOOD : '#6d4c32');
      }
      if (!rich) continue;
      for (const y of [1.5, 4.6, 7.2, 9.6]) {
        const from = y > 9 ? 2.2 : y > 7.3 ? 1 : .1;
        leaf(new THREE.BoxGeometry(.4, .34, W - from).translate(0, y, from + (W - from) / 2), IRON);
        for (let q = from + .4; q < W; q += .72) leaf(new THREE.OctahedronGeometry(.13).translate(-s * .22, y, q), '#6e7a84');
      }
      for (const q of [.14, W - .14]) leaf(new THREE.BoxGeometry(.36, 7.2, .3).translate(0, 3.8, q), WOOD_DARK);
      leaf(new THREE.TorusGeometry(.42, .07, 6, 16).rotateY(PI / 2).translate(-s * .32, 3.1, W - 1), BRASS);
      for (const z of [-505.7, -491.9]) lantern(s * 8.45, 4.6, z, s);
    }
  }
  function lantern(x, y, z, side = 0, cast = true) {
    if (side) { box(mixed, IRON, x - side * .35, y + .95, z, .9, .1, .1); x -= side * .7; }
    put(mixed, new THREE.CylinderGeometry(.27, .2, .62, 6).translate(x, y + .4, z), '#ffe7ac', 3.2);
    if (cast) shine(x, y + .4, z, 12, .9);
    put(mixed, new THREE.ConeGeometry(.42, .4, 6).translate(x, y + .9, z), IRON);
    put(mixed, new THREE.CylinderGeometry(.3, .16, .14, 6).translate(x, y + .05, z), IRON);
    for (let i = 0; i < 3; i++) { const a = i * PI / 3 + PI / 6; box(mixed, IRON, x, y + .4, z, .58 * abs(cos(a)) + .05, .62, .05, a); }
  }

  // 北門內側的木造哨廊
  function gallery() {
    const y = 21.9, z0 = BACK, z1 = -487.9, half = 11.6;
    box(mixed, WOOD, 0, y, (z0 + z1) / 2, half * 2, .28, z1 - z0);
    box(mixed, WOOD_DARK, 0, y - .2, z1, half * 2 + .3, .5, .3);
    for (let i = 0; i <= 6; i++) {
      const x = -half + i * half / 3;
      box(mixed, WOOD_DARK, x, y + 2, z1 - .05, .3, 4, .3);
      box(mixed, WOOD_DARK, x, y - .4, (z0 + z1) / 2, .3, .4, z1 - z0);
      put(mixed, new THREE.BoxGeometry(.24, 2.4, .24).rotateX(-.85).translate(x, y - 1.2, z0 + 1.45), WOOD_DARK);
      if (i < 6) for (const s of [-1, 1]) put(mixed, new THREE.BoxGeometry(.16, 1.15, .16).rotateZ(s * .8).translate(x + half / 6 + s * 1.5, y + 3.45, z1 - .05), WOOD);
    }
    box(mixed, WOOD, 0, y + 1.15, z1 - .05, half * 2, .16, .22);
    box(mixed, WOOD_DARK, 0, y + 3.95, z1 - .05, half * 2 + .4, .3, .34);
    for (let i = 0; i < 46; i++) box(mixed, WOOD, -half + (i + .5) * half / 23, y + .62, z1 - .05, .09, 1, .09);
    for (const i of [-1, 0, 1]) window_(i * 6.4, y + .25, z0, 0, 1.5, 3, false);
    // 單坡瓦頂和簷口厚度
    const a = [-half - .7, half + .7], hi = y + 6, lo = y + 3.9, e = z1 + .75;
    put(tile, mesh([[a[0], lo, e], [a[1], lo, e], [a[1], hi, z0], [a[0], lo, e], [a[1], hi, z0], [a[0], hi, z0]]));
    put(mixed, mesh([[a[0], lo - .3, e], [a[1], hi - .3, z0], [a[1], lo - .3, e], [a[0], lo - .3, e], [a[0], hi - .3, z0], [a[1], hi - .3, z0]]), WOOD);
    box(mixed, WOOD_DARK, 0, lo - .13, e, half * 2 + 1.4, .3, .12);
    for (const s of a) put(mixed, new THREE.BoxGeometry(.16, .34, hypot(e - z0, hi - lo)).rotateX(atan2(hi - lo, e - z0)).translate(s, (hi + lo) / 2 - .13, (e + z0) / 2), WOOD_DARK);
  }

  // ---- 石橋。橋面和路面同高，寬 18 公尺
  const IN = R + 9, OUT = R + 35, END = R + 40;
  function bridge(rich) {
    put(paving, mesh([[-9.1, .02, -488], [9.1, .02, -488], [9.1, .02, -END], [-9.1, .02, -488], [9.1, .02, -END], [-9.1, .02, -END]]));
    const spans = [[1.2, 7.6], [9.8, 16.2], [18.4, 24.8]], steps = rich ? 12 : 8;
    const curve = ([a, b], rise = 2.05, y = -2.7) => Array.from({ length:steps + 1 }, (_, i) => { const t = PI * i / steps; return [(a + b) / 2 - (b - a) / 2 * cos(t), y + rise * sin(t)]; });
    const side = [[-.3, -.08], [-.3, BED], ...spans.flatMap(s => [[s[0], BED], ...curve(s), [s[1], BED]]), [26.3, BED], [26.3, -.08]];
    // 斷面沿橋長畫，再轉成橋寬方向
    const across = (s, x0, x1) => extrude(s, x0, x1).rotateY(PI / 2).translate(0, 0, -IN);
    put(stone, across(shape(side), -10.1, 10.1), WALL);
    for (const s of [-1, 1]) {
      for (const span of spans) {
        const inner = curve(span), wide = curve([span[0] - .5, span[1] + .5], 2.5);
        put(stone, across(shape([...inner, ...wide.reverse()]), s > 0 ? 10 : -10.28, s > 0 ? 10.28 : -10), PALE);
      }
      for (const q of [8.7, 17.3]) {
        put(stone, faceted(new THREE.CylinderGeometry(1.15, 1.3, 2.9, 4).scale(1.25, 1, 1)).translate(s * 10.1, BED + 1.5, -IN - q), WALL);
        put(stone, faceted(new THREE.ConeGeometry(1.3, .75, 4).scale(1.25, 1, 1)).translate(s * 10.1, BED + 3.3, -IN - q), PALE);
      }
      const mid = -(IN + OUT) / 2 - .1, long = OUT - IN - .4;
      box(stone, SHAFT, s * 9.62, .42, mid, .62, 1.02, long);
      box(stone, DARK, s * 9.62, .06, mid, 1.2, .24, long);
      if (rich) {
        const cut = stoneCutter(s > 0 ? 311 : 407), count = 19;
        for (let i = 0; i < count; i++) put(block, cut(long / count - .03, .3, .94).rotateY(PI / 2).translate(s * 9.62, 1.04, mid + (i - 9) * long / count));
        const kerbs = 22;
        for (let i = 0; i < kerbs; i++) put(block, cut(1.32, .34, .42).rotateY(PI / 2).translate(s * 8.98, .04, -IN - .8 - i * 1.36));
      } else box(stone, PALE, s * 9.62, 1.02, mid, .94, .24, long);
      // 橋頭柱和八字翼牆
      for (const [q, big] of [[1, 1], [13, 0], [26, 1]]) {
        const z = -IN - q, w = big ? 1.5 : 1.25, h = big ? 2.1 : 1.6;
        frustum(stone, WALL, [s * 9.7 - w / 2, s * 9.7 + w / 2, z - w / 2, z + w / 2], -.06, [s * 9.7 - w / 2 + .06, s * 9.7 + w / 2 - .06, z - w / 2 + .06, z + w / 2 - .06], h);
        box(stone, PALE, s * 9.7, h + .1, z, w + .25, .24, w + .25);
        frustum(stone, PALE, [s * 9.7 - w / 2, s * 9.7 + w / 2, z - w / 2, z + w / 2], h + .22, [s * 9.7 - .24, s * 9.7 + .24, z - .24, z + .24], h + .6);
        if (big && rich) { put(mixed, new THREE.CylinderGeometry(.06, .09, 1.1, 6).translate(s * 9.7, h + 1.05, z), IRON); lantern(s * 9.7, h + 1.55, z); }
        else if (rich) put(stone, new THREE.SphereGeometry(.42, 12, 8).translate(s * 9.7, h + .92, z), PALE);
      }
      const a = .5, l = 5.6, x = s * (9.7 + sin(a) * l / 2 + .2), z = -OUT - 1 - cos(a) * l / 2;
      box(stone, SHAFT, x, .4, z, .6, .9, l, -s * a);
      box(stone, PALE, x, .94, z, .9, .22, l + .1, -s * a);
      const ex = s * (9.9 + sin(a) * l), ez = -OUT - 1 - cos(a) * l;
      frustum(stone, WALL, [ex - .6, ex + .6, ez - .6, ez + .6], -.06, [ex - .55, ex + .55, ez - .55, ez + .55], 1.35);
      put(stone, faceted(new THREE.ConeGeometry(.92, .5, 4).rotateY(PI / 4)).translate(ex, 1.6, ez), PALE);
    }
  }

  // ---- 城牆。扶壁位置和方塊版本相同
  const gates = town.gates.map(g => (g + 360) % 360).sort((a, b) => a - b), posts = [], runs = [];
  for (let d = 0; d < 360; d += 6) if (gates.every(g => near(g, d) > 6)) posts.push(d);
  function edgesFrom(trim) {
    const out = [];
    gates.forEach((g, i) => {
      const from = g + trim, to = (gates[i + 1] ?? gates[0] + 360) - trim, cuts = [from];
      for (let d = Math.ceil((from + .3) / 3) * 3; d < to - .3; d += 3) cuts.push(d);
      cuts.push(to);
      for (let j = 1; j < cuts.length; j++) out.push([cuts[j - 1], cuts[j]]);
    });
    return out;
  }
  const edges = edgesFrom(HALF);
  gates.forEach((g, i) => runs.push([g + HALF + 1.2, (gates[i + 1] ?? gates[0] + 360) - HALF - 1.2]));
  sweep(stone, [[507.5, 0], [507.3, 1.1, DARK, .4], [506.9, 1.3, PALE, .3], [505.75, 6], [505.75, 6.45, PALE, .2], [505.45, 6.6, PALE, .2], [505.4, 27.9, WALL, 1], [506.75, 28.3, DARK, 0], [506.75, 31.1, SHAFT, .15], [506.95, 31.15, PALE, 0], [506.95, 31.35, PALE, 0],
    [505.75, 31.35, PALE, 0], [505.75, H, SHAFT, 0], [494.6, H, PALE, 0]], edges, WALL, .9);
  sweep(stone, [[493.75, 29.4], [494.5, 28.9, DARK, 0], [494.5, 1.2, WALL, .55], [494.1, .9, PALE, 0], [494.1, 0, DARK, 0]], edges, WALL, .55);
  // 內側女牆在石階頂留出缺口
  const STAIR = [10.7, 5.15], LANDING = [4.4, 5.15], doors = [[LANDING[0] + .05, LANDING[1] - .1], [360 - LANDING[1] + .1, 360 - LANDING[0] - .05]];
  const rails = edges.flatMap(([a, b]) => { const hole = doors.find(([p, q]) => p > a && q < b); return hole ? [[a, hole[0]], [hole[1], b]] : [[a, b]]; });
  sweep(stone, [[494.6, H], [494.6, 31, SHAFT], [493.75, 31, PALE], [493.75, 29.4, SHAFT]], rails, SHAFT);
  sweep(stone, [[494.6, H], [493.75, H, PALE], [493.75, 29.4, SHAFT]], doors, SHAFT);
  for (const d of doors.flat()) { facing(d); box(stone, PALE, 0, H + .75, -494.17, .8, 1.5, 1.1); }
  const busy = (d, wide) => posts.some(p => near(d, p) < wide);
  const circle = (d, r) => [r * sin(rad(d)), -r * cos(rad(d))];
  for (const [from, to] of runs) {
    // 垛口全圈都有，北面一帶有射孔和壓頂
    let n = round((to - from) / deg(2.9 / R));
    for (let i = 0; i <= n; i++) { const d = from + (to - from) * i / n; if (!busy(d, .9)) merlon(...circle(d, 506.35), -rad(d), 1.65, 31.35, near(d) < 21); }
    n = round((to - from) / deg(1.65 / R));
    for (let i = 0; i <= n; i++) { const d = from + (to - from) * i / n; if (near(d) < 45 && !busy(d, .8)) bracket(...((p) => [p[0], 26.95, p[1]])(circle(d, 505.3)), PI - rad(d), .5, 1.25, 1.3); }
  }
  for (const d of posts) {
    facing(d);
    const rich = near(d) < 26, x = 6.5;
    frustum(stone, DARK, [-x - .5, x + .5, -508.8, -490.4], 0, [-x - .4, x + .4, -508.7, -490.6], 1.4, .3);
    frustum(stone, SHAFT, [-x - .3, x + .3, -508.6, -490.8], 1.4, [-x, x, -508.1, -491.4], 9, .25);
    frustum(stone, SHAFT, [-x, x, -508.1, -491.4], 9, [-x, x, -508, -491.5], 29.95, .12);
    box(stone, PALE, 0, 9, -499.75, 13.35, .5, 17.1);
    // 頂部分成內外兩座，走道由中間穿過
    for (const [z, deep, crown] of [[-507.25, 3.1, true], [-492.85, 4, near(d) < 60]]) {
      box(stone, DARK, 0, 31.1, z, 13.7, .5, deep + .2);
      box(stone, SHAFT, 0, 31.5, z, 14, 3.1, deep);
      box(stone, PALE, 0, 33.1, z, 14.3, .24, deep + .3);
      if (crown) for (let i = -2; i <= 2; i++) merlon(i * 2.75, z < -500 ? -508.1 : -491.4, 0, 1.6, 33.2, rich && z < -500);
      if (crown) for (const s of [-1, 1]) merlon(s * 6.55, z < -500 ? -506.4 : -493.4, PI / 2, 1.5, 33.2, false);
    }
    if (near(d) < 60) for (let i = -3; i <= 3; i++) bracket(i * 1.95, 29.7, -508, PI, .5, 1.3, .85);
    if (near(d) < 26) { window_(0, 21, -508, PI, .8, 2.8, false); window_(0, 14, -491.5, 0, 1, 2.8, false); }
    // 近處扶壁外角的長短石
    if (rich) for (const s of [-1, 1]) for (let i = 0; i < 20; i++) { const w = i % 2 ? 1.1 : 1.75; box(stone, i % 3 ? PALE : SHAFT, s * (6.58 - w / 2), 10 + i * 1.04, -507.9, w, .96, .46); }
  }

  // 內側：北面一帶為盲拱，其餘為壁柱
  const arcaded = (a, b) => near((a + b) / 2) < 44 && b - a > 2.5 && !(near((a + b) / 2) < STAIR[0] + .4);
  for (const [a, b] of edges) {
    const m = (a + b) / 2, d = near(m), w = rad(b - a) * 494.4;
    if (arcaded(a, b)) {
      facing(m);
      // 半徑隨弦長修正，貼住這一段牆面
      const face = -494.5 * cos(rad((b - a) / 2)), bays = 3, wide = w / bays;
      for (let i = 0; i < bays; i++) {
        const s = pierced(wide / 2, 24.5, wide / 2 - .85, 16.5, 12);
        put(stone, extrude(s, face - .1, face + .75).translate((i - 1) * wide, 0, 0), SHAFT, .3);
        if (i === 1 || d < 26) window_((i - 1) * wide, 11, face, 0, 1, 2.9, false);
      }
      box(stone, PALE, 0, 24.7, face + .4, w, .5, 1.2);
      box(stone, DARK, 0, .6, face + .5, w, 1.2, 1);
    } else if (b - a > 2.5 && round(a) % 6) { facing(a); box(stone, SHAFT, 0, 14, -493.9, 3.4, 28, 1.4); }
  }
  // 北門兩側上牆的石階
  for (const s of [-1, 1]) {
    const n = 108, r1 = 494.6, r0 = 490.9;
    for (let i = 0; i < n; i++) {
      const a = s * (STAIR[0] - (i + .5) / n * (STAIR[0] - STAIR[1])), y = H * (i + 1) / n, w = rad((STAIR[0] - STAIR[1]) / n) * r1 + .02;
      facing(a);
      frustum(stone, i % 9 ? SHAFT : PALE, [-w / 2, w / 2, -r1, -r0], 0, [-w / 2, w / 2, -r1, -r0], y, .3);
      if (i % 2 === 0) box(stone, SHAFT, 0, y + .32, -r0 - .2, w * 2 + .03, 1.25, .4);
      if (i % 2 === 0) box(stone, PALE, 0, y + 1, -r0 - .2, w * 2 + .03, .16, .6);
    }
    // 頂部平台
    const wide = rad(LANDING[1] - LANDING[0]) * r1 / 2;
    facing(s * (LANDING[0] + LANDING[1]) / 2);
    frustum(stone, SHAFT, [-wide, wide, -494.6, -490.9], 0, [-wide, wide, -494.6, -490.9], H, .3);
    box(stone, SHAFT, 0, H + .55, -491.1, wide * 2, 1.1, .4);
    box(stone, PALE, 0, H + 1.15, -491.1, wide * 2, .16, .6);
    facing(s * LANDING[0]);
    box(stone, SHAFT, 0, H + .55, -492.8, .4, 1.1, 3.8);
    facing(s * STAIR[0]);
    frustum(stone, WALL, [-.7, .7, -492, -490.6], 0, [-.65, .65, -491.95, -490.65], 2.1);
    box(stone, PALE, 0, 2.2, -491.3, 1.7, .24, 1.7);
  }

  // 走道的燈，立在內側女牆上
  for (const [from, to] of runs) for (let d = Math.ceil((from - 1.5) / 3) * 3 + 1.5; d < to; d += 3) {
    facing(d);
    const z = -494.17;
    box(mixed, IRON, 0, 31.45, z, .13, .9, .13);
    put(mixed, new THREE.CylinderGeometry(.27, .19, .55, 4, 1, true).rotateY(PI / 4).translate(0, 32.15, z), '#ffe7ac', 3.2);
    put(mixed, new THREE.ConeGeometry(.4, .34, 4).rotateY(PI / 4).translate(0, 32.58, z), IRON);
    lampSpots.push([d, 494.17]);
  }

  await kit.pause();
  // ---- 三座城門
  for (const g of town.gates) {
    const rich = g === 0;
    facing(g);
    for (const s of [-1, 1]) tower(s * town.tower * sin(rad(HALF)) / rad(HALF), rich);
    gatehouse(rich);
    bridge(rich);
    if (rich) gallery();
  }

  // ---- 護城河：石岸、牆腳草帶、水面
  const banks = trim => edgesFrom(trim);
  sweep(stone, [[509, BED], [508.9, -.1, WALL, .5], [509.15, -.08, DARK], [509.15, .2, PALE], [508.2, .2, PALE], [508.2, 0, PALE]], banks(1.1), WALL);
  sweep(stone, [[536.2, 0], [536.2, .24, PALE], [534.8, .24, PALE], [534.8, -.05, DARK], [535, -.06, DARK], [535.1, BED, WALL, .5]], banks(1.06), WALL);
  sweep(mixed, [[508.4, .06], [505, .1]], banks(1.6), GRASS);
  sweep(stone, [[494.2, .1], [490.2, .1, PALE], [490.2, 0, DARK]], banks(1.55), PALE);
  const rows = [508.4, 509.6, 512, 522, 532, 534.4, 535.7], depths = [-.0, .35, 1.6, 2.6, 1.6, .35, 0], around = 144, wet = [], depth = [];
  for (let i = 0; i < around; i++) for (let j = 1; j < rows.length; j++) {
    const p = (r, k) => { const a = k / around * PI * 2; return [r * sin(a), SURFACE, -r * cos(a)]; };
    const A = p(rows[j - 1], i), B = p(rows[j], i), C = p(rows[j - 1], i + 1), D = p(rows[j], i + 1), u = depths[j - 1], v = depths[j];
    wet.push(B, A, C, B, C, D); depth.push(v, u, u, v, u, v);
  }
  const pool = mesh(wet);
  pool.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1));
  const water = createWaterMaterial(THREE, { preset:'harbor', phone, waveHeight:0, waveScale:.7, waveSpeed:.7, ripple:.08, fresnel:.55, depthFull:2.4, foamDepth:.3,
    deep:[.045, .33, .42], shallow:[.13, .50, .50], foam:[.72, .88, .86], sky:[.58, .80, .90], alpha:[1, 1] });
  water.material.transparent = false;
  water.material.depthWrite = true;
  water.material.uniforms.uDaylight = kit.daylight;
  water.material.fragmentShader = 'uniform vec3 uDaylight;\n' + water.material.fragmentShader
    .replace('gl_FragColor = vec4(c,', 'gl_FragColor = vec4(c*uDaylight,')
    // 遠處的波紋小於一個像素，減弱以免出現格紋
    .replace('vec3 n = normalize(', 'g *= 1. - .85*smoothstep(90., 380., distance(cameraPosition, vWorld));\n  vec3 n = normalize(');
  const moat = new THREE.Mesh(pool, water.material);

  // ---- 地面遮擋層。底層地面不寫深度，水和橋墩會從草地透出，所以在 y = 0 補回深度。
  // 同時以相乘方式加上草葉和泥路紋理，原來的地面顏色不變。
  const cover = mergeGeometries([[400, 505], [535.6, 1100]].map(([a, b]) => new THREE.RingGeometry(a, b, 120, 1).rotateX(-PI / 2)));
  // 道路取自樓層資料。寬 12 公尺的主路以外，其餘為 8 公尺，距離加 2 後共用同一條邊線
  const ends = Object.entries(kit.plan.roads).flatMap(([name, line]) => line.slice(1).map((p, i) => [line[i][0] - TX, line[i][1] - TZ, p[0] - TX, p[1] - TZ, name === 'main' || name === 'last' ? 0 : 2]))
    .filter(e => hypot(e[0], e[1]) < 780).map(e => e.map(v => v.toFixed(1)));
  const veil = new THREE.ShaderMaterial({
    blending:THREE.MultiplyBlending, polygonOffset:true, polygonOffsetFactor:1, polygonOffsetUnits:6,
    vertexShader:'varying vec3 at;varying vec2 plot;void main(){plot=position.xz;vec4 w=modelMatrix*vec4(position,1.);at=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`
      varying vec3 at; varying vec2 plot;
      float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      float line(vec2 a,vec2 b){vec2 p=plot-a,d=b-a;return length(p-d*clamp(dot(p,d)/dot(d,d),0.,1.));}
      void main(){
        if(length(at.xz)>1499.) discard; float r=length(plot);
        if(r<520.){gl_FragColor=vec4(1.);return;}
        float px=max(length(dFdx(plot)),length(dFdy(plot)));
        float road=1e4;
        ${ends.map(e => `road=min(road,line(vec2(${e[0]},${e[1]}),vec2(${e[2]},${e[3]}))+${e[4]});`).join('')}
        float edge=smoothstep(5.2,6.6,road+1.6*(noise(plot*.7)-.5));
        vec2 bent=plot+.13*vec2(noise(plot*5.1),noise(plot.yx*5.7+7.));
        float blade=noise(bent*mat2(5.,3.,-3.,5.))*.36+noise(bent*mat2(9.,-13.,13.,9.))*.32+noise(bent*mat2(21.,8.,-8.,21.))*.32, clump=noise(plot*.9)*.6+noise(plot*2.3)*.4;
        float fine=1.-smoothstep(.02,.16,px), mid=1.-smoothstep(.1,.9,px);
        vec3 grass=mix(vec3(1.),mix(vec3(.76,.86,.64),vec3(1.),smoothstep(.2,.75,blade)),fine*.8);
        grass*=mix(vec3(1.),mix(vec3(.80,.90,.70),vec3(1.),smoothstep(.25,.7,clump)),mid*.8);
        grass*=mix(vec3(.88,.95,.82),vec3(1.),smoothstep(.3,.7,noise(plot*.07)));
        vec3 dirt=vec3(1.); // 路面的砂粒和車轍由地形區畫，這裡不再疊加
        vec3 c=mix(dirt,grass,edge)*mix(1.,.86,(1.-abs(edge*2.-1.))*mid);
        gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(620.,760.,r)),1.);
      }` });
  const ground = new THREE.Mesh(cover, veil);
  ground.position.y = -.02;
  ground.renderOrder = -1;

  // ---- 草叢和常春藤，集中在北門
  const blades = [], hues = [];
  function leaf(points, colour, light = 1) { blades.push(...points); tint.set(colour).multiplyScalar(light); for (let i = 0; i < points.length; i++) hues.push(tint.r, tint.g, tint.b); }
  const GREENS = ['#7db855', '#6aa64a', '#8fc763', '#5d9a45'];
  function tuft(x, z, size, y = 0) {
    for (let i = 0; i < 4; i++) {
      const a = spread(0, PI * 2), l = size * spread(.35, .8), w = size * .1, h = size * spread(.7, 1.2);
      leaf([[x - w * sin(a), y, z + w * cos(a)], [x + w * sin(a), y, z - w * cos(a)], [x + l * cos(a), y + h, z + l * sin(a)]], GREENS[i], spread(.8, 1.15));
    }
  }
  const patch = (x, z, n, wide, size, y = 0) => { for (let i = 0; i < n; i++) { const a = spread(0, PI * 2), l = wide * sqrt(random()); tuft(x + l * cos(a), z + l * sin(a), spread(size * .5, size), y); } };
  for (const s of [-1, 1]) {
    patch(s * 13.6, -541, 26, 1.6, .5); patch(s * 11.4, -538, 16, 1.1, .5);
    for (let i = 0; i < 14; i++) { const z = -544 - 5.6 * i + spread(-2, 2); patch((z + 540) * -.21 + s * spread(7.2, 9), z, 8, 1.3, .42); }
    for (let i = 0; i < 13; i++) patch(...circle(s * (1.9 + i * .9 + spread(0, .5)), 536.9), 8, .7, .55);
    for (let i = 0; i < 12; i++) patch(...circle(s * (5 + i * 1.5), spread(506.3, 507.6)), 5, .6, .5, .05);
  }
  // 常春藤貼牆成片生長：底部較闊，邊緣按雜訊裂成幾枝
  const wave = (x, y) => sin(x * 1.7 + y * .55) + sin(x * .8 - y * .9 + 2) + sin(x * 2.9 + 1.3 * y) * .6;
  function ivy(d0, face, rise, wide, out) {
    const count = round(rise * wide * 4.9);
    for (let i = 0, made = 0; i < count * 8 && made < count; i++) {
      const u = spread(-1, 1), h = rise * random() ** 1.35, t = h / rise;
      const reach = (1 - t) ** .55 * (.62 + .2 * wave(d0 * 7 + u, h * .8)), fork = wave(d0 * 11 + u * wide * .9, h * .35);
      if (abs(u + .22 * sin(h * .4 + d0)) > reach || t > .25 && fork < -.35 + t * .5) continue;
      made++;
      const e = d0 + deg(u * wide / R), foot = out > 0 && h < 6.4 ? (6.4 - h) * .245 + .35 : .05, depth = random(), r = face + out * (foot + .05 + depth * .32);
      const c = circle(e, r), s = spread(.24, .44), a = spread(-1, 1), tx = cos(rad(e)), tz = sin(rad(e)), ox = sin(rad(e)) * out, oz = -cos(rad(e)) * out;
      const q = (u, v, p) => { const m = (u * cos(a) - v * sin(a)) * s, n = (u * sin(a) + v * cos(a)) * s; return [c[0] + tx * m + ox * p, Math.max(.05, h + n), c[1] + tz * m + oz * p]; };
      const A = q(0, -1, .2), B = q(.85, .1, .06), C = q(0, .85, .02), D = q(-.85, .1, .06);
      leaf(out > 0 ? [A, C, B, A, D, C] : [A, B, C, A, C, D], GREENS[i % 4], (.42 + .6 * depth) * spread(.85, 1.1));
    }
  }
  for (const [d, rise, wide] of [[5.7, 17, 4.6], [8.8, 22, 5.6], [13.6, 14, 5], [16.3, 19, 4.4], [20.6, 13, 6], [-6, 11, 5], [-9, 21, 5.4], [-13.8, 17, 5], [-16.6, 10, 4], [-21, 18, 5.6]]) ivy(d, 505.4, rise, wide, 1);
  for (const [d, rise, wide] of [[14.4, 11, 4.4], [-13.4, 13, 4.6], [-19.6, 10, 4]]) ivy(d, 493.65, rise, wide, -1);
  const plants = mesh(blades);
  place.identity();
  put(mixed, plants, '#ffffff');
  plants.setAttribute('color', new THREE.Float32BufferAttribute(hues, 3));

  await kit.pause();
  const cuts = [];
  for (const [mat, list] of parts) {
    const m = new THREE.Mesh(mergeGeometries(list), mat);
    m.castShadow = m.receiveShadow = true;
    if (mat === paving) m.castShadow = false;
    cuts.push(lean(m));
    group.add(m);
  }
  await Promise.all(cuts);
  group.add(moat, ground);

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  return {
    group, solids:gateSolids({ town, gates, posts, edges, banks:banks(1.06), HALF, STAIR, LANDING, R, H, arcaded, lamps:lampSpots }),
    update(dt) { water.update(dt, { sun:kit.aim, paused:still.matches }); if (!still.matches) clock.value = (clock.value + dt) % 628; },
  };
}

export default { name:'gate', group:'town', priority:1, visible:distance => distance < 2, space:'town', build };
