import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

/* E2E_PORT moves the harness off 4321 when another project's dev server holds
   it — reuseExistingServer would otherwise test whatever answers there. The
   specs read the same variable for their base URL. */
const PORT = Number(process.env.E2E_PORT ?? 4321);
const ORIGIN = `http://localhost:${PORT}`;

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './tests',
  /* Only the browser specs. tests/unit holds *.test.ts files for Node's own
     runner (npm run test:unit), which Playwright's default pattern would
     otherwise pick up and fail on. */
  testMatch: '**/*.spec.ts',
  /* Three browsers share one dev server that transforms modules on demand;
     the 5s default expect timeout flakes under that first-load contention. */
  expect: { timeout: 10_000 },
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* NOTE: when piping this suite's output to a file, write it OUTSIDE the
     repo — the dev server watches the project dir, and the log write
     triggers a page-reloading rebuild mid-test. */
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: 'html',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: ORIGIN,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: { ...devices['Pixel 5'] },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: { ...devices['iPhone 12'] },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: { ...devices['Desktop Edge'], channel: 'msedge' },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    // },
  ],

  /* Run your local dev server before starting the tests */
  webServer: {
    /* --ignore-lock keeps this harness-owned server independent of Astro 7's
       managed dev server (its .astro/dev.json lock) and, crucially, in the
       foreground: astro dev otherwise daemonizes itself when it detects an
       AI-agent environment, and Playwright then sees the process exit early. */
    command: `npm run dev -- --ignore-lock --port ${PORT}`,
    url: ORIGIN,
    reuseExistingServer: !process.env.CI,
  },
});
