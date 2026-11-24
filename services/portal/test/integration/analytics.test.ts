import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../helpers/app.js';
import { authHeader } from '../helpers/auth.js';
import { manifest, seedAll, seedClinic, seedUser } from '../helpers/seed.js';

describe('admin analytics API and sources', () => {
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

  it('POST /admin/ask: 200 with a tool trace and an answer quoting the data; 403 vet; 400 unknown clinic', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/ask',
      payload: {
        question: 'How many appointments does North Paws have?',
        clinicId: seedClinic('northPaws').id,
      },
      headers: authHeader(app, 'admin'),
    });
    expect(res.statusCode).toBe(200);
    const northCount = Object.keys(manifest().appointments).length - 3;
    expect(res.json().toolCalls).toEqual([
      {
        name: 'countAppointments',
        arguments: { clinicId: seedClinic('northPaws').id },
        result: { count: northCount },
      },
    ]);
    expect(res.json().answer).toBe(`${northCount} ${northCount === 1 ? 'appointment' : 'appointments'}.`);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/v1/admin/ask',
          payload: { question: 'x' },
          headers: authHeader(app, 'annJames'),
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/v1/admin/ask',
          payload: { question: 'x', clinicId: '00000000-0000-4000-8000-000000000000' },
          headers: authHeader(app, 'admin'),
        })
      ).statusCode,
    ).toBe(400);
  });

  it('repository analytics reads over the seed: counts, no-show totals, by vet, patients by clinic, completed minutes', async () => {
    const repo = app.deps.repos.appointments;
    expect(await repo.countForAdmin({})).toBe(Object.keys(manifest().appointments).length);
    expect(await repo.countForAdmin({ clinicId: seedClinic('southTails').id })).toBe(3);
    expect(await repo.countForAdmin({ status: 'requested' })).toBe(2);
    expect(await repo.noShowTotalsForAdmin({ clinicId: seedClinic('northPaws').id })).toEqual({
      completed: 1,
      noShow: 1,
    });
    const byVet = await repo.countByVetForAdmin(seedClinic('northPaws').id, undefined, undefined);
    expect(byVet.find((v) => v.vetUserId === seedUser('annJames').id)).toMatchObject({
      vetDisplayName: 'Dr. Ann James',
      count: 3,
    });
    expect(await repo.completedMinutesForAdmin({})).toEqual({ count: 2, minutes: 60 });
    const patients = await app.deps.repos.pets.countByClinicForAdmin(undefined, undefined);
    expect(patients.map((p) => [p.clinicName, p.count])).toEqual([
      ['North Paws Veterinary Clinic', 2],
      ['South Tails Animal Hospital', 2],
    ]);
  });

  it('leaves demo sandboxes out of the admin question tools when no clinic is chosen', async () => {
    const south = seedClinic('southTails').id;
    await app.deps.db.execute(
      sql`insert into demo_sandboxes (clinic_id, vet_user_id, owner_user_id) values (${south}, ${seedUser('williamClark').id}, ${seedUser('noahReed').id})`,
    );
    const repo = app.deps.repos.appointments;
    const all = Object.keys(manifest().appointments).length;
    expect(await repo.countForAdmin({})).toBe(all - 3);
    expect(await repo.countForAdmin({ clinicId: south })).toBe(3);
    expect(await repo.noShowTotalsForAdmin({})).toEqual({ completed: 1, noShow: 1 });
    expect(await repo.completedMinutesForAdmin({})).toEqual({ count: 1, minutes: 30 });
    const patients = await app.deps.repos.pets.countByClinicForAdmin(undefined, undefined);
    expect(patients.map((p) => p.clinicName)).toEqual(['North Paws Veterinary Clinic']);
  });
});
