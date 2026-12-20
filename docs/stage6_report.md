# Stage 6「備份與整合」驗收報告

- **日期**：2026-12-19
- **範疇**：本機匯出／還原備份（含 `_還原前` 安全備份）、7 天未備份溫和提醒、iPad / iPhone Safari「加入主畫面」全螢幕設定與圖示、Stage 1～6 全功能端對端整合

---

## 一、完成項目

1. **匯出備份（純本機單檔下載）**
   - 將 IndexedDB 內全部五科紀錄與照片（`Uint8Array` 轉分塊 Base64）打包成單一 JSON 檔於本機下載，不呼叫任何 API、不上傳至外部伺服器。
   - 檔名含本機當天日期：`錯題本備份_YYYY-MM-DD.json`（例如 `錯題本備份_2026-12-19.json`）。
   - 嚴格採用欄位白名單，排除任何個人識別欄位；匯出後於 `meta` store 記錄 `lastBackupAt` 並顯示匯出筆數與照片數。

2. **還原備份（先檢查格式、覆蓋前二次確認與自動 `_還原前` 安全備份）**
   - 選取檔案後先完整驗證 JSON 語法、`app`、`schemaVersion`、各欄位合法性、照片 MIME 與 Base64 以及 `photoId` 參照完整性；格式不對立即提示錯誤，**完全不動到現有資料**。
   - 若目前裝置已有現有資料，跳出覆蓋確認彈窗（顯示目前筆數與備份檔筆數），點「取消」保留原資料；點「確認覆蓋還原」後、**實際寫入前**，自動先下載一份目前資料的安全備份（`錯題本備份_YYYY-MM-DD_還原前.json`），再透過單一 IndexedDB `readwrite` 交易原子替換所有紀錄與照片。

3. **7 天未備份溫和提醒**
   - 有紀錄且距離上次備份超過 7 天（或從未備份且最早紀錄已超過 7 天）時，於頁面上方顯示溫和提醒橫幅。
   - 提供「先關閉」（當次隱藏）與「立即匯出備份」；完成匯出備份後提醒立即消失，重新整理頁面亦不再重現。

4. **iPad / iPhone Safari「加入主畫面」**
   - 新增 `manifest.webmanifest`（`short_name: "錯題本"`、`display: "standalone"`、米白底色 `#FAF6EE`）與三張不透明米白雜誌風 PNG 圖示（`icons/icon-180.png`、`icons/icon-192.png`、`icons/icon-512.png`）。
   - 於 `index.html` 加入 `apple-mobile-web-app-capable`、`apple-mobile-web-app-title`、`apple-mobile-web-app-status-bar-style`、`theme-color`、`manifest` 與 `apple-touch-icon` 標籤，並於 `src/styles/layout.css` 加入 `safe-area-inset` 全螢幕安全留白。

5. **全功能端對端整合測試**
   - 在 iPad 直式、iPad 橫式與 iPhone 13 WebKit 下一次完整走過：新增五科（含照片自動壓縮）→ 四維度篩選 → 切換「懂了」＋填寫「用自己的話講一次」→ 國文「去提問」與「查辭典」新分頁 → 匯出備份 → 清空本機 IndexedDB → 還原備份並重整，驗證五科紀錄、狀態、筆記與照片全數完整還原。

---

## 二、紅燈檢查紀錄（寫程式前）

在撰寫任何 Stage 6 應用程式碼前，已先行建立 `tests/unit/stage6.test.mjs`（8 題）與 `tests/e2e/stage6.spec.mjs`（7 題 × 3 種 WebKit 裝置 = 21 題），並**完整執行全套 Stage 1～6 單元測試（36 題）與 WebKit E2E 測試（實際跑完 117 題，耗時 12 分 34 秒）**，回報並取得使用者回覆「OK」後才開始寫程式：

| Stage | 單元測試（通過 / 失敗） | WebKit E2E（通過 / 失敗） |
|---|---|---|
| Stage 1 | 5 通過 / 0 失敗 | 15 通過 / 0 失敗（5 題 × 3 裝置） |
| Stage 2 | 5 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 3 | 6 通過 / 0 失敗 | 18 通過 / 0 失敗（6 題 × 3 裝置） |
| Stage 4 | 6 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 5 | 6 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| **Stage 6（新）** | **0 通過 / 8 失敗** | **0 通過 / 21 失敗（7 題 × 3 裝置）** |
| **合計** | **28 通過 / 8 失敗（共 36 題）** | **96 通過 / 21 失敗（實際跑完 117 題）** |

---

## 三、交付前全套測試結果（Stage 1～6 全數綠燈）

開發中途先跑 Stage 6 測試快速驗證（單元 8 / 8 通過；WebKit 21 / 21 通過，耗時 1 分 16 秒）。交付前完整執行**全套 Stage 1～6 單元測試（36 題）與 WebKit E2E 測試（實際跑完 117 題，耗時 9 分 12 秒）**，全程未修改任何既有測試檔、測試設定，亦未修改 Stage 6 測試內容：

| Stage | 單元測試（通過 / 失敗） | WebKit E2E（通過 / 失敗） |
|---|---|---|
| Stage 1 | 5 通過 / 0 失敗 | 15 通過 / 0 失敗（5 題 × 3 裝置） |
| Stage 2 | 5 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 3 | 6 通過 / 0 失敗 | 18 通過 / 0 失敗（6 題 × 3 裝置） |
| Stage 4 | 6 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| Stage 5 | 6 通過 / 0 失敗 | 21 通過 / 0 失敗（7 題 × 3 裝置） |
| **Stage 6（新）** | **8 通過 / 0 失敗** | **21 通過 / 0 失敗（7 題 × 3 裝置）** |
| **合計** | **36 通過 / 0 失敗（共 36 題）** | **117 通過 / 0 失敗（共 117 題）** |

> 涵蓋 WebKit 裝置：`ipad-portrait-webkit`（iPad gen 7 直式）、`ipad-landscape-webkit`（iPad gen 7 橫式）、`iphone-webkit`（iPhone 13）。

---

## 四、變更檔案清單

### 新增檔案（10 個）
- `src/data/backup.js`：備份檔名、照片 Base64 編解碼、序列化／驗證解析與 7 天未備份提醒純函式
- `src/ui/renderBackupPanel.js`：備份與還原面板、覆蓋確認彈窗（含 `_還原前` 安全備份）與 7 天提醒橫幅互動邏輯
- `manifest.webmanifest`：Web App Manifest（standalone 全螢幕、名稱與三尺寸圖示）
- `icons/icon-180.png`、`icons/icon-192.png`、`icons/icon-512.png`：米白雜誌風客製不透明 PNG 圖示
- `tests/unit/stage6.test.mjs`：Stage 6 單元測試（8 題）
- `tests/e2e/stage6.spec.mjs`：Stage 6 WebKit E2E 與全功能整合測試（7 題 × 3 裝置 = 21 題）
- `docs/stage6_plan.md`：Stage 6 實作計畫與測試清單
- `docs/stage6_report.md`：本階段驗收報告

### 修改檔案（5 個）
- `src/data/db.js`：新增 `getMeta`、`setMeta`、`replaceAllData`（單一交易原子替換）
- `index.html`：補齊 Safari 加入主畫面標籤、7 天提醒橫幅、側欄備份面板與覆蓋還原確認彈窗
- `src/app.js`：整合 `initBackupPanel`，串接匯出、還原前自動備份、還原刷新與 7 天提醒
- `src/styles/layout.css`：加入全螢幕安全區域（`safe-area-inset`）留白
- `src/styles/components.css`：新增備份面板、7 天提醒橫幅與回饋訊息樣式

---

## 五、建議由您使用真實 iPad / iPhone 實測的項目

1. **Safari 分享 →「加入主畫面」**：確認名稱顯示「錯題本」與米白雜誌風圖示，桌面邊角無黑框。
2. **主畫面全螢幕（Standalone）開啟**：確認無 Safari 網址列與工具列，且頂部狀態列／底部指示條不遮擋內容。
3. **iPadOS / iOS「檔案」App 實機匯出與選檔還原**：確認匯出可存至「檔案」App，覆蓋還原時能收到 `_還原前.json`，並可重新選取還原。
4. **獨立儲存空間持久化**：確認從主畫面 App 還原或新增紀錄後，完全關閉 App 重開資料仍在。
5. **外部連結跳轉切回**：從主畫面全螢幕模式點「去提問」／「查辭典」跳轉後可順暢切回。

---

## 六、驗收截圖（本機產出路徑）

- `screenshots/stage6/ipad-landscape-webkit-backup-reminder.png`
- `screenshots/stage6/ipad-landscape-webkit-restore-confirm.png`
- `screenshots/stage6/ipad-landscape-webkit-full-integration-restored.png`
- `screenshots/stage6/ipad-portrait-webkit-backup-reminder.png`
- `screenshots/stage6/ipad-portrait-webkit-restore-confirm.png`
- `screenshots/stage6/ipad-portrait-webkit-full-integration-restored.png`
- `screenshots/stage6/iphone-webkit-backup-reminder.png`
- `screenshots/stage6/iphone-webkit-restore-confirm.png`
- `screenshots/stage6/iphone-webkit-full-integration-restored.png`
