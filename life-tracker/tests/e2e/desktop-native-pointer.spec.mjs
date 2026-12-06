import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Rehomed verbatim from interaction-contract to provide each browser its native
// desktop User-Agent and pointer context, without Android touch/CDP emulation.
// The same five assertions remain in canonical Chromium, not duplicates.
test.use({ ignoreHTTPSErrors: true });

async function dragWithMouse(page, locator, deltaX, deltaY = 0) {
  const box = await locator.boundingBox();
  if (!box) throw new Error('Missing mouse drag target bounds');
  const startX = box.x + box.width * 0.5;
  const startY = box.y + Math.min(box.height * 0.5, 24);

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  // Issue one continuous held-pointer trajectory. Separate mouse.move
  // commands introduce browser-dependent gesture gaps that can turn the
  // same long-distance swipe into a series of interrupted movements.
  await page.mouse.move(startX + deltaX, startY + deltaY, { steps: 14 });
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

// Headless Firefox reports neither a fine nor coarse pointer on Linux even
// though Playwright drives a real desktop mouse context. Mirror a fine-pointer
// desktop device ONLY in those Firefox fixtures; production capability checks
// and the normal Chromium browser context remain untouched.
async function emulateFineDesktopPointerInFirefox(page, browserName) {
  if (browserName !== 'firefox') return;
  await page.addInitScript(() => {
    const match = window.matchMedia.bind(window);
    if (match('(any-pointer: fine)').matches ||
        match('(any-pointer: coarse)').matches) return;
    window.matchMedia = query => {
      const media = match(query);
      if (query === '(any-pointer: fine)') {
        Object.defineProperty(media, 'matches', { configurable: true, value: true });
      }
      return media;
    };
  });
}

test.describe('desktop pointer ownership — no touch emulation', () => {
  test.use({
    isMobile: false,
    hasTouch: false,
    viewport: { width: 1280, height: 840 },
  });

test('desktop Calendar trackpad stays within prepared grids through repeated swipes @firefox', async ({ page, browserName }) => {
  await emulateFineDesktopPointerInFirefox(page, browserName);
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);
  const title = page.getByTestId('calendar-title');
  const viewport = page.getByTestId('calendar-region').locator('[data-route-swipe-horizontal-owner="true"]');
  const host = viewport.locator('xpath=..');
  // The former second native rail was the void: Embla could select one
  // month while the host scroll offset kept scrolling another. The actual
  // clipped Embla track is now the sole visible horizontal owner.
  await expect(host.locator('[data-trackpad-snap-rail]')).toHaveCount(0);
  const track = viewport.locator(':scope > div').first();
  const box = await viewport.boundingBox();
  if (!box) throw Error('Missing desktop Calendar trackpad surface');
  const measure = () => viewport.evaluate(node => {
    const active = node.querySelector('[data-calendar-slide-index][role="region"]');
    return active
      ? Math.abs(active.getBoundingClientRect().left - node.getBoundingClientRect().left)
      : 100000;
  });
  const isCovered = () => viewport.evaluate(node => {
    const rect = node.getBoundingClientRect();
    const slides = Array.from(node.querySelectorAll('[data-calendar-slide-index]'))
      .filter(slide => slide.querySelector('[role="grid"]'))
      .map(slide => slide.getBoundingClientRect())
      .sort((a, b) => a.left - b.left);
    let covered = rect.left;
    for (const slide of slides) {
      if (slide.left > covered + 2) break;
      covered = Math.max(covered, slide.right);
    }
    return covered >= rect.right - 2;
  });
  await page.mouse.move(box.x + box.width / 2, box.y + Math.min(80, box.height * 0.3));
  const startX = await track.evaluate(node => node.getBoundingClientRect().left);
  const firstTitle = await title.textContent();
  await page.mouse.wheel(Math.ceil(box.width * 0.42), 0);
  const pannedX = await track.evaluate(node => node.getBoundingClientRect().left);
  expect(pannedX, 'Calendar must follow each wheel event on its actual track')
    .toBeLessThan(startX - 20);
  await expect.poll(() => title.textContent()).not.toBe(firstTitle);
  // Immediately chain another swipe, without waiting for the compositor
  // settle. Each quiet gap is independently navigable; no ghost scroll rail.
  const secondTitle = await title.textContent();
  await page.mouse.wheel(Math.ceil(box.width * 0.42), 0);
  await expect.poll(() => title.textContent()).not.toBe(secondTitle);
  await expect.poll(measure).toBeLessThan(5);
  await expect.poll(isCovered).toBe(true);
  expect(await viewport.evaluate(node => node.scrollLeft)).toBe(0);
  expect(await host.evaluate(node => node.scrollLeft)).toBe(0);
  // Reversal and three further quick forward actions may never reveal an
  // unrendered Calendar slide or leave the selected month displaced.
  for (const direction of [-1, 1, 1, 1]) {
    const before = await title.textContent();
    await page.mouse.wheel(direction * Math.ceil(box.width * 0.42), 0);
    await expect.poll(() => title.textContent()).not.toBe(before);
    await expect.poll(measure).toBeLessThan(5);
    await expect.poll(isCovered).toBe(true);
  }
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(180);
  expect(await host.evaluate(node => node.scrollLeft)).toBe(0);
});


// #856: genuine held primary-mouse dragging is distinct from Swiper's
// ordinary mouse swipe. The old touch-only regression missed this failure.
test('held mouse task drag advances Day View at right edge and ends at mouseup @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);
  await page.getByTestId('open-day-view-sheet').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await waitForStableVerticalPosition(dialog);
  // Exercise the supported compact-sheet geometry: full-width sheets touch
  // both browser edges, so a cursor cannot physically move beyond them.
  await dialog.evaluate((sheet) => {
    sheet.style.width = 'min(540px, calc(100vw - 2rem))';
    sheet.style.left = '50%';
    sheet.style.right = 'auto';
    sheet.style.translate = '-50% 0';
  });
  const swiper = dialog.getByTestId('day-swiper');
  const bounds = await swiper.boundingBox();
  if (!bounds) throw new Error('Missing Day View viewport');
  const title = swiper.locator('.swiper-slide-active').getByRole('button', {
    name: 'Task 1.1', exact: true,
  });
  const task = await title.boundingBox();
  if (!task) throw new Error('Missing draggable task title');
  const x = task.x + task.width * 0.5;
  const y = task.y + Math.min(task.height * 0.5, 18);
  await page.mouse.move(x, y);
  await page.mouse.down({ button: 'left' });
  try {
    await page.waitForTimeout(580);
    await expect(page.locator('[data-task-drag-overlay="true"]')).toBeVisible();
    // Maintain the hold after leaving the Day View boundary horizontally.
    // This is still inside the browser viewport so physical pointer events flow.
    const beyondRight = bounds.x + bounds.width + 30;
    const beyondLeft = bounds.x - 30;
    expect(beyondRight).toBeLessThan(1280);
    expect(beyondLeft).toBeGreaterThan(0);
    // Edge navigation intentionally repeats while held. Watch the destination
    // BEFORE entering each edge and leave that edge as soon as the exact day
    // is observed, rather than polling while the repeat timer keeps running.
    const waitForActiveDay = (day) => page.waitForFunction((expected) => {
      const active = document.querySelector('[data-testid="day-swiper"] .swiper-slide-active');
      return Boolean(active?.textContent?.includes(expected));
    }, day, { timeout: 6500 });
    const reachedNext = waitForActiveDay('Wednesday, September 16, 2026');
    await page.mouse.move(beyondRight, y, { steps: 3 });
    await reachedNext;
    await page.mouse.move(bounds.x + bounds.width * 0.5, y, { steps: 2 });
    await expect(dialog.locator('.swiper-slide-active')).toContainText(
      'Wednesday, September 16, 2026',
    );
    await expect(page.locator('[data-cross-day-drag-overlay="true"]')).toBeVisible();
    // Crossing outside the other side reverses without lifting. Return inside
    // immediately after reaching the original day to avoid repeated reversals.
    const reachedOriginal = waitForActiveDay('Tuesday, September 15, 2026');
    await page.mouse.move(beyondLeft, y, { steps: 3 });
    await reachedOriginal;
    await page.mouse.move(bounds.x + bounds.width * 0.5, y, { steps: 2 });
    await expect(dialog.locator('.swiper-slide-active')).toContainText(
      'Tuesday, September 15, 2026',
    );
  } finally {
    await page.mouse.up({ button: 'left' });
  }
  await expect(page.locator('[data-cross-day-drag-overlay="true"]')).toHaveCount(0);
  const releasedDay = await dialog.locator('.swiper-slide-active [data-date-str]').first().getAttribute('data-date-str');
  if (!releasedDay) throw new Error('No settled day after mouse release');
  // Moving to an edge WITHOUT pressing again must not restart any dragged
  // overlay or make the date advance autonomously.
  await page.mouse.move(bounds.x + bounds.width + 30, y, { steps: 10 });
  await page.mouse.move(bounds.x - 30, y, { steps: 10 });
  await page.waitForTimeout(1200);
  await expect(dialog.locator('.swiper-slide-active [data-date-str]').first()).toHaveAttribute('data-date-str', releasedDay);
  await expect(page.locator('[data-cross-day-drag-overlay="true"]')).toHaveCount(0);
});

test('desktop Day View trackpad settles rapidly and accepts repeated swipes @firefox', async ({ page, browserName }) => {
  await emulateFineDesktopPointerInFirefox(page, browserName);
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);
  await page.getByTestId('open-day-view-sheet').click();
  const dialog = page.getByRole('dialog');
  await waitForStableVerticalPosition(dialog);
  const swiper = dialog.getByTestId('day-swiper');
  // Day View no longer relies on the browser's non-configurable and often
  // slow native CSS snap. Calendar still uses its native momentum rail.
  await expect(swiper.locator('[data-trackpad-snap-rail]')).toHaveCount(0);
  const firstIndex = await swiper.evaluate(node => node.swiper.activeIndex);
  const box = await swiper.boundingBox();
  if (!box) throw Error('Missing desktop Day View wheel viewport');
  await swiper.evaluate(node => {
    window.__dayTrackpadSettleDurations = [];
    const track = node.querySelector('.swiper-wrapper');
    const animate = track.animate.bind(track);
    track.animate = (frames, options) => {
      if (options?.duration) window.__dayTrackpadSettleDurations.push(options.duration);
      return animate(frames, options);
    };
  });
  await page.mouse.move(box.x + box.width * 0.58, box.y + box.height * 0.45);
  await page.mouse.wheel(Math.ceil(box.width * 0.4), 0);
  await expect.poll(() => swiper.evaluate(node => node.swiper.activeIndex))
    .toBe(firstIndex + 1);
  const durations = await page.evaluate(() => window.__dayTrackpadSettleDurations ?? []);
  expect(durations.some(ms => ms <= 140 && ms > 0),
    'trackpad settle should be compositor-only and at most 140ms').toBe(true);
  // Two quick deliberate flings must move two days; there is no 280ms
  // post-swipe dead-zone or browser-controlled mandatory snap delay.
  await page.mouse.wheel(Math.ceil(box.width * 0.4), 0);
  await expect.poll(() => swiper.evaluate(node => node.swiper.activeIndex))
    .toBe(firstIndex + 2);
  await page.mouse.wheel(-Math.ceil(box.width * 0.4), 0);
  await expect.poll(() => swiper.evaluate(node => node.swiper.activeIndex))
    .toBe(firstIndex + 1);
  await page.mouse.wheel(0, 160);
  await page.waitForTimeout(180);
  expect(await swiper.evaluate(node => node.swiper.activeIndex)).toBe(firstIndex + 1);
  expect(await swiper.evaluate(node => node.scrollLeft)).toBe(0);
});

test('ordinary mouse Day View swipe stops following cursor when button is released @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);
  await page.getByTestId('open-day-view-sheet').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await waitForStableVerticalPosition(dialog);
  const swiper = dialog.getByTestId('day-swiper');
  const bounds = await swiper.boundingBox();
  if (!bounds) throw new Error('Missing Day View viewport');
  const title = swiper.locator('.swiper-slide-active').getByRole('button', {
    name: 'Task 1.1', exact: true,
  });
  const taskBox = await title.boundingBox();
  if (!taskBox) throw Error('Missing mouse swipe target');
  // Long-swipe acceptance is 45% of Swiper width. 240px on this 1246px
  // desktop sheet is a short fling whose velocity depends on browser timing.
  const distance = Math.ceil(bounds.width * 0.50);
  expect(taskBox.x + taskBox.width / 2 - distance,
    'Pointer must remain inside the viewport throughout the swipe').toBeGreaterThan(0);
  await dragWithMouse(page, title, -distance);
  await expect(dialog.locator('.swiper-slide-active')).toContainText('Wednesday, September 16, 2026');
  await page.mouse.move(bounds.x + bounds.width - 9, bounds.y + bounds.height / 2, { steps: 12 });
  await page.waitForTimeout(1100);
  await expect(dialog.locator('.swiper-slide-active')).toContainText('Wednesday, September 16, 2026');
  await expect(page.locator('[data-cross-day-drag-overlay="true"]')).toHaveCount(0);
});


test('desktop Day View mouse release continues one native settle and arrow keys remain responsive @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);
  await page.getByTestId('open-day-view-sheet').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await waitForStableVerticalPosition(dialog);
  const swiper = dialog.getByTestId('day-swiper');
  const track = swiper.locator('.swiper-wrapper');
  const title = swiper.locator('.swiper-slide-active').getByRole('button', {
    name: 'Task 1.1', exact: true,
  });
  const box = await title.boundingBox();
  if (!box) throw new Error('Missing mouse swipe target');
  const initialX = await track.evaluate(node => node.getBoundingClientRect().left);
  const x = box.x + box.width / 2;
  const y = box.y + Math.min(box.height / 2, 18);
  const viewport = await swiper.boundingBox();
  if (!viewport) throw Error('Missing Day View swipe viewport');
  const distance = Math.ceil(viewport.width * 0.50);
  expect(x - distance, 'Pointer must remain inside the viewport').toBeGreaterThan(0);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - distance, y, { steps: 14 });
  const heldX = await track.evaluate(node => node.getBoundingClientRect().left);
  expect(heldX).toBeLessThan(initialX - 30);

  await page.mouse.up();
  // The released mouse must continue along a single Swiper transition, not
  // reverse/jump because an earlier window-capture handler cancelled release.
  const positions = await track.evaluate(async node => {
    const samples = [];
    await new Promise(resolve => {
      const sample = () => {
        samples.push(node.getBoundingClientRect().left);
        if (samples.length < 18) requestAnimationFrame(sample);
        else resolve();
      };
      requestAnimationFrame(sample);
    });
    return samples;
  });
  const reversed = positions.some((value, index) =>
    index > 0 && value > positions[index - 1] + 40);
  expect(reversed, 'mouse release should not jump backward during settle').toBe(false);
  await expect(swiper.locator('.swiper-slide-active'))
    .toContainText('Wednesday, September 16, 2026');

  // Direct keyboard navigation must still move the displayed date after the
  // mouse gesture and must not trigger an unrelated task-reorder overlay.
  await page.waitForTimeout(350);
  // Focus the Day View's non-editable navigation surface rather than the task
  // title that mouseup leaves focused (task shortcuts can own arrow keys).
  await swiper.locator('.swiper-slide-active')
    .getByRole('button', { name: 'Previous day' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(swiper.locator('.swiper-slide-active'))
    .toContainText('Tuesday, September 15, 2026');
  await expect(page.locator('[data-task-drag-overlay="true"]')).toHaveCount(0);
});

}); // desktop pointer ownership
