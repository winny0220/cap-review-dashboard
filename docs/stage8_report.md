# Stage 8「部署到 GitHub Pages」驗收報告

- **日期**：2026-12-20
- **範疇**：原專案完整備份（`_backup_1220`）、徹底去識別化（選項 B）、更新網頁標題與加入主畫面名稱（維持純靜態 `./` 相對路徑，不導入 Vite）、補齊 `.gitignore`、建立 GitHub Actions 自動測試與部署流程、重建單一乾淨起始 commit

---

## 一、完成項目

1. **原專案完整備份（不動原歷史）**
   - 動手前已將整個原專案資料夾完整複製為本機備份（加 `_backup_1220` 後綴），完整保留原始 7 筆 commit（Stage 1～7）不動。

2. **網頁標題與加入主畫面名稱更新（純靜態 `./` 相對路徑，無 Vite）**
   - `index.html`：`<title>` 更新為 **「國三生複習儀表板」**；`<meta name="apple-mobile-web-app-title">` 更新為 **「複習儀表板」**；頁內主標 `<h1 class="masthead-title">` 維持 **「提問與錯題本」**；manifest 與圖示維持 `./` 相對路徑。
   - `manifest.webmanifest`：`name` 更新為 **「國三生複習儀表板」**、`short_name` 更新為 **「複習儀表板」**；`start_url`、`scope`、`icons` 皆維持 `./` 相對路徑。

3. **徹底去識別化（選項 B）與 `.gitignore` 防護**
   - 將套件名稱（`package.json`、`package-lock.json`）、IndexedDB 資料庫名稱（`src/data/db.js`：`cap-review-dashboard-db`）、備份識別碼（`src/data/backup.js`：`cap-review-dashboard`）、既有文件（`docs/stage6_plan.md`）與核准之舊測試檔中所有原專案拼音代號改為 `cap-review-dashboard`／`cap-review-dashboard-db`。
   - `.gitignore` 補上 `審查紀錄/`、`_site/`、`.env`、`.env.*`（連同既有的 `node_modules/`、`test-results/`、`playwright-report/`、`screenshots/`、`.DS_Store`、`Thumbs.db`）。
   - 完整保留 `docs/` 既有文件（`stage5_report.md`、`stage6_plan.md`、`stage6_report.md`、`stage7_plan.md`、`stage7_report.md`）以及 `stage8_plan.md`、`stage8_report.md`。

4. **GitHub Actions 自動測試與部署（`.github/workflows/deploy.yml`）**
   - 觸發條件：`push` 至 `main` 與手動 `workflow_dispatch`。
   - 流程：`actions/checkout@v4` → `actions/setup-node@v4`（Node 22）→ `npm ci` → `npm run test:unit` → 複製 `index.html`、`manifest.webmanifest`、`icons/`、`src/` 至 `_site/` → `actions/configure-pages@v5` → `actions/upload-pages-artifact@v3`（`_site`）→ `actions/deploy-pages@v4`。

---

## 二、公開前最終隱私掃描結果（乾淨起始 commit 建立前）

| 檢查項目 | 掃描結果（全追蹤檔案＋新 commit 歷史） | 狀態 |
|---|---|---|
| 孩子的中文名字 | **0 筆** | 通過 |
| 原專案拼音代號 | **0 筆** | 通過 |
| 個人私人 Email | **0 筆**（Git commit 沿用原 GitHub noreply 信箱） | 通過 |
| 真實照片 | **0 張**（追蹤之 5 張圖片全為程式合成 App 圖示與幾何假圖） | 通過 |
| 測試截圖 `screenshots/` | 已被 `.gitignore` 排除（從未進 Git），且內容全為假資料與程式假圖 | 通過 |
| `審查紀錄/` | 已加入 `.gitignore` 排除（0 筆進 Git） | 通過 |
| 金鑰／Token／`.env` | **0 筆**（`.env`、`.env.*` 已加入 `.gitignore`） | 通過 |

---

## 三、紅燈檢查紀錄（修改核准測試後、改程式碼前）

依核准的 `docs/stage8_plan.md` 修改舊測試後、改任何程式碼前，完整執行 39 題單元測試與 132 題 WebKit E2E 測試，紅燈數與清單 **100% 吻合**：

| Stage | 單元測試（通過 / 失敗） | WebKit E2E（通過 / 失敗） |
|---|---|---|
| Stage 1 | 5 通過 / 0 失敗 | 15 通過 / 0 失敗 |
| Stage 2 | 5 通過 / 0 失敗 | 9 通過 / 12 失敗 |
| Stage 3 | 6 通過 / 0 失敗 | 6 通過 / 12 失敗 |
| Stage 4 | 6 通過 / 0 失敗 | 3 通過 / 18 失敗 |
| Stage 5 | 6 通過 / 0 失敗 | 18 通過 / 3 失敗 |
| Stage 6 | 6 通過 / 2 失敗（第 3、8 題） | 0 通過 / 21 失敗 |
| Stage 7 | 3 通過 / 0 失敗 | 6 通過 / 9 失敗 |
| **合計** | **37 通過 / 2 失敗（共 39 題）** | **57 通過 / 75 失敗（共 132 題）** |

- 各裝置紅燈分布：`ipad-portrait-webkit`、`ipad-landscape-webkit`、`iphone-webkit` 各為 **19 通過 / 25 失敗**。

---

## 四、交付前全套測試結果（全數綠燈，未再修改任何測試檔）

完成 Stage 8 實作後，完整執行 `npm run test:unit`（39 題）與 `npm run test:e2e`（132 題，耗時 8 分 5 秒），全數通過：

| Stage | 單元測試（通過 / 失敗） | WebKit E2E（通過 / 失敗） |
|---|---|---|
| Stage 1 | 5 通過 / 0 失敗 | 15 通過 / 0 失敗（5 題 × 3 裝置） |
| Stage 2 | 5 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 3 | 6 通過 / 0 失敗 | 18 通過 / 0 失敗（6 題 × 3 裝置） |
| Stage 4 | 6 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 5 | 6 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 6 | 8 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 7 | 3 通過 / 0 失敗 | 15 通過 / 0 失敗（5 題 × 3 裝置） |
| **合計** | **39 通過 / 0 失敗（共 39 題）** | **132 通過 / 0 失敗（共 132 題）** |

---

## 五、變更檔案清單

### 新增檔案（3 個）
- `docs/stage8_plan.md`：Stage 8 實作計畫、隱私檢查結果與測試修改清單
- `docs/stage8_report.md`：本階段驗收報告
- `.github/workflows/deploy.yml`：GitHub Actions 自動跑單元測試與部署 `_site` 至 GitHub Pages

### 修改之專案與設定檔案（8 個）
- `.gitignore`：加入 `審查紀錄/`、`_site/`、`.env`、`.env.*`
- `index.html`：更新 `<title>` 為「國三生複習儀表板」、`apple-mobile-web-app-title` 為「複習儀表板」（`<h1>` 維持「提問與錯題本」）
- `manifest.webmanifest`：更新 `name` 為「國三生複習儀表板」、`short_name` 為「複習儀表板」（維持 `./` 相對路徑）
- `package.json`、`package-lock.json`：專案名稱更新為 `cap-review-dashboard`
- `src/data/db.js`：IndexedDB 資料庫名稱更新為 `cap-review-dashboard-db`
- `src/data/backup.js`：備份識別碼 `BACKUP_APP_ID` 更新為 `cap-review-dashboard`
- `docs/stage6_plan.md`：同步更新第 13 行備份 JSON 範例之 `app` 識別碼

### 核准修改之舊測試檔案（7 個）
- `tests/unit/stage6.test.mjs`（第 3 題 L112、第 5 題 L198～L244、第 8 題 L353～L354）
- `tests/e2e/stage2.spec.mjs`（L74）
- `tests/e2e/stage3.spec.mjs`（L70）
- `tests/e2e/stage4.spec.mjs`（L54）
- `tests/e2e/stage5.spec.mjs`（L85）
- `tests/e2e/stage6.spec.mjs`（L83、L124、L209、L419、第 6 題 L484～L535）
- `tests/e2e/stage7.spec.mjs`（L52）
