import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

async function loadBackupModule() {
  return import('../../src/data/backup.js');
}

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal(buf.subarray(0, 8).equals(pngMagic), true, `${filePath} 必須為合法 PNG 檔頭`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

test('buildBackupFilename 可產生含當地日期與「_還原前」後綴的標準備份檔名', async () => {
  const { buildBackupFilename } = await loadBackupModule();

  const decDate = new Date(2026, 11, 19, 10, 30, 0);
  assert.equal(buildBackupFilename(decDate), '錯題本備份_2026-12-19.json');
  assert.equal(
    buildBackupFilename(decDate, { suffix: '_還原前' }),
    '錯題本備份_2026-12-19_還原前.json',
  );

  // 個位數月與日正確補零
  const marDate = new Date(2026, 2, 5, 8, 0, 0);
  assert.equal(buildBackupFilename(marDate), '錯題本備份_2026-03-05.json');
  assert.equal(
    buildBackupFilename(marDate, { suffix: '_還原前' }),
    '錯題本備份_2026-03-05_還原前.json',
  );
});

test('uint8ArrayToBase64 與 base64ToUint8Array 對空資料與大型照片位元組皆可無損雙向編解碼', async () => {
  const { uint8ArrayToBase64, base64ToUint8Array } = await loadBackupModule();

  // 空位元組
  const empty = new Uint8Array(0);
  const emptyB64 = uint8ArrayToBase64(empty);
  assert.equal(emptyB64, '');
  assert.deepEqual(base64ToUint8Array(emptyB64), empty);

  // 小型測試資料
  const small = new Uint8Array([0, 1, 2, 127, 128, 254, 255]);
  const smallB64 = uint8ArrayToBase64(small);
  assert.deepEqual(base64ToUint8Array(smallB64), small);

  // 模擬壓縮照片（> 100KB，測試分塊轉碼不爆堆疊）
  const large = new Uint8Array(120 * 1024);
  for (let i = 0; i < large.length; i += 1) {
    large[i] = (i * 31 + 17) & 0xff;
  }
  const largeB64 = uint8ArrayToBase64(large);
  const restored = base64ToUint8Array(largeB64);
  assert.equal(restored.length, large.length);
  assert.equal(Buffer.compare(Buffer.from(restored), Buffer.from(large)), 0);
});

test('serializeBackupPayload 可打包五科紀錄與照片並嚴守隱私欄位白名單', async () => {
  const { serializeBackupPayload, BACKUP_APP_ID, BACKUP_SCHEMA_VERSION } =
    await loadBackupModule();

  const photoBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 10, 20, 30, 40]);
  const payload = serializeBackupPayload({
    exportedAt: '2026-12-19T14:00:00.000Z',
    entries: [
      {
        id: 'e-1',
        type: 'question',
        subject: 'chinese',
        source: 'class',
        content: '國文古文疑問',
        status: 'understood',
        ownWords: '我已經用自己的話整理完成',
        photoId: 'p-1',
        createdAt: '2026-12-18T08:00:00.000Z',
        updatedAt: '2026-12-19T08:00:00.000Z',
        studentName: '不該出現的姓名',
        school: '不該出現的學校',
      },
      {
        id: 'e-2',
        type: 'mistake',
        subject: 'math',
        source: 'exam',
        content: '數學錯題',
        status: 'unresolved',
        ownWords: '',
        photoId: null,
        createdAt: '2026-12-18T09:00:00.000Z',
        updatedAt: '2026-12-18T09:00:00.000Z',
      },
    ],
    photos: [
      {
        id: 'p-1',
        bytes: photoBytes,
        mimeType: 'image/png',
        width: 800,
        height: 600,
        sizeBytes: photoBytes.byteLength,
        createdAt: '2026-12-18T08:00:00.000Z',
        extraSecret: '不該匯出',
      },
    ],
  });

  assert.equal(payload.app, BACKUP_APP_ID);
  assert.equal(BACKUP_APP_ID, 'cap-review-dashboard');
  assert.equal(payload.schemaVersion, BACKUP_SCHEMA_VERSION);
  assert.equal(payload.exportedAt, '2026-12-19T14:00:00.000Z');
  assert.equal(payload.entries.length, 2);
  assert.equal(payload.photos.length, 1);

  assert.equal('studentName' in payload.entries[0], false);
  assert.equal('school' in payload.entries[0], false);
  assert.equal('extraSecret' in payload.photos[0], false);
  assert.equal(typeof payload.photos[0].dataBase64, 'string');
  assert.ok(payload.photos[0].dataBase64.length > 0);
});

test('parseAndValidateBackup 可正確解析合法備份並完整還原紀錄與照片位元組', async () => {
  const { serializeBackupPayload, parseAndValidateBackup } = await loadBackupModule();

  const photoBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6]);
  const serialized = serializeBackupPayload({
    exportedAt: '2026-12-19T14:10:00.000Z',
    entries: [
      {
        id: 'ch-1',
        type: 'question',
        subject: 'chinese',
        source: 'class',
        content: '倒裝句結構',
        status: 'understood',
        ownWords: '賓語提前加之字',
        photoId: 'photo-ch',
        createdAt: '2026-12-10T10:00:00.000Z',
        updatedAt: '2026-12-19T10:00:00.000Z',
      },
      {
        id: 'so-1',
        type: 'mistake',
        subject: 'social',
        source: 'workbook',
        content: '季風風向判斷',
        status: 'unresolved',
        ownWords: '',
        photoId: null,
        createdAt: '2026-12-11T10:00:00.000Z',
        updatedAt: '2026-12-11T10:00:00.000Z',
      },
    ],
    photos: [
      {
        id: 'photo-ch',
        bytes: photoBytes,
        mimeType: 'image/jpeg',
        width: 1024,
        height: 768,
        sizeBytes: photoBytes.byteLength,
        createdAt: '2026-12-10T10:00:00.000Z',
      },
    ],
  });

  const parsed = parseAndValidateBackup(JSON.stringify(serialized));
  assert.equal(parsed.valid, true);
  assert.equal(parsed.entries.length, 2);
  assert.equal(parsed.photos.length, 1);

  assert.equal(parsed.entries[0].subject, 'chinese');
  assert.equal(parsed.entries[0].status, 'understood');
  assert.equal(parsed.entries[0].ownWords, '賓語提前加之字');
  assert.equal(parsed.entries[0].photoId, 'photo-ch');

  assert.equal(parsed.photos[0].id, 'photo-ch');
  assert.equal(parsed.photos[0].mimeType, 'image/jpeg');
  assert.equal(parsed.photos[0].width, 1024);
  assert.equal(parsed.photos[0].height, 768);
  assert.equal(
    Buffer.compare(Buffer.from(parsed.photos[0].bytes), Buffer.from(photoBytes)),
    0,
  );
});

test('parseAndValidateBackup 會嚴格拒絕各種毀損與不相容格式的檔案', async () => {
  const { parseAndValidateBackup } = await loadBackupModule();

  const invalidCases = [
    '這不是 JSON',
    'null',
    '[]',
    JSON.stringify({ app: 'other-app', schemaVersion: 1, entries: [], photos: [] }),
    JSON.stringify({ app: 'cap-review-dashboard', schemaVersion: 99, entries: [], photos: [] }),
    JSON.stringify({ app: 'cap-review-dashboard', schemaVersion: 1, entries: 'not-array', photos: [] }),
    JSON.stringify({ app: 'cap-review-dashboard', schemaVersion: 1, entries: [], photos: {} }),
    // 非法科目
    JSON.stringify({
      app: 'cap-review-dashboard',
      schemaVersion: 1,
      entries: [
        { id: '1', type: 'question', subject: 'art', source: 'class', content: '測試', status: 'unresolved' },
      ],
      photos: [],
    }),
    // 空白內容
    JSON.stringify({
      app: 'cap-review-dashboard',
      schemaVersion: 1,
      entries: [
        { id: '1', type: 'question', subject: 'chinese', source: 'class', content: '   ', status: 'unresolved' },
      ],
      photos: [],
    }),
    // photoId 指向不存在的照片
    JSON.stringify({
      app: 'cap-review-dashboard',
      schemaVersion: 1,
      entries: [
        {
          id: '1',
          type: 'question',
          subject: 'chinese',
          source: 'class',
          content: '缺圖紀錄',
          status: 'unresolved',
          photoId: 'missing-photo',
        },
      ],
      photos: [],
    }),
    // 照片非 image/* MIME 或無效 Base64
    JSON.stringify({
      app: 'cap-review-dashboard',
      schemaVersion: 1,
      entries: [],
      photos: [{ id: 'p1', mimeType: 'text/plain', dataBase64: 'YWJj' }],
    }),
    JSON.stringify({
      app: 'cap-review-dashboard',
      schemaVersion: 1,
      entries: [],
      photos: [{ id: 'p1', mimeType: 'image/jpeg', dataBase64: '!!!invalid-base64!!!' }],
    }),
  ];

  for (const raw of invalidCases) {
    const result = parseAndValidateBackup(raw);
    assert.equal(result.valid, false, `應該拒絕無效輸入: ${raw}`);
    assert.equal(typeof result.error, 'string');
    assert.ok(result.error.length > 0);
  }
});

test('evaluateBackupReminder 在無紀錄、未滿 7 天或本次已關閉時不顯示提醒', async () => {
  const { evaluateBackupReminder } = await loadBackupModule();
  const now = new Date('2026-12-19T12:00:00.000Z');

  // 沒紀錄不提醒
  assert.equal(
    evaluateBackupReminder({
      entryCount: 0,
      lastBackupAt: '2026-12-01T12:00:00.000Z',
      oldestEntryAt: null,
      now,
    }).shouldRemind,
    false,
  );

  // 有紀錄且 3 天前備份過 => 不提醒
  assert.equal(
    evaluateBackupReminder({
      entryCount: 4,
      lastBackupAt: '2026-12-16T12:00:00.000Z',
      oldestEntryAt: '2026-12-01T12:00:00.000Z',
      now,
    }).shouldRemind,
    false,
  );

  // 從未備份但最早紀錄才 2 天前 => 不打擾
  assert.equal(
    evaluateBackupReminder({
      entryCount: 2,
      lastBackupAt: null,
      oldestEntryAt: '2026-12-17T12:00:00.000Z',
      now,
    }).shouldRemind,
    false,
  );

  // 雖超過 7 天但本次已手動關閉 => 不提醒
  assert.equal(
    evaluateBackupReminder({
      entryCount: 5,
      lastBackupAt: '2026-12-01T12:00:00.000Z',
      oldestEntryAt: '2026-12-01T12:00:00.000Z',
      now,
      dismissedInSession: true,
    }).shouldRemind,
    false,
  );
});

test('evaluateBackupReminder 在有紀錄且超過 7 天未備份時顯示提醒，備份後立即消失', async () => {
  const { evaluateBackupReminder } = await loadBackupModule();
  const now = new Date('2026-12-19T12:00:00.000Z');

  // 曾備份但距離上次已 10 天
  const overdue = evaluateBackupReminder({
    entryCount: 3,
    lastBackupAt: '2026-12-09T12:00:00.000Z',
    oldestEntryAt: '2026-12-01T12:00:00.000Z',
    now,
  });
  assert.equal(overdue.shouldRemind, true);
  assert.ok(overdue.daysSince >= 7);
  assert.ok(overdue.message.includes('7 天'));

  // 從未備份且最早紀錄已 8 天前
  const neverBacked = evaluateBackupReminder({
    entryCount: 2,
    lastBackupAt: null,
    oldestEntryAt: '2026-12-11T12:00:00.000Z',
    now,
  });
  assert.equal(neverBacked.shouldRemind, true);
  assert.ok(neverBacked.message.includes('7 天'));

  // 完成備份後（lastBackupAt 更新為當下）=> 提醒立刻消失
  const afterBackup = evaluateBackupReminder({
    entryCount: 3,
    lastBackupAt: now.toISOString(),
    oldestEntryAt: '2026-12-01T12:00:00.000Z',
    now,
  });
  assert.equal(afterBackup.shouldRemind, false);
});

test('加入主畫面設定檔 manifest.webmanifest 與三種尺寸 PNG 圖示皆存在且規格正確', async () => {
  // 確保先驗證 backup 模組存在以維持模組完整性
  await loadBackupModule();

  const manifestPath = path.resolve('manifest.webmanifest');
  assert.equal(fs.existsSync(manifestPath), true, '專案根目錄應存在 manifest.webmanifest');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.name, '國三生複習儀表板');
  assert.equal(manifest.short_name, '複習儀表板');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);

  const expectedSizes = new Map([
    ['180x180', 180],
    ['192x192', 192],
    ['512x512', 512],
  ]);

  for (const [sizeLabel, px] of expectedSizes.entries()) {
    const iconEntry = manifest.icons.find((icon) => icon.sizes === sizeLabel);
    assert.ok(iconEntry, `manifest.icons 應宣告 ${sizeLabel} 圖示`);
    assert.equal(iconEntry.type, 'image/png');

    const iconFilePath = path.resolve(iconEntry.src.replace(/^\.\//, ''));
    assert.equal(fs.existsSync(iconFilePath), true, `圖示檔應存在: ${iconEntry.src}`);
    const dims = readPngDimensions(iconFilePath);
    assert.equal(dims.width, px, `${iconEntry.src} 寬度應為 ${px}`);
    assert.equal(dims.height, px, `${iconEntry.src} 高度應為 ${px}`);
  }
});
