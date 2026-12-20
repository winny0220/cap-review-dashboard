import { SUBJECT_MAP, TYPE_MAP, SOURCE_MAP } from './constants.js';

function generateId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const randomPart = Math.random().toString(16).slice(2, 10);
  return `entry-${Date.now().toString(16)}-${randomPart}`;
}

export function validateEntryInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['請填寫完整的紀錄資料。'] };
  }

  if (!TYPE_MAP[input.type]) {
    errors.push('請選擇類型（疑問或錯題）。');
  }

  if (!SUBJECT_MAP[input.subject]) {
    errors.push('請選擇正確的科目。');
  }

  if (!SOURCE_MAP[input.source]) {
    errors.push('請選擇正確的來源（上課、練習本或考卷）。');
  }

  if (typeof input.content !== 'string' || input.content.trim().length === 0) {
    errors.push('請輸入問題或錯題內容，不能空白。');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function createEntry(input, options = {}) {
  const validation = validateEntryInput(input);
  if (!validation.valid) {
    throw new Error(validation.errors.join(' '));
  }

  const timestamp = options.now ?? new Date().toISOString();
  const id = options.id ?? generateId();
  const photoId =
    typeof input.photoId === 'string' && input.photoId.trim().length > 0
      ? input.photoId.trim()
      : null;

  // 僅保留白名單欄位，嚴格排除任何個人識別資訊
  return {
    id,
    type: input.type,
    subject: input.subject,
    source: input.source,
    content: input.content.trim(),
    status: 'unresolved',
    ownWords: '',
    photoId,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function updateEntry(existingEntry, patch, options = {}) {
  if (!existingEntry || typeof existingEntry !== 'object') {
    throw new Error('找不到要編輯的原始紀錄。');
  }

  const mergedInput = {
    type: patch?.type ?? existingEntry.type,
    subject: patch?.subject ?? existingEntry.subject,
    source: patch?.source ?? existingEntry.source,
    content: patch?.content !== undefined ? patch.content : existingEntry.content,
  };

  const validation = validateEntryInput(mergedInput);
  if (!validation.valid) {
    throw new Error(validation.errors.join(' '));
  }

  const timestamp = options.now ?? new Date().toISOString();
  const hasPhotoPatch = Boolean(patch && Object.prototype.hasOwnProperty.call(patch, 'photoId'));
  const nextPhotoId = hasPhotoPatch
    ? typeof patch.photoId === 'string' && patch.photoId.trim().length > 0
      ? patch.photoId.trim()
      : null
    : existingEntry.photoId ?? null;

  return {
    id: existingEntry.id,
    type: mergedInput.type,
    subject: mergedInput.subject,
    source: mergedInput.source,
    content: mergedInput.content.trim(),
    status: existingEntry.status,
    ownWords: existingEntry.ownWords,
    photoId: nextPhotoId,
    createdAt: existingEntry.createdAt,
    updatedAt: timestamp,
  };
}

export function toggleEntryStatus(existingEntry, options = {}) {
  if (!existingEntry || typeof existingEntry !== 'object') {
    throw new Error('找不到要切換狀態的紀錄。');
  }

  const currentStatus = existingEntry.status === 'understood' ? 'understood' : 'unresolved';
  const nextStatus = currentStatus === 'understood' ? 'unresolved' : 'understood';
  const timestamp = options.now ?? new Date().toISOString();

  return {
    ...existingEntry,
    status: nextStatus,
    updatedAt: timestamp,
  };
}

export function updateEntryOwnWords(existingEntry, ownWords, options = {}) {
  if (!existingEntry || typeof existingEntry !== 'object') {
    throw new Error('找不到要儲存筆記的紀錄。');
  }

  const normalized = typeof ownWords === 'string' ? ownWords.trim() : '';
  const timestamp = options.now ?? new Date().toISOString();

  return {
    ...existingEntry,
    ownWords: normalized,
    updatedAt: timestamp,
  };
}

export function shouldPromptOwnWords(entry) {
  if (!entry || typeof entry !== 'object') return false;
  if (entry.status !== 'understood') return false;
  return !(typeof entry.ownWords === 'string' && entry.ownWords.trim().length > 0);
}

export function buildStatusToastMessage(nextStatus) {
  return nextStatus === 'understood' ? '已標記懂了' : '已改回還沒懂';
}
