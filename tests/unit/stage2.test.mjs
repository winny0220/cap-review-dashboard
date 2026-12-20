import test from 'node:test';
import assert from 'node:assert/strict';

import {
  MAX_IMAGE_EDGE,
  PHOTO_WARNING_BYTES,
  calculateScaledDimensions,
  evaluatePhotoStorage,
  extractImageFileFromClipboardData,
  formatBytes,
} from '../../src/data/imageCompress.js';
import { createEntry, updateEntry } from '../../src/data/entryModel.js';

test('calculateScaledDimensions 會將大圖依比例縮放至長邊上限，小圖不放大', () => {
  assert.equal(MAX_IMAGE_EDGE, 1280);

  const landscape = calculateScaledDimensions(2400, 1800);
  assert.deepEqual(landscape, { width: 1280, height: 960, scaled: true });

  const portrait = calculateScaledDimensions(1800, 2400);
  assert.deepEqual(portrait, { width: 960, height: 1280, scaled: true });

  const small = calculateScaledDimensions(800, 600);
  assert.deepEqual(small, { width: 800, height: 600, scaled: false });

  assert.throws(() => calculateScaledDimensions(0, 600));
  assert.throws(() => calculateScaledDimensions(-100, 500));
});

test('evaluatePhotoStorage 在容量正常時回傳 ok，超過門檻或配額比例時回傳 warning', () => {
  const normal = evaluatePhotoStorage({
    photoCount: 3,
    totalPhotoBytes: 600 * 1024,
    quotaBytes: 500 * 1024 * 1024,
    usageBytes: 5 * 1024 * 1024,
  });
  assert.equal(normal.level, 'ok');
  assert.equal(normal.message, '');

  const overSoftLimit = evaluatePhotoStorage({
    photoCount: 450,
    totalPhotoBytes: PHOTO_WARNING_BYTES,
    quotaBytes: 2 * 1024 * 1024 * 1024,
    usageBytes: PHOTO_WARNING_BYTES,
  });
  assert.equal(overSoftLimit.level, 'warning');
  assert.ok(overSoftLimit.message.includes('備份'));

  const overQuotaRatio = evaluatePhotoStorage({
    photoCount: 20,
    totalPhotoBytes: 4 * 1024 * 1024,
    quotaBytes: 100 * 1024 * 1024,
    usageBytes: 75 * 1024 * 1024,
  });
  assert.equal(overQuotaRatio.level, 'warning');
  assert.ok(overQuotaRatio.message.length > 0);
});

test('extractImageFileFromClipboardData 可取出圖片檔，純文字剪貼簿回傳 null', () => {
  const fakePng = { name: 'paste.png', type: 'image/png', size: 1024 };

  const fromItems = extractImageFileFromClipboardData({
    items: [
      { kind: 'string', type: 'text/plain', getAsFile: () => null },
      { kind: 'file', type: 'image/png', getAsFile: () => fakePng },
    ],
    files: [],
  });
  assert.equal(fromItems, fakePng);

  const fromFiles = extractImageFileFromClipboardData({
    items: [],
    files: [fakePng],
  });
  assert.equal(fromFiles, fakePng);

  const textOnly = extractImageFileFromClipboardData({
    items: [{ kind: 'string', type: 'text/plain', getAsFile: () => null }],
    files: [],
  });
  assert.equal(textOnly, null);

  assert.equal(extractImageFileFromClipboardData(null), null);
});

test('formatBytes 可正確格式化位元組大小', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(184 * 1024), '184 KB');
  assert.equal(formatBytes(2.5 * 1024 * 1024), '2.5 MB');
});

test('createEntry 與 updateEntry 支援設定、更換與移除單筆照片 photoId', () => {
  const created = createEntry(
    {
      type: 'mistake',
      subject: 'math',
      source: 'exam',
      content: '幾何題附圖測試',
      photoId: 'photo-1',
    },
    { id: 'e-photo-1', now: '2026-12-18T10:00:00.000Z' },
  );
  assert.equal(created.photoId, 'photo-1');

  const replaced = updateEntry(
    created,
    { photoId: 'photo-2' },
    { now: '2026-12-18T10:05:00.000Z' },
  );
  assert.equal(replaced.photoId, 'photo-2');

  const removed = updateEntry(
    replaced,
    { photoId: null },
    { now: '2026-12-18T10:10:00.000Z' },
  );
  assert.equal(removed.photoId, null);

  // 未傳入 photoId 時應保留原本的 photoId
  const textOnlyEdit = updateEntry(
    replaced,
    { content: '只改文字不改照片' },
    { now: '2026-12-18T10:15:00.000Z' },
  );
  assert.equal(textOnlyEdit.photoId, 'photo-2');
});
