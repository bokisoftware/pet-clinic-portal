import { expect, test } from '@playwright/test';
import { apiAs, freeSlotStart } from '../../fixtures/api.js';
import { clinic, pet, user } from '../../fixtures/seed.js';

test.describe('api: appointment status machine', () => {
  test('requested → confirmed → completed; terminal states refuse further transitions with 409', async () => {
    const mia = await apiAs('miaWalker');
    const ben = await apiAs('benCarter');
    const booked = await mia.post('/api/v1/appointments', {
      data: {
        petId: pet('max').id,
        vetUserId: user('benCarter').id,
        startsAt: await freeSlotStart(mia, clinic('northPaws').slug, user('benCarter').id, 15, 2),
        durationMinutes: 15,
        reason: 'API status machine',
      },
    });
    expect(booked.status()).toBe(201);
    const { id } = (await booked.json()) as { id: string };

    expect((await ben.post(`/api/v1/appointments/${id}/complete`)).status()).toBe(409);
    expect((await ben.post(`/api/v1/appointments/${id}/no-show`)).status()).toBe(409);
    expect((await ben.post(`/api/v1/appointments/${id}/confirm`)).status()).toBe(200);
    expect((await ben.post(`/api/v1/appointments/${id}/confirm`)).status()).toBe(409);
    expect((await ben.post(`/api/v1/appointments/${id}/complete`)).status()).toBe(400);
    const noted = await ben.post(`/api/v1/pets/${pet('max').id}/records`, {
      data: { kind: 'note', occurredAt: new Date().toISOString(), data: { text: 'Examined, no findings.' } },
    });
    expect(noted.status()).toBe(201);
    const done = await ben.post(`/api/v1/appointments/${id}/complete`);
    expect(done.status()).toBe(200);
    expect(((await done.json()) as { status: string }).status).toBe('completed');
    expect((await ben.post(`/api/v1/appointments/${id}/cancel`, { data: { reason: 'late' } })).status()).toBe(
      409,
    );
    expect((await mia.post(`/api/v1/appointments/${id}/cancel`, { data: {} })).status()).toBe(409);

    await mia.dispose();
    await ben.dispose();
  });

  test('requested → cancelled by the owner; staff cancellation needs a reason', async () => {
    const mia = await apiAs('miaWalker');
    const ann = await apiAs('annJames');
    const booked = await mia.post('/api/v1/appointments', {
      data: {
        petId: pet('max').id,
        vetUserId: user('benCarter').id,
        startsAt: await freeSlotStart(mia, clinic('northPaws').slug, user('benCarter').id, 15, 3),
        durationMinutes: 15,
        reason: 'API cancel',
      },
    });
    expect(booked.status()).toBe(201);
    const { id } = (await booked.json()) as { id: string };
    expect((await ann.post(`/api/v1/appointments/${id}/cancel`, { data: {} })).status()).toBe(400);
    const cancelled = await mia.post(`/api/v1/appointments/${id}/cancel`, { data: {} });
    expect(cancelled.status()).toBe(200);
    expect(((await cancelled.json()) as { status: string }).status).toBe('cancelled');
    expect((await ann.post(`/api/v1/appointments/${id}/confirm`)).status()).toBe(409);
    await mia.dispose();
    await ann.dispose();
  });
});
