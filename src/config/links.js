import { SUBJECTS } from '../data/constants.js';

/**
 * 集中管理所有外部學習網址（之後更換或補上各科 NotebookLM 網址只需修改此檔案）。
 * - askUrl：各科 NotebookLM 筆記本網址（留空即顯示「準備中」且不可跳轉）
 * - extraLinks：該科額外學習工具連結（僅接受 https:// 網址）
 */
export const SUBJECT_LINKS = Object.freeze({
  chinese: Object.freeze({
    askUrl: 'https://notebooklm.google.com/notebook/0d9a0a4b-2aed-4643-b8a4-9e9e24a948c6',
    extraLinks: Object.freeze([
      Object.freeze({
        id: 'dictionary',
        label: '查辭典',
        url: 'https://dict.concised.moe.edu.tw/',
      }),
    ]),
  }),
  english: Object.freeze({
    askUrl: '',
    extraLinks: Object.freeze([]),
  }),
  math: Object.freeze({
    askUrl: '',
    extraLinks: Object.freeze([]),
  }),
  science: Object.freeze({
    askUrl: '',
    extraLinks: Object.freeze([]),
  }),
  social: Object.freeze({
    askUrl: '',
    extraLinks: Object.freeze([]),
  }),
});

/**
 * 僅允許合法的 https:// 外部網址（http:// 與其他協議一律拒絕）
 */
export function isValidExternalUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function getSubjectAskAction(subjectId, linksConfig = SUBJECT_LINKS) {
  const entry = linksConfig && typeof linksConfig === 'object' ? linksConfig[subjectId] : null;
  const rawUrl = entry?.askUrl;

  if (isValidExternalUrl(rawUrl)) {
    return {
      subjectId,
      available: true,
      label: '去提問',
      url: rawUrl.trim(),
    };
  }

  return {
    subjectId,
    available: false,
    label: '準備中',
    url: null,
  };
}

export function getSubjectExtraLinks(subjectId, linksConfig = SUBJECT_LINKS) {
  const entry = linksConfig && typeof linksConfig === 'object' ? linksConfig[subjectId] : null;
  const rawList = entry?.extraLinks;
  if (!Array.isArray(rawList)) return [];

  return rawList
    .filter(
      (item) =>
        item &&
        typeof item.id === 'string' &&
        item.id.trim().length > 0 &&
        typeof item.label === 'string' &&
        item.label.trim().length > 0 &&
        isValidExternalUrl(item.url),
    )
    .map((item) => ({
      id: item.id.trim(),
      label: item.label.trim(),
      url: item.url.trim(),
    }));
}

export function getAllSubjectResourceGroups(linksConfig = SUBJECT_LINKS) {
  return SUBJECTS.map((subject) => ({
    subject,
    askAction: getSubjectAskAction(subject.id, linksConfig),
    extraLinks: getSubjectExtraLinks(subject.id, linksConfig),
  }));
}
