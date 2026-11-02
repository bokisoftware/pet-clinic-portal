import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { clinic, pet } from '../../fixtures/seed.js';

test.describe('owner home', () => {
  test('shows my pets, what is booked and what is due, and starts a booking', async ({ page }) => {
    await loginViaUi(page, 'miaWalker');
    await page.getByTestId('nav-home').click();
    await expect(page).toHaveURL(`/portal/${clinic('northPaws').slug}/home`);
    await expect(page.getByTestId('home-page')).toBeVisible();
    await expect(page.getByTestId('home-pets')).toContainText(pet('max').name);
    await expect(page.getByTestId('home-pets')).not.toContainText(pet('luna').name);
    await expect(page.getByTestId('home-upcoming')).toBeVisible();
    await expect(page.getByTestId('home-due')).toBeVisible();

    await page
      .getByTestId('home-pet-item')
      .filter({ hasText: pet('max').name })
      .click();
    await expect(page.getByTestId('pet-detail-name')).toHaveText(pet('max').name);
    await expect(page.getByTestId('pet-weight')).toBeVisible();

    await page.getByTestId('nav-home').click();
    await page.getByTestId('home-book-button').click();
    await expect(page.getByTestId('book-appointment-page')).toBeVisible();
  });
});
