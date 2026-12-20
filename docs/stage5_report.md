# Stage 5「去提問」驗收報告

- **日期**：2026-12-19
- **範疇**：五科 NotebookLM「去提問」、國文「查辭典」、集中網址設定檔、卡片底部快捷按鈕與響應式收合面板

---

## 一、完成項目

1. **單一集中網址設定檔（`src/config/links.js`）**
   - 集中管理五科 NotebookLM 與國文「查辭典」網址，其餘應用程式碼與 `index.html` 皆不寫死任何外部網址；之後更換或補上各科網址只需修改 `src/config/links.js` 一個檔案。
   - 網址清單（已與需求 A v2 逐字核對一致）：
     - 國文 NotebookLM：`https://notebooklm.google.com/notebook/0d9a0a4b-2aed-4643-b8a4-9e9e24a948c6`
     - 自然 NotebookLM：`https://notebooklm.google.com/notebook/d21cbeb9-492a-408a-a1e7-924107193198`
     - 國文「查辭典」（教育部《國語辭典簡編本》）：`https://dict.concised.moe.edu.tw/`
     - 英文、數學、社會：尚無網址（留空）
   - `isValidExternalUrl` 嚴格僅允許 `https://`（`http://` 與其他協議一律回傳 `false`）。

2. **五科「去提問」面板（`src/ui/renderAskPanel.js`）**
   - **國文**：顯示「去提問」與「查辭典」連結（`target="_blank"`、`rel="noopener noreferrer"` 新分頁開啟）。
   - **自然**：顯示「去提問」連結（新分頁開啟）。
   - **英文、數學、社會**：顯示停用狀態的「準備中」按鈕（`<button disabled aria-disabled="true">`，非超連結），點擊不會跳走也不會開新分頁。
   - **響應式預設收合／展開**：iPhone 13 與 iPad 直式（`< 960px`）預設收合、點擊才展開；iPad 橫式（`>= 960px`）維持展開，並支援手動收合／展開。

3. **卡片底部快捷按鈕（`src/ui/renderList.js`）**
   - 國文紀錄卡片底部新增「去提問」與「查辭典」新分頁連結；自然紀錄卡片底部新增「去提問」新分頁連結；網址同樣只從 `src/config/links.js` 讀取。
   - 英文、數學、社會卡片底部不顯示上述按鈕，也不顯示「準備中」。

---

## 二、紅燈檢查紀錄（寫程式前）

在撰寫任何 Stage 5 應用程式碼前，已先行建立 `tests/unit/stage5.test.mjs`（6 題）與 `tests/e2e/stage5.spec.mjs`（7 題 × 3 種 WebKit 裝置 = 21 題），並**完整執行全套 Stage 1～5 單元測試（28 題）與 WebKit E2E 測試（完整跑完 96 題，耗時 7 分 27 秒）**：

| Stage | 單元測試（通過 / 失敗） | WebKit E2E（通過 / 失敗） |
|---|---|---|
| Stage 1 | 5 通過 / 0 失敗 | 15 通過 / 0 失敗（5 題 × 3 裝置） |
| Stage 2 | 5 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 3 | 6 通過 / 0 失敗 | 18 通過 / 0 失敗（6 題 × 3 裝置） |
| Stage 4 | 6 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| **Stage 5（新）** | **0 通過 / 6 失敗** | **0 通過 / 21 失敗（7 題 × 3 裝置）** |
| **合計** | **22 通過 / 6 失敗（共 28 題）** | **75 通過 / 21 失敗（實際跑完 96 題）** |

- 確認結果：舊有 Stage 1～4 全部通過（單元 22 / 22、WebKit 75 / 75），新增 Stage 5 全部失敗（單元 0 / 6、WebKit 0 / 21），符合紅燈檢查條件後才開始撰寫程式碼。

---

## 三、交付前全套測試結果（Stage 1～5 全數綠燈）

開發中途僅執行 Stage 5 測試快速驗證（單元 6 / 6 通過；WebKit 21 / 21 通過，耗時 50.8 秒）。完成後重跑**全套 Stage 1～5 單元測試（28 題）與 WebKit E2E 測試（完整跑完 96 題，耗時 5 分 33 秒）**，全程未修改任何既有測試檔、測試設定，亦未修改 Stage 5 測試內容：

| Stage | 單元測試（通過 / 失敗） | WebKit E2E（通過 / 失敗） |
|---|---|---|
| Stage 1 | 5 通過 / 0 失敗 | 15 通過 / 0 失敗（5 題 × 3 裝置） |
| Stage 2 | 5 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 3 | 6 通過 / 0 失敗 | 18 通過 / 0 失敗（6 題 × 3 裝置） |
| Stage 4 | 6 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| **Stage 5（新）** | **6 通過 / 0 失敗** | **21 通過 / 0 失敗（7 題 × 3 裝置）** |
| **合計** | **28 通過 / 0 失敗（共 28 題）** | **96 通過 / 0 失敗（共 96 題）** |

> 涵蓋 WebKit 裝置：`ipad-portrait-webkit`（iPad gen 7 直式）、`ipad-landscape-webkit`（iPad gen 7 橫式）、`iphone-webkit`（iPhone 13）。

---

## 四、變更檔案清單

### 新增檔案（5 個）
- `src/config/links.js`：五科外部網址集中設定檔與 `https://` 驗證／解析函式
- `src/ui/renderAskPanel.js`：五科「去提問」響應式收合面板渲染與互動邏輯
- `tests/unit/stage5.test.mjs`：Stage 5 單元測試（6 題）
- `tests/e2e/stage5.spec.mjs`：Stage 5 WebKit E2E 測試（7 題 × 3 裝置 = 21 題）
- `docs/stage5_report.md`：本階段驗收報告

### 修改檔案（4 個）
- `index.html`：側欄加入五科「去提問」面板容器
- `src/app.js`：啟動時初始化五科「去提問」面板
- `src/ui/renderList.js`：國文、自然卡片底部加入「去提問」（國文另加「查辭典」）新分頁連結
- `src/styles/components.css`：新增「去提問」面板、停用「準備中」與卡片快捷按鈕樣式（觸控高度 ≥ 44px、無水平溢位）

---

## 五、驗收截圖（本機產出路徑）

- `screenshots/stage5/ipad-landscape-webkit-ask-panel-expanded.png`
- `screenshots/stage5/ipad-landscape-webkit-card-ask-actions.png`
- `screenshots/stage5/ipad-portrait-webkit-ask-panel-collapsed.png`
- `screenshots/stage5/ipad-portrait-webkit-ask-panel-expanded.png`
- `screenshots/stage5/ipad-portrait-webkit-card-ask-actions.png`
- `screenshots/stage5/iphone-webkit-ask-panel-collapsed.png`
- `screenshots/stage5/iphone-webkit-ask-panel-expanded.png`
- `screenshots/stage5/iphone-webkit-card-ask-actions.png`
