import { expect } from '@playwright/test';

/**
 * 確保篩選面板處於展開狀態：
 * - 面板已展開（aria-expanded="true"，例如 iPad 橫式）時不點擊，絕不誤收合。
 * - 僅在面板收合（aria-expanded !== "true"，例如 iPad 直式與 iPhone 13）時點擊展開。
 */
export async function ensureFilterBarExpanded(page) {
  const toggleBtn = page.getByTestId('filter-bar-toggle-btn');
  await expect(toggleBtn).toBeVisible();
  const expanded = await toggleBtn.getAttribute('aria-expanded');
  if (expanded !== 'true') {
    await toggleBtn.click();
  }
  await expect(page.getByTestId('filter-bar-body')).toBeVisible();
}
