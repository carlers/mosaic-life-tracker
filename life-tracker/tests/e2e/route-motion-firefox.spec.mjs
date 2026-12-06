import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Native desktop browser route, viewport and focus geometry; no CDP touch.
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false, viewport: { width: 412, height: 915 } });

// Regression: #471 chat shell must never reflow during the route slide.
test('chat entering and leaving keeps the outgoing viewport geometry stable @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?chatMotion=1`);
  await expect(page.getByTestId('open-chat-motion')).toBeVisible();

  async function sample(buttonId, exitingId) {
    return page.evaluate(async ({ buttonId, exitingId }) => {
      const outgoing = document.querySelector(`[data-testid="${exitingId}"]`);
      const button = document.querySelector(`[data-testid="${buttonId}"]`);
      if (!(outgoing instanceof HTMLElement) || !(button instanceof HTMLButtonElement)) {
        throw new Error('Missing chat viewport test surface');
      }
      const before = outgoing.getBoundingClientRect();
      button.click();
      const measurements = [];
      for (let i = 0; i < 8; i += 1) {
        await new Promise(requestAnimationFrame);
        if (!outgoing.isConnected) break;
        const rect = outgoing.getBoundingClientRect();
        measurements.push({
          height: rect.height, top: rect.top, left: rect.left,
          exiting: outgoing.closest('[data-viewport-mode]')?.getAttribute('aria-hidden'),
        });
      }
      return { height: before.height, top: before.top, left: before.left, measurements };
    }, { buttonId, exitingId });
  }

  const opening = await sample('open-chat-motion', 'motion-messages-screen');
  expect(opening.measurements.length).toBeGreaterThan(2);
  for (const rect of opening.measurements) {
    expect(Math.abs(rect.height - opening.height)).toBeLessThan(2);
    expect(Math.abs(rect.top - opening.top)).toBeLessThan(2);
    expect(rect.exiting).toBe('true');
  }
  // Entering chat moves its outgoing standard page gently LEFT.
  expect(opening.measurements.some((rect) => rect.left < opening.left - 2)).toBe(true);
  const chat = page.getByTestId('motion-chat-screen');
  await expect(chat).toBeVisible();
  await expect(page.getByTestId('motion-chat-dock')).toBeVisible();
  await expect(page.getByTestId('route-viewport-panel')).toHaveCount(1);

  const closing = await sample('close-chat-motion', 'motion-chat-screen');
  expect(closing.measurements.length).toBeGreaterThan(2);
  for (const rect of closing.measurements) {
    expect(Math.abs(rect.height - closing.height)).toBeLessThan(2);
    expect(Math.abs(rect.top - closing.top)).toBeLessThan(2);
    expect(rect.exiting).toBe('true');
  }
  // Back from chat must move the OLD chat RIGHT, not treat it as a standard page.
  expect(closing.measurements.some((rect) => rect.left > closing.left + 2)).toBe(true);
  await expect(page.getByTestId('motion-messages-screen')).toBeVisible();
});

// Regression: centered content widths must clip outgoing route paint, not
// introduce a nested vertical scroll container or clip overlays vertically.
for (const width of ['comfortable', 'wide']) {
  test(`centered ${width} route animation never paints into side gutters @firefox`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?centeredRouteMotion=${width}`);
    const frame = page.getByTestId('primary-route-width-frame');
    const rect = await frame.boundingBox();
    if (!rect) throw new Error('Missing centered route frame');
    expect(rect.x).toBeGreaterThan(50);
    expect(rect.x + rect.width).toBeLessThan(1390);

    const geometry = await frame.evaluate(element => ({
      horizontalClip: getComputedStyle(element).overflowX,
      verticalOverflow: getComputedStyle(element).overflowY,
      scrollOwner: getComputedStyle(document.querySelector('[data-mosaic-main-scroll]')).overflowY,
    }));
    expect(geometry).toEqual({
      horizontalClip: 'clip',
      verticalOverflow: 'visible',
      scrollOwner: 'auto',
    });

    const leftGutter = { x: Math.floor(rect.x - 42), y: 110, width: 20, height: 20 };
    const rightGutter = { x: Math.floor(rect.x + rect.width + 22), y: 110, width: 20, height: 20 };
    const leftBefore = await page.screenshot({ clip: leftGutter });
    const rightBefore = await page.screenshot({ clip: rightGutter });

    await page.getByTestId('centered-route-switch').click();
    await page.waitForTimeout(55);
    expect((await page.screenshot({ clip: leftGutter })).equals(leftBefore)).toBe(true);
    await expect(page.getByRole('button', { name: 'Return to Explore' })).toBeVisible();
    await expect(page.getByTestId('centered-route-switch')).toHaveCount(1);

    await page.getByRole('button', { name: 'Return to Explore' }).click();
    await page.waitForTimeout(55);
    expect((await page.screenshot({ clip: rightGutter })).equals(rightBefore)).toBe(true);
    await expect(page.getByRole('button', { name: 'Go to Me' })).toBeVisible();
    await expect(page.getByTestId('centered-route-switch')).toHaveCount(1);
  });
}
