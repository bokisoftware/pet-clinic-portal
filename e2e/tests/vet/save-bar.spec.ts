import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';

test.describe('settings save bar', () => {
  test('appears on a change, guards navigation, discards and saves', async ({ page }) => {
    await loginViaUi(page, 'lauraMiller');
    await page.getByTestId('nav-settings').click();
    await expect(page.getByTestId('clinic-settings-page')).toBeVisible();
    await expect(page.getByTestId('save-bar')).toHaveCount(0);
    await expect(page.getByTestId('clinic-name-input')).toBeDisabled();
    await page.getByTestId('settings-tab-account').click();

    const name = page.getByTestId('profile-name-input');
    const original = await name.inputValue();
    await name.fill(`${original} Jr`);
    await expect(page.getByTestId('save-bar')).toBeVisible();

    await page.getByTestId('nav-patients').click();
    await expect(page.getByTestId('leave-button')).toBeVisible();
    await page.getByTestId('stay-button').click();
    await expect(page).toHaveURL(/\/clinic\/settings/);

    await page.getByTestId('save-bar-discard').click();
    await expect(page.getByTestId('save-bar')).toHaveCount(0);
    await expect(name).toHaveValue(original);

    await name.fill(`${original} Jr`);
    await page.getByTestId('save-bar-save').click();
    await expect(page.getByTestId('save-bar')).toHaveCount(0);
    await page.getByTestId('nav-patients').click();
    await expect(page.getByTestId('patients-page')).toBeVisible();
    await page.getByTestId('nav-settings').click();
    await page.getByTestId('settings-tab-account').click();
    await expect(page.getByTestId('profile-name-input')).toHaveValue(`${original} Jr`);
    await page.getByTestId('profile-name-input').fill(original);
    await page.getByTestId('save-bar-save').click();
    await expect(page.getByTestId('save-bar')).toHaveCount(0);
  });
});
