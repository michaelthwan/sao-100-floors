// 只裁剪本次投影的繪製清單。沿用 BatchedMesh 的陰影視錐和原有的深度材質，
// 包括葉隙光斑。和 fine-batch.js 一樣，清單的起點是 r170 索引緩衝區的位元組位置。
import * as THREE from 'three';

const TREE = new Set(['broad', 'birch', 'spruce', 'lone', 'elder']);
const SMALL = new Set(['carpet', 'flower', 'sprig', 'rosette']);

// 重用樹本身的中遠景模型。投影距離由下面的原實例決定，不讓替用網格的 span 再截一次。
export function shadowShapes(shapes) {
  for (const [key, g] of [...shapes]) {
    const [kind, , level] = key.split('/');
    if (!TREE.has(kind) || !['2', '3', '5'].includes(level)) continue;
    const copy = g.clone(), span = copy.attributes.span;
    for (let i = 0; i < span.count; i++) span.setXY(i, 0, 1e5);
    shapes.set(key + 's', copy);
  }
  return shapes;
}

export function shadowBeds(batch, ids, eye, scale, fade) {
  const bytes = batch.geometry.index.array.BYTES_PER_ELEMENT, matrix = new THREE.Matrix4(), ranges = new Map();
  const range = key => batch.getGeometryRangeAt(ids.get(key));
  for (const key of ids.keys()) {
    if (key.endsWith('s')) continue;
    const [kind, form] = key.split('/'), r = range(key), span = batch.geometry.attributes.span;
    // smoothstep 在中點跨過 .5，和深度材質的 woodIn、woodOut 使用同一邊界。
    const near = span.getX(r.vertexStart) * (1 - fade / 2), far = span.getY(r.vertexStart) * (1 - fade / 2);
    const tree = TREE.has(kind), name = kind + '/' + form + '/';
    ranges.set(r.start * bytes, { kind, near, far, mid:tree && range(name + '2s'), low:tree && range(name + '3s'), crown:tree && ids.has(name + '5s') && range(name + '5s') });
  }
  const before = batch.onBeforeShadow;
  batch.onBeforeShadow = function (...args) {
    before.apply(this, args);
    const starts = this._multiDrawStarts, counts = this._multiDrawCounts, order = this._indirectTexture.image.data, p = eye.value;
    // 高空和城內沿用原投影，不改開場全景和場景烘光。
    if (p.y > 45 || scale.value < .5) return;
    let n = 0;
    for (let i = 0; i < this._multiDrawCount; i++) {
      const o = ranges.get(starts[i]);
      if (SMALL.has(o.kind)) continue;
      this.getMatrixAt(order[i], matrix);
      const e = matrix.elements, d = Math.hypot(e[12] - p.x, e[13] - p.y, e[14] - p.z), level = d / scale.value;
      if (level < o.near || level >= o.far) continue;
      // 近樹保留主幹和分枝。超出林蔭視距後，霍倫卡只留原本的遠景樹冠。
      if (o.kind === 'fern' && d > 9 || o.kind === 'cap' && d > 6) continue;
      if (o.mid ? d > 78 : d > 38 && o.kind !== 'giant') continue;
      const use = d < 28 ? o.mid : d > 36 && o.crown ? o.crown : o.low;
      order[n] = order[i]; starts[n] = use ? use.start * bytes : starts[i]; counts[n] = use ? use.count : counts[i]; n++;
    }
    this._multiDrawCount = n; this._indirectTexture.needsUpdate = true;
  };
}
