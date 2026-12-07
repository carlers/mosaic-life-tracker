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

// Geometry regression for optional pinned headings: CSS sticky alone fails
// when the weekday row is nested inside the horizontal zoom scroller.
test('sticky Calendar weekdays stay pinned and aligned at 3-day zoom @firefox', async ({ page }) => {
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?stickyCalendar=3&perf=heavy`);
  const region = page.getByTestId('calendar-region');
  const activeSlide = region.locator('[data-calendar-slide-index="30"]');
  const grid = activeSlide.getByRole('grid');
  const heading = grid.getByRole('columnheader', { name: 'Tuesday' });
  const lane = activeSlide.getByRole('region', { name: 'Scrollable calendar weekdays' });
  await expect(heading).toBeVisible();
  const before = await heading.boundingBox();
  if (!before) throw new Error('Missing sticky weekday heading');
  await activeSlide.evaluate(node => { node.scrollTop = 150; });
  expect(await activeSlide.evaluate(node => node.scrollTop)).toBeGreaterThan(0);
  const after = await heading.boundingBox();
  if (!after) throw new Error('Pinned heading disappeared after vertical scroll');
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(2);

  await lane.evaluate(node => { node.scrollLeft = 100; });
  const firstWeekTuesday = grid.getByRole('gridcell').nth(2);
  await expect.poll(async () => {
    const label = await heading.boundingBox();
    const day = await firstWeekTuesday.boundingBox();
    if (!label || !day) return Infinity;
    return Math.abs(label.x + label.width / 2 - day.x - day.width / 2);
  }).toBeLessThanOrEqual(3);
});

// Returning from a scrolled four-column Calendar to seven days must not
// retain the sticky header's old translateX. Heavy task previews keep the
// reported failure scenario present in the actual rendered browser layout.
test('sticky Calendar resets weekday alignment after 4-to-7 zoom with tasks @firefox', async ({ page }) => {
  // Place the active month on the populated task fixture date, not today's month.
  await page.clock.setFixedTime(new Date('2026-09-15T12:00:00Z'));
  await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?stickyCalendar=4&perf=heavy`);
  const region = page.getByTestId('calendar-region');
  const slide = region.locator('[data-calendar-slide-index="30"]');
  const grid = slide.getByRole('grid');
  const heading = grid.getByRole('columnheader', { name: 'Tuesday' });
  const tuesday = grid.getByRole('gridcell').nth(2);
  const zoomToggle = page.getByTestId('toggle-calendar-zoom-days');
  const lane = slide.getByRole('region', { name: 'Scrollable calendar weekdays' });
  await expect(slide.locator('[title^="Task "]').first()).toBeAttached();
  await lane.evaluate(node => { node.scrollLeft = 90; });
  await expect.poll(async () => heading.evaluate(node => node.parentElement?.style.transform))
    .toContain('translate3d(-');

  const columnMisalignment = async () => {
    const [headerBox, cellBox] = await Promise.all([heading.boundingBox(), tuesday.boundingBox()]);
    if (!headerBox || !cellBox) return Infinity;
    return Math.abs(headerBox.x + headerBox.width / 2 - cellBox.x - cellBox.width / 2);
  };
  await expect.poll(columnMisalignment).toBeLessThanOrEqual(3);
  await zoomToggle.click();
  await expect(slide.getByRole('region', { name: 'Scrollable calendar weekdays' })).toHaveCount(0);
  await expect.poll(columnMisalignment).toBeLessThanOrEqual(3);
  await zoomToggle.click();
  const restoredLane = slide.getByRole('region', { name: 'Scrollable calendar weekdays' });
  await expect(restoredLane).toBeAttached();
  await restoredLane.evaluate(node => { node.scrollLeft = 65; });
  await expect.poll(columnMisalignment).toBeLessThanOrEqual(3);
});

// Regression #1388: the real month grid must keep its last task reachable
// when a single date makes the grid substantially taller than its viewport.
// Check both the default week fit and the zoomed sticky-header layout.
for (const zoom of ['7-day', '3-day sticky']) {
  test(`Calendar ${zoom} scroll reaches the final preview of a task-heavy month @firefox`, async ({ page }) => {
    const mode = zoom === '3-day sticky' ? '&stickyCalendar=3' : '';
    await page.goto(`${BASE_URL}/tests/e2e/interaction-contract.html?perf=heavy&perfTaskCount=100&calendarScrollProbe=1${mode}`);
    const slide = page.getByTestId('calendar-region').locator('[data-calendar-slide-index="30"]');
    const lastTask = slide.locator('[title="Task 5.20"]');
    await expect(lastTask).toHaveCount(1);

    await expect.poll(() => slide.evaluate(node => node.scrollHeight - node.clientHeight))
      .toBeGreaterThan(100);
    await slide.evaluate(node => { node.scrollTop = node.scrollHeight; });
    const reachability = await slide.evaluate(node => {
      const task = node.querySelector('[title="Task 5.20"]');
      if (!task) throw new Error('Missing final task preview');
      const viewport = node.getBoundingClientRect();
      const taskBounds = task.getBoundingClientRect();
      return {
        remaining: node.scrollHeight - node.clientHeight - node.scrollTop,
        scrolled: node.scrollTop,
        taskTop: taskBounds.top,
        taskBottom: taskBounds.bottom,
        viewportTop: viewport.top,
        viewportBottom: viewport.bottom,
      };
    });
    expect(reachability.scrolled).toBeGreaterThan(100);
    expect(reachability.remaining).toBeLessThanOrEqual(1);
    expect(reachability.taskTop).toBeGreaterThanOrEqual(reachability.viewportTop - 1);
    expect(reachability.taskBottom).toBeLessThanOrEqual(reachability.viewportBottom + 1);
  });
}
