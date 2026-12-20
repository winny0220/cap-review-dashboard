import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const FIVE_SUBJECT_ENTRIES = [
  {
    type: 'question',
    typeLabel: '疑問',
    subject: 'chinese',
    subjectLabel: '國文',
    source: 'class',
    sourceLabel: '上課',
    content: '〈師說〉中「師道之不傳也久矣」的「之」字詞性怎麼判斷？',
  },
  {
    type: 'mistake',
    typeLabel: '錯題',
    subject: 'english',
    subjectLabel: '英文',
    source: 'workbook',
    sourceLabel: '練習本',
    content: '現在完成式搭配 since 與 for 的時間點與時間段常搞混。',
  },
  {
    type: 'mistake',
    typeLabel: '錯題',
    subject: 'math',
    subjectLabel: '數學',
    source: 'exam',
    sourceLabel: '考卷',
    content: '圓內接四邊形對角互補忘記檢查外角等於內對角。',
  },
  {
    type: 'question',
    typeLabel: '疑問',
    subject: 'science',
    subjectLabel: '自然',
    source: 'class',
    sourceLabel: '上課',
    content: '為什麼並聯電路多加一條支路後，總電流反而變大？',
  },
  {
    type: 'mistake',
    typeLabel: '錯題',
    subject: 'social',
    subjectLabel: '社會',
    source: 'exam',
    sourceLabel: '考卷',
    content: '日治時期前期無方針主義與內地延長主義的起始年份寫反。',
  },
];

async function addEntry(page, item) {
  await page.getByTestId('open-add-form-btn').click();
  await expect(page.getByTestId('entry-form-dialog')).toBeVisible();
  await page.getByTestId(`form-type-${item.type}`).click();
  await page.getByTestId(`form-subject-${item.subject}`).click();
  await page.getByTestId(`form-source-${item.source}`).click();
  await page.getByTestId('form-content-input').fill(item.content);
  await page.getByTestId('form-submit-btn').click();
  await expect(page.getByTestId('entry-form-dialog')).toBeHidden();
}

test.describe('Stage 1：資料欄位、新增五科、編輯與刪除單筆（WebKit / iPad）', () => {
  test('初次開啟顯示空狀態，新增表單具備五科、類型、來源與空白內容驗證', async ({ page }, testInfo) => {
    await page.goto('/');

    await expect(page.getByTestId('empty-state')).toBeVisible();
    await expect(page.getByTestId('entry-count')).toContainText('0');

    await page.getByTestId('open-add-form-btn').click();
    const dialog = page.getByTestId('entry-form-dialog');
    await expect(dialog).toBeVisible();

    // 檢查類型（疑問／錯題）
    await expect(page.getByTestId('form-type-question')).toContainText('疑問');
    await expect(page.getByTestId('form-type-mistake')).toContainText('錯題');

    // 檢查五科（國文、英文、數學、自然、社會）
    await expect(page.getByTestId('form-subject-chinese')).toContainText('國文');
    await expect(page.getByTestId('form-subject-english')).toContainText('英文');
    await expect(page.getByTestId('form-subject-math')).toContainText('數學');
    await expect(page.getByTestId('form-subject-science')).toContainText('自然');
    await expect(page.getByTestId('form-subject-social')).toContainText('社會');

    // 檢查來源（上課、練習本、考卷）
    await expect(page.getByTestId('form-source-class')).toContainText('上課');
    await expect(page.getByTestId('form-source-workbook')).toContainText('練習本');
    await expect(page.getByTestId('form-source-exam')).toContainText('考卷');

    // 拍攝表單截圖供驗收檢視
    const shotDir = path.resolve('screenshots', 'stage1');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-form.png`),
    });

    // 空白內容直接送出應顯示錯誤提示且不關閉表單
    await page.getByTestId('form-content-input').fill('   ');
    await page.getByTestId('form-submit-btn').click();
    await expect(page.getByTestId('form-error')).toBeVisible();
    await expect(dialog).toBeVisible();

    // 關閉表單後確認未新增無效資料
    await page.getByTestId('form-cancel-btn').click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('entry-card')).toHaveCount(0);
  });

  test('五科各新增一筆後正確顯示，重新整理頁面後資料仍完整保留', async ({ page }, testInfo) => {
    await page.goto('/');

    for (const item of FIVE_SUBJECT_ENTRIES) {
      await addEntry(page, item);
    }

    await expect(page.getByTestId('entry-card')).toHaveCount(5);
    await expect(page.getByTestId('entry-count')).toContainText('5');

    for (const item of FIVE_SUBJECT_ENTRIES) {
      const card = page.locator(`[data-testid="entry-card"][data-subject="${item.subject}"]`);
      await expect(card).toHaveCount(1);
      await expect(card.getByTestId('entry-type-badge')).toContainText(item.typeLabel);
      await expect(card.getByTestId('entry-subject-badge')).toContainText(item.subjectLabel);
      await expect(card.getByTestId('entry-source-badge')).toContainText(item.sourceLabel);
      await expect(card.getByTestId('entry-content')).toContainText(item.content);
    }

    // 拍攝五科列表截圖供驗收檢視
    const shotDir = path.resolve('screenshots', 'stage1');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-list.png`),
      fullPage: true,
    });

    // 重新整理頁面，驗證資料存在瀏覽器本機且未遺失
    await page.reload();

    await expect(page.getByTestId('entry-card')).toHaveCount(5);
    await expect(page.getByTestId('entry-count')).toContainText('5');

    for (const item of FIVE_SUBJECT_ENTRIES) {
      const card = page.locator(`[data-testid="entry-card"][data-subject="${item.subject}"]`);
      await expect(card).toHaveCount(1);
      await expect(card.getByTestId('entry-type-badge')).toContainText(item.typeLabel);
      await expect(card.getByTestId('entry-subject-badge')).toContainText(item.subjectLabel);
      await expect(card.getByTestId('entry-source-badge')).toContainText(item.sourceLabel);
      await expect(card.getByTestId('entry-content')).toContainText(item.content);
    }
  });

  test('編輯單筆紀錄後立即更新，重新整理頁面後修改仍保留', async ({ page }) => {
    await page.goto('/');

    for (const item of FIVE_SUBJECT_ENTRIES) {
      await addEntry(page, item);
    }

    const mathCard = page.locator('[data-testid="entry-card"][data-subject="math"]');
    await mathCard.getByTestId('entry-edit-btn').click();

    const dialog = page.getByTestId('entry-form-dialog');
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('entry-form-title')).toContainText('編輯');

    // 修改類型、來源與內容
    await page.getByTestId('form-type-question').click();
    await page.getByTestId('form-source-workbook').click();
    const updatedText = '已補充：圓內接四邊形外角等於內對角，另外想問弦切角例題。';
    await page.getByTestId('form-content-input').fill(updatedText);
    await page.getByTestId('form-submit-btn').click();

    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('entry-card')).toHaveCount(5);

    const updatedCard = page.locator('[data-testid="entry-card"][data-subject="math"]');
    await expect(updatedCard.getByTestId('entry-type-badge')).toContainText('疑問');
    await expect(updatedCard.getByTestId('entry-source-badge')).toContainText('練習本');
    await expect(updatedCard.getByTestId('entry-content')).toContainText(updatedText);

    // 重新整理驗證修改持久保留
    await page.reload();
    const reloadedCard = page.locator('[data-testid="entry-card"][data-subject="math"]');
    await expect(reloadedCard.getByTestId('entry-type-badge')).toContainText('疑問');
    await expect(reloadedCard.getByTestId('entry-source-badge')).toContainText('練習本');
    await expect(reloadedCard.getByTestId('entry-content')).toContainText(updatedText);
  });

  test('刪除單筆紀錄需經二次確認，取消保留、確認刪除且重新整理後仍不存在', async ({ page }) => {
    await page.goto('/');

    for (const item of FIVE_SUBJECT_ENTRIES) {
      await addEntry(page, item);
    }

    const englishCard = page.locator('[data-testid="entry-card"][data-subject="english"]');

    // 第一次按刪除 → 按取消，紀錄應保留
    await englishCard.getByTestId('entry-delete-btn').click();
    await expect(page.getByTestId('confirm-dialog')).toBeVisible();
    await page.getByTestId('cancel-delete-btn').click();
    await expect(page.getByTestId('confirm-dialog')).toBeHidden();
    await expect(page.getByTestId('entry-card')).toHaveCount(5);
    await expect(englishCard).toHaveCount(1);

    // 第二次按刪除 → 按確認刪除，紀錄應移除
    await englishCard.getByTestId('entry-delete-btn').click();
    await expect(page.getByTestId('confirm-dialog')).toBeVisible();
    await page.getByTestId('confirm-delete-btn').click();
    await expect(page.getByTestId('confirm-dialog')).toBeHidden();

    await expect(page.getByTestId('entry-card')).toHaveCount(4);
    await expect(page.getByTestId('entry-count')).toContainText('4');
    await expect(page.locator('[data-testid="entry-card"][data-subject="english"]')).toHaveCount(0);

    // 重新整理後確認仍已刪除
    await page.reload();
    await expect(page.getByTestId('entry-card')).toHaveCount(4);
    await expect(page.locator('[data-testid="entry-card"][data-subject="english"]')).toHaveCount(0);
  });

  test('iPad 與手機版面無水平溢位，主要觸控按鈕高度至少 44px', async ({ page }) => {
    await page.goto('/');
    await addEntry(page, FIVE_SUBJECT_ENTRIES[0]);

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    const addBtnBox = await page.getByTestId('open-add-form-btn').boundingBox();
    expect(addBtnBox).not.toBeNull();
    expect(addBtnBox.height).toBeGreaterThanOrEqual(44);

    const editBtnBox = await page.getByTestId('entry-edit-btn').first().boundingBox();
    expect(editBtnBox).not.toBeNull();
    expect(editBtnBox.height).toBeGreaterThanOrEqual(44);

    const deleteBtnBox = await page.getByTestId('entry-delete-btn').first().boundingBox();
    expect(deleteBtnBox).not.toBeNull();
    expect(deleteBtnBox.height).toBeGreaterThanOrEqual(44);

    await page.getByTestId('open-add-form-btn').click();
    const subjectBtnBox = await page.getByTestId('form-subject-chinese').boundingBox();
    expect(subjectBtnBox).not.toBeNull();
    expect(subjectBtnBox.height).toBeGreaterThanOrEqual(44);

    const submitBtnBox = await page.getByTestId('form-submit-btn').boundingBox();
    expect(submitBtnBox).not.toBeNull();
    expect(submitBtnBox.height).toBeGreaterThanOrEqual(44);
  });
});
