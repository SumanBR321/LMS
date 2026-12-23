import { expect, test as base, type Page } from '@playwright/test';

let testNumber = 0;

/**
 * Every page in a test: gets a client address of its own, and fails the test when the server
 * breaks or the browser blocks something for security reasons.
 */
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide) => {
    testNumber += 1;
    await provide({ 'X-Forwarded-For': `10.9.${testNumber >> 8}.${testNumber & 255}` });
  },
  page: async ({ page }, provide) => {
    const problems: string[] = [];
    page.on('response', (res) => {
      if (res.status() >= 500) problems.push(`${res.status()} ${res.url()}`);
    });
    page.on('pageerror', (err) => problems.push(String(err)));
    page.on('console', (message) => {
      if (/Content Security Policy|hydrat/i.test(message.text())) problems.push(message.text());
    });
    await provide(page);
    expect(problems).toEqual([]);
  },
});
export { expect };

type Account = 'admin' | 'auditor' | 'guard' | 'learner' | 'reader';

export async function logIn(page: Page, name: Account, path = '/') {
  await page.goto(`/login?next=${encodeURIComponent(path)}`);
  await page.getByLabel('Email address').fill(`${name}@example.test`);
  await page.getByPlaceholder('Enter your password').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL(`**${path}`);
}

/** Pictures to look at while developing: `E2E_SHOTS=folder npm run test:e2e`. */
export async function shot(page: Page, name: string) {
  if (!process.env.E2E_SHOTS) return;
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png`, scale: 'css' });
}

/** Nothing may stick out sideways on a phone. */
export async function expectFitsPhone(page: Page) {
  await page.setViewportSize({ width: 375, height: 812 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(375);
}
