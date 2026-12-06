import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// These semantic browser geometry/scroll contracts do not depend on Android CDP.
// Run at the same compact viewport with each engine's native desktop context.
test.use({
  ignoreHTTPSErrors: true,
  isMobile: false,
  hasTouch: false,
  viewport: { width: 412, height: 915 },
});

// Regression: §24.17 (switch thumb remains inside its usable track).
test('settings switches keep the thumb bounded and move it from left to right @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);

  const off = page.getByRole('switch', { name: 'Switch off' });
  const on = page.getByRole('switch', { name: 'Switch on' });
  const offTrack = off.getByTestId('settings-switch-track');
  const offThumb = off.getByTestId('settings-switch-thumb');
  const onTrack = on.getByTestId('settings-switch-track');
  const onThumb = on.getByTestId('settings-switch-thumb');

  const [offTrackBox, offThumbBox, onTrackBox, onThumbBox] = await Promise.all([
    offTrack.boundingBox(),
    offThumb.boundingBox(),
    onTrack.boundingBox(),
    onThumb.boundingBox(),
  ]);
  if (!offTrackBox || !offThumbBox || !onTrackBox || !onThumbBox) {
    throw new Error('Missing settings switch bounds');
  }

  expect(offThumbBox.x).toBeGreaterThanOrEqual(offTrackBox.x);
  expect(offThumbBox.x + offThumbBox.width).toBeLessThanOrEqual(
    offTrackBox.x + offTrackBox.width
  );
  expect(onThumbBox.x).toBeGreaterThanOrEqual(onTrackBox.x);
  expect(onThumbBox.x + onThumbBox.width).toBeLessThanOrEqual(
    onTrackBox.x + onTrackBox.width
  );
  expect(offThumbBox.x).toBeLessThan(onThumbBox.x);
});
