import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createEntry,
  updateEntry,
  toggleEntryStatus,
  updateEntryOwnWords,
  shouldPromptOwnWords,
  buildStatusToastMessage,
} from '../../src/data/entryModel.js';
import { filterEntries } from '../../src/data/filters.js';

test('toggleEntryStatus 可雙向切換還沒懂與懂了，更新 updatedAt 並保留其餘欄位', () => {
  const original = createEntry(
    {
      type: 'mistake',
      subject: 'math',
      source: 'exam',
      content: '圓內接四邊形對角互補',
      photoId: 'photo-9',
    },
    { id: 's4-1', now: '2026-12-18T08:00:00.000Z' },
  );

  const understood = toggleEntryStatus(original, { now: '2026-12-18T09:00:00.000Z' });
  assert.equal(understood.status, 'understood');
  assert.equal(understood.updatedAt, '2026-12-18T09:00:00.000Z');
  assert.equal(understood.createdAt, '2026-12-18T08:00:00.000Z');
  assert.equal(understood.id, 's4-1');
  assert.equal(understood.photoId, 'photo-9');
  assert.equal(understood.content, '圓內接四邊形對角互補');

  const reverted = toggleEntryStatus(understood, { now: '2026-12-18T10:00:00.000Z' });
  assert.equal(reverted.status, 'unresolved');
  assert.equal(reverted.updatedAt, '2026-12-18T10:00:00.000Z');
});

test('toggleEntryStatus 對缺漏 status 的舊資料與無效輸入有正確防呆', () => {
  const legacy = {
    id: 'legacy-1',
    type: 'question',
    subject: 'chinese',
    source: 'class',
    content: '舊資料',
    ownWords: '',
    photoId: null,
    createdAt: '2026-12-18T08:00:00.000Z',
    updatedAt: '2026-12-18T08:00:00.000Z',
  };

  const toggled = toggleEntryStatus(legacy, { now: '2026-12-18T09:00:00.000Z' });
  assert.equal(toggled.status, 'understood');

  assert.throws(() => toggleEntryStatus(null));
  assert.throws(() => toggleEntryStatus(undefined));
});

test('updateEntryOwnWords 可儲存多行中文、清空並保留狀態與其他欄位', () => {
  const base = toggleEntryStatus(
    createEntry(
      {
        type: 'question',
        subject: 'science',
        source: 'class',
        content: '並聯電阻計算',
      },
      { id: 's4-2', now: '2026-12-18T08:00:00.000Z' },
    ),
    { now: '2026-12-18T08:10:00.000Z' },
  );

  const multiline = '  第一行：並聯電壓相同\n第二行：多一條支路總電流變大\n第三行：所以總電阻變小  ';
  const saved = updateEntryOwnWords(base, multiline, { now: '2026-12-18T08:20:00.000Z' });

  assert.equal(saved.ownWords, multiline.trim());
  assert.equal(saved.status, 'understood');
  assert.equal(saved.updatedAt, '2026-12-18T08:20:00.000Z');
  assert.equal(saved.createdAt, '2026-12-18T08:00:00.000Z');

  const cleared = updateEntryOwnWords(saved, '   ', { now: '2026-12-18T08:30:00.000Z' });
  assert.equal(cleared.ownWords, '');
  assert.equal(cleared.status, 'understood');
});

test('updateEntry 編輯基本欄位時不會覆蓋已設定的學習狀態與用自己的話', () => {
  let entry = createEntry(
    {
      type: 'mistake',
      subject: 'chinese',
      source: 'exam',
      content: '原題目',
    },
    { id: 's4-3', now: '2026-12-18T08:00:00.000Z' },
  );
  entry = toggleEntryStatus(entry, { now: '2026-12-18T08:10:00.000Z' });
  entry = updateEntryOwnWords(entry, '用自己的話整理過了', { now: '2026-12-18T08:20:00.000Z' });

  const edited = updateEntry(
    entry,
    { source: 'workbook', content: '修改後的題目內容' },
    { now: '2026-12-18T08:30:00.000Z' },
  );

  assert.equal(edited.source, 'workbook');
  assert.equal(edited.content, '修改後的題目內容');
  assert.equal(edited.status, 'understood');
  assert.equal(edited.ownWords, '用自己的話整理過了');
});

test('狀態切換後搭配 filterEntries 篩選五科結果精準變動', () => {
  const subjects = ['chinese', 'english', 'math', 'science', 'social'];
  let list = subjects.map((subject, index) =>
    createEntry(
      {
        type: 'question',
        subject,
        source: 'class',
        content: `${subject} 題目`,
      },
      { id: `f-${index}`, now: `2026-12-18T08:0${index}:00.000Z` },
    ),
  );

  assert.equal(filterEntries(list, { status: 'unresolved' }).length, 5);
  assert.equal(filterEntries(list, { status: 'understood' }).length, 0);

  list = list.map((item) =>
    item.subject === 'chinese' || item.subject === 'math'
      ? toggleEntryStatus(item)
      : item,
  );

  assert.equal(filterEntries(list, { status: 'unresolved' }).length, 3);
  assert.equal(filterEntries(list, { status: 'understood' }).length, 2);
});

test('shouldPromptOwnWords 與 buildStatusToastMessage 行為正確', () => {
  const emptyUnderstood = { status: 'understood', ownWords: '' };
  const blankUnderstood = { status: 'understood', ownWords: '   \n ' };
  const filledUnderstood = { status: 'understood', ownWords: '已經寫過自己的話' };
  const emptyUnresolved = { status: 'unresolved', ownWords: '' };

  assert.equal(shouldPromptOwnWords(emptyUnderstood), true);
  assert.equal(shouldPromptOwnWords(blankUnderstood), true);
  assert.equal(shouldPromptOwnWords(filledUnderstood), false);
  assert.equal(shouldPromptOwnWords(emptyUnresolved), false);

  assert.equal(buildStatusToastMessage('understood'), '已標記懂了');
  assert.equal(buildStatusToastMessage('unresolved'), '已改回還沒懂');
});
