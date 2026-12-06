import { test, expect } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Use the actual Firefox desktop browser/UA at a compact viewport. These
// Back-history and portal-lifecycle assertions do not require touch emulation.
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false, viewport: { width: 412, height: 915 } });

test('Mobile Diary Back presents Discard/Save; dismissing the prompt cancels and leaves Back armed @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?diaryMobileExitProbe=1`);
  const editor = page.getByRole('textbox', { name: 'Diary text' });
  await expect(editor).toBeVisible();
  await editor.fill('Long mobile draft that must survive canceling the prompt');
  await page.evaluate(() => window.history.back());
  await expect(page.getByText('Save changes?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Discard' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0);

  // The nested sheet's backdrop (not the parent's) is the Cancel gesture.
  await page.getByTestId('bottom-sheet-backdrop').last().click({ position: { x: 6, y: 6 } });
  await expect(page.getByText('Save changes?')).toHaveCount(0);
  await expect(editor).toHaveValue('Long mobile draft that must survive canceling the prompt');
  await expect(page.getByTestId('diary-mobile-saves')).toHaveText('0');
  await expect(page.getByTestId('diary-mobile-closes')).toHaveText('0');

  // A second real browser Back must still be consumed by the underlying Diary.
  await page.evaluate(() => window.history.back());
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByTestId('diary-mobile-saves')).toHaveText('1');
  await expect(page.getByTestId('diary-mobile-closes')).toHaveText('1');
  await expect(editor).toHaveCount(0);

  await page.getByTestId('diary-mobile-reopen').click();
  await expect(editor).toBeVisible();
  await editor.fill('Discard this instead');
  await page.evaluate(() => window.history.back());
  await expect(page.getByRole('button', { name: 'Discard' })).toBeVisible();
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByTestId('diary-mobile-closes')).toHaveText('2');
  await expect(page.getByTestId('diary-mobile-saves')).toHaveText('1');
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
