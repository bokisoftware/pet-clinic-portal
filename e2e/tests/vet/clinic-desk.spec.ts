import { expect, test, type Page } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { clinic } from '../../fixtures/seed.js';

async function pickFirstFreeSlot(page: Page): Promise<void> {
  const sheet = page.getByTestId('vet-booking-dialog');
  for (let day = 0; day < 7; day++) {
    const slot = sheet.getByTestId('slot-item').first();
    const empty = sheet.getByTestId('slot-picker-empty');
    await expect(slot.or(empty)).toBeVisible();
    if (await slot.isVisible()) {
      await slot.click();
      return;
    }
    await sheet.getByTestId('next-day-button').click();
  }
  throw new Error('no free slot within a week');
}

test.describe('clinic desk', () => {
  test('a vet adds a new client with a patient, books them by phone, and the client activates the portal', async ({
    page,
    browser,
  }) => {
    const stamp = Date.now().toString(36);
    const petName = `Pip ${stamp}`;
    await loginViaUi(page, 'annJames');
    await page.goto('/clinic/patients');
    await page.getByTestId('add-patient-button').click();
    const form = page.getByTestId('patient-form-dialog');
    await form.getByTestId('client-input').fill(`Brian ${stamp}`);
    await page.getByTestId('new-client-option').click();
    await form.getByTestId('client-email-input').fill(`ivo.${stamp}@test.com`);
    await form.getByTestId('client-phone-input').fill('+49 30 5550');
    await form.getByTestId('pet-name-input').fill(petName);
    await form.getByTestId('pet-species-select').selectOption('cat');
    await form.getByTestId('save-patient-button').click();
    await expect(page.getByTestId('patient-name')).toHaveText(petName);

    await page.getByTestId('book-appointment-button').click();
    await pickFirstFreeSlot(page);
    await page.getByTestId('booking-reason-input').fill('First visit, booked by phone');
    await page.getByTestId('book-appointment-submit').click();
    await expect(page).toHaveURL(/\/clinic\/appointments\/[1-9A-Za-z]+$/);
    await expect(page.getByTestId('appointment-status')).toHaveText('confirmed');

    await page.getByTestId('patient-link').click();
    await page.getByTestId('patient-actions-button').click();
    await page.getByTestId('invite-owner-button').click();
    const link = await page.getByTestId('invite-link-input').inputValue();
    expect(new URL(link).pathname).toBe(`/portal/${clinic('northPaws').slug}/activate`);

    const client = await browser.newContext();
    const portal = await client.newPage();
    await portal.goto(new URL(link).pathname + new URL(link).search);
    await portal.getByTestId('password-input').fill('tall-otter-sails-42');
    await portal.getByTestId('activate-button').click();
    await expect(portal).toHaveURL(`/portal/${clinic('northPaws').slug}/home`);
    await expect(portal.getByText(petName).first()).toBeVisible();
    await client.close();

    await page.reload();
    await page.getByTestId('patient-actions-button').click();
    await expect(page.getByTestId('import-records-button')).toBeVisible();
    await expect(page.getByTestId('invite-owner-button')).toHaveCount(0);
  });

  test('a vet books an existing patient from the schedule', async ({ page }) => {
    await loginViaUi(page, 'benCarter');
    await page.goto('/clinic/schedule');
    await page.getByTestId('new-appointment-button').click();
    const sheet = page.getByTestId('vet-booking-dialog');
    await sheet.getByTestId('booking-patient-input').fill('Max');
    await page.getByRole('listbox').getByRole('option').first().click();
    await pickFirstFreeSlot(page);
    await sheet.getByTestId('booking-reason-input').fill('Owner called about a cough');
    await sheet.getByTestId('book-appointment-submit').click();
    await expect(page.getByTestId('appointment-status')).toHaveText('confirmed');
    await expect(page.getByTestId('appointment-pet-name')).toHaveText('Max');
  });
});
