import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const FIXTURE_LARGE = path.resolve('tests', 'fixtures', 'large-problem.png');
const FIXTURE_NOTE = path.resolve('tests', 'fixtures', 'sample-note-2.png');

const CHINESE_NOTEBOOK_URL =
  'https://notebooklm.google.com/notebook/0d9a0a4b-2aed-4643-b8a4-9e9e24a948c6';
const DICT_URL = 'https://dict.concised.moe.edu.tw/';

const SEED_ENTRIES = [
  {
    id: 's7-ch',
    type: 'question',
    subject: 'chinese',
    source: 'class',
    status: 'unresolved',
    content: '國文細修測試：確認磚紅標籤與青瓷色新增按鈕一眼區分。',
  },
  {
    id: 's7-sc',
    type: 'question',
    subject: 'science',
    source: 'class',
    status: 'unresolved',
    content: '自然細修測試：自然改為準備中，卡片底部不顯示去提問。',
  },
  {
    id: 's7-ma',
    type: 'mistake',
    subject: 'math',
    source: 'exam',
    status: 'unresolved',
    content: '數學細修測試：確認直式與手機上備份面板移至列表下方。',
  },
];

function parseRgb(cssColor) {
  const match = (cssColor || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function rgbDistance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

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
          const ts = new Date(Date.UTC(2026, 11, 19, 12, index, 0)).toISOString();
          store.put({
            id: item.id,
            type: item.type,
            subject: item.subject,
            source: item.source,
            content: item.content,
            status: item.status || 'unresolved',
            ownWords: '',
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

async function ensureAskPanelExpanded(page) {
  const toggleBtn = page.getByTestId('ask-panel-toggle-btn');
  await expect(toggleBtn).toBeVisible();
  if ((await toggleBtn.getAttribute('aria-expanded')) !== 'true') {
    await toggleBtn.click();
  }
  await expect(page.getByTestId('ask-panel-body')).toBeVisible();
}

test.describe('Stage 7：細修（自然準備中、撞色修正、預覽高度、篩選預設收合與備份移至列表下方）', () => {
  test('自然改為「準備中」且自然卡片底部不顯示「去提問」，國文維持「去提問」與「查辭典」', async ({
    page,
  }) => {
    await page.goto('/');
    await seedEntries(page, SEED_ENTRIES);
    await page.reload();

    await ensureAskPanelExpanded(page);
    await expect(page.getByTestId('ask-link-science')).toHaveCount(0);
    await expect(page.getByTestId('ask-pending-science')).toBeVisible();
    await expect(page.getByTestId('ask-pending-science')).toContainText('準備中');
    await expect(page.getByTestId('ask-pending-science')).toBeDisabled();

    await expect(page.getByTestId('ask-link-chinese')).toHaveAttribute('href', CHINESE_NOTEBOOK_URL);
    await expect(page.getByTestId('ask-extra-chinese-dictionary')).toHaveAttribute('href', DICT_URL);

    const chineseCard = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    await expect(chineseCard.getByTestId('entry-ask-link')).toBeVisible();
    await expect(chineseCard.getByTestId('entry-extra-link-dictionary')).toBeVisible();

    const scienceCard = page.locator('[data-testid="entry-card"][data-subject="science"]');
    await expect(scienceCard.getByTestId('entry-ask-link')).toHaveCount(0);
    await expect(scienceCard.locator('[data-testid^="entry-extra-link-"]')).toHaveCount(0);
  });

  test('「＋ 新增一筆」按鈕與國文標籤顏色明顯區分，不再撞磚紅色', async ({ page }, testInfo) => {
    await page.goto('/');
    await seedEntries(page, SEED_ENTRIES);
    await page.reload();

    const addBtnBg = await page
      .getByTestId('open-add-form-btn')
      .evaluate((el) => window.getComputedStyle(el).backgroundColor);
    const chineseBadgeColor = await page
      .locator('[data-testid="entry-card"][data-subject="chinese"]')
      .getByTestId('entry-subject-badge')
      .evaluate((el) => window.getComputedStyle(el).color);

    const addRgb = parseRgb(addBtnBg);
    const chineseRgb = parseRgb(chineseBadgeColor);
    expect(addRgb).not.toBeNull();
    expect(chineseRgb).not.toBeNull();
    expect(rgbDistance(addRgb, chineseRgb)).toBeGreaterThan(80);

    // 確認表單中選中「國文」的色塊與「儲存這筆紀錄」主按鈕亦明顯區分
    await page.getByTestId('open-add-form-btn').click();
    await page.getByTestId('form-subject-chinese').click();
    const formChineseBg = await page
      .getByTestId('form-subject-chinese')
      .evaluate((el) => window.getComputedStyle(el).backgroundColor);
    const submitBtnBg = await page
      .getByTestId('form-submit-btn')
      .evaluate((el) => window.getComputedStyle(el).backgroundColor);

    expect(rgbDistance(parseRgb(formChineseBg), parseRgb(submitBtnBg))).toBeGreaterThan(80);
    await page.getByTestId('form-cancel-btn').click();

    const shotDir = path.resolve('screenshots', 'stage7');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-color-distinction.png`),
      fullPage: true,
    });
  });

  test('新增與編輯表單的照片預覽高度受限，「移除照片」不用捲動就看得到且可直接點擊', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    // 1. 新增表單選入大圖
    await page.getByTestId('open-add-form-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeVisible();
    await page.getByTestId('form-subject-chinese').click();
    await page.getByTestId('form-content-input').fill('測試表單預覽高度與移除照片可見性');
    await page.getByTestId('photo-gallery-input').setInputFiles(FIXTURE_LARGE);

    const preview = page.getByTestId('form-photo-preview');
    const removeBtn = page.getByTestId('form-photo-remove-btn');
    await expect(page.getByTestId('form-photo-preview-wrap')).toBeVisible();
    await expect(preview).toBeVisible();
    await expect
      .poll(async () => preview.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);

    const addLayoutCheck = await page.evaluate(() => {
      const sheet = document.querySelector('[data-testid="entry-form-dialog"] .modal-sheet');
      const img = document.querySelector('[data-testid="form-photo-preview"]');
      const btn = document.querySelector('[data-testid="form-photo-remove-btn"]');
      const sheetRect = sheet.getBoundingClientRect();
      const imgRect = img.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      return {
        imgHeight: imgRect.height,
        btnHeight: btnRect.height,
        btnTop: btnRect.top,
        btnBottom: btnRect.bottom,
        sheetTop: sheetRect.top,
        sheetBottom: sheetRect.bottom,
        viewportHeight: window.innerHeight,
      };
    });

    expect(addLayoutCheck.imgHeight).toBeGreaterThan(0);
    expect(addLayoutCheck.imgHeight).toBeLessThanOrEqual(120);
    expect(addLayoutCheck.btnHeight).toBeGreaterThanOrEqual(44);
    expect(addLayoutCheck.btnTop).toBeGreaterThanOrEqual(addLayoutCheck.sheetTop - 1);
    expect(addLayoutCheck.btnBottom).toBeLessThanOrEqual(addLayoutCheck.sheetBottom + 1);
    expect(addLayoutCheck.btnBottom).toBeLessThanOrEqual(addLayoutCheck.viewportHeight + 1);

    const shotDir = path.resolve('screenshots', 'stage7');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-form-photo-preview.png`),
    });

    // 不需手動捲動即可直接點移除照片
    await removeBtn.click();
    await expect(page.getByTestId('form-photo-preview-wrap')).toBeHidden();

    // 重新附圖並儲存，再測「編輯」既有含圖紀錄
    await page.getByTestId('photo-gallery-input').setInputFiles(FIXTURE_NOTE);
    await expect(page.getByTestId('form-photo-preview-wrap')).toBeVisible();
    await page.getByTestId('form-submit-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeHidden();

    const chineseCard = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    await chineseCard.getByTestId('entry-edit-btn').click();
    await expect(page.getByTestId('form-photo-preview-wrap')).toBeVisible();
    await expect
      .poll(async () => preview.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);

    const editLayoutCheck = await page.evaluate(() => {
      const sheet = document.querySelector('[data-testid="entry-form-dialog"] .modal-sheet');
      const img = document.querySelector('[data-testid="form-photo-preview"]');
      const btn = document.querySelector('[data-testid="form-photo-remove-btn"]');
      const sheetRect = sheet.getBoundingClientRect();
      const imgRect = img.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      return {
        imgHeight: imgRect.height,
        btnTop: btnRect.top,
        btnBottom: btnRect.bottom,
        sheetTop: sheetRect.top,
        sheetBottom: sheetRect.bottom,
        viewportHeight: window.innerHeight,
      };
    });

    expect(editLayoutCheck.imgHeight).toBeGreaterThan(0);
    expect(editLayoutCheck.imgHeight).toBeLessThanOrEqual(120);
    expect(editLayoutCheck.btnTop).toBeGreaterThanOrEqual(editLayoutCheck.sheetTop - 1);
    expect(editLayoutCheck.btnBottom).toBeLessThanOrEqual(editLayoutCheck.sheetBottom + 1);
    expect(editLayoutCheck.btnBottom).toBeLessThanOrEqual(editLayoutCheck.viewportHeight + 1);
  });

  test('篩選面板在 iPad 直式與 iPhone 13 預設收合、點了才展開；iPad 橫式維持展開', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    const toggleBtn = page.getByTestId('filter-bar-toggle-btn');
    const body = page.getByTestId('filter-bar-body');
    await expect(toggleBtn).toBeVisible();
    expect((await toggleBtn.boundingBox()).height).toBeGreaterThanOrEqual(44);

    if (testInfo.project.name === 'ipad-landscape-webkit') {
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
      await expect(body).toBeVisible();

      await toggleBtn.click();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
      await expect(body).toBeHidden();

      await toggleBtn.click();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
      await expect(body).toBeVisible();
    } else {
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
      await expect(body).toBeHidden();

      const shotDir = path.resolve('screenshots', 'stage7');
      fs.mkdirSync(shotDir, { recursive: true });
      await page.screenshot({
        path: path.join(shotDir, `${testInfo.project.name}-filter-collapsed.png`),
        fullPage: true,
      });

      await toggleBtn.click();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
      await expect(body).toBeVisible();

      await toggleBtn.click();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
      await expect(body).toBeHidden();
    }
  });

  test('iPad 直式與 iPhone 13「備份與還原」移至紀錄列表下方；iPad 橫式維持左側欄', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await seedEntries(page, SEED_ENTRIES);
    await page.reload();

    await expect(page.getByTestId('entry-card')).toHaveCount(3);

    const gridAreas = await page
      .locator('.editorial-layout')
      .evaluate((el) => window.getComputedStyle(el).gridTemplateAreas);
    expect(gridAreas).toContain('backup');

    const addBox = await page.getByTestId('open-add-form-btn').boundingBox();
    const listBox = await page.getByTestId('entry-list').boundingBox();
    const backupBox = await page.getByTestId('backup-panel').boundingBox();

    expect(addBox).not.toBeNull();
    expect(listBox).not.toBeNull();
    expect(backupBox).not.toBeNull();

    if (testInfo.project.name === 'ipad-landscape-webkit') {
      // 橫式雙欄：備份面板維持在左側欄，不壓到右側紀錄列表
      expect(backupBox.x + backupBox.width).toBeLessThanOrEqual(listBox.x + 2);
    } else {
      // 直式與手機單欄：新增一筆在上方，備份面板在紀錄列表下方
      expect(addBox.y).toBeLessThan(listBox.y);
      expect(backupBox.y).toBeGreaterThanOrEqual(listBox.y + listBox.height - 2);
    }

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    const shotDir = path.resolve('screenshots', 'stage7');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-layout-order.png`),
      fullPage: true,
    });
  });
});
