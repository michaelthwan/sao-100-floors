// 水池別墅。寬 12.9、深 8、簷高 6.5 公尺。兩層：下層為連拱涼廊，上層為成排高窗。
import * as THREE from 'three';

const { PI } = Math;
const W = 6.45, D = 4, F = .45, MID = 3.45, TOP = 6.5;      // 半寬、半深、地台、樓板、簷口
const BAY = 1.72, COLUMNS = Array.from({ length:8 }, (_, i) => (i - 3.5) * BAY);
const BAYS = Array.from({ length:7 }, (_, i) => (i - 3) * BAY);

export function buildMansion(kit, P, mats, set, x0, y0, z0, cut, dressed) {
  const { plaster, block, trim, tileOrange, glass, ironDark, wood } = mats;
  // 入夜約五成半的窗亮燈，有明有暗，部分拉上半邊窗簾
  const lit = level => P.paint('#2c3f4d', .18, .3, level), PANES = [glass, lit(.7), lit(2.6), glass, lit(1.7), lit(2.2), glass, lit(1.2), glass], CURTAIN = P.paint('#d8b98c', .9, 0, .55);
  let count = 0;
  // 正面朝 +Z 建模，再轉到所屬的一面。u 為橫向，out 為離中心的距離。
  const put = (mat, geo, u, y, out, yaw = 0) => set.add(mat, geo.translate(u, y, out), x0, y0, z0, 0, yaw);
  const slab = (mat, u, y, out, w, h, d, yaw = 0, rz = 0) => put(mat, new THREE.BoxGeometry(w, h, d).rotateZ(rz), u, y, out, yaw);
  // 沿矩形外圍走一圈的線腳，profile 為 [外伸, 高度]，由下而上。角位為斜接。
  function ring(mat, w, d, profile) {
    const pos = [];
    for (let i = 1; i < profile.length; i++) {
      const [o0, h0] = profile[i - 1], [o1, h1] = profile[i];
      const at = (o, h) => [[-w - o, h, d + o], [w + o, h, d + o], [w + o, h, -d - o], [-w - o, h, -d - o]];
      const low = at(o0, h0), high = at(o1, h1);
      for (let k = 0; k < 4; k++) {
        const a = low[k], b = low[(k + 1) % 4], c = high[(k + 1) % 4], e = high[k];
        pos.push(...a, ...b, ...c);
        if (Math.hypot(c[0] - e[0], c[2] - e[2]) > .01) pos.push(...a, ...c, ...e);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
    g.computeVertexNormals();
    put(mat, g, 0, 0, 0);
  }
  // 有厚度的牆，門窗為真正的洞。
  function wall(yaw, reach, u0, u1, y, h, thick, openings) {
    const s = new THREE.Shape([[u0, 0], [u1, 0], [u1, h], [u0, h]].map(p => new THREE.Vector2(...p)));
    for (const o of openings) {
      const hole = new THREE.Path(), a = o.u - o.w / 2, b = o.u + o.w / 2, low = Math.max(o.y, .001);
      hole.moveTo(a, low);
      if (o.arch) { hole.lineTo(a, o.y + o.h - o.w / 2); hole.absarc(o.u, o.y + o.h - o.w / 2, o.w / 2, PI, 0, true); }
      else { hole.lineTo(a, o.y + o.h); hole.lineTo(b, o.y + o.h); }
      hole.lineTo(b, low);
      s.holes.push(hole);
    }
    put(plaster, new THREE.ExtrudeGeometry(s, { depth:thick, bevelEnabled:false, curveSegments:7 }), 0, y, reach - thick, yaw);
    for (const o of openings) window_(yaw, reach, y, o);
  }
  function window_(yaw, reach, y, { u, y:sill, w, h, arch, door, rail }) {
    const n = count++ * 5 % 9, pane = door || arch ? PANES[2] : PANES[n];
    const b = y + sill, back = reach - .2;
    if (arch) {
      // 拱頂門窗
      const s = new THREE.Shape(), r = w / 2 + .02, spring = h - w / 2;
      s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, spring); s.absarc(0, spring, r, 0, PI, false); s.closePath();
      put(pane, new THREE.ShapeGeometry(s, 7), u, b, back, yaw);
      put(plaster, new THREE.TorusGeometry(w / 2 - .02, .045, 4, 10, PI), u, b + spring, back + .03, yaw);
      put(plaster, new THREE.TorusGeometry(w / 2 + .09, .07, 4, 10, PI), u, b + spring, reach, yaw);
      slab(plaster, u, b + spring, back + .03, w, .07, .08, yaw);
      for (const q of [-1, 1]) slab(plaster, u + q * (w / 2 + .09), b + spring / 2, reach, .14, spring, .14, yaw);
    } else {
      slab(pane, u, b + h / 2, back - .02, w + .04, h + .04, .04, yaw);
      if (n % 3 === 1 && !door) slab(CURTAIN, u + (n > 4 ? 1 : -1) * w * .29, b + h / 2, back + .004, w * .4, h, .02, yaw);
      slab(plaster, u, b + h - .035, back + .03, w, .07, .08, yaw);
      for (const q of [-1, 1]) slab(trim, u + q * (w / 2 + .07), b + h / 2, reach + .02, .14, h, .1, yaw);
      slab(trim, u, b + h + .1, reach + .04, w + .42, .2, .16, yaw);
      slab(trim, u, b + h + .23, reach + .07, w + .54, .07, .26, yaw);
    }
    const clear = arch ? h - w / 2 : h;
    for (const q of [-1, 1]) slab(door ? wood : plaster, u + q * (w / 2 - .035), b + clear / 2, back + .03, .07, clear, .08, yaw);
    slab(door ? wood : plaster, u, b + clear / 2, back + .035, .075, clear, .09, yaw);
    if (door) for (const q of [-1, 1]) {
      slab(wood, u + q * w / 4, b + .48, back + .02, w / 2, .96, .06, yaw);
      slab(wood, u + q * w / 4, b + clear * .74, back + .03, w / 2, .07, .07, yaw);
      put(ironDark, new THREE.SphereGeometry(.035, 6, 4), u + q * .09, b + 1.08, back + .11, yaw);
    } else {
      for (const f of [.36, .68]) slab(plaster, u, b + clear * f, back + .03, w, .045, .07, yaw);
      if (sill > .1) slab(trim, u, b - .05, reach + .06, w + .36, .11, .3, yaw);
      else slab(plaster, u, b + .14, back + .03, w, .28, .07, yaw);
    }
    if (rail) {
      for (const [q, t] of [[.62, .05], [.07, .035]]) slab(ironDark, u, b + q, reach + .2, w + .3, t, t, yaw);
      for (let i = 0; i <= 8; i++) slab(ironDark, u + (i / 8 - .5) * (w + .28), b + .33, reach + .2, .022, .58, .022, yaw);
      for (const q of [-1, 1]) slab(ironDark, u + q * (w / 2 + .14), b + .62, reach + .1, .04, .04, .22, yaw);
    }
  }
  function column(u, y, out, h, yaw, r = .15) {
    slab(plaster, u, y + .05, out, r * 2.7, .1, r * 2.7, yaw);
    put(plaster, kit.turned([[r * 1.28, 0], [r * 1.28, .06], [r * 1.02, .13], [r, .2], [r * .86, h - .42], [r * 1.02, h - .38], [r * .9, h - .33], [r * 1.35, h - .2]], 10), u, y + .1, out, yaw);
    slab(plaster, u, y + h - .05, out, r * 2.9, .1, r * 2.9, yaw);
  }

  // ---- 地台和台階
  ring(block, W, D, [[.34, -.3], [.34, .06], [.26, .12], [.26, F - .12], [.36, F - .07], [.36, F]]);
  slab(block, 0, F - .1, 0, W * 2 + .72, .2, D * 2 + .72);
  const flight = (yaw, reach, half, u = 0) => {
    for (let k = 0; k < 2; k++) for (let i = 0, n = 3; i < n; i++) {
      const w = (half + (1 - k) * .3) * 2 / n;
      dressed(cut(w - .012, .42, .32), u + (i - 1) * w, .15 + k * .15, reach + .54 - k * .36, yaw, x0, y0, z0);
    }
    for (const q of [-1, 1]) slab(block, u + q * (half + .52), F / 2 - .02, reach + .42, .34, F + .06, 1.1, yaw);
  };
  flight(0, D + .24, 2.55); flight(PI, D + .24, 2.55); flight(-PI / 2, W + .24, 1.1);

  // ---- 下層：內牆、涼廊、連拱
  const inner = D - 1.3, french = BAYS.map((u, i) => ({ u, y:0, w:i === 3 ? 1.15 : .96, h:i === 3 ? 2.5 : 2.3, door:i === 3 }));
  for (const yaw of [0, PI]) {
    wall(yaw, inner, -W, W, F, MID - F, .3, french);
    const spring = 2.08, r = .64, panel = new THREE.Shape();
    panel.moveTo(-W, spring);
    for (const u of BAYS) { panel.lineTo(u - r, spring); panel.absarc(u, spring, r, PI, 0, true); }
    panel.lineTo(W, spring); panel.lineTo(W, MID - F); panel.lineTo(-W, MID - F); panel.closePath();
    put(plaster, new THREE.ExtrudeGeometry(panel, { depth:.36, bevelEnabled:false, curveSegments:7 }), 0, F, D - .36, yaw);
    for (const u of BAYS) {
      put(trim, new THREE.TorusGeometry(r + .07, .055, 4, 12, PI), u, F + spring, D + .01, yaw);
      slab(trim, u, F + spring + r + .1, D + .03, .17, .3, .14, yaw);
    }
    COLUMNS.forEach((u, i) => {
      if (i && i < 7) column(u, F, D - .2, spring, yaw);
      else { slab(plaster, Math.sign(u) * (W - .22), F + spring / 2, D - .22, .44, spring, .44, yaw); slab(trim, Math.sign(u) * (W - .22), F + .13, D - .22, .54, .26, .54, yaw); slab(trim, Math.sign(u) * (W - .22), F + spring - .06, D - .22, .54, .14, .54, yaw); }
    });
  }
  for (const yaw of [PI / 2, -PI / 2]) {
    const west = yaw < 0;
    wall(yaw, W, -inner, inner, F, MID - F, .34, west ? [{ u:0, y:0, w:1.5, h:2.5, arch:true, door:true }, { u:-1.85, y:.75, w:.75, h:1.5 }, { u:1.85, y:.75, w:.75, h:1.5 }]
      : [{ u:-1.5, y:.75, w:.9, h:1.6 }, { u:0, y:.75, w:.9, h:1.6 }, { u:1.5, y:.75, w:.9, h:1.6 }]);
    for (const q of [-1, 1]) slab(plaster, q * (inner + .45), MID - .3, W - .18, .92, .6, .36, yaw);
  }
  // 大門雨篷
  put(tileOrange, kit.faceted(new THREE.BoxGeometry(2.7, .09, 1.15).rotateX(.42)), 0, F + 2.92, W + .45, -PI / 2);
  for (const q of [-1, 1]) slab(wood, q * 1.1, F + 2.62, W + .36, .1, .1, .74, -PI / 2);

  // ---- 樓板和中間的瓦簷
  slab(plaster, 0, MID + .06, 0, W * 2, .16, D * 2);
  ring(plaster, W, D, [[.0, MID - .12], [.1, MID - .06], [.1, MID + .05], [.5, MID + .1], [.5, MID + .16]]);
  ring(tileOrange, W, D, [[.5, MID + .14], [.6, MID + .14], [.6, MID + .22], [-.02, MID + .56]]);

  // ---- 上層：高窗、壁柱、簷線
  const high = { y:.62, w:.98, h:1.94 };
  for (const yaw of [0, PI]) {
    wall(yaw, D, -W, W, MID, TOP - MID, .34, BAYS.map(u => ({ ...high, u, rail:true })));
    COLUMNS.forEach((u, i) => {
      const end = i === 0 || i === 7, at = end ? Math.sign(u) * (W - .17) : u, w = end ? .4 : .27;
      slab(plaster, at, MID + 1.72, D + .05, w, TOP - MID - .75, .14, yaw);
      slab(trim, at, MID + .66, D + .07, w + .1, .16, .2, yaw);
      slab(trim, at, TOP - .32, D + .07, w + .1, .13, .22, yaw);
    });
  }
  for (const yaw of [PI / 2, -PI / 2]) {
    wall(yaw, W, -D + .34, D - .34, MID, TOP - MID, .34, [-2.1, 0, 2.1].map(u => ({ ...high, u })));
    for (const q of [-1, 1]) for (const u of [D - .17, 1.05]) slab(plaster, q * u, MID + 1.72, W + .05, u > 2 ? .4 : .27, TOP - MID - .75, .14, yaw);
  }
  ring(plaster, W, D, [[.02, TOP - .26], [.14, TOP - .2], [.14, TOP - .08], [.34, TOP + .02], [.56, TOP + .06], [.6, TOP + .1], [.6, TOP + .2]]);

  // ---- 四坡瓦頂
  const eave = TOP + .16, slope = [[.6, eave], [.72, eave], [.72, eave + .1], [-.7, eave + .66], [-D, eave + 2.12]];
  ring(tileOrange, W, D, slope);
  const roofAt = out => { const t = D - out; return t < .7 ? THREE.MathUtils.mapLinear(t, -.72, .7, eave + .1, eave + .66) : THREE.MathUtils.mapLinear(t, .7, D, eave + .66, eave + 2.12); };
  const from = new THREE.Vector3(), to = new THREE.Vector3(), turn = new THREE.Quaternion(), upright = new THREE.Vector3(0, 1, 0);
  function ridge(a, b) {
    const n = Math.round(from.fromArray(a).distanceTo(to.fromArray(b)) / .42), dir = to.clone().sub(from);
    turn.setFromUnitVectors(upright, dir.clone().normalize());
    for (let i = 0; i < n; i++) {
      const g = kit.faceted(new THREE.CylinderGeometry(.1, .135, dir.length() / n + .05, 7, 1, false).applyQuaternion(turn));
      const p = from.clone().addScaledVector(dir, (i + .5) / n);
      put(tileOrange, g, p.x, p.y, p.z);
    }
  }
  ridge([-(W - D), eave + 2.12, 0], [W - D, eave + 2.12, 0]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    ridge([a * (W + .7), eave + .11, b * (D + .7)], [a * (W - .7), eave + .67, b * (D - .7)]);
    ridge([a * (W - .7), eave + .67, b * (D - .7)], [a * (W - D), eave + 2.12, 0]);
  }
  for (const a of [-1, 1]) put(trim, kit.turned([[.13, 0], [.16, .1], [.07, .2], [.13, .34], [.02, .62]], 8), a * (W - D), eave + 2.18, 0);
  // 白色老虎窗
  function dormer(u, yaw, reach) {
    const y = roofAt(D - .55) - .12, h = .68;
    slab(plaster, u, y + h / 2, reach - .75, .74, h, 1.5, yaw);
    slab(PANES[Math.round(u + 9) % 3], u, y + h * .52, reach + .005, .42, .42, .03, yaw);
    slab(plaster, u, y + h * .52, reach + .02, .04, .42, .03, yaw);
    slab(plaster, u, y + .1, reach + .03, .6, .05, .1, yaw);
    put(plaster, new THREE.ExtrudeGeometry(new THREE.Shape([[-.37, 0], [.37, 0], [0, .27]].map(p => new THREE.Vector2(...p))), { depth:1.4, bevelEnabled:false }), u, y + h, reach - 1.4, yaw);
    for (const q of [-1, 1]) put(tileOrange, kit.faceted(new THREE.BoxGeometry(.6, .06, 1.75).rotateZ(-q * .63)), u + q * .225, y + h + .17, reach - .78, yaw);
  }
  for (const yaw of [0, PI]) for (const u of [-3.44, -1.72, 0, 1.72, 3.44]) dormer(u, yaw, D - .4);
  for (const yaw of [PI / 2, -PI / 2]) dormer(0, yaw, W - .4);
  // 煙囪
  for (const a of [-1, 1]) {
    slab(plaster, a * 2.6, eave + 2.1, -.75, .74, 1.5, .56); slab(trim, a * 2.6, eave + 2.88, -.75, .92, .14, .74);
    for (const q of [-1, 1]) put(tileOrange, kit.turned([[.12, 0], [.1, .34], [.13, .36], [.13, .42]], 8), a * 2.6 + q * .18, eave + 2.94, -.75);
  }
}
