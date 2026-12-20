import { SUBJECTS, ENTRY_TYPES, SOURCES, STATUSES } from '../data/constants.js';
import { DEFAULT_FILTERS, hasActiveFilters } from '../data/filters.js';

const LANDSCAPE_MEDIA_QUERY = '(min-width: 960px)';

function createFilterGroup(container, items, testIdPrefix, dataAttr, onSelect) {
  container.textContent = '';
  const buttons = new Map();

  const allItems = [{ id: 'all', label: '全部' }, ...items];
  for (const item of allItems) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'filter-pill';
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(item.id === 'all'));
    btn.dataset.testid = `${testIdPrefix}-${item.id}`;
    if (dataAttr && item.id !== 'all') {
      btn.dataset[dataAttr] = item.id;
    }
    btn.textContent = item.label;
    btn.addEventListener('click', () => onSelect(item.id));
    container.appendChild(btn);
    buttons.set(item.id, btn);
  }

  return buttons;
}

export function initFilterBar({ onChange, onReset }) {
  const filterBarEl = document.querySelector('[data-testid="filter-bar"]');
  const toggleBtn = document.querySelector('[data-testid="filter-bar-toggle-btn"]');
  const indicatorEl = document.querySelector('[data-testid="filter-bar-toggle-indicator"]');
  const bodyEl = document.querySelector('[data-testid="filter-bar-body"]');
  const typeGroup = document.getElementById('filter-type-group');
  const subjectGroup = document.getElementById('filter-subject-group');
  const sourceGroup = document.getElementById('filter-source-group');
  const statusGroup = document.getElementById('filter-status-group');
  const resetBtn = document.querySelector('[data-testid="filter-reset-btn"]');

  let current = { ...DEFAULT_FILTERS };
  const mediaQuery =
    typeof window.matchMedia === 'function' ? window.matchMedia(LANDSCAPE_MEDIA_QUERY) : null;
  let isExpanded = mediaQuery ? mediaQuery.matches : false;
  let hasManualToggle = false;

  function syncExpandedUI() {
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(isExpanded));
    }
    if (bodyEl) {
      bodyEl.hidden = !isExpanded;
    }
    if (filterBarEl) {
      filterBarEl.classList.toggle('is-expanded', isExpanded);
    }
    if (indicatorEl) {
      indicatorEl.textContent = isExpanded ? '收合' : '展開';
    }
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      hasManualToggle = true;
      isExpanded = !isExpanded;
      syncExpandedUI();
    });
  }

  if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', (event) => {
      if (!hasManualToggle) {
        isExpanded = event.matches;
        syncExpandedUI();
      }
    });
  }

  function updateChecked(buttonMap, activeId) {
    for (const [id, btn] of buttonMap.entries()) {
      btn.setAttribute('aria-checked', String(id === activeId));
    }
  }

  function emitChange(partial) {
    current = { ...current, ...partial };
    syncUI(current);
    onChange({ ...current });
  }

  const subjectButtons = createFilterGroup(
    subjectGroup,
    SUBJECTS,
    'filter-subject',
    'subject',
    (id) => emitChange({ subject: id }),
  );

  const typeButtons = createFilterGroup(
    typeGroup,
    ENTRY_TYPES,
    'filter-type',
    'type',
    (id) => emitChange({ type: id }),
  );

  const sourceButtons = createFilterGroup(
    sourceGroup,
    SOURCES,
    'filter-source',
    'source',
    (id) => emitChange({ source: id }),
  );

  const statusButtons = createFilterGroup(
    statusGroup,
    STATUSES,
    'filter-status',
    'status',
    (id) => emitChange({ status: id }),
  );

  function syncUI(filters) {
    current = { ...DEFAULT_FILTERS, ...filters };
    updateChecked(subjectButtons, current.subject);
    updateChecked(typeButtons, current.type);
    updateChecked(sourceButtons, current.source);
    updateChecked(statusButtons, current.status);
    resetBtn.hidden = !hasActiveFilters(current);
  }

  resetBtn.addEventListener('click', () => {
    syncUI(DEFAULT_FILTERS);
    onReset();
  });

  syncUI(DEFAULT_FILTERS);
  syncExpandedUI();

  return { syncUI };
}
