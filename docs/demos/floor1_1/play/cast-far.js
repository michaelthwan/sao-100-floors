// 城外的有名字人物和任務地點。併入 cast.js 的 CAST，位置避開村民的路線（見 areas/villagers-routes.js）。
import { CAST } from './cast.js?v=1';
Object.assign(CAST, {
  ivan:{ name:'伊凡', role:'探路隊的書記', at:[462, -570], face:262 },
  nora:{ name:'諾拉', role:'梅達伊的牧場主人', at:[454, 18], face:215 },
  jamila:{ name:'賈米拉', role:'雷傑爾的掘井人', at:[-982, 796], face:60 },
  greta:{ name:'葛蕾塔', role:'迷宮塔前的守營人', at:[405, -912], face:165 },
});
// 掉在湖邊的牛鈴
export const BELL = [585, 150];
// 雷傑爾的三支風桿。pull 為布條被風拉起的程度
export const POLES = [
  { at:[-946, 780], name:'村門旁', pull:.12, note:'布條垂著，幾乎不動' },
  { at:[-1014, 816], name:'西面羊圈旁', pull:.5, note:'布條輕輕飄起' },
  { at:[-986, 766], name:'北面屋後', pull:.96, note:'布條拉得筆直，啪啪作響' },
];
export const WINDY = 2;
// 迷宮塔入口大廳盡頭的門。y 為門前平台的高度
export const DOOR = { at:[420, -1024], y:10.2 };
