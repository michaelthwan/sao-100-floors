// 城外地形網格。整片用同一棵四元樹切分，平緩處格子大，溪岸處格子小。
// 三級精細度各切一次，分成 64 公尺的小塊放進一個 BatchedMesh，只佔一次繪製。
import * as THREE from 'three';

const { min, max, abs, hypot, ceil } = Math;
const CHUNK = 64;
//           容許誤差、溪岸格寬、最大格寬
const LEVELS = [[.03, 1, 16], [.14, 4, 32], [.5, 16, 64]];
export const REACH = [150, 430];

const rest = () => new Promise(done => setTimeout(done));

export async function buildGround(kit, material) {
  const T = kit.terrain, { WILD } = T, X0 = WILD.x - WILD.a, Z0 = WILD.z - WILD.b, nx = ceil(WILD.a * 2 / CHUNK), nz = ceil(WILD.b * 2 / CHUNK), W = nx * CHUNK + 1;
  const heights = new Map(), normals = new Map(), v = new THREE.Vector3();
  const id = (i, j) => j * W + i;
  const H = (i, j) => { const k = id(i, j); let h = heights.get(k); if (h === undefined) heights.set(k, h = T.height(X0 + i, Z0 + j)); return h; };
  const normal = (i, j) => { const k = id(i, j); let n = normals.get(k); if (!n) { T.normal(X0 + i, Z0 + j, v); normals.set(k, n = [v.x, v.y, v.z]); } return n; };
  let clock = performance.now();
  const pause = async () => { if (performance.now() - clock > 14) { await rest(); clock = performance.now(); } };

  const chunks = Array.from({ length:nx * nz }, (_, k) => ({ x:X0 + (k % nx + .5) * CHUNK, z:Z0 + (Math.floor(k / nx) + .5) * CHUNK, ids:[], level:-1 })), pieces = [];
  for (const [level, [slack, fine, wide]] of LEVELS.entries()) {
    const corners = new Set(), leaves = chunks.map(() => []);
    const split = (i, j, s) => {
      if (s <= 1) return false;
      const x = X0 + i + s / 2, z = Z0 + j + s / 2, r = s * .71;
      if (s > fine && (T.brook(x, z) < 6 + r || abs(T.pond(x, z) - .84) * 36 < 9 + r)) return true;
      if (s > wide) return true;
      if (s <= fine && level) return false;
      const h = s / 2, a = H(i, j), b = H(i + s, j), c = H(i, j + s), d = H(i + s, j + s);
      return abs(H(i + h, j + h) - (a + b + c + d) / 4) > slack || abs(H(i + h, j) - (a + b) / 2) > slack || abs(H(i, j + h) - (a + c) / 2) > slack || abs(H(i + s, j + h) - (b + d) / 2) > slack || abs(H(i + h, j + s) - (c + d) / 2) > slack;
    };
    const visit = (i, j, s, list) => {
      if (split(i, j, s)) { const h = s / 2; visit(i, j, h, list); visit(i + h, j, h, list); visit(i, j + h, h, list); visit(i + h, j + h, h, list); return; }
      // 整格都在護城河以內就不要。河外的平地也要鋪滿
      let used = hypot(X0 + i + s / 2 - kit.TX, Z0 + j + s / 2 - kit.TZ) + s * .71 > kit.R + 30;
      for (let a = 0; a <= 2 && !used; a++) for (let b = 0; b <= 2; b++) if (H(i + (s > 1 ? a * s / 2 : a >> 1), j + (s > 1 ? b * s / 2 : b >> 1)) > 0) { used = true; break; }
      if (!used) return;
      list.push([i, j, s]);
      corners.add(id(i, j)).add(id(i + s, j)).add(id(i, j + s)).add(id(i + s, j + s));
    };
    for (let k = 0; k < chunks.length; k++) { visit(k % nx * CHUNK, Math.floor(k / nx) * CHUNK, CHUNK, leaves[k]); await pause(); }
    for (let k = 0; k < chunks.length; k++) {
      if (!leaves[k].length) continue;
      const pos = [], nor = [], index = [], seen = new Map(), ci = k % nx * CHUNK, cj = Math.floor(k / nx) * CHUNK;
      const put = (i, j) => { const q = id(i, j); let n = seen.get(q); if (n === undefined) { seen.set(q, n = pos.length / 3); pos.push(X0 + i, H(i, j), Z0 + j); nor.push(...normal(i, j)); } return n; };
      const skirt = 1 + level * .8;
      for (const [i, j, s] of leaves[k]) {
        // 邊上若有鄰格的頂點就一併接上，不留裂縫。逆時針由上方看
        const ring = [];
        for (const [a, b, da, db] of [[0, 0, 0, 1], [0, s, 1, 0], [s, s, 0, -1], [s, 0, -1, 0]]) for (let t = 0; t < s; t++) if (!t || corners.has(id(i + a + da * t, j + b + db * t))) ring.push([i + a + da * t, j + b + db * t]);
        if (ring.length === 4) { const [a, b, c, d] = ring.map(p => put(...p)); abs(pos[a * 3 + 1] - pos[c * 3 + 1]) < abs(pos[b * 3 + 1] - pos[d * 3 + 1]) ? index.push(a, b, c, a, c, d) : index.push(b, c, d, b, d, a); }
        else { const m = put(i + s / 2, j + s / 2); ring.forEach((p, n) => index.push(m, put(...p), put(...ring[(n + 1) % ring.length]))); }
        // 小塊邊緣的裙邊，遮住不同精細度之間的縫
        ring.forEach((p, n) => {
          const q = ring[(n + 1) % ring.length];
          if (!(p[0] === q[0] && (p[0] === ci || p[0] === ci + CHUNK) || p[1] === q[1] && (p[1] === cj || p[1] === cj + CHUNK))) return;
          const a = put(...p), b = put(...q), at = pos.length / 3;
          for (const e of [a, b]) { pos.push(pos[e * 3], pos[e * 3 + 1] - skirt, pos[e * 3 + 2]); nor.push(nor[e * 3], nor[e * 3 + 1], nor[e * 3 + 2]); }
          index.push(a, at, b, b, at, at + 1);
        });
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index);
      pieces.push([k, level, g]);
      await pause();
    }
  }
  const mesh = new THREE.BatchedMesh(pieces.length, pieces.reduce((n, p) => n + p[2].attributes.position.count, 0), pieces.reduce((n, p) => n + p[2].index.count, 0), material);
  const place = new THREE.Matrix4(), triangles = [0, 0, 0];
  for (const [k, level, g] of pieces) {
    const n = mesh.addInstance(mesh.addGeometry(g));
    mesh.setMatrixAt(n, place); mesh.setVisibleAt(n, false);
    chunks[k].ids[level] = n; triangles[level] += g.index.count / 3;
    g.dispose();
  }
  mesh.name = 'wild-ground'; mesh.receiveShadow = true; mesh.sortObjects = false; mesh.renderOrder = -1;
  mesh.computeBoundingSphere(); mesh.computeBoundingBox();
  const live = chunks.filter(c => c.ids.length);
  function select(camera, detail) {
    const { x, y, z } = camera.position, up = max(0, y - 12);
    for (const c of live) {
      const d = max(0, hypot(c.x - x, c.z - z, up) - 45), k = c.level;
      // 換級留 12 公尺緩衝，不來回跳動
      let want = d < REACH[0] * detail + (k === 0 ? 12 : 0) ? 0 : d < REACH[1] * detail + (k === 1 ? 12 : 0) ? 1 : 2;
      if (want === k) continue;
      // 鎮邊的小塊可能缺某一級
      if (c.ids[k] !== undefined) mesh.setVisibleAt(c.ids[k], false);
      if (c.ids[want] !== undefined) mesh.setVisibleAt(c.ids[want], true); c.level = want;
    }
  }
  return { mesh, select, triangles };
}
