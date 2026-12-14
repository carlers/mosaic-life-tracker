import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

test.use({
  ignoreHTTPSErrors: true,
  isMobile: false,
  hasTouch: false,
  viewport: { width: 1280, height: 840 },
});

// These existing keyboard/history/accessibility contracts were previously
// inherited from the interaction harness's Android-emulated file fixture.
// Run them in an explicit desktop browser context for meaningful Gecko coverage.

// Regression: §21 (Send preserves composer focus).
test('message send keeps composer focus without an intermediate blur @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);

  const composer = page.getByRole('textbox', { name: 'Message' });
  await composer.fill('keep keyboard open');
  await composer.focus();
  await page.getByRole('button', { name: 'Send' }).click();

  await expect(composer).toBeFocused();
  await expect(page.getByTestId('composer-blur-count')).toHaveText('0');
});




// Regression: §2/§7 (Home search state survives nested Day View history).
test('home task search survives result-sheet Back with state preserved @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);

  const harness = page.getByTestId('home-search-harness');
  await harness.scrollIntoViewIfNeeded();
  await harness.getByRole('button', { name: 'Search tasks' }).click();

  const input = harness.getByRole('searchbox', { name: 'Search tasks and diary' });
  await input.fill('Task 1');
  await harness.getByRole('button', { name: 'Category 1' }).click();
  await harness.getByRole('button', { name: 'Today' }).click();

  const result = harness.getByRole('button', { name: 'Open task Task 1.1 on Tue, Sep 15, 2026' });
  await expect(result).toBeVisible();
  await result.click();

  const dialog = page.getByRole('dialog', { name: 'Search result day' });
  await expect(dialog).toBeVisible();
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(input).toHaveValue('Task 1');
  await expect(
    harness.getByRole('button', { name: 'Category 1' })
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    harness.getByRole('button', { name: 'Today' })
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(result).toBeVisible();
});



test('ArrowLeft and ArrowRight navigate the calendar but preserve text caret keys @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);

  const title = page.getByTestId('calendar-title');
  const keyboardTarget = page.getByTestId('keyboard-target');
  const input = page.getByRole('textbox', { name: 'Editable arrow target' });

  const initialTitle = await title.textContent();
  await keyboardTarget.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => title.textContent()).not.toBe(initialTitle);

  const navigatedTitle = await title.textContent();
  await input.focus();
  await input.evaluate((element) => {
    element.setSelectionRange(1, 1);
  });
  await page.keyboard.press('ArrowRight');

  await expect(title).toHaveText(navigatedTitle ?? '');
  const caret = await input.evaluate((element) => element.selectionStart);
  expect(caret).toBe(2);
});

test('interaction harness reflows without horizontal page overflow at 320 CSS px @firefox', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(1);
});

test('interaction harness has no detectable non-visual WCAG A/AA axe violations @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .disableRules(['color-contrast'])
    .analyze();

  expect(results.violations).toEqual([]);
});


// #956: keyboard-driven month changes must never scroll the Embla viewport
// through Element.scrollIntoView while focus moves to an incoming period.
test('Calendar keyboard period changes snap to a full-width slide @firefox', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-09-15T12:00:00Z'));
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy&calendarPath=1`);
  const host = page.getByTestId('real-calendar-cold-probe');
  const start = host.locator('[data-calendar-slide-index="30"] button[data-calendar-day="2026-09-15"]');
  await expect(start).toHaveCount(1);
  await start.evaluate(node => node.focus({ preventScroll: true }));

  // The fixture may have a stable inset from its scroll-gutter and
  // surrounding layout. Compare incoming slides to the initially settled
  // period, rather than assuming the viewport and slide share pixel-zero.
  const snapOffset = async (index) => host.evaluate((root, selected) => {
    const viewport = root.querySelector('[data-route-swipe-horizontal-owner]');
    const slide = root.querySelector(`[data-calendar-slide-index="${selected}"]`);
    if (!(viewport instanceof HTMLElement) || !(slide instanceof HTMLElement)) return 10000;
    return slide.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
  }, index);
  const initialOffset = await snapOffset(30);
  expect(Math.abs(initialOffset)).toBeLessThan(20);

  // Exercise successive keyboard changes while the carousel is animating.
  for (const [key, index, date] of [
    ['PageDown', 31, '2026-10-15'],
    ['PageDown', 32, '2026-11-15'],
    ['PageUp', 31, '2026-10-15'],
    ['PageUp', 30, '2026-09-15'],
  ]) {
    await page.keyboard.press(key);
    await expect(host.locator(`[data-calendar-slide-index="${index}"] button[data-calendar-day="${date}"]`))
      .toBeFocused();
    await expect.poll(async () => Math.abs((await snapOffset(index)) - initialOffset),
      { timeout: 3500, intervals: [70, 100, 130, 170, 250] }).toBeLessThan(2);
  }
});


