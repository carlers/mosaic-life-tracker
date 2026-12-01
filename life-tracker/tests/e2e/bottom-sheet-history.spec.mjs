import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

test.use({
  ignoreHTTPSErrors: true,
  hasTouch: true,
  isMobile: true,
  viewport: { width: 412, height: 915 },
  userAgent:
    'Mozilla/5.0 (Linux; Android 15; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 SamsungBrowser/28.0',
});


async function armExitTiming(page, title) {
  await page.evaluate((name) => {
    const sheet = [...document.querySelectorAll('[role="dialog"]')]
      .find((node) => node.querySelector('h3')?.textContent === name);
    if (!sheet) throw new Error('Expected sheet not mounted: ' + name);
    window.__sheetExitMs = null;
    const started = performance.now();
    const observer = new MutationObserver(() => {
      if (!sheet.isConnected) {
        window.__sheetExitMs = performance.now() - started;
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }, title);
}


test('nested sheets paint in depth order and restore the parent surface on Back', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/bottom-sheet-history.html`);
  await page.getByRole('button', { name: 'Open parent sheet' }).click();
  const parent = page.getByRole('dialog', { name: 'Parent sheet', includeHidden: true });
  await expect(parent).toBeVisible();
  const initialWidth = await parent.evaluate((element) => element.getBoundingClientRect().width);

  await page.getByRole('button', { name: 'Open nested sheet' }).click();
  const nested = page.getByRole('dialog', { name: 'Nested sheet' });
  await expect(nested).toBeVisible();

  // Geometry/paint order is the product contract: the parent must recede,
  // and the nested backdrop must actually shade it, not render behind it.
  await expect.poll(() => parent.evaluate((element) => element.getBoundingClientRect().width))
    .toBeLessThan(initialWidth - 2);
  await expect.poll(() => page.evaluate(() => {
    const dialogs = [...document.querySelectorAll('[role="dialog"]')];
    const backdrops = [...document.body.children].filter((element) =>
      element.getAttribute('aria-hidden') === 'true' &&
      !element.hasAttribute('role') &&
      getComputedStyle(element).position === 'fixed'
    );
    if (dialogs.length !== 2 || backdrops.length !== 2) return false;
    const depth = (element) => Number.parseInt(getComputedStyle(element).zIndex, 10);
    return depth(backdrops[0]) < depth(dialogs[0]) &&
      depth(dialogs[0]) < depth(backdrops[1]) &&
      depth(backdrops[1]) < depth(dialogs[1]);
  })).toBe(true);

  await page.evaluate(() => window.history.back());
  await expect(nested).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'Parent sheet' })).toBeVisible();
  await expect.poll(() => parent.evaluate((element) => element.getBoundingClientRect().width))
    .toBeGreaterThan(initialWidth - 1);
});


test('data-backed message actions retain their exit after Android-style Back', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/bottom-sheet-history.html`);
  await page.getByRole('button', { name: 'Open data-clearing message actions' }).click();
  const dialog = page.getByRole('dialog', { name: 'Message', includeHidden: true });
  await expect(dialog).toBeVisible();
  await armExitTiming(page, 'Message');

  await page.evaluate(() => window.history.back());
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => window.__sheetExitMs)).toBeGreaterThan(180);
});



test('dragging the header closes a sheet that initially mounted closed', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/bottom-sheet-history.html`);
  await page.getByRole('button', { name: 'Open data-clearing memo' }).click();
  const dialog = page.getByRole('dialog', { name: 'Memo exit regression', includeHidden: true });
  await expect(dialog).toBeVisible();
  const handle = dialog.locator('.cursor-grab').first();
  // Wait for entrance to settle before starting a real touch gesture.
  // Clicking the opener makes the dialog visible before its animated header
  // reaches the final position; dragging that moving target is unreliable.
  await expect.poll(() => dialog.evaluate((node) => {
    const transform = getComputedStyle(node).transform;
    return Math.abs(new DOMMatrix(transform).m42);
  })).toBeLessThan(2);
  const box = await handle.boundingBox();
  expect(box).not.toBeNull();
  const startX = box.x + box.width / 2;
  const startY = box.y + Math.min(box.height * 0.35, 24);
  const session = await page.context().newCDPSession(page);
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: startX, y: startY }],
  });
  for (let step = 1; step <= 12; step += 1) {
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: startX, y: startY + (190 * step) / 12 }],
    });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => page.locator('#root').evaluate((node) => node.inert)).toBe(false);
});
