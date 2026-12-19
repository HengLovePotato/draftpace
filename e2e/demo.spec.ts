import { expect, signInAsDemo, test } from './fixtures';

test('demo writer sees today, projects, a project and stats', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await signInAsDemo(page);

  await expect(page.getByRole('heading', { name: /Maya\./ })).toBeVisible();
  await expect(page.getByRole('article', { name: 'The Salt Road' })).toBeVisible();
  await expect(
    page.getByRole('article', { name: 'Small Hours' }).getByText('Behind'),
  ).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Projects' })
    .click();
  await page.getByRole('tab', { name: 'All' }).click();
  await expect(page.getByRole('link', { name: /Winter Sonnets/ })).toBeVisible();
  await page.getByRole('link', { name: /The Salt Road/ }).click();
  await expect(page.getByRole('heading', { name: 'The Salt Road' })).toBeVisible();
  await expect(page.getByRole('img', { name: /Progress chart/ })).toBeVisible();
  await expect(page.getByText('Act one complete')).toBeVisible();

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Stats' }).click();
  await expect(page.getByRole('img', { name: /Writing heatmap/ })).toBeVisible();
  await expect(page.getByText('By project')).toBeVisible();
});

test('a wrong password shows an error and stays on the login page', async ({
  page,
  pageProblems,
}) => {
  pageProblems.allow(/^401 POST \/api\/auth\/login$/);
  await page.goto('/login');
  await page.getByLabel('Email').fill('demo@draftpace.app');
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.');
  await expect(page).toHaveURL(/\/login$/);
});
