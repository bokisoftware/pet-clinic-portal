import { expect, test } from '@playwright/test';
import { apiAs, freeSlotStart } from '../../fixtures/api.js';
import { loginViaUi } from '../../fixtures/auth.js';
import { clinic, pet, user } from '../../fixtures/seed.js';

test.describe('triage', () => {
  test('an urgent reason shows an urgent badge for the vet', async ({ page }) => {
    const mia = await apiAs('miaWalker');
    const booked = await mia.post('/api/v1/appointments', {
      data: {
        petId: pet('max').id,
        vetUserId: user('annJames').id,
        startsAt: await freeSlotStart(mia, clinic('northPaws').slug, user('annJames').id, 30, 1),
        durationMinutes: 30,
        reason: 'Coughing and short of breath',
      },
    });
    expect(booked.status()).toBe(201);
    const appointment = (await booked.json()) as {
      id: string;
      urgency: string | null;
      triageNote: string | null;
    };
    expect(appointment.urgency).toBe('urgent');
    await mia.dispose();

    await loginViaUi(page, 'annJames');
    await page.goto(`/clinic/appointments/${appointment.id}`);
    await expect(page.getByTestId('appointment-urgency')).toHaveText('urgent');
    await expect(page.getByTestId('appointment-triage-note')).toContainText('breathing');
  });
});
