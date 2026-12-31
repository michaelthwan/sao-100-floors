// 精細店鋪的地塊。fine.js 照此擺店，houses-plan.js 照此讓地。鎮座標，單位公尺。
// turn 等同 rotation.y：-π/2 為門朝西，+π/2 為門朝東。店檔內 +Z 為門面。
// 店檔放進本資料夾後，把 open 改成 true 即可。house 為讓出的房屋編號，null 代表原本就是空地。
// ground 是擋住雜物、門階的佔地；size 是店檔座標的上限：w 為面寬，front、back 為原點往前、往後的深度，連同階梯和擺設。
export const PLOTS = [
  { open:true, file:'../../shared/buildings/fine-bakery.js', x:23.6, z:-106.3, y:.02, turn:-Math.PI / 2, house:1250, ground:{ x:23.3, z:-105.7, w:11, d:10, h:5.4, rise:2.9 } },
  // 雜貨店：大路西側，正對麵包店和同一個綠籬缺口。門心最好在店檔的 u = 0
  { open:true, file:'../../shared/buildings/fine-general.js', x:-23.6, z:-107.4, y:.02, turn:Math.PI / 2, house:null, size:{ w:12, front:5.6, back:5.6 }, ground:{ x:-23.6, z:-107.4, w:11, d:12, h:5.4, rise:2.9 } },
  // 藥草店：大路東側，麵包店以北，近 z = -137 的綠籬缺口
  { open:true, file:'../../shared/buildings/fine-herbal.js', x:24.8, z:-131.5, y:.02, turn:-Math.PI / 2, house:1128, size:{ w:12, front:6, back:8 }, ground:{ x:25.8, z:-131.8, w:12, d:12, h:5.4, rise:2.9 } },
];
export const SHOPS = PLOTS.filter(p => p.open);
