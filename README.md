# Orca Demo Board

> 一個零依賴的小型任務看板，專門用來體驗 [Orca](https://orca.dev/docs)（Agent Development Environment）的 worktree 開發流程：開多個獨立工作區、讓 Agent 並行實作、比較 Diff、驗收後交付。

![Orca Demo Board 預覽](docs/preview.png)

<details>
<summary>深色主題與手機版預覽</summary>

<p>
  <img src="docs/preview-dark.png" alt="Orca Demo Board 深色主題" width="100%">
</p>
<p>
  <img src="docs/preview-mobile.png" alt="Orca Demo Board 手機版" width="300">
</p>

</details>

## 這是什麼

這個專案不是要取代 Jira，而是一個**故意保持很小的示範場**：

- 沒有框架、沒有 bundler、沒有 npm 套件，只有瀏覽器原生 HTML / CSS / JavaScript。
- 後端只有一支使用 Node 標準庫的靜態伺服器。
- 任務資料存在瀏覽器的 `localStorage`，重新整理不會消失。
- 測試直接用 Node 內建 `assert` 與 `http`，不需要安裝任何東西。
- `orca.yaml`、`.worktreeinclude`、`AGENTS.md` 都已經準備好，開新的 Orca worktree 就能直接體驗 setup、dev server 與 Agent 指引。

它的價值在於：**程式碼夠小，可以在幾分鐘內看懂；但又五臟俱全，足以示範 Orca 的隔離、並行、審查與交付。**

## 功能

- 三欄看板：待辦、進行中、已完成
- 新增、編輯、刪除任務，刪除與重設示範可立即復原
- 拖曳卡片改變狀態，或使用卡片上的「開始 / 完成 / 退回 / 重開」按鈕
- 依狀態、優先級篩選，並可搜尋標題、描述與分類
- 完成率、各狀態數量統計
- 匯出 / 匯入 JSON：匯出檔含版本與時間戳；匯入時嚴格驗證格式、逐筆回報錯誤，成功後可立即復原
- 淺色 / 深色主題切換（跟隨系統偏好，也可手動切換並記住選擇）
- 原生 `<dialog>` 新增 / 編輯表單、表單驗證與錯誤提示
- 響應式版面，手機寬度不會水平溢出
- 鍵盤快捷鍵：<kbd>N</kbd> 新增任務、<kbd>/</kbd> 搜尋、<kbd>Esc</kbd> 關閉對話框
- 零執行期依賴、零建置步驟

## 快速開始

本專案零依賴，實測 Node 10 也能執行；但仍建議使用 Node 18 以上（`.nvmrc` 標示建議版本）。若你的電腦同時安裝多個 Node 版本，請先確認終端機的 `node -v`。

```bash
# 不需要 npm install
npm run dev
```

開啟 <http://localhost:4173>。

如果 4173 已被其他 worktree 佔用，伺服器會自動改用下一個可用 port（4174、4175…），並在終端機印出實際網址。這讓多個 worktree 可以同時啟動 dev server。

其他指令：

```bash
npm test        # 29 個 state/store 測試 + 12 個 HTTP 測試
npm run check   # 語法檢查 + 完整測試
npm run start   # 同 npm run dev
```

健康檢查：

```bash
curl http://localhost:4173/api/health
# {"ok":true,"name":"orca-demo-board","version":"0.1.0","node":"v20.20.0"}
```

## 操作方式

| 操作 | 方式 |
|---|---|
| 新增任務 | 點「新增任務」、空白欄位的「＋ 新增任務」，或按 <kbd>N</kbd> |
| 移動狀態 | 拖曳卡片到另一欄，或使用卡片上的狀態按鈕 |
| 編輯 / 刪除 | 卡片右下角的鉛筆 / 叉號按鈕；刪除後可按 toast 的「復原」 |
| 搜尋 | 工具列搜尋框，或按 <kbd>/</kbd> 聚焦 |
| 篩選 | 狀態 segmented control + 優先級下拉選單；可一鍵「清除篩選」 |
| 匯出 JSON | 工具列「匯出 JSON」，下載 `orca-demo-board-YYYY-MM-DD.json` |
| 匯入 JSON | 工具列「匯入 JSON」選擇檔案；成功後可復原，失敗會顯示具體原因 |
| 重設示範 | 工具列「重設範例」，重設後可立即復原 |
| 主題 | 右上角主題按鈕；選擇會存在 `localStorage` |

## 專案結構

```text
.
├── index.html               # 頁面骨架、對話框、主題 bootstrap
├── src/
│   ├── styles.css           # 設計 token、淺/深色主題、響應式版面
│   ├── task-store.js        # 純狀態邏輯（UMD：瀏覽器 window.TaskStore / Node require）
│   └── app.js               # DOM 渲染、篩選、拖曳、對話框、toast、localStorage
├── server.js                # Node 標準庫靜態伺服器 + /api/health + port 自動遞增
├── scripts/setup.js         # orca.yaml setup 腳本：建立 .env.local
├── tests/
│   ├── task-store.test.js   # 29 個狀態邏輯測試（Node assert）
│   └── server.test.js       # 12 個 HTTP 測試（Node http）
├── orca.yaml                # Orca setup、預設分頁與啟動策略
├── .worktreeinclude         # 新 worktree 要複製的本機 ignored 檔案
├── AGENTS.md                # 給 AI Agent 的專案規則與驗收清單
├── .env.example / .env.local
├── docs/
│   ├── preview.png
│   ├── preview-dark.png
│   ├── preview-mobile.png
│   └── demo-script.md       # 15–20 分鐘 Orca 示範腳本與 Agent prompts
└── package.json
```

### 狀態模型

`src/task-store.js` 是所有行為的唯一來源，瀏覽器與 Node 測試共用同一份檔案：

```js
{
  id: 'task-...',
  title: '新增任務篩選與搜尋',
  description: '...',
  status: 'todo' | 'in_progress' | 'done',
  priority: 'high' | 'medium' | 'low',
  category: '功能',
  createdAt: '2026-12-24T01:20:00.000Z',
  updatedAt: '2026-12-26T09:45:00.000Z'
}
```

`localStorage` key 是 `orca-demo-board:v1`。`parseState()` 會處理損壞的 JSON、舊版陣列格式、缺欄位、非法 status/priority，以及過長文字；`serializeState()` 則固定寫入 `{ version: 1, tasks }`。

### JSON 匯出 / 匯入格式

工具列的「匯出 JSON」會產生如下格式的檔案：

```json
{
  "app": "orca-demo-board",
  "version": 1,
  "exportedAt": "2026-12-27T10:00:00.000Z",
  "tasks": [
    {
      "id": "seed-1",
      "title": "建立專案基線與 Git 倉庫",
      "description": "...",
      "status": "done",
      "priority": "high",
      "category": "工程",
      "createdAt": "2026-12-21T02:00:00.000Z",
      "updatedAt": "2026-12-22T08:30:00.000Z"
    }
  ]
}
```

匯入由 `Store.importState()` 嚴格驗證，和用於讀取 `localStorage` 的寬鬆 `parseState()` 分開：

- 接受匯出格式、只有 `{ tasks: [...] }` 的物件，或舊版任務陣列；空陣列是合法的空看板。
- 缺少 `id` 時自動產生；缺少 `status` / `priority` 時預設為 `todo` / `medium`。
- 空白標題、無效狀態、無效優先級、超長欄位、重複 id 或非物件項目都會被拒絕，錯誤訊息會指出第幾筆任務。
- 匯入成功會取代目前看板並可透過 toast 復原；失敗不會改動目前資料。

## 在 Orca 裡使用這個專案

### 1. 加入專案

在 Orca 左側 **Add project** 選擇這個 repo 的資料夾。Orca 會把 `main` 當成 base ref。

Windows 上如果終端機的 `node -v` 是 v10，這個專案仍可直接執行（零依賴、無建置步驟）；若想使用較新的 Node，請先切換版本管理器或調整 `PATH`。

### 2. 建立第一個 worktree

在專案旁點 `+`，輸入任務名稱，例如 `feature-export-json`，選擇要使用的 Agent 與 Chat / Terminal，確認從 `main` 分支。

新 worktree 會自動：

1. checkout 一個獨立分支與目錄
2. 執行 `orca.yaml` 的 setup：`node scripts/setup.js`
3. 等待 setup 完成後啟動 Agent（`setupAgentStartupPolicy: wait-for-setup`）
4. 開啟三個分頁：`Agent`、`Dev Server`（`npm run dev`）、`Git status`

如果同時開多個 worktree，各自的 dev server 會自動使用不同 port，互不衝突。

### 3. 給 Agent 一個小任務

可以直接使用 `docs/demo-script.md` 裡的 prompt，或從以下練習題開始：

- **同一題目三代理競賽**：在三個 worktree 開三個不同 Agent，實作「卡片密度切換（緊湊 / 舒適）」功能，比較 Diff 後選出最好的實作。
- **匯出 / 匯入 JSON**：新增匯出目前看板與匯入驗證功能，包含單元測試。
- **截止日期**：替任務新增 `dueDate`、逾期標示與表單欄位，更新測試與 README。
- **鍵盤拖曳**：讓卡片可以用鍵盤移動狀態，補上無障礙說明與測試。

無論哪個題目，都建議要求 Agent：

```text
先列出實作計畫，再開始修改；完成後回報變更檔案、測試結果與任何未解風險。
```

### 4. 審查與交付

- 在 Orca 開啟該 worktree 的 **Diff viewer**，對照 `main` 檢查修改。
- 用 **Annotate AI Diff** 逐行留回饋，整批送回去修正。
- 在終端機或 Agent 會話中執行 `npm run check`。
- 用 worktree 自己的瀏覽器分頁檢查 UI（含淺色 / 深色與手機寬度）。
- 滿意後在 Orca commit、push，開 PR。
- 實驗中的其他 worktree 確認沒有要保留的變更後再刪除。

### 5. 專案設定檔

`orca.yaml`：

```yaml
scripts:
  setup: |
    node scripts/setup.js
  archive: |
    echo "Archived Orca Demo Board workspace"

setupAgentStartupPolicy: wait-for-setup

defaultTabs:
  - title: Agent
  - title: Dev Server
    command: npm run dev
  - title: Git status
    command: git status --short
```

`.worktreeinclude`：

```text
.env.local
```

`.env.local` 被 `.gitignore` 忽略，內容只有 `PORT=4173`，沒有密碼或密鑰；setup 腳本會在不存在時從 `.env.example` 建立。若你之後把真正的密鑰放進 ignored 的 `.env.local`，Orca 會把它複製進每個新 worktree，請自行確認這是你要的行為。

## 測試與品質

```bash
npm run check
```

目前覆蓋：

- **`task-store.test.js`（29 項）**：建立 / 更新 / 刪除 / 移動、狀態機邊界、輸入驗證、篩選組合、完成率、損壞 localStorage、舊格式遷移、序列化往返、JSON 匯出格式與嚴格匯入驗證。
- **`server.test.js`（12 項）**：首頁、CSS / JS MIME、`/api/health`、HEAD、路徑穿越、dotfile、不支援的方法、port 被佔用時自動遞增。

## 設計取捨

- **零依賴**：Orca 示範的重點是 Agent 工作流，不是前端工具鏈。沒有 `npm install`，任何 worktree 都能在幾秒內啟動。
- **UMD 狀態模組**：`task-store.js` 同時支援 `<script>` 與 `require()`，讓同一份邏輯可以在瀏覽器與 Node 測試中執行，不需要 bundler。
- **原生 `<dialog>` + `textContent`**：使用瀏覽器原生模態對話框；所有使用者輸入都以 `textContent` 渲染，不拼接 `innerHTML`。
- **Port 自動遞增**：平行 worktree 各自跑 `npm run dev` 時不會互相卡住。`localStorage` 以 origin（含 port）隔離，因此不同 port 的 worktree 看板資料也是分開的，示範時不會互相污染。
- **相容舊版 Node**：`server.js` 與測試避免使用 Node 12+ 才有的 API；建議仍使用 Node 18+。

## 延伸練習

- 新增「截止日期」欄位、逾期標示與排序
- 為 JSON 匯入新增「合併」模式（保留現有任務，只加入不重複的 id）
- 用鍵盤把卡片移動到上一個 / 下一個狀態
- 把 `task-store.js` 的測試覆蓋率再提高，或加入 lint 規則
- 用 Orca Orchestration 把下一個功能（例如截止日期）拆給主 Agent 與 worker Agent
- 在 Orca 設定 scheduled automation，每天檢查 `main` 的測試狀態

## 文件

- [Orca 官方文件](https://orca.dev/docs)
- [Orca Worktrees](https://orca.dev/docs/model/worktrees)
- [orca.yaml & .worktreeinclude](https://orca.dev/docs/model/orca-yaml)
- [Orca CLI overview](https://orca.dev/docs/cli/overview)
- [Demo 示範腳本](docs/demo-script.md)
- [Agent 指引](AGENTS.md)
