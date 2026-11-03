import { expect, test, type Page } from '@playwright/test';
import { loginViaUi } from '../../fixtures/auth.js';
import { manifest, pet } from '../../fixtures/seed.js';

async function nextWeek(page: Page): Promise<void> {
  const loaded = page.waitForResponse((response) => response.url().includes('/api/v1/appointments?'));
  await page.getByTestId('next-button').click();
  await loaded;
  await expect(page.getByTestId('schedule-refreshing')).toHaveCount(0);
}

test.describe('vet schedule', () => {
  test('shows my appointments for the week and the whole clinic on request', async ({ page }) => {
    await loginViaUi(page, 'annJames');
    await page.getByTestId('nav-schedule').click();
    await expect(page.getByTestId('schedule-page')).toBeVisible();
    await page.getByTestId('view-week-button').click();
    await expect(page.getByTestId('day-view')).toHaveCount(7);

    const maxCard = page.locator(
      `[data-testid="appointment-item"][data-appointment-id="${manifest().appointments['maxFollowUpRequested']}"]`,
    );
    for (let i = 0; i < 3 && (await maxCard.count()) === 0; i++) await nextWeek(page);
    await expect(maxCard).toBeVisible();
    await expect(maxCard).toContainText(pet('max').name);
    await expect(maxCard.getByTestId('appointment-urgency')).toHaveText('soon');
    await expect(maxCard).toHaveAttribute('data-status', /requested|confirmed|completed/);

    const today = page.getByTestId('today-button');
    if (await today.isEnabled()) await today.click();
    const clinicLoaded = page.waitForResponse(
      (response) => response.url().includes('/api/v1/appointments?') && !response.url().includes('mine=true'),
    );
    await page.getByTestId('scope-clinic-button').click();
    await clinicLoaded;
    const lunaCard = page.locator(
      `[data-testid="appointment-item"][data-appointment-id="${manifest().appointments['lunaCheckupConfirmed']}"]`,
    );
    for (let i = 0; i < 3 && (await lunaCard.count()) === 0; i++) await nextWeek(page);
    await expect(lunaCard).toBeVisible();
    await expect(lunaCard).toContainText('Dr. Ben Carter');
  });

  test('day view navigates one day at a time', async ({ page }) => {
    await loginViaUi(page, 'williamClark');
    await page.getByTestId('nav-schedule').click();
    await page.getByTestId('view-day-button').click();
    await expect(page.getByTestId('day-view')).toHaveCount(1);
    const first = await page.getByTestId('day-view').getAttribute('data-date');
    await page.getByTestId('next-button').click();
    await expect(page.getByTestId('day-view')).not.toHaveAttribute('data-date', first ?? '');
  });
});
