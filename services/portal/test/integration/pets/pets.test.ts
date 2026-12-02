import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '../../../src/db/schema/index.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedClinic, seedPet, seedUser } from '../../helpers/seed.js';

describe('pets API (owner)', () => {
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

  const body = {
    name: 'Pixel',
    species: 'cat',
    sex: 'female',
    breed: 'Siamese',
    birthDate: '2024-01-01',
    neutered: true,
    microchip: '985-NEW',
  };

  it('GET /pets: 200 with only my own pets', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/pets',
      headers: authHeader(app, 'miaWalker'),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().map((p: { name: string }) => p.name)).toEqual([seedPet('max').name]);
    const sam = await app.inject({
      method: 'GET',
      url: '/api/v1/pets',
      headers: authHeader(app, 'samRiversNorth'),
    });
    expect(sam.json().map((p: { name: string }) => p.name)).toEqual([seedPet('luna').name]);
    const samSouth = await app.inject({
      method: 'GET',
      url: '/api/v1/pets',
      headers: authHeader(app, 'samRiversSouth'),
    });
    expect(samSouth.json().map((p: { name: string }) => p.name)).toEqual([seedPet('biscuit').name]);
  });

  it('GET /pets: 401 without a token; 403 for a vet', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/v1/pets' })).statusCode).toBe(401);
    expect(
      (await app.inject({ method: 'GET', url: '/api/v1/pets', headers: authHeader(app, 'annJames') }))
        .statusCode,
    ).toBe(403);
  });

  it('POST /pets: 201 with the clinic copied from the owner; 409 duplicate microchip; 400 future birth date', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/pets',
      payload: body,
      headers: authHeader(app, 'miaWalker'),
    });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({
      name: 'Pixel',
      clinicId: seedClinic('northPaws').id,
      archivedAt: null,
    });
    const [row] = await app.deps.db.select().from(schema.pets).where(eq(schema.pets.id, res.json().id));
    expect(row?.clinicId).toBe(seedClinic('northPaws').id);
    const dup = await app.inject({
      method: 'POST',
      url: '/api/v1/pets',
      payload: body,
      headers: authHeader(app, 'samRiversNorth'),
    });
    expect(dup.statusCode).toBe(409);
    const future = await app.inject({
      method: 'POST',
      url: '/api/v1/pets',
      payload: { ...body, microchip: null, birthDate: '2999-01-01' },
      headers: authHeader(app, 'miaWalker'),
    });
    expect(future.statusCode).toBe(400);
    expect(future.json()).toMatchObject({
      code: 'VALIDATION_ERROR',
      errors: [{ path: 'birthDate' }],
    });
  });

  it('GET /pets/:id: 200 own; 403 another owner of the same clinic; 404 another clinic', async () => {
    const max = seedPet('max').id;
    expect(
      (await app.inject({ method: 'GET', url: `/api/v1/pets/${max}`, headers: authHeader(app, 'miaWalker') }))
        .statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/pets/${max}`,
          headers: authHeader(app, 'samRiversNorth'),
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (await app.inject({ method: 'GET', url: `/api/v1/pets/${max}`, headers: authHeader(app, 'noahReed') }))
        .statusCode,
    ).toBe(404);
  });

  it('PATCH /pets/:id: 200 renames; 403 for another owner; 400 for any other field', async () => {
    const max = seedPet('max').id;
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/v1/pets/${max}`,
      payload: { name: 'Maximus' },
      headers: authHeader(app, 'miaWalker'),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ name: 'Maximus' });
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: `/api/v1/pets/${max}`,
          payload: { name: 'x' },
          headers: authHeader(app, 'samRiversNorth'),
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: `/api/v1/pets/${max}`,
          payload: { species: 'dragon' },
          headers: authHeader(app, 'miaWalker'),
        })
      ).statusCode,
    ).toBe(400);
  });

  it('DELETE /patients/:id: a vet archives the patient, which cancels its open appointments and hides it from the owner; restore brings it back; an owner cannot', async () => {
    const max = seedPet('max').id;
    const future = new Date(Date.now() + 7 * 86_400_000);
    const past = new Date(Date.now() - 7 * 86_400_000);
    await app.deps.db.insert(schema.appointments).values([
      {
        petId: max,
        clinicId: seedClinic('northPaws').id,
        vetUserId: seedUser('annJames').id,
        startsAt: future,
        endsAt: new Date(future.getTime() + 1_800_000),
        status: 'requested',
        reason: 'r',
      },
      {
        petId: max,
        clinicId: seedClinic('northPaws').id,
        vetUserId: seedUser('annJames').id,
        startsAt: past,
        endsAt: new Date(past.getTime() + 1_800_000),
        status: 'completed',
        reason: 'r',
      },
    ]);
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/v1/patients/${max}`,
      headers: authHeader(app, 'annJames'),
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().pet.archivedAt).not.toBeNull();
    const rows = await app.deps.db
      .select()
      .from(schema.appointments)
      .where(eq(schema.appointments.petId, max));
    expect(rows.filter((r) => r.status === 'requested' || r.status === 'confirmed')).toEqual([]);
    expect(rows.filter((r) => r.status === 'completed').length).toBeGreaterThanOrEqual(2);
    const list = await app.inject({
      method: 'GET',
      url: '/api/v1/pets',
      headers: authHeader(app, 'miaWalker'),
    });
    expect(list.json()).toEqual([]);
    const restored = await app.inject({
      method: 'POST',
      url: `/api/v1/patients/${max}/restore`,
      headers: authHeader(app, 'annJames'),
    });
    expect(restored.json().pet.archivedAt).toBeNull();
    const asOwner = await app.inject({
      method: 'DELETE',
      url: `/api/v1/patients/${max}`,
      headers: authHeader(app, 'miaWalker'),
    });
    expect(asOwner.statusCode).toBe(403);
  });

  it('DELETE /patients/:id: 404 for a patient of another clinic', async () => {
    expect(
      (
        await app.inject({
          method: 'DELETE',
          url: `/api/v1/patients/${seedPet('rocky').id}`,
          headers: authHeader(app, 'annJames'),
        })
      ).statusCode,
    ).toBe(404);
  });
});
