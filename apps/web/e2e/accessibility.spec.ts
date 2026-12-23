import AxeBuilder from '@axe-core/playwright';
import { type Page } from '@playwright/test';
import { expect, expectFitsPhone, logIn, test } from './fixtures';

/** Looks for the problems a program can find: missing labels, low contrast, wrong roles. */
async function findProblems(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole('status', { name: 'Loading' })).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return violations.flatMap((v) => v.nodes.map((n) => `${path} ${v.id}: ${n.target.join(' ')}`));
}

async function checkAll(page: Page, paths: string[]) {
  const problems: string[] = [];
  for (const path of paths) problems.push(...(await findProblems(page, path)));
  expect(problems).toEqual([]);
  for (const path of paths) {
    await page.goto(path);
    await expectFitsPhone(page);
  }
}

test.describe('every page is usable for everyone, also on a phone', () => {
  test.setTimeout(180_000);

  test('public pages', async ({ page }) => {
    await checkAll(page, [
      '/',
      '/courses',
      '/courses/cybersecurity-ethical-hacking',
      '/bundles',
      '/about',
      '/contact',
      '/verify-certificate',
      '/terms',
      '/login',
      '/register',
      '/forgot-password',
    ]);
  });

  test('student pages', async ({ page }) => {
    await logIn(page, 'reader', '/dashboard');
    await checkAll(page, [
      '/dashboard',
      '/my-courses',
      '/learn/cybersecurity-ethical-hacking',
      '/live-sessions',
      '/assignments',
      '/assessments',
      '/progress',
      '/certificates',
      '/orders',
      '/notifications',
      '/profile',
      '/settings',
    ]);
  });

  test('administrator pages', async ({ page }) => {
    await logIn(page, 'auditor', '/admin');
    await checkAll(page, [
      '/admin',
      '/admin/courses',
      '/admin/bundles',
      '/admin/pricing',
      '/admin/assignments',
      '/admin/live-sessions',
      '/admin/students',
      '/admin/enrollments',
      '/admin/payments',
      '/admin/payments/events',
      '/admin/reports',
      '/admin/notifications',
      '/admin/messages',
      '/admin/audit-log',
      '/admin/settings',
    ]);
  });
});

test('a dialog keeps the keyboard inside, and Escape returns to the button', async ({ page }) => {
  await logIn(page, 'admin', '/admin/notifications');
  const opener = page.getByRole('button', { name: 'New Announcement' });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: 'New announcement' });
  await expect(dialog).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('dialog').analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  for (let i = 0; i < 15; i++) {
    await page.keyboard.press('Tab');
    // The browser's own address bar counts as outside too, and is allowed.
    const outside = await page.evaluate(
      () => document.activeElement !== document.body && !document.activeElement?.closest('dialog'),
    );
    expect(outside).toBe(false);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});
