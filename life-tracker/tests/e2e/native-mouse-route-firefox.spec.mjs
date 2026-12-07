import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Native desktop Firefox pointer capture; no Android or synthetic touch.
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

test('mouse pointer capture completes nav swipe outside its small button @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?gestureShortcutProbe`);
  const nav = page.getByTestId('gesture-nav-trigger');
  await dragWithMouse(page, nav, 0, -105);
  await expect(page.getByTestId('gesture-event-log')).toHaveText('nav');
});
