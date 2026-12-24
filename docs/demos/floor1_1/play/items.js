// 物品表。price 為商店售價（珂爾），沒有 price 的不出售。kind：food 食物、tool 用具、herb 材料、key 任務物品
export const ITEMS = {
  black_bread:{ name:'黑麵包', kind:'food', price:1, text:'又硬又粗，卻很耐放。' },
  cream:{ name:'鮮奶油', kind:'food', price:12, text:'抹在黑麵包上，味道完全不同。' },
  milk:{ name:'牛奶', kind:'food', price:6, text:'今早從霍倫卡送來。' },
  potion:{ name:'回復藥水', kind:'food', price:30, text:'帶苦味的紅色藥水。受傷時才用得著。' },
  lantern:{ name:'提燈', kind:'tool', price:80, text:'夜裡步行時照亮身邊的路。' },
  boots:{ name:'輕便靴', kind:'tool', price:150, text:'穿上後，走路和跑步都快兩成。' },
  herb:{ name:'月見草', kind:'herb', text:'長在霍倫卡西面樹林裡。賽爾卡會收購。' },
  bread_box:{ name:'麵包籃', kind:'key', text:'要交給西北門衛兵的午餐。' },
  letter:{ name:'封好的信', kind:'key', text:'寄給霍倫卡村長。' },
  ovule:{ name:'小食人花的胚珠', kind:'key', text:'只有開花的小食人花才有。' },
  anneal_blade:{ name:'韌煉之劍', kind:'key', text:'村屋婦人家傳的單手劍。' },
};
