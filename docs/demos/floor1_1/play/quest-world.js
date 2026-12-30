// 遊戲以 ES 模組匯入，工具用一般 script，直接開 file:// 也共用同一份資料。
(() => {
// 有名字的人物。at 為世界座標，face 為朝向（0 為北，90 為東）。人物模型和對話由 folk 區製作。
// 位置先由整合者定好，村屋和攤位要留出這些位置。inside 為所在室內。
const T = (x, z) => [x - 120, z + 960];
const CAST = {
  mira:{ name:'米菈', role:'麵包店主', at:T(-33.2, -62.4), face:152 },
  dorn:{ name:'多恩', role:'雜貨店主', at:T(33.2, -62.4), face:208 },
  selka:{ name:'賽爾卡', role:'藥草店主', at:T(54.2, -45.5), face:230 },
  oswin:{ name:'奧斯溫', role:'退休的地圖師', at:T(9, -52), face:180 },
  ralf:{ name:'拉爾夫', role:'西北門衛兵', at:T(-322, -347), face:132 },
  hanna:{ name:'漢娜', role:'旅館主人', inside:'inn', at:[-136.68, 582.54], face:178 },
  irene:{ name:'艾琳', role:'教堂修女', inside:'church', at:[219.3, 901.25], face:270 },
  gerrit:{ name:'蓋瑞特', role:'霍倫卡村長', at:[-676, 121], face:300 },
  wife:{ name:'村屋婦人', role:'煮著鍋的母親', inside:'horunka-house', at:[-718.5, 113.5], face:90 },
  tomas:{ name:'托馬', role:'農夫', at:[-650, 139], face:200 },
  fenn:{ name:'芬恩', role:'採藥人', at:[-756, 96], face:110 },
};
// 三個攤位的中心和朝向（世界座標）。攤主站在攤位後面
const STANDS = {
  mira:{ at:T(-31.9, -60), turn:-28 }, dorn:{ at:T(31.9, -60), turn:28 }, selka:{ at:T(52.1, -43.7), turn:50 },
};
// 小食人花的位置，在霍倫卡西面樹林。只有 bloom 的一株開花
const NEPENTS = [
  { at:[-812, 88], bloom:false }, { at:[-838, 118], bloom:false }, { at:[-826, 150], bloom:true }, { at:[-858, 84], bloom:false }, { at:[-866, 142], bloom:false },
];
// 月見草的採集點
const HERBS = [[-782, 82], [-796, 128], [-820, 104], [-842, 160], [-850, 102], [-806, 166]];

Object.assign(CAST, {
  ivan:{ name:'伊凡', role:'探路隊的書記', at:[462, -570], face:262 },
  nora:{ name:'諾拉', role:'梅達伊的牧場主人', at:[454, 18], face:215 },
  jamila:{ name:'賈米拉', role:'雷傑爾的掘井人', at:[-982, 796], face:60 },
  man:{ name:'小滿', role:'抄手冊的玩家', at:[-434,610], face:200 },
  greta:{ name:'葛蕾塔', role:'迷宮塔前的守營人', at:[405, -912], face:165 },
});
// 掉在湖邊的牛鈴
const BELL = [585, 150];
// 雷傑爾的三支風桿。pull 為布條被風拉起的程度
const POLES = [
  { at:[-946, 780], name:'村門旁', pull:.12, note:'布條垂著，幾乎不動' },
  { at:[-1014, 816], name:'西面羊圈旁', pull:.5, note:'布條輕輕飄起' },
  { at:[-986, 766], name:'北面屋後', pull:.96, note:'布條拉得筆直，啪啪作響' },
];
const WINDY = 2;
// 迷宮塔入口大廳盡頭的門。y 為門前平台的高度
const DOOR = { at:[420, -1024], y:10.2 };

// 物品表。price 為商店售價（珂爾），沒有 price 的不出售。kind：food 食物、tool 用具、herb 材料、gear 武器、key 任務物品
const ITEMS = {
  black_bread:{ name:'黑麵包', kind:'food', price:1, text:'又硬又粗，卻很耐放。' },
  cream:{ name:'鮮奶油', kind:'food', price:12, text:'抹在黑麵包上，味道完全不同。' },
  milk:{ name:'牛奶', kind:'food', price:6, text:'今早從霍倫卡送來。' },
  potion:{ name:'回復藥水', kind:'food', price:30, text:'帶苦味的紅色藥水。喝下後 8 秒內慢慢回復 120 HP。' },
  lantern:{ name:'提燈', kind:'tool', price:80, text:'夜裡步行時照亮身邊的路。' },
  boots:{ name:'輕便靴', kind:'tool', price:150, text:'穿上後，走路和跑步都快兩成。' },
  herb:{ name:'月見草', kind:'herb', text:'長在霍倫卡西面樹林裡。賽爾卡會收購。' },
  boar_hide:{ name:'野豬堅皮', kind:'herb', text:'又厚又韌，帶著粗毛。多恩會收購。' },
  wolf_fang:{ name:'灰狼尖牙', kind:'herb', text:'靠近牙根的地方有一圈淡黃。' },
  nepent_stem:{ name:'食人花嫩莖', kind:'herb', text:'切口有股酸味，別跟藥草混放。' },
  kobold_axe:{ name:'缺口斧刃', kind:'herb', text:'從狗頭人斧兵的斧頭上崩下來的碎片。' },
  lord_fang:{ name:'領主的斷牙', kind:'key', text:'狗頭人領主碎掉時留下的。上面有兩種刃口的刮痕，一種寬，一種細。' },
  midnight_coat:{ name:'午夜大衣', kind:'gear', text:'領主倒下後掉出的黑色長衣。下次進來時會穿在身上。' },
  kobold_crest:{ name:'哨兵徽記', kind:'herb', text:'迷宮哨兵戴在胸口的金屬章。' },
  iron_sword:{ name:'鐵劍', kind:'gear', text:'初到起點之鎮的劍士都有的單手劍。樸素，但保養得很好。' },
  bread_box:{ name:'麵包籃', kind:'key', text:'要交給西北門衛兵的午餐。' },
  letter:{ name:'封好的信', kind:'key', text:'寄給霍倫卡村長。' },
  ovule:{ name:'小食人花的胚珠', kind:'key', text:'只有開花的小食人花才有。' },
  anneal_blade:{ name:'韌煉之劍', kind:'gear', text:'村屋婦人家傳的單手劍。比鐵劍鋒利。' },
  old_chart:{ name:'迷宮塔舊圖', kind:'key', text:'奧斯溫四十年前畫的大門圖。要交給托爾巴納的伊凡。' },
  cowbell:{ name:'領頭牛的鈴', kind:'key', text:'在湖邊找到。諾拉的牛群認得它的聲音。' },
  wind_note:{ name:'風向紀錄', kind:'key', text:'在雷傑爾的風桿旁寫下，共要三張。' },
  seal_bell:{ name:'牛鈴印', kind:'key', text:'梅達伊保管的圓印，刻著一個牛鈴。可放進迷宮塔的門。' },
  seal_wind:{ name:'風塔印', kind:'key', text:'雷傑爾保管的圓印，刻著一座風塔。可放進迷宮塔的門。' },
  salt_jar:{ name:'封好的鹽罐', kind:'key', text:'村屋的孩子要還給村長。罐底好像刻了什麼。' },
  lamp_glass:{ name:'燈罩玻璃', kind:'key', text:'多恩說是撿到的。尺寸剛好。' },
  third_plate:{ name:'第三道鎖的銅牌', kind:'key', text:'探路隊集合時發的路牌，背面有一道刻痕。' },
};

const TOWNS = {
  起點之鎮:['mira','dorn','selka','oswin','ralf','hanna','irene','man'],
  霍倫卡:['wife','gerrit','fenn','tomas'], 托爾巴納:['ivan'], 梅達伊:['nora'], 雷傑爾:['jamila'], 迷宮塔:['greta'],
};
const PLACES = {
  herb:{ name:'霍倫卡西林', area:'霍倫卡', at:HERBS, range:2.4, item:'herb', prompt:'採月見草', lift:1.2 },
  bloom:{ name:'西林的紅花', area:'霍倫卡', at:NEPENTS.filter(p => p.bloom).map(p => p.at), range:3.4, item:'ovule', prompt:'取下胚珠', lift:2.9 },
  herd:{ name:'西北門外草原', area:'翡翠草原', at:[[-568,408],[-640,372],[-776,398],[-575,175]], kind:'boar', item:'boar_hide' },
  bell:{ name:'村子東南的湖岸', area:'梅達伊', at:[BELL], range:2.4, item:'cowbell', prompt:'拾起牛鈴', lift:1, notes:['鈴舌纏了布，打了個蝴蝶結。'] },
  wind:{ name:'三支風桿', area:'雷傑爾', at:POLES.map(p => p.at), range:2.6, item:'wind_note', prompt:'看布條的風向', notes:POLES.map(p => p.name+'，'+p.note+'。') },
  monument:{ name:'黑鐵宮生命之碑', area:'起點之鎮', at:[[-120,1163]], y:1.95, range:5 },
  seats:{ name:'圓形劇場後排', area:'托爾巴納', at:[[463,-630]], y:14.94, range:4 },
  stage:{ name:'圓形劇場舞台前', area:'托爾巴納', at:[[463,-645]], y:12, range:5 },
  bridge:{ name:'兩座高台間的吊橋', area:'托爾巴納', at:[[535,-579]], range:6 },
  shore:{ name:'湖邊碼頭', area:'梅達伊', at:[[596,118]], range:8 },
  turn:{ name:'苔廊轉角', area:'迷宮塔', at:[[420,-1114]], y:10.2, range:8 },
  rest:{ name:'休息室', area:'迷宮塔', at:[[468,-1142]], y:10.2, range:11 },
  bronze:{ name:'守層房青銅門', area:'迷宮塔', at:[[413,-1193]], y:14.2, range:5 },
  wolf:{ name:'霍倫卡西南草坡與西北林緣', area:'霍倫卡', at:[[-752,212],[-752,14]], kind:'wolf', item:'wolf_fang' },
  nepent:{ name:'霍倫卡西林', area:'霍倫卡', at:NEPENTS.filter(p => !p.bloom).map(p => p.at), kind:'nepent', item:'nepent_stem' },
  trooper:{ name:'迷宮第一層的兩間哨室', area:'迷宮塔', at:[[420,-1091],[467,-1177]], y:10.2, kind:'trooper', item:'kobold_axe' },
  sentinel:{ name:'第二哨室的樓梯口', area:'迷宮塔', at:[[459,-1185]], y:10.2, kind:'sentinel', item:'kobold_crest' },
  throne:{ name:'青銅門後的王座廳', area:'迷宮塔', at:[[413,-1206]], y:14.2, range:7 },
  lord:{ name:'王座廳', area:'迷宮塔', at:[[413,-1228]], y:14.2, kind:'lord', item:'lord_fang' },
  door:{ name:'入口大廳盡頭', area:'迷宮塔', at:[DOOR.at], y:DOOR.y, range:3.4, prompt:'查看封住的門' },
};
for (const [area, ids] of Object.entries(TOWNS)) for (const id of ids) CAST[id].area = area;
globalThis.floor1QuestBook = { CAST, ITEMS, HERBS, NEPENTS, STANDS, BELL, POLES, WINDY, DOOR, PLACES };
})();
