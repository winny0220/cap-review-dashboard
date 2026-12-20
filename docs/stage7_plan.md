# Stage 7「細修」實作計畫與測試清單

- **日期**：2026-12-19
- **狀態**：已核准（依新流程：補充細項 → 修改核准之 16 題舊測試並建立 Stage 7 新測試 → 全套紅燈檢查後停下來回報各 Stage 與各裝置失敗明細，等回覆「OK」才寫程式 → 實作並跑全套綠燈 → 產出 `docs/stage7_report.md` → 停下來等驗收後再 commit）

---

## 一、五項細修設計說明

### 1. 自然改為「準備中」
- 清空 `src/config/links.js` 中 `SUBJECT_LINKS.science.askUrl`（改為 `''`）。
- 國文維持「去提問」（NotebookLM）與「查辭典」（教育部《國語辭典簡編本》）。
- 由於「去提問」面板（`src/ui/renderAskPanel.js`）與卡片動作列（`src/ui/renderList.js`）皆直接讀取 `src/config/links.js`，清空後自然會自動在面板顯示停用「準備中」按鈕，且自然卡片底部不再顯示「去提問」。

### 2. 「＋ 新增一筆」與國文標籤撞色修正（配色提案）
目前兩者皆為磚紅色（`--accent-primary: #B4533C` 與 `--subject-chinese: #B85346`），容易混淆。

- **建議方案（保留國文磚紅，調整主要動作按鈕色）**：
  - **國文科目色維持不動**：`--subject-chinese: #B85346`（朱砂磚紅）、底色 `#F8EBE9`，保持五科莫蘭迪色系統完整（國文磚紅、英文藍 `#3D5A80`、數學琥珀 `#B87D22`、自然草綠 `#4A7856`、社會煙燻紫 `#7A5C7A`）。
  - **主要動作按鈕改為「深青瓷（Editorial Deep Teal）」**：
    - `--accent-primary: #245F66`（hover：`#1B4A50`，淺底：`#E6F2F3`）
    - 套用於「＋ 新增一筆」與各表單主要送出按鈕（`.btn-primary`）。
  - **選色理由**：
    1. 深青瓷（冷調青綠）與國文磚紅（暖調紅棕）為互補色系，在頁面上視覺區隔極高、一眼就能分辨。
    2. 不與英文灰藍（`#3D5A80`）、自然草綠（`#4A7856`）或篩選「全部」炭黑色（`#3D3530`）撞色。
    3. 深青瓷配白字 `#FFFDF9` 對比度達 **7.1:1**（符合 WCAG AAA），搭配米白紙張底色 `#FAF6EE` 沉穩柔和、延續雜誌感。

### 3. 新增／編輯表單照片預覽高度限制（「移除照片」免捲動可見）
- 目前 `.form-photo-preview` 高度達 `240px`，且「移除照片」放在圖片下方，造成選完圖後需往下捲才看得到按鈕。
- **調整做法**：
  - 將 `.form-photo-preview-wrap` 改為**精巧橫向並排卡片**：左側顯示壓縮預覽圖（`max-height: 108px`、`max-width: 144px`，小螢幕 `max-height: 92px`、`max-width: 120px`），右側直接並排顯示圖片資訊（尺寸／容量）與「移除照片」按鈕（高度 ≥ 44px）。
  - **保留所有既有 `data-testid` 不改名**：`form-photo-preview-wrap`、`form-photo-preview`、`form-photo-remove-btn` 一律維持原名，Stage 2 測試不修改。
  - 適度精簡表單垂直留白（`.content-textarea` `min-height` 由 `132px` 調整為 `96px`，已獲核准；欄位間距微調），讓 iPad 直式與橫式開啟含圖表單時幾乎不需捲動即可看見完整預覽與「移除照片」。
  - 於 `src/ui/renderForm.js` 顯示照片預覽後呼叫 `previewWrap.scrollIntoView({ block: 'nearest' })`，確保在高度較短的 iPhone 13 上選圖或貼圖完成後，「移除照片」按鈕立刻落於可視區域內，不需手動往下捲。

### 4. iPhone 13 與 iPad 直式：篩選面板預設收合，點了才展開；iPad 橫式維持展開
- 比照 Stage 5「去提問」面板做法，統一使用 `(min-width: 960px)` 響應式斷點：
  - **iPad 橫式（`>= 960px`）**：預設展開（`aria-expanded="true"`），亦可手動點按鈕收合／展開。
  - **iPad 直式（`810px`）與 iPhone 13（`390px`）**：預設收合（`aria-expanded="false"`），點標題列切換按鈕（`data-testid="filter-bar-toggle-btn"`，高度 ≥ 44px）才展開四維度篩選選項；標題列右側標示「展開／收合」，若有啟用篩選時亦保留「重設篩選」快捷入口。

### 5. iPhone 13 與 iPad 直式：「備份與還原」面板移至紀錄列表下方
- 將 `<main class="editorial-layout">` 改為 CSS Grid 命名區域（`add`、`ask`、`feed`、`backup`），不需用 JS 搬動 DOM：
  - **iPhone 13 與 iPad 直式（`< 960px` 單欄順序）**：
    1. `add`（記下一道卡住的題目 ＋「＋ 新增一筆」）
    2. `ask`（「去提問 · NotebookLM」，預設收合為精巧單列）
    3. `feed`（「我的紀錄」＋ 預設收合的「篩選」＋ 紀錄列表）
    4. `backup`（「備份與還原」移至紀錄列表最下方）
  - **iPad 橫式（`>= 960px` 雙欄配置）**：維持原本左側欄依序顯示 `add` → `ask` → `backup`，右側欄顯示 `feed`。

---

## 二、預計新增與修改的檔案

### 新增檔案（5 個）
1. `docs/stage7_plan.md`：本計畫檔案。
2. `docs/stage7_report.md`：驗收報告（實作與全套綠燈後建立）。
3. `tests/e2e/helpers/filterBar.mjs`：WebKit E2E 共用 helper（`ensureFilterBarExpanded`）。
4. `tests/unit/stage7.test.mjs`：Stage 7 單元測試（**3 題**）。
5. `tests/e2e/stage7.spec.mjs`：Stage 7 WebKit E2E 測試（**5 題 × 3 裝置 = 15 題**）。

### 共用 Helper：`tests/e2e/helpers/filterBar.mjs` 完整程式碼
```js
import { expect } from '@playwright/test';

/**
 * 確保篩選面板處於展開狀態：
 * - 面板已展開（aria-expanded="true"，例如 iPad 橫式）時不點擊，絕不誤收合。
 * - 僅在面板收合（aria-expanded !== "true"，例如 iPad 直式與 iPhone 13）時點擊展開。
 */
export async function ensureFilterBarExpanded(page) {
  const toggleBtn = page.getByTestId('filter-bar-toggle-btn');
  await expect(toggleBtn).toBeVisible();
  const expanded = await toggleBtn.getAttribute('aria-expanded');
  if (expanded !== 'true') {
    await toggleBtn.click();
  }
  await expect(page.getByTestId('filter-bar-body')).toBeVisible();
}
```

### 修改的應用程式檔案（6 個）
1. `src/config/links.js`：清空自然 `askUrl`（改為 `''`）。
2. `src/styles/tokens.css`：將 `--accent-primary` 調整為深青瓷 `#245F66`（hover `#1B4A50`、tint `#E6F2F3`）。
3. `src/styles/layout.css`：以 CSS Grid 區域控制 `< 960px` 將「備份與還原」置於紀錄列表下方、`>= 960px` 維持雙欄側欄配置。
4. `src/styles/components.css`：縮小並橫向並排表單照片預覽與「移除照片」、微調表單高度、新增篩選面板收合按鈕與狀態樣式。
5. `index.html`：調整 `.editorial-layout` 子區塊結構以對應 Grid 區域，並於 `.filter-bar` 加入收合切換按鈕與 `data-testid="filter-bar-body"`。
6. `src/ui/renderFilters.js` 與 `src/ui/renderForm.js`：前者加入依 `(min-width: 960px)` 預設收合／展開控制；後者於顯示照片預覽時確保預覽與「移除照片」落於可視範圍內。

---

## 三、預計修改之舊測試清單（逐題核對；未列於下表者一律不動）

> 本次僅會修改下列 **16 題舊測試**（單元 3 題、WebKit E2E 13 題），其餘 Stage 1、Stage 2、Stage 3～6 未列出之測試與所有設定檔**完全不動**。

### A. 單元測試修改（共 3 題，皆位於 `tests/unit/stage5.test.mjs`）

| 檔案 | 題次與原題名 | 原本考什麼 | 改成考什麼 | 為什麼要改 |
|---|---|---|---|---|
| `tests/unit/stage5.test.mjs` | 第 1 題：`SUBJECT_LINKS 涵蓋五科且國文、自然與查辭典網址完全正確，英數社為空` | 驗證 `science.askUrl` 為自然 NotebookLM 網址，僅英數社為空 | 驗證 `science.askUrl` 為 `''`，僅國文保留 NotebookLM 網址與查辭典，英數自社四科為空（題名同步更新） | 需求 1 將自然網址清空改為「準備中」 |
| `tests/unit/stage5.test.mjs` | 第 4 題：`getSubjectAskAction 依設定回傳「去提問」或「準備中」` | 預設設定下 `chinese` 與 `science` 回傳「去提問」，英數社回傳「準備中」 | 預設設定下僅 `chinese` 回傳「去提問」，`english`、`math`、`science`、`social` 四科皆回傳「準備中」 | 需求 1 將自然改為「準備中」 |
| `tests/unit/stage5.test.mjs` | 第 6 題：`getAllSubjectResourceGroups 反映五科順序與單點設定檔更新` | 預設五科 `available` 為 `[true, false, false, true, false]`；模擬「英文補上、自然清空」 | 預設五科 `available` 為 `[true, false, false, false, false]`；模擬「英文與自然補上、國文暫時清空」驗證單點設定即時切換 | 需求 1 使預設自然 `available` 變為 `false` |

### B. WebKit E2E 測試修改（共 13 題 × 3 裝置）

#### 1. `tests/e2e/stage3.spec.mjs`（6 題）
| 題次與原題名 | 原本考什麼 | 改成考什麼 | 為什麼要改 |
|---|---|---|---|
| 第 1 題：`篩選列具備類型、五科、三種來源與兩種狀態按鈕，無水平溢位且符合觸控高度` | 進入首頁直接檢查四維度篩選按鈕可見與高度 ≥ 44px | 先呼叫 `ensureFilterBarExpanded(page)` 展開篩選面板（直式／手機），再執行原全部按鈕與高度／溢位斷言 | 需求 4 改為 iPad 直式與 iPhone 13 預設收合篩選面板 |
| 第 2 題：`依五科個別篩選皆篩得出正確筆數與對應科目卡片` | 重整後直接點 `filter-subject-*` | 重整後先呼叫 `ensureFilterBarExpanded(page)`，再執行原五科篩選斷言 | 同上 |
| 第 3 題：`依類型（疑問／錯題）、來源（上課／練習本／考卷）與狀態（還沒懂／懂了）篩選皆得出正確筆數` | 重整後直接點類型／來源／狀態篩選按鈕 | 重整後先呼叫 `ensureFilterBarExpanded(page)`，再執行原篩選斷言 | 同上 |
| 第 4 題：`多條件複合篩選（含數學＋錯題）、無符合結果友善提示與一鍵重設篩選` | 重整後直接點複合篩選按鈕 | 重整後先呼叫 `ensureFilterBarExpanded(page)`，再執行原複合篩選與重設斷言 | 同上 |
| 第 5 題：`在有篩選條件時新增不符合條件的紀錄，存檔後顯示提示並可點「顯示全部」看到該筆` | 重整後直接點 `filter-subject-math` | 重整後先呼叫 `ensureFilterBarExpanded(page)`，再執行原跨篩選新增與「顯示全部」斷言 | 同上 |
| 第 6 題：`含照片紀錄在切換篩選條件後仍正常顯示照片不破圖` | 新增後直接點 `filter-subject-chinese` | 點篩選前先呼叫 `ensureFilterBarExpanded(page)`，再執行原照片不破圖斷言 | 同上 |

#### 2. `tests/e2e/stage4.spec.mjs`（2 題）
| 題次與原題名 | 原本考什麼 | 改成考什麼 | 為什麼要改 |
|---|---|---|---|
| 第 3 題：`狀態切換即時連動篩選結果（還沒懂與懂了列表即時更新筆數）` | 重整後直接點 `filter-status-unresolved` 與 `filter-status-understood` | 點篩選前先呼叫 `ensureFilterBarExpanded(page)`，其餘狀態連動斷言完全不變 | 需求 4 改為 iPad 直式與 iPhone 13 預設收合篩選面板 |
| 第 4 題：`切換狀態顯示約 5 秒「已標記懂了／已改回還沒懂・復原」提示，點復原立即還原狀態與筆數` | 重整後直接點 `filter-status-unresolved` | 點篩選前先呼叫 `ensureFilterBarExpanded(page)`，其餘復原提示斷言完全不變 | 同上 |

#### 3. `tests/e2e/stage5.spec.mjs`（4 題）
| 題次與原題名 | 原本考什麼 | 改成考什麼 | 為什麼要改 |
|---|---|---|---|
| 第 2 題：`五科「去提問」面板完整呈現、按鈕符合觸控高度且無水平溢位` | 驗證國文與自然有 `ask-link-*`、英數社有 `ask-pending-*` | 驗證僅國文有 `ask-link-chinese`＋`ask-extra-chinese-dictionary`；英、數、**自然**、社四科皆顯示 `ask-pending-*`（停用、高度 ≥ 44px） | 需求 1 將自然改為「準備中」 |
| 第 4 題：`自然「去提問」按鈕在新分頁開啟對應 NotebookLM 且原頁不動` | 點擊 `ask-link-science` 驗證開啟自然 NotebookLM 新分頁 | 改為驗證自然無 `ask-link-science`、顯示停用 `ask-pending-science`（「準備中」），點擊不會跳走也不開新分頁 | 需求 1 已清空自然網址 |
| 第 6 題：`英文、數學、社會「準備中」按了不會跳走且不開啟新分頁` | 檢查英、數、社三科「準備中」不可跳轉 | 擴充為檢查英、數、**自然**、社四科「準備中」皆不可跳轉（題名同步更新） | 需求 1 將自然納入「準備中」 |
| 第 7 題：`國文與自然卡片底部顯示「去提問」（國文另加「查辭典」）且可新分頁開啟；英數社卡片不顯示` | 驗證國文與自然卡片底部皆有「去提問」並開啟新分頁；英數社不顯示 | 改為僅國文卡片底部顯示「去提問」與「查辭典」並開啟新分頁；英、數、**自然**、社四科卡片底部皆不顯示這些按鈕與「準備中」 | 需求 1 明定自然卡片底部不再顯示「去提問」 |

#### 4. `tests/e2e/stage6.spec.mjs`（1 題）
| 題次與原題名 | 原本考什麼 | 改成考什麼 | 為什麼要改 |
|---|---|---|---|
| 第 7 題：`全功能整合測試：新增五科與照片 → 篩選 → 懂了與筆記 → 去提問 → 匯出 → 清空 → 還原完整一致` | 新增五科後直接點 `filter-subject-chinese` 與 `filter-type-mistake` | 點篩選前先呼叫 `ensureFilterBarExpanded(page)`，其餘全功能步驟與斷言完全不變 | 需求 4 改為 iPad 直式與 iPhone 13 預設收合篩選面板 |

---

## 四、新增 Stage 7 測試清單

### A. 單元測試：`tests/unit/stage7.test.mjs`（共 **3 題**）
1. **自然改為「準備中」與國文保留設定驗證**：驗證 `SUBJECT_LINKS.science.askUrl === ''`、`getSubjectAskAction('science')` 回傳 `{ available: false, label: '準備中', url: null }`、`getSubjectExtraLinks('science')` 為空陣列，而國文維持「去提問」與「查辭典」。
2. **「＋ 新增一筆」主色與國文科目色明確區分**：讀取 `src/styles/tokens.css` 與 `src/data/constants.js`，驗證 `--accent-primary` 與 `--subject-chinese`（及其餘四科）色碼皆不相同，且 `--accent-primary` 不再是原磚紅 `#B4533C`。
3. **表單照片預覽高度上限檢查**：檢查 `src/styles/components.css` 中 `.form-photo-preview` 的 `max-height` 已限制於 `120px` 以內，確保預覽不會過度撐高表單。

### B. WebKit E2E 測試：`tests/e2e/stage7.spec.mjs`（**5 題 × 3 種 WebKit 裝置 = 15 題**）
> 涵蓋裝置：`ipad-portrait-webkit`（iPad 直式）、`ipad-landscape-webkit`（iPad 橫式）、`iphone-webkit`（iPhone 13）。

1. **自然「準備中」且自然卡片無「去提問」，國文維持「去提問」＋「查辭典」**：同時驗證面板與卡片層級行為符合需求 1。
2. **「＋ 新增一筆」按鈕與國文標籤色彩對比明確區分**：實際讀取瀏覽器計算後的 `background-color`／`color`（RGB 色彩距離 > 80），確認按鈕與國文標籤不再撞磚紅色（留存截圖）。
3. **新增與編輯表單照片預覽高度受限，「移除照片」免捲動可見且可點擊**：選入大圖後驗證預覽圖渲染高度 ≤ 120px，且 `form-photo-remove-btn` 完整落於 `.modal-sheet` 與瀏覽器可視範圍內不需捲動即可點擊移除；編輯既含圖紀錄開啟表單亦同（留存截圖）。
4. **篩選面板響應式預設收合／展開（iPad 直式與 iPhone 13 預設收合、點了才展開；iPad 橫式維持展開）**：驗證三裝置初始狀態、切換按鈕高度 ≥ 44px 與手動展開／收合行為（留存截圖）。
5. **iPad 直式與 iPhone 13「備份與還原」移至紀錄列表下方；iPad 橫式維持左側欄**：量測 `open-add-form-btn`、`entry-list` 與 `backup-panel` 實際座標，驗證直式與手機上 `backup-panel` 位於 `entry-list` 下方、橫式維持左側欄，且無水平溢位（留存截圖）。

---

## 五、紅燈階段預期說明

核准並完成上述 16 題舊測試調整與 Stage 7 新測試後執行全套紅燈檢查時，預期結果為：
- **未修改的舊測試（Stage 1、Stage 2、Stage 3～6 其餘未列題目）**：全數綠燈通過。
- **修改的舊測試（Stage 5 單元 3 題、WebKit 12 題次；Stage 3/4/6 涉及篩選展開鈕之 27 題次）＋ Stage 7 新測試（單元 3 題、WebKit 15 題次）**：預期紅燈失敗，待回報完整數字並收到您回覆「OK」後才開始修改程式碼。
