import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { ensureFilterBarExpanded } from './helpers/filterBar.mjs';

const FIXTURE_NOTE = path.resolve('tests', 'fixtures', 'sample-note-2.png');

const FIVE_SUBJECT_SEED = [
  {
    id: 's4-ch',
    type: 'question',
    subject: 'chinese',
    source: 'class',
    status: 'unresolved',
    content: '國文：倒裝句「何陋之有」的還原結構。',
  },
  {
    id: 's4-en',
    type: 'mistake',
    subject: 'english',
    source: 'workbook',
    status: 'unresolved',
    content: '英文：被動語態搭配感官動詞的原型與 to 變化。',
  },
  {
    id: 's4-ma',
    type: 'mistake',
    subject: 'math',
    source: 'exam',
    status: 'unresolved',
    content: '數學：三角形重心將中線分為 2:1 的面積推導。',
  },
  {
    id: 's4-sc',
    type: 'question',
    subject: 'science',
    source: 'class',
    status: 'unresolved',
    content: '自然：浮力等於排開液體重量在沉體與浮體的差別。',
  },
  {
    id: 's4-so',
    type: 'mistake',
    subject: 'social',
    source: 'exam',
    status: 'unresolved',
    content: '社會：季風氣候迎風坡與背風坡降雨差異。',
  },
];

async function seedEntries(page, items) {
  await page.evaluate(async (entries) => {
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('cap-review-dashboard-db', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('entries', 'readwrite');
        const store = tx.objectStore('entries');
        entries.forEach((item, index) => {
          const ts = new Date(Date.UTC(2026, 11, 18, 9, index, 0)).toISOString();
          store.put({
            id: item.id,
            type: item.type,
            subject: item.subject,
            source: item.source,
            content: item.content,
            status: item.status || 'unresolved',
            ownWords: item.ownWords || '',
            photoId: null,
            createdAt: ts,
            updatedAt: ts,
          });
        });
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  }, items);
}

test.describe('Stage 4：學習狀態（「還沒懂／懂了」、復原提示、收合式用自己的話與溫和提醒）', () => {
  test('五科卡片預設顯示「還沒懂」與收合的「用自己的話講一次」按鈕，無溢位且符合觸控高度', async ({ page }) => {
    await page.goto('/');
    await seedEntries(page, FIVE_SUBJECT_SEED);
    await page.reload();

    await expect(page.getByTestId('entry-card')).toHaveCount(5);

    for (const item of FIVE_SUBJECT_SEED) {
      const card = page.locator(`[data-testid="entry-card"][data-subject="${item.subject}"]`);
      const statusBtn = card.getByTestId('entry-status-toggle-btn');
      await expect(statusBtn).toBeVisible();
      await expect(statusBtn).toContainText('還沒懂');
      await expect(card).toHaveAttribute('data-status', 'unresolved');

      // 「用自己的話講一次」預設收合，只顯示按鈕，不顯示輸入框與預覽
      const toggleBtn = card.getByTestId('own-words-toggle-btn');
      await expect(toggleBtn).toBeVisible();
      await expect(toggleBtn).toContainText('用自己的話講一次');
      await expect(card.getByTestId('own-words-input')).toBeHidden();
      await expect(card.getByTestId('own-words-preview')).toHaveCount(0);
    }

    // 檢查觸控按鈕高度與無水平溢位
    const firstCard = page.getByTestId('entry-card').first();
    const statusBox = await firstCard.getByTestId('entry-status-toggle-btn').boundingBox();
    expect(statusBox).not.toBeNull();
    expect(statusBox.height).toBeGreaterThanOrEqual(44);

    const ownWordsBox = await firstCard.getByTestId('own-words-toggle-btn').boundingBox();
    expect(ownWordsBox).not.toBeNull();
    expect(ownWordsBox.height).toBeGreaterThanOrEqual(44);

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('五科狀態切換為「懂了」或切回「還沒懂」，重新整理頁面後仍完整保留', async ({ page }, testInfo) => {
    await page.goto('/');
    await seedEntries(page, FIVE_SUBJECT_SEED);
    await page.reload();

    const chineseCard = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    const mathCard = page.locator('[data-testid="entry-card"][data-subject="math"]');

    // 將國文與數學切換為「懂了」
    await chineseCard.getByTestId('entry-status-toggle-btn').click();
    await expect(chineseCard).toHaveAttribute('data-status', 'understood');
    await expect(chineseCard.getByTestId('entry-status-toggle-btn')).toContainText('懂了');

    await mathCard.getByTestId('entry-status-toggle-btn').click();
    await expect(mathCard).toHaveAttribute('data-status', 'understood');
    await expect(mathCard.getByTestId('entry-status-toggle-btn')).toContainText('懂了');

    const shotDir = path.resolve('screenshots', 'stage4');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-status-toggled.png`),
      fullPage: true,
    });

    // 重新整理確認 2 科懂了、3 科還沒懂
    await page.reload();
    await expect(page.locator('[data-testid="entry-card"][data-status="understood"]')).toHaveCount(2);
    await expect(page.locator('[data-testid="entry-card"][data-status="unresolved"]')).toHaveCount(3);
    await expect(
      page.locator('[data-testid="entry-card"][data-subject="chinese"]'),
    ).toHaveAttribute('data-status', 'understood');
    await expect(
      page.locator('[data-testid="entry-card"][data-subject="math"]'),
    ).toHaveAttribute('data-status', 'understood');

    // 再把數學切回「還沒懂」並重整驗證
    await page
      .locator('[data-testid="entry-card"][data-subject="math"]')
      .getByTestId('entry-status-toggle-btn')
      .click();
    await expect(
      page.locator('[data-testid="entry-card"][data-subject="math"]'),
    ).toHaveAttribute('data-status', 'unresolved');

    await page.reload();
    await expect(page.locator('[data-testid="entry-card"][data-status="understood"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="entry-card"][data-status="unresolved"]')).toHaveCount(4);
  });

  test('狀態切換即時連動篩選結果（還沒懂與懂了列表即時更新筆數）', async ({ page }, testInfo) => {
    await page.goto('/');
    const initial = FIVE_SUBJECT_SEED.map((item) =>
      item.subject === 'chinese' || item.subject === 'math'
        ? { ...item, status: 'understood' }
        : item,
    );
    await seedEntries(page, initial);
    await page.reload();
    await ensureFilterBarExpanded(page);

    // 篩選「還沒懂」=> 3 筆（英文、自然、社會）
    await page.getByTestId('filter-status-unresolved').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(3);
    await expect(page.getByTestId('entry-count')).toContainText('3');

    // 在「還沒懂」畫面把自然切為「懂了」=> 立刻移出，剩 2 筆
    const scienceCard = page.locator('[data-testid="entry-card"][data-subject="science"]');
    await scienceCard.getByTestId('entry-status-toggle-btn').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(2);
    await expect(page.getByTestId('entry-count')).toContainText('2');
    await expect(page.locator('[data-testid="entry-card"][data-subject="science"]')).toHaveCount(0);

    // 切換篩選「懂了」=> 3 筆且包含自然
    await page.getByTestId('filter-status-understood').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(3);
    await expect(page.getByTestId('entry-count')).toContainText('3');
    await expect(page.locator('[data-testid="entry-card"][data-subject="science"]')).toHaveCount(1);

    const shotDir = path.resolve('screenshots', 'stage4');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-filter-understood.png`),
      fullPage: true,
    });

    // 在「懂了」畫面把自然改回「還沒懂」=> 立刻移出變回 2 筆
    await page
      .locator('[data-testid="entry-card"][data-subject="science"]')
      .getByTestId('entry-status-toggle-btn')
      .click();
    await expect(page.getByTestId('entry-card')).toHaveCount(2);
    await expect(page.getByTestId('entry-count')).toContainText('2');
  });

  test('切換狀態顯示約 5 秒「已標記懂了／已改回還沒懂・復原」提示，點復原立即還原狀態與筆數', async ({ page }, testInfo) => {
    await page.goto('/');
    const initial = FIVE_SUBJECT_SEED.map((item) =>
      item.subject === 'chinese' || item.subject === 'math'
        ? { ...item, status: 'understood' }
        : item,
    );
    await seedEntries(page, initial);
    await page.reload();
    await ensureFilterBarExpanded(page);

    // 在「還沒懂」篩選下（3 筆）把自然標記懂了 => 筆數變 2 筆並顯示復原提示
    await page.getByTestId('filter-status-unresolved').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(3);

    await page
      .locator('[data-testid="entry-card"][data-subject="science"]')
      .getByTestId('entry-status-toggle-btn')
      .click();

    await expect(page.getByTestId('entry-card')).toHaveCount(2);
    await expect(page.getByTestId('entry-count')).toContainText('2');

    const toast = page.getByTestId('status-undo-toast');
    await expect(toast).toBeVisible();
    await expect(toast).toContainText('已標記懂了');
    const undoBtn = page.getByTestId('status-undo-btn');
    await expect(undoBtn).toBeVisible();
    await expect(undoBtn).toContainText('復原');

    const shotDir = path.resolve('screenshots', 'stage4');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-undo-toast.png`),
      fullPage: true,
    });

    // 點「復原」=> 立即還原為還沒懂、自然卡片回來、筆數恢復 3 筆
    await undoBtn.click();
    await expect(toast).toBeHidden();
    await expect(page.getByTestId('entry-card')).toHaveCount(3);
    await expect(page.getByTestId('entry-count')).toContainText('3');
    await expect(page.locator('[data-testid="entry-card"][data-subject="science"]')).toHaveCount(1);

    // 重新整理確認復原已寫入資料庫
    await page.reload();
    await expect(
      page.locator('[data-testid="entry-card"][data-subject="science"]'),
    ).toHaveAttribute('data-status', 'unresolved');

    // 在「全部」畫面將國文從懂了改回還沒懂 => 顯示「已改回還沒懂・復原」，點復原回到懂了
    await page
      .locator('[data-testid="entry-card"][data-subject="chinese"]')
      .getByTestId('entry-status-toggle-btn')
      .click();
    await expect(toast).toBeVisible();
    await expect(toast).toContainText('已改回還沒懂');
    await undoBtn.click();
    await expect(
      page.locator('[data-testid="entry-card"][data-subject="chinese"]'),
    ).toHaveAttribute('data-status', 'understood');

    // 再切一次但不按復原，驗證約 5 秒後自動消失
    await page
      .locator('[data-testid="entry-card"][data-subject="chinese"]')
      .getByTestId('entry-status-toggle-btn')
      .click();
    await expect(toast).toBeVisible();
    await expect(toast).toBeHidden({ timeout: 7500 });
  });

  test('「用自己的話講一次」預設收合，展開填寫後收合顯示前兩行預覽，重整與編輯皆完整保留', async ({ page }, testInfo) => {
    await page.goto('/');
    await seedEntries(page, FIVE_SUBJECT_SEED);
    await page.reload();

    const chineseCard = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    const mathCard = page.locator('[data-testid="entry-card"][data-subject="math"]');

    // 預設收合：輸入框隱藏、沒有預覽
    await expect(chineseCard.getByTestId('own-words-input')).toBeHidden();
    await expect(chineseCard.getByTestId('own-words-preview')).toHaveCount(0);

    // 點按鈕展開輸入框，輸入 3 行內容並按「儲存筆記」
    await chineseCard.getByTestId('own-words-toggle-btn').click();
    const chineseInput = chineseCard.getByTestId('own-words-input');
    await expect(chineseInput).toBeVisible();

    const threeLines =
      '第一行：「何陋之有」的「之」是賓語提前助詞。\n第二行：還原後是「有何陋」，意思是「有什麼簡陋的呢」。\n第三行：看到「何……之有」句型就可以直接判斷是倒裝句。';
    await chineseInput.fill(threeLines);
    await chineseCard.getByTestId('own-words-save-btn').click();

    // 儲存後收合並顯示前兩行預覽（具備 2 行截斷樣式）
    await expect(chineseInput).toBeHidden();
    const preview = chineseCard.getByTestId('own-words-preview');
    await expect(preview).toBeVisible();
    await expect(preview).toContainText('第一行：「何陋之有」');
    const lineClamp = await preview.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return style.getPropertyValue('-webkit-line-clamp') || style.lineClamp;
    });
    expect(lineClamp).toBe('2');

    // 數學卡片測試展開填寫後失焦自動儲存
    await mathCard.getByTestId('own-words-toggle-btn').click();
    const mathInput = mathCard.getByTestId('own-words-input');
    const mathNote = '重心把三角形切成六塊等面積的小三角形，所以中線段比是 2:1。';
    await mathInput.fill(mathNote);
    await mathInput.blur();
    await expect(mathCard.getByTestId('own-words-saved-hint')).toBeVisible();

    const shotDir = path.resolve('screenshots', 'stage4');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-own-words-preview.png`),
      fullPage: true,
    });

    // 重新整理：兩科都預設收合並顯示前兩行預覽，點擊展開後完整 3 行仍在
    await page.reload();
    const reloadedChinese = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    await expect(reloadedChinese.getByTestId('own-words-input')).toBeHidden();
    await expect(reloadedChinese.getByTestId('own-words-preview')).toBeVisible();
    await expect(reloadedChinese.getByTestId('own-words-preview')).toContainText('第一行：「何陋之有」');

    await reloadedChinese.getByTestId('own-words-toggle-btn').click();
    await expect(reloadedChinese.getByTestId('own-words-input')).toHaveValue(threeLines);

    const reloadedMath = page.locator('[data-testid="entry-card"][data-subject="math"]');
    await expect(reloadedMath.getByTestId('own-words-preview')).toContainText('重心把三角形切成六塊');

    // 編輯國文來源後，既有「懂了」狀態與「用自己的話」不應被洗掉
    await reloadedChinese.getByTestId('entry-status-toggle-btn').click();
    await reloadedChinese.getByTestId('entry-edit-btn').click();
    await page.getByTestId('form-source-exam').click();
    await page.getByTestId('form-submit-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeHidden();

    await expect(reloadedChinese).toHaveAttribute('data-status', 'understood');
    await expect(reloadedChinese.getByTestId('own-words-preview')).toContainText('第一行：「何陋之有」');
  });

  test('切為「懂了」且「用自己的話」為空時顯示溫和提示（現在寫／先不用，不可強制）', async ({ page }, testInfo) => {
    await page.goto('/');
    await seedEntries(page, FIVE_SUBJECT_SEED);
    await page.reload();

    // 情境 A：點「先不用」=> 關閉提示、維持「懂了」、輸入框維持收合
    const englishCard = page.locator('[data-testid="entry-card"][data-subject="english"]');
    await englishCard.getByTestId('entry-status-toggle-btn').click();

    await expect(englishCard).toHaveAttribute('data-status', 'understood');
    const nudge = page.getByTestId('own-words-nudge');
    await expect(nudge).toBeVisible();
    await expect(nudge).toContainText('要不要用自己的話講一次？講得出來才是真的懂。');
    await expect(page.getByTestId('nudge-write-now-btn')).toContainText('現在寫');
    await expect(page.getByTestId('nudge-skip-btn')).toContainText('先不用');

    const shotDir = path.resolve('screenshots', 'stage4');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-own-words-nudge.png`),
      fullPage: true,
    });

    await page.getByTestId('nudge-skip-btn').click();
    await expect(nudge).toBeHidden();
    await expect(englishCard).toHaveAttribute('data-status', 'understood');
    await expect(englishCard.getByTestId('own-words-input')).toBeHidden();

    // 情境 B：點「現在寫」=> 關閉提示並立即展開該卡輸入框
    const chineseCard = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    await chineseCard.getByTestId('entry-status-toggle-btn').click();
    await expect(nudge).toBeVisible();

    await page.getByTestId('nudge-write-now-btn').click();
    await expect(nudge).toBeHidden();
    const chineseInput = chineseCard.getByTestId('own-words-input');
    await expect(chineseInput).toBeVisible();
    await chineseInput.fill('倒裝句只要把「之」拿掉、把疑問詞放回後面就能還原。');
    await chineseCard.getByTestId('own-words-save-btn').click();
    await expect(chineseCard.getByTestId('own-words-preview')).toBeVisible();

    // 情境 C：已有「用自己的話」內容時，改回還沒懂再切為懂了，不再跳出溫和提示
    await chineseCard.getByTestId('entry-status-toggle-btn').click();
    await expect(chineseCard).toHaveAttribute('data-status', 'unresolved');
    await chineseCard.getByTestId('entry-status-toggle-btn').click();
    await expect(chineseCard).toHaveAttribute('data-status', 'understood');
    await expect(nudge).toBeHidden();
  });

  test('含照片紀錄切換狀態與填寫「用自己的話」不影響照片顯示', async ({ page }) => {
    await page.goto('/');

    await page.getByTestId('open-add-form-btn').click();
    await page.getByTestId('form-subject-math').click();
    await page.getByTestId('form-content-input').fill('含照片的數學相似形題目');
    await page.getByTestId('photo-gallery-input').setInputFiles(FIXTURE_NOTE);
    await expect(page.getByTestId('form-photo-preview')).toBeVisible();
    await page.getByTestId('form-submit-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeHidden();

    const mathCard = page.locator('[data-testid="entry-card"][data-subject="math"]');
    await mathCard.getByTestId('entry-status-toggle-btn').click();
    await page.getByTestId('nudge-write-now-btn').click();
    await mathCard.getByTestId('own-words-input').fill('對應角相等就能用 AA 相似。');
    await mathCard.getByTestId('own-words-save-btn').click();

    await page.reload();
    const reloaded = page.locator('[data-testid="entry-card"][data-subject="math"]');
    await expect(reloaded).toHaveAttribute('data-status', 'understood');
    await expect(reloaded.getByTestId('own-words-preview')).toContainText('AA 相似');
    const img = reloaded.getByTestId('entry-photo-img');
    await expect(img).toBeVisible();
    await expect
      .poll(async () => img.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);
  });
});
