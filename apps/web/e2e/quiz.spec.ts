import { expect, expectFitsPhone, logIn, shot, test } from './fixtures';

test('an administrator writes a quiz, and a student fails and then passes it', async ({ page }) => {
  test.setTimeout(60_000);
  await logIn(page, 'admin', '/admin/courses');
  await page.getByRole('link', { name: 'Edit Cybersecurity & Ethical Hacking' }).click();
  await page.getByRole('tab', { name: 'Curriculum' }).click();
  await page.getByRole('link', { name: 'Questions of Module 2 Checkpoint Quiz' }).click();

  const fill = async (number: number, prompt: string, options: string[], right: number) => {
    const card = page.getByRole('group', { name: `Question ${number}`, exact: true });
    await card.getByLabel('Question', { exact: true }).fill(prompt);
    for (const [i, option] of options.entries()) {
      if (i > 1) await card.getByRole('button', { name: 'Add an answer' }).click();
      await card.getByLabel(`Answer ${i + 1}`, { exact: true }).fill(option);
    }
    await card.getByLabel(`Answer ${right} is right`).check();
  };
  await fill(1, 'Which port does HTTPS use?', ['80', '443', '22'], 2);
  await page.getByRole('button', { name: 'Add question' }).click();
  await fill(2, 'What does nmap do?', ['Scans a network', 'Sends email'], 1);
  await page.getByLabel('Time limit (minutes)').fill('10');
  await shot(page, 'quiz-editor');
  await page.getByRole('button', { name: 'Save quiz' }).click();
  await expect(page.getByText('The quiz is saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).first().click();
  await page.waitForURL('**/login');

  await logIn(page, 'learner', '/assessments');
  await shot(page, 'quiz-list');
  await page.getByRole('link', { name: 'Open quiz: Module 2 Checkpoint Quiz' }).click();
  await page.getByRole('button', { name: 'Start quiz' }).click();
  await page.getByLabel('80').check();
  await shot(page, 'quiz-question');
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByText('You have not answered 1 question.')).toBeVisible();
  await page.getByRole('button', { name: 'Hand in' }).click();
  await expect(page.getByRole('heading', { name: '0%, 0 of 2 right' })).toBeVisible();
  await expect(page.getByText('Right answer:')).toHaveCount(0);

  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByLabel('443').check();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Scans a network').check();
  await expectFitsPhone(page);
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('button', { name: 'Hand in' }).click();
  await expect(page.getByRole('heading', { name: '100%, 2 of 2 right' })).toBeVisible();
  await expect(page.getByText('Completed', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });
  await shot(page, 'quiz-result');
});
