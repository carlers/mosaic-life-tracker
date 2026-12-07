import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Native Firefox desktop at a compact viewport; original browser-only behaviors.
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false, viewport: { width: 412, height: 915 } });

test('Calendar first sheet open commits a shell before Day View slides @firefox', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-09-15T12:00:00Z'));
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy&calendarPath=1`);
  const calendar = page.getByTestId('real-calendar-cold-probe');
  const day = calendar.locator('button[aria-label*="September 15, 2026"]').first();
  await expect(day).toBeVisible();
  await expect(calendar).toHaveAttribute('data-module-ready', 'true');
  const result = await page.evaluate(async () => {
    const dayCell = document.querySelector(
      '[data-testid="real-calendar-cold-probe"] button[aria-label*="September 15, 2026"]'
    );
    if (!(dayCell instanceof HTMLButtonElement)) throw new Error('Calendar day unavailable');
    let shellBeforeContent = false;
    let sawContent = false;
    const inspect = () => {
      const shell = document.querySelector('[role="dialog"]');
      const content = document.querySelector('[role="dialog"] [data-testid="day-swiper"]');
      if (shell && !content) shellBeforeContent = true;
      if (content) sawContent = true;
    };
    const observer = new MutationObserver(inspect);
    observer.observe(document.body, { childList: true, subtree: true });
    window.__mosaicFlushCalendarClick(() => dayCell.click());
    const sameCommitShell = Boolean(document.querySelector('[role="dialog"]'));
    const start = performance.now();
    while (!sawContent && performance.now() - start < 5000) {
      await new Promise(requestAnimationFrame);
      inspect();
    }
    observer.disconnect();
    return { shellBeforeContent, sawContent, sameCommitShell };
  });
  expect(result.sameCommitShell).toBe(true);
  expect(result.sawContent).toBe(true);
  expect(result.shellBeforeContent).toBe(true);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await day.click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('full sheet leaves a phone backdrop, closes from it, and fills tablet height @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);
  await page.getByTestId('open-full-sheet').click();

  let dialog = page.getByRole('dialog', { name: 'Responsive test sheet' });
  const phoneViewport = page.viewportSize();
  if (!phoneViewport) throw new Error('Missing phone viewport');

  await expect.poll(async () => {
    const box = await dialog.boundingBox();
    if (!box) return null;
    return {
      leavesBackdrop: box.y > 0 && box.height < phoneViewport.height,
      bottomGap: Math.abs(box.y + box.height - phoneViewport.height),
    };
  }).toEqual({
    leavesBackdrop: true,
    bottomGap: expect.any(Number),
  });

  await expect.poll(async () => {
    const box = await dialog.boundingBox();
    return box ? Math.abs(box.y + box.height - phoneViewport.height) : Infinity;
  }).toBeLessThanOrEqual(1);

  await page.mouse.click(10, 10);
  await expect(dialog).toHaveCount(0);

  await page.setViewportSize({ width: 1024, height: 768 });
  await page.getByTestId('open-full-sheet').click();
  dialog = page.getByRole('dialog', { name: 'Responsive test sheet' });
  const tabletViewport = page.viewportSize();
  if (!tabletViewport) throw new Error('Missing tablet viewport');

  await expect.poll(async () => {
    const box = await dialog.boundingBox();
    if (!box) return false;
    return (
      box.y <= 1 &&
      box.height >= tabletViewport.height - 1
    );
  }).toBe(true);
});
