// 精細店鋪的合批。三間店的同一種材料合成一件，不論幾間店、幾個級數，每種材料只畫一次。
// 每件「零件」是一間店一個級數的一種材料，各有自己的位置、顯示、淡化值和室內外標記，因此可以各自換級。
// 頂點全部放在一條大緩衝，索引只排入要畫的零件；顯示的零件改變時才重排。
// 每件零件再按位置和朝向分成小組（fine-sort.js）。背向鏡頭的小組不排入索引，畫面不變，三角形少三四成。
// 著色器與旅館、別墅共用（見 fine-skin.js 的 slot），不用 USE_BATCHING，否則載入時要多編譯一整套。
import * as THREE from 'three';
import { SLOTS } from '../../shared/buildings/fine-skin.js';
import { sort, away, GROUP } from '../../shared/buildings/fine-sort.js';

const ATTRIBUTES = { position:3, normal:3, uv:2, color:3, dat:4, ex:3, rel:4, slot:1 };
const attribute = (n, count) => new THREE.BufferAttribute(new Float32Array(n * count), n);

export class Batch extends THREE.Mesh {
  // room 為預留的頂點和索引數。店檔改大後不夠用時會自動加大，但那一刻可能停頓
  constructor(name, room, make, sphere) {
    const table = { uAt:{ value:new Float32Array(SLOTS * 4) }, uItem:{ value:new Float32Array(SLOTS * 2) } };
    super(new THREE.BufferGeometry(), make(table));
    this.name = name; this.table = table; this.items = [null]; this.used = 1; this.stale = false; this.sphere = sphere; this.eye = [1e6, 0, 0]; this.count = this.idle = 0;
    this.frustumCulled = false;   // settle 逐件零件檢查是否在畫面內
    this.allot(...room);
  }
  allot(vertices, indices) {
    const was = this.geometry, g = this.geometry = new THREE.BufferGeometry();
    for (const [name, n] of Object.entries(ATTRIBUTES)) { const a = attribute(n, vertices); if (was.attributes[name]) a.array.set(was.attributes[name].array); g.setAttribute(name, a); }
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = this.sphere; g.setDrawRange(0, 0); this.stale = true; was.dispose();
  }
  // 抄入一件零件，傳回編號。at 為店的位置和朝向 [x, y, z, 弧度]
  put(pack, at, inside = false) {
    const id = this.items.length, first = this.used, count = pack.position.length / 3, total = this.items.reduce((n, o) => n + (o?.index.length ?? 0), 0) + pack.index.length;
    if (id >= SLOTS) throw new Error('fine-batch：零件太多，請加大 fine-skin.js 的 SLOTS');
    const g = this.geometry; if (first + count > g.attributes.position.count || total > g.index.count) this.allot(Math.max(g.attributes.position.count, Math.ceil((first + count) * 1.2)), Math.max(g.index.count, Math.ceil(total * 1.2)));
    const { attributes } = this.geometry, [X, Y, Z, turn] = at, c = Math.cos(turn), s = Math.sin(turn);
    for (const [name, n] of Object.entries(ATTRIBUTES)) {
      const a = attributes[name], from = first * n;
      if (name === 'slot') a.array.fill(id, first, first + count);
      else if (name === 'position' || name === 'normal') {
        const src = pack[name], o = name === 'position' ? [X, Y, Z] : [0, 0, 0];
        for (let i = 0; i < src.length; i += 3) { const x = src[i], z = src[i + 2]; a.array[from + i] = x * c + z * s + o[0]; a.array[from + i + 1] = src[i + 1] + o[1]; a.array[from + i + 2] = z * c - x * s + o[2]; }
      } else a.array.set(pack[name], from);
      a.addUpdateRange(from, count * n); a.needsUpdate = true;
    }
    this.table.uAt.value.set(at, id * 4); this.table.uItem.value[id * 2 + 1] = inside ? 1 : 0;
    const box = new THREE.Box3().setFromArray(attributes.position.array.subarray(first * 3, (first + count) * 3)), ball = box.getBoundingSphere(new THREE.Sphere());
    let groups = null;
    if (pack.groups) { groups = pack.groups.slice(); for (let i = 0; i < groups.length; i += GROUP) { const x = groups[i], z = groups[i + 2], a = groups[i + 4], b = groups[i + 6]; groups[i] = x * c + z * s + X; groups[i + 1] += Y; groups[i + 2] = z * c - x * s + Z; groups[i + 4] = a * c + b * s; groups[i + 6] = b * c - a * s; } }
    this.items.push({ index:pack.index.map(i => i + first), groups, seen:groups && new Uint8Array(groups.length / GROUP), fresh:true, on:false, drawn:false, ball, under:new THREE.Sphere(new THREE.Vector3(ball.center.x, -ball.center.y, ball.center.z), ball.radius) }); this.used += count;
    return id;
  }
  show(id, on, fade) { this.items[id].on = on; this.table.uItem.value[id * 2] = fade; }
  // 每幀一次。warm 時沒有零件也畫一個看不見的點，令著色器在載入時編譯好
  // view 為鏡頭的視錐。under 是倒轉的位置：水面倒影看得見的零件也要保留
  // eye 為鏡頭在鎮座標的位置。判斷小組是否背向鏡頭時預留 1.05 公尺，所以最遲走了 1 公尺才要重新判斷。
  // turn 為輪到這種材料：走了半公尺便先做，各種材料不會擠在同一幀
  settle(view, warm, eye, turn) {
    const { index } = this.geometry, moved = Math.hypot(eye[0] - this.eye[0], eye[1] - this.eye[1], eye[2] - this.eye[2]) > (turn ? .5 : 1); if (moved) this.eye = eye;
    for (const o of this.items) if (o) { const drawn = o.on && (view.intersectsSphere(o.ball) || view.intersectsSphere(o.under)); if (drawn !== o.drawn) { o.drawn = drawn; this.stale = true; } }
    const [x, y, z] = this.eye;
    for (const o of this.items) if (o?.groups) {
      if (moved) o.fresh = true;
      if (!o.drawn || !o.fresh) continue;
      o.fresh = false;
      // 水面倒影由水下的鏡像位置看，兩邊都看不見才可省去
      for (let i = 0, k = 0; k < o.seen.length; i += GROUP, k++) { const on = away(o.groups, i, x, y, z, 1.05) && away(o.groups, i, x, -y, z, 1.05) ? 0 : 1; if (on === o.seen[k]) continue; o.seen[k] = on; if (on) this.stale = true; else this.idle += o.groups[i + 9]; }
    }
    // 新露出的小組要立即排入；剛轉到背面的留著也不影響畫面，積到一成才移走
    if (this.stale || this.idle > this.count * .1) {
      this.stale = false; this.idle = 0; let n = 0;
      for (const o of this.items) if (o?.drawn) {
        if (!o.groups) { index.array.set(o.index, n); n += o.index.length; continue; }
        const G = o.groups, last = o.seen.length;
        for (let k = 0; k < last; k++) if (o.seen[k]) { const from = G[k * GROUP + 8]; while (k + 1 < last && o.seen[k + 1]) k++; const to = G[k * GROUP + 8] + G[k * GROUP + 9]; index.array.set(o.index.subarray(from, to), n); n += to - from; }
      }
      this.count = n; if (n) { index.clearUpdateRanges(); index.addUpdateRange(0, n); index.needsUpdate = true; }
    }
    this.geometry.setDrawRange(0, this.count || (warm ? 3 : 0)); this.visible = this.count > 0 || warm;
  }
}

// 暗色內襯和投影體。畫面只畫內襯的盒，陰影只畫外殼，三間店各畫一次。只要位置，著色器很小
export class Liner extends THREE.BatchedMesh {
  constructor(slots, room) {
    super(slots * 160, ...room, new THREE.MeshBasicMaterial({ color:'#130d08', side:THREE.BackSide, shadowSide:THREE.BackSide }));
    this.name = '內襯'; this.castShadow = true; this.frustumCulled = false; this.boxes = new Map(); this.shells = new Map(); this.groups = new Map();
  }
  put(position, index, matrix, cast = false) {
    let groups; if (cast) ({ index, groups } = sort(position, index, 0, 4));
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3)).setIndex(new THREE.BufferAttribute(index, 1)); g.computeBoundingSphere();
    if (this.unusedVertexCount < position.length / 3 || this.unusedIndexCount < index.length) this.setGeometrySize(Math.ceil((this._maxVertexCount + position.length / 3) * 1.1), Math.ceil((this._maxIndexCount + index.length) * 1.1));
    const id = this.addInstance(this.addGeometry(g)); this.setMatrixAt(id, matrix); this.setVisibleAt(id, false);
    if (groups) { const { elements:e } = matrix; for (let i = 0; i < groups.length; i += GROUP) { const x = groups[i + 4], z = groups[i + 6]; groups[i + 4] = x * e[0] + z * e[8]; groups[i + 6] = x * e[2] + z * e[10]; } this.groups.set(id, groups); }
    return id;
  }
  pick(shadow) { for (const [id, on] of this.boxes) this.setVisibleAt(id, !shadow && on); for (const [id, on] of this.shells) this.setVisibleAt(id, shadow && on); }
  onBeforeRender(renderer, scene, camera, geometry, material) { this.pick(false); super.onBeforeRender(renderer, scene, camera, geometry, material); }
  onBeforeShadow(renderer, object, camera, eye, geometry, material) { this.pick(true); super.onBeforeRender(renderer, null, eye, geometry, material); this.trim(eye); }
  // 陰影只畫背光的面。整組向著太陽的不送出，相連的組合成一段
  trim(eye) {
    const e = eye.matrixWorld.elements, l = Math.hypot(e[8], e[9], e[10]), starts = this._multiDrawStarts, counts = this._multiDrawCounts, ids = this._indirectTexture.image.data, list = [];
    for (let i = 0; i < this._multiDrawCount; i++) {
      const id = ids[i], G = this.groups.get(id), from = starts[i]; let open = null;
      if (!G) { list.push([from, counts[i], id]); continue; }
      for (let k = 0; k < G.length; k += GROUP) { if ((G[k + 4] * e[8] + G[k + 5] * e[9] + G[k + 6] * e[10]) / l > G[k + 7]) { open = null; continue; } if (open) open[1] += G[k + 9]; else list.push(open = [from + G[k + 8] * 4, G[k + 9], id]); }
    }
    list.forEach(([a, b, id], i) => { starts[i] = a; counts[i] = b; ids[i] = id; }); this._multiDrawCount = list.length; this._indirectTexture.needsUpdate = true;
  }
}
