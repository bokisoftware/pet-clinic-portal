import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '../../../src/db/schema/index.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { manifest, seedAll, seedClinic, seedPet, seedUser } from '../../helpers/seed.js';

function nextMondayBerlin10(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 7);
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  const iso = d.toISOString().slice(0, 10);
  const probe = new Date(`${iso}T10:00:00Z`);
  const local = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', hour: 'numeric', hourCycle: 'h23' }).format(
      probe,
    ),
  );
  const offsetHours = local - 10;
  return new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 10 - offsetHours),
  ).toISOString();
}

describe('appointments API', () => {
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

  const url = (path = '') => `/api/v1/appointments${path}`;
  const north = () => seedClinic('northPaws');
  const appt = (key: string) => manifest().appointments[key]!;

  describe('POST /appointments (owner)', () => {
    const body = () => ({
      petId: seedPet('max').id,
      vetUserId: seedUser('benCarter').id,
      startsAt: nextMondayBerlin10(),
      durationMinutes: 30,
      reason: 'Limping after walks',
    });

    it('201 books a requested appointment at my clinic and persists it', async () => {
      const res = await app.inject({
        method: 'POST',
        url: url(),
        payload: body(),
        headers: authHeader(app, 'miaWalker'),
      });
      expect(res.statusCode).toBe(201);
      expect(res.json()).toMatchObject({
        status: 'requested',
        clinicId: north().id,
        petName: 'Max',
        vetDisplayName: 'Dr. Ben Carter',
        ownerDisplayName: 'Mia Walker',
        urgency: 'routine',
      });
      const [row] = await app.deps.db
        .select()
        .from(schema.appointments)
        .where(eq(schema.appointments.id, res.json().id));
      expect(row?.clinicId).toBe(north().id);
      expect(new Date(row!.endsAt).getTime() - new Date(row!.startsAt).getTime()).toBe(30 * 60_000);
    });

    it("403 another owner's pet; 404 a pet of another clinic; 400 vet of another clinic; 400 outside hours; 400 bad duration; 409 slot taken", async () => {
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(),
            payload: body(),
            headers: authHeader(app, 'samRiversNorth'),
          })
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(),
            payload: { ...body(), petId: seedPet('rocky').id },
            headers: authHeader(app, 'miaWalker'),
          })
        ).statusCode,
      ).toBe(404);
      const wrongVet = await app.inject({
        method: 'POST',
        url: url(),
        payload: { ...body(), vetUserId: seedUser('williamClark').id },
        headers: authHeader(app, 'miaWalker'),
      });
      expect(wrongVet.statusCode).toBe(400);
      expect(wrongVet.json()).toMatchObject({ errors: [{ path: 'vetUserId' }] });
      const sunday = new Date(nextMondayBerlin10());
      sunday.setUTCDate(sunday.getUTCDate() - 1);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(),
            payload: { ...body(), startsAt: sunday.toISOString() },
            headers: authHeader(app, 'miaWalker'),
          })
        ).statusCode,
      ).toBe(400);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(),
            payload: { ...body(), durationMinutes: 45 },
            headers: authHeader(app, 'miaWalker'),
          })
        ).statusCode,
      ).toBe(400);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(),
            payload: body(),
            headers: authHeader(app, 'miaWalker'),
          })
        ).statusCode,
      ).toBe(201);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(),
            payload: body(),
            headers: authHeader(app, 'miaWalker'),
          })
        ).statusCode,
      ).toBe(409);
    });

    it('201: triage sets urgency and a note from the reason, non-blocking (section 7)', async () => {
      const res = await app.inject({
        method: 'POST',
        url: url(),
        payload: { ...body(), reason: 'Blood in his urine since this morning' },
        headers: authHeader(app, 'miaWalker'),
      });
      expect(res.statusCode).toBe(201);
      expect(res.json()).toMatchObject({
        urgency: 'urgent',
        triageNote: expect.stringContaining('bleeding'),
      });
    });

    it('403 for an admin; 401 without a token', async () => {
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(),
            payload: body(),
            headers: authHeader(app, 'admin'),
          })
        ).statusCode,
      ).toBe(403);
      expect((await app.inject({ method: 'POST', url: url(), payload: body() })).statusCode).toBe(401);
    });
  });

  describe('GET /appointments and /appointments/:id', () => {
    it('filters by pet for a vet of the clinic', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/appointments?petId=${seedPet('max').id}`,
        headers: authHeader(app, 'annJames'),
      });
      expect(res.statusCode).toBe(200);
      const rows = res.json<{ petId: string }[]>();
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((row) => row.petId === seedPet('max').id)).toBe(true);
    });

    it('owner: own pets only; vet: own clinic with ?mine; admin: ?clinicId required with filters', async () => {
      const mia = await app.inject({ method: 'GET', url: url(), headers: authHeader(app, 'miaWalker') });
      expect(mia.statusCode).toBe(200);
      expect(
        mia
          .json()
          .map((a: { id: string }) => a.id)
          .sort(),
      ).toEqual([appt('maxFollowUpRequested'), appt('maxEarCompleted'), appt('maxDentalNoShow')].sort());
      const ann = await app.inject({
        method: 'GET',
        url: url('?mine=true'),
        headers: authHeader(app, 'annJames'),
      });
      expect(ann.json().every((a: { vetUserId: string }) => a.vetUserId === seedUser('annJames').id)).toBe(
        true,
      );
      expect(ann.json()).toHaveLength(3);
      const all = await app.inject({ method: 'GET', url: url(), headers: authHeader(app, 'annJames') });
      expect(all.json()).toHaveLength(5);
      expect(
        (await app.inject({ method: 'GET', url: url(), headers: authHeader(app, 'admin') })).statusCode,
      ).toBe(400);
      const adminReq = await app.inject({
        method: 'GET',
        url: url(`?clinicId=${seedClinic('southTails').id}&status=requested`),
        headers: authHeader(app, 'admin'),
      });
      expect(adminReq.json().map((a: { id: string }) => a.id)).toEqual([appt('rockyRabiesRequested')]);
    });

    it('GET /:id: 200 owner/vet/admin; 403 another owner; 404 another clinic vet', async () => {
      const id = appt('maxFollowUpRequested');
      expect(
        (
          await app.inject({ method: 'GET', url: url(`/${id}`), headers: authHeader(app, 'miaWalker') })
        ).json(),
      ).toMatchObject({ petName: 'Max', status: 'requested', urgency: 'soon' });
      expect(
        (await app.inject({ method: 'GET', url: url(`/${id}`), headers: authHeader(app, 'benCarter') }))
          .statusCode,
      ).toBe(200);
      expect(
        (
          await app.inject({
            method: 'GET',
            url: url(`/${id}?clinicId=${north().id}`),
            headers: authHeader(app, 'admin'),
          })
        ).statusCode,
      ).toBe(200);
      expect(
        (await app.inject({ method: 'GET', url: url(`/${id}`), headers: authHeader(app, 'samRiversNorth') }))
          .statusCode,
      ).toBe(403);
      expect(
        (await app.inject({ method: 'GET', url: url(`/${id}`), headers: authHeader(app, 'williamClark') }))
          .statusCode,
      ).toBe(404);
    });
  });

  describe('GET /appointments/:id/brief (vet)', () => {
    it("200 with Max's seeded context: reason, triage note, last 5 records, Rabies due, weight 32.5 trending up; 403 owner; 404 other clinic", async () => {
      const id = appt('maxFollowUpRequested');
      const res = await app.inject({
        method: 'GET',
        url: url(`/${id}/brief`),
        headers: authHeader(app, 'benCarter'),
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({
        reason: 'Follow-up on ear infection',
        urgency: 'soon',
        triageNote: expect.any(String),
      });
      expect(res.json().lastRecords).toHaveLength(5);
      expect(res.json().dueVaccinations.map((v: { vaccine: string }) => v.vaccine)).toEqual(['Rabies']);
      expect(res.json().lastWeight).toMatchObject({ kg: 32.5, trend: 'up', deltaKg: 0.7 });
      expect(
        (await app.inject({ method: 'GET', url: url(`/${id}/brief`), headers: authHeader(app, 'miaWalker') }))
          .statusCode,
      ).toBe(403);
      expect(
        (
          await app.inject({
            method: 'GET',
            url: url(`/${id}/brief`),
            headers: authHeader(app, 'williamClark'),
          })
        ).statusCode,
      ).toBe(404);
      expect(
        (await app.inject({ method: 'GET', url: url(`/${id}/brief`), headers: authHeader(app, 'admin') }))
          .statusCode,
      ).toBe(403);
    });
  });

  describe('status machine endpoints', () => {
    it('confirm: 200 vet of the clinic; 409 when already confirmed; 403 owner; 404 cross-clinic vet', async () => {
      const id = appt('maxFollowUpRequested');
      const ok = await app.inject({
        method: 'POST',
        url: url(`/${id}/confirm`),
        headers: authHeader(app, 'benCarter'),
      });
      expect(ok.statusCode).toBe(200);
      expect(ok.json().status).toBe('confirmed');
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${id}/confirm`),
            headers: authHeader(app, 'annJames'),
          })
        ).statusCode,
      ).toBe(409);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${id}/confirm`),
            headers: authHeader(app, 'miaWalker'),
          })
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${appt('rockyRabiesRequested')}/confirm`),
            headers: authHeader(app, 'annJames'),
          })
        ).statusCode,
      ).toBe(404);
    });

    it('complete: 200 assigned vet from confirmed; 403 another vet; 409 from requested; 403 admin', async () => {
      const luna = appt('lunaCheckupConfirmed');
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${luna}/complete`),
            headers: authHeader(app, 'annJames'),
          })
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${appt('maxFollowUpRequested')}/complete`),
            headers: authHeader(app, 'annJames'),
          })
        ).statusCode,
      ).toBe(409);
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${luna}/complete`),
            headers: authHeader(app, 'admin'),
          })
        ).statusCode,
      ).toBe(403);
      const complete = () =>
        app.inject({ method: 'POST', url: url(`/${luna}/complete`), headers: authHeader(app, 'benCarter') });
      expect((await complete()).statusCode).toBe(400);
      const noted = await app.inject({
        method: 'POST',
        url: `/api/v1/pets/${seedPet('luna').id}/records`,
        payload: {
          kind: 'note',
          occurredAt: new Date().toISOString(),
          data: { text: 'Examined, no findings.' },
        },
        headers: authHeader(app, 'benCarter'),
      });
      expect(noted.statusCode).toBe(201);
      const ok = await complete();
      expect(ok.statusCode).toBe(200);
      expect(ok.json().status).toBe('completed');
    });

    it('no-show: 409 from requested; the platform admin is refused', async () => {
      const biscuit = appt('biscuitDentalConfirmed');
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${appt('rockyRabiesRequested')}/no-show`),
            headers: authHeader(app, 'williamClark'),
          })
        ).statusCode,
      ).toBe(409);
      const ok = await app.inject({
        method: 'POST',
        url: url(`/${biscuit}/no-show?clinicId=${seedClinic('southTails').id}`),
        headers: authHeader(app, 'admin'),
      });
      expect(ok.statusCode).toBe(403);
    });

    it('cancel: owner ≥2h before (seeded next-business-day booking) 200; vet needs a reason (400) then 200; 409 when already cancelled; 403 another owner', async () => {
      const max = appt('maxFollowUpRequested');
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${max}/cancel`),
            payload: {},
            headers: authHeader(app, 'samRiversNorth'),
          })
        ).statusCode,
      ).toBe(403);
      const owner = await app.inject({
        method: 'POST',
        url: url(`/${max}/cancel`),
        payload: {},
        headers: authHeader(app, 'miaWalker'),
      });
      expect(owner.statusCode).toBe(200);
      expect(owner.json()).toMatchObject({
        status: 'cancelled',
        cancelledByUserId: seedUser('miaWalker').id,
      });
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${max}/cancel`),
            payload: { reason: 'x' },
            headers: authHeader(app, 'annJames'),
          })
        ).statusCode,
      ).toBe(409);
      const luna = appt('lunaCheckupConfirmed');
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${luna}/cancel`),
            payload: {},
            headers: authHeader(app, 'annJames'),
          })
        ).statusCode,
      ).toBe(400);
      const vet = await app.inject({
        method: 'POST',
        url: url(`/${luna}/cancel`),
        payload: { reason: 'Vet unavailable' },
        headers: authHeader(app, 'annJames'),
      });
      expect(vet.statusCode).toBe(200);
      expect(vet.json()).toMatchObject({ status: 'cancelled', cancelReason: 'Vet unavailable' });
    });

    it('cancel: a south-tails vet cannot cancel a north-paws appointment (404)', async () => {
      expect(
        (
          await app.inject({
            method: 'POST',
            url: url(`/${appt('lunaCheckupConfirmed')}/cancel`),
            payload: { reason: 'x' },
            headers: authHeader(app, 'lauraMiller'),
          })
        ).statusCode,
      ).toBe(404);
    });
  });
});
