import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SUBJECTS,
  ENTRY_TYPES,
  SOURCES,
  STATUSES,
} from '../../src/data/constants.js';
import {
  validateEntryInput,
  createEntry,
  updateEntry,
} from '../../src/data/entryModel.js';

test('常數定義完整涵蓋五科、類型、來源與狀態', () => {
  assert.deepEqual(
    SUBJECTS.map((item) => [item.id, item.label]),
    [
      ['chinese', '國文'],
      ['english', '英文'],
      ['math', '數學'],
      ['science', '自然'],
      ['social', '社會'],
    ],
  );

  assert.deepEqual(
    ENTRY_TYPES.map((item) => [item.id, item.label]),
    [
      ['question', '疑問'],
      ['mistake', '錯題'],
    ],
  );

  assert.deepEqual(
    SOURCES.map((item) => [item.id, item.label]),
    [
      ['class', '上課'],
      ['workbook', '練習本'],
      ['exam', '考卷'],
    ],
  );

  assert.deepEqual(
    STATUSES.map((item) => [item.id, item.label]),
    [
      ['unresolved', '還沒懂'],
      ['understood', '懂了'],
    ],
  );
});

test('createEntry 可為五科建立標準紀錄並設定預設欄位', () => {
  const samples = [
    { type: 'question', subject: 'chinese', source: 'class', content: '  文言文「之」字用法區分  ' },
    { type: 'mistake', subject: 'english', source: 'workbook', content: '完成式 since 與 for 混用' },
    { type: 'mistake', subject: 'math', source: 'exam', content: '相似三角形比例線段列式錯誤' },
    { type: 'question', subject: 'science', source: 'class', content: '並聯電阻總電阻為什麼變小？' },
    { type: 'mistake', subject: 'social', source: 'exam', content: '清領時期開港通商順序記錯' },
  ];

  for (const [index, sample] of samples.entries()) {
    const fixedTime = `2026-12-18T08:0${index}:00.000Z`;
    const entry = createEntry(sample, {
      id: `entry-${index + 1}`,
      now: fixedTime,
    });

    assert.equal(entry.id, `entry-${index + 1}`);
    assert.equal(entry.type, sample.type);
    assert.equal(entry.subject, sample.subject);
    assert.equal(entry.source, sample.source);
    assert.equal(entry.content, sample.content.trim());
    assert.equal(entry.status, 'unresolved');
    assert.equal(entry.ownWords, '');
    assert.equal(entry.photoId, null);
    assert.equal(entry.createdAt, fixedTime);
    assert.equal(entry.updatedAt, fixedTime);
  }
});

test('createEntry 嚴守隱私限制，不會保存姓名、學校等額外欄位', () => {
  const entry = createEntry(
    {
      type: 'question',
      subject: 'math',
      source: 'class',
      content: '圓周角與圓心角關係',
      studentName: '測試姓名',
      school: '測試國中',
      className: '901',
    },
    { id: 'privacy-test', now: '2026-12-18T09:00:00.000Z' },
  );

  assert.equal('studentName' in entry, false);
  assert.equal('school' in entry, false);
  assert.equal('className' in entry, false);
  assert.deepEqual(Object.keys(entry).sort(), [
    'content',
    'createdAt',
    'id',
    'ownWords',
    'photoId',
    'source',
    'status',
    'subject',
    'type',
    'updatedAt',
  ]);
});

test('validateEntryInput 與 createEntry 會拒絕不合法或空白內容', () => {
  const blankContent = validateEntryInput({
    type: 'question',
    subject: 'chinese',
    source: 'class',
    content: '   \n\t  ',
  });
  assert.equal(blankContent.valid, false);
  assert.ok(blankContent.errors.length >= 1);

  const badSubject = validateEntryInput({
    type: 'question',
    subject: 'music',
    source: 'class',
    content: '合法內容',
  });
  assert.equal(badSubject.valid, false);

  const badType = validateEntryInput({
    type: 'note',
    subject: 'math',
    source: 'exam',
    content: '合法內容',
  });
  assert.equal(badType.valid, false);

  const badSource = validateEntryInput({
    type: 'mistake',
    subject: 'english',
    source: 'homework',
    content: '合法內容',
  });
  assert.equal(badSource.valid, false);

  assert.throws(() =>
    createEntry({
      type: 'mistake',
      subject: 'math',
      source: 'exam',
      content: '',
    }),
  );
});

test('updateEntry 可編輯類型、科目、來源與內容，並保留原建立時間與其他欄位', () => {
  const original = createEntry(
    {
      type: 'question',
      subject: 'chinese',
      source: 'class',
      content: '原始問題內容',
    },
    { id: 'edit-1', now: '2026-12-18T08:00:00.000Z' },
  );

  const updated = updateEntry(
    original,
    {
      type: 'mistake',
      subject: 'social',
      source: 'exam',
      content: '  修正後的錯題內容  ',
    },
    { now: '2026-12-18T09:30:00.000Z' },
  );

  assert.equal(updated.id, 'edit-1');
  assert.equal(updated.type, 'mistake');
  assert.equal(updated.subject, 'social');
  assert.equal(updated.source, 'exam');
  assert.equal(updated.content, '修正後的錯題內容');
  assert.equal(updated.createdAt, '2026-12-18T08:00:00.000Z');
  assert.equal(updated.updatedAt, '2026-12-18T09:30:00.000Z');
  assert.equal(updated.status, 'unresolved');
  assert.equal(updated.ownWords, '');
  assert.equal(updated.photoId, null);

  assert.throws(() =>
    updateEntry(original, {
      content: '   ',
    }),
  );
});
