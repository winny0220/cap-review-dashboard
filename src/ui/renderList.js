import { SUBJECT_MAP, TYPE_MAP, SOURCE_MAP } from '../data/constants.js';
import { formatBytes } from '../data/imageCompress.js';
import { getSubjectAskAction, getSubjectExtraLinks } from '../config/links.js';

let activeCardObjectUrls = [];

function revokeCardObjectUrls() {
  for (const url of activeCardObjectUrls) {
    URL.revokeObjectURL(url);
  }
  activeCardObjectUrls = [];
}

function formatTimestamp(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${month}/${day} ${hours}:${minutes}`;
}

export function initConfirmDialog({ onConfirm }) {
  const dialog = document.querySelector('[data-testid="confirm-dialog"]');
  const confirmBtn = document.querySelector('[data-testid="confirm-delete-btn"]');
  const cancelBtn = document.querySelector('[data-testid="cancel-delete-btn"]');

  let pendingEntry = null;

  function open(entry) {
    pendingEntry = entry;
    dialog.hidden = false;
    cancelBtn.focus();
  }

  function close() {
    pendingEntry = null;
    dialog.hidden = true;
  }

  cancelBtn.addEventListener('click', close);

  confirmBtn.addEventListener('click', async () => {
    if (!pendingEntry) return;
    const target = pendingEntry;
    confirmBtn.disabled = true;
    try {
      await onConfirm(target);
      close();
    } finally {
      confirmBtn.disabled = false;
    }
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      close();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !dialog.hidden) {
      close();
    }
  });

  return { open, close };
}

export function initPhotoLightbox() {
  const lightbox = document.querySelector('[data-testid="photo-lightbox"]');
  const imgEl = document.querySelector('[data-testid="lightbox-img"]');
  const metaEl = document.querySelector('[data-testid="lightbox-meta"]');
  const closeBtn = document.querySelector('[data-testid="lightbox-close-btn"]');

  let activeUrl = null;

  function revokeActiveUrl() {
    if (activeUrl) {
      URL.revokeObjectURL(activeUrl);
      activeUrl = null;
    }
  }

  function open(photoRecord, entry) {
    if (!photoRecord || !photoRecord.blob) return;
    revokeActiveUrl();
    activeUrl = URL.createObjectURL(photoRecord.blob);
    imgEl.src = activeUrl;

    const subjectLabel = SUBJECT_MAP[entry?.subject]?.label || '';
    const dimText =
      photoRecord.width && photoRecord.height
        ? `${photoRecord.width}×${photoRecord.height}`
        : '';
    const sizeText = formatBytes(photoRecord.sizeBytes || photoRecord.blob.size);
    metaEl.textContent = [subjectLabel, dimText, sizeText].filter(Boolean).join(' · ') || '題目照片';

    lightbox.hidden = false;
    closeBtn.focus();
  }

  function close() {
    lightbox.hidden = true;
    imgEl.removeAttribute('src');
    revokeActiveUrl();
  }

  closeBtn.addEventListener('click', close);

  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) {
      close();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !lightbox.hidden) {
      close();
    }
  });

  return { open, close };
}

export function renderEntryList(
  entries,
  {
    totalCount = entries.length,
    photoMap = new Map(),
    expandedOwnWordsIds = new Set(),
    onEdit,
    onRequestDelete,
    onOpenLightbox,
    onToggleStatus,
    onToggleOwnWordsExpand,
    onSaveOwnWords,
  },
) {
  const listEl = document.querySelector('[data-testid="entry-list"]');
  const emptyStateEl = document.querySelector('[data-testid="empty-state"]');
  const filterEmptyStateEl = document.querySelector('[data-testid="filter-empty-state"]');
  const countEl = document.querySelector('[data-testid="entry-count"]');

  revokeCardObjectUrls();
  countEl.textContent = `共 ${entries.length} 筆`;
  emptyStateEl.hidden = totalCount > 0;
  if (filterEmptyStateEl) {
    filterEmptyStateEl.hidden = !(totalCount > 0 && entries.length === 0);
  }
  listEl.textContent = '';

  const fragment = document.createDocumentFragment();

  for (const entry of entries) {
    const subjectInfo = SUBJECT_MAP[entry.subject];
    const typeInfo = TYPE_MAP[entry.type];
    const sourceInfo = SOURCE_MAP[entry.source];
    const entryStatus = entry.status === 'understood' ? 'understood' : 'unresolved';
    const hasOwnWords = typeof entry.ownWords === 'string' && entry.ownWords.trim().length > 0;
    const isExpanded = expandedOwnWordsIds.has(entry.id);

    const card = document.createElement('article');
    card.className = 'entry-card';
    card.dataset.testid = 'entry-card';
    card.dataset.entryId = entry.id;
    card.dataset.subject = entry.subject;
    card.dataset.type = entry.type;
    card.dataset.source = entry.source;
    card.dataset.status = entryStatus;

    // 卡片頂部資訊列（左：科目／類型／來源；右：學習狀態切換＋時間）
    const metaRow = document.createElement('div');
    metaRow.className = 'entry-card-meta';

    const badges = document.createElement('div');
    badges.className = 'entry-badges';

    const subjectBadge = document.createElement('span');
    subjectBadge.className = 'badge badge-subject';
    subjectBadge.dataset.testid = 'entry-subject-badge';
    subjectBadge.textContent = subjectInfo ? subjectInfo.label : entry.subject;

    const typeBadge = document.createElement('span');
    typeBadge.className = 'badge badge-type';
    typeBadge.dataset.type = entry.type;
    typeBadge.dataset.testid = 'entry-type-badge';
    typeBadge.textContent = typeInfo ? typeInfo.label : entry.type;

    const sourceBadge = document.createElement('span');
    sourceBadge.className = 'badge badge-source';
    sourceBadge.dataset.testid = 'entry-source-badge';
    sourceBadge.textContent = sourceInfo ? sourceInfo.label : entry.source;

    badges.append(subjectBadge, typeBadge, sourceBadge);

    const metaRight = document.createElement('div');
    metaRight.className = 'entry-meta-right';

    const timeEl = document.createElement('time');
    timeEl.className = 'entry-time';
    timeEl.dateTime = entry.createdAt;
    timeEl.textContent = formatTimestamp(entry.createdAt);

    const statusBtn = document.createElement('button');
    statusBtn.type = 'button';
    statusBtn.className = `status-toggle-btn ${entryStatus === 'understood' ? 'is-understood' : 'is-unresolved'}`;
    statusBtn.dataset.testid = 'entry-status-toggle-btn';
    statusBtn.setAttribute('aria-pressed', String(entryStatus === 'understood'));
    statusBtn.textContent = entryStatus === 'understood' ? '✓ 懂了' : '還沒懂';
    statusBtn.addEventListener('click', () => {
      if (onToggleStatus) onToggleStatus(entry);
    });

    metaRight.append(timeEl, statusBtn);
    metaRow.append(badges, metaRight);

    // 內容區
    const contentEl = document.createElement('p');
    contentEl.className = 'entry-content';
    contentEl.dataset.testid = 'entry-content';
    contentEl.textContent = entry.content;

    card.append(metaRow, contentEl);

    // 照片縮圖（點擊放大檢視）
    const photoRecord = entry.photoId ? photoMap.get(entry.photoId) : null;
    if (photoRecord && photoRecord.blob) {
      const objectUrl = URL.createObjectURL(photoRecord.blob);
      activeCardObjectUrls.push(objectUrl);

      const photoBtn = document.createElement('button');
      photoBtn.type = 'button';
      photoBtn.className = 'entry-photo-btn';
      photoBtn.dataset.testid = 'entry-photo-btn';
      photoBtn.setAttribute('aria-label', '放大檢視照片');

      const imgEl = document.createElement('img');
      imgEl.className = 'entry-photo-img';
      imgEl.src = objectUrl;
      imgEl.alt = `${subjectInfo ? subjectInfo.label : ''}題目照片`;
      imgEl.dataset.testid = 'entry-photo-img';
      imgEl.dataset.photoId = photoRecord.id;
      imgEl.dataset.width = String(photoRecord.width || '');
      imgEl.dataset.height = String(photoRecord.height || '');
      imgEl.dataset.sizeBytes = String(photoRecord.sizeBytes || photoRecord.blob.size || 0);

      const caption = document.createElement('span');
      caption.className = 'entry-photo-caption';
      caption.textContent = '點一下放大看照片';

      photoBtn.append(imgEl, caption);
      photoBtn.addEventListener('click', () => {
        if (onOpenLightbox) onOpenLightbox(photoRecord, entry);
      });

      card.append(photoBtn);
    }

    // Stage 4：收合式「用自己的話講一次」筆記區
    const ownWordsSection = document.createElement('div');
    ownWordsSection.className = 'own-words-section';

    const ownWordsToggleBtn = document.createElement('button');
    ownWordsToggleBtn.type = 'button';
    ownWordsToggleBtn.className = 'own-words-toggle-btn';
    ownWordsToggleBtn.dataset.testid = 'own-words-toggle-btn';
    ownWordsToggleBtn.setAttribute('aria-expanded', String(isExpanded));
    if (isExpanded) {
      ownWordsToggleBtn.textContent = '收合「用自己的話講一次」';
    } else if (hasOwnWords) {
      ownWordsToggleBtn.textContent = '用自己的話講一次（點此編輯）';
    } else {
      ownWordsToggleBtn.textContent = '用自己的話講一次';
    }
    ownWordsToggleBtn.addEventListener('click', () => {
      if (onToggleOwnWordsExpand) onToggleOwnWordsExpand(entry.id);
    });

    ownWordsSection.append(ownWordsToggleBtn);

    // 收合且已有內容時，顯示前兩行預覽
    if (!isExpanded && hasOwnWords) {
      const previewEl = document.createElement('p');
      previewEl.className = 'own-words-preview';
      previewEl.dataset.testid = 'own-words-preview';
      previewEl.textContent = entry.ownWords;
      previewEl.addEventListener('click', () => {
        if (onToggleOwnWordsExpand) onToggleOwnWordsExpand(entry.id);
      });
      ownWordsSection.append(previewEl);
    }

    // 展開狀態才顯示輸入框與儲存按鈕（DOM 保留並透過 hidden 控管）
    const editorWrap = document.createElement('div');
    editorWrap.className = 'own-words-editor';
    editorWrap.hidden = !isExpanded;

    const textarea = document.createElement('textarea');
    textarea.className = 'own-words-textarea';
    textarea.dataset.testid = 'own-words-input';
    textarea.placeholder = '試著用自己的話講一次關鍵觀念或解題步驟，講得出來就代表真的懂了…';
    textarea.value = entry.ownWords || '';

    const editorFooter = document.createElement('div');
    editorFooter.className = 'own-words-editor-footer';

    const savedHint = document.createElement('span');
    savedHint.className = 'own-words-saved-hint';
    savedHint.dataset.testid = 'own-words-saved-hint';
    savedHint.textContent = '已儲存';
    savedHint.hidden = true;

    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'btn-primary own-words-save-btn';
    saveBtn.dataset.testid = 'own-words-save-btn';
    saveBtn.textContent = '儲存筆記';

    textarea.addEventListener('input', () => {
      savedHint.hidden = true;
    });

    textarea.addEventListener('blur', async () => {
      const currentText = textarea.value.trim();
      const prevText = (entry.ownWords || '').trim();
      if (currentText !== prevText && onSaveOwnWords) {
        await onSaveOwnWords(entry, textarea.value, { collapseAfterSave: false });
        savedHint.hidden = false;
      }
    });

    saveBtn.addEventListener('click', async () => {
      if (!onSaveOwnWords) return;
      saveBtn.disabled = true;
      try {
        await onSaveOwnWords(entry, textarea.value, { collapseAfterSave: true });
      } finally {
        saveBtn.disabled = false;
      }
    });

    editorFooter.append(savedHint, saveBtn);
    editorWrap.append(textarea, editorFooter);
    ownWordsSection.append(editorWrap);
    card.append(ownWordsSection);

    // 操作列（左：該科已就緒的去提問／查辭典連結；右：編輯與刪除）
    const actionsRow = document.createElement('div');
    actionsRow.className = 'entry-card-actions';

    const askAction = getSubjectAskAction(entry.subject);
    const extraLinks = getSubjectExtraLinks(entry.subject);

    if (askAction.available || extraLinks.length > 0) {
      const studyLinksWrap = document.createElement('div');
      studyLinksWrap.className = 'entry-card-study-links';

      if (askAction.available && askAction.url) {
        const cardAskLink = document.createElement('a');
        cardAskLink.className = 'btn-card-ask';
        cardAskLink.dataset.testid = 'entry-ask-link';
        cardAskLink.href = askAction.url;
        cardAskLink.target = '_blank';
        cardAskLink.rel = 'noopener noreferrer';
        cardAskLink.textContent = askAction.label;
        studyLinksWrap.append(cardAskLink);
      }

      for (const extra of extraLinks) {
        const cardExtraLink = document.createElement('a');
        cardExtraLink.className = 'btn-card-extra';
        cardExtraLink.dataset.testid = `entry-extra-link-${extra.id}`;
        cardExtraLink.href = extra.url;
        cardExtraLink.target = '_blank';
        cardExtraLink.rel = 'noopener noreferrer';
        cardExtraLink.textContent = extra.label;
        studyLinksWrap.append(cardExtraLink);
      }

      actionsRow.append(studyLinksWrap);
    }

    const manageActionsWrap = document.createElement('div');
    manageActionsWrap.className = 'entry-card-manage-actions';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn-secondary';
    editBtn.dataset.testid = 'entry-edit-btn';
    editBtn.textContent = '編輯';
    editBtn.addEventListener('click', () => onEdit(entry));

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'btn-ghost btn-danger-outline';
    deleteBtn.dataset.testid = 'entry-delete-btn';
    deleteBtn.textContent = '刪除';
    deleteBtn.addEventListener('click', () => onRequestDelete(entry));

    manageActionsWrap.append(editBtn, deleteBtn);
    actionsRow.append(manageActionsWrap);
    card.append(actionsRow);

    fragment.appendChild(card);
  }

  listEl.appendChild(fragment);
}
