import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { pet } from '../../fixtures/seed.js';

test.describe('phone layout', () => {
  test('navigation is a drawer and forms open as full-screen pages that the back gesture closes', async ({
    page,
  }) => {
    await loginViaUi(page, 'miaWalker');
    await expect(page.getByTestId('logout-button')).toHaveCount(0);
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.getByTestId('logout-button')).toBeVisible();
    await page.getByTestId('nav-pets').click();
    await expect(page.getByTestId('pet-list-page')).toBeVisible();
    await expect(page.getByTestId('logout-button')).toHaveCount(0);

    await page
      .getByTestId('pet-item')
      .filter({ hasText: pet('max').name })
      .getByTestId('pet-link')
      .click();
    await expect(page.getByTestId('pet-detail-name')).toHaveText(pet('max').name);
    await page.getByTestId('tab-about').click();
    const petUrl = page.url();
    await page.getByTestId('edit-pet-button').click();
    const sheet = page.getByTestId('pet-form-dialog');
    await expect(sheet).toBeVisible();
    const box = await sheet.locator('.MuiDialog-paper').boundingBox();
    expect(box?.width).toBeCloseTo(page.viewportSize()?.width ?? 0, 0);
    await expect(sheet.getByRole('button', { name: 'Back' })).toBeVisible();

    await page.goBack();
    await expect(sheet).toHaveCount(0);
    expect(page.url()).toBe(petUrl);
  });

  test('the vet calendar becomes an agenda on a phone', async ({ page }) => {
    await loginViaUi(page, 'annJames');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByTestId('nav-schedule').click();
    await expect(page.getByTestId('schedule-page')).toBeVisible();
    await expect(page.getByTestId('day-view').or(page.getByTestId('schedule-empty'))).toBeVisible();
    await expect(page.locator('.calendar-grid')).toHaveCount(0);
  });
});
