import { expect, test } from '@playwright/test';

const BASE = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

test.use({ ignoreHTTPSErrors: true });

// INVESTIGATION ONLY: #2691. Never merge this spec into stable Preview.
// Reproduce actual consecutive wheel events, NOT a scripted scrollTop jump.
test('diagnostic natural nested Top Categories wheel exhaustion @firefox', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto(BASE + '/tests/e2e/widgets-scroll.html');
  const list = page.getByRole('list', { name: 'Categories by scheduled task count' });
  const outer = page.getByTestId('widgets-slide-scrollport');
  await expect(list.locator('li')).toHaveCount(15);

  await outer.evaluate(el => {
    const max = Math.max(0, el.scrollHeight - el.clientHeight);
    el.scrollTop = Math.min(155, max / 2);
  });
  const box = await list.boundingBox();
  const nav = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
  if (!box || !nav) throw Error('Missing nested categories list or bottom navigation');
  const x = box.x + box.width / 2;
  const y = Math.min(box.y + 48, nav.y - 30);
  expect(y).toBeGreaterThan(box.y + 5);
  const initial = await page.evaluate(() => {
    const inner = document.querySelector('[aria-label="Categories by scheduled task count"]');
    const outer = document.querySelector('[data-testid="widgets-slide-scrollport"]');
    if (!(inner instanceof HTMLElement) || !(outer instanceof HTMLElement)) throw Error('Missing scrollframes');
    const records = [];
    window.__mosaicWheelDiagnostic = records;
    for (const [host, element] of [['inner', inner], ['outer', outer]]) {
      element.addEventListener('wheel', event => records.push({
        host, target: event.target?.tagName, deltaY: event.deltaY,
        canceled: event.defaultPrevented, cancelable: event.cancelable,
      }), { capture: true, passive: true });
    }
    return {
      innerTop: inner.scrollTop, innerMax: inner.scrollHeight - inner.clientHeight,
      outerTop: outer.scrollTop, outerMax: outer.scrollHeight - outer.clientHeight,
    };
  });
  expect(initial.innerMax).toBeGreaterThan(30);
  expect(initial.outerMax - initial.outerTop).toBeGreaterThan(50);
  await page.mouse.move(x, y);
  const metrics = [];
  for (let step = 0; step < 24; step++) {
    const before = await page.evaluate(({ x, y }) => {
      const inner = document.querySelector('[aria-label="Categories by scheduled task count"]');
      const outer = document.querySelector('[data-testid="widgets-slide-scrollport"]');
      const target = document.elementFromPoint(x, y);
      return {
        innerTop: inner.scrollTop,
        innerMax: inner.scrollHeight - inner.clientHeight,
        outerTop: outer.scrollTop,
        withinInner: inner.contains(target),
      };
    }, { x, y });
    await page.mouse.wheel(0, 110);
    // Two paint frames allow asynchronous browser wheel scrolling to commit,
    // without allowing Gecko's ~1.5-second wheel transaction to expire.
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const after = await page.evaluate(() => {
      const inner = document.querySelector('[aria-label="Categories by scheduled task count"]');
      const outer = document.querySelector('[data-testid="widgets-slide-scrollport"]');
      return { innerTop: inner.scrollTop, outerTop: outer.scrollTop };
    });
    metrics.push({ step, before, after });
    if (after.outerTop > initial.outerTop + 5) break;
  }
  const events = await page.evaluate(() => window.__mosaicWheelDiagnostic || []);
  const last = metrics.at(-1)?.after ?? initial;
  const result = {
    initial, last, wheelCount: metrics.length,
    innerReachedEnd: metrics.some(s => s.after.innerTop >= s.before.innerMax - 1),
    outerAdvanced: last.outerTop > initial.outerTop + 5,
    samples: metrics, eventTail: events.slice(-18),
  };
  console.log('MOSAIC_2691_NATURAL_WHEEL_RESULT ' + JSON.stringify(result));
  expect(result.innerReachedEnd, 'Natural wheel stream must exhaust the nested list').toBe(true);
  expect(result.outerAdvanced, 'Natural uninterrupted wheel stream must hand off to outer Widgets').toBe(true);
});
