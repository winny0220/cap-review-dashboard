const DB_NAME = 'cap-review-dashboard-db';
const DB_VERSION = 1;
const STORE_ENTRIES = 'entries';
const STORE_PHOTOS = 'photos';
const STORE_META = 'meta';

let dbPromise = null;

export function openDb() {
  if (dbPromise) {
    return dbPromise;
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        const entryStore = db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
        entryStore.createIndex('subject', 'subject', { unique: false });
        entryStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('無法開啟本機資料庫。'));
    };
  });

  return dbPromise;
}

export async function getAllEntries() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readonly');
    const store = tx.objectStore(STORE_ENTRIES);
    const request = store.getAll();

    request.onsuccess = () => {
      const items = Array.isArray(request.result) ? request.result : [];
      items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      resolve(items);
    };
    request.onerror = () => reject(request.error || new Error('讀取紀錄失敗。'));
  });
}

export async function putEntry(entry) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    const store = tx.objectStore(STORE_ENTRIES);
    store.put(entry);

    tx.oncomplete = () => resolve(entry);
    tx.onerror = () => reject(tx.error || new Error('儲存紀錄失敗。'));
    tx.onabort = () => reject(tx.error || new Error('儲存紀錄中斷。'));
  });
}

export async function deleteEntry(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ENTRIES, 'readwrite');
    const store = tx.objectStore(STORE_ENTRIES);
    store.delete(id);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('刪除紀錄失敗。'));
    tx.onabort = () => reject(tx.error || new Error('刪除紀錄中斷。'));
  });
}

export function isQuotaExceededError(err) {
  if (!err) return false;
  return (
    err.name === 'QuotaExceededError' ||
    err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    err.code === 22
  );
}

function hydratePhotoRecord(record) {
  if (!record) return null;
  if (record.blob instanceof Blob) {
    return record;
  }
  const mimeType = record.mimeType || 'image/jpeg';
  const bytes = record.bytes instanceof Uint8Array
    ? record.bytes
    : record.bytes instanceof ArrayBuffer
      ? new Uint8Array(record.bytes)
      : null;
  const blob = bytes ? new Blob([bytes], { type: mimeType }) : null;
  return {
    ...record,
    blob,
    sizeBytes: Number(record.sizeBytes) || blob?.size || 0,
  };
}

export async function putPhoto(photoRecord) {
  // WebKit/Safari IndexedDB 存 Blob 容易失敗，先於 transaction 外轉成 Uint8Array 存入
  let bytes = null;
  if (photoRecord.bytes instanceof Uint8Array) {
    bytes = photoRecord.bytes;
  } else if (photoRecord.bytes instanceof ArrayBuffer) {
    bytes = new Uint8Array(photoRecord.bytes);
  } else if (photoRecord.blob instanceof Blob) {
    const buffer = await photoRecord.blob.arrayBuffer();
    bytes = new Uint8Array(buffer);
  }

  const recordToStore = {
    id: photoRecord.id,
    bytes,
    mimeType: photoRecord.mimeType || photoRecord.blob?.type || 'image/jpeg',
    width: photoRecord.width,
    height: photoRecord.height,
    sizeBytes: Number(photoRecord.sizeBytes) || bytes?.byteLength || 0,
    createdAt: photoRecord.createdAt || new Date().toISOString(),
  };

  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    const store = tx.objectStore(STORE_PHOTOS);
    store.put(recordToStore);

    tx.oncomplete = () => resolve(hydratePhotoRecord(recordToStore));
    tx.onerror = () => {
      const err = tx.error;
      if (isQuotaExceededError(err)) {
        reject(new Error('平板瀏覽器儲存空間不足，無法存下這張照片。請先匯出備份或刪除不需要的舊照片，既有紀錄不受影響。'));
        return;
      }
      reject(err || new Error('儲存照片失敗。'));
    };
    tx.onabort = () => {
      const err = tx.error;
      if (isQuotaExceededError(err)) {
        reject(new Error('平板瀏覽器儲存空間不足，無法存下這張照片。請先匯出備份或刪除不需要的舊照片，既有紀錄不受影響。'));
        return;
      }
      reject(err || new Error('儲存照片中斷。'));
    };
  });
}

export async function getPhoto(id) {
  if (!id) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readonly');
    const store = tx.objectStore(STORE_PHOTOS);
    const request = store.get(id);

    request.onsuccess = () => resolve(hydratePhotoRecord(request.result || null));
    request.onerror = () => reject(request.error || new Error('讀取照片失敗。'));
  });
}

export async function getAllPhotos() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readonly');
    const store = tx.objectStore(STORE_PHOTOS);
    const request = store.getAll();

    request.onsuccess = () => {
      const list = Array.isArray(request.result) ? request.result : [];
      resolve(list.map(hydratePhotoRecord).filter(Boolean));
    };
    request.onerror = () => reject(request.error || new Error('讀取照片清單失敗。'));
  });
}

export async function deletePhoto(id) {
  if (!id) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PHOTOS, 'readwrite');
    const store = tx.objectStore(STORE_PHOTOS);
    store.delete(id);

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('刪除照片失敗。'));
    tx.onabort = () => reject(tx.error || new Error('刪除照片中斷。'));
  });
}

export async function getPhotoStorageSummary() {
  const photos = await getAllPhotos();
  let totalPhotoBytes = 0;
  for (const photo of photos) {
    const bytes = Number(photo?.sizeBytes) || photo?.blob?.size || 0;
    totalPhotoBytes += bytes;
  }
  return {
    photoCount: photos.length,
    totalPhotoBytes,
  };
}

export async function getMeta(key) {
  if (!key) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const store = tx.objectStore(STORE_META);
    const request = store.get(key);

    request.onsuccess = () => resolve(request.result ? request.result.value : null);
    request.onerror = () => reject(request.error || new Error('讀取本機設定失敗。'));
  });
}

export async function setMeta(key, value) {
  if (!key) return null;
  const db = await openDb();
  const record = {
    key,
    value,
    updatedAt: new Date().toISOString(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    const store = tx.objectStore(STORE_META);
    store.put(record);

    tx.oncomplete = () => resolve(value);
    tx.onerror = () => reject(tx.error || new Error('儲存本機設定失敗。'));
    tx.onabort = () => reject(tx.error || new Error('儲存本機設定中斷。'));
  });
}

export async function replaceAllData({ entries = [], photos = [] } = {}) {
  // 在進入 IndexedDB transaction 前先將所有照片轉為 Uint8Array，確保 WebKit 交易穩定
  const preparedPhotos = [];
  for (const photoRecord of Array.isArray(photos) ? photos : []) {
    let bytes = null;
    if (photoRecord.bytes instanceof Uint8Array) {
      bytes = photoRecord.bytes;
    } else if (photoRecord.bytes instanceof ArrayBuffer) {
      bytes = new Uint8Array(photoRecord.bytes);
    } else if (photoRecord.blob instanceof Blob) {
      const buffer = await photoRecord.blob.arrayBuffer();
      bytes = new Uint8Array(buffer);
    }

    preparedPhotos.push({
      id: photoRecord.id,
      bytes,
      mimeType: photoRecord.mimeType || 'image/jpeg',
      width: photoRecord.width || 0,
      height: photoRecord.height || 0,
      sizeBytes: Number(photoRecord.sizeBytes) || bytes?.byteLength || 0,
      createdAt: photoRecord.createdAt || new Date().toISOString(),
    });
  }

  const preparedEntries = Array.isArray(entries) ? entries : [];
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_ENTRIES, STORE_PHOTOS], 'readwrite');
    const entryStore = tx.objectStore(STORE_ENTRIES);
    const photoStore = tx.objectStore(STORE_PHOTOS);

    entryStore.clear();
    photoStore.clear();

    for (const entry of preparedEntries) {
      entryStore.put(entry);
    }
    for (const photo of preparedPhotos) {
      photoStore.put(photo);
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => {
      const err = tx.error;
      if (isQuotaExceededError(err)) {
        reject(new Error('平板瀏覽器儲存空間不足，無法還原這份備份檔。現有資料已保持原狀。'));
        return;
      }
      reject(err || new Error('還原備份資料失敗。'));
    };
    tx.onabort = () => {
      const err = tx.error;
      if (isQuotaExceededError(err)) {
        reject(new Error('平板瀏覽器儲存空間不足，無法還原這份備份檔。現有資料已保持原狀。'));
        return;
      }
      reject(err || new Error('還原備份資料中斷。'));
    };
  });
}
