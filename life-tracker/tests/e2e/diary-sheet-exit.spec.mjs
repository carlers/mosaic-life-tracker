import { test, expect } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

test.use({ ignoreHTTPSErrors: true, hasTouch: true, isMobile: true, viewport: { width: 412, height: 915 } });



test('Diary typing keeps the actual caret reachable in the keyboard-sized writing viewport', async ({ page }) => {
  await page.addInitScript(() => {
    const visual = Object.assign(new EventTarget(), { height: 440, offsetTop: 8, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: visual });
    window.__diaryVisualViewportFixture = visual;
  });
  await page.goto(BASE_URL + '/tests/e2e/interaction-contract.html?diaryKeyboardProbe=1');
  const editor = page.getByRole('textbox', { name: 'Diary text' });
  const dialog = page.getByRole('dialog');
  const pageScroll = page.getByTestId('diary-writing-page');
  await expect(editor).toBeVisible();
  await expect(dialog).toHaveCSS('height', '440px');

  const longText = Array.from({ length: 55 }, (_, i) =>
    'Paragraph ' + i + ': a line of diary content that wraps naturally in a narrow mobile editor.'
  ).join('\n\n');
  await editor.fill(longText);
  await expect.poll(() => pageScroll.evaluate(el => el.scrollTop)).toBeGreaterThan(100);
  const atEnd = await pageScroll.evaluate(el => el.scrollTop);

  // Native textarea selection can move without another content change.
  await editor.press('Control+Home');
  await expect.poll(() => editor.evaluate(el => el.selectionStart)).toBe(0);
  await expect.poll(() => pageScroll.evaluate(el => el.scrollTop)).toBeLessThan(atEnd - 80);

  await editor.press('Control+End');
  await expect.poll(() => editor.evaluate(el => el.selectionStart)).toBe(longText.length);
  await expect.poll(() => pageScroll.evaluate(el => el.scrollTop)).toBeGreaterThan(100);

  await page.evaluate(() => {
    window.__diaryVisualViewportFixture.height = 320;
    window.__diaryVisualViewportFixture.offsetTop = 16;
    window.__diaryVisualViewportFixture.dispatchEvent(new Event('resize'));
  });
  await expect(dialog).toHaveCSS('height', '320px');
  await expect(dialog).toHaveCSS('top', '16px');
  await expect(editor).toHaveValue(longText);
  await page.evaluate(() => {
    window.__diaryVisualViewportFixture.height = 760;
    window.__diaryVisualViewportFixture.offsetTop = 0;
    window.__diaryVisualViewportFixture.dispatchEvent(new Event('resize'));
  });
  await expect(dialog).toHaveCSS('height', '760px');
});




test('Mobile Diary Back presents Discard/Save; dismissing the prompt cancels and leaves Back armed', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?diaryMobileExitProbe=1`);
  const editor = page.getByRole('textbox', { name: 'Diary text' });
  await expect(editor).toBeVisible();
  await editor.fill('Long mobile draft that must survive canceling the prompt');
  await page.evaluate(() => window.history.back());
  await expect(page.getByText('Save changes?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Discard' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0);

  // The nested sheet's backdrop (not the parent's) is the Cancel gesture.
  await page.getByTestId('bottom-sheet-backdrop').last().click({ position: { x: 6, y: 6 } });
  await expect(page.getByText('Save changes?')).toHaveCount(0);
  await expect(editor).toHaveValue('Long mobile draft that must survive canceling the prompt');
  await expect(page.getByTestId('diary-mobile-saves')).toHaveText('0');
  await expect(page.getByTestId('diary-mobile-closes')).toHaveText('0');

  // A second real browser Back must still be consumed by the underlying Diary.
  await page.evaluate(() => window.history.back());
  await expect(page.getByRole('button', { name: 'Save' })).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByTestId('diary-mobile-saves')).toHaveText('1');
  await expect(page.getByTestId('diary-mobile-closes')).toHaveText('1');
  await expect(editor).toHaveCount(0);

  await page.getByTestId('diary-mobile-reopen').click();
  await expect(editor).toBeVisible();
  await editor.fill('Discard this instead');
  await page.evaluate(() => window.history.back());
  await expect(page.getByRole('button', { name: 'Discard' })).toBeVisible();
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByTestId('diary-mobile-closes')).toHaveText('2');
  await expect(page.getByTestId('diary-mobile-saves')).toHaveText('1');
});


test.describe('Diary editor width within the sheet', () => {
  test.use({ isMobile: false, hasTouch: false, viewport: { width: 1440, height: 900 } });

  test('Typing in a long desktop Diary entry preserves its manually chosen scroll position @firefox', async ({ page }) => {
    await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?diaryWidthProbe=1`);
    const editor = page.getByRole('textbox', { name: 'Diary text' });
    const writingPage = page.getByTestId('diary-writing-page');
    const longText = Array.from({ length: 60 }, (_, i) =>
      `Paragraph ${i}: a detailed diary note that wraps across the width of the desktop editor.`
    ).join('\n\n');
    await editor.fill(longText);
    await expect.poll(() => writingPage.evaluate(el => el.scrollHeight - el.clientHeight))
      .toBeGreaterThan(800);

    const middle = longText.indexOf('Paragraph 30') + 'Paragraph 30'.length;
    await editor.evaluate((input, index) => {
      input.focus({ preventScroll: true });
      input.setSelectionRange(index, index);
    }, middle);
    await writingPage.evaluate(el => {
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
    });
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const before = await writingPage.evaluate(el => el.scrollTop);

    await page.keyboard.insertText('X');
    await expect(editor).toHaveValue(longText.slice(0, middle) + 'X' + longText.slice(middle));
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(Math.abs((await writingPage.evaluate(el => el.scrollTop)) - before))
      .toBeLessThanOrEqual(2);

    await page.keyboard.press('Backspace');
    await expect(editor).toHaveValue(longText);
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))));
    expect(Math.abs((await writingPage.evaluate(el => el.scrollTop)) - before))
      .toBeLessThanOrEqual(2);

    await writingPage.evaluate(el => { el.scrollTop += 100; });
    expect(await writingPage.evaluate(el => el.scrollTop)).toBeGreaterThan(before + 70);
  });

  test('Fill sheet expands the real textbox and preserves global BottomSheet width @firefox', async ({ page }) => {
    await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?diaryWidthProbe=1`);
    const sheet = page.getByRole('dialog');
    const textbox = page.getByRole('textbox', { name: 'Diary text' });
    await expect(textbox).toBeVisible();
    await expect(page.getByTestId('diary-width-probe-error')).toHaveCount(0);
    const width = (locator) => locator.evaluate((node) => node.getBoundingClientRect().width);
    await expect.poll(() => width(sheet)).toBeGreaterThan(1400);
    const initialSheetWidth = await width(sheet);
    const focusedEditorWidth = await width(textbox);
    expect(focusedEditorWidth).toBeLessThan(760);

    await page.getByTestId('diary-width-fill').evaluate((element) => element.click());
    await expect(page.getByTestId('diary-width-value')).toHaveText('full');
    await expect(page.getByTestId('diary-entry-sheet')).toHaveAttribute('data-diary-wide', '');
    await expect.poll(() => width(textbox)).toBeGreaterThan(initialSheetWidth - 34);
    expect(Math.abs((await width(sheet)) - initialSheetWidth)).toBeLessThan(2);

    await page.getByTestId('diary-sheet-compact').evaluate((element) => element.click());
    await expect.poll(() => width(sheet)).toBeLessThan(550);
    const compactSheetWidth = await width(sheet);
    await expect.poll(() => width(textbox)).toBeGreaterThan(compactSheetWidth - 34);
    expect(await width(textbox)).toBeLessThan(compactSheetWidth);

    await page.getByTestId('diary-width-focus').evaluate((element) => element.click());
    await expect(page.getByTestId('diary-width-value')).toHaveText('focused');
    await expect.poll(() => width(textbox)).toBeLessThan(compactSheetWidth - 50);
    expect(Math.abs((await width(sheet)) - compactSheetWidth)).toBeLessThan(2);

    await page.getByTestId('diary-sheet-full').evaluate((element) => element.click());
    await expect.poll(() => width(sheet)).toBeGreaterThan(1400);
    await expect.poll(() => width(textbox)).toBeLessThan(760);
  });
});
