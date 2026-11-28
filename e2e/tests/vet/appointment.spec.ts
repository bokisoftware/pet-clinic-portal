import { expect, test } from '@playwright/test';
import { apiAs } from '../../fixtures/api.js';
import { loginViaUi } from '../../fixtures/auth.js';
import { manifest, pet } from '../../fixtures/seed.js';

const url = (key: string) => `/clinic/appointments/${manifest().appointments[key]}`;

test.describe('vet appointment actions', () => {
  test('confirm a requested appointment, then complete it', async ({ page }) => {
    await loginViaUi(page, 'annJames');
    await page.goto(url('maxFollowUpRequested'));
    await expect(page.getByTestId('appointment-status')).toHaveText('requested');
    await expect(page.getByTestId('appointment-triage-note')).toBeVisible();
    await page.getByTestId('confirm-button').click();
    await expect(page.getByTestId('appointment-status')).toHaveText('confirmed');
    await expect(page.getByTestId('tab-visit-notes')).toBeVisible();
    await expect(page.getByTestId('tab-invoice')).toHaveCount(0);
    const ann = await apiAs('annJames');
    const noted = await ann.post(`/api/v1/pets/${pet('max').id}/records`, {
      data: { kind: 'note', occurredAt: new Date().toISOString(), data: { text: 'Examined, no findings.' } },
    });
    expect(noted.status()).toBe(201);
    await page.getByTestId('complete-button').click();
    await expect(page.getByTestId('appointment-status')).toHaveText('completed');
    await expect(page.getByTestId('confirm-button')).toHaveCount(0);
    await expect(page.getByTestId('cancel-button')).toHaveCount(0);
    await expect(page.getByTestId('tab-invoice')).toBeVisible();
  });

  test('only the assigned vet can complete; a colleague can still mark no-show', async ({ page }) => {
    await loginViaUi(page, 'annJames');
    await page.goto(url('lunaCheckupConfirmed'));
    await expect(page.getByTestId('appointment-status')).toHaveText('confirmed');
    await expect(page.getByTestId('complete-button')).toHaveCount(0);
    await expect(page.getByTestId('tab-visit-notes')).toHaveCount(0);
    await page.getByTestId('no-show-button').click();
    await expect(page.getByTestId('appointment-status')).toHaveText('no show');
  });

  test('cancelling as staff requires a reason and shows it', async ({ page }) => {
    await loginViaUi(page, 'lauraMiller');
    await page.goto(`/clinic/appointments/${manifest().appointments['biscuitDentalConfirmed']}`);
    await page.getByTestId('cancel-button').click();
    await expect(page.getByTestId('confirm-cancel-button')).toBeDisabled();
    await page.getByTestId('cancel-reason-input').fill('Equipment maintenance');
    await page.getByTestId('confirm-cancel-button').click();
    await expect(page.getByTestId('appointment-status')).toHaveText('cancelled');
    await expect(page.getByTestId('appointment-cancel-reason')).toHaveText('Equipment maintenance');
    await expect(page.getByTestId('cancel-button')).toHaveCount(0);
  });

  test('opens the patient from the appointment header', async ({ page }) => {
    await loginViaUi(page, 'annJames');
    await page.goto(url('maxFollowUpRequested'));
    await page.getByTestId('patient-link').click();
    await expect(page.getByTestId('patient-detail-page')).toBeVisible();
    await expect(page.getByTestId('patient-name')).toHaveText(pet('max').name);
  });

  test("a vet from another clinic cannot open this clinic's appointment", async ({ page }) => {
    await loginViaUi(page, 'williamClark');
    await page.goto(`/clinic/appointments/${manifest().appointments['maxFollowUpRequested']}`);
    await expect(page.getByTestId('error-state')).toBeVisible();
    await expect(page.getByTestId('appointment-pet-name')).toHaveCount(0);
  });
});
