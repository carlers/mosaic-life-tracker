import { test, expect } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Use the actual Firefox desktop browser/UA at a compact viewport. These
// Memo row-continuity and Diary portal-lifecycle checks need no touch emulation.
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false, viewport: { width: 412, height: 915 } });

test('Memo opens without remounting background Day View category and task rows @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);
  await page.getByTestId('open-day-view-sheet').click();

  const dayView = page.locator('[role="dialog"]').filter({ has: page.getByTestId('day-swiper') });
  const slide = dayView.locator('[data-testid="day-slide"][data-date-str="2026-09-15"]').first();
  const category = slide.locator('[data-task-category-id="cat_0"]');
  const task = slide.locator('[data-task-dnd-registered="true"]').first();
  await expect(category).toBeVisible();
  await expect(task).toHaveCount(1);

  // Preserve the actual visual row elements across the background-lock
  // transition. Previously this replaced Reorder.Group with fragments,
  // and registered task-row wrappers with plain rows on every Memo open.
  await page.evaluate(() => {
    const slide = document.querySelector('[role="dialog"] [data-testid="day-swiper"] [data-testid="day-slide"][data-date-str="2026-09-15"]');
    const category = slide?.querySelector('[data-task-category-id="cat_0"]');
    const task = slide?.querySelector('[data-task-dnd-registered="true"]');
    if (!category || !task) throw new Error('Expected mounted category and task row');
    (window).__memoBackgroundRows = { category, task };
  });

  // Keyboard activation avoids the intentional touch single/double-tap
  // disambiguation delay, while invoking the real Memo callback.
  const openMemo = slide.getByRole('button', { name: 'Open memo' }).first();
  await openMemo.focus();
  await page.keyboard.press('Enter');
  const memo = page.getByRole('dialog').filter({
    has: page.getByRole('button', { name: 'Edit memo' }),
  });
  await expect(memo).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const saved = (window).__memoBackgroundRows;
    return Boolean(saved?.category?.isConnected && saved?.task?.isConnected);
  })).toBe(true);
  expect(await page.evaluate(() => {
    const saved = (window).__memoBackgroundRows;
    const slide = document.querySelector('[role="dialog"] [data-testid="day-swiper"] [data-testid="day-slide"][data-date-str="2026-09-15"]');
    return slide?.querySelector('[data-task-category-id="cat_0"]') === saved?.category &&
      slide?.querySelector('[data-task-dnd-registered="true"]') === saved?.task;
  })).toBe(true);
  await expect(category).toBeVisible();
  // Day View stays inert and inaccessible under the Memo.
  await expect(dayView).toHaveAttribute('inert');
  await page.keyboard.press('Escape');
  await expect(memo).toHaveCount(0);
  await expect(category).toBeVisible();
  expect(await page.evaluate(() => {
    const saved = (window).__memoBackgroundRows;
    return Boolean(saved?.category?.isConnected && saved?.task?.isConnected);
  })).toBe(true);
});

test('Diary preserves its portal through an animated close and releases on completion @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?diaryExitProbe=1`);
  const open = page.getByTestId('diary-exit-open');
  const dialog = page.locator('[role="dialog"][aria-label="Diary"], [role="dialog"][aria-labelledby]');
  const exits = page.getByTestId('diary-exit-count');

  await open.click();
  await expect(page.getByTestId('diary-entry-sheet')).toBeVisible();
  await page.getByRole('button', { name: 'Reply', exact: true }).click();
  const nestedReply = page.getByText('Reply privately about the diary from 2026-09-15.');
  await expect(nestedReply).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nestedReply).toHaveCount(0);
  await expect(page.getByTestId('diary-entry-sheet')).toBeVisible();
  await expect(exits).toHaveText('0');

  await page.getByRole('button', { name: 'Close diary' }).click();
  // Closing sheets are inert, but their portals remain until Framer exits.
  await expect(page.getByTestId('diary-entry-sheet')).toHaveCount(1);
  await expect(exits).toHaveText('1');
  await expect(page.getByTestId('diary-entry-sheet')).toHaveCount(0);

  await open.click();
  await expect(page.getByTestId('diary-entry-sheet')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(exits).toHaveText('2');
  await expect(page.getByTestId('diary-entry-sheet')).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
});
