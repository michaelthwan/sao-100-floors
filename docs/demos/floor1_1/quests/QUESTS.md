# 任務資料

`human_reviewed: false`　AI 協作，原創故事。

全部任務只寫在資料檔。遊戲（`quests.js`）和任務總覽（`tools/quests.html`）讀同一份。

| 檔案 | 內容 |
|---|---|
| `quest-world.js` | 人物、物品、地點 |
| `quest-story.js` | 主線，依次排列 |
| `quest-side.js` | 支線 |
| `dialogue-book.js` | 人物的招呼和閒聊 |

## 新增一個任務

1. 在 `quest-side.js` 加一項。
2. 執行 `node --test tests/quests.test.mjs`。它會檢查代號、人物、物品來源、循環前置和句長，並自動走完每個任務和每個選擇。
3. 打開 `tools/quests.html` 看它接在樹的哪裡。

## 欄位

`id title line level from about label intro steps xp col` 必填。`label` 是玩家開口的話，`intro` 是對方的回答。

- `after`：先完成哪個任務。樹由它組成。
- `requires` 和 `wait`：需要的內容（`maze wolf nepent trooper sentinel`）和未有時的說明。遊戲偵測到才開放。
- `give`：接任務時收到。`need`：交差時收走。`item`、`bag`：獎勵。`token`：舊存檔辨認用。
- `hint`：玩家回頭問路時的答案。
- `echoes`：完成後，人物提起的事。`pick` 限某個選擇，`time` 限時段。

## 步驟

| `type` | 做法 | 必填 |
|---|---|---|
| `talk` `deliver` | 和人物交談 | `who label lines` |
| `choose` | 選一項。`retry` 的選項只會回話，不前進 | `who choices` |
| `gather` `find` `hunt` | 取得地點的物品 | `place n` |
| `reach` | 走到地點，出現旁白 | `place lines` |

`gain` 為這步收到的物品，`take` 為交出的物品。`routes` 依之前的選擇換另一段路。

已發布的任務，請勿改 `id`、步驟的 `id` 和次序。舊存檔只記做了幾步。
