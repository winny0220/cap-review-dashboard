# Stage 6「備份與整合」實作計畫與測試清單

- **日期**：2026-12-19
- **狀態**：已核准（依新流程：建立測試 → 全套紅燈檢查並停下回報，等回覆「OK」才開始寫程式 → 實作與驗證 → 全套綠燈回歸並產出 `docs/stage6_report.md`）

---

## 一、範圍與設計重點

### 1. 匯出備份（純本機單檔下載）
- 將 IndexedDB 內的全部 `entries` 與 `photos` 打包為單一 JSON 檔下載（不呼叫任何 API、不上傳到任何地方）。
- 檔名含本機當天日期，格式：`錯題本備份_YYYY-MM-DD.json`（例如 `錯題本備份_2026-12-19.json`）。
- JSON 結構固定帶 `app: "cap-review-dashboard"`、`schemaVersion: 1`、`exportedAt`、`entries`、`photos`（照片以分塊 Base64 編碼存於 `dataBase64`，保留 `mimeType`、`width`、`height`、`sizeBytes`、`createdAt`）。
- 嚴格採用欄位白名單，不匯出也不匯入任何個人識別欄位。
- 匯出完成後於 IndexedDB 的 `meta` store 記錄 `lastBackupAt`，立即消除 7 天未備份提醒，並顯示匯出筆數與照片數回饋。

### 2. 還原備份（先驗證格式，覆蓋前二次確認）
- 選擇本機 `.json` 檔後先執行完整的格式與內容檢查：
  - 檢查 JSON 語法、`app`、`schemaVersion`、`entries`／`photos` 陣列結構。
  - 檢查每筆紀錄的必填欄位、合法科目／類型／來源／狀態、`photoId` 參照存在性，以及每張照片的圖片 `mimeType` 與有效 Base64 資料。
  - 格式不符時顯示明確錯誤訊息，**完全不動到現有資料**。
- 覆蓋保護：
  - 若目前本機已有任何紀錄或照片，先跳出「確認覆蓋還原」彈窗（顯示目前筆數與備份檔筆數），點「取消」完全保留原資料；點「確認覆蓋還原」後、**實際寫入覆蓋前**，先自動下載一份目前資料的安全備份（檔名加 `_還原前`，例如 `錯題本備份_2026-12-19_還原前.json`），接著才覆蓋寫入。
  - 若目前本機為空（0 筆），直接執行還原。
  - 還原寫入於 IndexedDB 單一 `readwrite` 交易中原子替換 `entries` 與 `photos`，避免中途錯誤留下半套資料。

### 3. 7 天未備份溫和提醒
- 判斷條件（純函式 `evaluateBackupReminder`）：
  - **沒有任何紀錄**時不提醒。
  - **有紀錄且曾備份過**：距離 `lastBackupAt` 達 7 天（含）以上才顯示提醒。
  - **有紀錄但從未備份過**：距離最早一筆紀錄的 `createdAt` 達 7 天（含）以上才顯示提醒（避免學生第一天剛用就被打擾）。
- 橫幅提供兩顆按鈕：「**立即匯出備份**」與「**先關閉**」（本次瀏覽關閉後先不再打擾）。
- 只要透過橫幅或側欄完成匯出備份，提醒立刻消失，重新整理頁面後亦不再顯示。

### 4. iPad / iPhone Safari「加入主畫面」
- 新增 `manifest.webmanifest`（`name`、`short_name: "錯題本"`、`display: "standalone"`、米白底色 `#FAF6EE` 與三種尺寸圖示）。
- 新增米白雜誌風客製不透明 PNG 圖示（避免 iOS 出現黑角）：`icons/icon-180.png`、`icons/icon-192.png`、`icons/icon-512.png`。
- 於 `index.html` `<head>` 補齊 iOS / iPadOS Safari 必要標籤：
  - `apple-mobile-web-app-capable="yes"`
  - `apple-mobile-web-app-status-bar-style="default"`
  - `apple-mobile-web-app-title="錯題本"`
  - `theme-color="#FAF6EE"`
  - `<link rel="manifest" href="./manifest.webmanifest" />`
  - `<link rel="apple-touch-icon" sizes="180x180" href="./icons/icon-180.png" />`
- 於 `src/styles/layout.css` 補強 `env(safe-area-inset-top)` 與 `env(safe-area-inset-bottom)`，確保全螢幕模式不與狀態列或底部 Home 指示條重疊。

### 5. 介面位置與安全性說明
- 於側欄 `.sidebar-column` 最下方（「去提問」面板下方）新增雜誌風「**備份與還原**」面板，提供「匯出備份」與「還原備份」按鈕（高度 ≥ 44px）。
- 不在日常介面放置「一鍵清空全部」按鈕以防學生誤刪；全功能整合測試中的「清空」步驟改以直接清除 IndexedDB 模擬清除瀏覽器資料或換新平板，再匯入備份檔驗證完整還原。

---

## 二、預計新增與修改的檔案

### 新增檔案（10 個）
1. `src/data/backup.js`：備份檔名、照片 Base64 編解碼、序列化／驗證解析與 7 天未備份提醒純函式。
2. `src/ui/renderBackupPanel.js`：備份與還原面板、覆蓋確認彈窗與 7 天提醒橫幅互動控制。
3. `manifest.webmanifest`：Web App Manifest 設定檔。
4. `icons/icon-180.png`、`icons/icon-192.png`、`icons/icon-512.png`：三尺寸客製 PNG 圖示。
5. `tests/unit/stage6.test.mjs`：Stage 6 單元測試（8 題）。
6. `tests/e2e/stage6.spec.mjs`：Stage 6 WebKit E2E 與全功能整合測試（7 題 × 3 裝置 = 21 題）。
7. `docs/stage6_plan.md`：本計畫檔案。
8. `docs/stage6_report.md`：驗收完成後建立之報告（含紅燈與全套綠燈數字）。

### 修改檔案（5 個）
1. `src/data/db.js`：新增 `getMeta`、`setMeta`、`replaceAllData`（單一交易原子替換 `entries` 與 `photos`）。
2. `index.html`：補上 Safari 加入主畫面 `<meta>`／`manifest`／`apple-touch-icon`、7 天提醒橫幅、側欄備份面板與覆蓋還原確認彈窗。
3. `src/app.js`：初始化 `initBackupPanel` 並串接匯出、還原與提醒刷新。
4. `src/styles/layout.css`：加入全螢幕安全區域（`safe-area-inset`）留白。
5. `src/styles/components.css`：新增備份面板、7 天提醒橫幅與狀態回饋樣式（三裝置無溢位、觸控高度 ≥ 44px）。

---

## 三、Stage 6 測試清單

### A. 單元測試：`tests/unit/stage6.test.mjs`（共 **8 題**）
1. **`buildBackupFilename` 日期檔名與 `_還原前` 後綴格式**：驗證預設產出 `錯題本備份_YYYY-MM-DD.json`（個位數月／日補零），以及傳入 `suffix: '_還原前'` 產出 `錯題本備份_YYYY-MM-DD_還原前.json`。
2. **`uint8ArrayToBase64`／`base64ToUint8Array` 無損編解碼**：涵蓋空資料、一般位元組與大尺寸照片位元組（> 100KB 分塊處理）皆 100% 精準還原。
3. **`serializeBackupPayload` 打包與隱私白名單**：驗證輸出含 `app`、`schemaVersion: 1`、`exportedAt`、五科 `entries` 與含 `dataBase64` 的 `photos`，並自動排除姓名／學校等額外欄位。
4. **`parseAndValidateBackup` 合法備份完整還原**：驗證五科、類型、來源、狀態（含 `understood`）、`ownWords` 與照片 `bytes`／`mimeType`／寬高皆無損還原。
5. **`parseAndValidateBackup` 壞檔防呆**：涵蓋毀損 JSON、錯誤 `app`／`schemaVersion`、缺陣列欄位、非法科目／類型／來源／狀態、空白內容、孤兒 `photoId`（指向不存在照片）、壞掉 Base64 與非圖片 `mimeType`，皆回傳 `{ valid: false, error }`。
6. **`evaluateBackupReminder` 不提醒情境**：無紀錄、7 天內有備份、從未備份但最早紀錄未滿 7 天、當次手動關閉後，皆回傳 `shouldRemind: false`。
7. **`evaluateBackupReminder` 提醒與備份消除情境**：曾備份但已超過 7 天，或從未備份且最早紀錄超過 7 天，皆回傳 `shouldRemind: true`；更新 `lastBackupAt` 為當下後立即變為 `false`。
8. **加入主畫面 Manifest 與 PNG 圖示完整性**：驗證 `manifest.webmanifest` 為合法 JSON、`display === 'standalone'`、具備名稱與短名，且宣告的三張 PNG 圖示（180 / 192 / 512）皆實際存在並具合法 PNG 檔頭與對應像素尺寸。

### B. WebKit E2E 與整合測試：`tests/e2e/stage6.spec.mjs`（**7 題 × 3 種 WebKit 裝置 = 21 題**）
> 涵蓋裝置：`ipad-portrait-webkit`（iPad 直式）、`ipad-landscape-webkit`（iPad 橫式）、`iphone-webkit`（iPhone 13）。

1. **匯出備份（檔名含日期、單檔含紀錄與照片、無外傳請求）**：建立五科紀錄（含照片）後點「匯出備份」，驗證下載檔名符合 `錯題本備份_YYYY-MM-DD.json`、內容含五科紀錄與照片 Base64、未發出任何外部上傳請求，並檢查按鈕高度 ≥ 44px 與無水平溢位。
2. **還原備份格式檢查（壞檔提示且不動既有資料）**：先存 2 筆資料，分別選擇毀損 JSON 與錯誤結構 JSON，驗證顯示格式錯誤提示、不彈覆蓋視窗，重整後原 2 筆資料完整無損。
3. **覆蓋還原二次確認（取消保留／確認覆蓋）**：本機已有資料時選擇合法備份檔，驗證跳出覆蓋確認彈窗；點「取消」原資料保留；再點「確認覆蓋還原」後切換為備份資料與照片，重整後保留（留存截圖）。
4. **覆蓋還原前自動下載「`_還原前`」安全備份**：本機已有舊資料時選擇新備份檔並點「確認覆蓋還原」，驗證在寫入覆蓋前自動觸發下載 `錯題本備份_YYYY-MM-DD_還原前.json`，且該下載檔內容完整保存覆蓋前的舊資料（非新資料），畫面則成功切換為新備份內容。
5. **7 天未備份溫和提醒（顯示、可關閉、備份後消失）**：寫入超過 7 天前的紀錄與上次備份時間並重整，驗證顯示溫和提醒橫幅（留存截圖）；點「先關閉」立即隱藏；重整再現後點匯出備份，提醒立刻消失且重整後不再出現。
6. **Safari「加入主畫面」標籤、Manifest 與圖示載入驗證**：檢查 `<head>` 具備完整 iOS Safari 全螢幕與圖示標籤，透過瀏覽器請求 `manifest.webmanifest` 與三張 PNG 圖示均回傳 HTTP `200`，且驗證圖示實際寬高為 `180×180`、`192×192`、`512×512`。
7. **全功能端對端整合測試（Stage 1～6 一次走完）**：空白啟動 → 新增五科（含國文與自然拍照／選圖壓縮）→ 四維度篩選驗證並重設 → 國文切「懂了」並寫「用自己的話講一次」→ 國文「去提問」與「查辭典」新分頁驗證 → 匯出備份檔 → 清空本機 IndexedDB 並重整確認歸零 → 還原該備份檔並重整，驗證 5 筆五科紀錄、狀態、筆記與照片（`naturalWidth > 0`）全數完整（留存截圖）。

---

## 四、需由您使用真實 iPad / iPhone 實測的項目

以下系統層級行為無法由桌面端 Playwright WebKit 模擬，需請您在實機 Safari 確認：

1. **Safari「分享 → 加入主畫面」系統流程**：確認加入主畫面彈窗顯示名稱為「錯題本」與客製米白圖示，且桌面圖示邊角正常無黑框。
2. **主畫面啟動全螢幕（Standalone）外觀**：從主畫面點開時隱藏 Safari 網址列與下方工具列、呈現 App 全螢幕體驗，且 iPhone 動態島／瀏海與底部指示條不遮擋內容。
3. **iPadOS / iOS「檔案」App 實機匯出與選檔還原**：在實機 Safari 與主畫面 Standalone 模式下，驗證「匯出備份」可順利存進「檔案」App，並可從「檔案」App 選回該 `.json` 檔完成還原。
4. **主畫面 App 與 Safari 獨立儲存空間**：確認從主畫面打開後新增或還原的資料，滑掉關閉 App 重開後仍完整存在（iOS 規定 Safari 分頁與主畫面 App 的 IndexedDB 彼此獨立）。
5. **實機外部連結跳轉體驗**：從主畫面全螢幕模式點「去提問」／「查辭典」跳轉 NotebookLM 或教育部辭典後，確認可順暢切回錯題本。

---

## 五、建議（經確認不納入本階段）

- **建議 A（離線快取 Service Worker）**：已確認先不加入。
