import { SUBJECTS, ENTRY_TYPES, SOURCES } from '../data/constants.js';
import { validateEntryInput } from '../data/entryModel.js';
import {
  compressImageFile,
  extractImageFileFromClipboardData,
  formatBytes,
} from '../data/imageCompress.js';

function createChoiceButtons(container, items, testIdPrefix, dataAttr, onSelect) {
  container.textContent = '';
  const buttons = new Map();

  for (const item of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'choice-pill';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', 'false');
    btn.dataset.testid = `${testIdPrefix}-${item.id}`;
    btn.dataset[dataAttr] = item.id;
    btn.textContent = item.label;
    btn.addEventListener('click', () => onSelect(item.id));
    container.appendChild(btn);
    buttons.set(item.id, btn);
  }

  return buttons;
}

export function initEntryForm({ onSave }) {
  const dialog = document.querySelector('[data-testid="entry-form-dialog"]');
  const form = document.getElementById('entry-form');
  const titleEl = document.querySelector('[data-testid="entry-form-title"]');
  const typeGroup = document.getElementById('form-type-group');
  const subjectGroup = document.getElementById('form-subject-group');
  const sourceGroup = document.getElementById('form-source-group');
  const contentInput = document.querySelector('[data-testid="form-content-input"]');
  const errorEl = document.querySelector('[data-testid="form-error"]');
  const cancelBtn = document.querySelector('[data-testid="form-cancel-btn"]');
  const submitBtn = document.querySelector('[data-testid="form-submit-btn"]');

  // 照片控制項
  const cameraInput = document.querySelector('[data-testid="photo-camera-input"]');
  const cameraBtn = document.querySelector('[data-testid="photo-camera-btn"]');
  const galleryInput = document.querySelector('[data-testid="photo-gallery-input"]');
  const galleryBtn = document.querySelector('[data-testid="photo-gallery-btn"]');
  const photoPasteZone = document.querySelector('[data-testid="photo-paste-zone"]');
  const photoStatusEl = document.querySelector('[data-testid="form-photo-status"]');
  const photoPreviewWrap = document.querySelector('[data-testid="form-photo-preview-wrap"]');
  const photoPreviewImg = document.querySelector('[data-testid="form-photo-preview"]');
  const photoMetaEl = document.querySelector('[data-testid="form-photo-meta"]');
  const photoRemoveBtn = document.querySelector('[data-testid="form-photo-remove-btn"]');

  let editingEntry = null;
  let compressionSeq = 0;
  let isCompressing = false;
  let state = {
    type: ENTRY_TYPES[0].id,
    subject: SUBJECTS[0].id,
    source: SOURCES[0].id,
  };
  let photoState = {
    mode: 'none', // 'none' | 'existing' | 'new'
    existingPhotoId: null,
    compressedPhoto: null,
    previewUrl: null,
  };

  function updateChecked(buttonMap, activeId) {
    for (const [id, btn] of buttonMap.entries()) {
      btn.setAttribute('aria-checked', String(id === activeId));
    }
  }

  const typeButtons = createChoiceButtons(typeGroup, ENTRY_TYPES, 'form-type', 'type', (id) => {
    state.type = id;
    updateChecked(typeButtons, id);
    hideError();
  });

  const subjectButtons = createChoiceButtons(subjectGroup, SUBJECTS, 'form-subject', 'subject', (id) => {
    state.subject = id;
    updateChecked(subjectButtons, id);
    hideError();
  });

  const sourceButtons = createChoiceButtons(sourceGroup, SOURCES, 'form-source', 'source', (id) => {
    state.source = id;
    updateChecked(sourceButtons, id);
    hideError();
  });

  function showError(message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }

  function hideError() {
    errorEl.textContent = '';
    errorEl.hidden = true;
  }

  function setPhotoStatus(message) {
    if (!message) {
      photoStatusEl.textContent = '';
      photoStatusEl.hidden = true;
    } else {
      photoStatusEl.textContent = message;
      photoStatusEl.hidden = false;
    }
  }

  function revokePreviewUrl() {
    if (photoState.previewUrl) {
      URL.revokeObjectURL(photoState.previewUrl);
      photoState.previewUrl = null;
    }
  }

  function clearPhotoPreview() {
    compressionSeq += 1;
    isCompressing = false;
    revokePreviewUrl();
    photoState = {
      mode: 'none',
      existingPhotoId: null,
      compressedPhoto: null,
      previewUrl: null,
    };
    photoPreviewImg.removeAttribute('src');
    photoMetaEl.textContent = '';
    photoPreviewWrap.hidden = true;
    photoPasteZone.textContent = '';
    setPhotoStatus('');
    submitBtn.disabled = false;
  }

  function scrollPhotoPreviewIntoView() {
    if (photoPreviewWrap.hidden) return;
    requestAnimationFrame(() => {
      if (!photoPreviewWrap.hidden && typeof photoPreviewWrap.scrollIntoView === 'function') {
        photoPreviewWrap.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function showExistingPhoto(photoRecord) {
    revokePreviewUrl();
    if (!photoRecord || !photoRecord.blob) {
      clearPhotoPreview();
      return;
    }
    const url = URL.createObjectURL(photoRecord.blob);
    photoState = {
      mode: 'existing',
      existingPhotoId: photoRecord.id,
      compressedPhoto: null,
      previewUrl: url,
    };
    photoPreviewImg.src = url;
    const sizeText = formatBytes(photoRecord.sizeBytes || photoRecord.blob.size);
    const dimText =
      photoRecord.width && photoRecord.height
        ? `${photoRecord.width}×${photoRecord.height} · `
        : '';
    photoMetaEl.textContent = `已存照片：${dimText}${sizeText}`;
    photoPreviewWrap.hidden = false;
    setPhotoStatus('');
    scrollPhotoPreviewIntoView();
  }

  async function handleIncomingPhotoFile(file) {
    if (!file) return;
    hideError();
    const mySeq = ++compressionSeq;
    isCompressing = true;
    submitBtn.disabled = true;
    setPhotoStatus('正在自動壓縮照片...');

    try {
      const compressed = await compressImageFile(file);
      if (mySeq !== compressionSeq) return;

      revokePreviewUrl();
      const url = URL.createObjectURL(compressed.blob);
      photoState = {
        mode: 'new',
        existingPhotoId: editingEntry?.photoId ?? null,
        compressedPhoto: compressed,
        previewUrl: url,
      };
      photoPreviewImg.src = url;
      photoMetaEl.textContent = `已自動壓縮：${compressed.width}×${compressed.height} · ${formatBytes(compressed.sizeBytes)}（原圖 ${formatBytes(compressed.originalSizeBytes)}）`;
      photoPreviewWrap.hidden = false;
      setPhotoStatus('');
      scrollPhotoPreviewIntoView();
    } catch (err) {
      if (mySeq !== compressionSeq) return;
      setPhotoStatus('');
      showError(err?.message || '照片處理失敗，請重新選擇或貼上圖片。');
    } finally {
      if (mySeq === compressionSeq) {
        isCompressing = false;
        submitBtn.disabled = false;
      }
    }
  }

  function syncSelectionUI() {
    updateChecked(typeButtons, state.type);
    updateChecked(subjectButtons, state.subject);
    updateChecked(sourceButtons, state.source);
  }

  function openForCreate() {
    editingEntry = null;
    state = {
      type: ENTRY_TYPES[0].id,
      subject: SUBJECTS[0].id,
      source: SOURCES[0].id,
    };
    titleEl.textContent = '新增紀錄';
    submitBtn.textContent = '儲存這筆紀錄';
    contentInput.value = '';
    clearPhotoPreview();
    hideError();
    syncSelectionUI();
    dialog.hidden = false;
    if (existingPhoto) {
      contentInput.focus({ preventScroll: true });
      scrollPhotoPreviewIntoView();
    } else {
      contentInput.focus();
    }
  }

  function openForEdit(entry, existingPhoto = null) {
    editingEntry = entry;
    state = {
      type: entry.type,
      subject: entry.subject,
      source: entry.source,
    };
    titleEl.textContent = '編輯紀錄';
    submitBtn.textContent = '儲存修改';
    contentInput.value = entry.content;
    clearPhotoPreview();
    if (existingPhoto) {
      showExistingPhoto(existingPhoto);
    }
    hideError();
    syncSelectionUI();
    dialog.hidden = false;
    if (existingPhoto) {
      contentInput.focus({ preventScroll: true });
      scrollPhotoPreviewIntoView();
    } else {
      contentInput.focus();
    }
  }

  function close() {
    dialog.hidden = true;
    editingEntry = null;
    clearPhotoPreview();
    hideError();
  }

  // 拍照與相簿按鈕事件
  cameraBtn.addEventListener('click', () => cameraInput.click());
  galleryBtn.addEventListener('click', () => galleryInput.click());

  cameraInput.addEventListener('change', () => {
    const file = cameraInput.files?.[0];
    cameraInput.value = '';
    if (file) handleIncomingPhotoFile(file);
  });

  galleryInput.addEventListener('change', () => {
    const file = galleryInput.files?.[0];
    galleryInput.value = '';
    if (file) handleIncomingPhotoFile(file);
  });

  photoPreviewImg.addEventListener('load', scrollPhotoPreviewIntoView);

  photoRemoveBtn.addEventListener('click', () => {
    clearPhotoPreview();
    hideError();
  });

  // 貼圖區避免出現雜訊文字
  photoPasteZone.addEventListener('input', () => {
    if (photoPasteZone.textContent !== '') {
      photoPasteZone.textContent = '';
    }
  });

  // 監聽整個表單的 paste 事件：圖片攔截並自動壓縮；內容輸入框純文字完全不擋掉
  dialog.addEventListener('paste', (event) => {
    if (dialog.hidden) return;
    const imageFile = extractImageFileFromClipboardData(event.clipboardData);

    if (imageFile) {
      event.preventDefault();
      photoPasteZone.textContent = '';
      handleIncomingPhotoFile(imageFile);
      return;
    }

    // 只有在專屬貼圖區本人貼上純文字時才清空，不干擾內容輸入框的正常純文字貼上
    if (event.target === photoPasteZone || photoPasteZone.contains(event.target)) {
      event.preventDefault();
      photoPasteZone.textContent = '';
    }
  });

  contentInput.addEventListener('input', hideError);
  cancelBtn.addEventListener('click', close);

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

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (isCompressing) return;

    const payload = {
      type: state.type,
      subject: state.subject,
      source: state.source,
      content: contentInput.value,
    };

    const validation = validateEntryInput(payload);
    if (!validation.valid) {
      showError(validation.errors[0]);
      contentInput.focus();
      return;
    }

    submitBtn.disabled = true;
    try {
      await onSave(payload, editingEntry, { ...photoState });
      close();
    } catch (err) {
      showError(err?.message || '儲存失敗，請再試一次。');
    } finally {
      submitBtn.disabled = false;
    }
  });

  return {
    openForCreate,
    openForEdit,
    close,
  };
}
