// One table for the shopping street: signs, stalls, solids and trade all read it. s: -1 left (west), 1 right. World metres.
// front: x of a real shop window in the house (its sign, awning and goods are ours); without it a free stall is built. sign: [z, height of the iron arm]. sill: height of the window sill we fill ourselves, the house leaves it empty
export const LANE = { x:-51, z0:800, z1:862 };
export const MARKET = [
  { id:'bread', s:-1, z:806.95, w:2.8, front:-57.64, sign:[805.35, 3.95], dye:'#9a5140', verb:'買麵包', shop:'bakery' },
  { id:'smith', s:1, z:804.6, w:2.8, sign:[807.7, 3.75], dye:'#6b6258', verb:'找鐵匠交易', shop:'smith' },
  { id:'grocer', s:1, z:816.4, w:2.8, sign:[817.9, 3.6], dye:'#7d8a63', verb:'買食材', shop:'grocer' },
  { id:'boots', s:-1, z:837.54, w:2.7, front:-56.66, sill:.922, sign:[836.05, 3.55], dye:'#a4834c', verb:'看看靴子', shop:'cobbler' },
  { id:'potion', s:-1, z:840.28, w:2.7, front:-56.60, sill:.922, sign:[843.1, 3.75], dye:'#6a7f73', verb:'看看藥水', shop:'apothecary' },
  { id:'goods', s:-1, z:849.5, w:2.8, front:-55.35, sill:.821, sign:[851.05, 3.45], dye:'#5f7488', verb:'看看雜貨', shop:'store' },
  { id:'armour', s:-1, z:855.5, w:2.8, front:-55.35, sill:.821, sign:[853.95, 3.45], dye:'#7b5a4c', verb:'找防具匠交易', shop:'armourer' },
  { id:'tavern', s:1, z:852.55, w:5.6, front:-46.42, sign:[849.5, 3.5], dye:'#8a4a44', verb:'買飲料和食物', shop:'tavern' },
];
// Uses only goods that already exist in the game. Prices of the loot are samples, the player gets half.
export const TRADE = {
  bakery:{ title:'麵包店', sells:['black_bread', 'cream'], buys:{} },
  grocer:{ title:'食材店', sells:['milk', 'cream', 'black_bread'], buys:{ nepent_stem:40 } },
  apothecary:{ title:'藥水店', sells:['potion'], buys:{ herb:36, potion:30 } },
  smith:{ title:'鐵匠鋪', sells:[], buys:{ kobold_axe:44, kobold_crest:60 } },
  cobbler:{ title:'靴店', sells:['boots'], buys:{ boots:150 } },
  tavern:{ title:'酒館', sells:['milk', 'black_bread'], buys:{} },
  store:{ title:'雜貨店', sells:['lantern', 'black_bread'], buys:{ lantern:80 } },
  armourer:{ title:'防具店', sells:[], buys:{ boar_hide:28, wolf_fang:32 } },
};
