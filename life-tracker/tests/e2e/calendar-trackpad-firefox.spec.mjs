import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Native Firefox desktop browser layout and wheel ownership, 412x915 CSS pixels.
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false, viewport: { width: 412, height: 915 } });

test('Calendar trackpad accumulates horizontal wheel before a single month snap @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);
  const title = page.getByTestId('calendar-title');
  const before = await title.textContent();
  const region = page.getByTestId('calendar-region');
  const box = await region.boundingBox();
  if (!box) throw Error('Missing calendar wheel viewport');
  const track = region.locator('[data-route-swipe-horizontal-owner="true"] > div').first();
  const startX = await track.evaluate(node => node.getBoundingClientRect().left);
  await page.mouse.move(box.x + box.width * 0.5, box.y + Math.min(80, box.height * 0.3));
  await page.mouse.wheel(40, 0);
  const heldX = await track.evaluate(node => node.getBoundingClientRect().left);
  expect(heldX, 'calendar must follow partial trackpad movement before a snap').toBeLessThan(startX - 20);
  await page.mouse.wheel(40, 0);
  const continuedX = await track.evaluate(node => node.getBoundingClientRect().left);
  expect(continuedX, 'calendar must continue following additional wheel pixels').toBeLessThan(heldX - 15);
  expect(await title.textContent(),
    'calendar should not snap before horizontal trackpad input ends').toBe(before);
  await expect.poll(() => title.textContent()).not.toBe(before);
  const next = await title.textContent();
  await page.mouse.wheel(-100, 0);
  await expect(title).toHaveText(before ?? '');
  await page.mouse.wheel(0, 160);
  await page.waitForTimeout(180);
  await expect(title).toHaveText(before ?? '');
  expect(next).not.toBe(before);
});
