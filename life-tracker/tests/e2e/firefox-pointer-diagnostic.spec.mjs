import { expect, test } from '@playwright/test';

const BASE = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false,
  viewport: { width: 1280, height: 840 } });

const capabilities = () => ({
  fine: matchMedia('(any-pointer: fine)').matches,
  coarse: matchMedia('(any-pointer: coarse)').matches,
  primaryFine: matchMedia('(pointer: fine)').matches,
  hover: matchMedia('(hover: hover)').matches,
  anyHover: matchMedia('(any-hover: hover)').matches,
  touchPoints: navigator.maxTouchPoints,
  userAgent: navigator.userAgent,
});

async function openDay(page) {
  await page.goto(BASE + '/tests/e2e/interaction-contract.html?perf=heavy');
  await page.getByTestId('open-day-view-sheet').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const swiper = dialog.getByTestId('day-swiper');
  await expect(swiper).toBeVisible();
  await expect.poll(() => swiper.evaluate(el => Boolean(el.swiper))).toBe(true);
  return { dialog, swiper };
}

async function initSwipeMonitor(swiper) {
  return swiper.evaluate(node => {
    const events = [];
    const track = node.querySelector('.swiper-wrapper');
    const durations = [];
    const animate = track.animate.bind(track);
    track.animate = (frames, options) => {
      durations.push(options?.duration ?? -1);
      return animate(frames, options);
    };
    const take = (event) => {
      const s = node.swiper;
      events.push({
        kind: event.type, target: event.target?.tagName,
        button: event.button, pointerType: event.pointerType,
        prevented: event.defaultPrevented,
        x: event.clientX, y: event.clientY,
        touched: s?.touchEventsData?.isTouched, moved: s?.touchEventsData?.isMoved,
        index: s?.activeIndex, translate: s?.getTranslate?.(),
      });
    };
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchend']) {
      node.addEventListener(type, take, { capture: true, passive: true });
    }
    window.__firefoxGestureEvents = events;
    window.__firefoxGestureDurations = durations;
    return { noSwiping: node.swiper.params.noSwiping,
      focusableElements: node.swiper.params.focusableElements,
      simulateTouch: node.swiper.params.simulateTouch,
      allowTouchMove: node.swiper.allowTouchMove,
      swiperWidth: node.swiper.width };
  });
}

// Temporary #2715 investigation. Not a permanent Firefox coverage addition.
test('diagnostic baseline native Firefox Day View wheel and pointer capabilities @firefox', async ({ page }) => {
  const { swiper } = await openDay(page);
  const cap = await page.evaluate(capabilities);
  const setup = await initSwipeMonitor(swiper);
  const box = await swiper.boundingBox();
  if (!box) throw Error('missing swiper');
  const before = await swiper.evaluate(el => el.swiper.activeIndex);
  await page.mouse.move(box.x + box.width * 0.58, box.y + box.height * 0.45);
  await page.mouse.wheel(Math.ceil(box.width * 0.4), 0);
  await expect.poll(() => swiper.evaluate(el => el.swiper.activeIndex)).toBe(before + 1);
  const data = await page.evaluate(() => ({
    durations: window.__firefoxGestureDurations,
    events: window.__firefoxGestureEvents?.slice(-15),
  }));
  console.log('MOSAIC_FIREFOX_POINTER_BASELINE ' +
    JSON.stringify({ cap, setup, width: box.width, ...data }));
  // No static duration assertion here: this diagnostic distinguishes which
  // path ran before proposing an invariant that works on both engines.
});

test('diagnostic Firefox Day View wheel with forced fine pointer @firefox', async ({ page }) => {
  await page.addInitScript(() => {
    const match = window.matchMedia.bind(window);
    window.matchMedia = query => {
      const result = match(query);
      if (query === '(any-pointer: fine)') {
        Object.defineProperty(result, 'matches', { configurable: true, value: true });
      }
      return result;
    };
  });
  const { swiper } = await openDay(page);
  const cap = await page.evaluate(capabilities);
  const setup = await initSwipeMonitor(swiper);
  const box = await swiper.boundingBox();
  if (!box) throw Error('missing swiper');
  const first = await swiper.evaluate(el => el.swiper.activeIndex);
  await page.mouse.move(box.x + box.width * 0.58, box.y + box.height * 0.45);
  await page.mouse.wheel(Math.ceil(box.width * 0.4), 0);
  await expect.poll(() => swiper.evaluate(el => el.swiper.activeIndex)).toBe(first + 1);
  const durations = await page.evaluate(() => window.__firefoxGestureDurations || []);
  console.log('MOSAIC_FIREFOX_FORCED_FINE ' +
    JSON.stringify({ cap, setup, durations, first,
      after: await swiper.evaluate(el => el.swiper.activeIndex) }));
  expect(durations.some(ms => ms > 0 && ms <= 140),
    'forced-fine pointer should select the responsive <=140ms compositor settle').toBe(true);
  await page.mouse.wheel(Math.ceil(box.width * 0.4), 0);
  await expect.poll(() => swiper.evaluate(el => el.swiper.activeIndex)).toBe(first + 2);
});

test('diagnostic Firefox mouse swipe over native Day View task title @firefox', async ({ page }) => {
  const { dialog, swiper } = await openDay(page);
  const setup = await initSwipeMonitor(swiper);
  const target = swiper.locator('.swiper-slide-active')
    .getByRole('button', { name: 'Task 1.1', exact: true });
  const box = await target.boundingBox();
  if (!box) throw Error('missing Task 1.1');
  const x = box.x + box.width * 0.5;
  const y = box.y + Math.min(box.height * 0.5, 24);
  const start = await swiper.evaluate(el => ({
    index: el.swiper.activeIndex, translate: el.swiper.getTranslate(),
    noSwiping: el.swiper.params.noSwiping,
    focusableElements: el.swiper.params.focusableElements,
  }));
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let n = 1; n <= 10; n++) {
    await page.mouse.move(x - (240 * n) / 10, y);
  }
  const held = await swiper.evaluate(el => ({
    index: el.swiper.activeIndex, translate: el.swiper.getTranslate(),
    isTouched: el.swiper.touchEventsData.isTouched,
    isMoved: el.swiper.touchEventsData.isMoved,
  }));
  await page.mouse.up();
  const after = await swiper.evaluate(el => ({
    index: el.swiper.activeIndex, translate: el.swiper.getTranslate(),
    isTouched: el.swiper.touchEventsData.isTouched,
  }));
  const data = await page.evaluate(() => window.__firefoxGestureEvents?.slice(-30) || []);
  console.log('MOSAIC_FIREFOX_MOUSE_SWIPE ' +
    JSON.stringify({ cap: await page.evaluate(capabilities), setup,
      task: { x, y, width: box.width }, start, held, after, events: data }));
  await expect(dialog.locator('.swiper-slide-active'))
    .toContainText('Wednesday, September 16, 2026');
});
