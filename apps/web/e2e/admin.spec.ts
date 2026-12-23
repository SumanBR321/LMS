import { expect, logIn, shot, test } from './fixtures';

test('an administrator manages categories', async ({ page }) => {
  await logIn(page, 'admin', '/admin/courses');
  await page.getByRole('button', { name: 'Categories' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('New category').fill('Marketing');
  await dialog.getByRole('button', { name: 'Add' }).click();
  await dialog.getByRole('button', { name: 'Rename Marketing' }).click();
  await dialog.getByLabel('New name for Marketing').fill('Digital Marketing');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await shot(page, 'categories');
  await expect(dialog.getByRole('button', { name: 'Delete Cybersecurity' })).toBeDisabled();
  await dialog.getByRole('button', { name: 'Delete Digital Marketing' }).click();
  await expect(dialog.getByText('Digital Marketing')).toHaveCount(0);
});

test('an administrator plans a price and moves a lesson', async ({ page }) => {
  await logIn(page, 'admin', '/admin/courses');
  await page.getByRole('link', { name: 'Edit Cybersecurity & Ethical Hacking' }).click();
  await page.getByRole('tab', { name: 'Pricing' }).click();
  const year = new Date().getFullYear() + 1;
  await page.getByLabel('New price (₹)').fill('2499.50');
  await page.getByLabel('Crossed-out price (₹)').fill('4999');
  // At most a year ahead, so early next January always works.
  await page.getByLabel('From').fill(`${year}-01-05T10:00`);
  await page.getByLabel('Until').fill(`${year}-01-07T22:00`);
  await page.getByRole('button', { name: 'Plan this price' }).click();
  await expect(page.getByText('₹2,499.50')).toBeVisible();
  await expect(page.getByRole('button', { name: /Delete the price planned/ })).toHaveCount(2);
  await shot(page, 'planned-prices');

  await page.getByRole('tab', { name: 'Curriculum' }).click();
  await page.getByRole('button', { name: /^Edit Course overview/ }).click();
  const target = page.getByLabel('Module', { exact: true });
  await target.selectOption({ index: 1 });
  await shot(page, 'move-lesson');
  await page.getByRole('button', { name: 'Save lesson' }).click();
  await expect(page.getByRole('button', { name: /^Edit Course overview/ })).toBeVisible();
});

test('an administrator sees how far a student is', async ({ page }) => {
  await logIn(page, 'admin', '/admin/enrollments');
  await page.getByRole('link', { name: /^Progress of Learner Tester/ }).first().click();
  await expect(page.getByText(/required lessons/)).toBeVisible();
  await expect(page.getByText(/Not started/).first()).toBeVisible();
  await shot(page, 'student-progress');
});
