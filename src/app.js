import {
  createEntry,
  updateEntry,
  toggleEntryStatus,
  updateEntryOwnWords,
  shouldPromptOwnWords,
  buildStatusToastMessage,
} from './data/entryModel.js';
import {
  getAllEntries,
  putEntry,
  deleteEntry,
  getAllPhotos,
  putPhoto,
  deletePhoto,
  getPhotoStorageSummary,
  getMeta,
  setMeta,
  replaceAllData,
} from './data/db.js';
import {
  buildBackupFilename,
  serializeBackupPayload,
  evaluateBackupReminder,
} from './data/backup.js';
import { evaluatePhotoStorage, PHOTO_WARNING_BYTES } from './data/imageCompress.js';
import {
  DEFAULT_FILTERS,
  filterEntries,
  buildFilteredSaveNotice,
} from './data/filters.js';
import { initEntryForm } from './ui/renderForm.js';
import { initFilterBar } from './ui/renderFilters.js';
import { initAskPanel } from './ui/renderAskPanel.js';
import { initBackupPanel, triggerJsonDownload } from './ui/renderBackupPanel.js';
import { initConfirmDialog, initPhotoLightbox, renderEntryList } from './ui/renderList.js';

const UNDO_TOAST_DURATION_MS = 5000;
const META_KEY_LAST_BACKUP = 'lastBackupAt';

let entries = [];
let photoMap = new Map();
let activeFilters = { ...DEFAULT_FILTERS };
let lastBackupAt = null;
let backupReminderDismissed = false;
const expandedOwnWordsIds = new Set();

function generatePhotoId() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const randomPart = Math.random().toString(16).slice(2, 10);
  return `photo-${Date.now().toString(16)}-${randomPart}`;
}

function getWarningBytesThreshold() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('photoWarnBytes');
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  } catch {
    // 忽略網址參數解析異常，回退預設值
  }
  return PHOTO_WARNING_BYTES;
}

async function updateStorageWarning() {
  const banner = document.querySelector('[data-testid="storage-warning-banner"]');
  if (!banner) return;

  const summary = await getPhotoStorageSummary();
  let quotaBytes = null;
  let usageBytes = null;

  if (navigator.storage && typeof navigator.storage.estimate === 'function') {
    try {
      const estimate = await navigator.storage.estimate();
      if (Number.isFinite(estimate?.quota)) quotaBytes = estimate.quota;
      if (Number.isFinite(estimate?.usage)) usageBytes = estimate.usage;
    } catch {
      // 部分瀏覽器環境不提供配額查詢，改用照片總容量判斷
    }
  }

  const evaluation = evaluatePhotoStorage({
    photoCount: summary.photoCount,
    totalPhotoBytes: summary.totalPhotoBytes,
    quotaBytes,
    usageBytes,
    warningBytes: getWarningBytesThreshold(),
  });

  if (evaluation.level === 'warning') {
    banner.textContent = evaluation.message;
    banner.hidden = false;
  } else {
    banner.textContent = '';
    banner.hidden = true;
  }
}

async function bootstrap() {
  const openAddBtn = document.querySelector('[data-testid="open-add-form-btn"]');
  const filteredSaveNoticeEl = document.querySelector('[data-testid="filtered-save-notice"]');
  const filteredSaveNoticeTextEl = document.querySelector('[data-testid="filtered-save-notice-text"]');
  const filteredSaveShowAllBtn = document.querySelector('[data-testid="filtered-save-show-all-btn"]');

  // Stage 4：溫和提示與 5 秒復原提示
  const ownWordsNudgeEl = document.querySelector('[data-testid="own-words-nudge"]');
  const nudgeWriteNowBtn = document.querySelector('[data-testid="nudge-write-now-btn"]');
  const nudgeSkipBtn = document.querySelector('[data-testid="nudge-skip-btn"]');
  const statusUndoToastEl = document.querySelector('[data-testid="status-undo-toast"]');
  const statusUndoTextEl = document.querySelector('[data-testid="status-undo-text"]');
  const statusUndoBtn = document.querySelector('[data-testid="status-undo-btn"]');

  let nudgeTargetId = null;
  let undoState = null;
  let undoTimer = null;

  const lightbox = initPhotoLightbox();
  initAskPanel();

  async function collectPhotosWithBytes() {
    const rawPhotos = await getAllPhotos();
    const result = [];
    for (const photo of rawPhotos) {
      let bytes = photo.bytes;
      if (!(bytes instanceof Uint8Array)) {
        if (bytes instanceof ArrayBuffer) {
          bytes = new Uint8Array(bytes);
        } else if (photo.blob instanceof Blob) {
          bytes = new Uint8Array(await photo.blob.arrayBuffer());
        } else {
          bytes = new Uint8Array(0);
        }
      }
      result.push({ ...photo, bytes });
    }
    return result;
  }

  function findOldestEntryTimestamp(list) {
    let oldest = null;
    for (const item of list) {
      if (typeof item?.createdAt === 'string' && item.createdAt.trim()) {
        if (!oldest || item.createdAt < oldest) {
          oldest = item.createdAt;
        }
      }
    }
    return oldest;
  }

  function refreshBackupReminderUI() {
    const evaluation = evaluateBackupReminder({
      entryCount: entries.length,
      lastBackupAt,
      oldestEntryAt: findOldestEntryTimestamp(entries),
      now: new Date(),
      dismissedInSession: backupReminderDismissed,
    });
    backupPanel.updateLastBackupTime(lastBackupAt);
    backupPanel.updateReminder(evaluation);
  }

  async function buildCurrentBackup({ suffix = '' } = {}) {
    const [currentEntries, currentPhotos] = await Promise.all([
      getAllEntries(),
      collectPhotosWithBytes(),
    ]);
    const now = new Date();
    const payload = serializeBackupPayload({
      entries: currentEntries,
      photos: currentPhotos,
      exportedAt: now.toISOString(),
    });
    const filename = buildBackupFilename(now, { suffix });
    return {
      payload,
      filename,
      exportedAt: now.toISOString(),
      entryCount: currentEntries.length,
      photoCount: currentPhotos.length,
    };
  }

  const backupPanel = initBackupPanel({
    onExport: async () => {
      const backup = await buildCurrentBackup();
      triggerJsonDownload(backup.payload, backup.filename);
      await setMeta(META_KEY_LAST_BACKUP, backup.exportedAt);
      lastBackupAt = backup.exportedAt;
      backupReminderDismissed = false;
      refreshBackupReminderUI();
      return backup;
    },
    onAutoBackupBeforeRestore: async () => {
      const safetyBackup = await buildCurrentBackup({ suffix: '_還原前' });
      triggerJsonDownload(safetyBackup.payload, safetyBackup.filename);
      return safetyBackup;
    },
    onRestoreBackup: async (parsedBackup) => {
      await replaceAllData({
        entries: parsedBackup.entries,
        photos: parsedBackup.photos,
      });
      expandedOwnWordsIds.clear();
      hideOwnWordsNudge();
      hideUndoToast();
      setFilteredSaveNotice(null);
      activeFilters = { ...DEFAULT_FILTERS };
      filterBar.syncUI(activeFilters);
      await refreshAll();
    },
    getExistingCounts: () => ({
      entryCount: entries.length,
      photoCount: photoMap.size,
    }),
    onDismissReminder: () => {
      backupReminderDismissed = true;
      refreshBackupReminderUI();
    },
  });

  function setFilteredSaveNotice(message) {
    if (!filteredSaveNoticeEl || !filteredSaveNoticeTextEl) return;
    if (message) {
      filteredSaveNoticeTextEl.textContent = message;
      filteredSaveNoticeEl.hidden = false;
    } else {
      filteredSaveNoticeTextEl.textContent = '';
      filteredSaveNoticeEl.hidden = true;
    }
  }

  function showOwnWordsNudge(entryId) {
    nudgeTargetId = entryId;
    if (ownWordsNudgeEl) {
      ownWordsNudgeEl.hidden = false;
    }
  }

  function hideOwnWordsNudge() {
    nudgeTargetId = null;
    if (ownWordsNudgeEl) {
      ownWordsNudgeEl.hidden = true;
    }
  }

  function hideUndoToast() {
    if (undoTimer) {
      clearTimeout(undoTimer);
      undoTimer = null;
    }
    undoState = null;
    if (statusUndoToastEl) {
      statusUndoToastEl.hidden = true;
    }
  }

  function showUndoToast(entryId, previousStatus, nextStatus) {
    if (undoTimer) {
      clearTimeout(undoTimer);
      undoTimer = null;
    }
    undoState = { entryId, previousStatus };
    if (statusUndoTextEl) {
      statusUndoTextEl.textContent = buildStatusToastMessage(nextStatus);
    }
    if (statusUndoToastEl) {
      statusUndoToastEl.hidden = false;
    }
    undoTimer = setTimeout(() => {
      hideUndoToast();
    }, UNDO_TOAST_DURATION_MS);
  }

  const filterBar = initFilterBar({
    onChange: (nextFilters) => {
      activeFilters = nextFilters;
      setFilteredSaveNotice(null);
      renderVisibleList();
    },
    onReset: () => {
      activeFilters = { ...DEFAULT_FILTERS };
      setFilteredSaveNotice(null);
      renderVisibleList();
    },
  });

  if (filteredSaveShowAllBtn) {
    filteredSaveShowAllBtn.addEventListener('click', () => {
      activeFilters = { ...DEFAULT_FILTERS };
      filterBar.syncUI(activeFilters);
      setFilteredSaveNotice(null);
      renderVisibleList();
    });
  }

  if (nudgeSkipBtn) {
    nudgeSkipBtn.addEventListener('click', () => {
      hideOwnWordsNudge();
    });
  }

  if (nudgeWriteNowBtn) {
    nudgeWriteNowBtn.addEventListener('click', () => {
      const targetId = nudgeTargetId;
      hideOwnWordsNudge();
      if (!targetId) return;

      // 若目前狀態篩選把該張卡藏起來，先將狀態篩選切為全部讓學生立即寫
      const visibleNow = filterEntries(entries, activeFilters).some((item) => item.id === targetId);
      if (!visibleNow && activeFilters.status !== 'all') {
        activeFilters = { ...activeFilters, status: 'all' };
        filterBar.syncUI(activeFilters);
      }

      expandedOwnWordsIds.add(targetId);
      renderVisibleList();

      const targetCard = document.querySelector(`[data-testid="entry-card"][data-entry-id="${targetId}"]`);
      const inputEl = targetCard?.querySelector('[data-testid="own-words-input"]');
      if (inputEl) {
        inputEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        inputEl.focus();
      }
    });
  }

  if (statusUndoBtn) {
    statusUndoBtn.addEventListener('click', async () => {
      if (!undoState) return;
      const { entryId, previousStatus } = undoState;
      hideUndoToast();
      if (nudgeTargetId === entryId) {
        hideOwnWordsNudge();
      }

      const target = entries.find((item) => item.id === entryId);
      if (!target) return;

      const reverted = {
        ...target,
        status: previousStatus,
        updatedAt: new Date().toISOString(),
      };
      await putEntry(reverted);
      entries = entries.map((item) => (item.id === entryId ? reverted : item));
      renderVisibleList();
    });
  }

  const confirmDialog = initConfirmDialog({
    onConfirm: async (entry) => {
      await deleteEntry(entry.id);
      if (entry.photoId) {
        await deletePhoto(entry.photoId);
      }
      expandedOwnWordsIds.delete(entry.id);
      if (nudgeTargetId === entry.id) hideOwnWordsNudge();
      if (undoState?.entryId === entry.id) hideUndoToast();
      await refreshAll();
    },
  });

  const entryForm = initEntryForm({
    onSave: async (payload, editingEntry, photoState) => {
      const oldPhotoId = editingEntry?.photoId ?? null;
      let nextPhotoId = oldPhotoId;
      let newPhotoIdToCleanOnFail = null;

      if (photoState?.mode === 'new' && photoState.compressedPhoto) {
        const createdPhotoId = generatePhotoId();
        const photoRecord = {
          id: createdPhotoId,
          blob: photoState.compressedPhoto.blob,
          mimeType: photoState.compressedPhoto.mimeType,
          width: photoState.compressedPhoto.width,
          height: photoState.compressedPhoto.height,
          sizeBytes: photoState.compressedPhoto.sizeBytes,
          createdAt: new Date().toISOString(),
        };
        await putPhoto(photoRecord);
        nextPhotoId = createdPhotoId;
        newPhotoIdToCleanOnFail = createdPhotoId;
      } else if (photoState?.mode === 'none') {
        nextPhotoId = null;
      }

      let savedEntry = null;
      try {
        if (editingEntry) {
          savedEntry = updateEntry(editingEntry, { ...payload, photoId: nextPhotoId });
          await putEntry(savedEntry);
        } else {
          savedEntry = createEntry({ ...payload, photoId: nextPhotoId });
          await putEntry(savedEntry);
        }
      } catch (err) {
        if (newPhotoIdToCleanOnFail) {
          await deletePhoto(newPhotoIdToCleanOnFail).catch(() => {});
        }
        throw err;
      }

      // 舊照片不再被參照時同步刪除，不留孤兒圖檔
      if (oldPhotoId && oldPhotoId !== nextPhotoId) {
        await deletePhoto(oldPhotoId);
      }

      if (editingEntry && savedEntry) {
        expandedOwnWordsIds.delete(savedEntry.id);
      }

      // 若在套用篩選條件下新增了不符合目前篩選的紀錄，顯示友善提示與「顯示全部」入口
      if (!editingEntry && savedEntry) {
        setFilteredSaveNotice(buildFilteredSaveNotice(savedEntry, activeFilters));
      } else {
        setFilteredSaveNotice(null);
      }

      await refreshAll();
    },
  });

  openAddBtn.addEventListener('click', () => {
    entryForm.openForCreate();
  });

  async function handleToggleStatus(entry) {
    const previousStatus = entry.status === 'understood' ? 'understood' : 'unresolved';
    const updated = toggleEntryStatus(entry);
    await putEntry(updated);
    entries = entries.map((item) => (item.id === updated.id ? updated : item));

    showUndoToast(updated.id, previousStatus, updated.status);

    if (shouldPromptOwnWords(updated)) {
      showOwnWordsNudge(updated.id);
    } else {
      hideOwnWordsNudge();
    }

    renderVisibleList();
  }

  function handleToggleOwnWordsExpand(entryId) {
    if (expandedOwnWordsIds.has(entryId)) {
      expandedOwnWordsIds.delete(entryId);
    } else {
      expandedOwnWordsIds.add(entryId);
    }
    renderVisibleList();

    if (expandedOwnWordsIds.has(entryId)) {
      const targetCard = document.querySelector(`[data-testid="entry-card"][data-entry-id="${entryId}"]`);
      const inputEl = targetCard?.querySelector('[data-testid="own-words-input"]');
      if (inputEl) inputEl.focus();
    }
  }

  async function handleSaveOwnWords(entry, rawText, { collapseAfterSave = false } = {}) {
    const latest = entries.find((item) => item.id === entry.id) || entry;
    const updated = updateEntryOwnWords(latest, rawText);
    await putEntry(updated);
    entries = entries.map((item) => (item.id === updated.id ? updated : item));

    // 同步更新目前綁定的 entry 物件，避免失焦重覆存檔
    entry.ownWords = updated.ownWords;
    entry.updatedAt = updated.updatedAt;

    if (nudgeTargetId === updated.id && updated.ownWords.length > 0) {
      hideOwnWordsNudge();
    }

    if (collapseAfterSave) {
      expandedOwnWordsIds.delete(updated.id);
      renderVisibleList();
    }
  }

  function renderVisibleList() {
    const visibleEntries = filterEntries(entries, activeFilters);
    renderEntryList(visibleEntries, {
      totalCount: entries.length,
      photoMap,
      expandedOwnWordsIds,
      onEdit: (entry) => entryForm.openForEdit(entry, entry.photoId ? photoMap.get(entry.photoId) : null),
      onRequestDelete: (entry) => confirmDialog.open(entry),
      onOpenLightbox: (photoRecord, entry) => lightbox.open(photoRecord, entry),
      onToggleStatus: handleToggleStatus,
      onToggleOwnWordsExpand: handleToggleOwnWordsExpand,
      onSaveOwnWords: handleSaveOwnWords,
    });
  }

  async function refreshAll() {
    const [loadedEntries, loadedPhotos, storedLastBackup] = await Promise.all([
      getAllEntries(),
      getAllPhotos(),
      getMeta(META_KEY_LAST_BACKUP),
    ]);
    entries = loadedEntries;
    photoMap = new Map(loadedPhotos.map((photo) => [photo.id, photo]));
    lastBackupAt = typeof storedLastBackup === 'string' ? storedLastBackup : null;

    renderVisibleList();
    refreshBackupReminderUI();
    await updateStorageWarning();
  }

  await refreshAll();
}

bootstrap().catch((err) => {
  console.error('初始化失敗:', err);
});
