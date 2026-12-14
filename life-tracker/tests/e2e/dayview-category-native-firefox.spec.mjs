import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Native Firefox desktop at a compact viewport; original browser-only behaviors.
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false, viewport: { width: 412, height: 915 } });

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

test('DayView task rows are interactive on first open and after a clean runtime rebuild @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);

  await page.getByTestId('open-day-view-sheet').click();

  let dialog = page.getByRole('dialog', {
    name: 'Tuesday, September 15, 2026',
  });
  await expect(dialog).toBeVisible();
  await waitForStableVerticalPosition(dialog);
  await expect(
    dialog.locator('[data-task-reorder-runtime="true"]')
  ).toHaveCount(1);

  let title = dialog.getByRole('button', {
    name: 'Task 1.1',
    exact: true,
  });
  await expect(title).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);

  await page.getByTestId('open-day-view-sheet').click();
  dialog = page.getByRole('dialog', {
    name: 'Tuesday, September 15, 2026',
  });
  await expect(dialog).toBeVisible();
  await waitForStableVerticalPosition(dialog);
  await expect(
    dialog.locator('[data-task-reorder-runtime="true"]')
  ).toHaveCount(1);

  title = dialog.getByRole('button', {
    name: 'Task 1.1',
    exact: true,
  });
  await expect(title).toBeVisible();
  await title.click();

  await expect(
    page.getByRole('dialog', { name: 'Task 1.1' })
  ).toBeVisible();
});

// Browser geometry regression: animate real height, not reordered sibling transforms.
test('category editors expand and switch without overlapping adjacent categories @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?categoryMotion`);
  const selector = '[data-testid="category-editor-motion-probe"] li[aria-label$=" category"]';
  const rows = page.locator(selector);
  await expect(rows).toHaveCount(3);

  async function sampleTransition(editIndex, interruptIndex = null) {
    return page.evaluate(async ({ editIndex, interruptIndex, selector }) => {
      const items = Array.from(document.querySelectorAll(selector));
      const openEditor = async (row) => {
        const options = row.querySelector('button[aria-label^="Options for "]');
        if (!options) throw new Error('Category action trigger missing');
        options.click();
        await new Promise(requestAnimationFrame);
        const edit = Array.from(row.querySelectorAll('[role="dialog"] button'))
          .find(button => button.textContent?.trim() === 'Edit category');
        if (!edit) throw new Error('Edit category action missing from menu');
        edit.click();
      };
      const heightsBefore = items.map(el => el.getBoundingClientRect().height);
      await openEditor(items[editIndex]);
      let maximumOverlap = 0;
      let finalHeights = [];
      for (let frame = 0; frame < 28; frame++) {
        await new Promise(requestAnimationFrame);
        if (frame === 5 && interruptIndex !== null) {
          await openEditor(items[interruptIndex]);
        }
        const boxes = items.map(el => el.getBoundingClientRect());
        finalHeights = boxes.map(box => box.height);
        for (let index = 0; index + 1 < boxes.length; index++) {
          maximumOverlap = Math.max(maximumOverlap, boxes[index].bottom - boxes[index + 1].top);
        }
      }
      return { heightsBefore, finalHeights, maximumOverlap };
    }, { editIndex, interruptIndex, selector });
  }

  const opening = await sampleTransition(0);
  expect(opening.maximumOverlap).toBeLessThan(1);
  expect(opening.finalHeights[0]).toBeGreaterThan(opening.heightsBefore[0] + 100);

  const switching = await sampleTransition(1);
  expect(switching.maximumOverlap).toBeLessThan(1);
  expect(switching.finalHeights[1]).toBeGreaterThan(switching.heightsBefore[1] + 100);
  expect(switching.finalHeights[0]).toBeLessThan(switching.heightsBefore[0] - 100);

  const interrupted = await sampleTransition(0, 2);
  expect(interrupted.maximumOverlap).toBeLessThan(1);
  await expect(rows.nth(2).getByRole('textbox', { name: 'Name' })).toBeVisible();
  await expect(rows.nth(0).getByRole('textbox', { name: 'Name' })).toHaveCount(0);
});
