import { expect, test } from '@playwright/test';

const BASE_URL =
  process.env.MOSAIC_E2E_BASE_URL ?? 'https://127.0.0.1:4173';
const POSTHOG_ORIGIN = 'https://posthog.test';
// The offline contract must hold the active official backend, not the
// retired Cloud endpoint. Test runners may supply an explicit fork endpoint.
const APPWRITE_ORIGIN = new URL(
  process.env.MOSAIC_E2E_APPWRITE_ENDPOINT ?? 'https://129-221-244-67.sslip.io/v1'
).origin;
const USER_ID = 'e2e_offline_user';
const TASK_ID = 'task_e2e_offline';

test.use({ ignoreHTTPSErrors: true });

async function stubPostHog(page) {
  await page.route(`${POSTHOG_ORIGIN}/**`, async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-methods': 'POST, OPTIONS',
          'access-control-allow-headers': 'content-type',
        },
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: '{}',
    });
  });
}

test('cached account renders locally while browser claims online and Appwrite is unreachable @firefox', async ({
  page,
  browserName,
}) => {
  test.setTimeout(45000);
  let appwriteRequests = 0;
  let releaseAppwrite;
  const heldAppwrite = new Promise((resolve) => { releaseAppwrite = resolve; });

  await page.addInitScript((userId) => {
    // This is the Android/PWA false-positive we need to support: the browser
    // claims a network interface exists even though Mosaic cannot reach Appwrite.
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });
    localStorage.setItem(
      'mosaic_last_known_user',
      JSON.stringify({
        $id: userId,
        email: 'offline-e2e@example.invalid',
        prefs: {},
        name: 'Offline E2E',
      })
    );
  }, USER_ID);

  await page.route(`${APPWRITE_ORIGIN}/**`, async (route) => {
    appwriteRequests += 1;
    // A slow server can hang indefinitely. Keep verification in flight
    // until the real local calendar is mounted and owner data has loaded.
    await heldAppwrite;
    await route.abort('failed');
  });
  await stubPostHog(page);

  await page.goto(`${BASE_URL}/home`, { waitUntil: 'domcontentloaded' });
  await expect.poll(() => new URL(page.url()).pathname).toBe('/home');

  // Live-session verification is still pending here. Local startup must show
  // useful UI rather than the old page-level Mosaic spinner.
  await expect(page.getByText('Loading Mosaic')).toHaveCount(0);
  await expect(page.locator('[aria-label="Loading"]')).toHaveCount(0);
  // A fast local startup may mount the usable Calendar before the transient
  // status indicator is sampled. Both are valid visible offline-first UI.
  const startupStatus = page
    .getByRole('status', { name: 'Opening Home' })
    .or(page.getByRole('status', { name: 'Opening local data' }))
    .or(page.getByRole('button', { name: 'Checking connection' }));
  // Calendar months and duplicate connection controls can remain mounted but hidden.
  const visibleStartupStatus = startupStatus.filter({ visible: true });
  const calendar = page
    .getByRole('grid', { name: /calendar/ })
    .filter({ visible: true })
    .first();
  // Firefox's measured cached Home mount is ~1.33s on this runner; keep
  // Chromium's original 1s startup contract and allow Gecko 2.5s.
  const startupUiTimeout = browserName === 'firefox' ? 2500 : 1000;
  await expect.poll(async () =>
    (await visibleStartupStatus.count() > 0) ||
    await calendar.isVisible(), { timeout: startupUiTimeout }).toBe(true);

  try {
    await expect(page.getByRole('grid', { name: /calendar/ }).first()).toBeVisible({ timeout: 15000 });
    await expect.poll(() => page.evaluate(() =>
      performance.getEntriesByName('mosaic:home:owner-data-ready', 'mark').length
    )).toBeGreaterThan(0);
    expect(appwriteRequests).toBeGreaterThan(0);
    const stages = await page.evaluate(() => Object.fromEntries([
      'database:module-ready', 'database:ready', 'app-shell:import-start',
      'app-shell:module-ready', 'app-data-shell:mounted',
      'home:mounted', 'home:owner-data-ready',
    ].map((name) => [name, performance.getEntriesByName('mosaic:' + name, 'mark')[0]?.startTime ?? null])));
    console.log('MOSAIC_STARTUP_HELD_APPWRITE ' + JSON.stringify(stages));
    // This is the key offline-first guarantee: even without an Appwrite
    // response, cached-owner Home must be usable, not stuck on the splash.
    await expect(page.getByRole('status', { name: 'Opening local data' }))
      .toHaveCount(0);
  } finally {
    releaseAppwrite();
  }

  // Once the real request fails, the same shared reachability state must
  // become Offline even though navigator.onLine is still true.
  await expect(
    page.locator('button[aria-label="Offline"]:visible').first()
  ).toBeVisible({ timeout: 5000 });

  await page.evaluate(
    async ({ userId, taskId }) => {
      const { waitForDatabaseReady } = await import(
        '/src/lib/databaseBootstrap.ts'
      );
      await waitForDatabaseReady();
      const { upsertLocalDoc } = await import('/src/lib/localUpsert.ts');
      const now = new Date().toISOString();
      await upsertLocalDoc('tasks', taskId, {
        id: taskId,
        title: 'Created while offline',
        completed: false,
        categoryId: '',
        order: 0,
        tags: '',
        date: now.slice(0, 10),
        memo: '',
        image: '',
        createdAt: now,
        completedAt: '',
        updatedAt: now,
        source: '',
        userId,
        isDeleted: false,
        routineId: '',
        reminderTime: '',
        reactions: '',
        visibility: 'private',
      });
    },
    { userId: USER_ID, taskId: TASK_ID }
  );

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect.poll(() => new URL(page.url()).pathname).toBe('/home');
  await expect(page.getByText('Loading Mosaic')).toHaveCount(0);

  const titleAfterReload = await page.evaluate(async (taskId) => {
    const { waitForDatabaseReady } = await import(
      '/src/lib/databaseBootstrap.ts'
    );
    await waitForDatabaseReady();
    const { getDatabase } = await import('/src/db/database.ts');
    const task = await getDatabase().tasks.findOne(taskId).exec();
    return task?.toJSON().title ?? null;
  }, TASK_ID);
  expect(titleAfterReload).toBe('Created while offline');

  await page.evaluate(async (taskId) => {
    const { upsertLocalDoc } = await import('/src/lib/localUpsert.ts');
    await upsertLocalDoc('tasks', taskId, {
      title: 'Edited while offline',
      updatedAt: new Date().toISOString(),
    });
  }, TASK_ID);

  await page.reload({ waitUntil: 'domcontentloaded' });
  const titleAfterEditReload = await page.evaluate(async (taskId) => {
    const { waitForDatabaseReady } = await import(
      '/src/lib/databaseBootstrap.ts'
    );
    await waitForDatabaseReady();
    const { getDatabase } = await import('/src/db/database.ts');
    const task = await getDatabase().tasks.findOne(taskId).exec();
    return task?.toJSON().title ?? null;
  }, TASK_ID);

  expect(titleAfterEditReload).toBe('Edited while offline');
  expect(appwriteRequests).toBeGreaterThan(0);
});

test('Login form renders while initial Appwrite session verification is pending @firefox', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.navigator, 'onLine', {
      configurable: true,
      get: () => true,
    });
    localStorage.removeItem('mosaic_last_known_user');
  });

  await page.route(`${APPWRITE_ORIGIN}/**`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.abort('failed');
  });
  await stubPostHog(page);

  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { name: 'Welcome Back' })).toBeVisible({
    timeout: 1000,
  });
  await expect(page.getByText('Loading Mosaic')).toHaveCount(0);
  await expect(page.locator('[aria-label="Loading"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sign In' })).toBeEnabled();
});
