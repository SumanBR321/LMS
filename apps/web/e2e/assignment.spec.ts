import { expect, expectFitsPhone, logIn, shot, test } from './fixtures';

test('a student hands in an assignment, and an administrator grades it', async ({ page }) => {
  test.setTimeout(60_000);
  const logOut = async () => {
    await page.getByRole('button', { name: 'Log out' }).first().click();
    await page.waitForURL('**/login');
  };
  await logIn(page, 'admin', '/admin/courses');
  await page.getByRole('link', { name: 'Edit Cybersecurity & Ethical Hacking' }).click();
  await page.getByRole('tab', { name: 'Curriculum' }).click();
  await page.getByRole('link', { name: 'Task of Web Vulnerability Audit Assignment' }).click();
  await page.getByRole('textbox', { name: 'Task' }).fill('Audit the sample API.\nList what you find.');
  await page.getByLabel('Days to finish').fill('14');
  await page.getByRole('button', { name: 'Save assignment' }).click();
  await expect(page.getByText('The assignment is saved.')).toBeVisible();
  await logOut();

  await logIn(page, 'learner', '/assignments');
  await page.getByRole('link', { name: 'Open Web Vulnerability Audit Assignment' }).click();
  await page.getByLabel('Your answer').fill('The orders endpoint trusts the user id.');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Draft saved.')).toBeVisible();
  await shot(page, 'assignment-write');
  await page.getByRole('button', { name: 'Hand in' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hand in' }).click();
  await expect(page.getByRole('heading', { name: 'Waiting for grading' })).toBeVisible();
  await page.goto('/dashboard');
  await logOut();

  await logIn(page, 'admin', '/admin');
  await expect(page.getByText('1 assignment waiting to be graded.')).toBeVisible();
  await page.goto('/admin/assignments');
  await page.getByRole('link', { name: /^Grade Web Vulnerability/ }).click();
  await page.getByLabel(/^Score/).fill('85');
  await page.getByLabel('Feedback').fill('Good catch.');
  await shot(page, 'assignment-grade');
  await page.getByRole('button', { name: 'Save grade' }).click();
  await expect(page.getByText('The student has been told.')).toBeVisible();
  await logOut();

  await logIn(page, 'learner', '/notifications');
  await page.getByRole('link', { name: 'Read the feedback' }).click();
  await expect(page.getByText('Good catch.')).toBeVisible();
  await expect(page.getByText('Completed', { exact: true })).toBeVisible();
  await shot(page, 'assignment-feedback');
  await expectFitsPhone(page);
});
