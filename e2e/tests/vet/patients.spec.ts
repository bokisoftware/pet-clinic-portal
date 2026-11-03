import { expect, test } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { pet, user } from '../../fixtures/seed.js';

test.describe('vet patients', () => {
  test('lists the clinic patients, filters, opens a patient and adds a vaccination', async ({ page }) => {
    await loginViaUi(page, 'benCarter');
    await page.getByTestId('nav-patients').click();
    await expect(page.getByTestId('patients-page')).toBeVisible();
    await expect(page.getByTestId('patient-item').nth(13)).toBeVisible();
    await page.getByTestId('patient-search-input').fill(pet('rocky').name);
    await expect(page.getByTestId('patient-item')).toHaveCount(0);
    await page.getByTestId('patient-search-input').fill(user('miaWalker').displayName);
    await expect(page.getByTestId('patient-item')).toHaveCount(2);
    await expect(page).toHaveURL(/q=Mia/);

    await page
      .getByTestId('patient-item')
      .filter({ hasText: pet('max').name })
      .getByTestId('patient-link')
      .click();
    await expect(page.getByTestId('patient-detail-page')).toBeVisible();
    await expect(page.getByTestId('patient-name')).toHaveText(pet('max').name);
    await expect(page.getByTestId('patient-owner')).toContainText(user('miaWalker').displayName);
    await expect(page.getByTestId('patient-overview')).toBeVisible();
    await expect(page.getByTestId('patient-vaccination').first()).toBeVisible();

    await page.getByTestId('tab-records').click();
    await expect(page).toHaveURL(/tab=records/);
    const items = page.getByTestId('record-item');
    await expect(items.first()).toBeVisible();
    expect(await items.count()).toBeGreaterThanOrEqual(8);

    await page.getByTestId('add-record-button').click();
    await page.getByTestId('record-kind-select').selectOption('vaccination');
    await page.getByTestId('record-vaccine-input').fill('Leptospirosis');
    await page.getByTestId('record-next-due-input').fill('2027-01-15');
    await page.getByTestId('save-record-button').click();
    await expect(page.getByTestId('add-record-dialog')).toHaveCount(0);
    const added = items.filter({ hasText: 'Leptospirosis' });
    await expect(added).toHaveCount(1);

    await page.getByTestId('record-category-preventive').click();
    await expect(page.locator('[data-testid="record-item"]:not([data-kind="vaccination"])')).toHaveCount(0);
    await page.getByTestId('record-category-all').click();
    await expect(
      page.locator('[data-testid="record-item"]:not([data-kind="vaccination"])').first(),
    ).toBeVisible();
    await expect(added).toHaveCount(1);

    await page.getByTestId('tab-appointments').click();
    await expect(page.getByTestId('patient-appointment-row').first()).toBeVisible();
    await page.getByTestId('patient-appointment-row').first().click();
    await expect(page.getByTestId('appointment-pet-name')).toHaveText(pet('max').name);
  });

  test('adds a visit with a medication row', async ({ page }) => {
    await loginViaUi(page, 'williamClark');
    await page.goto(`/clinic/patients/${pet('rocky').id}?tab=records`);
    await page.getByTestId('add-record-button').click();
    await page.getByTestId('record-kind-select').selectOption('visit');
    await page.getByTestId('record-diagnosis-input').fill('Mild dermatitis');
    await page.getByTestId('add-medication-button').click();
    await page.getByTestId('visit-medication-name-input').fill('Medicated shampoo');
    await page.getByTestId('visit-medication-dosage-input').fill('Twice weekly');
    await page.getByTestId('visit-medication-days-input').fill('14');
    await page.getByTestId('save-record-button').click();
    await expect(page.getByTestId('add-record-dialog')).toHaveCount(0);
    await expect(page.getByTestId('record-item').filter({ hasText: 'Mild dermatitis' })).toHaveCount(1);
  });

  test('negative: a vet from clinic B cannot open a clinic A patient', async ({ page }) => {
    await loginViaUi(page, 'williamClark');
    await page.goto(`/clinic/patients/${pet('max').id}`);
    await expect(page.getByTestId('error-state')).toBeVisible();
    await expect(page.getByTestId('patient-name')).toHaveCount(0);
  });
});
