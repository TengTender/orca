# Orca Demo 示範腳本

這是一份 15–20 分鐘的現場示範流程，使用 `orca-demo-board` 展示 Orca 的 worktree 隔離、多 Agent 並行、Diff 審查與交付。可以獨自練習，也可以直接投屏示範。

## 事前準備

1. 已安裝 Orca（本次環境為 Windows + Orca 1.4.324），並登入至少一個支援的 Agent CLI。
2. 已安裝並登入 git，GitHub remote 為 `https://github.com/TengTender/orca.git`。
3. 終端機使用 Node 10+ 即可（建議 18+）。
4. Orca 已經把這個 repo 加入 **Projects**，目前 checkout 在 `main`。
5. 先跑一次基準測試：

```bash
npm run check
git status --short --branch
```

預期：`main` 乾淨、29 + 12 個測試全部通過、`npm run dev` 可開啟看板。

> 若終端機的 `node -v` 是 v10，本專案仍可直接執行；想用較新版本時再切換版本管理器或調整 `PATH`。

---

## 第 0 幕：開場（2 分鐘）

開場時先展示三個檔案，說明「這不是單純的 Todo app，而是為 Orca 準備的示範場」：

- `orca.yaml`：新 worktree 自動執行 setup，並開啟 Agent / Dev Server / Git status 三個分頁。
- `.worktreeinclude`：把 ignored 的 `.env.local` 帶進每個新 worktree。
- `AGENTS.md`：專案規則、狀態契約與驗收清單，讓每個 Agent 不用重新解釋就能上手。

接著啟動並展示 baseline：

```bash
npm run dev
```

在 Orca 的內建瀏覽器開啟終端機印出的網址（通常是 `http://localhost:4173`），快速操作一次：

1. 按 <kbd>N</kbd> 新增任務，輸入標題與驗收條件。
2. 拖曳卡片到「進行中」，或按「完成」。
3. 用搜尋與狀態篩選。
4. 切換深色主題。
5. 按「重設範例」回到乾淨的 6 個任務。

講解重點：這些操作都在瀏覽器端完成，資料存在 `localStorage`，沒有後端資料庫，示範不需要任何外部服務。

---

## 第 1 幕：建立隔離的 worktree（3 分鐘）

在 Orca 專案旁點 `+`，建立第一個 worktree：

- 名稱：`feature-card-density-a`
- 分支起點：`main`
- Agent：任選一個已登入的 Agent
- 模式：Chat 或 Terminal 都可以

展示建立後發生的事：

- 這是一個真正的 `git worktree`，有自己的目錄與分支，不是 stash 或暫時 checkout。
- 側邊欄顯示 Agent 狀態圖示：轉圈（工作中）、琥珀色問號（需要你）、綠色（完成）、紅色（失敗）。
- 新 worktree 自動跑完 `node scripts/setup.js` 並開啟 `Agent`、`Dev Server`、`Git status` 分頁。

用終端機佐證隔離：

```bash
git worktree list
```

講解重點：每個 worktree 都是標準 Git worktree，隨時可以 `cd` 進去用一般 git 指令；刪掉 worktree 不會影響其他分支。

### 同一題目開三個 worktree

再重複建立兩個，讓三個 worktree 從同一個 base ref 出發：

| Worktree | 建議 Agent |
|---|---|
| `feature-card-density-a` | Agent A（例如 Claude Code） |
| `feature-card-density-b` | Agent B（例如 Codex） |
| `feature-card-density-c` | Agent C（例如 Cursor CLI） |

如果現場只有一個 Agent 可用，也可以用同一個 Agent 開三個工作區，或改成在兩個 worktree 做不同題目。

> 想展示「不同題目並行」時，可把 b / c 改成 `feature-export-json` 與 `docs-demo-guide`。注意它們可能同時修改 `src/app.js`，合併時就需要處理衝突——這本身也是很好的教學點。

---

## 第 2 幕：把同一個題目丟給三個 Agent（4 分鐘）

在三個 worktree 的 Chat / Agent 分頁貼上同一個 prompt：

```text
目標：在 Orca Demo Board 新增「緊湊 / 舒適」卡片密度切換。

需求：
1. 在工具列加入密度切換控制項，預設為「舒適」。
2. 緊湊模式隱藏任務描述，縮小卡片間距與內距，但保留標題、優先級、分類、狀態按鈕。
3. 密度選擇要存到 localStorage，key 使用 orca-demo-density。
4. 不改變既有任務狀態、篩選、拖曳與表單行為。

驗收：
- `npm run check` 通過；若修改 state/store 行為，補上對應測試。
- 淺色、深色與手機寬度（約 390px）都要正常，不能水平溢出。
- 先列出實作計畫再修改；完成後回報變更檔案、測試結果與未解風險。
```

觀察重點：

- 三個 Agent 各自在自己的 worktree 工作，不會互相覆蓋檔案。
- 可以用側邊欄狀態與 Orca 通知判斷誰需要你回覆、誰完成了。
- 適時回答 Agent 的權限或設計問題；不要一次把三個都放手不管。

三個都完成後，逐一打開 Diff 或直接在瀏覽器比較。

---

## 第 3 幕：審查 Diff 與挑選方案（4 分鐘）

在每個 worktree 打開 **Diff viewer**，對照 `main` 看：

1. 是否只改了必要檔案？
2. 有沒有把密度狀態寫進錯誤的 localStorage key？
3. 有沒有破壞既有篩選、拖曳或表單行為？
4. 測試是否真的覆蓋新邏輯？
5. 手機版與深色模式是否仍正常？

示範 **Annotate AI Diff**：

- 在最有潛力的方案上，針對一兩個 hunk 留具體回饋，例如：

```text
請把密度切換的鍵盤操作也補上，並確認按鈕有 aria-pressed 狀態；
另外緊湊模式請保留 description 的 title 提示或至少不要讓資訊完全消失。
```

- 一次送出這批註解，讓 Agent 集中修正。
- 修正後再跑 `npm run check`，並在 worktree 的瀏覽器分頁實際操作。

若三個方案各有優缺點，也可以把最好的部分合併；但示範時建議**選一個最完整的方案交付**，其餘保留 Diff 讓觀眾比較。

---

## 第 4 幕：交付與清理（3 分鐘）

在選中的 worktree：

```bash
npm run check
git status --short
git diff main --stat
```

接著在 Orca：

1. commit（訊息例如 `feat: add card density toggle`）
2. push 分支
3. 開 PR（若 remote 是公開 repo，示範前先確認是否要真的 push）
4. 把 PR 連結貼到 worktree 或團隊頻道

最後：

- 確認其他兩個 worktree 沒有要保留的未提交變更。
- 刪除實驗用的 worktree（Orca 會確認；未合併分支通常會保留供檢查）。
- 回到 `main`，`git worktree list` 應該只剩主 checkout。

如果只是離線示範、不打算 push，可以只做到 commit，然後說明「正式流程會在 Orca 裡 push 並開 PR」。

---

## 第 5 幕（選配）：Orca 進階能力

視時間選一個展示：

- **Orchestration**：把「匯出 JSON + 匯入驗證 + 測試」交給主 Agent 拆分給 worker Agent，最後彙整結果。
- **CLI**：

```bash
orca status --json
orca worktree ps --json
orca worktree create --repo id:<repoId> --name demo-from-cli --json
orca terminal list --json
```

- **Automations**：建立每日排程跑 `npm run check`，失敗時通知。
- **Browser / Design Mode**：在 worktree 的內建瀏覽器檢查手機版與深色模式。
- **Remote**：說明同一個 worktree 流程也可以跑在 SSH 主機或 paired Orca server 上。

---

## 現場備援與常見問題

| 狀況 | 處理方式 |
|---|---|
| `node -v` 顯示 v10 | 本專案可直接跑；若想用較新版本，調整 `PATH` 或使用已安裝的 Node 20 執行檔 |
| 4173 已被佔用 | 伺服器會自動改用 4174、4175…，看終端機印出的網址 |
| 兩個 worktree 看板資料不同 | 正常：`localStorage` 依 origin（含 port）隔離 |
| Agent 沒有出現在 picker | 先在一般終端機安裝並登入 CLI，再到 Settings → Agents 按 Refresh |
| 一個 Agent 卡住 | 看側邊欄琥珀色問號，打開分頁回覆；或重啟該 session |
| 想跳回乾淨示範 | 看板按「重設範例」，或執行 `git worktree prune` 清掉手動刪除的 worktree 記錄 |
| 不想真的 push | 在 commit 後停止，說明 PR 步驟即可；或先 fork 一份 remote |

## 示範驗收清單

- [ ] 觀眾看到至少兩個獨立 worktree 與各自的分支 / 目錄。
- [ ] 觀眾看到同一題目由不同 Agent 並行處理，或看到至少一個 Agent 在隔離環境完成修改。
- [ ] 觀眾看到 Diff viewer、行內註解與批次修正。
- [ ] 觀眾看到測試（`npm run check`）與瀏覽器實際驗收。
- [ ] 觀眾看到 commit / PR / worktree 清理流程。
- [ ] 示範結束後 `main` 保持乾淨，沒有把實驗分支的變更混進來。
