export const SUBJECTS = Object.freeze([
  Object.freeze({ id: 'chinese', label: '國文', color: '#B85346', tint: '#F8EBE9' }),
  Object.freeze({ id: 'english', label: '英文', color: '#3D5A80', tint: '#E9EFF5' }),
  Object.freeze({ id: 'math', label: '數學', color: '#B87D22', tint: '#F9F2E4' }),
  Object.freeze({ id: 'science', label: '自然', color: '#4A7856', tint: '#EBF3ED' }),
  Object.freeze({ id: 'social', label: '社會', color: '#7A5C7A', tint: '#F3EDF3' }),
]);

export const ENTRY_TYPES = Object.freeze([
  Object.freeze({ id: 'question', label: '疑問' }),
  Object.freeze({ id: 'mistake', label: '錯題' }),
]);

export const SOURCES = Object.freeze([
  Object.freeze({ id: 'class', label: '上課' }),
  Object.freeze({ id: 'workbook', label: '練習本' }),
  Object.freeze({ id: 'exam', label: '考卷' }),
]);

export const STATUSES = Object.freeze([
  Object.freeze({ id: 'unresolved', label: '還沒懂' }),
  Object.freeze({ id: 'understood', label: '懂了' }),
]);

export const SUBJECT_MAP = Object.freeze(
  Object.fromEntries(SUBJECTS.map((item) => [item.id, item])),
);

export const TYPE_MAP = Object.freeze(
  Object.fromEntries(ENTRY_TYPES.map((item) => [item.id, item])),
);

export const SOURCE_MAP = Object.freeze(
  Object.fromEntries(SOURCES.map((item) => [item.id, item])),
);

export const STATUS_MAP = Object.freeze(
  Object.fromEntries(STATUSES.map((item) => [item.id, item])),
);
