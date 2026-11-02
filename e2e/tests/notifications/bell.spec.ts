import { expect, test } from '@playwright/test';
import { apiAs, freeSlotStart } from '../../fixtures/api.js';
import { loginViaUi } from '../../fixtures/auth.js';
import { clinic, pet, user } from '../../fixtures/seed.js';

test.describe('notification bell', () => {
  test('a vet sees a booking arrive live, opens it, and lands on the appointment', async ({ browser }) => {
    const vetContext = await browser.newContext();
    const vetPage = await vetContext.newPage();
    await loginViaUi(vetPage, 'benCarter');
    await expect(vetPage.getByTestId('notification-bell')).toBeVisible();
    const badge = vetPage.getByTestId('notification-badge');
    const benApi = await apiAs('benCarter');
    const before = (
      (await (await benApi.get('/api/v1/notifications/unread-count')).json()) as { count: number }
    ).count;
    await benApi.dispose();
    if (before === 0) await expect(badge).toBeHidden();
    else await expect(badge).toHaveText(String(before));

    const mia = await apiAs('miaWalker');
    const booked = await mia.post('/api/v1/appointments', {
      data: {
        petId: pet('max').id,
        vetUserId: user('benCarter').id,
        startsAt: await freeSlotStart(mia, clinic('northPaws').slug, user('benCarter').id, 30, 4),
        durationMinutes: 30,
        reason: 'Limping after walks',
      },
    });
    expect(booked.status()).toBe(201);
    const appointment = (await booked.json()) as { id: string };

    await expect(badge).toHaveText(String(before + 1));
    await vetPage.getByTestId('notification-bell').click();
    const item = vetPage.getByTestId('notification-item').first();
    await expect(item).toContainText(pet('max').name);
    await item.click();
    await expect(vetPage).toHaveURL(/\/clinic\/appointments\/[0-9A-Za-z]{1,22}$/);
    expect(vetPage.url()).not.toContain(appointment.id);
    await expect(vetPage.getByTestId('appointment-page')).toBeVisible();
    await expect(vetPage.getByTestId('appointment-reason')).toHaveText('Limping after walks');
    if (before === 0) await expect(badge).toBeHidden();
    else await expect(badge).toHaveText(String(before));

    await mia.dispose();
    await vetContext.close();
  });

  test('mark all read clears the badge', async ({ page }) => {
    await loginViaUi(page, 'anaNovak');
    await expect(page.getByTestId('notification-badge')).toBeVisible();
    await page.getByTestId('notification-bell').click();
    await page.getByTestId('notification-mark-all-read').click();
    await expect(page.getByTestId('notification-badge')).toBeHidden();
  });
});
