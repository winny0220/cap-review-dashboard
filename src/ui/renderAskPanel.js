import { getAllSubjectResourceGroups } from '../config/links.js';

const LANDSCAPE_MEDIA_QUERY = '(min-width: 960px)';

export function initAskPanel() {
  const panelEl = document.querySelector('[data-testid="ask-panel"]');
  const toggleBtn = document.querySelector('[data-testid="ask-panel-toggle-btn"]');
  const indicatorEl = document.querySelector('[data-testid="ask-panel-toggle-indicator"]');
  const bodyEl = document.querySelector('[data-testid="ask-panel-body"]');
  const listEl = document.querySelector('[data-testid="ask-panel-list"]');

  if (!panelEl || !toggleBtn || !bodyEl || !listEl) {
    return { setExpanded: () => {} };
  }

  const mediaQuery =
    typeof window.matchMedia === 'function' ? window.matchMedia(LANDSCAPE_MEDIA_QUERY) : null;

  let isExpanded = mediaQuery ? mediaQuery.matches : false;
  let hasManualToggle = false;

  function syncExpandedUI() {
    toggleBtn.setAttribute('aria-expanded', String(isExpanded));
    bodyEl.hidden = !isExpanded;
    panelEl.classList.toggle('is-expanded', isExpanded);
    if (indicatorEl) {
      indicatorEl.textContent = isExpanded ? '收合' : '展開';
    }
  }

  function renderRows() {
    const groups = getAllSubjectResourceGroups();
    listEl.textContent = '';

    const fragment = document.createDocumentFragment();

    for (const { subject, askAction, extraLinks } of groups) {
      const row = document.createElement('div');
      row.className = 'ask-subject-row';
      row.dataset.testid = `ask-subject-${subject.id}`;
      row.dataset.subject = subject.id;

      const labelWrap = document.createElement('div');
      labelWrap.className = 'ask-subject-label-wrap';

      const dot = document.createElement('span');
      dot.className = 'ask-subject-dot';
      dot.setAttribute('aria-hidden', 'true');

      const nameEl = document.createElement('span');
      nameEl.className = 'ask-subject-name';
      nameEl.textContent = subject.label;

      labelWrap.append(dot, nameEl);

      const actionsWrap = document.createElement('div');
      actionsWrap.className = 'ask-subject-actions';

      if (askAction.available && askAction.url) {
        const askLink = document.createElement('a');
        askLink.className = 'ask-action-link';
        askLink.dataset.testid = `ask-link-${subject.id}`;
        askLink.href = askAction.url;
        askLink.target = '_blank';
        askLink.rel = 'noopener noreferrer';
        askLink.textContent = askAction.label;
        actionsWrap.append(askLink);
      } else {
        const pendingBtn = document.createElement('button');
        pendingBtn.type = 'button';
        pendingBtn.className = 'ask-pending-btn';
        pendingBtn.dataset.testid = `ask-pending-${subject.id}`;
        pendingBtn.disabled = true;
        pendingBtn.setAttribute('aria-disabled', 'true');
        pendingBtn.textContent = askAction.label;
        actionsWrap.append(pendingBtn);
      }

      for (const extra of extraLinks) {
        const extraLink = document.createElement('a');
        extraLink.className = 'ask-extra-link';
        extraLink.dataset.testid = `ask-extra-${subject.id}-${extra.id}`;
        extraLink.href = extra.url;
        extraLink.target = '_blank';
        extraLink.rel = 'noopener noreferrer';
        extraLink.textContent = extra.label;
        actionsWrap.append(extraLink);
      }

      row.append(labelWrap, actionsWrap);
      fragment.appendChild(row);
    }

    listEl.appendChild(fragment);
  }

  toggleBtn.addEventListener('click', () => {
    hasManualToggle = true;
    isExpanded = !isExpanded;
    syncExpandedUI();
  });

  if (mediaQuery && typeof mediaQuery.addEventListener === 'function') {
    mediaQuery.addEventListener('change', (event) => {
      if (!hasManualToggle) {
        isExpanded = event.matches;
        syncExpandedUI();
      }
    });
  }

  renderRows();
  syncExpandedUI();

  return {
    setExpanded(nextExpanded) {
      hasManualToggle = true;
      isExpanded = Boolean(nextExpanded);
      syncExpandedUI();
    },
  };
}
