// 中央鐘塔（高 47 公尺）和塔腳的轉移門。北面朝大路。
import * as THREE from 'three';
import { at, lathe, moulding, pierced, voussoirs, square, slab, collector } from './plaza-tools.js?v=1';

const { sin, cos, PI } = Math;
export const DAIS = { r:13.3, h:.45, seal:{ x:0, z:-8.35, r:4.2, top:.8 } };
const PALE = '#ffffff', WARM = '#efe5cf', DIM = '#cfc5b0', SHADE = '#a69d8c', IRON = '#59646c', BRASS = '#d8a94e';

export function buildTower(kit, S, T, M, C) {
  const random = kit.randomizer(5), cut = kit.stoneCutter(5);
  const tone = (hex, k = .1) => new THREE.Color(hex).multiplyScalar(1 - k / 2 + random() * k);
  const put = (set, g, hex, x, y, z, shade) => set.add(g, hex, at(x, y, z), shade);
  // 四面相同的零件。局部 +Z 朝外。
  const four = (set, make, hex, x, y, z, shade) => { for (let k = 0; k < 4; k++) set.add(make(k), hex, new THREE.Matrix4().makeRotationY(k * PI / 2).multiply(at(x, y, z)), shade); };
  const block = (w, h, d) => { const s = collector(), g = cut(w, h, d); g.deleteAttribute('uv'); s.add(g, '#ffffff', null, null, true); return s.geometry(); };

  // ---- 三級圓台。石塊逐件略有高低。
  for (let i = 0; i < 3; i++) {
    const r = DAIS.r - i * .42, top = DAIS.h * (i + 1) / 3, n = 44 - i * 2;
    for (let k = 0; k < n; k++) {
      const t = (k + .5 + (i % 2) * .5) / n * PI * 2, w = 2 * PI * r / n;
      const g = slab(w - .015, top + .06, .5, 'xXYZ'), p = g.attributes.position, soft = .02 + random() * .035;
      for (let j = 0; j < p.count; j++) if (p.getY(j) > 0 && p.getZ(j) > 0) p.setZ(j, p.getZ(j) - soft);
      S.add(g, tone('#f4ecd9'), new THREE.Matrix4().makeRotationY(PI - t).setPosition(sin(t) * (r - .25), (top - .06) / 2 - random() * .008, -cos(t) * (r - .25)), y => y < .05 ? .8 : 1, true);
    }
  }
  // ---- 轉移門的石座
  const { x:gx, z:gz, r:gr, top } = DAIS.seal;
  put(S, lathe([[gr + .62, DAIS.h], [gr + .62, DAIS.h + .06], [gr + .5, DAIS.h + .09], [gr + .34, DAIS.h + .09], [gr + .34, top - .1], [gr + .42, top - .07], [gr + .42, top - .01], [gr + .36, top + .02], [gr + .02, top + .02], [gr, top], [.01, top]], 64), '#e9dfc9', gx, 0, gz);
  // 圍在光紋外的八根矮石柱
  for (let k = 0; k < 8; k++) {
    const t = (k + .5) * PI / 4, x = gx + sin(t) * (gr + 1.1), z = gz - cos(t) * (gr + 1.1);
    if (z > -4.6 || Math.hypot(x, z) > DAIS.r - 1.1) continue;
    S.add(block(.62, .24, .62), DIM, at(x, DAIS.h + .11, z, -t));
    S.add(square([[.21, 0], [.17, .75], [.24, .82], [.24, .92], [.18, .98]]), PALE, at(x, DAIS.h + .22, z, -t));
    C.add(new THREE.OctahedronGeometry(.15).scale(1, 1.5, 1), '#5ab8ff', at(x, DAIS.h + 1.4, z, -t));
    for (let q = 0; q < 4; q++) { const a = q * PI / 2 + PI / 4 - t; M.add(new THREE.BoxGeometry(.03, .34, .03), BRASS, at(x + sin(a) * .16, DAIS.h + 1.34, z + cos(a) * .16)); }
  }

  // ---- 塔基，每面一個盲拱
  for (const [w, h, y, hex] of [[7.1, .7, DAIS.h, DIM], [6.6, .5, DAIS.h + .7, WARM]]) {
    // 分塊砌成，角石較大
    const n = 5;
    four(S, () => { const s = collector(); for (let i = 0; i < n; i++) s.add(block(w / n - .02, h, .7), tone('#ffffff', .12), at((i + .5) / n * w - w / 2, h / 2, w / 2 - .35)); return s.geometry(); }, hex, 0, y - .01, 0);
    put(S, new THREE.BoxGeometry(w - .5, h - .03, w - .5), hex, 0, y + h / 2 - .02, 0);
  }
  const y0 = DAIS.h + 1.2, base = 2.95;
  put(S, square([[3.2, 0], [3.12, .16], [2.98, .24], [base, .36]]), WARM, 0, y0, 0);
  four(S, () => pierced(-base, base, 0, 5.2, .5, [[0, 1.25, 2.75, .001]], 12), PALE, 0, y0 + .3, base - .25, y => y < 2.4 ? .93 : 1);
  put(S, new THREE.BoxGeometry(5.2, 5.2, 5.2), '#d8cdb6', 0, y0 + 2.9, 0);
  four(S, () => { const s = collector(); voussoirs(s, { r:1.23, thick:.36, depth:.13, n:11, y:0, hex:'#ffffff', random, key:.24 }); return s.geometry(); }, WARM, 0, y0 + 3.05, base - .01);
  for (const s of [-1, 1]) {
    four(S, () => new THREE.BoxGeometry(.5, .2, .3), WARM, s * 1.5, y0 + 2.98, base + .03);
    // 角石
    for (let i = 0; i < 7; i++) four(S, () => block(i % 2 ? .62 : .95, .68, .14), tone(PALE, .06), s * (base - (i % 2 ? .25 : .42)), y0 + .72 + i * .7, base + .03);
  }
  // 南面為木門和石階，其餘三面為淺龕，內有銅製羅盤
  C.add(new THREE.ShapeGeometry(kit.roundHead(1.12, 2.7), 10), '#6d4a30', at(0, y0 + .32, 2.62));
  for (let i = -3; i <= 3; i++) C.add(new THREE.BoxGeometry(.03, 3.4, .03), '#402b1d', at(i * .3, y0 + 2, 2.63));
  for (const y of [.9, 2.4]) M.add(new THREE.BoxGeometry(2.1, .12, .06), IRON, at(0, y0 + y, 2.65));
  M.add(new THREE.TorusGeometry(.13, .025, 5, 12), BRASS, at(.35, y0 + 1.6, 2.7));
  for (let i = 0; i < 6; i++) { const top = .27 * (6 - i); S.add(block(2.7, top, .4), tone('#e6dbc4', .1), at(0, DAIS.h + top / 2 - .02, 3.3 + i * .36), y => y < DAIS.h + .05 ? .8 : 1); }
  for (const s of [-1, 1]) S.add(slab(.36, 1.7, 2.3, 'xXYZ'), WARM, at(s * 1.5, DAIS.h + .84, 4.2));
  for (const k of [1, 2, 3]) {
    const face = new THREE.Matrix4().makeRotationY(k * PI / 2), y = y0 + 2.95;
    S.add(lathe([[.5, 0], [.56, .1], [.7, .42], [.78, .5], [.78, .62], [.4, .66]], 16), WARM, face.clone().multiply(at(0, y0 + .32, 2.5)));
    M.add(new THREE.TorusGeometry(.78, .055, 6, 32), BRASS, face.clone().multiply(at(0, y, 2.66)));
    M.add(new THREE.TorusGeometry(.5, .025, 5, 28), BRASS, face.clone().multiply(at(0, y, 2.65)));
    for (let i = 0; i < 8; i++) {
      const l = i % 2 ? .46 : .74, set = collector();
      set.tri([0, 0, .12], [.1, .1, 0], [0, l, .02], '#ffffff'); set.tri([0, 0, .12], [0, l, .02], [-.1, .1, 0], '#c9c0ae');
      M.add(set.geometry(), i % 2 ? '#8f9aa1' : BRASS, face.clone().multiply(new THREE.Matrix4().makeRotationZ(i * PI / 4).setPosition(0, y, 2.63)));
    }
  }
  const cap = y0 + 5.5;
  put(S, square([[base, 0], [3.1, .1], [3.1, .32], [3.4, .46], [3.4, .72], [3.5, .84], [3.5, .94], [2.7, 1.3]]), PALE, 0, cap, 0);
  for (let i = -5; i <= 5; i++) four(S, () => new THREE.BoxGeometry(.28, .24, .3), WARM, i * .56, cap + .33, 3.2);

  // ---- 塔身，微收分。四角壁柱，中間凹入。
  const low = cap + 1.2, high = 29.6, wide = y => 2.5 - .3 * (y - low) / (high - low), slope = -Math.atan(.3 / (high - low));
  put(S, square([[wide(low) - .16, low], [wide(high) - .16, high]]), '#f3ead6', 0, 0, 0);
  const tilt = g => g.rotateX(slope);
  for (const s of [-1, 1]) four(S, () => { const g = new THREE.BoxGeometry(.86, high - low, .4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const w = wide(p.getY(i) + (high + low) / 2); p.setX(i, s * (p.getX(i) * s > 0 ? w : w - .86)); p.setZ(i, p.getZ(i) > 0 ? w : w - .4); } return g; }, PALE, 0, (low + high) / 2, 0);
  const courses = [low, 14.6, 22.1, high - .5];
  for (const y of courses) {
    const w = wide(y);
    put(S, square([[w, 0], [w + .16, .08], [w + .16, .3], [w + .06, .4], [w, .5]]), WARM, 0, y, 0);
  }
  // 每段兩個狹窗，深框
  for (let k = 0; k < 3; k++) {
    const y = courses[k] + 2.4, w = wide(y) - .16, h = 2.7;
    four(C, () => tilt(new THREE.ShapeGeometry(kit.roundHead(.34, h), 6)), '#33434e', 0, y, w + .02);
    four(S, () => { const s = collector(), g = pierced(-.62, .62, -.25, h + .82, .2, [[0, .34, h, 0]], 6); s.add(g); s.add(new THREE.BoxGeometry(1.6, .2, .42), '#ffffff', at(0, -.3, .06)); s.add(new THREE.BoxGeometry(1.5, .16, .36), '#ffffff', at(0, h + .88, .05)); return tilt(s.geometry()); }, WARM, 0, y, w + .06);
    for (let i = 1; i < 4; i++) four(M, () => new THREE.BoxGeometry(.68, .04, .05), IRON, 0, y + i * .7, w + .05);
    // 段頂的小盲拱收邊
    const top = courses[k + 1], v = wide(top);
    for (let i = -2; i <= 2; i++) four(S, () => pierced(-.32, .32, 0, .62, .17, [[0, .22, .22, .001]], 5), WARM, i * .635, top - .6, v - .09);
  }

  // ---- 鐘面層。托石向外挑出。
  const c0 = high, c1 = 35.4, cw = 2.95;
  put(S, square([[2.2, 0], [2.36, .1], [2.36, .3], [2.86, .85], [3.12, .95], [3.12, 1.2], [cw, 1.32]]), PALE, 0, c0, 0);
  for (let i = -3; i <= 3; i++) four(S, () => new THREE.BoxGeometry(.3, .62, .62).applyMatrix4(new THREE.Matrix4().makeRotationX(-.12)), WARM, i * .78, c0 + .56, 2.6);
  put(S, square([[cw, c0 + 1.3], [cw, c1 - .5]]), PALE, 0, 0, 0);
  for (const s of [-1, 1]) four(S, () => new THREE.BoxGeometry(.6, c1 - c0 - 1.8, .16), WARM, s * (cw - .3), (c0 + c1 + .8) / 2, cw + .05);
  const cy = (c0 + c1 + .8) / 2, dial = 1.78;
  four(S, () => { const s = collector(); voussoirs(s, { r:dial + .06, thick:.3, depth:.2, n:24, y:0, hex:'#ffffff', random, to:PI * 2 }); return s.geometry(); }, WARM, 0, cy, cw - .02);
  four(C, () => new THREE.CircleGeometry(dial, 48), '#fffaf0', 0, cy, cw + .05);
  four(C, () => new THREE.RingGeometry(dial * .60, dial * .63, 40), '#54616b', 0, cy, cw + .075);
  four(C, () => new THREE.CircleGeometry(dial * .3, 24), '#d9e5ea', 0, cy, cw + .075);
  four(M, () => new THREE.TorusGeometry(dial, .09, 6, 40), BRASS, 0, cy, cw + .1);
  // 刻度：四個正時較粗。分針刻度為細線。
  for (let i = 0; i < 60; i++) {
    const a = i * PI / 30, hour = i % 5 === 0, major = i % 15 === 0, l = major ? .46 : hour ? .36 : .1, w = major ? .15 : hour ? .085 : .025;
    const r = dial * .93 - l / 2;
    four(C, () => new THREE.PlaneGeometry(w, l).rotateZ(-a).translate(sin(a) * r, cos(a) * r, 0), '#23323e', 0, cy, cw + .09);
  }
  // 指針：上午十時十分
  const hand = (l, w, a, z) => four(C, () => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([[-w * .5, -l * .2], [w * .5, -l * .2], [w, l * .62], [0, l], [-w, l * .62]].map(p => new THREE.Vector2(...p))), { depth:.03, bevelEnabled:false });
    return g.rotateZ(-a);
  }, '#1c3f63', 0, cy, cw + z);
  hand(1.02, .1, (10 + 10 / 60) / 12 * PI * 2, .12); hand(1.5, .07, 10 / 60 * PI * 2, .17);
  four(M, () => new THREE.SphereGeometry(.12, 10, 6), BRASS, 0, cy, cw + .2);
  put(S, square([[cw, 0], [cw + .14, .08], [cw + .14, .26], [cw + .42, .4], [cw + .42, .62], [cw + .5, .74], [cw + .5, .82], [2.3, .95]]), PALE, 0, c1 - .5, 0);
  for (let i = -4; i <= 4; i++) four(S, () => new THREE.BoxGeometry(.24, .2, .28), WARM, i * .62, c1 - .22, cw + .2);

  // ---- 鐘樓，四面通透
  const b0 = c1 + .4, b1 = 40.9, bw = 2.35;
  for (const s of [-1, 1]) {
    four(S, () => new THREE.BoxGeometry(.95, b1 - b0, .95), PALE, s * (bw - .47), (b0 + b1) / 2, bw - .47);
    for (const x of [bw + .72]) four(S, () => square([[.27, 0], [.27, .7], [.35, .78], [.35, .92], [.2, 1.02], [.02, 1.8]]), PALE, s * x, b0 - .02, s > 0 ? x : -x);
  }
  four(S, () => pierced(-bw + .9, bw - .9, 2.9, b1 - b0, .5, [], 4), PALE, 0, b0, bw - .35);
  // 拱口：用拱石和拱肩補成圓拱
  four(S, () => {
    const r = bw - .92, s = new THREE.Shape([[-r - .1, 0], [-r - .1, 1.8], [r + .1, 1.8], [r + .1, 0], [r, 0]].map(p => new THREE.Vector2(...p)));
    s.absarc(0, 0, r, 0, PI, false);
    return new THREE.ExtrudeGeometry(s, { depth:.5, bevelEnabled:false, curveSegments:12 });
  }, PALE, 0, b0 + 1.95, bw - .62);
  four(S, () => { const s = collector(); voussoirs(s, { r:bw - .94, thick:.28, depth:.12, n:11, y:0, hex:'#ffffff', random, key:.16 }); return s.geometry(); }, WARM, 0, b0 + 1.95, bw - .03);
  for (const s of [-1, 1]) four(S, () => new THREE.BoxGeometry(1.12, .2, .2), WARM, s * (bw - .47), b0 + 1.95, bw + .04);
  // 欄杆
  four(S, () => { const s = collector(); s.add(new THREE.BoxGeometry(2.9, .14, .24), '#ffffff', at(0, .95, 0)); for (let i = -4; i <= 4; i++) s.add(lathe([[.07, .1], [.1, .3], [.05, .55], [.08, .88]], 6), '#ffffff', at(i * .3, 0, 0)); return s.geometry(); }, WARM, 0, b0 - .02, bw - .4);
  // 銅鐘和木樑
  C.add(new THREE.BoxGeometry(3.9, .3, .32), '#5a3f2b', at(0, b0 + 3.75, 0));
  M.add(lathe([[1.0, 0], [1.04, .08], [.96, .2], [.82, .45], [.70, .95], [.62, 1.4], [.48, 1.68], [.2, 1.82], [.12, 1.86], [.12, 2.1], [.01, 2.1]], 24), BRASS, at(0, b0 + 1.6, 0));
  M.add(lathe([[.98, 0], [.7, .1], [.5, 1.2], [.01, 1.5]].reverse(), 16), '#8a6a34', at(0, b0 + 1.6, 0));
  M.add(new THREE.SphereGeometry(.17, 10, 8), IRON, at(0, b0 + 1.55, 0));
  // 簷口和橙瓦尖頂
  put(S, square([[bw, 0], [bw + .14, .08], [bw + .14, .26], [bw + .42, .4], [bw + .42, .6], [bw + .5, .7]]), PALE, 0, b1 - .5, 0);
  const roof = [[bw + .72, 0], [bw + .72, .1], [2.35, .62], [1.62, 1.75], [.85, 3.3], [.24, 4.8]];
  put(T, square(roof), undefined, 0, b1 + .2, 0);
  put(S, square([[bw + .7, 0], [.5, .01]].reverse()), SHADE, 0, b1 + .19, 0);
  // 四條脊和塔尖
  for (let k = 0; k < 4; k++) for (let i = 2; i < roof.length; i++) {
    const a = new THREE.Vector3(roof[i - 1][0], roof[i - 1][1], roof[i - 1][0]), b = new THREE.Vector3(roof[i][0], roof[i][1], roof[i][0]), d = b.clone().sub(a), l = d.length();
    const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
    T.add(new THREE.CylinderGeometry(.1, .1, l + .06, 5), undefined, new THREE.Matrix4().makeRotationY(k * PI / 2).setPosition(0, b1 + .2, 0).multiply(m));
  }
  M.add(lathe([[.3, 0], [.34, .1], [.12, .25], [.24, .45], [.24, .6], [.05, .78], [.04, 1.5], [.11, 1.56], [.02, 1.9]], 10), BRASS, at(0, b1 + 4.95 - .1, 0));
}
