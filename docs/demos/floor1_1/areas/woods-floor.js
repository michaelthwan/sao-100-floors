// 霍倫卡已有草層。只在林內的樹根、朽木和路旁光斑上疊加小片植群。
import { cluster } from './forest-floor.js?v=1';

const { hypot, cos, sin, floor } = Math;

export function woodsFloor(kit, items, deep, free, trail, glade, noise, elder) {
  const { height } = kit, rnd = kit.randomizer(15093), beds = [];
  // 老樹的空地沒有戰鬥。其他空地從半徑外再退一公尺，保留提示和警示圈。
  const clear = (x, z) => (hypot(x - elder.x, z - elder.z) < 20 || glade(x, z) > 1)
    && hypot(x + 752, z - 212) > 21 && hypot(x + 752, z - 14) > 23
    && trail(x, z) > 1.85 && free(x, z, 7, 5);
  function plant(x, z, form, scale) {
    if (!clear(x, z) || trail(x, z) < 1.35 + scale * 1.2) return;
    beds.push({ kind:'carpet', x, z, y:height(x, z), form, scale, turn:rnd() * 6.283, tone:rnd() });
  }
  function leaves(x, z, size, autumn = false) {
    if (clear(x, z) && trail(x, z) > 2.4) beds.push({ kind:'rosette', x, z, y:height(x, z), form:autumn ? 1 : 0, scale:size, turn:rnd() * 6.283, tone:rnd() });
  }
  // 朽木沿背陰側長菇，樹根的藍綠葉叢繞向水氣重的一邊。
  for (const o of items) {
    if (o.kind === 'fern' && o.form === 1 && noise(o.x / 18, o.z / 18 + 8) > .38) o.form = 2;
    if (o.kind !== 'log' && o.kind !== 'stump' && o.kind !== 'broad' && o.kind !== 'birch' && o.kind !== 'spruce') continue;
    if (deep(o.x, o.z) < .3) continue;
    const timber = o.kind === 'log' || o.kind === 'stump';
    if (!timber && rnd() > .53) continue;
    const a = timber ? o.turn : rnd() * 2.5, dx = cos(a), dz = -sin(a);
    const moist = noise(o.x / 14, o.z / 17) > .44;
    for (let i = 0; i < (timber ? 4 : 2); i++) {
      const d = (rnd() - .5) * (o.kind === 'log' ? 5.2 : 2.6), r = .72 + rnd() * 1.2;
      const x = o.x + dx * d - dz * r, z = o.z + dz * d + dx * r;
      plant(x, z, moist ? 1 : 0, .92 + rnd() * .47);
      if (i === 1 || timber) leaves(x, z, .78 + rnd() * .5, !moist);
      if (!i && (timber || rnd() < .34)) cluster(beds, height, rnd, x, z, timber ? 5 : moist ? 3 : 4, 1.27, 3, clear);
    }
  }
  // 老樹周圍是斷續的紫花和三葉草床。讓靠近樹根的一側更密。
  for (let i = 0; i < 225; i++) {
    const a = rnd() * 6.283, r = 2.2 + 15 * rnd(), x = elder.x + r * cos(a), z = elder.z + r * sin(a);
    if (noise(x / 4.5, z / 4.5) < .32 + r * .01) continue;
    plant(x, z, i % 4 ? 1 : 0, .9 + rnd() * .62);
    if (i % 3 || r < 6) leaves(x, z, .91 + rnd() * .43);
    if (i % 4 === 0) cluster(beds, height, rnd, x, z, i % 12 ? 4 : 2, 1.45, 5, clear);
    if (i % 5 === 0) cluster(beds, height, rnd, x, z, 0, 1.18, 5, clear);
  }
  // 路緣留缺口。向陽處是粉花和金鈴，同一片光斑只開一種。
  for (let i = 0; i < 5900; i++) {
    const x = -918 + rnd() * 155, z = 54 + rnd() * 128, path = trail(x, z);
    if (path < 2.3 || path > 8 || !clear(x, z)) continue;
    const sun = noise(x / 6, z / 5);
    if (sun < .41) continue;
    plant(x, z, sun > .69 ? 2 : 0, .77 + rnd() * .5);
    const form = noise(x / 15, z / 12) > .58 ? 1 : 0;
    if (rnd() < .65) leaves(x, z, .8 + rnd() * .53, sun > .71);
    if (rnd() < .63) cluster(beds, height, rnd, x, z, form, 1.1, 4 + floor(rnd() * 4), clear);
  }
  for (const o of beds) items.push(o);
}
