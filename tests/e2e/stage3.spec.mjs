import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { ensureFilterBarExpanded } from './helpers/filterBar.mjs';

const FIXTURE_NOTE = path.resolve('tests', 'fixtures', 'sample-note-2.png');

const SEVEN_ENTRIES = [
  {
    id: 's3-1',
    type: 'question',
    subject: 'chinese',
    source: 'class',
    status: 'unresolved',
    content: '國文上課疑問：借代與轉化修辭怎麼區分？',
  },
  {
    id: 's3-2',
    type: 'mistake',
    subject: 'chinese',
    source: 'exam',
    status: 'understood',
    content: '國文考卷錯題：絕句對仗與押韻規則（已訂正懂了）。',
  },
  {
    id: 's3-3',
    type: 'mistake',
    subject: 'english',
    source: 'workbook',
    status: 'unresolved',
    content: '英文練習本錯題：關係代名詞 which 與 that 限制用法。',
  },
  {
    id: 's3-4',
    type: 'mistake',
    subject: 'math',
    source: 'exam',
    status: 'unresolved',
    content: '數學考卷錯題：二次函數頂點式平移方向寫反。',
  },
  {
    id: 's3-5',
    type: 'question',
    subject: 'math',
    source: 'workbook',
    status: 'understood',
    content: '數學練習本疑問：三角形內心到三邊等距證明（已懂）。',
  },
  {
    id: 's3-6',
    type: 'question',
    subject: 'science',
    source: 'class',
    status: 'unresolved',
    content: '自然上課疑問：酸鹼中和放熱與溫度變化曲線。',
  },
  {
    id: 's3-7',
    type: 'mistake',
    subject: 'social',
    source: 'exam',
    status: 'understood',
    content: '社會考卷錯題：中央政府五院職權區分（已懂）。',
  },
];

async function seedEntriesToDb(page, entries) {
  await page.evaluate(async (items) => {
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('cap-review-dashboard-db', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('entries', 'readwrite');
        const store = tx.objectStore('entries');
        items.forEach((item, index) => {
          const ts = new Date(Date.UTC(2026, 11, 18, 8, index, 0)).toISOString();
          store.put({
            id: item.id,
            type: item.type,
            subject: item.subject,
            source: item.source,
            content: item.content,
            status: item.status,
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
  }, entries);
}

test.describe('Stage 3：列表與篩選（類型、科目、來源、狀態與跨篩選新增提示）', () => {
  test('篩選列具備類型、五科、三種來源與兩種狀態按鈕，無水平溢位且符合觸控高度', async ({ page }) => {
    await page.goto('/');

    const filterBar = page.getByTestId('filter-bar');
    await expect(filterBar).toBeVisible();
    await ensureFilterBarExpanded(page);

    // 類型（全部＋疑問／錯題）
    await expect(page.getByTestId('filter-type-all')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('filter-type-question')).toContainText('疑問');
    await expect(page.getByTestId('filter-type-mistake')).toContainText('錯題');

    // 科目（全部＋五科）
    await expect(page.getByTestId('filter-subject-all')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('filter-subject-chinese')).toContainText('國文');
    await expect(page.getByTestId('filter-subject-english')).toContainText('英文');
    await expect(page.getByTestId('filter-subject-math')).toContainText('數學');
    await expect(page.getByTestId('filter-subject-science')).toContainText('自然');
    await expect(page.getByTestId('filter-subject-social')).toContainText('社會');

    // 來源（全部＋上課／練習本／考卷）
    await expect(page.getByTestId('filter-source-all')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('filter-source-class')).toContainText('上課');
    await expect(page.getByTestId('filter-source-workbook')).toContainText('練習本');
    await expect(page.getByTestId('filter-source-exam')).toContainText('考卷');

    // 狀態（全部＋還沒懂／懂了）
    await expect(page.getByTestId('filter-status-all')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('filter-status-unresolved')).toContainText('還沒懂');
    await expect(page.getByTestId('filter-status-understood')).toContainText('懂了');

    // 確認觸控高度與無水平溢位
    for (const id of [
      'filter-type-mistake',
      'filter-subject-chinese',
      'filter-source-exam',
      'filter-status-unresolved',
    ]) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box).not.toBeNull();
      expect(box.height).toBeGreaterThanOrEqual(44);
    }

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('依五科個別篩選皆篩得出正確筆數與對應科目卡片', async ({ page }, testInfo) => {
    await page.goto('/');
    await seedEntriesToDb(page, SEVEN_ENTRIES);
    await page.reload();

    await expect(page.getByTestId('entry-card')).toHaveCount(7);
    await expect(page.getByTestId('entry-count')).toContainText('7');
    await ensureFilterBarExpanded(page);

    const expectedBySubject = [
      ['chinese', 2],
      ['english', 1],
      ['math', 2],
      ['science', 1],
      ['social', 1],
    ];

    for (const [subject, expectedCount] of expectedBySubject) {
      await page.getByTestId(`filter-subject-${subject}`).click();
      await expect(page.getByTestId(`filter-subject-${subject}`)).toHaveAttribute('aria-checked', 'true');
      await expect(page.getByTestId('entry-card')).toHaveCount(expectedCount);
      await expect(page.getByTestId('entry-count')).toContainText(String(expectedCount));

      const matchingCards = page.locator(`[data-testid="entry-card"][data-subject="${subject}"]`);
      await expect(matchingCards).toHaveCount(expectedCount);

      if (subject === 'math') {
        const shotDir = path.resolve('screenshots', 'stage3');
        fs.mkdirSync(shotDir, { recursive: true });
        await page.screenshot({
          path: path.join(shotDir, `${testInfo.project.name}-filter-math.png`),
          fullPage: true,
        });
      }
    }

    await page.getByTestId('filter-subject-all').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(7);
    await expect(page.getByTestId('entry-count')).toContainText('7');
    await ensureFilterBarExpanded(page);
  });

  test('依類型（疑問／錯題）、來源（上課／練習本／考卷）與狀態（還沒懂／懂了）篩選皆得出正確筆數', async ({ page }) => {
    await page.goto('/');
    await seedEntriesToDb(page, SEVEN_ENTRIES);
    await page.reload();
    await ensureFilterBarExpanded(page);

    // 類型篩選：疑問 3 筆、錯題 4 筆
    await page.getByTestId('filter-type-question').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(3);
    await expect(page.getByTestId('entry-count')).toContainText('3');
    await expect(
      page.locator('[data-testid="entry-card"][data-type="question"]'),
    ).toHaveCount(3);

    await page.getByTestId('filter-type-mistake').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(4);
    await expect(page.getByTestId('entry-count')).toContainText('4');
    await expect(
      page.locator('[data-testid="entry-card"][data-type="mistake"]'),
    ).toHaveCount(4);

    await page.getByTestId('filter-type-all').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(7);

    // 來源篩選：上課 2 筆、練習本 2 筆、考卷 3 筆
    const expectedBySource = [
      ['class', 2],
      ['workbook', 2],
      ['exam', 3],
    ];

    for (const [source, expectedCount] of expectedBySource) {
      await page.getByTestId(`filter-source-${source}`).click();
      await expect(page.getByTestId('entry-card')).toHaveCount(expectedCount);
      await expect(page.getByTestId('entry-count')).toContainText(String(expectedCount));
      await expect(
        page.locator(`[data-testid="entry-card"][data-source="${source}"]`),
      ).toHaveCount(expectedCount);
    }

    await page.getByTestId('filter-source-all').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(7);

    // 狀態篩選：還沒懂 4 筆、懂了 3 筆
    await page.getByTestId('filter-status-unresolved').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(4);
    await expect(page.getByTestId('entry-count')).toContainText('4');
    await expect(
      page.locator('[data-testid="entry-card"][data-status="unresolved"]'),
    ).toHaveCount(4);

    await page.getByTestId('filter-status-understood').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(3);
    await expect(page.getByTestId('entry-count')).toContainText('3');
    await expect(
      page.locator('[data-testid="entry-card"][data-status="understood"]'),
    ).toHaveCount(3);
  });

  test('多條件複合篩選（含數學＋錯題）、無符合結果友善提示與一鍵重設篩選', async ({ page }, testInfo) => {
    await page.goto('/');
    await seedEntriesToDb(page, SEVEN_ENTRIES);
    await page.reload();
    await ensureFilterBarExpanded(page);

    // 數學 + 錯題 => 僅 s3-4（1 筆）
    await page.getByTestId('filter-subject-math').click();
    await page.getByTestId('filter-type-mistake').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(1);
    await expect(page.getByTestId('entry-count')).toContainText('1');
    await expect(page.getByTestId('entry-content')).toContainText('二次函數頂點式');

    // 數學 + 疑問 => 僅 s3-5（1 筆）
    await page.getByTestId('filter-type-question').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(1);
    await expect(page.getByTestId('entry-content')).toContainText('三角形內心');

    // 切回類型全部，改測試 數學 + 考卷 + 懂了 => 0 筆，顯示篩選無結果提示（非初次空狀態）
    await page.getByTestId('filter-type-all').click();
    await page.getByTestId('filter-source-exam').click();
    await page.getByTestId('filter-status-understood').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(0);
    await expect(page.getByTestId('entry-count')).toContainText('0');
    await expect(page.getByTestId('filter-empty-state')).toBeVisible();
    await expect(page.getByTestId('empty-state')).toBeHidden();

    const shotDir = path.resolve('screenshots', 'stage3');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-filter-empty.png`),
      fullPage: true,
    });

    // 點一鍵重設篩選回到全部 7 筆
    await page.getByTestId('filter-reset-btn').click();
    await expect(page.getByTestId('filter-type-all')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('filter-subject-all')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('filter-source-all')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('filter-status-all')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('filter-empty-state')).toBeHidden();
    await expect(page.getByTestId('entry-card')).toHaveCount(7);
  });

  test('在有篩選條件時新增不符合條件的紀錄，存檔後顯示提示並可點「顯示全部」看到該筆', async ({ page }, testInfo) => {
    await page.goto('/');
    await seedEntriesToDb(page, SEVEN_ENTRIES);
    await page.reload();
    await ensureFilterBarExpanded(page);

    // 先篩選「數學」（2 筆）
    await page.getByTestId('filter-subject-math').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(2);

    // 在篩選「數學」的狀態下新增一筆「國文」紀錄
    const newChineseContent = '剛新增的國文文言文虛字整理問題。';
    await page.getByTestId('open-add-form-btn').click();
    await page.getByTestId('form-type-question').click();
    await page.getByTestId('form-subject-chinese').click();
    await page.getByTestId('form-source-class').click();
    await page.getByTestId('form-content-input').fill(newChineseContent);
    await page.getByTestId('form-submit-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeHidden();

    // 列表仍維持數學 2 筆，且出現提示橫幅＋「顯示全部」按鈕
    await expect(page.getByTestId('entry-card')).toHaveCount(2);
    const notice = page.getByTestId('filtered-save-notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('已儲存到國文');
    await expect(notice).toContainText('目前篩選為數學');

    const showAllBtn = page.getByTestId('filtered-save-show-all-btn');
    await expect(showAllBtn).toBeVisible();
    await expect(showAllBtn).toContainText('顯示全部');
    const showAllBox = await showAllBtn.boundingBox();
    expect(showAllBox).not.toBeNull();
    expect(showAllBox.height).toBeGreaterThanOrEqual(44);

    // 拍攝提示橫幅截圖
    const shotDir = path.resolve('screenshots', 'stage3');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-filtered-save-notice.png`),
      fullPage: true,
    });

    // 點「顯示全部」後，提示消失、篩選歸零，並顯示包含剛新增國文紀錄在內的全部 8 筆
    await showAllBtn.click();
    await expect(notice).toBeHidden();
    await expect(page.getByTestId('filter-subject-all')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('entry-card')).toHaveCount(8);
    await expect(
      page.locator('[data-testid="entry-card"][data-subject="chinese"]', { hasText: newChineseContent }),
    ).toHaveCount(1);
  });

  test('含照片紀錄在切換篩選條件後仍正常顯示照片不破圖', async ({ page }) => {
    await page.goto('/');

    for (const [subject, text] of [
      ['chinese', '國文含照片篩選測試'],
      ['math', '數學含照片篩選測試'],
    ]) {
      await page.getByTestId('open-add-form-btn').click();
      await page.getByTestId(`form-subject-${subject}`).click();
      await page.getByTestId('form-content-input').fill(text);
      await page.getByTestId('photo-gallery-input').setInputFiles(FIXTURE_NOTE);
      await expect(page.getByTestId('form-photo-preview')).toBeVisible();
      await page.getByTestId('form-submit-btn').click();
      await expect(page.getByTestId('entry-form-dialog')).toBeHidden();
    }

    await ensureFilterBarExpanded(page);
    await page.getByTestId('filter-subject-chinese').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(1);
    const chineseImg = page.getByTestId('entry-photo-img');
    await expect
      .poll(async () => chineseImg.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);

    await page.getByTestId('filter-subject-math').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(1);
    const mathImg = page.getByTestId('entry-photo-img');
    await expect
      .poll(async () => mathImg.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);

    await page.getByTestId('filter-subject-all').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(2);
    await expect(page.getByTestId('entry-photo-img')).toHaveCount(2);
  });
});
