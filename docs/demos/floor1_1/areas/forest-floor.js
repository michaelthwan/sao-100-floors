// 林下植物不加碰撞，也不取用樹木和任務的亂數序列。
const { sin, cos, hypot, floor } = Math;

export function cluster(list, height, rnd, x, z, form, size, count, clear) {
  const angle = rnd() * 6.283;
  for (let i = 0; i < count; i++) {
    const a = angle + i * 2.4, r = i ? .19 + .67 * rnd() : 0;
    const u = x + r * cos(a), v = z + r * sin(a) * .76;
    if (!clear(u, v)) continue;
    const scale = size * (.73 + rnd() * .46);
    list.push({ kind:form < 2 ? 'flower' : 'sprig', form:form < 2 ? form : form - 2, x:u, z:v, y:height(u, v), scale, turn:rnd() * 6.283, tone:rnd(), wide:1, tall:1, sink:.016 });
  }
}

// 空地依位置選主色，花群沿著光斑分布。倒木旁留出穿行的洞口。
export function floorBeds(kit, props, glades, giant, trail, free, near, dense, noise) {
  const { height, terrain } = kit, wood = new Map();
  for (const o of props) if (o.kind === 'log' || o.kind === 'stump') {
    const k = floor(o.x / 32) * 2048 + floor(o.z / 32);
    if (!wood.has(k)) wood.set(k, []);
    wood.get(k).push(o);
  }
  // 巨木自身的淨空比樹身寬。沿兩側補上低矮植物，不佔用兩端入口。
  const fringe = [];
  const seed = kit.randomizer(3708), C = cos(giant.turn), S = sin(giant.turn);
  for (const side of [-1, 1]) for (let i = 0; i < 92; i++) {
    const u = seed() * 31 - 15.5, v = side * (3.1 + seed() * 3.5);
    const x = giant.x + u * C + v * S, z = giant.z - u * S + v * C;
    if (trail(x, z) < 2.5 || noise(x / 4, z / 3) < .23) continue;
    fringe.push({ kind:'carpet', form:i % 3 ? 1 : 0, x, z, y:height(x, z), scale:.8 + seed() * .45, turn:seed() * 6.283, tone:seed(), wide:1, tall:1 });
    if (i % 4 === 0) cluster(fringe, height, seed, x, z, i % 12 ? 4 : 5, 1, 4, (u, v) => trail(u, v) > 2);
  }
  return (ix, iz, size, list) => {
    const rnd = kit.randomizer(ix * 6577 + iz * 9511 + 350), x0 = ix * size, z0 = iz * size;
    if (hypot(x0 - giant.x, z0 - giant.z) < size * 2.5) for (const o of fringe) {
      if (floor(o.x / size) === ix && floor(o.z / size) === iz) list.push({ ...o });
    }
    const edges = glades.filter(([x, z, r]) => hypot(x - x0 - size / 2, z - z0 - size / 2) < r + size);
    const clear = (x, z) => trail(x, z) > 1.8 && free(x, z, 6, 4);
    for (const o of wood.get(ix * 2048 + iz) ?? []) {
      const a = o.turn + (rnd() < .5 ? 0 : Math.PI);
      cluster(list, height, rnd, o.x + sin(a) * .92, o.z + cos(a) * .92, 5, 1, 2, clear);
    }
    for (let i = 0; i < (edges.length ? 457 : 144); i++) {
      const x = x0 + rnd() * size, z = z0 + rnd() * size;
      let edge = Infinity, theme = 0, core = false;
      for (const g of edges) {
        const d = hypot(g[0] - x, g[1] - z) - g[2];
        if (d < edge) { edge = d; theme = glades.indexOf(g) % 4; core = d < -g[2] * .63; }
      }
      const open = edge < 4, path = trail(x, z), patch = noise(x / 5.8 + 14, z / 4.6);
      if (!open && (dense(x, z) < .22 || patch < .38 || i >= 144) || path < 2.35 || core && patch < .62) continue;
      if (patch < .18 || terrain.mountain(x, z) > 20 || !free(x, z, 6, 4)) continue;
      const shade = near(x, z, 3, (o, d) => d < 2.35), damp = noise(x / 11, z / 9 + 7) > .55 || terrain.wetland(x, z) < 14;
      const form = shade ? 1 : damp ? 0 : patch < .38 ? 2 : theme === 1 ? 1 : 3;
      const scale = (.67 + rnd() * .56) * (path < 3 ? .64 : 1);
      list.push({ kind:'carpet', form, x, z, y:height(x, z), scale, turn:rnd() * 6.283, tone:rnd(), tall:core ? .42 : .83 + .32 * rnd(), wide:1 });
      if (core || path < 2.8 || patch < .47 || rnd() > (open ? .36 : .16)) continue;
      const flower = shade ? 4 : damp && rnd() < .62 ? 2 + floor(rnd() * 2) : [0, 4, 1, 2][theme];
      cluster(list, height, rnd, x, z, flower, flower === 4 ? .86 : 1.06, 3 + floor(rnd() * 4), clear);
    }
  };
}
