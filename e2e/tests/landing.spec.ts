import { expect, test } from '@playwright/test';
import { submitLogin } from '../fixtures/auth.js';
import { clinic, credentials, homeUrl } from '../fixtures/seed.js';

test.describe('entry points', () => {
  test('the clinic login names no clinic and shows no admin link; a vet logs in with email only', async ({
    page,
  }) => {
    await page.goto('/login');
    const root = page.getByTestId('clinic-login-page');
    await expect(root).toContainText('Log in');
    await expect(root).not.toContainText(clinic('northPaws').name);
    await expect(root).not.toContainText(/API|Database/i);
    await expect(root.locator('a[href*="/admin"]')).toHaveCount(0);
    const c = credentials('williamClark');
    await submitLogin(page, c.email, c.password);
    await expect(page).toHaveURL(homeUrl('williamClark'));
    await expect(page.getByTestId('vet-shell')).toContainText(clinic('southTails').name);
  });

  test('an owner cannot log in at the clinic login', async ({ page }) => {
    const c = credentials('miaWalker');
    await page.goto('/login');
    await submitLogin(page, c.email, c.password);
    await expect(page.getByTestId('login-error')).toBeVisible();
  });

  test('the owner portal shows the clinic name; an unknown portal name is an error; vets cannot log in there', async ({
    page,
  }) => {
    await page.goto(`/portal/${clinic('northPaws').slug}`);
    await expect(page.getByTestId('login-clinic-name')).toHaveText(clinic('northPaws').name);
    const vet = credentials('annJames');
    await submitLogin(page, vet.email, vet.password);
    await expect(page.getByTestId('login-error')).toBeVisible();
    await page.goto('/portal/nope-clinic');
    await expect(page.getByTestId('error-state')).toBeVisible();
  });
});
