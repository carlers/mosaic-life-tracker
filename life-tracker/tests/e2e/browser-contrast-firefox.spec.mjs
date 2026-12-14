import { expect, test } from '@playwright/test';

const BASE_URL = process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';

// Native Firefox desktop browser layout and wheel ownership, 412x915 CSS pixels.
test.use({ ignoreHTTPSErrors: true, isMobile: false, hasTouch: false, viewport: { width: 412, height: 915 } });

test('incomplete Calendar TaskBlock category text uses unchanged category hue in every theme @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html`);
  await expect(page.getByTestId('taskblock-color-probe')).toBeVisible();

  for (const theme of ['dark', 'light', 'black']) {
    await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
    const colors = await page.evaluate(() => {
      const probe = document.querySelector('[data-testid="taskblock-color-probe"]');
      const unchangedColorSample = document.createElement('span');
      unchangedColorSample.style.color = probe?.getAttribute('data-category-color') ?? '';
      document.body.appendChild(unchangedColorSample);
      const sourceCategoryColor = getComputedStyle(unchangedColorSample).color;
      unchangedColorSample.remove();

      const color = (state, mode) => {
        const target = document.querySelector(`[data-testid="${state}-taskblock-${mode}"] [title]`);
        if (!target) throw new Error('Missing real TaskBlock color probe');
        return getComputedStyle(target).color;
      };
      return {
        sourceCategoryColor,
        defaultIncomplete: color('incomplete', 'default'),
        categoryText: color('incomplete', 'text'),
        categoryBorder: color('incomplete', 'border'),
        defaultCompleted: color('completed', 'default'),
        categoryTextCompleted: color('completed', 'text'),
      };
    });

    expect(colors.categoryText, theme).toBe(colors.sourceCategoryColor);
    expect(colors.categoryText, theme).not.toBe(colors.defaultIncomplete);
    expect(colors.categoryBorder, theme).toBe(colors.defaultIncomplete);
    expect(colors.categoryTextCompleted, theme).toBe(colors.defaultCompleted);
  }
});

test('Light appearance keeps selected tasks, selection toolbar, and Search readable @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy`);
  await page.getByTestId('set-appearance-light').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // Compute foreground/surface contrast from browser-rendered CSS, not class names.
  const panelHost = page.getByTestId('home-search-harness');
  await panelHost.scrollIntoViewIfNeeded();
  await panelHost.getByRole('button', { name: 'Search tasks' }).click();
  const searchContrast = await panelHost.locator('.home-search-panel-enter > div').evaluate((panel) => {
    const heading = [...panel.querySelectorAll('span')].find((node) => node.textContent?.trim() === 'Categories');
    if (!heading) throw new Error('Missing search heading');
    const parse = (css) => css.match(/[0-9.]+/g)?.slice(0, 3).map(Number) ?? [];
    const lum = (css) => parse(css).reduce((sum, v, i) => {
      const n = v / 255;
      const c = n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
      return sum + c * [0.2126, 0.7152, 0.0722][i];
    }, 0);
    const [a, b] = [lum(getComputedStyle(heading).color), lum(getComputedStyle(panel).backgroundColor)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05);
  });
  expect(searchContrast).toBeGreaterThanOrEqual(4.5);
  await panelHost.getByRole('searchbox', { name: 'Search tasks and diary' }).press('Escape');

  await page.getByTestId('open-day-view-sheet').click();
  const dialog = page.getByRole('dialog', { name: 'Tuesday, September 15, 2026' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Select tasks' }).click();
  await dialog.getByRole('button', { name: 'Task 1.1', exact: true }).click();

  const selected = dialog.getByRole('checkbox', { name: 'Task 1.1, selected' });
  await expect(selected).toHaveAttribute('aria-checked', 'true');
  const contrastSamples = await dialog.evaluate((root) => {
    const row = root.querySelector('[role="checkbox"][aria-checked="true"]');
    const toolbar = root.querySelector('[role="toolbar"]');
    const title = row?.querySelector('button[aria-label="Task 1.1"] span');
    const label = toolbar?.querySelector('span');
    if (!title || !toolbar || !label) throw new Error('Missing selection visual elements');
    const luminance = (value) => {
      const rgb = value.match(/[0-9.]+/g)?.slice(0, 3).map(Number);
      if (!rgb || rgb.length !== 3) throw new Error('Invalid computed RGB color');
      return rgb.reduce((sum, channel, i) => {
        const c = channel / 255;
        return sum + (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
          * [0.2126, 0.7152, 0.0722][i];
      }, 0);
    };
    const ratio = (text, surface) => {
      const [bright, dark] = [luminance(text), luminance(surface)].sort((x, y) => y - x);
      return (bright + 0.05) / (dark + 0.05);
    };
    // Selected row has a translucent category tint over the Light canvas.
    const canvas = getComputedStyle(document.body).backgroundColor;
    const titleColor = getComputedStyle(title).color;
    const toolbarBg = getComputedStyle(toolbar).backgroundColor;
    const toolbarColor = getComputedStyle(label).color;
    return { selectedText: ratio(titleColor, canvas), toolbarText: ratio(toolbarColor, toolbarBg) };
  });
  expect(contrastSamples.selectedText).toBeGreaterThanOrEqual(4.5);
  expect(contrastSamples.toolbarText).toBeGreaterThanOrEqual(4.5);
});
