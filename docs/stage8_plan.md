# Stage 8「部署到 GitHub Pages」實作計畫（純靜態無 Vite・選項 B 去識別化版）

- **日期**：2026-12-20
- **狀態**：待最終確認（目前**尚未複製備份，也尚未修改任何程式碼、設定檔、`.gitignore` 或測試檔**；您回 OK 後依序執行：完整複製原專案備份 `_backup_1220` → 修改核准測試 → 全套紅燈檢查確認紅燈數與清單完全一致 → 實作 Stage 8 → 全套綠燈（單元 39/39、WebKit 132/132）→ 寫 `docs/stage8_report.md` → 建立全新單一乾淨起始 commit 並列出 `git log` 作者／信箱與 `git ls-files` 供您確認 → 再由您執行只推 `main` 的推送步驟）

---

## 一、已拍板之決策摘要

1. **取消 Vite，維持純靜態 HTML／ES Modules**：
   - 不安裝 `vite`、不加 `build` 指令、不新增 `vite.config.mjs`。
   - 原本 `./` 相對路徑同時相容本機與 GitHub Pages 子路徑（`/cap-review-dashboard/`），`manifest.webmanifest` 的 `start_url`、`scope` 與 `icons` 皆維持 `./` 相對路徑。
2. **名稱調整**：
   - `<title>` 與 `manifest.webmanifest` 的 `name`：**「國三生複習儀表板」**
   - `manifest.webmanifest` 的 `short_name` 與 `<meta name="apple-mobile-web-app-title">`：**「複習儀表板」**
   - 頁內主標 `<h1 class="masthead-title">`：維持 **「提問與錯題本」**。
3. **選項 B（徹底去識別化）與備份**：
   - 動手前先把整個原專案資料夾完整複製為本機備份（加 `_backup_1220` 後綴），保留原 repo 的 7 個 commit 原封不動。
   - 將原專案代號與 IndexedDB 資料庫名稱全部改為 `cap-review-dashboard` 與 `cap-review-dashboard-db`。
   - `docs/` 現有全部文件（`stage5_report.md`、`stage6_plan.md`、`stage6_report.md`、`stage7_plan.md`、`stage7_report.md`）連同 `stage8_plan.md`、`stage8_report.md` 皆保留進新的乾淨起始 commit。
4. **Git 作者與推送紀律**：
   - 作者名維持 `HUANG, SHIU LING`，email 沿用目前本機 `git log` 內的 GitHub noreply 信箱。
   - 建立乾淨起始 commit 後，**推送前先列出完整 `git log`（含作者與 email）及 `git ls-files` 給您確認**。
   - 推送時**只推 `main`（`git push -u origin main`），絕不使用 `--all`**。
   - 國文 NotebookLM 網址保留於 `src/config/links.js`（由您確認僅分享給指定帳號）。

---

## 二、公開前隱私檢查結果總表（已掃描 48 個已 commit 檔案＋全部 7 筆原歷史）

| 檢查項目 | 已 commit 檔案結果 | 原 7 筆 Git 歷史 | 選項 B 處理後目標 |
|---|---|---|---|
| 孩子的中文名字 | 0 筆 | 0 筆 | **0 筆** |
| 原專案拼音代號 | 23 處 | 全部 7 筆皆含 | **0 筆**（改為 `cap-review-dashboard` 並以全新乾淨起始 commit 公開） |
| 個人 Email | 0 筆 | 僅 GitHub noreply 信箱 | **0 筆私人信箱**（沿用目前 GitHub noreply 信箱，推送前列 `git log` 供確認） |
| 真實照片 | 0 張 | 0 張 | **0 張**（追蹤之 5 張圖全為程式合成圖示與幾何假圖） |
| `審查紀錄/` | 0 筆（未追蹤） | 0 筆 | 加入 `.gitignore` 徹底排除（本機 53 檔絕不進 Git） |
| 測試截圖 `screenshots/` | 已在 `.gitignore` | 0 筆 | 全由自動化測試假題目與程式幾何假圖產出，續留 `.gitignore` |
| 金鑰／Token／`.env` | 0 筆 | 0 筆 | **0 筆**，並於 `.gitignore` 補上 `.env`、`.env.*` |

---

## 三、Stage 8 技術實作內容

### 1. 標題與加入主畫面名稱（維持 `./` 相對路徑）
- `index.html`：
  - `<title>` → `國三生複習儀表板`
  - `<meta name="apple-mobile-web-app-title" content="複習儀表板" />`
  - `<h1 class="masthead-title">提問與錯題本</h1>`（維持不動）
  - `<link rel="manifest" href="./manifest.webmanifest" />` 與圖示 `./icons/icon-*.png`（維持 `./` 相對路徑）
- `manifest.webmanifest`：
  - `"name"`: `"國三生複習儀表板"`
  - `"short_name"`: `"複習儀表板"`
  - `"start_url"`: `"./"`（維持不動）
  - `"scope"`: `"./"`（維持不動）
  - `"icons"[].src`: `"./icons/icon-180.png"`、`"./icons/icon-192.png"`、`"./icons/icon-512.png"`（維持不動）

### 2. 去識別化檔案修改
- `package.json`（L2）與 `package-lock.json`（L2、L8）：`name` 改為 `"cap-review-dashboard"`（**不安裝 vite、不加 build 指令**）
- `src/data/db.js`（L1）：`DB_NAME` 改為 `'cap-review-dashboard-db'`
- `src/data/backup.js`（L3）：`BACKUP_APP_ID` 改為 `'cap-review-dashboard'`
- `docs/stage6_plan.md`（L13）：備份 JSON 範例之 `app` 識別碼更新為 `"cap-review-dashboard"`

### 3. `.gitignore` 補齊
- 既有：`node_modules/`、`test-results/`、`playwright-report/`、`screenshots/`、`.DS_Store`、`Thumbs.db`
- 新增排除：`審查紀錄/`、`_site/`、`.env`、`.env.*`

### 4. GitHub Actions 自動測試與部署（`.github/workflows/deploy.yml`）
- 觸發：`push` 至 `main` 分支，以及手動 `workflow_dispatch`。
- 權限：`contents: read`、`pages: write`、`id-token: write`；設定 `concurrency` 群組 `pages`（`cancel-in-progress: false`）。
- 流程步驟：
  1. `actions/checkout@v4`
  2. `actions/setup-node@v4`（Node 22、`cache: 'npm'`）
  3. `npm ci`
  4. `npm run test:unit`
  5. 複製部署所需靜態檔到 `_site/`：`index.html`、`manifest.webmanifest`、`icons/`、`src/`（不把 `tests/`、`docs/`、`scripts/` 發佈到公開靜態站台）
  6. `actions/configure-pages@v5`
  7. `actions/upload-pages-artifact@v3`（`path: _site`）
  8. `actions/deploy-pages@v4`（`environment: github-pages`）

---

## 四、需修改之舊測試逐行清單與重算後紅燈預期

維持全套測試總題數 **單元 39 / 39、WebKit 132 / 132** 不增減。

### A. 單元測試修改清單（1 個檔案）

| 檔案 | 題次與行號 | 修改內容 | 紅燈階段預期結果 |
|---|---|---|---|
| `tests/unit/stage6.test.mjs` | **第 3 題（L112）** | 補驗證 `assert.equal(BACKUP_APP_ID, 'cap-review-dashboard')` | **失敗（紅燈 1 題）** |
| `tests/unit/stage6.test.mjs` | **第 5 題（L198、L199、L200、L203、L212、L221、L238、L244）** | 8 處無效測資的 `app` 欄位改為 `'cap-review-dashboard'` | 維持通過（因全為無效測資預期 `valid === false`；實作後可確保各毀損原因仍被正確測到） |
| `tests/unit/stage6.test.mjs` | **第 8 題（L353–354）** | 只檢查名稱：改為斷言 `manifest.name === '國三生複習儀表板'` 與 `manifest.short_name === '複習儀表板'`（維持既有 `./` 相對路徑與圖示尺寸檢查，不檢查子路徑） | **失敗（紅燈 1 題）** |

- **單元測試重算後預期紅燈**：**37 通過 / 2 失敗（共 39 題）**（Stage 6 單元第 3、8 題紅燈，其餘 37 題通過）。

### B. WebKit E2E 測試修改清單（6 個檔案）

| 檔案 | 修改行號與內容 | 呼叫到該處的題目（每題 × 3 裝置） | 紅燈階段預期（過 / 敗） |
|---|---|---|---|
| `tests/e2e/stage1.spec.mjs` | （無修改） | 無 | **15 通過 / 0 失敗** |
| `tests/e2e/stage2.spec.mjs` | **L74**（`getStoredPhotoCount`）：DB 名改 `'cap-review-dashboard-db'` | 第 2、3、4、6 題（4 題 × 3 裝置 = 12 題） | **9 通過 / 12 失敗** |
| `tests/e2e/stage3.spec.mjs` | **L70**（`seedEntriesToDb`）：DB 名改 `'cap-review-dashboard-db'` | 第 2、3、4、5 題（4 題 × 3 裝置 = 12 題） | **6 通過 / 12 失敗** |
| `tests/e2e/stage4.spec.mjs` | **L54**（`seedEntries`）：DB 名改 `'cap-review-dashboard-db'` | 第 1、2、3、4、5、6 題（6 題 × 3 裝置 = 18 題） | **3 通過 / 18 失敗** |
| `tests/e2e/stage5.spec.mjs` | **L85**（`seedEntries`）：DB 名改 `'cap-review-dashboard-db'` | 第 7 題（1 題 × 3 裝置 = 3 題） | **18 通過 / 3 失敗** |
| `tests/e2e/stage6.spec.mjs` | **L83**（`seedDatabase`）、**L124**（`clearDatabase`）：DB 名改 `'cap-review-dashboard-db'`；<br>**L209**（第 1 題）：`backupData.app` 改 `'cap-review-dashboard'`；<br>**L419**（第 4 題）：`safetyPayload.app` 改 `'cap-review-dashboard'`；<br>**L484–535**（第 6 題）：只改名稱檢查——驗證 `<title>` 為 `'國三生複習儀表板'`、`apple-mobile-web-app-title` 為 `'複習儀表板'`、`manifest.name` 為 `'國三生複習儀表板'`、`manifest.short_name` 為 `'複習儀表板'`（不檢查子路徑） | 第 1、2、3、4、5、6、7 題（7 題 × 3 裝置 = 21 題） | **0 通過 / 21 失敗** |
| `tests/e2e/stage7.spec.mjs` | **L52**（`seedEntries`）：DB 名改 `'cap-review-dashboard-db'` | 第 1、2、5 題（3 題 × 3 裝置 = 9 題） | **6 通過 / 9 失敗** |

- **WebKit E2E 重算後預期紅燈**：**57 通過 / 75 失敗（共 132 題；`ipad-portrait-webkit`、`ipad-landscape-webkit`、`iphone-webkit` 各為 19 通過 / 25 失敗）**。

---

## 五、GitHub 建立 Repo 與推送步驟（由您親自操作）

1. **推送前最終檢查（由我產出給您確認）**：
   - 建立全新單一乾淨起始 commit（`main` 分支）後，列出完整 `git log --format="%h %an <%ae> %s"` 與 `git ls-files`，並再次執行全專案關鍵字掃描確認 0 筆敏感字串，等您確認後再進行推送。
2. **在 GitHub 建立公開 Repository**：
   - 開啟 https://github.com/new
   - Repository name：`cap-review-dashboard`
   - Visibility：**Public**
   - **不要**勾選 README／.gitignore／License → 點 **Create repository**。
3. **啟用 GitHub Pages（GitHub Actions）**：
   - 進入 repo 的 **Settings → Pages → Build and deployment → Source**，選擇 **GitHub Actions**。
4. **從本機只推送 `main`（絕不使用 `--all`）**：
   ```powershell
   git remote add origin https://github.com/<您的帳號>/cap-review-dashboard.git
   git push -u origin main
   ```
5. **查看部署狀態**：
   - 到 **Actions** 分頁確認 `Deploy to GitHub Pages` 工作流程綠勾通過，即可透過 `https://<您的帳號>.github.io/cap-review-dashboard/` 開啟網站。

---

## 六、iPad Safari 實機驗收清單

1. 用 iPad Safari 開啟正式 HTTPS 網址：`https://<您的帳號>.github.io/cap-review-dashboard/`。
2. 確認分頁標題顯示 **「國三生複習儀表板」**，頁內大標維持 **「提問與錯題本」**，直橫式操作皆順手。
3. 點 Safari「分享」→「加入主畫面」，確認預設名稱為 **「複習儀表板」**、圖示顯示正常 → 點「新增」。
4. 從主畫面點開 **「複習儀表板」** App（全螢幕獨立模式），新增一題錯題並儲存。
5. 由多工切換徹底滑掉關閉 App 後重新開啟，確認剛新增的錯題資料依然存在。
