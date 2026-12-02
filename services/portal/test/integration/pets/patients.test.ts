import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedClinic, seedPet, seedUser } from '../../helpers/seed.js';

describe('patients API (vet, admin)', () => {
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

  it("GET /patients: 200 with the vet's own clinic's patients and their owners", async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/patients',
      headers: authHeader(app, 'annJames'),
    });
    expect(res.statusCode).toBe(200);
    const names = res
      .json()
      .map((r: { pet: { name: string } }) => r.pet.name)
      .sort();
    expect(names).toEqual([seedPet('luna').name, seedPet('max').name].sort());
    const maxRow = res.json().find((r: { pet: { id: string } }) => r.pet.id === seedPet('max').id);
    expect(maxRow.owner).toMatchObject({
      displayName: seedUser('miaWalker').displayName,
      email: seedUser('miaWalker').email,
    });
  });

  it('GET /patients: admin must pass clinicId (400 without); 403 for an owner; 401 without a token', async () => {
    expect(
      (await app.inject({ method: 'GET', url: '/api/v1/patients', headers: authHeader(app, 'admin') }))
        .statusCode,
    ).toBe(400);
    const south = await app.inject({
      method: 'GET',
      url: `/api/v1/patients?clinicId=${seedClinic('southTails').id}`,
      headers: authHeader(app, 'admin'),
    });
    expect(south.statusCode).toBe(200);
    expect(
      south
        .json()
        .map((r: { pet: { name: string } }) => r.pet.name)
        .sort(),
    ).toEqual([seedPet('biscuit').name, seedPet('rocky').name].sort());
    expect(
      (await app.inject({ method: 'GET', url: '/api/v1/patients', headers: authHeader(app, 'miaWalker') }))
        .statusCode,
    ).toBe(403);
    expect((await app.inject({ method: 'GET', url: '/api/v1/patients' })).statusCode).toBe(401);
  });

  it('GET /patients/:id: 200 for a vet of the same clinic; 404 for a vet of another clinic (cross-clinic); admin needs clinicId', async () => {
    const max = seedPet('max').id;
    const ok = await app.inject({
      method: 'GET',
      url: `/api/v1/patients/${max}`,
      headers: authHeader(app, 'benCarter'),
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().pet.id).toBe(max);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/patients/${max}`,
          headers: authHeader(app, 'williamClark'),
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (await app.inject({ method: 'GET', url: `/api/v1/patients/${max}`, headers: authHeader(app, 'admin') }))
        .statusCode,
    ).toBe(400);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/patients/${max}?clinicId=${seedClinic('northPaws').id}`,
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/patients/${max}?clinicId=${seedClinic('southTails').id}`,
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(404);
  });

  it('GET /patients?includeArchived: archived pets are hidden by default and shown on request', async () => {
    await app.inject({
      method: 'DELETE',
      url: `/api/v1/patients/${seedPet('max').id}`,
      headers: authHeader(app, 'annJames'),
    });
    const hidden = await app.inject({
      method: 'GET',
      url: '/api/v1/patients',
      headers: authHeader(app, 'annJames'),
    });
    expect(hidden.json().map((r: { pet: { name: string } }) => r.pet.name)).toEqual([seedPet('luna').name]);
    const shown = await app.inject({
      method: 'GET',
      url: '/api/v1/patients?includeArchived=true',
      headers: authHeader(app, 'annJames'),
    });
    expect(shown.json()).toHaveLength(2);
  });
});
