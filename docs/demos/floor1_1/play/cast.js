// 有名字的人物。at 為世界座標，face 為朝向（0 為北，90 為東）。人物模型和對話由 folk 區製作。
// 位置先由整合者定好，村屋和攤位要留出這些位置。inside 為所在室內。
const T = (x, z) => [x - 120, z + 960];
export const CAST = {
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
export const STANDS = {
  mira:{ at:T(-31.9, -60), turn:-28 }, dorn:{ at:T(31.9, -60), turn:28 }, selka:{ at:T(52.1, -43.7), turn:50 },
};
// 小食人花的位置，在霍倫卡西面樹林。只有 bloom 的一株開花
export const NEPENTS = [
  { at:[-812, 88], bloom:false }, { at:[-838, 118], bloom:false }, { at:[-826, 150], bloom:true }, { at:[-858, 84], bloom:false }, { at:[-866, 142], bloom:false },
];
// 月見草的採集點
export const HERBS = [[-782, 82], [-796, 128], [-820, 104], [-842, 160], [-850, 102], [-806, 166]];
