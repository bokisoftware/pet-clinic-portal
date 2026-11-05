import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '../../src/domain/schema/index.js';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { manifest, seedAll, seedClinic, seedPet } from '../helpers/seed.js';

describe('records API', () => {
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

  const max = () => seedPet('max').id;
  const past = () => new Date(Date.now() - 3_600_000).toISOString();

  it('GET /pets/:id/records: 200 newest first with the seeded records for the owner, a same-clinic vet and the admin', async () => {
    for (const [key, extra] of [
      ['miaWalker', ''],
      ['annJames', ''],
      ['admin', `?clinicId=${seedClinic('northPaws').id}`],
    ] as const) {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/pets/${max()}/records${extra}`,
        headers: authHeader(app, key),
      });
      expect(res.statusCode, key).toBe(200);
      const rows: { kind: string; occurredAt: string; id: string }[] = res.json();
      expect(rows.map((r) => r.id)).toContain(manifest().records['maxVisit']);
      for (let i = 1; i < rows.length; i++) expect(rows[i - 1]!.occurredAt >= rows[i]!.occurredAt).toBe(true);
      expect(rows.find((r) => r.id === manifest().records['maxVisit'])).toMatchObject({
        kind: 'visit',
        summary: expect.any(String),
      });
    }
  });

  it('GET /pets/:id/records: 403 another owner of the clinic; 404 a vet of another clinic; 400 admin without clinicId; 401 no token', async () => {
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/pets/${max()}/records`,
          headers: authHeader(app, 'samRiversNorth'),
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/pets/${max()}/records`,
          headers: authHeader(app, 'williamClark'),
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/pets/${max()}/records`,
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(400);
    expect((await app.inject({ method: 'GET', url: `/api/v1/pets/${max()}/records` })).statusCode).toBe(401);
  });

  it('POST /pets/:id/records: 201 owner weight record is persisted with the clinic and author', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/pets/${max()}/records`,
      payload: { kind: 'weight', occurredAt: past(), data: { kg: 33.1 } },
      headers: authHeader(app, 'miaWalker'),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({
      kind: 'weight',
      data: { kg: 33.1 },
      summary: null,
      clinicId: seedClinic('northPaws').id,
    });
    const [row] = await app.deps.db.select().from(schema.records).where(eq(schema.records.id, res.json().id));
    expect(row?.authorUserId).toBe(manifest().users['miaWalker']?.id);
  });

  it('POST /pets/:id/records: 403 owner vaccination; 201 vet vaccination; 403 admin; 400 future date; 400 kg ≤ 0; 400 wrong data shape', async () => {
    const vacc = {
      kind: 'vaccination',
      occurredAt: past(),
      data: { vaccine: 'Lepto', nextDueAt: '2027-01-01' },
    };
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${max()}/records`,
          payload: vacc,
          headers: authHeader(app, 'miaWalker'),
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${max()}/records`,
          payload: vacc,
          headers: authHeader(app, 'benCarter'),
        })
      ).statusCode,
    ).toBe(201);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${max()}/records`,
          payload: vacc,
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(403);
    const future = await app.inject({
      method: 'POST',
      url: `/api/v1/pets/${max()}/records`,
      payload: { kind: 'weight', occurredAt: '2999-01-01T00:00:00.000Z', data: { kg: 1 } },
      headers: authHeader(app, 'miaWalker'),
    });
    expect(future.statusCode).toBe(400);
    expect(future.json()).toMatchObject({ error: { details: [{ path: 'occurredAt' }] } });
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${max()}/records`,
          payload: { kind: 'weight', occurredAt: past(), data: { kg: 0 } },
          headers: authHeader(app, 'miaWalker'),
        })
      ).statusCode,
    ).toBe(400);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${max()}/records`,
          payload: { kind: 'note', occurredAt: past(), data: { kg: 3 } },
          headers: authHeader(app, 'miaWalker'),
        })
      ).statusCode,
    ).toBe(400);
  });

  it('POST /pets/:id/records: cross-clinic — a south-tails vet cannot add to Max (404); Noah cannot add to Max (404)', async () => {
    const body = { kind: 'weight', occurredAt: past(), data: { kg: 1 } };
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${max()}/records`,
          payload: body,
          headers: authHeader(app, 'williamClark'),
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${max()}/records`,
          payload: body,
          headers: authHeader(app, 'noahReed'),
        })
      ).statusCode,
    ).toBe(404);
  });

  it('POST /pets/:id/visit-notes/structure: 200 draft for a vet; 403 owner; 404 other clinic vet; 400 empty', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/pets/${max()}/visit-notes/structure`,
      payload: { rawNotes: 'Mild otitis externa, left ear\nDrops twice daily' },
      headers: authHeader(app, 'annJames'),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      diagnosis: 'Mild otitis externa, left ear',
      medications: [{ durationDays: 7 }],
    });
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${max()}/visit-notes/structure`,
          payload: { rawNotes: 'x' },
          headers: authHeader(app, 'miaWalker'),
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${max()}/visit-notes/structure`,
          payload: { rawNotes: 'x' },
          headers: authHeader(app, 'williamClark'),
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: `/api/v1/pets/${max()}/visit-notes/structure`,
          payload: { rawNotes: '' },
          headers: authHeader(app, 'annJames'),
        })
      ).statusCode,
    ).toBe(400);
  });

  it('POST /pets/:id/records: a visit record by a vet comes back with an owner-facing summary', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/v1/pets/${max()}/records`,
      payload: {
        kind: 'visit',
        occurredAt: past(),
        data: {
          diagnosis: 'Mild otitis externa',
          medications: [{ name: 'Otic drops', dosage: '5 drops', durationDays: 7 }],
        },
      },
      headers: authHeader(app, 'annJames'),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json().summary).toContain('Max was seen today');
  });

  it('GET /records/:id: 200 for readers of the pet; 403 another owner; 404 another clinic; admin with the wrong clinic 404', async () => {
    const id = manifest().records['maxRabies']!;
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/records/${id}`,
          headers: authHeader(app, 'miaWalker'),
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/records/${id}`,
          headers: authHeader(app, 'annJames'),
        })
      ).json(),
    ).toMatchObject({ kind: 'vaccination', data: { vaccine: 'Rabies' } });
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/records/${id}`,
          headers: authHeader(app, 'samRiversNorth'),
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/records/${id}`,
          headers: authHeader(app, 'lauraMiller'),
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/records/${id}?clinicId=${seedClinic('southTails').id}`,
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/records/${id}?clinicId=${seedClinic('northPaws').id}`,
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(200);
  });
});
