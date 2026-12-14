import { test, expect } from '@playwright/test';

/**
 * Tests against BASE_URL (default https://playwright.dev).
 * Case IDs in the title (C101, C102...) are used by scripts/testrail-upload.mjs
 * to map a Playwright result to a TestRail case.
 * Tags (@smoke / @regression) let Jenkins run a subset: `npx playwright test --grep @smoke`
 */
test.describe('Playwright.dev website', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('C101 home page has correct title', { tag: '@smoke' }, async ({ page }) => {
    await expect(page).toHaveTitle(/Playwright/);
  });

  test('C102 "Get started" opens the Installation page', { tag: '@smoke' }, async ({ page }) => {
    await page.getByRole('link', { name: 'Get started' }).click();
    await expect(page).toHaveURL(/.*\/docs\/intro/);
    await expect(page.getByRole('heading', { name: 'Installation', level: 1 })).toBeVisible();
  });

  test('C103 top navigation contains main sections', { tag: '@regression' }, async ({ page }) => {
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav.getByRole('link', { name: 'Docs' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'API' })).toBeVisible();
  });

  test('C104 docs page has a sidebar with "Writing tests"', { tag: '@regression' }, async ({ page }) => {
    await page.goto('/docs/intro');
    await expect(page.getByRole('link', { name: 'Writing tests', exact: true })).toBeVisible();
  });
});
