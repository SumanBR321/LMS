import crypto from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

// A new password for the test accounts at every run. The test processes inherit it.
process.env.E2E_PASSWORD ??= crypto.randomBytes(12).toString('hex');

/**
 * Browser tests on the built website: `npm run build:web`, then `npm run test:e2e`.
 * They use the installed Chrome. Elsewhere, set E2E_BROWSER to "msedge" or "chromium".
 */
const browser = process.env.E2E_BROWSER ?? 'chrome';

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  // One database for all tests, so one test at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  // On GitHub, failures also appear on the run's summary page.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: browser === 'chromium' ? undefined : browser,
    baseURL: 'http://localhost:3000',
    viewport: { width: 1280, height: 900 },
    timezoneId: 'Asia/Kolkata',
    screenshot: 'only-on-failure',
    actionTimeout: 8_000,
  },
  webServer: [
    {
      command: 'npx tsx src/tests/e2e-server.ts',
      cwd: '../api',
      url: 'http://localhost:4000/health',
      timeout: 90_000,
    },
    { command: 'npx next start -p 3000', url: 'http://localhost:3000/login', timeout: 60_000 },
  ],
});
