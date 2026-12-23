import { Secret, TOTP } from 'otpauth';
import { expect, logIn, shot, test } from './fixtures';

test('an administrator turns on two-step login and logs in with a recovery code', async ({ page }) => {
  await logIn(page, 'guard', '/admin/settings');
  await page.getByLabel('Your password').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Set up two-step login' }).click();
  await expect(page.getByRole('img', { name: /QR code/ })).toBeVisible();
  await shot(page, 'two-factor-scan');

  const secret = await page.getByTestId('setup-key').innerText();
  await page.getByLabel('Login code').fill('000000');
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByText('That code is not correct')).toBeVisible();
  await page.getByLabel('Login code').fill(new TOTP({ secret: Secret.fromBase32(secret) }).generate());
  await page.getByRole('button', { name: 'Turn on' }).click();
  await expect(page.getByText('Two-step login is on. Keep these')).toBeVisible();
  await shot(page, 'two-factor-codes');
  const [recovery] = await page.locator('ul.font-mono li').allInnerTexts();
  await page.getByRole('button', { name: 'I have saved them' }).click();

  await page.getByRole('button', { name: 'Log out' }).first().click();
  await page.waitForURL('**/login');
  await page.goto('/login?next=/admin');
  await page.getByLabel('Email address').fill('guard@example.test');
  await page.getByPlaceholder('Enter your password').fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByLabel('Login code').fill(recovery!);
  await shot(page, 'two-factor-login');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
});

test('every page is sent with security headers', async ({ page }) => {
  const res = await page.goto('/');
  const headers = res!.headers();
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-powered-by']).toBeUndefined();
});
