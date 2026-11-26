import { expect, test } from '@playwright/test';
import { NEW_ACCOUNT_PASSWORD, registerOwner, submitLogin } from '../../fixtures/auth.js';
import { clinic } from '../../fixtures/seed.js';

test.describe('owner account', () => {
  test('edits the profile through the save bar and changes the password', async ({ page }) => {
    const south = clinic('southTails');
    const email = `e2e.account.${Date.now()}@example.com`;
    await registerOwner(page, south.slug, { displayName: 'Account Owner', email });

    await page.getByTestId('nav-account').click();
    await expect(page.getByTestId('account-page')).toBeVisible();
    await expect(page.getByTestId('account-email')).toHaveValue(email);
    await expect(page.getByTestId('save-bar')).toHaveCount(0);

    await page.getByTestId('display-name-input').fill('Renamed Owner');
    await page.getByTestId('phone-input').fill('+1 555 0199');
    await expect(page.getByTestId('save-bar')).toBeVisible();
    await page.getByTestId('save-bar-discard').click();
    await expect(page.getByTestId('display-name-input')).toHaveValue('Account Owner');

    await page.getByTestId('display-name-input').fill('Renamed Owner');
    await page.getByTestId('save-bar-save').click();
    await expect(page.getByTestId('save-bar')).toHaveCount(0);
    await expect(page.getByTestId('shell-user-name')).toHaveText('Renamed Owner');
    await page.reload();
    await expect(page.getByTestId('display-name-input')).toHaveValue('Renamed Owner');

    await page.getByTestId('current-password-input').fill('wrong-password');
    await page.getByTestId('new-password-input').fill('quiet-harbor-lamp-73');
    await page.getByTestId('confirm-password-input').fill('quiet-harbor-lamp-73');
    await page.getByTestId('change-password-button').click();
    await expect(page.getByTestId('section-password')).toContainText('Incorrect');

    await page.getByTestId('current-password-input').fill(NEW_ACCOUNT_PASSWORD);
    await page.getByTestId('change-password-button').click();
    await expect(page.getByTestId('password-result')).toHaveText('Password changed');

    await page.getByTestId('logout-button').click();
    await expect(page.getByTestId('login-page')).toBeVisible();
    await submitLogin(page, email, 'quiet-harbor-lamp-73');
    await expect(page.getByTestId('owner-shell')).toBeVisible();
  });
});
