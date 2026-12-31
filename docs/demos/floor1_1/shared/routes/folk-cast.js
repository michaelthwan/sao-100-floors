// 十一位有名字的人物的外觀。體型沿用 street-body.js 的配方，衣服、髮型、配色和隨身物各人不同。
// 顏色次序：上衣、下身、背心、披風、飾邊。holds 為輪流使用的手勢，steady 為手持長物，不作手勢。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { S, P, RIG, figure } from '../buildings/street-body.js';

const { sin, cos, PI } = Math, CH = RIG.chin;

// 隨身物：在人形座標上加零件，屬性和 street-body 的模型相同
export function extras(level, make) {
  const parts = [], fine = level === 0, seg = (a, b, c = 4) => [a, b, c][Math.min(level, 2)];
  const add = (slot, part, geometry, shade = 1) => {
    const g = geometry, n = g.attributes.position.count, look = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) look.set([slot, part, shade], i * 3);
    g.deleteAttribute('uv');
    g.setAttribute('look', new THREE.BufferAttribute(look, 3)); g.setAttribute('mark', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    parts.push(g);
  };
  // 由 a 到 b 的圓桿
  const rod = (slot, part, a, b, r, shade, r2 = r) => {
    const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), g = new THREE.CylinderGeometry(r2, r, way.length(), seg(8, 5));
    add(slot, part, g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...from.addScaledVector(way, .5).toArray()), shade);
  };
  const ball = (slot, part, x, y, z, r, sx = 1, sy = 1, sz = 1, shade) => add(slot, part, new THREE.SphereGeometry(r, seg(10, 6), seg(7, 4, 3)).scale(sx, sy, sz).translate(x, y, z), shade);
  const ring = (slot, part, x, y, z, r, t, turn = [0, 0, 0], shade) => add(slot, part, new THREE.TorusGeometry(r, t, seg(6, 4, 3), seg(18, 10, 7)).rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(x, y, z), shade);
  make({ add, rod, ball, ring, seg, fine, level });
  return parts;
}
// 一束葉：由一點散開的細長葉片
function sprig(k, slot, part, [x, y, z], n, long, { down = false, lean = .5, shade = 1 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, t = lean * (.35 + .65 * ((i * .618) % 1)), d = down ? -1 : 1, l = long * (.75 + .5 * ((i * .37) % 1));
    k.add(slot, part, new THREE.SphereGeometry(1, k.fine ? 6 : 4, k.fine ? 4 : 3).scale(.011, l / 2, .005).translate(0, l / 2, 0).rotateY(a).rotateX(t * cos(a) * d).rotateZ(-t * sin(a) * d).scale(1, d, 1).translate(x, y, z), shade * (.82 + .3 * ((i * .47) % 1)));
  }
}
// 鏡像縮放會翻轉面的方向；材質是雙面，法線在合併前重算
const LOOKS = {
  // 麵包店主：薑紅馬尾、雀斑、芥黃上衣、大圍裙，擀麵棍插在腰間
  mira:{ type:{ name:'mira', girl:true, hair:'tail', hem:.22, flare:.14, folds:12, deep:.09, skirt:S.BOTTOM, band:S.TRIM, sleeve:1.10, loose:.016, collar:S.LINEN, cuff:S.LINEN, apron:.40, bib:true, belt:false, boot:.26 },
    colours:['D9A650', '9A4F3F', '9A4F3F', 'C8553D', 'D8604A'], hair:'B5502F', skin:'FBDCC6', eyes:'4F8A5A', size:.935, wide:1.0, holds:['clasp', 'tell'], smile:.9, freckles:.75,
    extra(k) { if (k.level > 1) return; k.rod(S.WOOD, P.BODY, [.150, 1.12, .085], [.176, .86, .105], .019, 1.7); k.rod(S.WOOD, P.BODY, [.150, 1.12, .085], [.146, 1.165, .081], .010, 1.4); k.rod(S.LINEN, P.BODY, [.128, 1.035, .075], [.185, 1.035, .06], .012, .9);
      k.add(S.TRIM, P.HEAD, new THREE.TorusGeometry(.088, .010, 5, k.seg(20, 12), PI).scale(1.08, 1.32, .9).rotateX(-.10).translate(0, CH + .138, .012), 1.05); } },
  // 雜貨店主：壯碩、褐鬍、綠背心、皮腰包，耳上夾著炭筆，腰間一串鑰匙
  dorn:{ type:{ name:'dorn', hair:'short', beard:true, stout:1.24, vest:.97, sleeve:1.08, hem:.86, loose:.014, boot:.32, waist:.985, baggy:.014, pouch:true },
    colours:['D9C79E', '5B4B40', '4F7257', '5B4B40', 'B98A45'], hair:'4A2E1C', skin:'F0C4A2', eyes:'6A3A2A', size:1.035, wide:1.06, holds:['both', 'crossed'], smile:.4, freckles:0,
    extra(k) { if (k.level > 1) return; k.rod(S.STRAW, P.HEAD, [.088, CH + .118, -.050], [.084, CH + .134, .062], .0052, 1.2); k.rod(S.EYE, P.HEAD, [.084, CH + .134, .062], [.0835, CH + .1355, .074], .0050, 1, .001);
      k.ring(S.GOLD, P.BODY, -.150, .925, .120, .030, .0035, [0, .5, 0]); for (let i = 0; i < 4; i++) k.rod(S.METAL, P.BODY, [-.150 + (i - 1.5) * .012, .900, .122], [-.152 + (i - 1.5) * .020, .845 - (i % 2) * .012, .126], .0042, .9 + .1 * i); } },
  // 藥草店主：靛黑短髮、灰綠長袍、紫披肩，髮側別著葉，腰間掛一束乾藥草
  selka:{ type:{ name:'selka', girl:true, hair:'bob', hem:.10, flare:.10, folds:9, deep:.07, robe:true, band:S.TRIM, bell:1.9, sleeve:.90, shawl:true, pouch:true },
    colours:['7C9A78', '4F5C52', '7C9A78', '6C5C86', 'E3D3A0'], hair:'2E3450', skin:'F8D4BB', eyes:'5A4A8A', size:.955, wide:.97, holds:['clasp', 'rest'], smile:.1, freckles:0,
    extra(k) { if (k.level > 1) return; sprig(k, S.TOP, P.HEAD, [-.076, CH + .150, .038], 5, .060, { lean:1.1, shade:.75 }); k.ball(S.TRIM, P.HEAD, -.080, CH + .152, .046, .010);
      sprig(k, S.TOP, P.BODY, [-.128, 1.01, .092], k.fine ? 11 : 6, .17, { down:true, lean:.30, shade:.72 }); sprig(k, S.CLOAK, P.BODY, [-.112, 1.01, .100], k.fine ? 6 : 3, .15, { down:true, lean:.24, shade:1.25 }); k.ring(S.LINEN, P.BODY, -.124, .975, .098, .017, .005, [PI / 2, 0, 0]); } },
  // 退休的地圖師：白鬍、圓框眼鏡、藏青長外衣，背著地圖筒，拄杖
  oswin:{ type:{ name:'oswin', hair:'bald', beard:true, old:true, hem:.40, flare:.06, folds:8, deep:.05, vest:1.02, band:S.TRIM, sleeve:.90, boot:.30, cane:true, strap:-1, loose:.012 },
    colours:['4A6485', '6A5C4E', 'A98A58', '4A6485', 'D8BE82'], hair:'D6D2C8', skin:'F4CBAE', eyes:'3F6FA8', size:.965, wide:.98, holds:['cane'], steady:true, nod:.05, smile:.5, freckles:0,
    extra(k) {
      const a = [-.20, .92, -.165], b = [.17, 1.52, -.165], at = t => a.map((v, i) => v + (b[i] - v) * t);
      if (k.level < 3) { k.rod(S.LEATHER, P.BODY, a, b, .045, 2.1); for (const t of [-.03, .30, .70]) k.rod(S.GOLD, P.BODY, at(t), at(t + .05), .048); k.rod(S.LINEN, P.BODY, at(1), at(1.11), .034, 1.05); k.rod(S.LINEN, P.BODY, at(1), at(1.07), .040, .85); }
      if (k.level > 1) return;
      for (const s of [1, -1]) { k.ring(S.GOLD, P.HEAD, s * .0335, CH + .094, .0835, .0205, .0017, [0, s * .16, 0]); k.rod(S.GOLD, P.HEAD, [s * .054, CH + .097, .078], [s * .080, CH + .099, -.010], .0015); } k.rod(S.GOLD, P.HEAD, [-.013, CH + .097, .087], [.013, CH + .097, .087], .0016);
    } },
  // 門衛兵：不戴頭盔的金髮青年，胸甲、藍罩袍、長槍
  ralf:{ type:{ name:'ralf', hair:'spiky', hem:.66, flare:.05, plate:true, tabard:true, pauldron:true, boot:.44, glove:S.LEATHER, spear:true },
    colours:['55688A', '565C68', '565C68', '3F69AE', 'DCC08A'], hair:'C99A50', skin:'F4CBAE', eyes:'3F6FA8', size:1.03, wide:1.0, holds:['spear'], steady:true, smile:.25, freckles:0 },
  // 旅館主人：栗色髮髻、酒紅束身背心、捲袖，肩上搭布巾
  hanna:{ type:{ name:'hanna', girl:true, hair:'bun', stout:1.13, hem:.12, flare:.14, folds:13, deep:.10, skirt:S.BOTTOM, band:S.TRIM, vest:1.05, laced:true, sleeve:1.09, loose:.017, apron:.34, belt:false, collar:S.LINEN, cuff:S.LINEN },
    colours:['E3D2B2', '51607A', '8C3F4E', '8C3F4E', 'E0B45E'], hair:'7A4326', skin:'F6D0B6', eyes:'7A4A2A', size:.965, wide:1.05, holds:['tell', 'clasp'], smile:.8, freckles:0,
    extra(k) { if (k.level > 1) return; // 布巾由前面越過左肩垂到背後，格紋用兩色條表示
      const line = [[.098, 1.175, .125], [.098, 1.29, .119], [.100, 1.375, .078], [.102, 1.412, .010], [.100, 1.385, -.066], [.098, 1.30, -.104], [.096, 1.22, -.106]], n = line.length;
      for (const [off, wide, slot, lift] of [[0, .078, S.LINEN, 0], [-.024, .010, S.TRIM, .002], [.024, .010, S.TRIM, .002]]) {
        const xyz = [], index = [], mid = [0, 1.28, 0];
        line.forEach((p, j) => { for (const s of [-.5, .5]) { const d = [0, p[1] - mid[1], p[2]], l = Math.hypot(d[1], d[2]); xyz.push(p[0] + off + s * wide, p[1] + d[1] / l * (.010 + lift) - (s + off / .08) * .018, p[2] + d[2] / l * (.010 + lift)); } if (j) { const a = j * 2; index.push(a - 2, a, a - 1, a - 1, a, a + 1); } });
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3)); g.setIndex(index); g.computeVertexNormals(); k.add(slot, P.BODY, g, slot === S.LINEN ? 1.12 : .95);
      } } },
  // 教堂修女：米白頭紗和披肩、深藍長袍、日輪吊墜
  irene:{ type:{ name:'irene', girl:true, hair:'long', head:'hood', hem:.06, flare:.11, folds:10, deep:.08, robe:true, band:S.TRIM, bell:2.1, sleeve:.89, shawl:true, belt:S.TRIM },
    colours:['3D4A6B', '3D4A6B', '3D4A6B', 'E6DECB', 'C9A85E'], hair:'CFA15A', skin:'FBDCC6', eyes:'3F7F86', fill:.9, size:.95, wide:.97, holds:['clasp'], nod:.05, smile:.7, freckles:0,
    extra(k) { if (k.level > 1) return; const y = 1.115, z = .128; for (const s of [1, -1]) k.rod(S.GOLD, P.BODY, [s * .030, 1.225, .134], [0, y + .026, z], .0022); k.ring(S.GOLD, P.BODY, 0, y, z, .019, .0035); k.ball(S.GOLD, P.BODY, 0, y, z, .011, 1, 1, .5); if (k.fine) for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.rod(S.GOLD, P.BODY, [.021 * cos(a), y + .021 * sin(a), z], [.031 * cos(a), y + .031 * sin(a), z], .003, 1, .0008); } } },
  // 村長：灰髮灰鬍、褐紅長外衣、短披風，胸前掛著村印
  gerrit:{ type:{ name:'gerrit', hair:'short', beard:true, old:true, stout:1.08, hem:.46, flare:.065, folds:9, deep:.05, vest:1.03, band:S.TRIM, sleeve:.88, boot:.42, cape:.74, placket:true },
    colours:['8A4F3E', '54483F', 'C0A472', '4F5E4A', 'D8B66E'], hair:'A8A59E', skin:'EBC09C', eyes:'8A6A2E', size:1.01, wide:1.03, holds:['clasp', 'think'], smile:.2, freckles:0,
    extra(k) { if (k.level > 1) return; for (const s of [1, -1]) { k.rod(S.GOLD, P.BODY, [s * .092, 1.395, .070], [s * .064, 1.27, .140], .0042); k.rod(S.GOLD, P.BODY, [s * .064, 1.27, .140], [0, 1.175, .150], .0042); } k.add(S.GOLD, P.BODY, new THREE.CylinderGeometry(.030, .030, .008, k.seg(16, 8)).rotateX(PI / 2).translate(0, 1.150, .152)); k.add(S.WOOD, P.BODY, new THREE.CylinderGeometry(.020, .020, .010, k.seg(12, 6)).rotateX(PI / 2).translate(0, 1.150, .153), 1.6); } },
  // 村屋婦人：深褐髮髻、暗粉長裙、青披肩，手上拿著木勺
  wife:{ type:{ name:'wife', girl:true, hair:'bun', hem:.14, flare:.12, folds:11, deep:.09, skirt:S.BOTTOM, shawl:true, sleeve:1.0, loose:.012, apron:.44, belt:false, collar:S.LINEN },
    colours:['B98A86', '7D5A5E', '7D5A5E', '4F7A7C', 'C9B48A'], hair:'4A2F20', skin:'F6D0B6', eyes:'7A4A2A', fill:.3, size:.945, wide:.97, holds:['clasp', 'ladle'], smile:.05, freckles:0,
    extra(k) { if (k.level > 1) return; const x = -.158; k.rod(S.WOOD, P.ARM, [x, .795, -.075], [x, .795, .235], .0075, 1.9); k.ball(S.WOOD, P.ARM, x, .790, .262, .033, .9, .5, 1.15, 1.7); } },
  // 農夫：草帽、捲袖、藍吊帶褲，拿著乾草叉
  tomas:{ type:{ name:'tomas', hair:'mop', head:'straw', vest:.94, sleeve:1.12, hem:.84, loose:.016, boot:.36, waist:.99, baggy:.018, moustache:true, collar:S.TRIM },
    colours:['D2A878', '4F6A8C', '4F6A8C', '4F6A8C', 'B5523C'], hair:'7A4A2A', skin:'D8A580', eyes:'6A3A2A', size:1.02, wide:1.05, holds:['spear'], steady:true, smile:.7, freckles:0,
    extra(k) {
      const x = -.189, z = .262, y = 1.60; k.rod(S.WOOD, P.BODY, [x, .02, z], [x, y, z], .0145, 1.55); if (k.level > 2) return;
      k.rod(S.METAL, P.BODY, [x, y - .10, z], [x, y + .02, z], .019, .7); k.rod(S.METAL, P.BODY, [x - .085, y + .03, z], [x + .085, y + .03, z], .009, .8);
      for (const t of [-1, 0, 1]) { k.rod(S.METAL, P.BODY, [x + t * .080, y + .03, z], [x + t * .088, y + .16, z + .018], .008, .9, .007); k.rod(S.METAL, P.BODY, [x + t * .088, y + .16, z + .018], [x + t * .080, y + .33, z + .004], .007, 1, .002); }
    } },
  // 採藥人：蓬亂褐髮、苔綠短披風、高靴，背著藥草簍
  fenn:{ type:{ name:'fenn', hair:'mop', hem:.62, flare:.06, folds:8, deep:.05, cape:.98, boot:.42, sleeve:.90, strap:1, pouch:true, glove:S.LEATHER, band:S.TRIM },
    colours:['A89468', '5A5446', '6A7A4C', '5F7A46', '7FA04E'], hair:'8A5A34', skin:'EBC09C', eyes:'4F8A5A', size:.985, wide:.97, holds:['rest', 'think'], smile:.15, freckles:.5,
    extra(k) {
      if (k.level > 2) return; const z = -.285, n = k.seg(16, 9, 6);
      k.add(S.STRAW, P.BODY, new THREE.LatheGeometry([[.001, .90], [.085, .90], [.105, .98], [.122, 1.16], [.134, 1.30], [.120, 1.30], [.105, 1.20]].map(p => new THREE.Vector2(...p)), n).translate(0, .09, z), .74);
      if (k.level < 2) for (const [y, r, shade] of [[.93, .094, .5], [1.0, .109, 1.05], [1.07, .115, .5], [1.14, .122, 1.05], [1.215, .127, .5], [1.30, .132, 1.1]]) k.ring(S.STRAW, P.BODY, 0, y + .09, z, r, .0085, [PI / 2, 0, 0], shade);
      sprig(k, S.TRIM, P.BODY, [0, 1.29, z], k.seg(24, 11, 5), .27, { lean:.62 }); if (k.level < 2) for (let i = 0; i < 5; i++) k.ball(S.LINEN, P.BODY, .10 * cos(i * 2.4) * .8, 1.50 + .03 * sin(i * 5), z + .08 * sin(i * 2.4), .012, 1, .7, 1, 1.25);
    } },
};

export const OUTLOOK = LOOKS;
export const LEVELS = 6;
export function body(id, level) {
  const { type, extra } = LOOKS[id], base = figure(type, level), parts = extra ? extras(level, extra) : [];
  if (!parts.length) return base;
  const all = mergeGeometries([base, ...parts]);
  base.dispose(); parts.forEach(g => g.dispose());
  return all;
}
