# Stage 7「細修」驗收報告

- **日期**：2026-12-19
- **範疇**：自然改為「準備中」、修正「＋ 新增一筆」與國文撞色、限制表單照片預覽高度免捲動看「移除照片」、iPad 直式／iPhone 13 篩選面板預設收合、iPad 直式／iPhone 13「備份與還原」移至紀錄列表下方

---

## 一、完成項目

1. **自然改為「準備中」（`src/config/links.js`）**
   - 清空自然 `askUrl`（改為 `''`），國文維持「去提問」（NotebookLM）與「查辭典」（教育部《國語辭典簡編本》）。
   - 「去提問」面板中自然自動顯示停用「準備中」按鈕（不可跳轉）；自然紀錄卡片底部不再顯示「去提問」，僅國文卡片底部維持「去提問」與「查辭典」。

2. **修正「＋ 新增一筆」與國文撞色（`src/styles/tokens.css`、`src/styles/components.css`）**
   - 保留國文朱砂磚紅（`#B85346`），維持五科莫蘭迪色系統完整。
   - 將 `--accent-primary` 調整為 **深青瓷 `#245F66`**（hover `#1B4A50`、淺底 `#E6F2F3`，白字對比度 7.1:1 達 WCAG AAA），套用於「＋ 新增一筆」與主要送出按鈕，與國文磚紅一眼區分。

3. **表單照片預覽縮小與免捲動看見「移除照片」（`src/styles/components.css`、`src/ui/renderForm.js`）**
   - `.form-photo-preview-wrap` 改為精巧橫向並排卡片（左側縮圖 `max-height: 108px`，小螢幕 `max-height: 92px`，右側直接顯示壓縮資訊與「移除照片」按鈕）。
   - 保留原有 `data-testid`（`form-photo-preview-wrap`、`form-photo-preview`、`form-photo-remove-btn`）不改名，Stage 2 測試零修改通過。
   - `.content-textarea` `min-height` 調整為 `96px`，並在載入照片預覽時自動執行 `scrollIntoView({ block: 'nearest' })`，確保在三種裝置新增與編輯含圖表單時，無須手動往下捲即可看見並點擊「移除照片」。

4. **篩選面板響應式預設收合／展開（`index.html`、`src/ui/renderFilters.js`、`src/styles/components.css`）**
   - 統一使用 `(min-width: 960px)` 斷點：iPhone 13 與 iPad 直式預設收合，點「篩選」標題列切換按鈕才展開；iPad 橫式維持預設展開，亦可手動收合／展開。

5. **「備份與還原」於直式與手機移至紀錄列表下方（`index.html`、`src/styles/layout.css`）**
   - 以 CSS Grid 命名區域（`add`、`ask`、`feed`、`backup`）排版：iPhone 13 與 iPad 直式依序為「新增一筆 → 去提問（預設收合）→ 我的紀錄（篩選預設收合＋列表）→ 備份與還原」；iPad 橫式維持雙欄左側欄排列。

---

## 二、紅燈檢查紀錄（寫程式前）

依核准的 `docs/stage7_plan.md` 完成 16 題舊測試調整（含共用 helper `tests/e2e/helpers/filterBar.mjs`）與 Stage 7 新增測試（單元 3 題、WebKit 5 題 × 3 裝置 = 15 題）後，在修改任何應用程式碼前**完整執行全套 Stage 1～7 單元測試（39 題）與 WebKit E2E 測試（實際跑完 132 題，耗時 8 分 49 秒）**，回報並取得使用者回覆「OK」後才開始寫程式：

| Stage | 單元測試（通過 / 失敗） | WebKit E2E（通過 / 失敗） |
|---|---|---|
| Stage 1 | 5 通過 / 0 失敗 | 15 通過 / 0 失敗 |
| Stage 2 | 5 通過 / 0 失敗 | 21 通過 / 0 失敗 |
| Stage 3 | 6 通過 / 0 失敗 | 0 通過 / 18 失敗 |
| Stage 4 | 6 通過 / 0 失敗 | 15 通過 / 6 失敗 |
| Stage 5 | 3 通過 / 3 失敗 | 9 通過 / 12 失敗 |
| Stage 6 | 8 通過 / 0 失敗 | 18 通過 / 3 失敗 |
| **Stage 7（新）** | **0 通過 / 3 失敗** | **0 通過 / 15 失敗** |
| **合計** | **33 通過 / 6 失敗（共 39 題）** | **78 通過 / 54 失敗（實際跑完 132 題）** |

- 各裝置紅燈分布：`ipad-portrait-webkit` 26 通過 / 18 失敗、`ipad-landscape-webkit` 26 通過 / 18 失敗、`iphone-webkit` 26 通過 / 18 失敗（皆完全吻合計畫列出的 13 題修改舊測試＋5 題 Stage 7 新測試）。

---

## 三、交付前全套測試結果（Stage 1～7 全數綠燈）

開發中途先跑 Stage 7 測試快速驗證（單元 3 / 3 通過；WebKit 15 / 15 通過，耗時 23.9 秒）。交付前完整執行**全套 Stage 1～7 單元測試（39 題）與 WebKit E2E 測試（實際跑完 132 題，耗時 8 分 39 秒）**，寫程式期間未再修改任何測試檔與設定檔：

| Stage | 單元測試（通過 / 失敗） | WebKit E2E（通過 / 失敗） |
|---|---|---|
| Stage 1 | 5 通過 / 0 失敗 | 15 通過 / 0 失敗（5 題 × 3 裝置） |
| Stage 2 | 5 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 3 | 6 通過 / 0 失敗 | 18 通過 / 0 失敗（6 題 × 3 裝置） |
| Stage 4 | 6 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 5 | 6 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 6 | 8 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| **Stage 7（新）** | **3 通過 / 0 失敗** | **15 通過 / 0 失敗（5 題 × 3 裝置）** |
| **合計** | **39 通過 / 0 失敗（共 39 題）** | **132 通過 / 0 失敗（共 132 題）** |

---

## 四、變更檔案清單

### 新增檔案（5 個）
- `docs/stage7_plan.md`：Stage 7 實作計畫、逐題舊測試修改清單與新增測試清單
- `docs/stage7_report.md`：本階段驗收報告
- `tests/e2e/helpers/filterBar.mjs`：WebKit E2E 共用 `ensureFilterBarExpanded` helper
- `tests/unit/stage7.test.mjs`：Stage 7 單元測試（3 題）
- `tests/e2e/stage7.spec.mjs`：Stage 7 WebKit E2E 測試（5 題 × 3 裝置 = 15 題）

### 修改之應用程式檔案（7 個）
- `src/config/links.js`：清空自然 `askUrl`
- `src/styles/tokens.css`：將 `--accent-primary` 調整為深青瓷 `#245F66`
- `src/styles/layout.css`：以 CSS Grid 命名區域調整直式／手機單欄順序（備份移至列表下方）
- `src/styles/components.css`：照片預覽橫向精巧並排、文字框 `min-height: 96px`、篩選面板收合樣式與青瓷主鈕陰影
- `index.html`：更新 `.editorial-layout` 子區塊與 `.filter-bar` 收合切換結構
- `src/ui/renderFilters.js`：加入 `(min-width: 960px)` 響應式預設收合／展開互動
- `src/ui/renderForm.js`：載入照片預覽時自動捲動預覽區至可視範圍內

### 核准修改之舊測試檔案（5 個，僅修改計畫列出的 16 題）
- `tests/unit/stage5.test.mjs`（第 1、4、6 題）
- `tests/e2e/stage3.spec.mjs`（第 1～6 題）
- `tests/e2e/stage4.spec.mjs`（第 3、4 題）
- `tests/e2e/stage5.spec.mjs`（第 2、4、6、7 題）
- `tests/e2e/stage6.spec.mjs`（第 7 題）

---

## 五、驗收截圖（本機產出路徑）

- `screenshots/stage7/ipad-landscape-webkit-layout-order.png`
- `screenshots/stage7/ipad-landscape-webkit-color-distinction.png`
- `screenshots/stage7/ipad-landscape-webkit-form-photo-preview.png`
- `screenshots/stage7/ipad-portrait-webkit-layout-order.png`
- `screenshots/stage7/ipad-portrait-webkit-filter-collapsed.png`
- `screenshots/stage7/ipad-portrait-webkit-form-photo-preview.png`
- `screenshots/stage7/iphone-webkit-layout-order.png`
- `screenshots/stage7/iphone-webkit-filter-collapsed.png`
- `screenshots/stage7/iphone-webkit-form-photo-preview.png`
