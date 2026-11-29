import { expect, test } from '@playwright/test';

test.describe('public sign-up', () => {
  test('a new clinic signs up, lands on Today and manages its settings', async ({ page }) => {
    const stamp = Date.now();
    await page.goto('/login');
    await page.getByTestId('signup-link').click();
    await expect(page).toHaveURL('/signup');
    await page.getByTestId('signup-clinicName-input').fill(`Harbour Vets ${stamp}`);
    await page.getByTestId('signup-address-input').fill('7 Quay Street');
    await page.getByTestId('signup-displayName-input').fill('Dr. Amy Hill');
    await page.getByTestId('signup-email-input').fill(`iva.${stamp}@test.com`);
    await page.getByTestId('signup-use-password').click();
    await page.getByTestId('signup-password-input').fill('short');
    await page.getByTestId('signup-button').click();
    await expect(page.getByText('At least 10 characters')).toBeVisible();
    await page.getByTestId('signup-password-input').fill('tall-otter-sails-42');
    await page.getByTestId('signup-button').click();

    await expect(page).toHaveURL('/clinic/today');
    await expect(page.getByTestId('shell-user-name')).toHaveText('Dr. Amy Hill');
    await page.getByTestId('nav-settings').click();
    await expect(page.getByTestId('clinic-name-input')).toHaveValue(`Harbour Vets ${stamp}`);
    await expect(page.getByTestId('clinic-slug-input')).toHaveValue(`harbour-vets-${stamp}`);
    await expect(page.getByTestId('clinic-name-input')).toBeEnabled();
    await page.getByTestId('settings-tab-team').click();
    await expect(page.getByTestId('add-vet-button')).toBeVisible();
  });

  test('signing up without a password logs nobody in and says to check the email', async ({ page }) => {
    const stamp = Date.now();
    await page.goto('/signup');
    await expect(page.getByTestId('signup-password-input')).toHaveCount(0);
    await page.getByTestId('signup-clinicName-input').fill(`Linkvale ${stamp}`);
    await page.getByTestId('signup-address-input').fill('3 Quay Street');
    await page.getByTestId('signup-displayName-input').fill('Dr. Nora Pass');
    await page.getByTestId('signup-email-input').fill(`nora.${stamp}@test.com`);
    await page.getByTestId('signup-button').click();
    await expect(page.getByTestId('link-sent')).toContainText(`nora.${stamp}@test.com`);
    await expect(page).toHaveURL('/signup');
  });

  test('the same vet email cannot sign up twice', async ({ page }) => {
    await page.goto('/signup');
    await page.getByTestId('signup-clinicName-input').fill(`Duplicate ${Date.now()}`);
    await page.getByTestId('signup-address-input').fill('1 Road');
    await page.getByTestId('signup-displayName-input').fill('Dr. Copy');
    await page.getByTestId('signup-email-input').fill('ann.james@test.com');
    await page.getByTestId('signup-use-password').click();
    await page.getByTestId('signup-password-input').fill('tall-otter-sails-42');
    await page.getByTestId('signup-button').click();
    await expect(page.getByText('Already in use')).toBeVisible();
    await expect(page).toHaveURL('/signup');
  });
});
