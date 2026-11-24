import { expect, test } from '@playwright/test';
import { chooseRole, endDemo, startDemo, switchTo } from '../../fixtures/demo.js';
import { getAs, session } from '../../fixtures/platform.js';
import { clinic } from '../../fixtures/seed.js';

test.afterEach(({ page }) => endDemo(page));

test.describe('the demo admin', () => {
  test('sees only the demo clinic, cannot change shared data and switches on', async ({ page }) => {
    test.setTimeout(120_000);
    await startDemo(page);
    const demo = (await (await getAs(page, await session(page), '/api/v1/demo/session')).json()) as {
      clinicName: string;
    };

    await chooseRole(page, 'admin');
    await expect(page.getByTestId('admin-shell')).toBeVisible();
    await expect(page.getByTestId('demo-banner')).toBeVisible();
    await expect(page.getByTestId('demo-switch-button')).toContainText('Admin');
    await expect(page.getByTestId('switch-role-button')).toHaveCount(0);
    const tour = page.getByTestId('tour-card');
    await expect(tour).toContainText('only your demo clinic');
    await page.keyboard.press('Escape');
    await expect(tour).toHaveCount(0);

    const links = page.getByTestId('clinic-link');
    await expect(links).toHaveCount(1);
    await expect(links.first()).toContainText(demo.clinicName);
    await expect(page.getByTestId('create-clinic-button')).toHaveCount(0);

    const admin = await session(page);
    const other = clinic('northPaws');
    expect((await getAs(page, admin, `/api/v1/admin/clinics/${other.id}/briefing`)).status()).toBe(404);
    await page.goto(`/admin/clinics/${other.id}`);
    await expect(page.getByTestId('clinic-detail-page')).toContainText('No clinic with this id.');

    await page.goto('/admin/knowledge/new');
    await page.getByTestId('article-title-input').fill(`Demo article ${Date.now()}`);
    await page.getByTestId('article-body-input').fill('Brush gently in the direction of the coat.');
    await page.getByTestId('save-article-button').click();
    await expect(page.getByTestId('article-form-error')).toContainText('Not available in the demo.');

    await page.goto('/admin/campaigns');
    await expect(page.getByTestId('campaigns-clinic-filter')).toContainText(demo.clinicName);

    await page.goto('/admin/clinics');
    await switchTo(page, 'owner');
    await expect(page.getByTestId('owner-shell')).toContainText('Biscuit');
  });
});
