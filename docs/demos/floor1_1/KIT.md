# 區域共用介面

只有 kit.js 的 createKit 建立欄位，Object.seal 禁止新增。表內同列欄位共用擁有者、單位和可用時間。未就緒的服務為 undefined，可用選擇性串接。世界原點在本層中心，北為負 Z。鎮座標加 TX、TZ 得世界座標。長度為公尺，時間為秒，旋轉為弧度。物件、工廠和布林值本身無單位。

| 欄位 | 寫入者 | 可用時間與單位 |
| --- | --- | --- |
| THREE, mergeGeometries, randomizer | kit | 建立時，函式庫、合併函式、整數種子亂數工廠 |
| plan, town, places, terrain, height | start / kit | 建立時，配置、地形與世界高度函式，公尺 |
| renderer, scene, camera | start | 建立時，Three 物件，鏡頭位置為世界公尺 |
| TX, TZ, R, plazaR, aveN, aveS, poolN, poolS, townGroup | kit | 建立時，鎮中心、半徑、道路和水池界線、群組平移，公尺 |
| mats, masonry, roundHead, ashlar, cutStone, limewash, shingle, faceted, turned, spireShape, stoneCutter | kit | 建立時，材質與幾何工廠，幾何尺寸為公尺 |
| refreshShadow, takeShadowRequest | kit / frame | 建立時，請求與消費旗標，僅 frame 消費 |
| detail, phone | quality / kit | 建立時，視距倍率與粗指標判定 |
| hour, lamp, daylight | light | 建立時，時鐘小時、燈光倍率、線性色彩 uniform |
| lamps, addLamp, addWorldLamp | kit | 建立時，登記鎮或世界燈光位置與半徑，公尺 |
| inside | rooms | 建立時為 null，進入房間後為名稱 |
| sun, aim, lantern | start | 建區前，方向光、方向向量、提燈物件 |
| play, ui, areas | start / loading | 建區前，遊戲與介面服務、已掛載區域表，個別區域可缺 |
| walk, rooms, hero, follow, combat | start | 建區前，碰撞與房間服務、玩家與鏡頭、戰鬥控制器 |
| warm, compile, wait, pause, film | loading | 建區前，套材質後編譯、直接編譯、起點等候、讓出事件迴圈、後製服務 |
| travel | start | 首幀前，旅行控制器 |
| fight | play/combat | 數值表完成後，戰鬥狀態 |
| slow, hold | play/combat | 戰鬥更新時，時間倍率、暫停旗標 |
| training | play/arena | 僅訓練場建立戰鬥前，訓練服務 |
| laneFronts | areas/houses | 建屋時，店面資料，世界公尺 |
| trade, pace | areas/shops / play/bag | 建店時，交易服務與移速倍率 |
| treeShot | shared/plants | 初次建立遠樹時，圖集快取 |

音效服務可讀取選用的 ready Promise。本入口不提供該值，沿用原本延遲合成的時機。整層就緒請用 floor1_1.ready。
