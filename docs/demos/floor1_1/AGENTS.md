# 第一層 1.1 協作

從 docs 啟動靜態伺服器，開 /demos/floor1_1/。玩家無須建置。保留畫質、隨機順序、存檔鍵與測試預算。開工前列出擁有檔案，避免兩人同改一檔。

- 場景作者只改 areas/自己的區名/。跨區零件由 shared/ 下的 buildings、plants、terrain、routes、villages、creatures 各自負責。禁止從其他區匯入內部檔案。
- 戰鬥作者負責 play/combat-*.js、combat.js、foe-stats.js 和競技場。角色、旅行、商店各由 play/hero-*、travel-*、shop.js 的負責人維護。生物造型或行為另遵守根目錄 ACL 流程。
- 任務作者負責 quests/，含劇情、對話、資料、介面。areas/quests/ 負責場景道具。共用角色座標在 play/cast.js，先協調。
- 只有協調者改 index.html、main.js、runtime/、areas/registry.js、world.js、kit.js、KIT.md、共用測試與匯出工具。跨區需求先約定介面。各技術入口一次交給一人。

## 新區域

建立 areas/brook/index.js，使用 KIT.md 既有欄位。group 為 town 或 outer。priority 小於 20 隨起點依序啟動，20 等起點建模，30 等可走動。visible 收到 0 近景、1 低處遠景、2 地壘外。space 指碰撞與房間座標，town 或 world。update 可省略，參數為秒、累計秒、鏡頭。

    export async function build(kit) {
      return { group:new kit.THREE.Group() };
    }
    export default { name:'brook', group:'outer', priority:30, visible:distance => true, space:'world', build };

請協調者在 areas/registry.js 的 loaders 加一行。用 ?debug&only=brook 檢查，再測完整入口。

    brook:() => import('./brook/index.js'),

## 替換技術

預設實作由各入口的 baseline 匯入指定。新增同介面檔案，在該入口的 select 選項加一行，例如 dusk:() => import('./dusk.js'), 。以 ?debug&tech=sky:dusk 比較，逗號可串多項。只有已登記的選項可執行。換預設時改 baseline 匯入。保持匯入路徑唯一，不加查詢字串。

| 入口 | 合約 |
| --- | --- |
| techniques/sky.js | createSky(uniforms, airGLSL) 回傳 dome 和 clouds()，兩者為跟隨鏡頭的物件 |
| areas/meadow/grass.js | createPlants(kit, field) 回傳共用 uniform、數量、幾何工廠與材質，欄位見 meadow-plants.js 末行，保留 CELL 和種子 |
| techniques/trees.js | CARDS、isCard(kind)、treeCards(kit, trees, eye, scale, name) 回傳遠樹網格，世界公尺 |
| techniques/sword.js | createSlashFx({ kit, shine, lit }) 提供 swing、rest、hit、update，時間為秒 |
| techniques/post.js | createFilm(renderer, light) 提供 grade、compile、prepare、quality、motion、render，render 回傳繪製次數和三角形數 |

## 驗證

在本目錄執行 node tests/structure.mjs 和 node --test tests/*.test.mjs。瀏覽器需 Python、Playwright Chromium 和 Pillow。從外部輸出目錄以 python 加上 tests/browser/ 內的腳本完整路徑執行，預設取本工作樹 docs。每次最多兩個完整頁面，計時獨跑。

- 場景用 reference.py ref0 和 reference.py ref1，另跑 planhash.py、towerwalk.py、cliffsolid.py、links34.py 0 和 1。攝影機定位只驗畫面與配置。
- 戰鬥用 swords.py new、swordfield.py。任務用 quests.test.mjs 和 tools/quests.html。交易用 shopbot.py trade 和 walk。
- 啟動用 bench6.py sample 0，幀成本用 sat8.py（需 Git 起點與 NVIDIA）。版本匯出可用 python tools/export-static.py 全新輸出目錄，放在靜態站原相對位置。它為整版 JS 加同一內容摘要，含模組工作執行緒。一般原始檔伺服器應重新驗證快取。

任務範例「只改 areas/meadow/grass.js 和同目錄新檔。試驗草葉著色，保留位置與預設值。交付 debug 網址、日暮對照、雜湊與幀成本。不要提交。」
