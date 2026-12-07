import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Native desktop Firefox/Chromium pointer ownership; no Android/touch emulation.
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false, viewport: { width: 412, height: 915 } });

async function dragWithMouse(page, locator, deltaX, deltaY = 0) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Missing mouse drag target bounds');
  const startX = box.x + box.width * 0.5;
  const startY = box.y + Math.min(box.height * 0.5, 24);

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  for (let step = 1; step <= 10; step += 1) {
    await page.mouse.move(
      startX + (deltaX * step) / 10,
      startY + (deltaY * step) / 10
    );
  }
  await page.mouse.up();
}

async function waitForStableVerticalPosition(locator) {
  let previousY = null;
  let stableSamples = 0;

  await expect
    .poll(
      async () => {
        const box = await locator.boundingBox();
        if (!box) {
          previousY = null;
          stableSamples = 0;
          return stableSamples;
        }

        if (previousY !== null && Math.abs(box.y - previousY) <= 0.5) {
          stableSamples += 1;
        } else {
          stableSamples = 0;
        }
        previousY = box.y;
        return stableSamples;
      },
      { timeout: 2500, intervals: [50, 50, 75, 100, 100, 150] }
    )
    .toBeGreaterThanOrEqual(2);
}

test('inactive adjacent Day View keeps category spacing when it becomes active @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);
  await page.getByTestId('open-day-view-sheet').click();

  const dialog = page.getByRole('dialog', {
    name: 'Tuesday, September 15, 2026',
  });
  await expect(dialog).toBeVisible();
  await waitForStableVerticalPosition(dialog);

  const nextSlide = dialog
    .locator('.swiper-slide')
    .filter({ hasText: 'Wednesday, September 16, 2026' });
  await expect(nextSlide).toHaveCount(1);

  const nextCategories = nextSlide.locator('[data-task-category-id]');
  await expect(nextCategories).toHaveCount(5);

  const firstBefore = await nextCategories.nth(0).boundingBox();
  const secondBefore = await nextCategories.nth(1).boundingBox();
  if (!firstBefore || !secondBefore) {
    throw new Error('Missing inactive next-day category geometry');
  }
  const spacingBefore = secondBefore.y - firstBefore.y;

  const currentSlide = dialog.locator('.swiper-slide-active');
  const currentTitle = currentSlide.getByRole('button', {
    name: 'Task 1.1',
    exact: true,
  });
  await dragWithMouse(page, currentTitle, -240);

  const activeSlide = dialog.locator('.swiper-slide-active');
  await expect(activeSlide).toContainText('Wednesday, September 16, 2026');

  const activeCategories = activeSlide.locator('[data-task-category-id]');
  // Date activation and deferred slide-window repaint can replace category
  // nodes between separate async boundingBox calls. Measure both visible rows
  // in one DOM frame and retain the original exact spacing tolerance.
  await expect.poll(() => activeCategories.evaluateAll((rows, baseline) => {
    if (rows.length !== 5) return Number.POSITIVE_INFINITY;
    const first = rows[0].getBoundingClientRect();
    const second = rows[1].getBoundingClientRect();
    if (!first.width || !first.height || !second.width || !second.height) {
      return Number.POSITIVE_INFINITY;
    }
    return Math.abs((second.y - first.y) - baseline);
  }, spacingBefore), { message: 'Active next-day category spacing must match its inactive layout' })
    .toBeLessThanOrEqual(1);
});

test('mouse drag over a task title swipes the Day View instead of being trapped by the task control @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);
  await page.getByTestId('open-day-view-sheet').click();

  const dialog = page.getByRole('dialog', {
    name: 'Tuesday, September 15, 2026',
  });
  await expect(dialog).toBeVisible();
  await waitForStableVerticalPosition(dialog);

  const activeSlide = dialog.locator('.swiper-slide-active');
  await expect(activeSlide).toContainText('Tuesday, September 15, 2026');

  const title = activeSlide.getByRole('button', {
    name: 'Task 1.1',
    exact: true,
  });
  await expect(title).toBeVisible();

  await dragWithMouse(page, title, -240);

  await expect(dialog.locator('.swiper-slide-active')).toContainText(
    'Wednesday, September 16, 2026'
  );
  await expect(page.locator('[data-task-drag-overlay="true"]')).toHaveCount(0);
});

test('mouse pointer capture completes nav swipe outside its small button @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?gestureShortcutProbe`);
  const nav = page.getByTestId('gesture-nav-trigger');
  await dragWithMouse(page, nav, 0, -105);
  await expect(page.getByTestId('gesture-event-log')).toHaveText('nav');
});
