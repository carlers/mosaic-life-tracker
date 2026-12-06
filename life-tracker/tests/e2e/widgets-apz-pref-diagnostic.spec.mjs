import { expect, firefox, test } from '@playwright/test';

const BASE = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';
const VIEWPORT = { width: 1000, height: 800 };

// The isolated HTTPS browser fixture uses a local self-signed certificate.
test.use({ ignoreHTTPSErrors: true });

// Diagnostic only (#2691): compare a real Mosaic nested scrollport with a
// deliberately plain, non-Swiper page under default and shortened Gecko wheel
// transactions. Do not merge this file into the stable Firefox Preview.
const SIMPLE_PAGE = `<!doctype html><html><head><style>
html,body{margin:0;padding:0}#outer{position:absolute;left:180px;top:80px;
width:480px;height:360px;overflow-y:auto;overscroll-behavior-y:auto;
border:1px solid gray}#top{height:100px}#inner{height:150px;
overflow-y:auto;overscroll-behavior-y:auto;border:1px solid gray}
.item{height:38px}#bottom{height:800px}
</style></head><body>
<div id="outer"><div id="top"></div><div id="inner" role="list">
<div class="item" role="listitem">Row 1</div><div class="item" role="listitem">Row 2</div><div class="item" role="listitem">Row 3</div><div class="item" role="listitem">Row 4</div><div class="item" role="listitem">Row 5</div><div class="item" role="listitem">Row 6</div><div class="item" role="listitem">Row 7</div><div class="item" role="listitem">Row 8</div><div class="item" role="listitem">Row 9</div><div class="item" role="listitem">Row 10</div><div class="item" role="listitem">Row 11</div><div class="item" role="listitem">Row 12</div><div class="item" role="listitem">Row 13</div><div class="item" role="listitem">Row 14</div><div class="item" role="listitem">Row 15</div>
</div><div id="bottom"></div></div></body></html>`;

async function attachTrace(page, selectors) {
  return page.evaluate(({ innerSelector, outerSelector }) => {
    const inner = document.querySelector(innerSelector);
    const outer = document.querySelector(outerSelector);
    if (!(inner instanceof HTMLElement) || !(outer instanceof HTMLElement)) {
      throw new Error('Missing inner/outer native scrollframes');
    }
    const trace = { wheels: [], scrolls: [] };
    window.__wheel2691trace = trace;
    for (const [name, el] of [['inner', inner], ['outer', outer]]) {
      el.addEventListener('wheel', ev => {
        if (trace.wheels.length < 72) trace.wheels.push({
          host: name, t: Math.round(performance.now()),
          target: ev.target?.nodeName, delta: ev.deltaY,
          prevented: ev.defaultPrevented, cancelable: ev.cancelable,
        });
      }, { capture: true, passive: true });
      el.addEventListener('scroll', () => {
        if (trace.scrolls.length < 72) trace.scrolls.push({
          host: name, t: Math.round(performance.now()),
          inner: inner.scrollTop, outer: outer.scrollTop,
        });
      }, { passive: true });
    }
    return true;
  }, { innerSelector: selectors.inner, outerSelector: selectors.outer });
}

async function captureNaturalWheel(page, variant, selectors) {
  await page.setViewportSize(VIEWPORT);
  if (variant === 'mosaic') {
    await page.goto(BASE + '/tests/e2e/widgets-scroll.html');
    await expect(page.getByRole('list', { name: 'Categories by scheduled task count' })
      .locator('li')).toHaveCount(15);
  } else {
    await page.setContent(SIMPLE_PAGE);
    await expect(page.locator('#inner [role="listitem"]')).toHaveCount(15);
  }

  const inner = page.locator(selectors.inner);
  const outer = page.locator(selectors.outer);
  await outer.evaluate((el, name) => {
    if (name === 'mosaic') {
      const max = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTop = Math.min(155, max / 2);
    } else {
      el.scrollTop = 65;
    }
  }, variant);
  await attachTrace(page, selectors);
  const box = await inner.boundingBox();
  if (!box) throw new Error('Missing nested list geometry');
  const nav = variant === 'mosaic'
    ? await page.getByRole('navigation', { name: 'Main' }).boundingBox()
    : null;
  const x = box.x + box.width / 2;
  const y = nav ? Math.min(box.y + 48, nav.y - 30) : box.y + 48;
  const start = await page.evaluate(({ innerSelector, outerSelector, x, y }) => {
    const inner = document.querySelector(innerSelector);
    const outer = document.querySelector(outerSelector);
    const target = document.elementFromPoint(x, y);
    return {
      inner: inner.scrollTop,
      innerMax: inner.scrollHeight - inner.clientHeight,
      outer: outer.scrollTop,
      outerMax: outer.scrollHeight - outer.clientHeight,
      hitInside: inner.contains(target),
      overflowInner: getComputedStyle(inner).overflowY,
      overscrollInner: getComputedStyle(inner).overscrollBehaviorY,
      overflowOuter: getComputedStyle(outer).overflowY,
      overscrollOuter: getComputedStyle(outer).overscrollBehaviorY,
    };
  }, { ...selectors, innerSelector: selectors.inner, outerSelector: selectors.outer, x, y });
  expect(start.hitInside, 'Physical wheel must target inside nested scrollable area').toBe(true);
  expect(start.innerMax).toBeGreaterThan(100);
  expect(start.outerMax - start.outer).toBeGreaterThan(50);
  expect(start.overscrollInner).toBe('auto');
  await page.mouse.move(x, y);
  const samples = [];
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel(0, 110);
    await page.evaluate(() => new Promise(done =>
      requestAnimationFrame(() => requestAnimationFrame(done))));
    const s = await page.evaluate(({ innerSelector, outerSelector, x, y }) => {
      const inner = document.querySelector(innerSelector);
      const outer = document.querySelector(outerSelector);
      return {
        inner: inner.scrollTop, outer: outer.scrollTop,
        hitInside: inner.contains(document.elementFromPoint(x, y)),
      };
    }, { innerSelector: selectors.inner, outerSelector: selectors.outer, x, y });
    samples.push(s);
    if (s.outer > start.outer + 5) break;
  }
  const trace = await page.evaluate(() => window.__wheel2691trace);
  return {
    variant, start, samples,
    reachedInnerEnd: samples.some(s => s.inner >= start.innerMax - 1),
    firstOuterWheel: samples.findIndex(s => s.outer > start.outer + 5) + 1,
    wheelCount: samples.length, eventCount: trace.wheels.filter(w => w.host === 'outer').length,
    wheelTail: trace.wheels.slice(-6), scrollTail: trace.scrolls.slice(-6),
  };
}

test('Gecko APZ pref and plain-document differential — diagnostic only @firefox',
  async ({ page, browserName }) => {
    expect(browserName).toBe('firefox');
    const mosaic = {
      inner: '[aria-label="Categories by scheduled task count"]',
      outer: '[data-testid="widgets-slide-scrollport"]',
    };
    const plain = { inner: '#inner', outer: '#outer' };
    const defaultMosaic = await captureNaturalWheel(page, 'mosaic', mosaic);
    const defaultPlain = await captureNaturalWheel(page, 'plain', plain);

    // Research-only Gecko launch preference. Never modify the shipped user's
    // Firefox configuration or weaken the existing production assertions.
    const shortBrowser = await firefox.launch({
      firefoxUserPrefs: { 'mousewheel.transaction.timeout': 0 },
    });
    let shortMosaic;
    let shortPlain;
    try {
      const context = await shortBrowser.newContext({
        viewport: VIEWPORT, ignoreHTTPSErrors: true,
      });
      const secondPage = await context.newPage();
      shortMosaic = await captureNaturalWheel(secondPage, 'mosaic', mosaic);
      shortPlain = await captureNaturalWheel(secondPage, 'plain', plain);
      await context.close();
    } finally {
      await shortBrowser.close();
    }

    const result = {
      experiments: {
        defaultMosaic, defaultPlain, zeroTransactionMosaic: shortMosaic,
        zeroTransactionPlain: shortPlain,
      },
      conclusion: {
        defaultMosaicPrompt: defaultMosaic.firstOuterWheel > 0 &&
          defaultMosaic.firstOuterWheel <= 6,
        defaultPlainPrompt: defaultPlain.firstOuterWheel > 0 &&
          defaultPlain.firstOuterWheel <= 7,
        zeroTransactionMosaicPrompt: shortMosaic.firstOuterWheel > 0 &&
          shortMosaic.firstOuterWheel <= 6,
        zeroTransactionPlainPrompt: shortPlain.firstOuterWheel > 0 &&
          shortPlain.firstOuterWheel <= 7,
      },
    };
    console.log('MOSAIC_2691_APZ_PREF_DIFFERENTIAL ' + JSON.stringify(result));
    for (const item of Object.values(result.experiments)) {
      expect(item.reachedInnerEnd, 'Wheel must naturally exhaust each nested list').toBe(true);
      expect(item.eventCount, 'Wheel target must bubble through parent scrollport')
        .toBeGreaterThan(3);
    }
    // The result is observational: failure to hand off remains visibly logged,
    // not reclassified as compatible browser behavior or permanent coverage.
  });
