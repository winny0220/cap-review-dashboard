import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

const FIXTURE_LARGE = path.resolve('tests', 'fixtures', 'large-problem.png');
const FIXTURE_SECOND = path.resolve('tests', 'fixtures', 'sample-note-2.png');

const FIVE_SUBJECT_PHOTO_ENTRIES = [
  {
    type: 'question',
    subject: 'chinese',
    source: 'class',
    content: '國文課本注釋截圖：這句倒裝句的還原順序看不懂。',
    method: 'gallery',
    fixture: FIXTURE_LARGE,
  },
  {
    type: 'mistake',
    subject: 'english',
    source: 'workbook',
    content: '英文閱讀測驗截圖貼上：第三題推論選項為什麼選 B？',
    method: 'paste-zone',
    fixture: FIXTURE_SECOND,
  },
  {
    type: 'mistake',
    subject: 'math',
    source: 'exam',
    content: '數學考卷拍照：圓內接四邊形與弦切角綜合計算題。',
    method: 'camera',
    fixture: FIXTURE_LARGE,
  },
  {
    type: 'question',
    subject: 'science',
    source: 'class',
    content: '自然電路圖相簿選取：串並聯燈泡亮度比較。',
    method: 'gallery',
    fixture: FIXTURE_SECOND,
  },
  {
    type: 'mistake',
    subject: 'social',
    source: 'exam',
    content: '社會歷史年表直接 Ctrl+V 貼上：清領後期重要事件順序。',
    method: 'paste-form',
    fixture: FIXTURE_SECOND,
  },
];

async function pasteImageFile(page, targetTestId, filePath) {
  const bytes = Array.from(fs.readFileSync(filePath));
  const fileName = path.basename(filePath);
  await page.getByTestId(targetTestId).evaluate(
    (el, { data, name }) => {
      const file = new File([new Uint8Array(data)], name, { type: 'image/png' });
      const dt = new DataTransfer();
      dt.items.add(file);
      const event = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      });
      el.dispatchEvent(event);
    },
    { data: bytes, name: fileName },
  );
}

async function getStoredPhotoCount(page) {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('cap-review-dashboard-db', 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('photos', 'readonly');
          const countReq = tx.objectStore('photos').count();
          countReq.onsuccess = () => {
            const count = countReq.result;
            db.close();
            resolve(count);
          };
          countReq.onerror = () => {
            db.close();
            reject(countReq.error);
          };
        };
      }),
  );
}

async function addPhotoEntry(page, item) {
  await page.getByTestId('open-add-form-btn').click();
  await expect(page.getByTestId('entry-form-dialog')).toBeVisible();
  await page.getByTestId(`form-type-${item.type}`).click();
  await page.getByTestId(`form-subject-${item.subject}`).click();
  await page.getByTestId(`form-source-${item.source}`).click();
  await page.getByTestId('form-content-input').fill(item.content);

  if (item.method === 'gallery') {
    await page.getByTestId('photo-gallery-input').setInputFiles(item.fixture);
  } else if (item.method === 'camera') {
    await page.getByTestId('photo-camera-input').setInputFiles(item.fixture);
  } else if (item.method === 'paste-zone') {
    await pasteImageFile(page, 'photo-paste-zone', item.fixture);
  } else if (item.method === 'paste-form') {
    await pasteImageFile(page, 'form-content-input', item.fixture);
  }

  await expect(page.getByTestId('form-photo-preview-wrap')).toBeVisible();
  await expect(page.getByTestId('form-photo-preview')).toBeVisible();
  await page.getByTestId('form-submit-btn').click();
  await expect(page.getByTestId('entry-form-dialog')).toBeHidden();
}

test.describe('Stage 2：照片（拍照／選圖／貼上圖片、自動壓縮、放大檢視、換刪圖與容量提醒）', () => {
  test('表單具備拍照、從相簿選照片與貼上圖片三種入口，按鈕高度符合觸控標準', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('open-add-form-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeVisible();

    const cameraInput = page.getByTestId('photo-camera-input');
    await expect(cameraInput).toHaveAttribute('accept', /image\//);
    await expect(cameraInput).toHaveAttribute('capture', 'environment');

    const galleryInput = page.getByTestId('photo-gallery-input');
    await expect(galleryInput).toHaveAttribute('accept', /image\//);
    await expect(galleryInput).not.toHaveAttribute('capture', /.+/);

    const cameraBtnBox = await page.getByTestId('photo-camera-btn').boundingBox();
    expect(cameraBtnBox).not.toBeNull();
    expect(cameraBtnBox.height).toBeGreaterThanOrEqual(44);

    const galleryBtnBox = await page.getByTestId('photo-gallery-btn').boundingBox();
    expect(galleryBtnBox).not.toBeNull();
    expect(galleryBtnBox.height).toBeGreaterThanOrEqual(44);

    const pasteZone = page.getByTestId('photo-paste-zone');
    await expect(pasteZone).toBeVisible();
    await expect(pasteZone).toHaveAttribute('contenteditable', 'true');
  });

  test('五科涵蓋拍照、選圖與貼上圖片皆可自動壓縮儲存顯示，重新整理後仍完整保留', async ({ page }, testInfo) => {
    const originalLargeBytes = fs.statSync(FIXTURE_LARGE).size;
    await page.goto('/');

    for (const item of FIVE_SUBJECT_PHOTO_ENTRIES) {
      await addPhotoEntry(page, item);
    }

    await expect(page.getByTestId('entry-card')).toHaveCount(5);
    expect(await getStoredPhotoCount(page)).toBe(5);

    // 檢查高解析度原圖（2400x1800, ~2.6MB）確實被自動壓縮
    const chineseImg = page
      .locator('[data-testid="entry-card"][data-subject="chinese"]')
      .getByTestId('entry-photo-img');
    await expect(chineseImg).toBeVisible();

    const compressedMeta = await chineseImg.evaluate((img) => ({
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
      dataWidth: Number(img.dataset.width),
      dataHeight: Number(img.dataset.height),
      sizeBytes: Number(img.dataset.sizeBytes),
    }));

    expect(compressedMeta.complete).toBe(true);
    expect(compressedMeta.naturalWidth).toBeGreaterThan(0);
    expect(compressedMeta.naturalWidth).toBeLessThanOrEqual(1280);
    expect(compressedMeta.naturalHeight).toBeLessThanOrEqual(1280);
    expect(compressedMeta.dataWidth).toBeLessThanOrEqual(1280);
    expect(compressedMeta.dataHeight).toBeLessThanOrEqual(1280);
    expect(compressedMeta.sizeBytes).toBeGreaterThan(0);
    expect(compressedMeta.sizeBytes).toBeLessThan(originalLargeBytes / 2);

    // 確認五科卡片圖片全部正常顯示
    for (const item of FIVE_SUBJECT_PHOTO_ENTRIES) {
      const img = page
        .locator(`[data-testid="entry-card"][data-subject="${item.subject}"]`)
        .getByTestId('entry-photo-img');
      await expect(img).toBeVisible();
      const loaded = await img.evaluate((el) => el.complete && el.naturalWidth > 0);
      expect(loaded).toBe(true);
    }

    // 拍攝五科含照片列表截圖
    const shotDir = path.resolve('screenshots', 'stage2');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-photo-list.png`),
      fullPage: true,
    });

    // 重新整理頁面後，驗證五科照片仍在
    await page.reload();
    await expect(page.getByTestId('entry-card')).toHaveCount(5);

    for (const item of FIVE_SUBJECT_PHOTO_ENTRIES) {
      const img = page
        .locator(`[data-testid="entry-card"][data-subject="${item.subject}"]`)
        .getByTestId('entry-photo-img');
      await expect(img).toBeVisible();
      await expect
        .poll(async () => img.evaluate((el) => el.complete && el.naturalWidth > 0))
        .toBe(true);
    }
  });

  test('貼上圖片自動壓縮且每筆最多 1 張（重複貼上會取代前一張）', async ({ page }, testInfo) => {
    const originalLargeBytes = fs.statSync(FIXTURE_LARGE).size;
    await page.goto('/');

    await page.getByTestId('open-add-form-btn').click();
    await page.getByTestId('form-subject-math').click();
    await page.getByTestId('form-content-input').fill('測試 iPad 長按貼上截圖與覆蓋成最多一張');

    // 貼上第一張大圖（2400x1800）
    await pasteImageFile(page, 'photo-paste-zone', FIXTURE_LARGE);
    await expect(page.getByTestId('form-photo-preview-wrap')).toBeVisible();
    await expect(page.getByTestId('form-photo-meta')).toContainText('1280');

    // 拍攝新增表單含貼圖預覽截圖
    const shotDir = path.resolve('screenshots', 'stage2');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-paste-form.png`),
    });

    // 再貼上第二張圖（1600x1200），應取代為新圖且仍只有 1 張預覽
    await pasteImageFile(page, 'photo-paste-zone', FIXTURE_SECOND);
    await expect(page.getByTestId('form-photo-preview')).toHaveCount(1);

    await page.getByTestId('form-submit-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeHidden();

    // 儲存後只有 1 張照片，且經過壓縮
    const card = page.locator('[data-testid="entry-card"][data-subject="math"]');
    await expect(card.getByTestId('entry-photo-img')).toHaveCount(1);
    const sizeBytes = await card
      .getByTestId('entry-photo-img')
      .evaluate((el) => Number(el.dataset.sizeBytes));
    expect(sizeBytes).toBeGreaterThan(0);
    expect(sizeBytes).toBeLessThan(originalLargeBytes / 2);
    expect(await getStoredPhotoCount(page)).toBe(1);

    await page.reload();
    await expect(page.locator('[data-testid="entry-card"][data-subject="math"]').getByTestId('entry-photo-img')).toHaveCount(1);
  });

  test('在內容輸入框貼上純文字時可正常輸入，不被當成圖片處理且不擋掉貼上事件', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('open-add-form-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeVisible();

    // 確認照片貼圖功能與預覽區已掛載（避免未實作前誤通過）
    await expect(page.getByTestId('photo-paste-zone')).toBeVisible();
    await expect(page.getByTestId('form-photo-preview-wrap')).toHaveCount(1);
    await expect(page.getByTestId('form-photo-preview-wrap')).toBeHidden();

    await page.getByTestId('form-subject-chinese').click();
    const contentInput = page.getByTestId('form-content-input');
    await contentInput.focus();

    const pastedText = '這是一段從講義複製貼上的純文字題目內容。';
    const defaultPrevented = await contentInput.evaluate((el, text) => {
      const dt = new DataTransfer();
      dt.setData('text/plain', text);
      const event = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    }, pastedText);

    // 貼上事件不可被擋掉
    expect(defaultPrevented).toBe(false);

    // 模擬瀏覽器將純文字寫入輸入框，確認文字正常存在且沒有照片預覽或錯誤
    await page.keyboard.insertText(pastedText);
    await expect(contentInput).toHaveValue(pastedText);
    await expect(page.getByTestId('form-photo-preview-wrap')).toBeHidden();
    await expect(page.getByTestId('form-error')).toBeHidden();

    // 送出後應儲存為純文字紀錄，不產生照片
    await page.getByTestId('form-submit-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeHidden();

    const card = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    await expect(card.getByTestId('entry-content')).toContainText(pastedText);
    await expect(card.getByTestId('entry-photo-img')).toHaveCount(0);
    expect(await getStoredPhotoCount(page)).toBe(0);
  });

  test('點照片放大檢視（Lightbox）可看大圖並正常關閉', async ({ page }, testInfo) => {
    await page.goto('/');
    await addPhotoEntry(page, FIVE_SUBJECT_PHOTO_ENTRIES[0]);

    const photoBtn = page
      .locator('[data-testid="entry-card"][data-subject="chinese"]')
      .getByTestId('entry-photo-btn');
    await photoBtn.click();

    const lightbox = page.getByTestId('photo-lightbox');
    await expect(lightbox).toBeVisible();

    const lightboxImg = page.getByTestId('lightbox-img');
    await expect(lightboxImg).toBeVisible();
    await expect
      .poll(async () => lightboxImg.evaluate((el) => el.complete && el.naturalWidth > 0))
      .toBe(true);

    const shotDir = path.resolve('screenshots', 'stage2');
    fs.mkdirSync(shotDir, { recursive: true });
    await page.screenshot({
      path: path.join(shotDir, `${testInfo.project.name}-lightbox.png`),
    });

    await page.getByTestId('lightbox-close-btn').click();
    await expect(lightbox).toBeHidden();
  });

  test('編輯可更換與移除照片，刪除紀錄時同步清理 IndexedDB 照片', async ({ page }) => {
    await page.goto('/');
    await addPhotoEntry(page, FIVE_SUBJECT_PHOTO_ENTRIES[0]);

    const card = page.locator('[data-testid="entry-card"][data-subject="chinese"]');
    const firstPhotoId = await card.getByTestId('entry-photo-img').getAttribute('data-photo-id');
    expect(firstPhotoId).toBeTruthy();
    expect(await getStoredPhotoCount(page)).toBe(1);

    // 1. 編輯更換照片
    await card.getByTestId('entry-edit-btn').click();
    await expect(page.getByTestId('form-photo-preview-wrap')).toBeVisible();
    await page.getByTestId('photo-gallery-input').setInputFiles(FIXTURE_SECOND);
    await page.getByTestId('form-submit-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeHidden();

    const secondPhotoId = await card.getByTestId('entry-photo-img').getAttribute('data-photo-id');
    expect(secondPhotoId).toBeTruthy();
    expect(secondPhotoId).not.toBe(firstPhotoId);
    // 舊照片應已清理，IndexedDB 內只剩 1 張
    expect(await getStoredPhotoCount(page)).toBe(1);

    // 2. 編輯移除照片
    await card.getByTestId('entry-edit-btn').click();
    await page.getByTestId('form-photo-remove-btn').click();
    await expect(page.getByTestId('form-photo-preview-wrap')).toBeHidden();
    await page.getByTestId('form-submit-btn').click();
    await expect(page.getByTestId('entry-form-dialog')).toBeHidden();

    await expect(card.getByTestId('entry-photo-img')).toHaveCount(0);
    expect(await getStoredPhotoCount(page)).toBe(0);

    await page.reload();
    await expect(
      page.locator('[data-testid="entry-card"][data-subject="chinese"]').getByTestId('entry-photo-img'),
    ).toHaveCount(0);

    // 3. 新增含照片紀錄後刪除整筆，確認照片一併從 IndexedDB 刪除
    await addPhotoEntry(page, FIVE_SUBJECT_PHOTO_ENTRIES[2]);
    expect(await getStoredPhotoCount(page)).toBe(1);

    const mathCard = page.locator('[data-testid="entry-card"][data-subject="math"]');
    await mathCard.getByTestId('entry-delete-btn').click();
    await page.getByTestId('confirm-delete-btn').click();
    await expect(page.getByTestId('confirm-dialog')).toBeHidden();

    expect(await getStoredPhotoCount(page)).toBe(0);
  });

  test('照片容量超過提醒門檻時顯示溫和提醒橫幅', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('storage-warning-banner')).toBeHidden();

    await addPhotoEntry(page, FIVE_SUBJECT_PHOTO_ENTRIES[0]);

    // 透過測試用低門檻參數模擬照片累積達上限門檻
    await page.goto('/?photoWarnBytes=1024');
    const banner = page.getByTestId('storage-warning-banner');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('備份');
  });
});
