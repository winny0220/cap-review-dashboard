import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { ensureFilterBarExpanded } from './helpers/filterBar.mjs';

const FIXTURE_LARGE = path.resolve('tests', 'fixtures', 'large-problem.png');
const FIXTURE_NOTE = path.resolve('tests', 'fixtures', 'sample-note-2.png');

const CHINESE_NOTEBOOK_URL =
  'https://notebooklm.google.com/notebook/0d9a0a4b-2aed-4643-b8a4-9e9e24a948c6';
const DICT_URL = 'https://dict.concised.moe.edu.tw/';

const FIVE_SUBJECT_INTEGRATION = [
  {
    type: 'question',
    subject: 'chinese',
    source: 'class',
    content: '國文整合測試：〈桃花源記〉「不足為外人道也」的語氣與詞義。',
    photo: FIXTURE_LARGE,
  },
  {
    type: 'mistake',
    subject: 'english',
    source: 'workbook',
    content: '英文整合測試：使役動詞 make / have / let 後面接原形與過去分詞的差別。',
    photo: null,
  },
  {
    type: 'mistake',
    subject: 'math',
    source: 'exam',
    content: '數學整合測試：圓冪定理割線乘積相等的輔助線做法。',
    photo: null,
  },
  {
    type: 'question',
    subject: 'science',
    source: 'class',
    content: '自然整合測試：凸透鏡物距在焦點與兩倍焦距之間的成像性質。',
    photo: FIXTURE_NOTE,
  },
  {
    type: 'mistake',
    subject: 'social',
    source: 'exam',
    content: '社會整合測試：台灣清領前期與後期開港通商後產業變化比較。',
    photo: null,
  },
];

async function mockExternalDestinations(context) {
  await context.route('https://notebooklm.google.com/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html lang="zh-Hant"><head><title>NotebookLM Mock</title></head><body>OK</body></html>',
    });
  });

  await context.route('https://dict.concised.moe.edu.tw/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: '<!doctype html><html lang="zh-Hant"><head><title>辭典 Mock</title></head><body>OK</body></html>',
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

async function seedDatabase(page, { entries = [], meta = [] } = {}) {
  await page.evaluate(
    async ({ entriesToSeed, metaToSeed }) => {
      await new Promise((resolve, reject) => {
        const req = indexedDB.open('cap-review-dashboard-db', 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(['entries', 'meta'], 'readwrite');
          const entryStore = tx.objectStore('entries');
          const metaStore = tx.objectStore('meta');
          entriesToSeed.forEach((item, index) => {
            const fallbackTs = new Date(Date.UTC(2026, 11, 19, 8, index, 0)).toISOString();
            entryStore.put({
              id: item.id,
              type: item.type,
              subject: item.subject,
              source: item.source,
              content: item.content,
              status: item.status || 'unresolved',
              ownWords: item.ownWords || '',
              photoId: item.photoId ?? null,
              createdAt: item.createdAt || fallbackTs,
              updatedAt: item.updatedAt || item.createdAt || fallbackTs,
            });
          });
          metaToSeed.forEach((m) => metaStore.put(m));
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
    },
    { entriesToSeed: entries, metaToSeed: meta },
  );
}

async function clearDatabase(page) {
  await page.evaluate(async () => {
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('cap-review-dashboard-db', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(['entries', 'photos', 'meta'], 'readwrite');
        tx.objectStore('entries').clear();
        tx.objectStore('photos').clear();
        tx.objectStore('meta').clear();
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
  });
}

async function addEntryThroughUI(page, item) {
  await page.getByTestId('open-add-form-btn').click();
  await expect(page.getByTestId('entry-form-dialog')).toBeVisible();
  await page.getByTestId(`form-type-${item.type}`).click();
  await page.getByTestId(`form-subject-${item.subject}`).click();
  await page.getByTestId(`form-source-${item.source}`).click();
  await page.getByTestId('form-content-input').fill(item.content);
  if (item.photo) {
    await page.getByTestId('photo-gallery-input').setInputFiles(item.photo);
    await expect(page.getByTestId('form-photo-preview')).toBeVisible();
  }
  await page.getByTestId('form-submit-btn').click();
  await expect(page.getByTestId('entry-form-dialog')).toBeHidden();
}

test.describe('Stage 6：匯出還原備份、7 天提醒、加入主畫面與全功能整合', () => {
  test('匯出備份下載單一含日期 JSON 檔（含五科紀錄與照片），不外傳任何資料且版面無溢位', async ({
    page,
  }, testInfo) => {
    const externalRequests = [];
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith('http://127.0.0.1') && !url.startsWith('blob:') && !url.startsWith('data:')) {
        externalRequests.push(url);
      }
    });

    await page.goto('/');

    // 建立國文（含照片）與另外四科紀錄
    await addEntryThroughUI(page, FIVE_SUBJECT_INTEGRATION[0]);
    await seedDatabase(page, {
      entries: FIVE_SUBJECT_INTEGRATION.slice(1).map((item, idx) => ({
        id: `s6-exp-${idx}`,
        ...item,
      })),
    });
    await page.reload();
    await expect(page.getByTestId('entry-card')).toHaveCount(5);

    const exportBtn = page.getByTestId('backup-export-btn');
    const importBtn = page.getByTestId('backup-import-btn');
    await expect(exportBtn).toBeVisible();
    await expect(importBtn).toBeVisible();
    expect((await exportBtn.boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await importBtn.boundingBox()).height).toBeGreaterThanOrEqual(44);

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      exportBtn.click(),
    ]);

    const suggested = download.suggestedFilename();
    expect(suggested).toMatch(/^錯題本備份_\d{4}-\d{2}-\d{2}\.json$/);

    const savedPath = testInfo.outputPath('exported-backup.json');
    await download.saveAs(savedPath);

    const backupData = JSON.parse(fs.readFileSync(savedPath, 'utf8'));
    expect(backupData.app).toBe('cap-review-dashboard');
    expect(backupData.schemaVersion).toBe(1);
    expect(backupData.entries).toHaveLength(5);
    expect(backupData.photos).toHaveLength(1);
    expect(typeof backupData.photos[0].dataBase64).toBe('string');
    expect(backupData.photos[0].dataBase64.length).toBeGreaterThan(100);

    // 嚴格確認沒有任何外部上傳請求
    expect(externalRequests).toEqual([]);
    await expect(page.getByTestId('backup-feedback')).toBeVisible();
  });

  test('還原備份遇到格式錯誤的檔案會顯示提示，且完全不動到現有資料', async ({
    page,
  }, testInfo) => {
    await page.goto('/');
    await seedDatabase(page, {
      entries: [
        {
          id: 'keep-1',
          type: 'question',
          subject: 'chinese',
          source: 'class',
          content: '原本保留的國文紀錄',
        },
        {
          id: 'keep-2',
          type: 'mistake',
          subject: 'math',
          source: 'exam',
          content: '原本保留的數學紀錄',
        },
      ],
    });
    await page.reload();
    await expect(page.getByTestId('entry-card')).toHaveCount(2);

    // 情境 A：損毀的非 JSON 檔案
    const brokenPath = testInfo.outputPath('broken.json');
    fs.writeFileSync(brokenPath, '這不是合法的 JSON 內容 {{{', 'utf8');
    await page.getByTestId('backup-import-input').setInputFiles(brokenPath);

    const feedback = page.getByTestId('backup-feedback');
    await expect(feedback).toBeVisible();
    await expect(feedback).toHaveAttribute('data-state', 'error');
    await expect(page.getByTestId('restore-confirm-dialog')).toBeHidden();
    await expect(page.getByTestId('entry-card')).toHaveCount(2);

    // 情境 B：JSON 合法但結構錯誤（非本系統備份檔）
    const wrongSchemaPath = testInfo.outputPath('wrong-schema.json');
    fs.writeFileSync(
      wrongSchemaPath,
      JSON.stringify({ app: 'someone-else', schemaVersion: 1, entries: [], photos: [] }),
      'utf8',
    );
    await page.getByTestId('backup-import-input').setInputFiles(wrongSchemaPath);

    await expect(feedback).toBeVisible();
    await expect(feedback).toHaveAttribute('data-state', 'error');
    await expect(page.getByTestId('restore-confirm-dialog')).toBeHidden();

    // 重整確認原 2 筆資料絲毫未動
    await page.reload();
    await expect(page.getByTestId('entry-card')).toHaveCount(2);
    await expect(page.locator('[data-testid="entry-card"][data-subject="chinese"]')).toContainText(
      '原本保留的國文紀錄',
    );
    await expect(page.locator('[data-testid="entry-card"][data-subject="math"]')).toContainText(
      '原本保留的數學紀錄',
    );
  });

  test('有現有資料時還原會跳出覆蓋確認（取消保留原資料、確認後完整切換為備份內容）', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    // 先做一份包含自然照片的新備份檔
    await addEntryThroughUI(page, FIVE_SUBJECT_INTEGRATION[3]);
    const [prepDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('backup-export-btn').click(),
    ]);
    const targetBackupPath = testInfo.outputPath('target-restore.json');
    await prepDownload.saveAs(targetBackupPath);

    // 清空後塞入不同的一筆「舊資料」
    await clearDatabase(page);
    await seedDatabase(page, {
      entries: [
        {
          id: 'old-en-1',
          type: 'mistake',
          subject: 'english',
          source: 'workbook',
          content: '本機原本存在的舊英文紀錄',
        },
      ],
    });
    await page.reload();
    await expect(page.getByTestId('entry-card')).toHaveCount(1);
    await expect(page.getByTestId('entry-card')).toContainText('本機原本存在的舊英文紀錄');

    // 選擇備份檔 => 跳出覆蓋確認彈窗
    await page.getByTestId('backup-import-input').setInputFiles(targetBackupPath);
    const confirmDialog = page.getByTestId('restore-confirm-dialog');
    await expect(confirmDialog).toBeVisible();

    const shotDir = path.resolve('screenshots', 'stage6');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-restore-confirm.png`),
    });

    // 先點「取消」=> 關閉彈窗且舊資料完整保留
    await page.getByTestId('restore-cancel-btn').click();
    await expect(confirmDialog).toBeHidden();
    await expect(page.getByTestId('entry-card')).toHaveCount(1);
    await expect(page.getByTestId('entry-card')).toContainText('本機原本存在的舊英文紀錄');

    // 再選一次並點「確認覆蓋還原」=> 內容切換為備份的自然紀錄與照片
    await page.getByTestId('backup-import-input').setInputFiles(targetBackupPath);
    await expect(confirmDialog).toBeVisible();
    await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('restore-confirm-btn').click(),
    ]);
    await expect(confirmDialog).toBeHidden();

    await expect(page.getByTestId('entry-card')).toHaveCount(1);
    await expect(page.locator('[data-testid="entry-card"][data-subject="science"]')).toContainText(
      '凸透鏡物距',
    );

    // 重整確認照片與紀錄皆已寫入資料庫
    await page.reload();
    const scienceCard = page.locator('[data-testid="entry-card"][data-subject="science"]');
    await expect(scienceCard).toBeVisible();
    const img = scienceCard.getByTestId('entry-photo-img');
    await expect(img).toBeVisible();
    await expect
      .poll(async () => img.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);
  });

  test('覆蓋還原按「確認覆蓋還原」後、寫入前會自動下載「_還原前」舊資料備份檔', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    // 先產生一份將用來覆蓋的新備份檔（內容為數學）
    await seedDatabase(page, {
      entries: [
        {
          id: 'incoming-math',
          type: 'mistake',
          subject: 'math',
          source: 'exam',
          content: '新備份檔裡的數學題目',
        },
      ],
    });
    await page.reload();

    const [incomingDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('backup-export-btn').click(),
    ]);
    const incomingPath = testInfo.outputPath('incoming-new.json');
    await incomingDownload.saveAs(incomingPath);

    // 把本機資料換成「覆蓋前原本的國文與社會紀錄」
    await clearDatabase(page);
    await seedDatabase(page, {
      entries: [
        {
          id: 'before-ch',
          type: 'question',
          subject: 'chinese',
          source: 'class',
          content: '覆蓋前原本的國文重點紀錄',
        },
        {
          id: 'before-so',
          type: 'mistake',
          subject: 'social',
          source: 'workbook',
          content: '覆蓋前原本的社會重點紀錄',
        },
      ],
    });
    await page.reload();
    await expect(page.getByTestId('entry-card')).toHaveCount(2);

    // 選入新備份檔並按「確認覆蓋還原」，攔截自動下載的 _還原前 安全備份
    await page.getByTestId('backup-import-input').setInputFiles(incomingPath);
    await expect(page.getByTestId('restore-confirm-dialog')).toBeVisible();

    const [preRestoreDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('restore-confirm-btn').click(),
    ]);

    const preRestoreFilename = preRestoreDownload.suggestedFilename();
    expect(preRestoreFilename).toMatch(/^錯題本備份_\d{4}-\d{2}-\d{2}_還原前\.json$/);

    const preRestorePath = testInfo.outputPath('pre-restore-safety.json');
    await preRestoreDownload.saveAs(preRestorePath);

    const safetyPayload = JSON.parse(fs.readFileSync(preRestorePath, 'utf8'));
    expect(safetyPayload.app).toBe('cap-review-dashboard');
    expect(safetyPayload.entries).toHaveLength(2);
    const savedContents = safetyPayload.entries.map((item) => item.content);
    expect(savedContents).toContain('覆蓋前原本的國文重點紀錄');
    expect(savedContents).toContain('覆蓋前原本的社會重點紀錄');

    // 同時確認畫面上已經切換為新備份的數學紀錄
    await expect(page.getByTestId('entry-card')).toHaveCount(1);
    await expect(page.getByTestId('entry-card')).toContainText('新備份檔裡的數學題目');
  });

  test('有紀錄且超過 7 天未備份時顯示溫和提醒，可關閉，匯出備份後提醒消失且重整不重現', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
    await seedDatabase(page, {
      entries: [
        {
          id: 'old-reminder-1',
          type: 'question',
          subject: 'chinese',
          source: 'class',
          content: '超過 7 天還沒備份的紀錄',
          createdAt: tenDaysAgo,
          updatedAt: tenDaysAgo,
        },
      ],
      meta: [{ key: 'lastBackupAt', value: tenDaysAgo }],
    });
    await page.reload();

    const reminderBanner = page.getByTestId('backup-reminder-banner');
    await expect(reminderBanner).toBeVisible();
    await expect(page.getByTestId('backup-reminder-text')).toContainText('7 天');

    const shotDir = path.resolve('screenshots', 'stage6');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-backup-reminder.png`),
      fullPage: true,
    });

    // 點「先關閉」=> 當次立即隱藏
    await page.getByTestId('backup-reminder-dismiss-btn').click();
    await expect(reminderBanner).toBeHidden();

    // 重新整理因尚未備份，提醒應再次出現
    await page.reload();
    await expect(reminderBanner).toBeVisible();

    // 透過提醒橫幅上的「立即匯出備份」完成備份 => 提醒立刻消失
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('backup-reminder-export-btn').click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^錯題本備份_\d{4}-\d{2}-\d{2}\.json$/);
    await expect(reminderBanner).toBeHidden();

    // 重整頁面後因已剛備份完，提醒不再出現
    await page.reload();
    await expect(reminderBanner).toBeHidden();
  });

  test('Safari 加入主畫面標籤、manifest.webmanifest 與三尺寸 PNG 圖示皆可正常載入', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page).toHaveTitle('國三生複習儀表板');
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute(
      'content',
      'yes',
    );
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute(
      'content',
      '複習儀表板',
    );
    await expect(
      page.locator('meta[name="apple-mobile-web-app-status-bar-style"]'),
    ).toHaveAttribute('content', /.+/);
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      /manifest\.webmanifest$/,
    );
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      'href',
      /icon-180\.png$/,
    );

    // 實際向本機伺服器請求 manifest.webmanifest 與三張 PNG 圖示
    const manifestResp = await page.request.get('/manifest.webmanifest');
    expect(manifestResp.status()).toBe(200);
    const manifest = await manifestResp.json();
    expect(manifest.display).toBe('standalone');
    expect(manifest.name).toBe('國三生複習儀表板');
    expect(manifest.short_name).toBe('複習儀表板');

    for (const expectedPx of [180, 192, 512]) {
      const iconUrl = `/icons/icon-${expectedPx}.png`;
      const iconResp = await page.request.get(iconUrl);
      expect(iconResp.status()).toBe(200);
      expect(iconResp.headers()['content-type'] || '').toContain('image/png');

      // 在 WebKit 頁面內實際解碼確認圖片尺寸
      const dims = await page.evaluate(async (url) => {
        return new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
          img.onerror = () => reject(new Error(`無法載入圖示 ${url}`));
          img.src = url;
        });
      }, iconUrl);

      expect(dims.width).toBe(expectedPx);
      expect(dims.height).toBe(expectedPx);
    }
  });

  test('全功能整合測試：新增五科與照片 → 篩選 → 懂了與筆記 → 去提問 → 匯出 → 清空 → 還原完整一致', async ({
    page,
    context,
  }, testInfo) => {
    await mockExternalDestinations(context);
    await page.goto('/');

    // 1. 新增五科紀錄（其中國文與自然附照片並自動壓縮）
    for (const item of FIVE_SUBJECT_INTEGRATION) {
      await addEntryThroughUI(page, item);
    }
    await expect(page.getByTestId('entry-card')).toHaveCount(5);

    // 2. 篩選驗證（科目與類型）後重設
    await ensureFilterBarExpanded(page);
    await page.getByTestId('filter-subject-chinese').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(1);
    await page.getByTestId('filter-reset-btn').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(5);

    await page.getByTestId('filter-type-mistake').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(3);
    await page.getByTestId('filter-reset-btn').click();
    await expect(page.getByTestId('entry-card')).toHaveCount(5);

    // 3. 將國文切換為「懂了」並透過溫和提示填寫「用自己的話講一次」
    const chineseCard = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    await chineseCard.getByTestId('entry-status-toggle-btn').click();
    await expect(chineseCard).toHaveAttribute('data-status', 'understood');
    await expect(page.getByTestId('own-words-nudge')).toBeVisible();
    await page.getByTestId('nudge-write-now-btn').click();
    await chineseCard
      .getByTestId('own-words-input')
      .fill('「不足為外人道也」是不值得對外面的人說，代表桃花源人想守住安靜生活。');
    await chineseCard.getByTestId('own-words-save-btn').click();
    await expect(chineseCard.getByTestId('own-words-preview')).toContainText('不足為外人道也');

    // 4. 驗證國文「去提問」與「查辭典」新分頁開啟
    await ensureAskPanelExpanded(page);
    const [askPopup] = await Promise.all([
      context.waitForEvent('page'),
      page.getByTestId('ask-link-chinese').click(),
    ]);
    await askPopup.waitForLoadState('domcontentloaded');
    expect(askPopup.url()).toBe(CHINESE_NOTEBOOK_URL);
    await askPopup.close();

    const [dictPopup] = await Promise.all([
      context.waitForEvent('page'),
      page.getByTestId('ask-extra-chinese-dictionary').click(),
    ]);
    await dictPopup.waitForLoadState('domcontentloaded');
    expect(dictPopup.url()).toBe(DICT_URL);
    await dictPopup.close();

    // 5. 匯出完整備份檔
    const [exportDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('backup-export-btn').click(),
    ]);
    expect(exportDownload.suggestedFilename()).toMatch(/^錯題本備份_\d{4}-\d{2}-\d{2}\.json$/);
    const backupFilePath = testInfo.outputPath('full-integration-backup.json');
    await exportDownload.saveAs(backupFilePath);

    // 6. 清空本機資料庫並重整，確認回到 0 筆空狀態
    await clearDatabase(page);
    await page.reload();
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await expect(page.getByTestId('entry-card')).toHaveCount(0);

    // 7. 還原剛剛匯出的備份檔（空資料庫直接還原）並重整驗證全部資料與照片完整
    await page.getByTestId('backup-import-input').setInputFiles(backupFilePath);
    await expect(page.getByTestId('entry-card')).toHaveCount(5);

    await page.reload();
    await expect(page.getByTestId('entry-card')).toHaveCount(5);

    const restoredChinese = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    await expect(restoredChinese).toHaveAttribute('data-status', 'understood');
    await expect(restoredChinese.getByTestId('own-words-preview')).toContainText('不足為外人道也');
    const restoredChineseImg = restoredChinese.getByTestId('entry-photo-img');
    await expect(restoredChineseImg).toBeVisible();
    await expect
      .poll(async () => restoredChineseImg.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);

    const restoredScience = page.locator('[data-testid="entry-card"][data-subject="science"]');
    await expect(restoredScience).toHaveAttribute('data-status', 'unresolved');
    const restoredScienceImg = restoredScience.getByTestId('entry-photo-img');
    await expect(restoredScienceImg).toBeVisible();
    await expect
      .poll(async () => restoredScienceImg.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);

    for (const subjectId of ['english', 'math', 'social']) {
      await expect(
        page.locator(`[data-testid="entry-card"][data-subject="${subjectId}"]`),
      ).toHaveCount(1);
    }

    const shotDir = path.resolve('screenshots', 'stage6');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-full-integration-restored.png`),
      fullPage: true,
    });
  });
});
