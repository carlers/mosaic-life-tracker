import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Native desktop Firefox/Chromium wheel and nested-carousel ownership.
// Playwright synthetic wheel input does not establish physical Firefox gesture behavior.
test.use({
  ignoreHTTPSErrors: true,
  isMobile: false,
  hasTouch: false,
  viewport: { width: 412, height: 915 },
});

// Regression: §2/§7 (desktop horizontal wheel reuses route gesture ownership).
test('Alerts vertical activity overflow never blocks the rightward trackpad route @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);
  await page.getByTestId('set-primary-alerts').click();
  await expect(page.getByTestId('primary-route')).toHaveText('alerts');
  const lane = page.getByTestId('alerts-vertical-wheel');
  await lane.scrollIntoViewIfNeeded();
  const bounds = await lane.boundingBox();
  if (!bounds) throw Error('Missing Alerts vertical activity lane');
  await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.5);
  await page.mouse.wheel(-160, 0);
  await expect(page.getByTestId('primary-route')).toHaveText('explore');
});

test('horizontal trackpad wheel follows the route compositor and detail edge rules @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);
  await page.getByTestId('set-primary-explore').click();

  const surface = page.getByTestId('primary-route-swipe-surface');
  await surface.scrollIntoViewIfNeeded();
  let box = await surface.boundingBox();
  if (!box) throw new Error('Missing wheel route surface');
  await page.mouse.move(box.x + box.width / 2, box.y + 32);
  await page.mouse.wheel(0, 140);
  await expect(page.getByTestId('primary-route')).toHaveText('explore');

  await surface.scrollIntoViewIfNeeded();
  box = await surface.boundingBox();
  if (!box) throw new Error('Missing wheel route surface after scroll');
  await page.mouse.move(box.x + box.width / 2, box.y + 32);
  await page.mouse.wheel(150, 0);
  await expect(page.getByTestId('primary-route')).toHaveText('account');

  await page.getByTestId('set-primary-friend-detail').click();
  await page.waitForTimeout(850); // the previous wheel's momentum cooldown
  await surface.scrollIntoViewIfNeeded();
  box = await surface.boundingBox();
  if (!box) throw new Error('Missing detail route surface');
  await page.mouse.move(box.x + box.width / 2, box.y + 40);
  await page.mouse.wheel(-150, 0);
  await page.waitForTimeout(350);
  await expect(page.getByTestId('primary-route')).toHaveText('friend-detail');

  await page.mouse.move(box.x + 20, box.y + 40);
  await page.mouse.wheel(-150, 0);
  await expect(page.getByTestId('primary-route')).toHaveText('explore');
});

test('Home friend carousel follows trackpad wheel and preserves nested Calendar ownership @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);
  const harness = page.getByTestId('friend-trackpad-harness');
  const swiper = harness.locator(':scope > .swiper');
  await expect(swiper).toHaveAttribute('data-friend-trackpad-ready', 'true');
  const active = page.getByTestId('friend-index');
  const zone = page.getByTestId('friend-swipe-zone');
  const bounds = await zone.boundingBox();
  if (!bounds) throw Error('Missing Home friend wheel surface');
  const track = swiper.locator(':scope > .swiper-wrapper');
  const start = await track.evaluate(node => node.getBoundingClientRect().left);
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.wheel(Math.ceil(bounds.width * 0.4), 0);
  expect(await track.evaluate(node => node.getBoundingClientRect().left))
    .toBeLessThan(start - 20);
  await expect(active).toHaveText('1');
  await page.mouse.wheel(-Math.ceil(bounds.width * 0.4), 0);
  await expect(active).toHaveText('0');

  const calendar = page.getByTestId('calendar-region');
  const before = await page.getByTestId('calendar-title').textContent();
  const box = await calendar.boundingBox();
  if (!box) throw Error('Missing nested Calendar');
  await page.mouse.move(box.x + box.width / 2, box.y + 60);
  await page.mouse.wheel(Math.ceil(box.width * 0.36), 0);
  await expect.poll(() => page.getByTestId('calendar-title').textContent()).not.toBe(before);
  await expect(active).toHaveText('0');
  await page.mouse.wheel(0, 160);
  await expect(active).toHaveText('0');
});

test('Calendar and Todo carousels own horizontal trackpad scrolling without moving friends @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);
  const friendIndex = page.getByTestId('friend-index');
  const calendarTitle = page.getByTestId('calendar-title');
  const calendarRegion = page.getByTestId('calendar-region');
  await expect(friendIndex).toHaveText('0');
  const calendarBefore = await calendarTitle.textContent();
  const calendarBox = await calendarRegion.boundingBox();
  if (!calendarBox) throw new Error('Missing calendar wheel viewport');
  await page.mouse.move(calendarBox.x + calendarBox.width / 2, calendarBox.y + 80);
  await page.mouse.wheel(0, 130);
  await expect(calendarTitle).toHaveText(calendarBefore);
  await page.mouse.wheel(90, 0);
  await expect.poll(() => calendarTitle.textContent()).not.toBe(calendarBefore);
  await expect(friendIndex).toHaveText('0');

  const todo = page.getByTestId('todo-calendar-region');
  const todoBox = await todo.boundingBox();
  if (!todoBox) throw new Error('Missing Todo wheel viewport');
  await page.mouse.move(todoBox.x + todoBox.width / 2, todoBox.y + 70);
  await expect(page.getByTestId('todo-month')).toHaveText('September 2026');
  await page.mouse.wheel(90, 0);
  await expect(page.getByTestId('todo-month')).toHaveText('October 2026');
  await expect(friendIndex).toHaveText('0');
});
