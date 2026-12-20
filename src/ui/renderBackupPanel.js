import { parseAndValidateBackup } from '../data/backup.js';

export function triggerJsonDownload(payloadObject, filename) {
  const jsonText = JSON.stringify(payloadObject, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
}

function formatBackupTime(isoString) {
  if (!isoString) return '尚未匯出過備份';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '尚未匯出過備份';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `上次備份：${y}/${m}/${d} ${hh}:${mm}`;
}

export function initBackupPanel({
  onExport,
  onRestoreBackup,
  onAutoBackupBeforeRestore,
  getExistingCounts,
  onDismissReminder,
}) {
  const exportBtn = document.querySelector('[data-testid="backup-export-btn"]');
  const importBtn = document.querySelector('[data-testid="backup-import-btn"]');
  const importInput = document.querySelector('[data-testid="backup-import-input"]');
  const lastTimeEl = document.querySelector('[data-testid="backup-last-time"]');
  const feedbackEl = document.querySelector('[data-testid="backup-feedback"]');

  const reminderBannerEl = document.querySelector('[data-testid="backup-reminder-banner"]');
  const reminderTextEl = document.querySelector('[data-testid="backup-reminder-text"]');
  const reminderExportBtn = document.querySelector('[data-testid="backup-reminder-export-btn"]');
  const reminderDismissBtn = document.querySelector('[data-testid="backup-reminder-dismiss-btn"]');

  const confirmDialog = document.querySelector('[data-testid="restore-confirm-dialog"]');
  const confirmMessageEl = document.querySelector('[data-testid="restore-confirm-message"]');
  const confirmCancelBtn = document.querySelector('[data-testid="restore-cancel-btn"]');
  const confirmOkBtn = document.querySelector('[data-testid="restore-confirm-btn"]');

  let pendingBackup = null;

  function setFeedback(message, state = 'success') {
    if (!feedbackEl) return;
    if (!message) {
      feedbackEl.textContent = '';
      feedbackEl.hidden = true;
      feedbackEl.removeAttribute('data-state');
      return;
    }
    feedbackEl.textContent = message;
    feedbackEl.dataset.state = state;
    feedbackEl.hidden = false;
  }

  function updateLastBackupTime(isoString) {
    if (lastTimeEl) {
      lastTimeEl.textContent = formatBackupTime(isoString);
    }
  }

  function updateReminder(evaluation) {
    if (!reminderBannerEl || !reminderTextEl) return;
    if (evaluation?.shouldRemind) {
      reminderTextEl.textContent = evaluation.message;
      reminderBannerEl.hidden = false;
    } else {
      reminderTextEl.textContent = '';
      reminderBannerEl.hidden = true;
    }
  }

  function openRestoreConfirm(parsedBackup, existingCounts) {
    if (!confirmDialog) return;
    pendingBackup = parsedBackup;
    if (confirmMessageEl) {
      confirmMessageEl.textContent =
        `目前裝置已有 ${existingCounts.entryCount} 筆紀錄（${existingCounts.photoCount} 張照片），` +
        `備份檔含 ${parsedBackup.entries.length} 筆紀錄（${parsedBackup.photos.length} 張照片）。` +
        '按下「確認覆蓋還原」後，系統會先自動下載一份「_還原前」安全備份檔，再進行覆蓋還原。';
    }
    confirmDialog.hidden = false;
    confirmCancelBtn?.focus();
  }

  function closeRestoreConfirm() {
    pendingBackup = null;
    if (confirmDialog) {
      confirmDialog.hidden = true;
    }
  }

  async function handleExportClick() {
    if (!onExport) return;
    if (exportBtn) exportBtn.disabled = true;
    if (reminderExportBtn) reminderExportBtn.disabled = true;
    try {
      const result = await onExport();
      setFeedback(
        `已匯出備份「${result.filename}」（共 ${result.entryCount} 筆紀錄、${result.photoCount} 張照片）。`,
        'success',
      );
    } catch (err) {
      setFeedback(err?.message || '匯出備份失敗，請稍後再試。', 'error');
    } finally {
      if (exportBtn) exportBtn.disabled = false;
      if (reminderExportBtn) reminderExportBtn.disabled = false;
    }
  }

  if (exportBtn) {
    exportBtn.addEventListener('click', handleExportClick);
  }

  if (reminderExportBtn) {
    reminderExportBtn.addEventListener('click', handleExportClick);
  }

  if (reminderDismissBtn) {
    reminderDismissBtn.addEventListener('click', () => {
      if (onDismissReminder) onDismissReminder();
    });
  }

  if (importBtn && importInput) {
    importBtn.addEventListener('click', () => {
      importInput.click();
    });

    importInput.addEventListener('change', async () => {
      const file = importInput.files?.[0];
      importInput.value = '';
      if (!file) return;

      let rawText;
      try {
        rawText = await file.text();
      } catch {
        setFeedback('無法讀取選擇的檔案，請再試一次（現有資料未受影響）。', 'error');
        return;
      }

      const parsed = parseAndValidateBackup(rawText);
      if (!parsed.valid) {
        setFeedback(parsed.error, 'error');
        return;
      }

      const existing = getExistingCounts ? getExistingCounts() : { entryCount: 0, photoCount: 0 };
      if (existing.entryCount > 0 || existing.photoCount > 0) {
        openRestoreConfirm(parsed, existing);
        return;
      }

      try {
        await onRestoreBackup(parsed);
        setFeedback(
          `已還原備份（共 ${parsed.entries.length} 筆紀錄、${parsed.photos.length} 張照片）。`,
          'success',
        );
      } catch (err) {
        setFeedback(err?.message || '還原備份失敗，現有資料未受影響。', 'error');
      }
    });
  }

  if (confirmCancelBtn) {
    confirmCancelBtn.addEventListener('click', closeRestoreConfirm);
  }

  if (confirmOkBtn) {
    confirmOkBtn.addEventListener('click', async () => {
      if (!pendingBackup) return;
      const targetBackup = pendingBackup;
      confirmOkBtn.disabled = true;
      try {
        // 覆蓋寫入前，先自動下載一份目前資料的「_還原前」安全備份
        let safetyFilename = '';
        if (onAutoBackupBeforeRestore) {
          const safetyResult = await onAutoBackupBeforeRestore();
          safetyFilename = safetyResult?.filename || '';
        }

        await onRestoreBackup(targetBackup);
        closeRestoreConfirm();

        const safetyHint = safetyFilename ? `（已先自動下載原資料備份：${safetyFilename}）` : '';
        setFeedback(
          `已還原備份（共 ${targetBackup.entries.length} 筆紀錄、${targetBackup.photos.length} 張照片）${safetyHint}。`,
          'success',
        );
      } catch (err) {
        closeRestoreConfirm();
        setFeedback(err?.message || '還原備份失敗，現有資料未受影響。', 'error');
      } finally {
        confirmOkBtn.disabled = false;
      }
    });
  }

  if (confirmDialog) {
    confirmDialog.addEventListener('click', (event) => {
      if (event.target === confirmDialog) {
        closeRestoreConfirm();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !confirmDialog.hidden) {
        closeRestoreConfirm();
      }
    });
  }

  return {
    updateLastBackupTime,
    updateReminder,
    setFeedback,
  };
}
