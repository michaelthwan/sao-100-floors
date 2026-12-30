// 托爾巴納、梅達伊、雷傑爾、霍倫卡的村民：外觀、每日的去處和招呼。座標以各村中心為原點。
// stops：[x, z, 望向 x, 望向 z, 停留秒數, 手勢]，第一個是家門前。兩處之間的路見 villagers-routes.js。
// 改動 stops 後，要重新產生路線。late 的人入夜後仍在外面，day、night 為日夜的招呼。
import { HOUSES as M } from './hamlets-medai.js?v=13';
import { HOUSES as R } from './hamlets-raizel.js?v=14';
import { HOUSES as T, STALLS } from './tolbana-plan.js?v=10';
import { HOUSES as H } from './horunka-plan.js?v=3';
import { S } from './street-body.js?v=18';

const { sin, cos } = Math;
// 門前一步，面向外
// side 為向旁移開的距離，免得兩人站在同一處
const door = (h, deep, wait = 14, hold = 'rest', side = 0) => { const s = sin(h.turn), c = cos(h.turn); return [h.x + s * deep + c * side, h.z + c * deep - s * side, h.x + s * 20, h.z + c * 20, wait, hold]; };
const hut = (i, w, h) => door(M[i], M[i].r + 1.1, w, h), mud = (i, w, h) => door(R[i], R[i].d / 2 + 1.1, w, h), farm = (id, w, h, side) => { const o = H.find(v => v.id === id); return door(o, o.d / 2 + (o.porch ? 2.3 : 1.3), w, h, side); }, town = (id, w, h, side) => { const o = T.find(v => v.id === id); return door(o, o.d / 2 + 1.1, w, h, side); };
// 攤位的內側和外側
const keep = (i, w) => { const { x, z, turn } = STALLS[i], s = sin(turn), c = cos(turn); return [x - s * 1.75, z - c * 1.75, x + s * 9, z + c * 9, w, 'sell']; };
const shop = (i, w, side = 0) => { const { x, z, turn } = STALLS[i], s = sin(turn), c = cos(turn); return [x + s * 1.75 + c * side, z + c * 1.75 - s * side, x - s + c * side, z - c - s * side, w, 'look']; };

// 體型。沿用 street-body.js 的配方
const man = { hair:'short', sleeve:1.08, hem:.86, loose:.014, boot:.32, waist:.985, baggy:.014, vest:.98, pouch:true };
const field = { hair:'mop', head:'straw', vest:.94, sleeve:1.12, hem:.84, loose:.016, boot:.36, waist:.99, baggy:.018, collar:S.TRIM };
const wife = { girl:true, hair:'bun', hem:.12, flare:.13, folds:12, deep:.09, skirt:S.BOTTOM, band:S.TRIM, vest:1.05, laced:true, sleeve:1.06, loose:.015, apron:.38, belt:false, top:S.LINEN, collar:S.LINEN, cuff:S.LINEN };
const lass = { girl:true, hair:'tail', hem:.24, flare:.14, folds:12, deep:.09, skirt:S.BOTTOM, band:S.TRIM, sleeve:1.10, loose:.016, collar:S.LINEN, apron:.44, bib:true, belt:false, boot:.28 };
const crone = { girl:true, old:true, hair:'bun', head:'scarf', stout:1.10, hem:.12, flare:.12, folds:12, deep:.09, skirt:S.BOTTOM, shawl:true, apron:.46, belt:false };
const lad = { hair:'mop', child:true, headScale:1.24, vest:1.02, sleeve:1.12, hem:.84, boot:.24, baggy:.012 };
const miss = { girl:true, hair:'twin', child:true, headScale:1.24, hem:.42, flare:.15, folds:11, deep:.09, band:S.LINEN, sleeve:1.20, loose:.016, collar:S.LINEN };
// 沙地的人穿寬身長袍，用頭巾或兜帽遮陽
const robe = { hair:'short', head:'hood', hem:.16, flare:.09, folds:9, deep:.06, robe:true, band:S.TRIM, bell:1.9, loose:.014, sleeve:.92 };
const veil = { girl:true, hair:'long', head:'hood', hem:.08, flare:.11, folds:10, deep:.08, robe:true, band:S.TRIM, bell:1.9, sleeve:.92, shawl:true };
const wrap = { hair:'short', head:'scarf', hem:.52, flare:.07, folds:8, deep:.05, vest:1.02, band:S.TRIM, sleeve:1.04, loose:.014, boot:.30, pouch:true };
const watch = { hair:'short', head:'helm', hem:.66, flare:.05, plate:true, tabard:true, pauldron:true, boot:.44, glove:S.LEATHER, spear:true };

// 顏色次序：上衣、下身、背心、披風、飾邊
export const PEOPLE = {
  medai:[
    { name:'布羅', type:{ ...field, moustache:true }, colours:['D6BE92', '5F5644', '7A5A3C', '6E7A4C', '3D6D8C'], hair:'6A4A2E', skin:'D8A580', eyes:'5A4632', size:1.02, prop:'staff', speed:1.0,
      day:['牛走得慢，人也要走得慢。', '黃昏前要把牛數一遍。'], night:['牛都睡了。你也早點休息。'],
      stops:[hut(0, 12), [16, -23.6, 24, -36, 26], [-14, -23.6, -18, -31, 14], [-15, 1, -19, 8, 10]] },
    { name:'蜜拉娜', type:lass, colours:['EADFC6', '5B7E98', '5B7E98', '5B7E98', 'B5523C'], hair:'B9803F', skin:'FBDCC6', eyes:'3F6FA8', size:.94, prop:'pail', speed:1.1,
      day:['剛擠的奶，還是暖的。', '小心，桶子滿了。'], night:['夜裏冷，喝杯熱奶再上路吧。'],
      stops:[hut(1, 10), [10, -24.4, 18, -36, 16], [-10, -23.6, -14, -31, 12, 'clasp'], [-16.4, 5.4, -19, 8, 16]] },
    { name:'葛塔', type:crone, colours:['A06A5C', '5E5148', '6F5846', '7C8A6A', 'C18D2F'], hair:'C9C6BE', skin:'F4CBAE', eyes:'6A5A3A', size:.92, prop:'basket', speed:.72, fill:.6,
      day:['今年的蘋果很甜，拿一個去吧。', '鐘塔的牛鈴，比我年紀還大。'], night:['我老了，睡得淺。你別學我。'],
      stops:[hut(7, 20, 'clasp'), [-42, 40.4, -45, 36, 24, 'think'], [-22, 12, -19, 8, 16, 'clasp']] },
    { name:'歐姆', type:{ ...field, stout:1.14 }, colours:['8FA3AE', '6E5E4C', '4D7A48', '4D7A48', 'A5432E'], hair:'3B2A1E', skin:'EBC09C', eyes:'4F8A5A', size:1.0, prop:'hoe', speed:.95,
      day:['土要趁早上翻。', '別踩到菜苗，謝謝。'], night:['明天要早起，先告辭了。'],
      stops:[hut(9, 12), [29.6, 32, 38, 32, 30], [30, 7.4, 39, 15, 10], [2, 10, 3, -9, 12]] },
    { name:'皮可', type:lad, colours:['C8553D', '56616E', 'DFA43A', '6F8470', 'EADEC2'], hair:'9A5F34', skin:'F8D4BB', eyes:'4F8A5A', size:.72, speed:1.7,
      day:['有一隻羊叫雲朵，你找得到嗎？', '我長大後要去看迷宮塔！'], night:['媽媽叫我回家了。'],
      stops:[hut(4, 8), [-8, 8, -13, 5, 7], [54.6, 21.6, 62, 24, 16], [6, -3, 3, -9, 8], [-20, 2, -34, -6, 6]] },
    { name:'愛達', type:wife, colours:['E3D2B2', '6E8F6A', '8C3F4E', '8C3F4E', 'E0B45E'], hair:'7A4326', skin:'F6D0B6', eyes:'7A4A2A', size:.95, prop:'basket', speed:.98,
      day:['你走了很遠的路吧？到廣場歇一歇。', '湖邊的風大，把衣領拉好。'], night:['門前留了燈，看得見路吧？'],
      stops:[hut(10, 12, 'clasp'), [44, 4.6, 50, 3, 14, 'tell'], [-6, 2, -13, 5, 14], [16, 25, 22, 38, 12]] },
  ],
  raizel:[
    { name:'娜迪拉', type:veil, colours:['2B8A86', '2B8A86', '2B8A86', 'E9DCC0', 'DFA43A'], hair:'2A211D', skin:'D8A580', eyes:'7A4A2A', size:.94, prop:'jar', speed:.92, fill:.7,
      day:['這裏的水比金幣還要貴重。', '走進風塔下面，會涼快一點。'], night:['夜裏的沙地很冷，別走遠。'],
      stops:[mud(3, 12, 'clasp'), [-25.6, -12.8, -35, -12, 20], [5.2, 6.4, 3, 4, 12], [19, 8, 25, 8, 12]] },
    { name:'哈基姆', type:{ ...robe, beard:true, stout:1.16 }, colours:['E6D6B4', '6A4A36', 'C1502E', 'C1502E', 'DFA43A'], hair:'3B2A1E', skin:'D8A580', eyes:'6A3A2A', size:1.02, speed:.9,
      day:['看看布料吧，都是自己染的。', '沙地的買賣，靠的是耐性。'], night:['收攤了，明天再來。'],
      stops:[mud(0, 26, 'tell'), [10, -14, 10, -19, 12, 'think'], [9.4, 2, 3, 4, 14, 'tell']] },
    { name:'塔里', type:wrap, colours:['C99A5E', '5E5148', '37528A', '37528A', 'F0E4CC'], hair:'2F2A33', skin:'C98F68', eyes:'5A4632', size:.98, prop:'staff', speed:1.05,
      day:['山羊什麼都吃，看好你的包袱。', '往北走，草會多一點。'], night:['羊都圈好了，今晚可以安心睡。'],
      stops:[mud(8, 12), [-34.6, -26, -41, -29, 22], [-17, -11.4, -20.4, -8, 14], [-5, 40.6, -7, 51, 12]] },
    { name:'薩伊', type:watch, colours:['8A6A4A', '54483F', '54483F', 'B5452F', 'DCC08A'], hair:'2A211D', skin:'D8A580', eyes:'5A4632', size:1.03, speed:.95, late:true,
      day:['雷傑爾歡迎你。水要省着喝。', '出了村門，就要靠自己了。'], night:['夜裏我會守在這裏，放心。'],
      stops:[[34.6, -22.6, 60, -50, 46], [30.6, -26.8, 60, -46, 40], [24, -17, 3, 3, 14]] },
    { name:'巴席爾', type:{ hair:'bald', beard:true, old:true, hem:.14, flare:.07, folds:8, deep:.06, robe:true, band:S.TRIM, shawl:true, cane:true, bell:2.2, loose:.012 }, colours:['37528A', '4A4A5A', '37528A', 'D9C49A', 'C1502E'], hair:'DAD6CC', skin:'D8A580', eyes:'6A5A3A', size:.95, speed:.66,
      day:['風塔是我祖父那一代建的。', '年輕人，坐下來聽聽風聲。'], night:['星星出來了，沙地才真正醒過來。'],
      stops:[mud(4, 18), [6.8, 6.6, 3, 4, 26], [-6, 12, -13, 19, 18]] },
  ],
  tolbana:[
    { name:'蘿莎', type:{ ...lass, hair:'bun' }, colours:['EADFC6', '9A4F3F', '9A4F3F', 'C8553D', 'DFA43A'], hair:'A44F36', skin:'FBDCC6', eyes:'4F8A5A', size:.95, prop:'basket', speed:1.05,
      day:['剛出爐的麵包，要趁熱吃。', '磨坊的麵粉一到，我就開工。'], night:['爐火熄了，明天早上再來吧。'],
      stops:[town('bakery', 14, 'clasp'), shop(3, 14), town('inn', 10, 'tell', 1.6), shop(2, 10, .5)] },
    { name:'葛藍', type:{ ...man, stout:1.22, beard:true, apron:.50, bib:true, vest:undefined, belt:false, glove:S.LEATHER }, colours:['8A7A66', '4A4440', '4A4440', '4A4440', '7A4A2C'], hair:'2F2A33', skin:'EBC09C', eyes:'6A3A2A', size:1.05, speed:.92,
      day:['刀鈍了就早點磨，別等到斷。', '去迷宮塔之前，先檢查裝備。'], night:['今天打鐵打夠了。'],
      stops:[town('smithy', 24, 'crossed'), [7.4, 21, 0, 14, 12, 'both'], shop(6, 12)] },
    { name:'魏德', type:{ ...man, hair:'bald', old:true, moustache:true }, colours:['E3D9C4', '8C8474', 'B9A98A', 'B9A98A', 'C9512E'], hair:'DAD6CC', skin:'F4CBAE', eyes:'3F6FA8', size:.99, prop:'sack', speed:.85, fill:.4,
      day:['風好的日子，六座風車一起轉。', '最大那座可以進去看看。'], night:['風停了，風車也該歇了。'],
      stops:[[-2, 82.6, 0, 64, 16], [3.4, 45, 0, 14, 8], town('bakery', 14, 'tell', 1.7), [27.6, 55.4, 42, 60, 12]] },
    { name:'碧雅', type:{ girl:true, hair:'tail', hem:.40, flare:.15, folds:12, deep:.10, skirt:S.TOP, band:S.TRIM, pouch:true, boot:.34, sleeve:.92, bell:1.2, apron:.52, belt:false }, colours:['51607A', '4A4F60', '51607A', '51607A', 'E9DCC0'], hair:'5A3A24', skin:'F6D0B6', eyes:'5A4A8A', size:.94, prop:'pail', speed:1.12,
      day:['旅館還有空房，要住一晚嗎？', '今天的床單曬得很香。'], night:['房間準備好了，請小聲上樓。'],
      stops:[town('inn', 10, 'clasp'), [-6.4, 13.8, 0, 14, 14], town('tavern', 10, 'tell', -1.8), shop(1, 10)] },
    { name:'霍夫', type:{ hair:'short', head:'straw', moustache:true, stout:1.22, hem:.66, flare:.05, apron:.52, bib:true, belt:false, sleeve:1.0, loose:.012, boot:.30 }, colours:['C9A066', '5E5148', '6F5846', '8A5A4C', 'C9503A'], hair:'4A2E1C', skin:'F0C4A2', eyes:'6A3A2A', size:1.0, speed:.92, fill:.3,
      day:['蘋果、甜瓜，今早才摘的！', '買兩個，我多送你一個。'], night:['攤子收好了，明天見。'],
      stops:[town('h8', 8), keep(0, 95), [3.4, 21.4, 0, 14, 12, 'tell']] },
    { name:'艾妲', type:wife, colours:['EADFC6', '7A5A7C', '8A4A6A', '8A4A6A', 'DFA43A'], hair:'2A211D', skin:'F8D4BB', eyes:'3F7F86', size:.94, speed:.98,
      day:['路上帶幾個乾糧，總沒錯。', '廣場的噴水池最適合約人見面。'], night:['錢數好了，可以回家了。'],
      stops:[town('h20', 8, 'clasp'), keep(4, 90), shop(5, 12, -.9)] },
    { name:'里克', type:{ hair:'spiky', hem:.60, flare:.075, band:S.TRIM, boot:.40, strap:1, sword:'back', placket:true, pouch:true }, colours:['6A3A3A', '4A4A54', '6A3A3A', '54484C', 'C9B48A'], hair:'5A3A24', skin:'F6D0B6', eyes:'4F8A5A', size:1.0, speed:1.15, late:true,
      day:['攻略會議在北面的圓形劇場開。', '一個人別闖迷宮塔，先找隊友。'], night:['我在等隊友，他又遲到了。'],
      stops:[town('tavern', 20, 'crossed'), [-6, 21, 0, 14, 14, 'rest'], [-6.4, -40, -4, -68, 18, 'think'], shop(5, 12, .9)] },
    { name:'西雅', type:{ girl:true, hair:'long', hem:.66, flare:.13, folds:12, deep:.10, skirt:S.CLOAK, band:S.LINEN, under:S.LINEN, vest:1.03, cape:.60, boot:.46, glove:S.LEATHER, sword:'hip' }, colours:['E3D9C4', '4C5E78', '4C5E78', '3F6A8A', 'DCC08A'], hair:'CFA15A', skin:'FBDCC6', eyes:'3F6FA8', size:.96, speed:1.15,
      day:['從這裏往北，就是迷宮塔。', '地圖要更新，舊的不能盡信。'], night:['我要睡了，明天一早出發。'],
      stops:[town('inn', 10, 'rest', -1.6), [-8.6, -38, -4, -68, 16, 'clasp'], [18, 7.6, 34, 3, 12, 'rest'], [6.2, 12, 0, 14, 12, 'clasp']] },
    { name:'托比', type:watch, colours:['55688A', '565C68', '565C68', '8A3F34', 'DCC08A'], hair:'7A4A2A', skin:'F4CBAE', eyes:'3F6FA8', size:1.03, speed:.95, late:true,
      day:['進了城門就安全了。', '看到怪物靠近，馬上告訴我。'], night:['城門有我看着，去休息吧。'],
      stops:[[-58.6, 20.4, -80, 26, 50], [-57.4, 15.6, -80, 22, 46], [-44, 15.8, -20, 13, 10]] },
    { name:'馬丁', type:{ hair:'bald', beard:true, old:true, hem:.40, flare:.06, folds:8, deep:.05, vest:1.02, band:S.TRIM, sleeve:.90, boot:.30, cane:true, loose:.012 }, colours:['6A7A5A', '5E5148', 'A98A58', '6A7A5A', 'D8BE82'], hair:'D6D2C8', skin:'F4CBAE', eyes:'6A5A3A', size:.96, speed:.68,
      day:['以前這裏只有三座風車。', '那道吊橋，走慢一點就不晃。'], night:['老人家要回去了。'],
      stops:[town('h31', 18), [-7.4, 11, 0, 14, 28], [-10.4, 25, -14.7, 29.8, 16]] },
    { name:'小培', type:lad, colours:['6A9896', '61564C', 'C9A066', '56807E', 'DEC9A0'], hair:'3B2A1E', skin:'F8D4BB', eyes:'6A3A2A', size:.73, speed:1.75,
      day:['你是劍士嗎？劍可以給我看看嗎？', '我數過了，風車有六座！'], night:['再玩一會就回家……'],
      stops:[town('h32', 6), [1.6, 20.6, 0, 14, 7], [-6, 6.2, -4, 3, 6], [6.6, 16.4, 0, 14, 7], [-3, -10, -9, -30, 6]] },
    { name:'露露', type:miss, colours:['CC9080', '9A6A7A', '66745A', '9E6458', 'EEDCB4'], hair:'B9803F', skin:'FBDCC6', eyes:'3F7F86', size:.70, speed:1.55,
      day:['小培跑太快了，等等我！', '噴水池頂的小風車會轉喔。'], night:['我要回去吃飯了。'],
      stops:[town('h25', 6), [-2.6, 22, 0, 14, 8], [6.2, 9.6, 0, 14, 7], [2, 34, 4, 46, 6]] },
    { name:'歐登', type:{ ...field, beard:true }, colours:['B9A27C', '4F5A64', '6A5A44', '6A5A44', '5F7A48'], hair:'7A4A2A', skin:'D8A580', eyes:'5A4632', size:1.02, prop:'hoe', speed:1.0,
      day:['東面的台地日照好，菜長得快。', '那幾隻羊是我養的，別餵太多。'], night:['羊回圈了，我也回家。'],
      stops:[town('h44', 12), [106.4, 78.2, 104, 86, 30], [114.4, -2.4, 112, 0, 14], [128.6, -13, 132, -17, 24]] },
    { name:'瑪格', type:crone, colours:['8C9A70', '6E5E4C', '8A6E50', 'A0626A', 'D6C296'], hair:'C9C6BE', skin:'F4CBAE', eyes:'3F7F86', size:.92, prop:'pail', speed:.72, fill:.6,
      day:['井水清得很，喝一口再走。', '橋那邊熱鬧，這邊安靜，我喜歡這邊。'], night:['夜了，過橋要扶好繩子。'],
      stops:[town('h34', 20, 'clasp'), [109.4, 1.6, 112, 0, 20], [90, 1.6, 78, 0, 14]] },
  ],
  horunka:[
    { name:'奧托', type:{ ...man, old:true, beard:true, cane:true, stout:1.08 }, colours:['E3D9C4', '5E5148', '5A6B4A', '5A6B4A', 'C18D2F'], hair:'C9C6BE', skin:'F0C4A2', eyes:'5A4632', size:.99, speed:.8,
      day:['我是村長。村子小，事情倒不少。', '西邊的樹林別走太深，花會動。'], night:['門口的燈，我每晚都點著。'],
      stops:[farm('headman', 16, 'rest'), [-7.6, -2.2, -10.5, -4.5, 22, 'think'], [30, -9.6, 42, -22, 14, 'clasp'], [2.6, 14, -25, 60, 12]] },
    { name:'芙蕾', type:lass, colours:['EADFC6', '6E7F4E', '6E7F4E', '6E7F4E', 'DFA43A'], hair:'A44F36', skin:'FBDCC6', eyes:'4F8A5A', size:.94, prop:'pail', speed:1.1,
      day:['井水早上最甜，中午就普通了。', '我數過，從井邊到田裡是六十八步。'], night:['桶子放好了，明天再打。'],
      stops:[farm('b', 9), [-9.4, -1.8, -10.5, -4.5, 16, 'look'], [35.4, 24, 45, 29.5, 18], [3, -14, -10, -4.5, 8]] },
    { name:'賓諾', type:{ ...man, hair:'mop', moustache:true, glove:S.LEATHER, boot:.40 }, colours:['A5432E', '4F4A44', '6A4A36', '6A4A36', 'D8BE82'], hair:'4A2E1C', skin:'E2B48E', eyes:'5A4632', size:1.05, prop:'sack', speed:.95, fill:.5,
      day:['我只砍做了記號的樹，其他的留給孩子。', '聽見狼叫就爬樹。牠們不會爬，我試過。'], night:['斧頭收了。夜裡的樹林不是我的。'],
      stops:[farm('d', 12), [2, -36, 24, -42, 12, 'think'], farm('c', 14, 'tell', 1.4), [-36, -10.6, -48, -14, 12]] },
    { name:'艾格妮', type:crone, colours:['7C6A8A', '5E5148', '6F5846', '6A7A5A', 'E0B45E'], hair:'D6D2C8', skin:'F4CBAE', eyes:'3F7F86', size:.91, prop:'basket', speed:.7, fill:.7,
      day:['小食人花的胚珠能退燒，也能要命。', '開花的那種別打，會叫來一大群。'], night:['草藥要在月亮下晾，你別碰翻。'],
      stops:[farm('f', 20, 'clasp'), [-26, 31, -34, 40, 16, 'think'], [-5.4, 4.4, -10.5, -4.5, 18, 'tell']] },
    { name:'尤里', type:{ ...field, beard:true, stout:1.1 }, colours:['B9A27C', '5F5644', '4D7A48', '4D7A48', '3D6D8C'], hair:'7A4A2A', skin:'D8A580', eyes:'5A4632', size:1.02, prop:'hoe', speed:.95,
      day:['野豬昨晚又來了，只吃最甜的那一排。', '風車轉得順，麵粉就細。'], night:['田也要睡覺，走吧。'],
      stops:[farm('g', 12), [35.6, 31, 45, 31, 26], [41.6, 4.4, 49, 2.5, 14], [6, 22.4, -10, 10, 8]] },
    { name:'蒂亞', type:miss, colours:['8FB0A8', '9A6A7A', '66745A', '5E8A80', 'EEDCB4'], hair:'E0B45E', skin:'FBDCC6', eyes:'3F6FA8', size:.71, speed:1.6,
      day:['繞井跑三圈再許願，會比較準！', '賓諾叔叔說他會爬樹，我沒看過。'], night:['我還不睏，真的。'],
      stops:[farm('i', 6), [-7, -7.6, -10.5, -4.5, 7], [2.8, 6.4, 23, 0, 7], [-5, 27, -22, 22.5, 7], [4.4, 40, 9, 50, 6]] },
  ],
};
