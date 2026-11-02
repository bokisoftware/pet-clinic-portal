import { expect, test } from '@playwright/test';

test.describe('public sign-up and demo accounts', () => {
  test('a new clinic signs up, lands on Today and manages its settings', async ({ page }) => {
    const stamp = Date.now();
    await page.goto('/');
    await page.getByTestId('signup-link').click();
    await expect(page).toHaveURL('/signup');
    await page.getByTestId('signup-clinicName-input').fill(`Harbour Vets ${stamp}`);
    await page.getByTestId('signup-address-input').fill('7 Quay Street');
    await page.getByTestId('signup-displayName-input').fill('Dr. Iva Horvat');
    await page.getByTestId('signup-email-input').fill(`iva.${stamp}@test.com`);
    await page.getByTestId('signup-password-input').fill('short');
    await page.getByTestId('signup-button').click();
    await expect(page.getByText('At least 8 characters')).toBeVisible();
    await page.getByTestId('signup-password-input').fill('Passw0rd!');
    await page.getByTestId('signup-button').click();

    await expect(page).toHaveURL('/clinic/today');
    await expect(page.getByTestId('shell-user-name')).toHaveText('Dr. Iva Horvat');
    await page.getByTestId('nav-settings').click();
    await expect(page.getByTestId('clinic-name-input')).toHaveValue(`Harbour Vets ${stamp}`);
    await expect(page.getByTestId('clinic-slug-input')).toHaveValue(`harbour-vets-${stamp}`);
    await expect(page.getByTestId('clinic-name-input')).toBeEnabled();
    await expect(page.getByTestId('add-vet-button')).toBeVisible();
  });

  test('the same vet email cannot sign up twice', async ({ page }) => {
    await page.goto('/signup');
    await page.getByTestId('signup-clinicName-input').fill(`Duplicate ${Date.now()}`);
    await page.getByTestId('signup-address-input').fill('1 Road');
    await page.getByTestId('signup-displayName-input').fill('Dr. Copy');
    await page.getByTestId('signup-email-input').fill('ana.novak@test.com');
    await page.getByTestId('signup-password-input').fill('Passw0rd!');
    await page.getByTestId('signup-button').click();
    await expect(page.getByText('Already in use')).toBeVisible();
    await expect(page).toHaveURL('/signup');
  });

  test('a demo account logs in with one click on the staff and owner portals', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('demo-account-button').click();
    await page.getByTestId('demo-account-option').filter({ hasText: 'Dr. Ben Carter' }).click();
    await expect(page).toHaveURL('/clinic/today');
    await page.getByTestId('logout-button').click();

    await page.goto('/portal/north-paws');
    await page.getByTestId('demo-account-button').click();
    await page.getByTestId('demo-account-option').filter({ hasText: 'Mia Walker' }).click();
    await expect(page).toHaveURL('/portal/north-paws/home');
  });
});
