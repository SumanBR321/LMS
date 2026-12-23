import { expect, expectFitsPhone, logIn, shot, test } from './fixtures';

test('a student hears about a course they were given, and opens it', async ({ page }) => {
  await logIn(page, 'admin', '/admin/enrollments');
  await page.getByRole('button', { name: /Give access/i }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Student').fill('learner@');
  await dialog.getByRole('button', { name: /Learner Tester/ }).click();
  await dialog.getByRole('button', { name: /Data Analyst & Power BI/ }).click();
  await dialog.getByLabel('Reason').fill('Prize');
  await dialog.getByRole('button', { name: 'Give access' }).click();
  await expect(page.getByText(/can now open "Data Analyst/)).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).first().click();
  await page.waitForURL('**/login');

  await logIn(page, 'learner', '/notifications');
  await expect(page.getByText('You can now open Data Analyst & Power BI')).toBeVisible();
  await shot(page, 'notifications');
  await page.getByRole('link', { name: 'Start learning' }).click();
  await page.waitForURL('**/learn/**');
});

test('a student opens a receipt, also on a phone', async ({ page }) => {
  await logIn(page, 'learner', '/orders');
  await page.getByRole('link', { name: /^Receipt for JL-/ }).first().click();
  await expect(page.getByText('Total paid')).toBeVisible();
  await expect(page.getByText('UPI, pay_e2e')).toBeVisible();
  await expectFitsPhone(page);
});
