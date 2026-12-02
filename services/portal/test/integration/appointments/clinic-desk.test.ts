import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { REFRESH_COOKIE } from '../../../src/common/auth/auth.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedClinic, seedOwner, seedPet, seedUser } from '../../helpers/seed.js';

function nextWednesdayBerlin(hour: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 7);
  while (d.getUTCDay() !== 3) d.setUTCDate(d.getUTCDate() + 1);
  const iso = d.toISOString().slice(0, 10);
  const local = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', hour: 'numeric', hourCycle: 'h23' }).format(
      new Date(`${iso}T${String(hour).padStart(2, '0')}:00:00Z`),
    ),
  );
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 2 * hour - local),
  ).toISOString();
}

describe('clinic desk: clients, patients and bookings made by staff', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
    app.activeUsers.clear();
  });

  const linda = { displayName: 'Linda Parker', email: 'linda.parker@test.com', phone: '+49 30 1234' };

  it('a vet adds a client and a patient, books a confirmed visit, and the client activates portal access', async () => {
    const vet = authHeader(app, 'benCarter');
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/clients',
      headers: vet,
      payload: linda,
    });
    expect(created.statusCode).toBe(201);
    const client = created.json<{ id: string; portalActive: boolean; petCount: number }>();
    expect(client).toMatchObject({ portalActive: false, petCount: 0 });

    const patient = await app.inject({
      method: 'POST',
      url: '/api/v1/patients',
      headers: vet,
      payload: { ownerId: client.id, name: 'Bo', species: 'dog', sex: 'male', birthDate: '2022-03-01' },
    });
    expect(patient.statusCode).toBe(201);
    const petId = patient.json<{ pet: { id: string } }>().pet.id;
    expect(patient.json()).toMatchObject({
      owner: { id: client.id, displayName: 'Linda Parker', portalActive: false },
    });

    const booked = await app.inject({
      method: 'POST',
      url: '/api/v1/appointments',
      headers: vet,
      payload: {
        petId,
        vetUserId: seedUser('annJames').id,
        startsAt: nextWednesdayBerlin(11),
        durationMinutes: 30,
        reason: 'First visit, booked by phone',
      },
    });
    expect(booked.statusCode).toBe(201);
    expect(booked.json()).toMatchObject({
      status: 'confirmed',
      petName: 'Bo',
      ownerDisplayName: 'Linda Parker',
    });

    const list = await app.inject({ method: 'GET', url: '/api/v1/clients', headers: vet });
    const listed = list.json<{ id: string; petCount: number }[]>();
    expect(listed.find((c) => c.id === client.id)?.petCount).toBe(1);
    expect(listed.map((c) => c.id)).toContain(seedOwner('miaWalker').id);

    const blocked = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: {
        clinicSlug: seedClinic('northPaws').slug,
        email: linda.email,
        password: 'tall-otter-sails-42',
      },
    });
    expect(blocked.statusCode).toBe(401);

    const invite = await app.inject({
      method: 'POST',
      url: `/api/v1/clients/${client.id}/invite`,
      headers: vet,
    });
    expect(invite.statusCode).toBe(200);
    const token = new URL(invite.json<{ path: string }>().path, 'http://x').searchParams.get('token');
    const activated = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/activate',
      payload: { token, password: 'tall-otter-sails-42' },
    });
    expect(activated.statusCode).toBe(200);
    expect(activated.cookies.some((c) => c.name === REFRESH_COOKIE)).toBe(true);
    const accessToken = activated.json<{ accessToken: string }>().accessToken;
    const mine = await app.inject({
      method: 'GET',
      url: '/api/v1/appointments',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(mine.json<{ reason: string }[]>().map((a) => a.reason)).toEqual(['First visit, booked by phone']);

    const reused = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/activate',
      payload: { token, password: 'tall-otter-sails-42' },
    });
    expect(reused.statusCode).toBe(400);
    const again = await app.inject({
      method: 'POST',
      url: `/api/v1/clients/${client.id}/invite`,
      headers: vet,
    });
    expect(again.statusCode).toBe(409);
  });

  it('owners cannot list or add clients or patients; a vet cannot reach another clinic', async () => {
    const owner = authHeader(app, 'miaWalker');
    expect((await app.inject({ method: 'GET', url: '/api/v1/clients', headers: owner })).statusCode).toBe(
      403,
    );
    expect(
      (await app.inject({ method: 'POST', url: '/api/v1/clients', headers: owner, payload: linda }))
        .statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/v1/patients',
          headers: owner,
          payload: { ownerId: seedOwner('miaWalker').id, name: 'X', species: 'cat', sex: 'female' },
        })
      ).statusCode,
    ).toBe(403);
    const south = authHeader(app, 'williamClark');
    const foreignPatient = await app.inject({
      method: 'POST',
      url: '/api/v1/patients',
      headers: south,
      payload: { ownerId: seedOwner('miaWalker').id, name: 'X', species: 'cat', sex: 'female' },
    });
    expect(foreignPatient.statusCode).toBe(400);
    const foreignBooking = await app.inject({
      method: 'POST',
      url: '/api/v1/appointments',
      headers: south,
      payload: {
        petId: seedPet('max').id,
        vetUserId: seedUser('williamClark').id,
        startsAt: nextWednesdayBerlin(11),
        durationMinutes: 30,
        reason: 'x',
      },
    });
    expect(foreignBooking.statusCode).toBe(404);
    const duplicate = await app.inject({
      method: 'POST',
      url: '/api/v1/clients',
      headers: authHeader(app, 'annJames'),
      payload: { ...linda, email: seedUser('miaWalker').email },
    });
    expect(duplicate.statusCode).toBe(409);
  });
});
