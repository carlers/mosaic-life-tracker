import shared from './playwright.config.mjs';

// An explicit, low-cost cross-engine sample. The canonical Chromium suite keeps
// using playwright.config.mjs unchanged; no Chromium-only CDP/mobile tests here.
export default {
  ...shared,
  // Two Firefox-only CI workers run concurrently on this separate runner.
  // The shared canonical Chromium config and its single worker are unchanged.
  workers: process.env.CI ? 2 : shared.workers,
  testDir: './tests/e2e',
  testMatch: '**/*.spec.mjs',
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  outputDir: 'test-results/firefox',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'firefox',
      grep: /@firefox/,
      use: { browserName: 'firefox', isMobile: false, hasTouch: false },
    },
  ],
};
