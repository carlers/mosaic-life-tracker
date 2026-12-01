import { expect, test } from '@playwright/test';
test.use({ ignoreHTTPSErrors: true });
const BASE = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

/** Fixed BottomNav is outside the Swiper viewport. Browser scrollIntoView does
 * not account for that overlay; use the real native Widgets scroller to bring
 * every edit grip clear of the navigation before beginning a pointer drag. */
async function positionGripAboveNav(page, scrollport, grip) {
  await grip.scrollIntoViewIfNeeded();
  const nav = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
  const before = await grip.boundingBox();
  if (!nav || !before) throw Error('Missing grip or fixed navigation');
  const overlap = before.y + before.height - (nav.y - 10);
  if (overlap > 0) {
    await scrollport.evaluate((el, px) => { el.scrollTop += px; }, overlap + 20);
  }
  const after = await grip.boundingBox();
  if (!after) throw Error('Grip disappeared after Widgets scroll');
  expect(after.y + after.height).toBeLessThan(nav.y - 5);
  return after;
}


for (const viewport of [{ width: 412, height: 700 }, { width: 1600, height: 640 }]) {
  test('Widgets Swiper ignores late relative CSS and remains a bounded native scroll viewport at ' + viewport.width + ' @firefox', async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(BASE + '/tests/e2e/widgets-scroll.html');
    const host = page.locator('[data-mosaic-tour="calendar"]');
    const swiper = host.locator(':scope > .swiper');
    const scroll = page.getByTestId('widgets-slide-scrollport');
    const lastWidget = page.locator('[data-widget-id="weekly"]');
    await expect(lastWidget).toBeVisible();
    // Reproduce the cascade race measured on the accepted #2300 Brave branch:
    // Swiper can load CSS after Tailwind, winning the position declaration.
    await page.addStyleTag({ content: '.swiper { position: relative; }' });
    const position = await swiper.evaluate(el => getComputedStyle(el).position);
    expect(position, 'Late .swiper CSS must not change the absolute viewport').toBe('absolute');
    const bounds = await host.boundingBox();
    const viewportBox = await swiper.boundingBox();
    if (!bounds || !viewportBox) throw Error('Missing Home Swiper/host geometry');
    expect(viewportBox.height).toBeCloseTo(bounds.height, 0);
    expect(viewportBox.y + viewportBox.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1);
    const metrics = await scroll.evaluate(el => ({
      clientHeight: el.clientHeight, scrollHeight: el.scrollHeight, scrollTop: el.scrollTop,
    }));
    expect(metrics.clientHeight, JSON.stringify(metrics)).toBeGreaterThan(100);
    expect(metrics.scrollHeight - metrics.clientHeight,
      'Viewport-bound Widgets must have a real scroll range: ' + JSON.stringify(metrics))
      .toBeGreaterThan(80);
    // Input starts inside the fully-scrolled Today list, not a fixture gap.
    // Its overscroll must chain into the real SwiperSlide.
    const tasks = page.getByRole('list', { name: "Today's tasks" });
    await tasks.evaluate(el => { el.scrollTop = el.scrollHeight; });
    const taskBox = await tasks.boundingBox();
    if (!taskBox) throw Error('Missing Today widget task scroller');
    await page.mouse.move(taskBox.x + taskBox.width / 2,
      taskBox.y + Math.min(34, taskBox.height / 2));
    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 450);
    await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(80);
    const last = await lastWidget.boundingBox();
    const bottomNav = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
    if (!last || !bottomNav) throw Error('Missing widget/nav after scrolling');
    expect(last.y + last.height).toBeLessThanOrEqual(bottomNav.y - 1);
    expect(await page.locator('[data-mosaic-main-scroll="true"]').evaluate(el => el.scrollTop))
      .toBe(0);
  });
}

for (const viewport of [{ width: 412, height: 750 }, { width: 1440, height: 810 }]) {
  test('Widgets page uses a real vertical scrollport and reaches the last widget at ' + viewport.width + ' @firefox', async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(BASE + '/tests/e2e/widgets-scroll.html');
    const scroll = page.getByTestId('widgets-slide-scrollport');
    await expect(scroll).toBeVisible();
    const geometry = await scroll.evaluate(el => ({
      client: el.clientHeight, scroll: el.scrollHeight,
      wrapper: el.parentElement?.getBoundingClientRect().height,
    }));
    expect(geometry.client, JSON.stringify(geometry)).toBeGreaterThan(100);
    expect(geometry.scroll - geometry.client, JSON.stringify(geometry)).toBeGreaterThan(200);
    // Reproduce the actual failure: the pointer is OVER a nested task
    // scroller, already at its end. Wheel must chain into the Widgets slide.
    const todayList = page.getByRole('list', { name: "Today's tasks" });
    await todayList.evaluate(el => { el.scrollTop = el.scrollHeight; });
    const inner = await todayList.boundingBox();
    if (!inner) throw Error('Missing real nested Today scroll area');
    await page.mouse.move(inner.x + inner.width / 2, inner.y + Math.min(40, inner.height / 2));
    for (let i = 0; i < 7; i++) await page.mouse.wheel(0, 500);
    await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBeGreaterThan(100);
    const final = await page.locator('[data-widget-id="weekly"]').boundingBox();
    const nav = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
    if (!final || !nav) throw Error('Missing last widget or bottom navigation');
    expect(final.y + final.height).toBeLessThanOrEqual(nav.y + 1);
    expect(await page.locator('[data-mosaic-main-scroll="true"]').evaluate(el => el.scrollTop)).toBe(0);
  });
}

test('Top categories retains widget height and scrolls all fifteen categories internally @firefox', async ({ page, browserName }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto(BASE + '/tests/e2e/widgets-scroll.html');
  const category = page.getByRole('region', { name: 'Heaviest categories, last seven days' });
  const list = page.getByRole('list', { name: 'Categories by scheduled task count' });
  await expect(list.locator('li')).toHaveCount(15);
  const height = await category.evaluate(el => el.getBoundingClientRect().height);
  const outer = page.getByTestId('widgets-slide-scrollport');
  // Bring the nested scroller above the fixed bottom bar before wheeling it.
  // Its initial visible portion is partially under bottom chrome at 800px.
  // Leave available scroll room after the nested list reaches its end.
  // A previous test placed the outer scroller at its maximum and could not
  // distinguish scroll chaining from a blocked wheel.
  await outer.evaluate(el => {
    const max = Math.max(0, el.scrollHeight - el.clientHeight);
    el.scrollTop = Math.min(155, max / 2);
  });
  const before = await outer.evaluate(el => el.scrollTop);
  const box = await list.boundingBox();
  const nav = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
  if (!box || !nav) throw Error('Missing category list or bottom bar');
  const pointerY = Math.min(box.y + 48, nav.y - 30);
  expect(pointerY, 'Nested list must be interactable above bottom chrome').toBeGreaterThan(box.y + 5);
  const pointerX = box.x + box.width / 2;
  // Verify the browser is aiming at the nested list, not a translated Swiper,
  // transparent overlay or bottom bar. A timing-only false negative is avoided
  // by polling for actual native scroll instead of reading synchronously.
  const hit = await page.evaluate(({ x, y }) => {
    const element = document.elementFromPoint(x, y);
    const list = document.querySelector('[aria-label="Categories by scheduled task count"]');
    return {
      hit: element?.tagName, className: String(element?.className).slice(0, 130),
      hitsList: Boolean(element && list?.contains(element)),
      pointerEvents: element ? getComputedStyle(element).pointerEvents : null,
      scrollable: list ? getComputedStyle(list).overflowY : null,
    };
  }, { x: pointerX, y: pointerY });
  expect(hit.hitsList, 'Wheel target must belong to the category list: ' + JSON.stringify(hit)).toBe(true);
  await page.mouse.move(pointerX, pointerY);
  await page.mouse.wheel(0, 380);
  await expect.poll(() => list.evaluate(el => el.scrollTop), {
    message: 'Native wheel must scroll nested list: ' + JSON.stringify(hit),
  }).toBeGreaterThan(20);
  const nested = await list.evaluate(el => ({
    client: el.clientHeight, total: el.scrollHeight, top: el.scrollTop,
  }));
  expect(nested.total, 'Nested list must have internal overflow').toBeGreaterThan(nested.client + 30);
  expect(await list.evaluate(el => getComputedStyle(el).overscrollBehaviorY)).toBe('auto');
  expect(await category.evaluate(el => el.getBoundingClientRect().height)).toBe(height);
  expect(await page.getByTestId('widgets-slide-scrollport').evaluate(el => el.scrollTop)).toBe(before);
  // At the end of the internal list, additional wheel input must reach the
  // outer Widgets page; overscroll-contain used to trap this permanently.
  await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
  if (browserName === 'firefox') {
    // Temporary #2691 diagnostic: measure continuous wheel handoff separately
    // from Gecko's wheel transaction target affinity. Do not admit this as a
    // permanent relaxed Firefox contract until the results are reviewed.
    await page.evaluate(() => {
      const outer = document.querySelector('[data-testid="widgets-slide-scrollport"]');
      const list = document.querySelector('[aria-label="Categories by scheduled task count"]');
      const events = [];
      window.__nestedWheelEvents = events;
      for (const [name, node] of [['outer', outer], ['list', list]]) {
        node?.addEventListener('wheel', event => {
          events.push({ name, target: event.target?.tagName,
            cancelable: event.cancelable, prevented: event.defaultPrevented });
        }, { capture: true, passive: true });
      }
    });
    const sample = async () => {
      await page.mouse.wheel(0, 240);
      await page.waitForTimeout(180);
      return outer.evaluate(el => el.scrollTop);
    };
    const immediate = await sample();
    await outer.evaluate((el, top) => { el.scrollTop = top; }, before);
    // Reset the pointer path and then let the prior wheel transaction expire.
    await page.mouse.move(pointerX + 9, pointerY + 9);
    await page.mouse.move(pointerX, pointerY);
    const afterMove = await sample();
    await outer.evaluate((el, top) => { el.scrollTop = top; }, before);
    await page.waitForTimeout(1800);
    const fresh = await sample();
    const events = await page.evaluate(() => window.__nestedWheelEvents);
    console.log('FIREFOX_NESTED_WHEEL_DIAGNOSTIC ' +
      JSON.stringify({ before, immediate, afterMove, fresh, events }));
    expect(fresh, 'A fresh Firefox wheel transaction must hand off from the nested list')
      .toBeGreaterThan(before);
  } else {
    await page.mouse.wheel(0, 240);
    await expect.poll(() => outer.evaluate(el => el.scrollTop)).toBeGreaterThan(before);
  }
  const selector = page.getByRole('combobox', { name: 'Category history range: Last 7 days' });
  await selector.click();
  await page.getByRole('option', { name: 'Last 30 days' }).click();
  await expect(page.getByRole('combobox', { name: 'Category history range: Last 30 days' })).toBeVisible();
});

test('Edit disables Swiper navigation, grip drag stays in grid and resize tap is inert @firefox', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 790 });
  await page.goto(BASE + '/tests/e2e/widgets-scroll.html');
  await page.getByTestId('toggle-widgets-edit').click();
  const root = page.getByTestId('widgets-slide-scrollport');
  const first = page.locator('[data-widget-id="today"]');
  const second = page.locator('[data-widget-id="diary"]');
  const source = await first.boundingBox();
  const target = await second.boundingBox();
  if (!source || !target) throw Error('Missing widgets to drag');
  // Horizontal gesture from the page itself must not navigate away in Edit.
  await page.mouse.move(source.x + 35, source.y + 120);
  await page.mouse.down();
  await page.mouse.move(source.x + 200, source.y + 120, { steps: 7 });
  await page.mouse.up();
  await expect(page.getByTestId('swiper-active')).toHaveText('0');
  // Use the dedicated grip, not a moving target to calculate release.
  const grip = page.getByRole('button', { name: 'Drag Today to move' });
  const gripBox = await grip.boundingBox();
  if (!gripBox) throw Error('Missing move grip');
  await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(gripBox.x + gripBox.width / 2,
    gripBox.y + gripBox.height / 2 + target.y - source.y + 35, { steps: 12 });
  await expect(page.locator('[data-widget-drag-overlay="today"]')).toHaveCount(1);
  expect(await first.evaluate(el => getComputedStyle(el).position)).not.toBe('fixed');
  await page.mouse.up();
  await expect(page.locator('[data-widget-drag-overlay]')).toHaveCount(0);
  await expect(page.getByTestId('swiper-active')).toHaveText('0');
  const resize = page.getByRole('button', { name: 'Drag to resize Today to half width' });
  await resize.scrollIntoViewIfNeeded();
  await resize.click();
  await expect(first).toHaveAttribute('data-widget-size', 'full');
  // Instrument native pointer delivery to distinguish missed hit targets from
  // a valid drag whose UI projection did not commit.
  await page.evaluate(() => {
    window.__widgetResizePointerTrace = [];
    const trace = window.__widgetResizePointerTrace;
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'dragstart', 'selectstart']) {
      window.addEventListener(type, event => {
        if (trace.length < 40) trace.push({
          type, pointerId: event.pointerId, x: event.clientX, y: event.clientY,
          target: event.target?.getAttribute?.('data-widget-id') ||
            event.target?.getAttribute?.('data-widget-resize-grip') ||
            event.target?.nodeName,
        });
      }, true);
    }
  });
  const rect = await positionGripAboveNav(page, root, resize);
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width / 2 - 90, rect.y + rect.height / 2, { steps: 7 });
  const preview = page.locator('[data-widget-resize-preview="today"]');
  await expect(preview).toHaveCount(1);
  const trace = await page.evaluate(() => window.__widgetResizePointerTrace);
  const beforeWidth = await first.evaluate(el => el.getBoundingClientRect().width);
  const movingWidth = await preview.evaluate(el => el.getBoundingClientRect().width);
  expect(movingWidth, 'Live resize must follow pointer: ' + JSON.stringify(trace))
    .toBeLessThan(beforeWidth - 25);
  await expect(first).toHaveAttribute('data-widget-size', 'full');
  await page.mouse.up();
  await expect(preview).toHaveCount(0);
  await expect(first).toHaveAttribute('data-widget-size', 'half');
  const widerGrip = page.getByRole('button', { name: 'Drag to resize Today to full width' });
  const widerRect = await positionGripAboveNav(page, root, widerGrip);
  await page.mouse.move(widerRect.x + widerRect.width / 2, widerRect.y + widerRect.height / 2);
  await page.mouse.down();
  await page.mouse.move(widerRect.x + widerRect.width / 2 + 92,
    widerRect.y + widerRect.height / 2, { steps: 9 });
  const expanded = page.locator('[data-widget-resize-preview="today"]');
  await expect(expanded).toHaveCount(1);
  expect(await expanded.evaluate(el => el.getBoundingClientRect().width))
    .toBeGreaterThan((await first.boundingBox()).width + 25);
  await page.mouse.up();
  await expect(first).toHaveAttribute('data-widget-size', 'full');
  // A valid page-scroll gesture remains possible in Edit despite gesture ownership.
  await root.evaluate(el => { el.scrollTop = 0; });
  const scrollBox = await root.boundingBox();
  if (!scrollBox) throw Error('Missing scrollbox');
  await page.mouse.move(scrollBox.x + scrollBox.width / 2, scrollBox.y + 170);
  await page.mouse.wheel(0, 500);
  await expect.poll(() => root.evaluate(el => el.scrollTop)).toBeGreaterThan(10);
});
