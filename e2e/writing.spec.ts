import { expect, registerWriter, test } from './fixtures';

test('a new writer plans a project, writes, hits a milestone and moves it through its lifecycle', async ({
  page,
}) => {
  await registerWriter(page, 'Robin');

  // Create a project: 10,000 words, deadline in 9 days → 1,000 a day.
  const form = page.locator('form');
  await form.getByLabel('Title').fill('Lighthouse Diaries');
  await form.getByLabel('Target words').fill('10000');
  const today = await form.getByLabel('Start date').inputValue();
  const deadline = new Date(Date.parse(`${today}T00:00:00Z`) + 9 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await form.getByLabel('Deadline').fill(deadline);
  await page.getByRole('button', { name: 'Create project' }).click();

  await expect(page.getByRole('heading', { name: 'Lighthouse Diaries' })).toBeVisible();
  await expect(page.getByText('Planning', { exact: true })).toBeVisible();
  const todayTarget = page.getByText("Today's target").locator('..');
  await expect(todayTarget).toContainText('1,000');

  // A milestone and the first session (which starts the draft).
  await page.getByLabel('Milestone title').fill('First chapter');
  await page.getByLabel('Milestone words').fill('1200');
  await page.getByRole('button', { name: 'Add milestone' }).click();
  await expect(page.getByText('First chapter')).toBeVisible();

  await page.getByLabel('Words', { exact: true }).fill('1500');
  await page.getByLabel('Minutes').fill('70');
  await page.getByLabel('Note').fill('Opening scene at the lamp room');
  await page.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(page.getByRole('cell', { name: '+1,500', exact: true })).toBeVisible();
  await expect(page.getByText('Drafting', { exact: true })).toBeVisible();
  await expect(page.getByText(/reached/)).toBeVisible();
  await expect(page.getByText('1,500 written today')).toBeVisible();

  // Pause: logging is replaced by a hint; resume brings it back.
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText(/This project is paused/)).toBeVisible();
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByRole('button', { name: 'Log', exact: true })).toBeVisible();

  // The dashboard knows about today's words.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Today' }).click();
  const card = page.getByRole('article', { name: 'Lighthouse Diaries' });
  await expect(card.getByText('Done for today')).toBeVisible();
  await card.getByLabel('Words written for Lighthouse Diaries').fill('250');
  await card.getByRole('button', { name: 'Log' }).click();
  await expect(card.getByRole('status')).toHaveText('Logged +250 words.');

  // Complete, then delete.
  await card.getByRole('link', { name: 'Lighthouse Diaries' }).click();
  await page.getByRole('button', { name: 'Mark complete' }).click();
  await expect(page.getByText('Complete', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete project…' }).click();
  await page.getByRole('button', { name: 'Delete forever' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByText('No projects here')).toBeVisible();
});

test('settings: time zone, streak minimum and days off', async ({ page }) => {
  await registerWriter(page);
  await page.goto('/settings');
  await page.getByLabel('Time zone').selectOption('Europe/Lisbon');
  await page.getByLabel('Streak minimum (words a day)').fill('300');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  const from = await page.getByLabel('From').inputValue();
  const until = new Date(Date.parse(`${from}T00:00:00Z`) + 2 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await page.getByLabel('Until (optional)').fill(until);
  await page.getByLabel('Reason').fill('Writing retreat travel');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText('Writing retreat travel')).toHaveCount(3);
  await page
    .getByRole('button', { name: /Remove day off/ })
    .first()
    .click();
  await expect(page.getByText('Writing retreat travel')).toHaveCount(2);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
