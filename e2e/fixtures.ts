import { test as base, expect, type Page } from '@playwright/test';

interface PageProblems {
  /** Expect a failing request (e.g. a deliberate wrong password) instead of failing the test. */
  allow(pattern: RegExp): void;
}

/** Every test fails if the page logs a console error, throws, or gets an unexpected HTTP error. */
export const test = base.extend<{ pageProblems: PageProblems }>({
  pageProblems: [
    async ({ page }, use) => {
      const allowed: RegExp[] = [];
      const failedRequests: string[] = [];
      const errors: string[] = [];
      page.on('console', (msg) => {
        // Chrome also logs every failed request; those are checked (with their URL) below.
        if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) {
          errors.push(msg.text());
        }
      });
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('response', (res) => {
        if (res.status() < 400) return;
        const line = `${res.status()} ${res.request().method()} ${new URL(res.url()).pathname}`;
        failedRequests.push(line);
      });
      await use({ allow: (pattern) => allowed.push(pattern) });
      const unexpected = failedRequests.filter((line) => !allowed.some((re) => re.test(line)));
      expect([...errors, ...unexpected], 'console errors and failed requests').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function signInAsDemo(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('demo@draftpace.app');
  await page.getByLabel('Password').fill('draftpace-demo');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Active projects' })).toBeVisible();
}

/** Registers a brand-new writer (lands on the new-project form). */
export async function registerWriter(page: Page, name = 'E2E Writer') {
  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  await page.goto('/register');
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('e2e-password-123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'New project' })).toBeVisible();
  return email;
}
