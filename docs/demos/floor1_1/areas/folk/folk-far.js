// 城外四位有名字人物的外觀，寫法同 folk-cast.js。
import * as THREE from 'three';
import { S, P } from '../../shared/buildings/street-body.js';

export const FAR = {
  // 探路隊的書記：墨綠外衣、短披風，腋下夾著帳簿
  ivan:{ type:{ name:'ivan', hair:'spiky', hem:.60, flare:.07, folds:8, deep:.05, cape:.80, band:S.TRIM, sleeve:.92, boot:.40, strap:1, pouch:true, placket:true },
    colours:['3F5F52', '4A4A54', '3F5F52', '6B4A3A', 'DCC08A'], hair:'3B2A1E', skin:'F4CBAE', eyes:'3F6FA8', size:1.0, wide:.98, holds:['rest', 'tell'], smile:.3, freckles:0,
    extra(k) { if (k.level > 1) return; k.add(S.LEATHER, P.BODY, new THREE.BoxGeometry(.045, .23, .17).rotateZ(.12).translate(.205, 1.10, .03), 1.6); k.add(S.LINEN, P.BODY, new THREE.BoxGeometry(.030, .215, .165).rotateZ(.12).translate(.207, 1.10, .037), 1.1); } },
  // 牧場主人：草帽、白上衣、長裙和皮圍裙，肩上搭著繩圈
  nora:{ type:{ name:'nora', girl:true, hair:'tail', head:'straw', stout:1.06, hem:.20, flare:.13, folds:12, deep:.09, skirt:S.BOTTOM, band:S.TRIM, vest:1.03, sleeve:1.10, loose:.016, apron:.42, belt:false, boot:.34, collar:S.LINEN },
    colours:['EADFC6', '4D6A86', '7A5A3C', '7A5A3C', 'A5432E'], hair:'A44F36', skin:'EBC09C', eyes:'4F8A5A', size:.97, wide:1.02, holds:['both', 'tell'], smile:.6, freckles:.7,
    extra(k) { if (k.level > 1) return; for (let i = 0; i < 3; i++) k.ring(S.STRAW, P.BODY, .150 + i * .012, 1.23, -.01, .15 + i * .008, .010, [0, Math.PI / 2 - .2, 0], .9 + i * .1); } },
  // 掘井人：頭巾、捲袖、赭紅背心，手握長鎬
  jamila:{ type:{ name:'jamila', girl:true, hair:'long', head:'scarf', hem:.50, flare:.08, folds:8, deep:.05, vest:1.02, band:S.TRIM, sleeve:1.08, loose:.014, boot:.34, pouch:true, glove:S.LEATHER, spear:false },
    colours:['E6D6B4', '5E5148', 'B5552F', 'B5552F', '2B8A86'], hair:'2A211D', skin:'C98F68', eyes:'5A4632', size:.98, wide:1.0, holds:['spear'], steady:true, smile:.4, freckles:0,
    extra(k) { if (k.level > 2) return; const x = -.189, z = .262; k.rod(S.WOOD, P.BODY, [x, .02, z], [x, 1.38, z], .016, 1.5); k.rod(S.METAL, P.BODY, [x, 1.34, z - .22], [x, 1.38, z], .010, .8, .020); k.rod(S.METAL, P.BODY, [x, 1.38, z], [x, 1.34, z + .22], .020, .8, .008); } },
  // 守營人：灰短髮、胸甲、暗紅披風，腰間佩劍
  greta:{ type:{ name:'greta', girl:true, hair:'bob', old:true, hem:.62, flare:.08, folds:9, deep:.05, plate:true, pauldron:true, cape:.66, boot:.46, glove:S.LEATHER, sword:'hip', band:S.TRIM },
    colours:['5A5F6B', '4A4440', '5A5F6B', '7A2F33', 'C9A85E'], hair:'A8A59E', skin:'F0C4A2', eyes:'6A5A3A', size:1.02, wide:1.03, holds:['crossed', 'rest'], smile:.15, freckles:0 },
};
