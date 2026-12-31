---
ai_assisted: true
ai_role: "Claude 與 Codex 製作造型、動作和行為，並整理本單"
human_reviewed: false
---

# 第一層 floor1_1 生物交件單

`acl_scan --check --review` 不認得本目錄的檔案（回報「找不到已掃描的模型或程式候選」），所以本單由人手整理。未寫入清冊，未配新 ID。

| 名稱 | 代號 | 造型 | 行為 | 相近的舊登記 |
| --- | --- | --- | --- | --- |
| 狂暴野豬 | `boar` | `tools/boar-sculpt.mjs` | `shared/creatures/beasts-fight.js` | `monster_frenzied_boar`（未沿用網格） |
| 灰狼 | `wolf` | `tools/creatures/wolf.mjs` → `shared/creatures/foe-wolf.bin` | `shared/creatures/foe-wolf-mind.js` | `monster_wasteland_dire_wolf`（未沿用網格） |
| 狗頭人斧兵 | `trooper` | `tools/creatures/kobold.mjs trooper` → `shared/creatures/foe-trooper.bin` | `shared/creatures/foe-kobold-mind.js` | 待核對 |
| 狗頭人哨兵 | `sentinel` | `tools/creatures/kobold.mjs sentinel` → `shared/creatures/foe-sentinel.bin` | `shared/creatures/foe-kobold-mind.js` | `minion_kobold_sentinel`（未沿用網格） |
| 狗頭人領主 | `lord` | `tools/creatures/kobold.mjs lord` → `shared/creatures/foe-lord.bin` | `shared/creatures/foe-kobold-mind.js`、`areas/labyrinth/maze-lord.js` | 待核對 |
| 小食人花 | `nepent` | `shared/creatures/beasts-nepent.js`、`shared/creatures/foe-nepent.js` | `shared/creatures/foe-nepent-mind.js` | 清冊沒有 |

- 重建　在 `tools/creatures/` 執行 `node wolf.mjs`、`node kobold.mjs trooper`、`node kobold.mjs sentinel`、`node kobold.mjs lord`。輸出與現有檔案逐位元組相同。
- 尺度　單位為公尺，Y 向上，模型朝 +Z。
- 面數　近距／遠距三角形：灰狼 10,962／3,150，斧兵 10,095／2,830，哨兵 10,467／2,899，領主 14,661／3,764。
- 骨架與動作　沒有動作檔。骨架每幀由 `foe-*-rig.js` 計算。
- 來源　造型由本目錄的程式產生，沒有使用外部模型。名稱和設定出自《刀劍神域》，權利未核對。
- 測試　`node --test tests/*.mjs`。另以瀏覽器打過六種敵人。測試時用瞬移到達位置。領主由自動程式打贏，等級 8 用時 126 秒，等級 11 用時 101 秒。從不閃避的程式在 51 秒倒下。這不代表難度已由真人確認。
- 未測　真人手感、手機觸控、其他樓層移植、其他顯示卡。

- [ ] 已核對原始來源、授權、作者與受影響的舊版本
- [x] 已附校驗命令、結果、未測項目與重現方式
- [ ] 已列出可證明的等級、尚缺能力、負責者與下一步
