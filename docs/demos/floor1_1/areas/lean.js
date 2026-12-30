// 大件合併網格（城門、廣場、宮殿、花園石件）只送看得見的三角形。畫面和影子都不變：略去的面，顯示卡本來也畫不到。
// 把三角形按位置和朝向分組，到真正繪製的一刻才按當次的鏡頭挑選，所以：
//   畫面：略去畫面外和背向鏡頭的組。
//   影子：略去陰影圖外和向著太陽的組。按陰影鏡頭判斷，畫面外的物件仍會把影子投進畫面。
// 雙面材料兩面都畫，只按位置略去。
import * as THREE from 'three';

const { hypot, min, tan, atan } = Math;
const STEP = 6, WIDER = .14, TURN = Math.cos(.12);   // 鏡頭移動和轉動未超出預留時不用重新挑選；弧度
let count = 0;

// 開不到執行緒或中途出錯時，改在主執行緒做
let worker, next = 0; const waiting = new Map();
const here = async job => (await import('./lean-split.js?v=1')).split(...job);
function fail() { worker?.terminate(); worker = null; const left = [...waiting.values()]; waiting.clear(); for (const w of left) here(w.job).then(w.ok, w.bad); }
function split(...job) {
  if (worker === undefined) try {
    worker = new Worker(new URL('./lean-split.js?v=1', import.meta.url), { type:'module' });
    worker.onmessage = ({ data }) => { const w = waiting.get(data.id); if (data.error) return fail(); waiting.delete(data.id); w?.ok(data.out); };
    worker.onerror = fail;
  } catch { worker = null; }
  if (!worker) return here(job);
  return new Promise((ok, bad) => { const id = next++; waiting.set(id, { job, ok, bad }); worker.postMessage({ id, job }); });
}

const wide = new THREE.Matrix4(), frustum = new THREE.Frustum(), look = new THREE.Vector3();
// tag(第一個頂點的編號)：0 平常，1 不投影，2 可隱藏（設定 hidden）。lot 為所屬的件，0 至 127，可用 off[件] 逐件關掉畫面，改後把 version 加一。
// sway 為著色器移動頂點的最大距離
// 傳回 Promise：分組完成才接上，各區要等它完成才交出
export async function lean(mesh, { cell = 12, fine = 3, tag = null, lot = null, sway = .1 } = {}) {
  const g = mesh.geometry, P = g.attributes.position, n = (g.index ?? P).count, { array } = P;
  const from = g.index?.array ?? Uint32Array.from({ length:n }, (_, i) => i), each = f => f && Uint8Array.from({ length:n / 3 }, (_, t) => f(from[t * 3]));
  const { index, start, G, tags, lots, total } = await split(array, from, cell, fine, each(tag), each(lot));
  // 索引分兩段：前段給畫面，後段給影子
  const buffer = new THREE.BufferAttribute(new Uint32Array(n * 2), 1).setUsage(THREE.DynamicDrawUsage); g.setIndex(buffer);
  if (!g.boundingSphere) { P.count && (g.boundingSphere = new THREE.Box3().setFromBufferAttribute(P).getBoundingSphere(new THREE.Sphere())); }
  const one = mesh.material.side === THREE.FrontSide, share = .6 + .4 * (count++ % 5) / 4, seen = new Uint8Array(total);
  const main = { from:0, count:0, x:1e9, y:0, z:0, dx:0, dy:0, dz:0, a:0, b:0, hidden:false, version:0 }, cast = { from:n, count:0, key:'' };
  const state = { index, hidden:false, off:new Uint8Array(128), version:0, start, G, tags, lots, total, main, cast, mesh };
  function write(part) {
    let to = part.from;
    for (let i = 0; i < total; i++) if (seen[i]) { const a = start[i]; while (i + 1 < total && seen[i + 1]) i++; const b = start[i + 1]; buffer.array.set(index.subarray(a * 3, b * 3), to); to += (b - a) * 3; }
    part.count = to - part.from;
    if (part.count) { buffer.addUpdateRange(part.from, part.count); buffer.needsUpdate = true; }
  }
  function inside(ox, oy, oz, pad) {
    const { planes } = frustum;
    for (let i = 0, k = 0; i < total; i++, k += 8) {
      const x = G[k] + ox, y = G[k + 1] + oy, z = G[k + 2] + oz, r = -G[k + 3] - pad; let on = 1;
      for (let p = 0; p < 4; p++) { const { normal:q, constant } = planes[p]; if (q.x * x + q.y * y + q.z * z + constant < r) { on = 0; break; } }
      seen[i] = on;
    }
  }
  function draw(renderer, scene, camera) {
    // 正交鏡頭（light.js 由上方畫一次全鎮，求天光遮蔽）不挑選，全部畫
    if (!camera.isPerspectiveCamera) { for (let i = 0; i < total; i++) seen[i] = tags[i] === 2 && state.hidden || state.off[lots[i]] ? 0 : 1; write(main); main.x = 1e9; g.setDrawRange(main.from, main.count); return; }
    const e = camera.matrixWorld.elements, o = mesh.matrixWorld.elements, m = camera.projectionMatrix.elements, x = e[12], y = e[13], z = e[14], step = y > 30 ? STEP : STEP / 4;
    look.set(-e[8], -e[9], -e[10]).normalize();
    if (hypot(x - main.x, y - main.y, z - main.z) > step * share || look.x * main.dx + look.y * main.dy + look.z * main.dz < TURN || m[0] !== main.a || m[5] !== main.b || main.hidden !== state.hidden || main.version !== state.version) {
      Object.assign(main, { x, y, z, dx:look.x, dy:look.y, dz:look.z, a:m[0], b:m[5], hidden:state.hidden, version:state.version });
      // 視野放寬 WIDER 弧度；四邊之外才略去，遠近不理
      wide.copy(camera.projectionMatrix); const w = wide.elements; for (const i of [0, 5]) { const f = 1 / tan(min(1.5, atan(1 / w[i]) + WIDER)); w[i] = f; }
      frustum.setFromProjectionMatrix(wide.multiply(camera.matrixWorldInverse));
      inside(o[12], o[13], o[14], step + sway);
      const ex = x - o[12], ey = y - o[13], ez = z - o[14];
      for (let i = 0, k = 0; i < total; i++, k += 8) if (seen[i]) {
        if (tags[i] === 2 && state.hidden || state.off[lots[i]]) seen[i] = 0;
        else if (one && G[k + 7] < 1) { const X = G[k] - ex, Y = G[k + 1] - ey, Z = G[k + 2] - ez; if (X * G[k + 4] + Y * G[k + 5] + Z * G[k + 6] > hypot(X, Y, Z) * G[k + 7] + (G[k + 3] + step + sway) * (1 + G[k + 7])) seen[i] = 0; }
      }
      write(main);
    }
    g.setDrawRange(main.from, main.count);
  }
  function shade(renderer, object, camera, eye) {
    const e = eye.matrixWorld.elements, o = mesh.matrixWorld.elements, l = hypot(e[8], e[9], e[10]), x = e[8] / l, y = e[9] / l, z = e[10] / l;
    frustum.setFromProjectionMatrix(wide.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    const key = wide.elements.join();
    if (key !== cast.key) {
      cast.key = key; inside(o[12], o[13], o[14], sway);
      for (let i = 0, k = 0; i < total; i++, k += 8) if (seen[i] && (tags[i] === 1 || one && G[k + 7] < 1 && x * G[k + 4] + y * G[k + 5] + z * G[k + 6] > G[k + 7])) seen[i] = 0;
      write(cast);
    }
    g.setDrawRange(cast.from, cast.count);
  }
  mesh.onBeforeRender = draw; if (mesh.castShadow) mesh.onBeforeShadow = shade;
  mesh.userData.lean = state;
  return state;
}
