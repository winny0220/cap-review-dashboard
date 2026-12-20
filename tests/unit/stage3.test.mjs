import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_FILTERS,
  normalizeFilters,
  hasActiveFilters,
  filterEntries,
  buildFilteredSaveNotice,
} from '../../src/data/filters.js';

const SAMPLE_ENTRIES = [
  { id: '1', type: 'question', subject: 'chinese', source: 'class', status: 'unresolved', content: '國文上課疑問未懂' },
  { id: '2', type: 'mistake', subject: 'chinese', source: 'exam', status: 'understood', content: '國文考卷錯題已懂' },
  { id: '3', type: 'mistake', subject: 'english', source: 'workbook', status: 'unresolved', content: '英文練習本錯題未懂' },
  { id: '4', type: 'mistake', subject: 'math', source: 'exam', status: 'unresolved', content: '數學考卷錯題未懂' },
  { id: '5', type: 'question', subject: 'math', source: 'workbook', status: 'understood', content: '數學練習本疑問已懂' },
  { id: '6', type: 'question', subject: 'science', source: 'class', status: 'unresolved', content: '自然上課疑問未懂' },
  { id: '7', type: 'mistake', subject: 'social', source: 'exam', status: 'understood', content: '社會考卷錯題已懂' },
];

test('DEFAULT_FILTERS 與 normalizeFilters 可正規化四維度合法與不合法條件', () => {
  assert.deepEqual(DEFAULT_FILTERS, {
    type: 'all',
    subject: 'all',
    source: 'all',
    status: 'all',
  });

  assert.deepEqual(normalizeFilters(), DEFAULT_FILTERS);
  assert.deepEqual(
    normalizeFilters({ type: 'mistake', subject: 'math', source: 'exam', status: 'understood' }),
    { type: 'mistake', subject: 'math', source: 'exam', status: 'understood' },
  );
  assert.deepEqual(
    normalizeFilters({ type: 'other', subject: 'art', source: 'invalid', status: 'unknown' }),
    DEFAULT_FILTERS,
  );
});

test('filterEntries 單一條件篩選類型、五科、三種來源與兩種狀態皆回傳正確筆數', () => {
  // 全部
  assert.equal(filterEntries(SAMPLE_ENTRIES, DEFAULT_FILTERS).length, 7);

  // 兩種類型篩選（疑問 3 筆、錯題 4 筆）
  assert.equal(filterEntries(SAMPLE_ENTRIES, { type: 'question' }).length, 3);
  assert.equal(filterEntries(SAMPLE_ENTRIES, { type: 'mistake' }).length, 4);

  // 五科個別篩選
  assert.equal(filterEntries(SAMPLE_ENTRIES, { subject: 'chinese' }).length, 2);
  assert.equal(filterEntries(SAMPLE_ENTRIES, { subject: 'english' }).length, 1);
  assert.equal(filterEntries(SAMPLE_ENTRIES, { subject: 'math' }).length, 2);
  assert.equal(filterEntries(SAMPLE_ENTRIES, { subject: 'science' }).length, 1);
  assert.equal(filterEntries(SAMPLE_ENTRIES, { subject: 'social' }).length, 1);

  // 三種來源篩選
  assert.equal(filterEntries(SAMPLE_ENTRIES, { source: 'class' }).length, 2);
  assert.equal(filterEntries(SAMPLE_ENTRIES, { source: 'workbook' }).length, 2);
  assert.equal(filterEntries(SAMPLE_ENTRIES, { source: 'exam' }).length, 3);

  // 兩種狀態篩選
  assert.equal(filterEntries(SAMPLE_ENTRIES, { status: 'unresolved' }).length, 4);
  assert.equal(filterEntries(SAMPLE_ENTRIES, { status: 'understood' }).length, 3);
});

test('filterEntries 支援數學＋錯題等多條件複合篩選，查無資料回傳空陣列', () => {
  // 數學 + 錯題 => id: '4'（1 筆）
  const mathMistake = filterEntries(SAMPLE_ENTRIES, {
    subject: 'math',
    type: 'mistake',
  });
  assert.deepEqual(
    mathMistake.map((e) => e.id),
    ['4'],
  );

  // 數學 + 疑問 => id: '5'（1 筆）
  const mathQuestion = filterEntries(SAMPLE_ENTRIES, {
    subject: 'math',
    type: 'question',
  });
  assert.deepEqual(
    mathQuestion.map((e) => e.id),
    ['5'],
  );

  // 四條件複合：數學 + 錯題 + 考卷 + 還沒懂 => id: '4'
  const fourDim = filterEntries(SAMPLE_ENTRIES, {
    type: 'mistake',
    subject: 'math',
    source: 'exam',
    status: 'unresolved',
  });
  assert.deepEqual(
    fourDim.map((e) => e.id),
    ['4'],
  );

  // 考卷 + 懂了 => id: '2', '7'
  const examUnderstood = filterEntries(SAMPLE_ENTRIES, {
    source: 'exam',
    status: 'understood',
  });
  assert.deepEqual(
    examUnderstood.map((e) => e.id),
    ['2', '7'],
  );

  // 查無符合：英文 + 疑問
  const noMatch = filterEntries(SAMPLE_ENTRIES, {
    subject: 'english',
    type: 'question',
  });
  assert.deepEqual(noMatch, []);
});

test('filterEntries 不更動原陣列，且缺漏 status 的紀錄預設歸類為 unresolved', () => {
  const original = [
    { id: 'a', type: 'question', subject: 'chinese', source: 'class', content: '舊資料未帶 status' },
    { id: 'b', type: 'mistake', subject: 'chinese', source: 'class', status: 'understood', content: '已懂' },
  ];
  const snapshot = JSON.stringify(original);

  const unresolved = filterEntries(original, { status: 'unresolved' });
  assert.deepEqual(
    unresolved.map((e) => e.id),
    ['a'],
  );
  assert.equal(JSON.stringify(original), snapshot);
});

test('hasActiveFilters 可正確判斷四維度是否啟用任何篩選條件', () => {
  assert.equal(hasActiveFilters(DEFAULT_FILTERS), false);
  assert.equal(hasActiveFilters({ type: 'mistake', subject: 'all', source: 'all', status: 'all' }), true);
  assert.equal(hasActiveFilters({ type: 'all', subject: 'chinese', source: 'all', status: 'all' }), true);
  assert.equal(hasActiveFilters({ type: 'all', subject: 'all', source: 'exam', status: 'all' }), true);
  assert.equal(hasActiveFilters({ type: 'all', subject: 'all', source: 'all', status: 'understood' }), true);
});

test('buildFilteredSaveNotice 在新增紀錄不符合目前篩選時產生提示，符合或未篩選時回傳 null', () => {
  const chineseQuestion = {
    id: 'n1',
    type: 'question',
    subject: 'chinese',
    source: 'class',
    status: 'unresolved',
  };

  // 未篩選時不提示
  assert.equal(buildFilteredSaveNotice(chineseQuestion, DEFAULT_FILTERS), null);

  // 符合目前篩選（國文）時不提示
  assert.equal(
    buildFilteredSaveNotice(chineseQuestion, { subject: 'chinese' }),
    null,
  );

  // 目前篩選為數學，新增國文 => 產生提示文字
  const noticeMath = buildFilteredSaveNotice(chineseQuestion, { subject: 'math' });
  assert.ok(typeof noticeMath === 'string');
  assert.ok(noticeMath.includes('已儲存到國文'));
  assert.ok(noticeMath.includes('目前篩選為數學'));

  // 目前篩選為數學＋錯題，新增國文疑問 => 提示包含國文與數學、錯題
  const noticeCombo = buildFilteredSaveNotice(chineseQuestion, {
    subject: 'math',
    type: 'mistake',
  });
  assert.ok(typeof noticeCombo === 'string');
  assert.ok(noticeCombo.includes('國文'));
  assert.ok(noticeCombo.includes('數學'));
  assert.ok(noticeCombo.includes('錯題'));
});
