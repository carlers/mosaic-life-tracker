import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Native desktop browser route, viewport and focus geometry; no CDP touch.
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false, viewport: { width: 412, height: 915 } });

// Regression: a fresh reorder runtime must not turn untouched tasks into drag shells.
test('fresh task reorder runtime keeps legacy RxDocument-backed rows readable before any drag @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?rxdocs=legacy`);

  const region = page.getByTestId('todo-day-content');
  const rows = region.locator('[data-task-id]');
  await expect(rows).toHaveCount(12);

  for (const title of [
    'Task 1.1',
    'Task 1.2',
    'Task 1.3',
    'Task 2.1',
    'Task 2.2',
    'Task 2.3',
  ]) {
    await expect(
      region.getByRole('button', { name: title, exact: true })
    ).toBeVisible();
  }

  await expect
    .poll(() =>
      rows.evaluateAll((items) =>
        items.every((item) => {
          const title = item.textContent?.trim() ?? '';
          const rect = item.getBoundingClientRect();
          return (
            title.length > 0 &&
            rect.width > 0 &&
            rect.height > 0 &&
            item.getAttribute('data-task-dragging') !== 'true'
          );
        })
      )
    )
    .toBe(true);
});
