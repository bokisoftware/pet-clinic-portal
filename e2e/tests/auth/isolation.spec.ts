import { expect, test } from '@playwright/test';
import { loginViaUi, registerOwner } from '../../fixtures/auth.js';
import { clinic, homeUrl, loginUrl } from '../../fixtures/seed.js';

test.describe('clinic isolation', () => {
  test('Sam at north-paws is logged out when opening a south-tails page', async ({ page }) => {
    await loginViaUi(page, 'samRiversNorth');
    await expect(page.getByTestId('owner-shell')).toContainText(clinic('northPaws').name);

    await page.goto(`/portal/${clinic('southTails').slug}/pets`);
    await expect(page).toHaveURL(loginUrl('samRiversSouth'));
    await expect(page.getByTestId('login-page')).toBeVisible();

    await page.goto(homeUrl('samRiversNorth'));
    await expect(page).toHaveURL(loginUrl('samRiversNorth'));
  });

  test('Sam at south-tails sees the south-tails clinic only', async ({ page }) => {
    await loginViaUi(page, 'samRiversSouth');
    await expect(page.getByTestId('owner-shell')).toContainText(clinic('southTails').name);
    await expect(page.getByTestId('owner-shell')).not.toContainText(clinic('northPaws').name);
  });

  test('an owner opening the clinic portal is sent to the owner home', async ({ page }) => {
    await loginViaUi(page, 'miaWalker');
    await page.goto('/clinic/schedule');
    await expect(page).toHaveURL(homeUrl('miaWalker'));
  });

  test('a vet opening the admin portal is sent to the vet home', async ({ page }) => {
    await loginViaUi(page, 'williamClark');
    await page.goto('/admin/clinics');
    await expect(page).toHaveURL(homeUrl('williamClark'));
  });

  test("registering at a clinic lands on that clinic's owner portal", async ({ page }) => {
    const south = clinic('southTails');
    await registerOwner(page, south.slug, {
      displayName: 'E2E Owner',
      email: `e2e.${Date.now()}@example.com`,
    });
    await expect(page.getByTestId('owner-shell')).toContainText(south.name);
  });
});
