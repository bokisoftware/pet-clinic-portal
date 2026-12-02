import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '../../../src/db/schema/index.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { manifest, seedAll, seedClinic, seedPet, seedUser } from '../../helpers/seed.js';

describe('appointments home-care API', () => {
  let app: FastifyInstance;
  let completedId: string;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
    const [row] = await app.deps.db
      .insert(schema.appointments)
      .values({
        petId: seedPet('max').id,
        clinicId: seedClinic('northPaws').id,
        vetUserId: seedUser('benCarter').id,
        startsAt: new Date('2026-01-05T09:00:00.000Z'),
        endsAt: new Date('2026-01-05T09:30:00.000Z'),
        status: 'completed',
        reason: 'Ear scratching',
      })
      .returning();
    completedId = row!.id;
    const created = await app.inject({
      method: 'POST',
      url: `/api/v1/pets/${seedPet('max').id}/records`,
      headers: authHeader(app, 'benCarter'),
      payload: {
        kind: 'visit',
        occurredAt: '2026-01-05T09:20:00.000Z',
        data: {
          diagnosis: 'Otitis externa, left ear',
          medications: [{ name: 'Surolan', dosage: '3 drops twice daily', durationDays: 7 }],
        },
      },
    });
    expect(created.statusCode).toBe(201);
  });

  const url = (id: string) => `/api/v1/appointments/${id}/home-care/draft`;

  it('200 drafts dated instructions from the records of the visit for a vet of the clinic', async () => {
    const res = await app.inject({
      method: 'GET',
      url: url(completedId),
      headers: authHeader(app, 'benCarter'),
    });
    expect(res.statusCode).toBe(200);
    const text: string = res.json().text;
    expect(text.startsWith('Home care after the visit on 5 January 2026:')).toBe(true);
    expect(text).toContain('otitis externa, left ear');
    expect(text).toContain('Surolan: 3 drops twice daily');
    expect(text).toContain('When to come back');
  });

  it('403 owner; 404 vet of another clinic; 409 before the visit is completed; 401 anonymous', async () => {
    expect(
      (await app.inject({ method: 'GET', url: url(completedId), headers: authHeader(app, 'miaWalker') }))
        .statusCode,
    ).toBe(403);
    expect(
      (await app.inject({ method: 'GET', url: url(completedId), headers: authHeader(app, 'williamClark') }))
        .statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: url(manifest().appointments['maxFollowUpRequested']!),
          headers: authHeader(app, 'benCarter'),
        })
      ).statusCode,
    ).toBe(409);
    expect((await app.inject({ method: 'GET', url: url(completedId) })).statusCode).toBe(401);
  });

  it('the vet sends the edited text as a note record and the owner is notified', async () => {
    const draft = await app.inject({
      method: 'GET',
      url: url(completedId),
      headers: authHeader(app, 'benCarter'),
    });
    const text = `${draft.json().text}\n\nCall us any time.`;
    const sent = await app.inject({
      method: 'POST',
      url: `/api/v1/pets/${seedPet('max').id}/records`,
      headers: authHeader(app, 'benCarter'),
      payload: { kind: 'note', occurredAt: '2026-01-05T09:40:00.000Z', data: { text } },
    });
    expect(sent.statusCode).toBe(201);
    expect(sent.json()).toMatchObject({ kind: 'note', data: { text } });
    const inbox = await app.inject({
      method: 'GET',
      url: '/api/v1/notifications',
      headers: authHeader(app, 'miaWalker'),
    });
    const items: { kind: string; data: { recordId?: string } }[] = inbox.json().items;
    expect(items.some((n) => n.kind === 'record.created' && n.data.recordId === sent.json().id)).toBe(true);
  });
});
