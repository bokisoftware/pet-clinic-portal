import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import * as schema from '../../src/domain/schema/index.js'
import { buildTestApp } from '../helpers/app.js'
import { authHeader } from '../helpers/auth.js'
import { manifest, seedAll, seedClinic, seedPet, seedUser } from '../helpers/seed.js'

/** The seeded north-paws appointments that are open (requested/confirmed) per section 16.4. */
function manifestOpenNorth(): Record<string, string> {
  const a = manifest().appointments
  return {
    maxFollowUpRequested: a['maxFollowUpRequested']!,
    lunaCheckupConfirmed: a['lunaCheckupConfirmed']!,
  }
}

const hours = {
  mon: { open: '09:00', close: '17:00' },
  tue: null,
  wed: null,
  thu: null,
  fri: null,
  sat: null,
  sun: null,
}
const NIL = '00000000-0000-4000-8000-000000000000'

describe('clinics API', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    await seedAll(app.deps.db)
  })

  const north = () => seedClinic('northPaws')
  const south = () => seedClinic('southTails')

  describe('public read side', () => {
    it('GET /clinics: 200 with both active clinics', async () => {
      const res = await app.inject({ method: 'GET', url: '/api/v1/clinics' })
      expect(res.statusCode).toBe(200)
      expect(
        res
          .json()
          .map((c: { slug: string }) => c.slug)
          .sort(),
      ).toEqual([north().slug, south().slug].sort())
    })

    it('GET /clinics/:slug: 200 with opening hours; 404 when unknown', async () => {
      const res = await app.inject({ method: 'GET', url: `/api/v1/clinics/${north().slug}` })
      expect(res.statusCode).toBe(200)
      expect(res.json()).toMatchObject({
        id: north().id,
        timezone: 'Europe/Berlin',
        openingHours: { mon: { open: '08:00', close: '18:00' }, sun: null },
      })
      expect((await app.inject({ method: 'GET', url: '/api/v1/clinics/nope' })).statusCode).toBe(404)
    })

    it("GET /clinics/:slug/staff: 200 with only that clinic's active vets; 404 when unknown", async () => {
      const res = await app.inject({ method: 'GET', url: `/api/v1/clinics/${north().slug}/staff` })
      expect(res.statusCode).toBe(200)
      const ids = res.json().map((s: { id: string }) => s.id)
      expect(ids.sort()).toEqual([seedUser('anaNovak').id, seedUser('benCarter').id].sort())
      expect(ids).not.toContain(seedUser('weiChen').id)
      expect((await app.inject({ method: 'GET', url: '/api/v1/clinics/nope/staff' })).statusCode).toBe(404)
    })
  })

  describe('POST /clinics (admin)', () => {
    const body = {
      slug: 'east-wing',
      name: 'East Wing',
      address: '1 East',
      timezone: 'Europe/Vienna',
      openingHours: hours,
    }

    it('201 for an admin and the clinic is persisted; 409 on a duplicate slug', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/clinics',
        payload: body,
        headers: authHeader(app, 'admin'),
      })
      expect(res.statusCode).toBe(201)
      const [row] = await app.deps.db
        .select()
        .from(schema.clinics)
        .where(eq(schema.clinics.slug, 'east-wing'))
      expect(row?.isActive).toBe(true)
      const dup = await app.inject({
        method: 'POST',
        url: '/api/v1/clinics',
        payload: body,
        headers: authHeader(app, 'admin'),
      })
      expect(dup.statusCode).toBe(409)
    })

    it('400 for a bad time zone; 401 without a token; 403 for a vet', async () => {
      const bad = await app.inject({
        method: 'POST',
        url: '/api/v1/clinics',
        payload: { ...body, timezone: 'Nope/Nope' },
        headers: authHeader(app, 'admin'),
      })
      expect(bad.statusCode).toBe(400)
      expect(bad.json()).toMatchObject({
        error: { code: 'VALIDATION_ERROR', details: [{ path: 'timezone' }] },
      })
      expect((await app.inject({ method: 'POST', url: '/api/v1/clinics', payload: body })).statusCode).toBe(
        401,
      )
      expect(
        (
          await app.inject({
            method: 'POST',
            url: '/api/v1/clinics',
            payload: body,
            headers: authHeader(app, 'anaNovak'),
          })
        ).statusCode,
      ).toBe(403)
    })
  })

  describe('PATCH /clinics/:id (admin)', () => {
    it('200 updates the name; 404 unknown id; 403 for an owner', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/api/v1/clinics/${north().id}`,
        payload: { name: 'North Paws Renamed' },
        headers: authHeader(app, 'admin'),
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().name).toBe('North Paws Renamed')
      expect(res.json().slug).toBe(north().slug)
      expect(
        (
          await app.inject({
            method: 'PATCH',
            url: `/api/v1/clinics/${NIL}`,
            payload: { name: 'x' },
            headers: authHeader(app, 'admin'),
          })
        ).statusCode,
      ).toBe(404)
      expect(
        (
          await app.inject({
            method: 'PATCH',
            url: `/api/v1/clinics/${north().id}`,
            payload: { name: 'x' },
            headers: authHeader(app, 'miaWalker'),
          })
        ).statusCode,
      ).toBe(403)
    })
  })

  describe('POST /clinics/:id/deactivate (admin)', () => {
    it('200: deactivates the clinic, its users, and cancels open appointments; other clinics untouched', async () => {
      const at = (h: number) => new Date(Date.UTC(2030, 0, 6, h))
      await app.deps.db.insert(schema.appointments).values([
        {
          petId: seedPet('max').id,
          clinicId: north().id,
          vetUserId: seedUser('anaNovak').id,
          startsAt: at(9),
          endsAt: at(10),
          status: 'requested',
          reason: 'r',
        },
        {
          petId: seedPet('rocky').id,
          clinicId: south().id,
          vetUserId: seedUser('weiChen').id,
          startsAt: at(9),
          endsAt: at(10),
          status: 'confirmed',
          reason: 'r',
        },
      ])
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/clinics/${north().id}/deactivate`,
        headers: authHeader(app, 'admin'),
      })
      expect(res.statusCode).toBe(200)
      // Seeded open appointments of north-paws plus the one inserted above.
      const seededOpen = Object.values(manifestOpenNorth())
      expect(res.json()).toMatchObject({
        clinic: { isActive: false },
        deactivatedUsers: 4,
        cancelledAppointments: seededOpen.length + 1,
      })
      const northUsers = await app.deps.db
        .select()
        .from(schema.users)
        .where(eq(schema.users.clinicId, north().id))
      expect(northUsers.every((u) => !u.isActive)).toBe(true)
      const southUsers = await app.deps.db
        .select()
        .from(schema.users)
        .where(eq(schema.users.clinicId, south().id))
      expect(southUsers.every((u) => u.isActive)).toBe(true)
      const southAppts = await app.deps.db
        .select()
        .from(schema.appointments)
        .where(eq(schema.appointments.clinicId, south().id))
      expect(southAppts.some((a) => a.status === 'confirmed')).toBe(true)
      // Deactivated clinic disappears from the public list.
      const list = await app.inject({ method: 'GET', url: '/api/v1/clinics' })
      expect(list.json().map((c: { slug: string }) => c.slug)).toEqual([south().slug])
    })

    it('404 unknown clinic; 403 for a vet', async () => {
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `/api/v1/clinics/${NIL}/deactivate`,
            headers: authHeader(app, 'admin'),
          })
        ).statusCode,
      ).toBe(404)
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `/api/v1/clinics/${north().id}/deactivate`,
            headers: authHeader(app, 'anaNovak'),
          })
        ).statusCode,
      ).toBe(403)
    })
  })

  describe('POST /clinics/:id/staff (admin)', () => {
    const body = {
      email: 'new.vet@northpaws.local',
      password: 'Passw0rd!',
      displayName: 'Dr New',
      specialties: ['exotics'],
    }

    it('201 creates a vet in the clinic who can then log in there', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/clinics/${north().id}/staff`,
        payload: body,
        headers: authHeader(app, 'admin'),
      })
      expect(res.statusCode).toBe(201)
      expect(res.json()).toMatchObject({
        email: body.email,
        clinicId: north().id,
        isActive: true,
        specialties: ['exotics'],
      })
      const login = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { clinicSlug: north().slug, email: body.email, password: body.password },
      })
      expect(login.statusCode).toBe(200)
      expect(login.json().user.role).toBe('vet')
      const staff = await app.inject({ method: 'GET', url: `/api/v1/clinics/${north().slug}/staff` })
      expect(staff.json().map((s: { id: string }) => s.id)).toContain(res.json().id)
    })

    it('409 duplicate email in the clinic; 404 unknown clinic; 403 for a vet; 400 short password', async () => {
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `/api/v1/clinics/${north().id}/staff`,
            payload: { ...body, email: seedUser('anaNovak').email },
            headers: authHeader(app, 'admin'),
          })
        ).statusCode,
      ).toBe(409)
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `/api/v1/clinics/${NIL}/staff`,
            payload: body,
            headers: authHeader(app, 'admin'),
          })
        ).statusCode,
      ).toBe(404)
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `/api/v1/clinics/${north().id}/staff`,
            payload: body,
            headers: authHeader(app, 'anaNovak'),
          })
        ).statusCode,
      ).toBe(403)
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `/api/v1/clinics/${north().id}/staff`,
            payload: { ...body, password: 'short' },
            headers: authHeader(app, 'admin'),
          })
        ).statusCode,
      ).toBe(400)
    })
  })

  describe('PATCH /clinics/:id/staff/:userId (admin, vet self)', () => {
    const url = (clinicId: string, userId: string) => `/api/v1/clinics/${clinicId}/staff/${userId}`

    it('200 for the admin and for the vet themself', async () => {
      const ana = seedUser('anaNovak')
      const byAdmin = await app.inject({
        method: 'PATCH',
        url: url(north().id, ana.id),
        payload: { displayName: 'Dr Ana N.' },
        headers: authHeader(app, 'admin'),
      })
      expect(byAdmin.statusCode).toBe(200)
      expect(byAdmin.json().displayName).toBe('Dr Ana N.')
      const bySelf = await app.inject({
        method: 'PATCH',
        url: url(north().id, ana.id),
        payload: { specialties: ['general'] },
        headers: authHeader(app, 'anaNovak'),
      })
      expect(bySelf.statusCode).toBe(200)
      expect(bySelf.json().specialties).toEqual(['general'])
    })

    it('403 for another vet of the same clinic; 403 for an owner; 404 for an owner id', async () => {
      const ana = seedUser('anaNovak')
      expect(
        (
          await app.inject({
            method: 'PATCH',
            url: url(north().id, ana.id),
            payload: { displayName: 'x' },
            headers: authHeader(app, 'benCarter'),
          })
        ).statusCode,
      ).toBe(403)
      expect(
        (
          await app.inject({
            method: 'PATCH',
            url: url(north().id, ana.id),
            payload: { displayName: 'x' },
            headers: authHeader(app, 'miaWalker'),
          })
        ).statusCode,
      ).toBe(403)
      expect(
        (
          await app.inject({
            method: 'PATCH',
            url: url(north().id, seedUser('miaWalker').id),
            payload: { displayName: 'x' },
            headers: authHeader(app, 'admin'),
          })
        ).statusCode,
      ).toBe(404)
    })

    it('cross-clinic: a south-tails vet cannot touch a north-paws staff record (403)', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: url(north().id, seedUser('anaNovak').id),
        payload: { displayName: 'x' },
        headers: authHeader(app, 'weiChen'),
      })
      expect(res.statusCode).toBe(403)
      // Even their own id under the wrong clinic is refused.
      const own = await app.inject({
        method: 'PATCH',
        url: url(north().id, seedUser('weiChen').id),
        payload: { displayName: 'x' },
        headers: authHeader(app, 'weiChen'),
      })
      expect(own.statusCode).toBe(403)
    })
  })

  describe('POST /clinics/:id/staff/:userId/deactivate (admin)', () => {
    it('200 deactivates the vet, cancels their open appointments, and removes them from the public staff list', async () => {
      const ana = seedUser('anaNovak')
      const at = (h: number) => new Date(Date.UTC(2030, 0, 6, h))
      await app.deps.db.insert(schema.appointments).values([
        {
          petId: seedPet('max').id,
          clinicId: north().id,
          vetUserId: ana.id,
          startsAt: at(9),
          endsAt: at(10),
          status: 'confirmed',
          reason: 'r',
        },
        {
          petId: seedPet('luna').id,
          clinicId: north().id,
          vetUserId: seedUser('benCarter').id,
          startsAt: at(9),
          endsAt: at(10),
          status: 'confirmed',
          reason: 'r',
        },
      ])
      const res = await app.inject({
        method: 'POST',
        url: `/api/v1/clinics/${north().id}/staff/${ana.id}/deactivate`,
        headers: authHeader(app, 'admin'),
      })
      expect(res.statusCode).toBe(200)
      // Ana's seeded open appointment (Max follow-up) plus the one inserted above.
      expect(res.json()).toMatchObject({ staff: { id: ana.id, isActive: false }, cancelledAppointments: 2 })
      const rows = await app.deps.db.select().from(schema.appointments)
      expect(
        rows
          .filter((a) => a.vetUserId === ana.id)
          .every((a) => a.status !== 'requested' && a.status !== 'confirmed'),
      ).toBe(true)
      expect(
        rows.filter((a) => a.vetUserId === seedUser('benCarter').id).some((a) => a.status === 'confirmed'),
      ).toBe(true)
      const staff = await app.inject({ method: 'GET', url: `/api/v1/clinics/${north().slug}/staff` })
      expect(staff.json().map((s: { id: string }) => s.id)).not.toContain(ana.id)
      // A deactivated vet can no longer log in.
      const login = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { clinicSlug: north().slug, email: ana.email, password: 'Passw0rd!' },
      })
      expect(login.statusCode).toBe(401)
    })

    it('404 for a vet of another clinic under this clinic id; 403 for a vet actor', async () => {
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `/api/v1/clinics/${north().id}/staff/${seedUser('weiChen').id}/deactivate`,
            headers: authHeader(app, 'admin'),
          })
        ).statusCode,
      ).toBe(404)
      expect(
        (
          await app.inject({
            method: 'POST',
            url: `/api/v1/clinics/${north().id}/staff/${seedUser('benCarter').id}/deactivate`,
            headers: authHeader(app, 'anaNovak'),
          })
        ).statusCode,
      ).toBe(403)
    })
  })

  describe('GET /clinics/:slug/availability (public)', () => {
    it('200 with slots inside opening hours minus open bookings', async () => {
      const ana = seedUser('anaNovak')
      // Monday 2030-01-07 in Berlin (UTC+1): 08:00–18:00 = 07:00Z–17:00Z. Book 10:00–10:30 local.
      await app.deps.db.insert(schema.appointments).values({
        petId: seedPet('max').id,
        clinicId: north().id,
        vetUserId: ana.id,
        startsAt: new Date('2030-01-07T09:00:00.000Z'),
        endsAt: new Date('2030-01-07T09:30:00.000Z'),
        status: 'requested',
        reason: 'r',
      })
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/clinics/${north().slug}/availability?vetUserId=${ana.id}&date=2030-01-07&durationMinutes=30`,
      })
      expect(res.statusCode).toBe(200)
      const starts: string[] = res.json().slots.map((s: { startsAt: string }) => s.startsAt)
      expect(starts[0]).toBe('2030-01-07T07:00:00.000Z')
      expect(starts.at(-1)).toBe('2030-01-07T16:30:00.000Z')
      expect(starts).not.toContain('2030-01-07T09:00:00.000Z')
      expect(starts).not.toContain('2030-01-07T08:45:00.000Z')
      expect(starts).toContain('2030-01-07T09:30:00.000Z')
    })

    it('200 with no slots on a closed day (Sunday)', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/api/v1/clinics/${north().slug}/availability?vetUserId=${seedUser('anaNovak').id}&date=2030-01-06`,
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().slots).toEqual([])
    })

    it('404 for a vet of another clinic; 400 for a malformed date or bad duration', async () => {
      expect(
        (
          await app.inject({
            method: 'GET',
            url: `/api/v1/clinics/${north().slug}/availability?vetUserId=${seedUser('weiChen').id}&date=2030-01-07`,
          })
        ).statusCode,
      ).toBe(404)
      expect(
        (
          await app.inject({
            method: 'GET',
            url: `/api/v1/clinics/${north().slug}/availability?vetUserId=${seedUser('anaNovak').id}&date=tomorrow`,
          })
        ).statusCode,
      ).toBe(400)
      expect(
        (
          await app.inject({
            method: 'GET',
            url: `/api/v1/clinics/${north().slug}/availability?vetUserId=${seedUser('anaNovak').id}&date=2030-01-07&durationMinutes=45`,
          })
        ).statusCode,
      ).toBe(400)
    })
  })
})
