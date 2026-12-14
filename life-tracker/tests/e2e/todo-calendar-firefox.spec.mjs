import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Real browser overflow and calendar navigation contracts, no CDP touch input.
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false, viewport: { width: 412, height: 915 } });

// Regression #858: the compact Todo and Diary carousel must always render
// the programmatically selected month, even on a distant Today jump or after
// more month-arrow requests than the original finite 61-slide range.
for (const markerMode of ['todo', 'diary']) {
  test(`${markerMode} compact grid survives future Today reset and fast month arrows @firefox`, async ({ page }) => {
    await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html${markerMode === 'diary' ? '?compactDiary=1' : ''}`);
    const region = page.getByTestId('todo-calendar-region');
    const month = page.getByTestId('todo-month');
    const gridFor = (name) => region.getByRole('grid', {
      name: `${name} todo calendar`,
    });
    await expect(month).toHaveText('September 2026');
    await expect(gridFor('September 2026')).toBeVisible();

    // Jump forward 72 months (beyond original 61 snaps), then reset.
    await page.getByTestId('compact-jump-future').click();
    await expect(month).toHaveText('September 2032');
    await expect(gridFor('September 2032')).toBeVisible();
    await expect(gridFor('September 2032').getByRole('gridcell').first()).toBeVisible();
    await page.getByTestId('compact-reset-today').click();
    await expect(month).toHaveText('September 2026');
    await expect(gridFor('September 2026').getByRole('gridcell').first()).toBeVisible();

    // Rapid header-arrow actions queue parent updates before Embla settles.
    // The last month must win, with a real grid rather than blank placeholders.
    await page.evaluate(() => {
      const next = document.querySelector('[data-testid="compact-next-month"]');
      if (!(next instanceof HTMLButtonElement)) throw Error('missing month arrow');
      for (let i = 0; i < 68; i++) next.click();
    });
    await expect(month).toHaveText('May 2032');
    await expect(gridFor('May 2032')).toBeVisible();
    await expect(gridFor('May 2032').getByRole('gridcell').first()).toBeVisible();
    await expect(region.getByRole('grid')).toHaveCount(1);
    await page.getByTestId('compact-reset-today').click();
    await expect(gridFor('September 2026').getByRole('gridcell').first()).toBeVisible();
  });
}

// Regression: §2/§7 (Todo owns one vertical page scroll).
test('todo selected-day task content does not create a nested vertical scroller @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);

  const nestedScrollOwners = await page.getByTestId('todo-day-content').evaluate((root) =>
    Array.from(root.querySelectorAll('*')).filter((element) => {
      const style = getComputedStyle(element);
      return style.overflowY === 'auto' || style.overflowY === 'scroll';
    }).length
  );

  expect(nestedScrollOwners).toBe(0);
});

// Regression: §2 (six-week Todo months remain fully visible).
test('todo page keeps every row of a six-week month visible instead of flex-clipping the calendar @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);

  const scroll = page.getByTestId('todo-full-month-scroll');
  const grid = scroll.getByRole('grid', { name: 'August 2026 todo calendar' });
  await expect(grid.getByRole('gridcell')).toHaveCount(42);

  const lastDay = grid.getByRole('gridcell', {
    name: 'Monday, August 31, 2026, 0 tasks',
  });
  const gridBox = await grid.boundingBox();
  const dayBox = await lastDay.boundingBox();
  if (!gridBox || !dayBox) throw new Error('Missing Todo full-month bounds');

  expect(dayBox.y + dayBox.height).toBeLessThanOrEqual(gridBox.y + gridBox.height + 1);
  expect(await scroll.evaluate((element) => element.scrollHeight)).toBeGreaterThan(
    await scroll.evaluate((element) => element.clientHeight)
  );
});
