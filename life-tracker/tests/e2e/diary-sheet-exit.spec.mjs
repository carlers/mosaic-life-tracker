import { test, expect } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

test.use({ ignoreHTTPSErrors: true, hasTouch: true, isMobile: true, viewport: { width: 412, height: 915 } });

test('Nested action exit restores parent without a second late scale animation', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?nestedSheetProbe=1&nestedBlur=1`);
  await page.getByTestId('nested-parent-open').click();

  const parent = page.locator('[role="dialog"]').filter({
    has: page.getByTestId('nested-parent-content'),
  });
  const child = page.locator('[role="dialog"]').filter({
    has: page.getByTestId('nested-detail-content'),
  });
  await expect(parent).toBeVisible();
  const width = () => parent.evaluate(element => element.getBoundingClientRect().width);
  await expect.poll(width).toBeGreaterThan(410);
  const fullWidth = await width();

  // The upper sheet still gives the background visible depth while open.
  await page.getByTestId('nested-detail-open').click();
  await expect(child).toBeVisible();
  await expect.poll(width).toBeLessThan(fullWidth - 3);

  await page.getByTestId('nested-detail-close').click();
  // Closing still owns the inert stack and prevents premature interaction.
  await expect(parent).toHaveAttribute('inert');
  await expect(child).toHaveCount(0);

  // Previously the parent began its 320ms scale-back only *after* the child
  // disappeared. It must now be fully restored when the exit is finished.
  const samples = await parent.evaluate(async element => {
    const values = [];
    for (let i = 0; i < 5; i += 1) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      values.push(element.getBoundingClientRect().width);
    }
    return values;
  });
  expect(Math.min(...samples)).toBeGreaterThan(fullWidth - 1.5);
  expect(Math.max(...samples) - Math.min(...samples)).toBeLessThan(1.25);
  await expect(parent).not.toHaveAttribute('inert');

  // Reopen and dismiss via Escape; modal ownership must not get stuck.
  await page.getByTestId('nested-detail-open').click();
  await expect(child).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(child).toHaveCount(0);
  await expect(parent).not.toHaveAttribute('inert');
  await page.getByTestId('nested-parent-close').click();
  await expect(parent).toHaveCount(0);
});

test('Memo opens without remounting background Day View category and task rows', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);
  await page.getByTestId('open-day-view-sheet').click();

  const dayView = page.locator('[role="dialog"]').filter({ has: page.getByTestId('day-swiper') });
  const slide = dayView.locator('[data-testid="day-slide"][data-date-str="2026-09-15"]').first();
  const category = slide.locator('[data-task-category-id="cat_0"]');
  const task = slide.locator('[data-task-dnd-registered="true"]').first();
  await expect(category).toBeVisible();
  await expect(task).toHaveCount(1);

  // Preserve the actual visual row elements across the background-lock
  // transition. Previously this replaced Reorder.Group with fragments,
  // and registered task-row wrappers with plain rows on every Memo open.
  await page.evaluate(() => {
    const slide = document.querySelector('[role="dialog"] [data-testid="day-swiper"] [data-testid="day-slide"][data-date-str="2026-09-15"]');
    const category = slide?.querySelector('[data-task-category-id="cat_0"]');
    const task = slide?.querySelector('[data-task-dnd-registered="true"]');
    if (!category || !task) throw new Error('Expected mounted category and task row');
    (window).__memoBackgroundRows = { category, task };
  });

  // Keyboard activation avoids the intentional touch single/double-tap
  // disambiguation delay, while invoking the real Memo callback.
  const openMemo = slide.getByRole('button', { name: 'Open memo' }).first();
  await openMemo.focus();
  await page.keyboard.press('Enter');
  const memo = page.getByRole('dialog').filter({
    has: page.getByRole('button', { name: 'Edit memo' }),
  });
  await expect(memo).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const saved = (window).__memoBackgroundRows;
    return Boolean(saved?.category?.isConnected && saved?.task?.isConnected);
  })).toBe(true);
  expect(await page.evaluate(() => {
    const saved = (window).__memoBackgroundRows;
    const slide = document.querySelector('[role="dialog"] [data-testid="day-swiper"] [data-testid="day-slide"][data-date-str="2026-09-15"]');
    return slide?.querySelector('[data-task-category-id="cat_0"]') === saved?.category &&
      slide?.querySelector('[data-task-dnd-registered="true"]') === saved?.task;
  })).toBe(true);
  await expect(category).toBeVisible();
  // Day View stays inert and inaccessible under the Memo.
  await expect(dayView).toHaveAttribute('inert');
  await page.keyboard.press('Escape');
  await expect(memo).toHaveCount(0);
  await expect(category).toBeVisible();
  expect(await page.evaluate(() => {
    const saved = (window).__memoBackgroundRows;
    return Boolean(saved?.category?.isConnected && saved?.task?.isConnected);
  })).toBe(true);
});

test('Nested Memo entrance does not move Day View task and category rows', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);
  await page.getByTestId('open-day-view-sheet').click();
  const dayView = page.locator('[role="dialog"]').filter({ has: page.getByTestId('day-swiper') });
  const slide = dayView.locator('[data-testid="day-slide"][data-date-str="2026-09-15"]').first();
  const memoTrigger = slide.getByRole('button', { name: 'Open memo' }).first();
  await expect(memoTrigger).toBeVisible();
  // Wait for the original Day View entrance to settle; only nested motion
  // should be sampled, not the unrelated first-open slide animation.
  await page.waitForTimeout(450);
  await memoTrigger.focus();

  await page.evaluate(() => {
    const dayView = document.querySelector('[role="dialog"] [data-testid="day-swiper"]');
    const slide = dayView?.querySelector('[data-testid="day-slide"][data-date-str="2026-09-15"]');
    const category = slide?.querySelector('[data-task-category-id="cat_0"]');
    const task = slide?.querySelector('[data-task-dnd-registered="true"]')?.parentElement;
    if (!category || !task) throw new Error('Nested-sheet row geometry probe is missing a row');
    const rect = (element) => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    };
    window.__memoRowFrames = [];
    window.__memoFrameCaptureDone = false;
    let frames = 0;
    function sample() {
      window.__memoRowFrames.push({ category: rect(category), task: rect(task) });
      if (++frames < 36) requestAnimationFrame(sample);
      else window.__memoFrameCaptureDone = true;
    }
    sample();
  });

  await page.keyboard.press('Enter');
  const memo = page.getByRole('dialog').filter({
    has: page.getByRole('button', { name: 'Edit memo' }),
  });
  await expect(memo).toBeVisible();
  await expect(dayView).toHaveAttribute('inert');
  await page.waitForFunction(() => window.__memoFrameCaptureDone);
  const frames = await page.evaluate(() => window.__memoRowFrames);
  expect(frames.length).toBe(36);
  // Motion layout projection used to misinterpret the ancestor's animated
  // scale as task/category movement, causing visible jitter beneath Memo.
  // With the parent geometry fixed, both rows remain stationary.
  for (const kind of ['category', 'task']) {
    for (const axis of ['x', 'y', 'width', 'height']) {
      const values = frames.map(frame => frame[kind][axis]);
      expect(Math.max(...values) - Math.min(...values),
        `${kind} ${axis} moved during nested Memo animation`).toBeLessThan(1.5);
    }
  }
  await page.keyboard.press('Escape');
  await expect(memo).toHaveCount(0);
  await expect(dayView).not.toHaveAttribute('inert');
});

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

test('Diary preserves its portal through an animated close and releases on completion', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?diaryExitProbe=1`);
  const open = page.getByTestId('diary-exit-open');
  const dialog = page.locator('[role="dialog"][aria-label="Diary"], [role="dialog"][aria-labelledby]');
  const exits = page.getByTestId('diary-exit-count');

  await open.click();
  await expect(page.getByTestId('diary-entry-sheet')).toBeVisible();
  await page.getByRole('button', { name: 'Reply', exact: true }).click();
  const nestedReply = page.getByText('Reply privately about the diary from 2026-09-15.');
  await expect(nestedReply).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nestedReply).toHaveCount(0);
  await expect(page.getByTestId('diary-entry-sheet')).toBeVisible();
  await expect(exits).toHaveText('0');

  await page.getByRole('button', { name: 'Close diary' }).click();
  // Closing sheets are inert, but their portals remain until Framer exits.
  await expect(page.getByTestId('diary-entry-sheet')).toHaveCount(1);
  await expect(exits).toHaveText('1');
  await expect(page.getByTestId('diary-entry-sheet')).toHaveCount(0);

  await open.click();
  await expect(page.getByTestId('diary-entry-sheet')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(exits).toHaveText('2');
  await expect(page.getByTestId('diary-entry-sheet')).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
});


for (const mode of ['todo', 'diary']) {
  test(`Inline ${mode} scroll reaches final task after diary content grows`, async ({ page }) => {
    await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?inlineDayOverflowProbe=${mode}`);
    const region = page.getByTestId('todo-scroll-region');
    const task = page.getByText('Final task below diary', { exact: true });
    await expect(task).toHaveCount(1);

    // Simulate an expanded entry arriving after the first Swiper measurement.
    await page.evaluate(() => {
      const slide = document.querySelector(
        '[data-testid="day-swiper"] .swiper-slide-active [data-testid="day-slide"]'
      );
      if (!(slide instanceof HTMLElement)) throw Error('Active inline Day View was not mounted');
      const diary = document.createElement('div');
      diary.setAttribute('data-testid', 'expanded-diary-fixture');
      diary.style.whiteSpace = 'pre-wrap';
      diary.style.overflowWrap = 'anywhere';
      diary.style.lineHeight = '24px';
      diary.textContent = ('An expanded diary paragraph with natural wrapping and a line break.\\n').repeat(90);
      slide.prepend(diary);
    });

    // A fixed/stale Swiper wrapper height clips the last task despite the
    // page's own overflow-y:auto. The active slide must resize its wrapper.
    await expect.poll(() => region.evaluate(el => el.scrollHeight - el.clientHeight))
      .toBeGreaterThan(1200);

    const box = await region.boundingBox();
    if (!box) throw Error('Missing Todo/Diary page scroll region');
    await page.mouse.move(box.x + box.width / 2, box.y + Math.min(90, box.height / 2));
    for (let i = 0; i < 8; i += 1) await page.mouse.wheel(0, 550);

    await expect.poll(() => region.evaluate(el =>
      el.scrollHeight - el.clientHeight - el.scrollTop
    )).toBeLessThanOrEqual(2);
    const taskBottom = await task.evaluate(el => el.getBoundingClientRect().bottom);
    const regionBottom = await region.evaluate(el => el.getBoundingClientRect().bottom);
    expect(taskBottom, 'The last task must not be clipped below the page scroller')
      .toBeLessThanOrEqual(regionBottom + 2);
  });
}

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
