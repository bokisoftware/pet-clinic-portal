import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { clinic, pet } from '../../fixtures/seed.js';

test.describe('owner pets', () => {
  test('lists only my pets and opens a detail page', async ({ page }) => {
    await loginViaUi(page, 'miaWalker');
    await page.getByTestId('nav-pets').click();
    await expect(page.getByTestId('pet-list-page')).toBeVisible();
    await expect(page.getByTestId('pet-item')).toHaveCount(2);
    await expect(page.getByTestId('pet-list-page')).toContainText(pet('max').name);
    await expect(page.getByTestId('pet-list-page')).toContainText('Pepper');
    await expect(page.getByTestId('pet-list-page')).not.toContainText(pet('luna').name);

    await page
      .getByTestId('pet-item')
      .filter({ hasText: pet('max').name })
      .getByTestId('pet-link')
      .click();
    await expect(page).toHaveURL(/\/portal\/[^/]+\/pets\/[0-9A-Za-z]{1,22}$/);
    expect(page.url()).not.toContain(pet('max').id);
    await expect(page.getByTestId('pet-detail-name')).toHaveText(pet('max').name);
    await page.getByTestId('tab-about').click();
    await expect(page.getByTestId('pet-about')).toContainText('Labrador Retriever');
  });

  test('adds, edits and archives a pet', async ({ page }) => {
    await loginViaUi(page, 'noahReed');
    const name = `Pixel ${Date.now()}`;

    await page.getByTestId('nav-pets').click();
    await page.getByTestId('add-pet-button').click();
    await expect(page.getByTestId('pet-form-dialog')).toBeVisible();
    await page.getByTestId('pet-name-input').fill(name);
    await page.getByTestId('pet-species-select').selectOption('cat');
    await page.getByTestId('pet-sex-select').selectOption('female');
    await page.getByTestId('pet-breed-input').fill('Siamese');
    await page.getByTestId('pet-birth-date-input').fill('02/10/2024');
    await page.getByTestId('save-pet-button').click();
    await expect(page.getByTestId('pet-form-dialog')).toHaveCount(0);
    const card = page.getByTestId('pet-item').filter({ hasText: name });
    await expect(card).toBeVisible();

    await card.getByTestId('pet-link').click();
    await expect(page.getByTestId('pet-detail-name')).toHaveText(name);
    await page.getByTestId('tab-about').click();
    await page.getByTestId('edit-pet-button').click();
    await expect(page.getByTestId('pet-breed-input')).toHaveCount(0);
    await page.getByTestId('pet-name-input').fill(`${name} II`);
    await page.getByTestId('save-pet-button').click();
    await expect(page.getByTestId('pet-detail-name')).toHaveText(`${name} II`);

    await page.getByTestId('pet-actions-button').click();
    await page.getByTestId('archive-pet-button').click();
    await expect(page.getByTestId('confirm-dialog')).toBeVisible();
    await page.getByTestId('confirm-button').click();
    await expect(page).toHaveURL(/\/portal\/[^/]+\/pets$/);
    await expect(page.getByTestId('pet-item').filter({ hasText: name })).toHaveCount(0);
    await expect(page.getByTestId('pet-item').filter({ hasText: pet('rocky').name })).toHaveCount(1);
  });

  test('shows the API validation error on the field (future birth date)', async ({ page }) => {
    await loginViaUi(page, 'noahReed');
    await page.getByTestId('nav-pets').click();
    await page.getByTestId('add-pet-button').click();
    await page.getByTestId('pet-name-input').fill('Future');
    await page.getByTestId('pet-birth-date-input').fill('01/01/2999');
    await page.getByTestId('save-pet-button').click();
    await expect(page.getByTestId('pet-form-dialog')).toContainText('Cannot be in the future');
  });

  test("a direct link to another owner's pet shows an error, not the pet", async ({ page }) => {
    await loginViaUi(page, 'samRiversNorth');
    await page.goto(`/portal/${clinic('northPaws').slug}/pets/${pet('max').id}`);
    await expect(page.getByTestId('error-state')).toBeVisible();
    await expect(page.getByTestId('pet-detail-name')).toHaveCount(0);
  });
});
