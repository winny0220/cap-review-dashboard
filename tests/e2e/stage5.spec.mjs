import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const CHINESE_NOTEBOOK_URL =
  'https://notebooklm.google.com/notebook/0d9a0a4b-2aed-4643-b8a4-9e9e24a948c6';
const SCIENCE_NOTEBOOK_URL =
  'https://notebooklm.google.com/notebook/d21cbeb9-492a-408a-a1e7-924107193198';
const DICT_URL = 'https://dict.concised.moe.edu.tw/';

const FIVE_SUBJECT_SEED = [
  {
    id: 's5-ch',
    type: 'question',
    subject: 'chinese',
    source: 'class',
    status: 'unresolved',
    content: '國文：〈岳陽樓記〉「微斯人，吾誰與歸」的句意與修辭。',
  },
  {
    id: 's5-en',
    type: 'mistake',
    subject: 'english',
    source: 'workbook',
    status: 'unresolved',
    content: '英文：關係代名詞 which 與 that 在逗號後的用法差別。',
  },
  {
    id: 's5-ma',
    type: 'mistake',
    subject: 'math',
    source: 'exam',
    status: 'unresolved',
    content: '數學：一元二次方程式配方法與公式解的判別式應用。',
  },
  {
    id: 's5-sc',
    type: 'question',
    subject: 'science',
    source: 'class',
    status: 'unresolved',
    content: '自然：酸鹼中和滴定時指示劑變色區間怎麼看？',
  },
  {
    id: 's5-so',
    type: 'mistake',
    subject: 'social',
    source: 'exam',
    status: 'unresolved',
    content: '社會：我國中央政府五院職權與覆議門檻比較。',
  },
];

async function mockExternalDestinations(context) {
  await context.route('https://notebooklm.google.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html lang="zh-Hant"><head><title>NotebookLM Mock</title></head><body>NotebookLM</body></html>',
    });
  });

  await context.route('https://dict.concised.moe.edu.tw/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html lang="zh-Hant"><head><title>教育部國語辭典簡編本 Mock</title></head><body>辭典</body></html>',
    });
  });
}

async function ensureAskPanelExpanded(page) {
  const toggleBtn = page.getByTestId('ask-panel-toggle-btn');
  await expect(toggleBtn).toBeVisible();
  const expanded = await toggleBtn.getAttribute('aria-expanded');
  if (expanded !== 'true') {
    await toggleBtn.click();
  }
  await expect(page.getByTestId('ask-panel-body')).toBeVisible();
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
          const ts = new Date(Date.UTC(2026, 11, 19, 10, index, 0)).toISOString();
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

test.describe('Stage 5：去提問（五科 NotebookLM、國文查辭典、集中設定與卡片快捷）', () => {
  test('五科「去提問」面板在 iPad 直式與 iPhone 13 預設收合、點了才展開；iPad 橫式維持展開', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    const panel = page.getByTestId('ask-panel');
    const toggleBtn = page.getByTestId('ask-panel-toggle-btn');
    const body = page.getByTestId('ask-panel-body');

    await expect(panel).toBeVisible();
    await expect(toggleBtn).toBeVisible();

    const toggleBox = await toggleBtn.boundingBox();
    expect(toggleBox).not.toBeNull();
    expect(toggleBox.height).toBeGreaterThanOrEqual(44);

    if (testInfo.project.name === 'ipad-landscape-webkit') {
      // iPad 橫式維持展開
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
      await expect(body).toBeVisible();

      // 手動點擊也可收合與再展開
      await toggleBtn.click();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
      await expect(body).toBeHidden();

      await toggleBtn.click();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
      await expect(body).toBeVisible();
    } else {
      // iPad 直式與 iPhone 13 預設收合
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
      await expect(body).toBeHidden();

      const shotDir = path.resolve('screenshots', 'stage5');
      fs.mkdirSync(shotDir, { recursive: true });
      await page.screenshot({
        path: path.join(shotDir, `${testInfo.project.name}-ask-panel-collapsed.png`),
        fullPage: true,
      });

      // 點了才展開
      await toggleBtn.click();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
      await expect(body).toBeVisible();

      // 再點可收合回去
      await toggleBtn.click();
      await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
      await expect(body).toBeHidden();
    }
  });

  test('五科「去提問」面板完整呈現、按鈕符合觸控高度且無水平溢位', async ({ page }, testInfo) => {
    await page.goto('/');
    await ensureAskPanelExpanded(page);

    for (const subjectId of ['chinese', 'english', 'math', 'science', 'social']) {
      await expect(page.getByTestId(`ask-subject-${subjectId}`)).toBeVisible();
    }

    const chineseAsk = page.getByTestId('ask-link-chinese');
    const chineseDict = page.getByTestId('ask-extra-chinese-dictionary');
    const englishPending = page.getByTestId('ask-pending-english');
    const mathPending = page.getByTestId('ask-pending-math');
    const sciencePending = page.getByTestId('ask-pending-science');
    const socialPending = page.getByTestId('ask-pending-social');

    await expect(chineseAsk).toBeVisible();
    await expect(chineseAsk).toContainText('去提問');
    await expect(chineseDict).toBeVisible();
    await expect(chineseDict).toContainText('查辭典');
    await expect(page.getByTestId('ask-link-science')).toHaveCount(0);

    for (const pendingBtn of [englishPending, mathPending, sciencePending, socialPending]) {
      await expect(pendingBtn).toBeVisible();
      await expect(pendingBtn).toContainText('準備中');
      await expect(pendingBtn).toBeDisabled();
    }

    // 確認所有可互動按鈕／連結高度 >= 44px
    for (const control of [
      chineseAsk,
      chineseDict,
      englishPending,
      mathPending,
      sciencePending,
      socialPending,
    ]) {
      const box = await control.boundingBox();
      expect(box).not.toBeNull();
      expect(box.height).toBeGreaterThanOrEqual(44);
    }

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    const shotDir = path.resolve('screenshots', 'stage5');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-ask-panel-expanded.png`),
      fullPage: true,
    });
  });

  test('國文「去提問」按鈕在新分頁開啟對應 NotebookLM 且原頁不動', async ({ page, context }) => {
    await mockExternalDestinations(context);
    await page.goto('/');
    await ensureAskPanelExpanded(page);

    const initialUrl = page.url();
    const chineseAsk = page.getByTestId('ask-link-chinese');

    await expect(chineseAsk).toHaveAttribute('href', CHINESE_NOTEBOOK_URL);
    await expect(chineseAsk).toHaveAttribute('target', '_blank');
    const rel = (await chineseAsk.getAttribute('rel')) || '';
    expect(rel).toContain('noopener');
    expect(rel).toContain('noreferrer');

    const [popup] = await Promise.all([
      context.waitForEvent('page'),
      chineseAsk.click(),
    ]);
    await popup.waitForLoadState('domcontentloaded');
    expect(popup.url()).toBe(CHINESE_NOTEBOOK_URL);
    expect(page.url()).toBe(initialUrl);
    await popup.close();
  });

  test('自然顯示「準備中」且無「去提問」連結，點擊不跳走也不開啟新分頁', async ({ page, context }) => {
    await page.goto('/');
    await ensureAskPanelExpanded(page);

    const initialUrl = page.url();
    await expect(page.getByTestId('ask-link-science')).toHaveCount(0);

    const sciencePending = page.getByTestId('ask-pending-science');
    await expect(sciencePending).toBeVisible();
    await expect(sciencePending).toContainText('準備中');
    await expect(sciencePending).toBeDisabled();
    await expect(sciencePending).toHaveAttribute('aria-disabled', 'true');

    const tagName = await sciencePending.evaluate((el) => el.tagName.toLowerCase());
    expect(tagName).toBe('button');

    await sciencePending.click({ force: true });
    await page.waitForTimeout(150);
    expect(context.pages().length).toBe(1);
    expect(page.url()).toBe(initialUrl);
  });

  test('國文「查辭典」按鈕在新分頁開啟教育部辭典，且僅國文列顯示', async ({ page, context }) => {
    await mockExternalDestinations(context);
    await page.goto('/');
    await ensureAskPanelExpanded(page);

    const initialUrl = page.url();
    const dictLink = page.getByTestId('ask-extra-chinese-dictionary');

    await expect(dictLink).toBeVisible();
    await expect(dictLink).toHaveAttribute('href', DICT_URL);
    await expect(dictLink).toHaveAttribute('target', '_blank');
    const rel = (await dictLink.getAttribute('rel')) || '';
    expect(rel).toContain('noopener');
    expect(rel).toContain('noreferrer');

    // 其他四科列不應出現查辭典按鈕
    for (const subjectId of ['english', 'math', 'science', 'social']) {
      const row = page.getByTestId(`ask-subject-${subjectId}`);
      await expect(row.locator('[data-testid^="ask-extra-"]')).toHaveCount(0);
    }

    const [popup] = await Promise.all([
      context.waitForEvent('page'),
      dictLink.click(),
    ]);
    await popup.waitForLoadState('domcontentloaded');
    expect(popup.url()).toBe(DICT_URL);
    expect(page.url()).toBe(initialUrl);
    await popup.close();
  });

  test('英文、數學、自然、社會「準備中」按了不會跳走且不開啟新分頁', async ({ page, context }) => {
    await page.goto('/');
    await ensureAskPanelExpanded(page);

    const initialUrl = page.url();

    for (const subjectId of ['english', 'math', 'science', 'social']) {
      await expect(page.getByTestId(`ask-link-${subjectId}`)).toHaveCount(0);

      const pendingBtn = page.getByTestId(`ask-pending-${subjectId}`);
      await expect(pendingBtn).toBeVisible();
      await expect(pendingBtn).toContainText('準備中');
      await expect(pendingBtn).toBeDisabled();
      await expect(pendingBtn).toHaveAttribute('aria-disabled', 'true');

      const tagName = await pendingBtn.evaluate((el) => el.tagName.toLowerCase());
      expect(tagName).toBe('button');

      // 嘗試點擊停用按鈕，確認不跳頁也不開新分頁
      await pendingBtn.click({ force: true });
      await page.waitForTimeout(150);
      expect(context.pages().length).toBe(1);
      expect(page.url()).toBe(initialUrl);
    }
  });

  test('僅國文卡片底部顯示「去提問」與「查辭典」且可新分頁開啟；英數自社卡片不顯示', async ({
    page,
    context,
  }, testInfo) => {
    await mockExternalDestinations(context);
    await page.goto('/');
    await seedEntries(page, FIVE_SUBJECT_SEED);
    await page.reload();

    await expect(page.getByTestId('entry-card')).toHaveCount(5);
    const initialUrl = page.url();

    // 國文卡片：有「去提問」與「查辭典」
    const chineseCard = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    const chAskLink = chineseCard.getByTestId('entry-ask-link');
    const chDictLink = chineseCard.getByTestId('entry-extra-link-dictionary');

    await expect(chAskLink).toBeVisible();
    await expect(chAskLink).toContainText('去提問');
    await expect(chAskLink).toHaveAttribute('href', CHINESE_NOTEBOOK_URL);
    await expect(chAskLink).toHaveAttribute('target', '_blank');
    expect((await chAskLink.getAttribute('rel')) || '').toContain('noopener');
    expect((await chAskLink.boundingBox()).height).toBeGreaterThanOrEqual(44);

    await expect(chDictLink).toBeVisible();
    await expect(chDictLink).toContainText('查辭典');
    await expect(chDictLink).toHaveAttribute('href', DICT_URL);
    await expect(chDictLink).toHaveAttribute('target', '_blank');
    expect((await chDictLink.getAttribute('rel')) || '').toContain('noopener');
    expect((await chDictLink.boundingBox()).height).toBeGreaterThanOrEqual(44);

    // 英文、數學、自然、社會卡片：不顯示「去提問」、「查辭典」或「準備中」
    for (const subjectId of ['english', 'math', 'science', 'social']) {
      const card = page.locator(`[data-testid="entry-card"][data-subject="${subjectId}"]`);
      await expect(card.getByTestId('entry-ask-link')).toHaveCount(0);
      await expect(card.locator('[data-testid^="entry-extra-link-"]')).toHaveCount(0);
      await expect(card.locator('.entry-card-actions')).not.toContainText('準備中');
    }

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    const shotDir = path.resolve('screenshots', 'stage5');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-card-ask-actions.png`),
      fullPage: true,
    });

    // 實際點擊國文卡片底部的兩個連結驗證新分頁開啟
    const [chAskPopup] = await Promise.all([
      context.waitForEvent('page'),
      chAskLink.click(),
    ]);
    await chAskPopup.waitForLoadState('domcontentloaded');
    expect(chAskPopup.url()).toBe(CHINESE_NOTEBOOK_URL);
    expect(page.url()).toBe(initialUrl);
    await chAskPopup.close();

    const [chDictPopup] = await Promise.all([
      context.waitForEvent('page'),
      chDictLink.click(),
    ]);
    await chDictPopup.waitForLoadState('domcontentloaded');
    expect(chDictPopup.url()).toBe(DICT_URL);
    expect(page.url()).toBe(initialUrl);
    await chDictPopup.close();
  });
});
