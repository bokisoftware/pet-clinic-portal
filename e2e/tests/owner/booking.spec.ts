import { expect, test, type Page } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { clinic, pet, user } from '../../fixtures/seed.js';

function mondayTwoWeeksOut(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 14);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

async function chooseVetAndDay(page: Page, vetKey: string): Promise<void> {
  await page.locator(`[data-testid="staff-item"][data-vet-id="${user(vetKey).id}"]`).click();
  await page.getByTestId('booking-next-button').click();
  const [year, month, day] = mondayTwoWeeksOut().split('-');
  await page.getByTestId('date-input').fill(`${month}/${day}/${year}`);
}

async function finishBooking(page: Page, reason: string): Promise<void> {
  await page.getByTestId('booking-next-button').click();
  await page.getByTestId('reason-input').fill(reason);
  await page.getByTestId('booking-next-button').click();
  await expect(page.getByTestId('booking-review')).toContainText(reason);
  await page.getByTestId('book-button').click();
  await expect(page).toHaveURL(/\/portal\/[^/]+\/appointments$/);
}

test.describe('owner booking', () => {
  test('books a slot with a vet (pet → vet → time → reason → review) and then cancels it', async ({
    page,
  }) => {
    await loginViaUi(page, 'samRiversSouth');
    await page.getByTestId('nav-appointments').click();
    await expect(page.getByTestId('appointments-page')).toBeVisible();
    const upcoming = page.getByTestId('appointments-upcoming').getByTestId('appointment-item');

    await page.getByTestId('new-appointment-button').click();
    await expect(page.getByTestId('book-appointment-page')).toBeVisible();
    await expect(page.locator('[data-testid="pet-option"][aria-checked="true"]')).toHaveAttribute(
      'data-pet-id',
      pet('biscuit').id,
    );
    await page.getByTestId('booking-next-button').click();
    await chooseVetAndDay(page, 'williamClark');
    await page.getByTestId('duration-select').selectOption('30');
    const slots = page.getByTestId('slot-item');
    await expect(slots.first()).toBeVisible();
    await slots.first().click();
    await finishBooking(page, 'Nail trim and check-up');

    const mine = upcoming.filter({ hasText: 'Nail trim and check-up' });
    await expect(mine).toHaveCount(1);
    await expect(mine.getByTestId('appointment-status')).toHaveText('requested');

    await mine.getByTestId('cancel-appointment-button').click();
    await page.getByTestId('confirm-button').click();
    await expect(mine).toHaveCount(0);

    await page.getByTestId('tab-past').click();
    await expect(page).toHaveURL(/tab=past/);
    await expect(
      page
        .getByTestId('appointments-past')
        .getByTestId('appointment-item')
        .filter({ hasText: 'Nail trim and check-up' })
        .getByTestId('appointment-status'),
    ).toHaveText('cancelled');
  });

  test('a booked slot disappears from availability for that vet', async ({ page }) => {
    await loginViaUi(page, 'miaWalker');
    await page.goto(`/portal/${clinic('northPaws').slug}/appointments/new`);
    await page.getByTestId('booking-next-button').click();
    await chooseVetAndDay(page, 'annJames');
    const slot = page.getByTestId('slot-item').nth(2);
    await expect(slot).toBeVisible();
    const startsAt = await slot.getAttribute('data-starts-at');
    expect(startsAt).not.toBeNull();
    await slot.click();
    await finishBooking(page, 'Ear re-check');

    await page.getByTestId('new-appointment-button').click();
    await page.getByTestId('booking-next-button').click();
    await chooseVetAndDay(page, 'annJames');
    await expect(page.getByTestId('slot-item').first()).toBeVisible();
    await expect(page.locator(`[data-testid="slot-item"][data-starts-at="${startsAt}"]`)).toHaveCount(0);
  });
});
