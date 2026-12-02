import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { manifest, seedAll, seedUser } from '../../helpers/seed.js';

describe('notifications API', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
  });

  const url = (p = '') => `/api/v1/notifications${p}`;

  it('GET /notifications: 200 with only my inbox, newest first; 401 without a token', async () => {
    const res = await app.inject({ method: 'GET', url: url(), headers: authHeader(app, 'miaWalker') });
    expect(res.statusCode).toBe(200);
    const items: { id: string; recipientUserId: string; createdAt: string }[] = res.json().items;
    expect(items.map((n) => n.id).sort()).toEqual(
      [manifest().notifications['miaVaccinationDue'], manifest().notifications['miaCompleted']].sort(),
    );
    expect(items.every((n) => n.recipientUserId === seedUser('miaWalker').id)).toBe(true);
    expect(items[0]!.createdAt >= items[1]!.createdAt).toBe(true);
    expect(res.json().nextCursor).toBeNull();
    expect((await app.inject({ method: 'GET', url: url() })).statusCode).toBe(401);
  });

  it('GET /notifications?unreadOnly&limit: filters and paginates with a cursor', async () => {
    const unread = await app.inject({
      method: 'GET',
      url: url('?unreadOnly=true'),
      headers: authHeader(app, 'miaWalker'),
    });
    expect(unread.json().items.map((n: { id: string }) => n.id)).toEqual([
      manifest().notifications['miaVaccinationDue'],
    ]);
    const page1 = await app.inject({
      method: 'GET',
      url: url('?limit=1'),
      headers: authHeader(app, 'miaWalker'),
    });
    expect(page1.json().items).toHaveLength(1);
    expect(page1.json().nextCursor).not.toBeNull();
    const page2 = await app.inject({
      method: 'GET',
      url: url(`?limit=1&cursor=${encodeURIComponent(page1.json().nextCursor)}`),
      headers: authHeader(app, 'miaWalker'),
    });
    expect(page2.json().items).toHaveLength(1);
    expect(page2.json().items[0].id).not.toBe(page1.json().items[0].id);
    expect(page2.json().nextCursor).toBeNull();
  });

  it('GET /notifications/unread-count: matches section 16.3 for every seeded account', async () => {
    for (const [key, u] of Object.entries(manifest().users)) {
      const res = await app.inject({
        method: 'GET',
        url: url('/unread-count'),
        headers: authHeader(app, key),
      });
      expect(res.statusCode, key).toBe(200);
      expect(res.json().count, key).toBe(u.expectedUnread);
    }
  });

  it("POST /notifications/:id/read: 200 for mine and the count drops; 403 for someone else's; 403 for an unknown id", async () => {
    const mine = manifest().notifications['miaVaccinationDue']!;
    const res = await app.inject({
      method: 'POST',
      url: url(`/${mine}/read`),
      headers: authHeader(app, 'miaWalker'),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().readAt).not.toBeNull();
    expect(
      (
        await app.inject({ method: 'GET', url: url('/unread-count'), headers: authHeader(app, 'miaWalker') })
      ).json().count,
    ).toBe(0);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: url(`/${manifest().notifications['annRequested']}/read`),
          headers: authHeader(app, 'miaWalker'),
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: url('/00000000-0000-4000-8000-000000000000/read'),
          headers: authHeader(app, 'miaWalker'),
        })
      ).statusCode,
    ).toBe(403);
  });

  it('POST /notifications/read-all: marks only mine', async () => {
    const res = await app.inject({
      method: 'POST',
      url: url('/read-all'),
      headers: authHeader(app, 'annJames'),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ marked: 1 });
    expect(
      (
        await app.inject({ method: 'GET', url: url('/unread-count'), headers: authHeader(app, 'annJames') })
      ).json().count,
    ).toBe(0);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: url('/unread-count'),
          headers: authHeader(app, 'williamClark'),
        })
      ).json().count,
    ).toBe(1);
  });

  it('booking through the API creates an appointment.requested notification for the vet (persisted)', async () => {
    const before = (
      await app.inject({ method: 'GET', url: url('/unread-count'), headers: authHeader(app, 'benCarter') })
    ).json().count;
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + 7);
    while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
    const startsAt = `${d.toISOString().slice(0, 10)}T10:00:00.000Z`;
    const booked = await app.inject({
      method: 'POST',
      url: '/api/v1/appointments',
      payload: {
        petId: manifest().pets['max']!.id,
        vetUserId: seedUser('benCarter').id,
        startsAt,
        durationMinutes: 30,
        reason: 'Check',
      },
      headers: authHeader(app, 'miaWalker'),
    });
    expect(booked.statusCode).toBe(201);
    const after = await app.inject({
      method: 'GET',
      url: url('?unreadOnly=true'),
      headers: authHeader(app, 'benCarter'),
    });
    expect(after.json().items).toHaveLength(before + 1);
    expect(after.json().items[0]).toMatchObject({
      kind: 'appointment.requested',
      data: { appointmentId: booked.json().id, petId: manifest().pets['max']!.id },
    });
  });
});
