import { expect, expectFitsPhone, logIn, shot, test } from './fixtures';

test('a visitor writes, and an administrator deals with the message', async ({ page }) => {
  await page.goto('/contact');
  await page.getByLabel('Full name').fill('Priya Shah');
  await page.getByLabel('Email address').fill('priya@example.test');
  await page.getByLabel('Subject').selectOption('payments');
  await page.getByLabel('Message').fill('Can I pay with UPI?\n<b>Thanks</b>');
  await shot(page, 'contact');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Message received')).toBeVisible();

  await logIn(page, 'admin', '/admin');
  await expect(page.getByText('1 contact message waiting for an answer.')).toBeVisible();
  await page.getByRole('link', { name: 'Messages' }).click();
  await expect(page.getByText('<b>Thanks</b>')).toBeVisible();
  await shot(page, 'messages');
  await page.getByRole('button', { name: 'Mark handled: Priya Shah' }).click();
  await expect(page.getByRole('button', { name: 'Reopen: Priya Shah' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete message from Priya Shah' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('No messages yet')).toBeVisible();
});

test('the certificate check knows real certificates only', async ({ page }) => {
  await page.goto('/verify-certificate');
  await page.getByLabel('Verification code').fill('e2e-certificate-code');
  await page.getByRole('button', { name: 'Verify certificate' }).click();
  await expect(page.getByText('Learner Tester')).toBeVisible();
  await expect(page.getByText('Valid', { exact: true })).toBeVisible();
  await shot(page, 'certificate');
  await expectFitsPhone(page);
  await page.goto('/verify-certificate/demo-valid-code');
  await expect(page.getByText('Certificate not found')).toBeVisible();
});
