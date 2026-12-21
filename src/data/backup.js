import { SUBJECT_MAP, TYPE_MAP, SOURCE_MAP, STATUS_MAP } from './constants.js';

export const BACKUP_APP_ID = 'cap-review-dashboard';
export const BACKUP_SCHEMA_VERSION = 1;
export const BACKUP_REMINDER_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;
const BASE64_CHUNK_SIZE = 0x8000;
const BASE64_PATTERN = /^[A-Za-z0-9+/]*={0,2}$/;

export function buildBackupFilename(date = new Date(), { suffix = '' } = {}) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const year = String(d.getFullYear());
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const safeSuffix = typeof suffix === 'string' ? suffix : '';
  return `錯題本備份_${year}-${month}-${day}${safeSuffix}.json`;
}

export function uint8ArrayToBase64(input) {
  const bytes =
    input instanceof Uint8Array
      ? input
      : input instanceof ArrayBuffer
        ? new Uint8Array(input)
        : null;

  if (!bytes || bytes.byteLength === 0) {
    return '';
  }

  let binary = '';
  for (let offset = 0; offset < bytes.byteLength; offset += BASE64_CHUNK_SIZE) {
    const slice = bytes.subarray(offset, offset + BASE64_CHUNK_SIZE);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64) {
  if (typeof base64 !== 'string') {
    throw new Error('Base64 資料格式錯誤。');
  }
  const cleaned = base64.trim();
  if (cleaned.length === 0) {
    return new Uint8Array(0);
  }
  if (cleaned.length % 4 !== 0 || !BASE64_PATTERN.test(cleaned)) {
    throw new Error('照片 Base64 編碼損毀。');
  }

  let binary;
  try {
    binary = atob(cleaned);
  } catch {
    throw new Error('無法解碼照片 Base64 資料。');
  }

  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function serializeBackupPayload({ entries = [], photos = [], exportedAt } = {}) {
  const timestamp = exportedAt ?? new Date().toISOString();

  const normalizedEntries = (Array.isArray(entries) ? entries : []).map((item) => ({
    id: String(item.id),
    type: item.type,
    subject: item.subject,
    source: item.source,
    content: typeof item.content === 'string' ? item.content.trim() : '',
    status: item.status === 'understood' ? 'understood' : 'unresolved',
    ownWords: typeof item.ownWords === 'string' ? item.ownWords.trim() : '',
    photoId:
      typeof item.photoId === 'string' && item.photoId.trim().length > 0
        ? item.photoId.trim()
        : null,
    createdAt: item.createdAt || timestamp,
    updatedAt: item.updatedAt || item.createdAt || timestamp,
  }));

  const normalizedPhotos = (Array.isArray(photos) ? photos : []).map((photo) => {
    const dataBase64 =
      typeof photo.dataBase64 === 'string'
        ? photo.dataBase64
        : uint8ArrayToBase64(photo.bytes);
    const sizeBytes =
      Number(photo.sizeBytes) ||
      (photo.bytes instanceof Uint8Array ? photo.bytes.byteLength : 0);

    return {
      id: String(photo.id),
      mimeType: photo.mimeType || 'image/jpeg',
      width: Number.isFinite(Number(photo.width)) ? Number(photo.width) : 0,
      height: Number.isFinite(Number(photo.height)) ? Number(photo.height) : 0,
      sizeBytes,
      createdAt: photo.createdAt || timestamp,
      dataBase64,
    };
  });

  return {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: timestamp,
    entries: normalizedEntries,
    photos: normalizedPhotos,
  };
}

export function parseAndValidateBackup(rawText) {
  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return { valid: false, error: '備份檔內容是空的，請選擇正確的錯題本備份檔（.json）。' };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, error: '檔案不是合法的 JSON 格式，無法還原（現有資料未受影響）。' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { valid: false, error: '備份檔格式不正確，無法還原（現有資料未受影響）。' };
  }

  if (parsed.app !== BACKUP_APP_ID) {
    return { valid: false, error: '這不是「會考複習儀表板」的備份檔，無法還原（現有資料未受影響）。' };
  }

  if (parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      valid: false,
      error: `不支援的備份檔版本（v${String(parsed.schemaVersion)}），無法還原（現有資料未受影響）。`,
    };
  }

  if (!Array.isArray(parsed.entries) || !Array.isArray(parsed.photos)) {
    return { valid: false, error: '備份檔缺少必要的紀錄或照片資料，無法還原（現有資料未受影響）。' };
  }

  const nowIso = new Date().toISOString();
  const normalizedPhotos = [];
  const photoIdSet = new Set();

  for (let i = 0; i < parsed.photos.length; i += 1) {
    const rawPhoto = parsed.photos[i];
    if (!rawPhoto || typeof rawPhoto !== 'object') {
      return { valid: false, error: `第 ${i + 1} 張照片資料格式損毀，無法還原。` };
    }
    const id = typeof rawPhoto.id === 'string' ? rawPhoto.id.trim() : '';
    const mimeType = typeof rawPhoto.mimeType === 'string' ? rawPhoto.mimeType.trim() : '';
    const dataBase64 = typeof rawPhoto.dataBase64 === 'string' ? rawPhoto.dataBase64.trim() : '';

    if (!id || photoIdSet.has(id)) {
      return { valid: false, error: `第 ${i + 1} 張照片編號缺失或重複，無法還原。` };
    }
    if (!mimeType.startsWith('image/')) {
      return { valid: false, error: `第 ${i + 1} 張照片格式不正確（非圖片類型），無法還原。` };
    }
    if (!dataBase64) {
      return { valid: false, error: `第 ${i + 1} 張照片影像資料遺失，無法還原。` };
    }

    let bytes;
    try {
      bytes = base64ToUint8Array(dataBase64);
    } catch {
      return { valid: false, error: `第 ${i + 1} 張照片影像資料損毀，無法還原。` };
    }

    if (bytes.byteLength === 0) {
      return { valid: false, error: `第 ${i + 1} 張照片影像資料為空，無法還原。` };
    }

    photoIdSet.add(id);
    normalizedPhotos.push({
      id,
      bytes,
      mimeType,
      width: Number.isFinite(Number(rawPhoto.width)) ? Number(rawPhoto.width) : 0,
      height: Number.isFinite(Number(rawPhoto.height)) ? Number(rawPhoto.height) : 0,
      sizeBytes: Number(rawPhoto.sizeBytes) || bytes.byteLength,
      createdAt:
        typeof rawPhoto.createdAt === 'string' && rawPhoto.createdAt.trim()
          ? rawPhoto.createdAt
          : nowIso,
    });
  }

  const normalizedEntries = [];
  const entryIdSet = new Set();

  for (let i = 0; i < parsed.entries.length; i += 1) {
    const rawEntry = parsed.entries[i];
    if (!rawEntry || typeof rawEntry !== 'object') {
      return { valid: false, error: `第 ${i + 1} 筆紀錄格式損毀，無法還原。` };
    }

    const id = typeof rawEntry.id === 'string' ? rawEntry.id.trim() : '';
    if (!id || entryIdSet.has(id)) {
      return { valid: false, error: `第 ${i + 1} 筆紀錄編號缺失或重複，無法還原。` };
    }
    if (!TYPE_MAP[rawEntry.type]) {
      return { valid: false, error: `第 ${i + 1} 筆紀錄的類型不正確，無法還原。` };
    }
    if (!SUBJECT_MAP[rawEntry.subject]) {
      return { valid: false, error: `第 ${i + 1} 筆紀錄的科目不正確，無法還原。` };
    }
    if (!SOURCE_MAP[rawEntry.source]) {
      return { valid: false, error: `第 ${i + 1} 筆紀錄的來源不正確，無法還原。` };
    }
    if (typeof rawEntry.content !== 'string' || rawEntry.content.trim().length === 0) {
      return { valid: false, error: `第 ${i + 1} 筆紀錄內容空白，無法還原。` };
    }

    let status = 'unresolved';
    if (rawEntry.status !== undefined && rawEntry.status !== null) {
      if (!STATUS_MAP[rawEntry.status]) {
        return { valid: false, error: `第 ${i + 1} 筆紀錄的學習狀態不正確，無法還原。` };
      }
      status = rawEntry.status;
    }

    let ownWords = '';
    if (rawEntry.ownWords !== undefined && rawEntry.ownWords !== null) {
      if (typeof rawEntry.ownWords !== 'string') {
        return { valid: false, error: `第 ${i + 1} 筆紀錄的筆記欄位格式錯誤，無法還原。` };
      }
      ownWords = rawEntry.ownWords.trim();
    }

    let photoId = null;
    if (rawEntry.photoId !== undefined && rawEntry.photoId !== null && rawEntry.photoId !== '') {
      if (typeof rawEntry.photoId !== 'string' || !photoIdSet.has(rawEntry.photoId.trim())) {
        return { valid: false, error: `第 ${i + 1} 筆紀錄參照的照片不存在，無法還原。` };
      }
      photoId = rawEntry.photoId.trim();
    }

    const createdAt =
      typeof rawEntry.createdAt === 'string' && rawEntry.createdAt.trim()
        ? rawEntry.createdAt
        : nowIso;
    const updatedAt =
      typeof rawEntry.updatedAt === 'string' && rawEntry.updatedAt.trim()
        ? rawEntry.updatedAt
        : createdAt;

    entryIdSet.add(id);
    normalizedEntries.push({
      id,
      type: rawEntry.type,
      subject: rawEntry.subject,
      source: rawEntry.source,
      content: rawEntry.content.trim(),
      status,
      ownWords,
      photoId,
      createdAt,
      updatedAt,
    });
  }

  return {
    valid: true,
    exportedAt:
      typeof parsed.exportedAt === 'string' && parsed.exportedAt.trim()
        ? parsed.exportedAt
        : nowIso,
    entries: normalizedEntries,
    photos: normalizedPhotos,
  };
}

export function evaluateBackupReminder({
  entryCount = 0,
  lastBackupAt = null,
  oldestEntryAt = null,
  now = new Date(),
  dismissedInSession = false,
} = {}) {
  if (!Number.isFinite(Number(entryCount)) || Number(entryCount) <= 0) {
    return { shouldRemind: false, reason: 'no-entries', daysSince: null, message: '' };
  }

  if (dismissedInSession) {
    return { shouldRemind: false, reason: 'dismissed', daysSince: null, message: '' };
  }

  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  if (Number.isNaN(nowMs)) {
    return { shouldRemind: false, reason: 'none', daysSince: null, message: '' };
  }

  const reminderThresholdMs = BACKUP_REMINDER_DAYS * DAY_MS;

  if (typeof lastBackupAt === 'string' && lastBackupAt.trim().length > 0) {
    const lastMs = new Date(lastBackupAt).getTime();
    if (!Number.isNaN(lastMs)) {
      const elapsedMs = nowMs - lastMs;
      const daysSince = Math.max(0, Math.floor(elapsedMs / DAY_MS));
      if (elapsedMs >= reminderThresholdMs) {
        return {
          shouldRemind: true,
          reason: 'overdue',
          daysSince,
          message: `距離上次備份已超過 ${BACKUP_REMINDER_DAYS} 天（上次備份約 ${daysSince} 天前），建議匯出一份備份檔保存在裝置裡。`,
        };
      }
      return { shouldRemind: false, reason: 'recent', daysSince, message: '' };
    }
  }

  if (typeof oldestEntryAt === 'string' && oldestEntryAt.trim().length > 0) {
    const oldestMs = new Date(oldestEntryAt).getTime();
    if (!Number.isNaN(oldestMs)) {
      const elapsedMs = nowMs - oldestMs;
      const daysSince = Math.max(0, Math.floor(elapsedMs / DAY_MS));
      if (elapsedMs >= reminderThresholdMs) {
        return {
          shouldRemind: true,
          reason: 'never-backed-up',
          daysSince,
          message: `目前紀錄已累積超過 ${BACKUP_REMINDER_DAYS} 天還沒備份過，建議先匯出一份備份檔保存。`,
        };
      }
    }
  }

  return { shouldRemind: false, reason: 'recent', daysSince: null, message: '' };
}
