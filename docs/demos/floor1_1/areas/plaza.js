// 轉移門廣場：兩段弧形迴廊、放射鋪地、中央鐘塔和塔腳的轉移門。
// 角度 0 為北，90 為東。迴廊以「一格」為單位重複，近處用細模，遠處用簡模。
import * as THREE from 'three';
import { stoneMaterial, floorMaterial, sealMaterial } from './plaza-materials.js?v=1';
import { collector, slab } from './plaza-tools.js?v=1';
import { buildBay, buildEnd, SPRING, STEP } from './plaza-arcade.js?v=1';
import { buildTower, DAIS } from './plaza-tower.js?v=1';

const { sin, cos, PI, asin, hypot } = Math;
const BAYS = 30;          // 每側的格數
const NEAR = 34;          // 這個距離內用細模

export async function build(kit) {
  const group = kit.townGroup(), P = kit.plazaR, random = kit.randomizer(1177);
  const stone = stoneMaterial(kit), floor = floorMaterial(), tile = kit.mats.tileOrange();
  const metal = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.42, metalness:.6 });
  const plain = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.7 });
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
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.setColorAt(0, spots[0].tint);
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 9, 0), P + 8);
    group.add(mesh);
    return mesh;
  });
  let last = '';
  function sort(camera) {
    const x = camera.position.x - kit.TX, z = camera.position.z - kit.TZ, y = camera.position.y - 8;
    const near = spots.map(s => hypot(s.x - x, s.z - z, y) < NEAR), key = near.map(Number).join('');
    if (key === last) return;
    last = key;
    const n = [0, 0];
    spots.forEach((s, i) => {
      const k = near[i] ? 0 : 1;
      arcade[k].setMatrixAt(n[k], s.place);
      arcade[k].setColorAt(n[k]++, s.tint);
    });
    arcade.forEach((mesh, k) => {
      mesh.count = n[k];
      mesh.visible = n[k] > 0;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    });
  }

  // ---- 不重複的石件、屋頂、金屬和雜色小件
  const S = collector(), T = collector(), M = collector(), C = collector();
  buildRoof(T, S);
  for (const [from, to] of sides) {
    buildEnd(kit, S, T, turnAt(from, P - 4.5), 1);
    buildEnd(kit, S, T, turnAt(to, P - 4.5), -1);
    kerbs(from, to);
  }
  lanterns();
  drain();
  buildTower(kit, S, T, M, C);
  const solid = (set, mat, shadow = true) => {
    const mesh = new THREE.Mesh(set.geometry(), mat);
    mesh.castShadow = shadow; mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  solid(S, stone); solid(T, tile); solid(M, metal); solid(C, plain);
  group.add(buildFloor());
  const seal = buildSeal();
  group.add(seal);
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
        S.add(g, tone('#f0e7d3', .1), m, y => y < .06 ? .8 : 1, true);
        t = end;
      }
    }
  }
  function tone(hex, k) { return new THREE.Color(hex).multiplyScalar(1 - k / 2 + random() * k); }

  // 每隔一格在拱頂中央掛一盞燈
  function lanterns() {
    for (const [from] of sides) for (let i = 1; i < BAYS; i += 2) {
      const m = turnAt(from + (i + .5) * step, mid), put = (set, g, hex, y) => set.add(g, hex, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, 0)));
      put(M, new THREE.CylinderGeometry(.025, .025, 5.3, 4), '#4a545c', 10.1);
      put(M, new THREE.ConeGeometry(.42, .34, 6), '#4a545c', 7.35);
      put(M, new THREE.CylinderGeometry(.36, .3, .1, 6), '#4a545c', 6.42);
      put(C, new THREE.CylinderGeometry(.3, .24, .72, 6), '#ffe9b8', 6.82);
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
      S.quad(at(t, a, -.12), at(u, a, -.12), at(u, b, -.12), at(t, b, -.12), '#a19c91');
      S.quad(at(t, a, .02), at(u, a, .02), at(u, a, -.12), at(t, a, -.12), '#a39b8a');
      S.quad(at(u, b, .02), at(t, b, .02), at(t, b, -.12), at(u, b, -.12), '#b8ae99');
    }
    for (let k = 0; k < 16; k++) for (let i = -5; i <= 5; i++) {
      const t = k * PI / 8 + i * .11 / a;
      M.add(slab(.05, .04, .4, 'xXY'), '#59646c', turnAt(t, (a + b) / 2));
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
    const mesh = new THREE.Mesh(kit.mergeGeometries(list), sealMaterial());
    mesh.position.set(x, 0, z);
    mesh.renderOrder = 2;
    return mesh;
  }

  return {
    group,
    update(dt, elapsed, camera) {
      seal.material.uniforms.time.value = elapsed;
      sort(camera);
    },
  };
}
