import { SUBJECT_MAP, TYPE_MAP, SOURCE_MAP, STATUS_MAP } from './constants.js';

export const DEFAULT_FILTERS = Object.freeze({
  type: 'all',
  subject: 'all',
  source: 'all',
  status: 'all',
});

export function normalizeFilters(raw = {}) {
  const input = raw && typeof raw === 'object' ? raw : {};
  return {
    type: input.type && TYPE_MAP[input.type] ? input.type : 'all',
    subject: input.subject && SUBJECT_MAP[input.subject] ? input.subject : 'all',
    source: input.source && SOURCE_MAP[input.source] ? input.source : 'all',
    status: input.status && STATUS_MAP[input.status] ? input.status : 'all',
  };
}

export function hasActiveFilters(raw = {}) {
  const filters = normalizeFilters(raw);
  return (
    filters.type !== 'all' ||
    filters.subject !== 'all' ||
    filters.source !== 'all' ||
    filters.status !== 'all'
  );
}

export function filterEntries(entries, rawFilters = {}) {
  const list = Array.isArray(entries) ? entries : [];
  const filters = normalizeFilters(rawFilters);

  return list.filter((entry) => {
    if (!entry || typeof entry !== 'object') return false;
    if (filters.type !== 'all' && entry.type !== filters.type) return false;
    if (filters.subject !== 'all' && entry.subject !== filters.subject) return false;
    if (filters.source !== 'all' && entry.source !== filters.source) return false;

    const entryStatus = entry.status || 'unresolved';
    if (filters.status !== 'all' && entryStatus !== filters.status) return false;

    return true;
  });
}

export function describeActiveFilters(rawFilters = {}) {
  const filters = normalizeFilters(rawFilters);
  const parts = [];
  if (filters.subject !== 'all') parts.push(SUBJECT_MAP[filters.subject].label);
  if (filters.type !== 'all') parts.push(TYPE_MAP[filters.type].label);
  if (filters.source !== 'all') parts.push(SOURCE_MAP[filters.source].label);
  if (filters.status !== 'all') parts.push(STATUS_MAP[filters.status].label);
  return parts.join('・');
}

export function buildFilteredSaveNotice(entry, rawFilters = {}) {
  if (!entry || !hasActiveFilters(rawFilters)) {
    return null;
  }

  const filters = normalizeFilters(rawFilters);
  if (filterEntries([entry], filters).length > 0) {
    return null;
  }

  const subjectLabel = SUBJECT_MAP[entry.subject]?.label || entry.subject || '紀錄';
  const activeDesc = describeActiveFilters(filters);
  return `已儲存到${subjectLabel}，目前篩選為${activeDesc}。`;
}
