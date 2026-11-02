import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { clinic, manifest } from '../../fixtures/seed.js';

test.describe('admin knowledge base', () => {
  test('lists the seeded articles as searchable, creates one in the editor and unpublishes it', async ({
    page,
  }) => {
    await loginViaUi(page, 'admin');
    await page.getByTestId('nav-knowledge').click();
    await expect(page.getByTestId('knowledge-page')).toBeVisible();
    const items = page.getByTestId('article-item');
    await expect(items).toHaveCount(Object.keys(manifest().knowledgeArticles).length);
    await expect(items.filter({ hasText: 'Rabbit dental health basics' })).toContainText(
      clinic('southTails').name,
    );
    await expect(items.filter({ hasText: 'Core vaccination schedules' })).toContainText('Global');
    await expect(page.getByTestId('article-not-indexed')).toHaveCount(0);

    const title = `Grooming at home ${Date.now()}`;
    await page.getByTestId('create-article-button').click();
    await expect(page).toHaveURL(/\/admin\/knowledge\/new$/);
    await page.getByTestId('article-title-input').fill(title);
    await page.getByTestId('article-clinic-select').selectOption({ label: clinic('northPaws').name });
    await page.getByTestId('article-species-input').fill('dog');
    await page.getByTestId('article-species-input').press('Enter');
    await page.getByTestId('article-species-input').fill('cat');
    await page.getByTestId('article-species-input').press('Enter');
    await page
      .getByTestId('article-body-input')
      .fill('Brush gently in the direction of the coat.\n\nKeep sessions short and reward calm behaviour.');
    await page.getByTestId('body-preview-toggle').click();
    await expect(page.getByTestId('article-preview')).toContainText('Keep sessions short');
    await page.getByTestId('save-article-button').click();
    await expect(page).not.toHaveURL(/\/new$/);
    await expect(page.getByTestId('article-indexed')).toBeVisible();

    await page.getByTestId('back-to-knowledge-link').click();
    const row = items.filter({ hasText: title });
    await expect(row).toContainText(clinic('northPaws').name);
    await expect(row.getByTestId('article-status')).toHaveText('published');

    await row.getByTestId('article-title').click();
    await page.getByTestId('article-published-switch').click();
    await page.getByTestId('save-article-button').click();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await expect(page.getByTestId('save-article-button')).toBeDisabled();
    await page.getByTestId('back-to-knowledge-link').click();
    await expect(row.getByTestId('article-status')).toHaveText('draft');

    await page.getByTestId('status-filter').click();
    await page.getByRole('menuitem', { name: 'Draft' }).click();
    await expect(page).toHaveURL(/status=draft/);
    await expect(row).toBeVisible();
    await expect(items.filter({ hasText: 'Core vaccination schedules' })).toHaveCount(0);
  });
});
