import { expect, expectFitsPhone, logIn, shot, test } from './fixtures';

test('a planned live session reaches the students of the course', async ({ page }) => {
  await logIn(page, 'admin', '/admin/live-sessions');
  await page.getByRole('button', { name: 'Plan Session' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /Cybersecurity & Ethical Hacking/ }).click();
  await dialog.getByLabel('Title').fill('Doubt clearing');
  await dialog.getByLabel('Date and time').fill(`${new Date().getFullYear() + 1}-01-15T18:00`);
  await dialog.getByLabel('Meeting link').fill('https://meet.example.test/abc');
  await shot(page, 'session-dialog');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('The session is planned.')).toBeVisible();
  await shot(page, 'sessions');
  await page.getByRole('button', { name: 'Log out' }).first().click();
  await page.waitForURL('**/login');

  await logIn(page, 'learner', '/live-sessions');
  await expect(page.getByText('Doubt clearing')).toBeVisible();
  await expect(page.locator('a[href="https://meet.example.test/abc"]')).toBeVisible();
  await expectFitsPhone(page);
});
