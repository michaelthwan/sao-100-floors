// 轉移門廣場：兩段弧形迴廊、放射鋪地、中央鐘塔和塔腳的轉移門。
// 角度 0 為北，90 為東。迴廊以「一格」為單位重複，近處用細模，遠處用簡模。
import * as THREE from 'three';
import { stoneMaterial, mixedMaterial, floorMaterial, sealMaterial, STONE, TILE } from './plaza-materials.js';
import { collector, join, slab } from './plaza-tools.js';
import { buildBay, buildEnd, SPRING, STEP } from './plaza-arcade.js';
import { lean } from '../../shared/buildings/lean.js';
import { buildTower, DAIS } from './plaza-tower.js';

const { sin, cos, PI, asin, hypot } = Math;
const BAYS = 30;          // 每側的格數
const NEAR = 34;          // 這個距離內用細模

export async function build(kit) {
  const group = kit.townGroup(), P = kit.plazaR, random = kit.randomizer(1177);
  const stone = stoneMaterial(kit), floor = floorMaterial();
  const open = asin((kit.aveS - 4) / P), mid = P - 4.5;
  const sides = [[open, PI - open], [PI + open, PI * 2 - open]], step = (PI - open * 2) / BAYS;
  // 局部 +Z 朝外，+X 朝角度減少的方向
  const turnAt = (t, r) => new THREE.Matrix4().makeRotationY(PI - t).setPosition(sin(t) * r, 0, -cos(t) * r);

  // ---- 迴廊
  const spots = [];
  for (const [from] of sides) for (let i = 0; i < BAYS; i++) {
    const t = from + (i + .5) * step, tone = .96 + random() * .07;
    spots.push({ place:turnAt(t, mid), x:sin(t) * mid, z:-cos(t) * mid, tint:new THREE.Color(tone, tone * (.985 + random() * .02), tone * (.97 + random() * .03)) });
  }
  const arcade = [true, false].map(fine => {
    const mesh = new THREE.InstancedMesh(buildBay(kit, { fine, mid, step }), stone, spots.length);
    mesh.receiveShadow = true;
    mesh.setColorAt(0, spots[0].tint);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 9, 0), P + 8);
    group.add(mesh);
    return mesh;
  });
  // 遠級各格合成一件，背向鏡頭的面才可略去，見 lean.js。投影也用這份頂點，另有自己的索引。
  // 投影的一件平日數量為零，不佔繪製次數
  const plain = rows(arcade.pop()), far = new THREE.Mesh(plain, stone), cast = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position', plain.attributes.position), stone, 1), each = plain.attributes.position.count / spots.length;
  far.receiveShadow = cast.castShadow = true; cast.frustumCulled = false; cast.setMatrixAt(0, new THREE.Matrix4());
  let picked; const cuts = [lean(far, { lot:i => i / each | 0 }).then(state => { picked = state; }), lean(cast).then(() => {
    const shade = cast.onBeforeShadow; cast.count = 0; cast.onBeforeRender = () => {};
    cast.onBeforeShadow = (...a) => { cast.count = 1; shade(...a); };
    cast.onAfterShadow = () => { cast.count = 0; };
  })];
  group.add(far, cast);
  // 把每格的位置、顏色和石紋位移寫進頂點，與逐格重複繪製時的著色器結果相同
  function rows(mesh) {
    const from = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry, n = from.attributes.position.count, out = new THREE.BufferGeometry(), v = new THREE.Vector3(), turn = new THREE.Matrix3();
    mesh.removeFromParent();
    for (const name of ['position', 'normal', 'color', 'fab']) {
      const { array } = from.attributes[name], a = new Float32Array(n * 3 * spots.length);
      spots.forEach((s, k) => {
        const at = k * n * 3, { r, g, b } = s.tint, push = s.place.elements[12] * 1.37; turn.setFromMatrix4(s.place);
        if (name === 'position' || name === 'normal') for (let i = 0; i < n * 3; i += 3) { v.fromArray(array, i); (name === 'position' ? v.applyMatrix4(s.place) : v.applyMatrix3(turn)).toArray(a, at + i); }
        else for (let i = 0; i < n * 3; i += 3) if (name === 'color') { a[at + i] = array[i] * r; a[at + i + 1] = array[i + 1] * g; a[at + i + 2] = array[i + 2] * b; } else { a[at + i] = array[i] + (1 - array[i + 2]) * push; a[at + i + 1] = array[i + 1]; a[at + i + 2] = array[i + 2]; }
      });
      out.setAttribute(name, new THREE.BufferAttribute(a, 3));
    }
    return out;
  }
  const REACH = 13;   // 一格的包圍半徑，由 9 公尺高量起
  const view = new THREE.Matrix4(), frustum = new THREE.Frustum(), ball = new THREE.Sphere(new THREE.Vector3(), REACH);
  const near = new Uint8Array(spots.length).fill(3);
  function sort(camera) {
    const x = camera.position.x - kit.TX, z = camera.position.z - kit.TZ, y = camera.position.y - 8;
    let changed = false;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let i = 0; i < near.length; i++) {
      // 1 為細模，0 為簡模，2 為畫面外
      const s = spots[i], is = (ball.center.set(s.x + kit.TX, 9, s.z + kit.TZ), !frustum.intersectsSphere(ball)) ? 2 : hypot(s.x - x, s.z - z, y) < NEAR * kit.detail.value ? 1 : 0;
      if (near[i] !== is) { near[i] = is; changed = true; }
    }
    if (!changed) return;
    const [mesh] = arcade; let n = 0;
    spots.forEach((s, i) => {
      picked.off[i] = near[i] ? 1 : 0;
      if (near[i] !== 1) return;
      mesh.setMatrixAt(n, s.place);
      mesh.setColorAt(n++, s.tint);
    });
    mesh.count = n;
    mesh.visible = n > 0; far.visible = near.includes(0); picked.version++;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  }

  // ---- 不重複的石件、屋頂、金屬和雜色小件
  const S = collector(), K = collector(), L = collector(), T = collector(), M = collector(), C = collector(), G = collector(), W = collector(), D = collector(), B = collector();
  buildRoof(T, S);
  for (const [from, to] of sides) {
    buildEnd(kit, S, T, turnAt(from, P - 4.5), 1);
    buildEnd(kit, S, T, turnAt(to, P - 4.5), -1);
    kerbs(from, to);
  }
  lanterns();
  drain();
  const own = { S:collector(), T:collector(), M:collector(), C, G:W, D, B };
  buildTower(kit, own);
  // 首 skip 個頂點和 end 之後的不投影
  const solid = (geometry, mat, skip, end = Infinity) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    cuts.push(lean(mesh, { tag:i => i < skip || i >= end ? 1 : 0 }));
    group.add(mesh);
  };
  const a = new THREE.Color(TILE), b = new THREE.Color(STONE);
  const amount = (...sets) => sets.reduce((n, set) => n + set.lists.position.length / 3, 0);
  // 台階兩級各十六公分，影子只有一格左右。水溝蓋、燈罩、窗玻璃和鐘面貼着其他構件，也不必投影
  const roof = [a.r / b.r, a.g / b.g, a.b / b.b];
  solid(join([{ set:K }, { set:S }, { set:T, tint:roof, mark:2 }, { set:own.S }, { set:own.T, tint:roof, mark:2 }]), stone, amount(K));
  solid(join([{ set:G, trait:[0, 2.6, 0] }, { set:L, trait:[.6, 0, 0] }, { set:M, trait:[.6, 0, 0] }, { set:own.M, trait:[.6, 0, 0] }, { set:C, trait:[0, 0, 0] }, { set:W, trait:[0, 1.3, 0] }, { set:D, trait:[0, 1.1, 1] }, { set:B, trait:[0, 2.5, 2] }]), mixedMaterial(kit), amount(G, L), amount(G, L, M, own.M, C));
  group.add(buildFloor());
  const seal = buildSeal();
  group.add(seal);
  await Promise.all(cuts);
  sort(kit.camera);

  function buildRoof(T, S) {
    const eave = 5.55, low = 17.86, high = 19.58; // 坡度不可再平，否則瓦材會當作地面，瓦列轉向
    const at = (t, r, y) => [sin(t) * r, y, -cos(t) * r];
    for (const [from] of sides) for (let i = 0; i < BAYS; i++) for (let h = 0; h < 2; h++) {
      const a = from + (i + h / 2) * step, b = a + step / 2;
      for (const s of [-1, 1]) {
        const e = mid + s * eave, quad = [at(a, e, low), at(b, e, low), at(b, mid, high), at(a, mid, high)];
        T.quad(...(s > 0 ? [...quad].reverse() : quad));
        // 簷口厚度和簷底
        const lip = [at(a, e, low - .2), at(b, e, low - .2), at(b, e, low), at(a, e, low)];
        T.quad(...(s > 0 ? [...lip].reverse() : lip));
        const n = mid + s * 4.4, under = [at(a, n, low - .2), at(b, n, low - .2), at(b, e, low - .2), at(a, e, low - .2)];
        S.quad(...(s > 0 ? [...under].reverse() : under), '#b5a88e');
      }
      // 屋脊蓋瓦
      const ridge = [[-.3, high - .1], [-.2, high + .12], [0, high + .2], [.2, high + .12], [.3, high - .1]];
      for (let k = 0; k < 4; k++) T.quad(at(b, mid + ridge[k][0], ridge[k][1]), at(a, mid + ridge[k][0], ridge[k][1]), at(a, mid + ridge[k + 1][0], ridge[k + 1][1]), at(b, mid + ridge[k + 1][0], ridge[k + 1][1]));
    }
  }

  // 迴廊兩級台階。每塊石的闊度和高低略有不同。
  function kerbs(from, to) {
    for (const [r, sign, top, run] of [[P - 11.3, -1, STEP / 2, .5], [P - 10.85, -1, STEP, .55], [P + 1.25, 1, STEP / 2, .45], [P + .85, 1, STEP, .5]]) {
      let t = from - .003;
      while (t < to - .001) {
        const next = Math.min(to + .003, t + (1.7 + random() * .8) / r), end = to - next < .006 ? to + .003 : next;
        const w = (end - t) * r - .012, g = slab(w, top + .1, run, sign > 0 ? 'xXYZ' : 'xXYz'), p = g.attributes.position;
        const drop = random() * .012, slip = random() * .02;
        for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setZ(i, p.getZ(i) - (p.getZ(i) * sign > 0 ? sign * .03 : 0));
        const m = turnAt((t + end) / 2, r + sign * slip);
        m.multiply(new THREE.Matrix4().makeTranslation(0, (top - .1) / 2 - drop, 0));
        K.add(g, tone('#f0e7d3', .1), m, y => y < .06 ? .8 : 1, true);
        t = end;
      }
    }
  }
  function tone(hex, k) { return new THREE.Color(hex).multiplyScalar(1 - k / 2 + random() * k); }

  // 每隔一格在拱頂中央掛一盞燈
  function lanterns() {
    for (const [from] of sides) for (let i = 1; i < BAYS; i += 2) {
      const t = from + (i + .5) * step, m = turnAt(t, mid);
      kit.addLamp(sin(t) * mid, -cos(t) * mid, { y:6.6, radius:13, power:1 });
      const put = (set, g, hex, y) => set.add(g, hex, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, 0)));
      put(M, new THREE.CylinderGeometry(.025, .025, 5.3, 4), '#4a545c', 10.1);
      put(M, new THREE.ConeGeometry(.42, .34, 6), '#4a545c', 7.35);
      put(M, new THREE.CylinderGeometry(.36, .3, .1, 6), '#4a545c', 6.42);
      put(G, new THREE.CylinderGeometry(.3, .24, .72, 6), '#ffe9b8', 6.82);
      for (let k = 0; k < 6; k++) {
        const a = k * PI / 3;
        M.add(slab(.04, .76, .04, 'xXzZ'), '#4a545c', m.clone().multiply(new THREE.Matrix4().makeTranslation(sin(a) * .31, 6.82, cos(a) * .31)));
      }
    }
  }

  // 廣場邊的排水溝，正對放射線的位置有鐵格柵
  function drain() {
    const a = 79.4, b = 79.8, n = 144;
    for (let i = 0; i < n; i++) {
      const t = i / n * PI * 2, u = (i + 1) / n * PI * 2, at = (q, r, y) => [sin(q) * r, y, -cos(q) * r];
      K.quad(at(t, a, -.12), at(u, a, -.12), at(u, b, -.12), at(t, b, -.12), '#a19c91');
      K.quad(at(t, a, .02), at(u, a, .02), at(u, a, -.12), at(t, a, -.12), '#a39b8a');
      K.quad(at(u, b, .02), at(t, b, .02), at(t, b, -.12), at(u, b, -.12), '#b8ae99');
    }
    for (let k = 0; k < 16; k++) for (let i = -5; i <= 5; i++) {
      const t = k * PI / 8 + i * .11 / a;
      L.add(slab(.05, .04, .4, 'xXY'), '#59646c', turnAt(t, (a + b) / 2));
    }
  }

  function buildFloor() {
    const set = collector(), c = (r, t) => [sin(t) * r, -cos(t) * r];
    const ring = (r, n = 144) => Array.from({ length:n }, (_, i) => c(r, i / n * PI * 2));
    const arc = (r, from, to, n) => Array.from({ length:n + 1 }, (_, i) => c(r, from + (to - from) * i / n));
    set.flat(ring(79.4), .02);
    // 外圈連南北兩個開口。北口讓出大路的位置，南口鋪到宮殿區邊界。
    const N = -P + 8, G = P - 4, w = kit.aveS - 5, e = P - 11.3, lean = asin(w / 84.7);
    const outer = [...arc(e, open + .012, PI - open - .012, 60), [w + .55, G], [-w - .55, G], ...arc(e, PI + open + .012, PI * 2 - open - .012, 60), [-w, N], [w, N]];
    set.flat(outer, .02, ring(79.8));
    // 迴廊地面
    for (const [from, to] of sides) set.flat([...arc(P - 10.6, from, to, 90), ...arc(P + .65, to, from, 90)], STEP);
    // 塔座頂面
    set.flat(ring(DAIS.r - .84, 64), DAIS.h);
    // 外側台階和房屋地面之間的一圈鋪面，下面再墊一層
    for (const [from, to] of sides) { set.flat([...arc(P + 1.1, from, to, 96), ...arc(P + 2.02, to, from, 96)], .015); set.flat([...arc(P + 1.1, from, to, 96), ...arc(P + 4, to, from, 96)], -.06); }
    // 接縫下的墊層，防止露出底色
    set.flat([[-13.2, -P - 1], [13.2, -P - 1], [13.2, N + 1], [-13.2, N + 1]], -.05);
    set.flat([[-13.2, G - 6.5], [13.2, G - 6.5], [13.2, P + 1], [-13.2, P + 1]], -.05);
    const mesh = new THREE.Mesh(set.geometry(), floor);
    mesh.receiveShadow = true;
    return mesh;
  }

  // 轉移門的光紋、側邊光帶和淡光柱，全部一個網格
  function buildSeal() {
    const { x, z, r, top } = DAIS.seal, list = [];
    const mark = (g, kind) => { g = g.index ? g.toNonIndexed() : g; g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(kind), 1)); g.deleteAttribute('normal'); list.push(g); };
    mark(new THREE.CircleGeometry(r, 64).rotateX(-PI / 2).translate(0, top + .03, 0), 0);
    mark(new THREE.CylinderGeometry(r + .345, r + .345, .1, 64, 1, true).translate(0, top - .2, 0), 1);
    mark(new THREE.CylinderGeometry(r * .93, r * .93, 4.4, 48, 1, true).translate(0, top + 2.25, 0), 2);
    const mesh = new THREE.Mesh(kit.mergeGeometries(list), sealMaterial(kit));
    mesh.position.set(x, 0, z);
    mesh.renderOrder = 2;
    return mesh;
  }

  // 步行碰撞，鎮座標
  function buildSolids() {
    const list = [], box = (x, z, w, d, turn, y1, y0 = 0) => list.push({ kind:'box', x, z, w, d, turn, y0, y1 }), drum = (x, z, r, y1, y0 = 0) => list.push({ kind:'drum', x, z, r, y0, y1 });
    const wide = 2 * (mid + 5.2) * Math.tan(step / 2) + .05;
    for (const [from, to] of sides) {
      for (let i = 0; i < BAYS; i++) {
        const t = from + (i + .5) * step;
        box(sin(t) * (mid - .5), -cos(t) * (mid - .5), wide, 13.1, PI - t, STEP / 2); box(sin(t) * (mid - .45), -cos(t) * (mid - .45), wide, 12.2, PI - t, STEP);
      }
      for (let i = 1; i < BAYS; i++) for (const r of [mid - 3.5, mid + 3.5]) { const t = from + i * step; drum(sin(t) * r, -cos(t) * r, .92, 13); }
      // 端牆的方墩和端頭台階
      for (const [t, s] of [[from, 1], [to, -1]]) {
        for (const r of [mid - 3.6, mid + 3.6]) box(sin(t) * r, -cos(t) * r, 2.5, 2.7, PI - t, 18);
        // 端頭在開口一側，沿切線向外約 0.7 公尺
        const x = sin(t) * (mid - .55) - s * cos(t) * .72, z = -cos(t) * (mid - .55) - s * sin(t) * .72;
        box(x, z, 1.45, 13, PI - t, STEP / 2); box(x + s * cos(t) * .22, z + s * sin(t) * .22, 1, 12.3, PI - t, STEP);
      }
    }
    for (let i = 0; i < 3; i++) drum(0, 0, DAIS.r - i * .42, DAIS.h * (i + 1) / 3);
    const { x, z, r, top } = DAIS.seal;
    // 圓座的前緣壓在第一級上，分成兩級才踏得上
    drum(x, z, r + .42, top - .2); drum(x, z, r, top);
    for (let k = 0; k < 8; k++) { const t = (k + .5) * PI / 4, u = x + sin(t) * (r + 1.1), v = z - cos(t) * (r + 1.1); if (v <= -4.6 && hypot(u, v) <= DAIS.r - 1.1) drum(u, v, .34, 1.7); }
    // 塔身、南門石階和兩邊護欄
    box(0, 0, 7.1, 7.1, 0, 46);
    list.push({ kind:'ramp', x:0, z:4.35, w:2.7, d:2, turn:0, y0:DAIS.h, y1:2.05 });
    for (const s of [-1, 1]) box(s * 1.5, 4.2, .36, 2.3, 0, 2.14);
    return list;
  }

  // 塔腳的燈：藍光來自轉移門，暖光來自南門
  kit.addLamp(DAIS.seal.x, DAIS.seal.z, { y:1.6, radius:15, color:'#3f9dff', power:.55 });
  kit.addLamp(0, 4.4, { y:4, radius:10, power:.9 });

  return {
    group, solids:buildSolids(),
    update(dt, elapsed, camera) {
      seal.material.uniforms.time.value = elapsed;
      sort(camera);
    },
  };
}

export default { name:'plaza', group:'town', priority:4, visible:distance => distance < 2, space:'town', build };
