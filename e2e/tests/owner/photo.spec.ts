import { pickInUploadSheet, uploadInSheet } from '../../fixtures/uploads.js';
import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { pet } from '../../fixtures/seed.js';

test.describe('pet photos', () => {
  test('a seeded photo shows on the list and the detail page', async ({ page }) => {
    await loginViaUi(page, 'miaWalker');
    await page.getByTestId('nav-pets').click();
    const card = page.getByTestId('pet-item').filter({ hasText: pet('max').name });
    await expect(card.getByTestId('pet-photo-img')).toBeVisible();
    await card.getByTestId('pet-link').click();
    await expect(page.getByTestId('pet-photo-panel').getByTestId('pet-photo-img')).toBeVisible();
    await expect(page.getByTestId('upload-photo-button')).toHaveAttribute('aria-label', 'Replace photo');
  });

  test('owner uploads, sees, and removes a photo; a non-image is refused', async ({ page }) => {
    await loginViaUi(page, 'noahReed');
    await page.getByTestId('nav-pets').click();
    await page
      .getByTestId('pet-item')
      .filter({ hasText: pet('rocky').name })
      .getByTestId('pet-link')
      .click();
    const panel = page.getByTestId('pet-photo-panel');
    await expect(panel.getByTestId('pet-photo-img')).toBeVisible();
    await page.getByTestId('pet-actions-button').click();
    await page.getByTestId('remove-photo-button').click();
    await expect(panel.getByTestId('pet-avatar')).toHaveAttribute('data-has-photo', 'false');

    await page.getByTestId('upload-photo-button').click();
    await pickInUploadSheet(page, 'fixtures/assets/not-an-image.svg');
    await expect(page.getByTestId('upload-sheet')).toContainText('You can only upload');
    await uploadInSheet(page, 'fixtures/assets/rocky.png', true);
    await expect(page.getByTestId('upload-sheet')).toHaveCount(0);
    await expect(panel.getByTestId('pet-photo-img')).toBeVisible();
    await expect(page.getByTestId('upload-photo-button')).toHaveAttribute('aria-label', 'Replace photo');

    await page.goto(page.url().replace(/\/pets\/.*$/, '/pets'));
    await expect(
      page
        .getByTestId('pet-item')
        .filter({ hasText: pet('rocky').name })
        .getByTestId('pet-photo-img'),
    ).toBeVisible();

    await page
      .getByTestId('pet-item')
      .filter({ hasText: pet('rocky').name })
      .getByTestId('pet-link')
      .click();
    await page.getByTestId('pet-actions-button').click();
    await page.getByTestId('remove-photo-button').click();
    await expect(panel.getByTestId('pet-avatar')).toHaveAttribute('data-has-photo', 'false');
    await expect(page.getByTestId('upload-photo-button')).toHaveAttribute('aria-label', 'Upload photo');
  });

  test('staff see the photo in the patient list and on the patient page', async ({ page }) => {
    await loginViaUi(page, 'annJames');
    await page.getByTestId('nav-patients').click();
    await page.getByTestId('patient-search-input').fill('Mia Walker');
    const row = page.getByTestId('patient-item').filter({ hasText: pet('max').name });
    await expect(row.getByTestId('pet-photo-img')).toBeVisible();
    await row.getByTestId('patient-link').click();
    await expect(page.getByTestId('pet-photo-panel').getByTestId('pet-photo-img')).toBeVisible();
    await expect(page.getByTestId('remove-photo-button')).toHaveCount(0);
  });
});
