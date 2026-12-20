export const MAX_IMAGE_EDGE = 1280;
export const DEFAULT_JPEG_QUALITY = 0.75;
export const PHOTO_WARNING_BYTES = 100 * 1024 * 1024;
export const QUOTA_WARNING_RATIO = 0.7;

const IMAGE_EXT_PATTERN = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;

export function calculateScaledDimensions(width, height, maxEdge = MAX_IMAGE_EDGE) {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0 ||
    !Number.isFinite(maxEdge) ||
    maxEdge <= 0
  ) {
    throw new Error('圖片尺寸不合法，無法進行縮放。');
  }

  const longestEdge = Math.max(width, height);
  if (longestEdge <= maxEdge) {
    return {
      width: Math.round(width),
      height: Math.round(height),
      scaled: false,
    };
  }

  const ratio = maxEdge / longestEdge;
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
    scaled: true,
  };
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function evaluatePhotoStorage({
  photoCount = 0,
  totalPhotoBytes = 0,
  quotaBytes = null,
  usageBytes = null,
  warningBytes = PHOTO_WARNING_BYTES,
  warningRatio = QUOTA_WARNING_RATIO,
} = {}) {
  const overSoftBytes = totalPhotoBytes >= warningBytes;
  const overQuotaRatio =
    Number.isFinite(quotaBytes) &&
    quotaBytes > 0 &&
    Number.isFinite(usageBytes) &&
    usageBytes / quotaBytes >= warningRatio;

  if (overSoftBytes || overQuotaRatio) {
    return {
      level: 'warning',
      photoCount,
      totalPhotoBytes,
      message: `目前已存 ${photoCount} 張照片（約 ${formatBytes(totalPhotoBytes)}），瀏覽器空間使用偏高。建議先匯出備份檔案，或移除已懂題目的舊照片以釋放空間。`,
    };
  }

  return {
    level: 'ok',
    photoCount,
    totalPhotoBytes,
    message: '',
  };
}

export function isSupportedImageFile(file) {
  if (!file || typeof file !== 'object') return false;
  if (typeof file.type === 'string' && file.type.startsWith('image/')) {
    return true;
  }
  if (typeof file.name === 'string' && IMAGE_EXT_PATTERN.test(file.name)) {
    return true;
  }
  return false;
}

export function extractImageFileFromClipboardData(clipboardData) {
  if (!clipboardData) return null;

  const items = clipboardData.items ? Array.from(clipboardData.items) : [];
  for (const item of items) {
    if (item && item.kind === 'file' && typeof item.type === 'string' && item.type.startsWith('image/')) {
      const file = typeof item.getAsFile === 'function' ? item.getAsFile() : null;
      if (file) return file;
    }
  }

  const files = clipboardData.files ? Array.from(clipboardData.files) : [];
  for (const file of files) {
    if (isSupportedImageFile(file)) {
      return file;
    }
  }

  return null;
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (!img.naturalWidth || !img.naturalHeight) {
        reject(new Error('無法讀取這張圖片的尺寸，請換一張照片再試。'));
        return;
      }
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('無法讀取這張圖片格式（若為 HEIC 請在 iPad Safari 開啟或先轉存 JPG）。'));
    };

    img.src = objectUrl;
  });
}

function canvasToJpegBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('圖片壓縮失敗，請重新選擇或貼上圖片。'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      quality,
    );
  });
}

export async function compressImageFile(
  file,
  { maxEdge = MAX_IMAGE_EDGE, quality = DEFAULT_JPEG_QUALITY } = {},
) {
  if (!isSupportedImageFile(file)) {
    throw new Error('請選擇或貼上有效的圖片檔案。');
  }

  const img = await loadImageElement(file);
  const { width, height } = calculateScaledDimensions(img.naturalWidth, img.naturalHeight, maxEdge);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('瀏覽器無法建立畫布進行壓縮。');
  }

  // 透明 PNG 轉存 JPEG 時補白底，避免變黑底
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await canvasToJpegBlob(canvas, quality);

  return {
    blob,
    mimeType: 'image/jpeg',
    width,
    height,
    sizeBytes: blob.size,
    originalSizeBytes: file.size || blob.size,
  };
}
