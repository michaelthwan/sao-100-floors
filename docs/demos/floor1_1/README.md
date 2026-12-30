# 第一層 1.1

AI 協作，`human_reviewed: false`。遊戲入口是 `index.html`，以本機伺服器開啟，沒有建置步驟。單位為公尺，+X 向東，−Z 向北。

## 操作

| 按鍵 | 作用 |
|---|---|
| WASD、拖曳、滾輪 | 移動、轉視角、拉近拉遠 |
| T | 沿路跑到追蹤中的任務。再按任何移動鍵便停下 |
| G、Shift、C | 自動奔跑、衝刺、慢走 |
| E、J、B、M | 互動、任務、背包、地圖（到過的石碑可傳送） |
| R、左鍵、空白鍵、Tab、1 至 4 | 拔劍收劍、出招、閃避、鎖定、劍技 |

開發工具（地點選單、飛行、方塊、效能）只在網址加上 `?debug` 時出現。`?start=地點` 直接到某處。

## 任務

- 地點、人物、物品在 `play/quest-world.js`。主線在 `play/quest-story.js`，支線在 `play/quest-side.js`。
- `tools/quests.html` 畫出任務樹，可按地區、人物、故事線篩選，並檢查缺漏。遊戲和工具讀同一份資料，改完重新整理即可。
- 不要更動既有任務的 id、選項 id 和步驟順序。存檔只記錄這些。

## 走路

- `play/travel-road.js` 的 `roads` 選路線，`steer` 避開眼前的障礙，`detour` 在受阻時尋路。
- 新增道路時把節點加進 `roads`。新增有城牆的地點時，在 `TOLBANA` 旁加上範圍，路線才會改走城門。
- 薄欄和矮牆也要在 `solids` 登記，否則人會穿過。

## 畫面

- 雲在 `clouds.js`，遠樹卡片在 `areas/tree-cards.js`，西路四座石塔的位置在 `areas/towers-plan.js`。
- 商店街只在網址加上 `?street=1` 時出現。八間店的招牌、貨品、碰撞和買賣都讀 `market-plan.js`。收購價為暫定。
- 刀光和命中在 `play/slash-fx.js`，塵土和閃避在 `play/combat-fx.js`。兩者只讀戰鬥規則，不改傷害和時間。

## 測試

`node --test tests/*.test.mjs`。戰鬥場是 `play/arena.html`，可換怪物、看攻擊範圍。怪物的數值和來源見 [CREATURES.md](CREATURES.md)。
