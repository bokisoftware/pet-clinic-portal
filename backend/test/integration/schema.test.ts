import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import * as schema from '../../src/domain/schema/index.js'
import { buildTestApp } from '../helpers/app.js'
import { expectDbError, resetDb } from '../helpers/db.js'

// Database-level rules from section 6 that services rely on. These are the constraints Drizzle
// could not express (exclusion) or that are easy to break silently (partial unique indexes).

const CLINIC_A = '10000000-0000-4000-8000-000000000001'
const CLINIC_B = '10000000-0000-4000-8000-000000000002'
const hours = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null }

describe('schema constraints', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = await buildTestApp()
  })
  afterAll(async () => {
    await app.close()
  })
  beforeEach(async () => {
    await resetDb(app.deps.db)
    await app.deps.db.insert(schema.clinics).values([
      { id: CLINIC_A, slug: 'a', name: 'A', address: 'a', timezone: 'UTC', openingHours: hours },
      { id: CLINIC_B, slug: 'b', name: 'B', address: 'b', timezone: 'UTC', openingHours: hours },
    ])
  })

  const user = (over: Partial<schema.NewUser>): schema.NewUser => ({
    email: 'x@example.com',
    passwordHash: 'h',
    role: 'owner',
    displayName: 'X',
    clinicId: CLINIC_A,
    ...over,
  })

  it('users: owners and vets must have a clinic, admins must not', async () => {
    const db = app.deps.db
    await expectDbError(
      db.insert(schema.users).values(user({ role: 'owner', clinicId: null })),
      /users_role_clinic_check/,
    )
    await expectDbError(
      db.insert(schema.users).values(user({ role: 'admin', clinicId: CLINIC_A })),
      /users_role_clinic_check/,
    )
    await db.insert(schema.users).values(user({ role: 'admin', clinicId: null }))
  })

  it('users: the same email can exist once per clinic, and again at another clinic', async () => {
    const db = app.deps.db
    await db.insert(schema.users).values(user({ clinicId: CLINIC_A }))
    await expectDbError(
      db.insert(schema.users).values(user({ clinicId: CLINIC_A })),
      /users_clinic_email_unique/,
    )
    await db.insert(schema.users).values(user({ clinicId: CLINIC_B }))
  })

  it('users: admin emails are globally unique', async () => {
    const db = app.deps.db
    await db.insert(schema.users).values(user({ role: 'admin', clinicId: null, email: 'admin@x.com' }))
    await expectDbError(
      db.insert(schema.users).values(user({ role: 'admin', clinicId: null, email: 'admin@x.com' })),
      /users_admin_email_unique/,
    )
  })

  it('pets: microchip is unique within a clinic, not globally', async () => {
    const db = app.deps.db
    const [ua] = await db
      .insert(schema.users)
      .values(user({ clinicId: CLINIC_A }))
      .returning()
    const [ub] = await db
      .insert(schema.users)
      .values(user({ clinicId: CLINIC_B }))
      .returning()
    const [oa] = await db
      .insert(schema.owners)
      .values({ userId: ua!.id, clinicId: CLINIC_A, phone: '1' })
      .returning()
    const [ob] = await db
      .insert(schema.owners)
      .values({ userId: ub!.id, clinicId: CLINIC_B, phone: '2' })
      .returning()
    const pet = (ownerId: string, clinicId: string): schema.NewPet => ({
      ownerId,
      clinicId,
      name: 'P',
      species: 'dog',
      sex: 'male',
      microchip: 'CHIP',
    })
    await db.insert(schema.pets).values(pet(oa!.id, CLINIC_A))
    await expectDbError(db.insert(schema.pets).values(pet(oa!.id, CLINIC_A)), /pets_clinic_microchip_unique/)
    await db.insert(schema.pets).values(pet(ob!.id, CLINIC_B))
  })

  it('appointments: a vet cannot have two open bookings that overlap', async () => {
    const db = app.deps.db
    const [owner] = await db
      .insert(schema.users)
      .values(user({ clinicId: CLINIC_A }))
      .returning()
    const [vet] = await db
      .insert(schema.users)
      .values(user({ role: 'vet', clinicId: CLINIC_A, email: 'vet@x.com' }))
      .returning()
    const [o] = await db
      .insert(schema.owners)
      .values({ userId: owner!.id, clinicId: CLINIC_A, phone: '1' })
      .returning()
    const [p] = await db
      .insert(schema.pets)
      .values({ ownerId: o!.id, clinicId: CLINIC_A, name: 'P', species: 'dog', sex: 'male' })
      .returning()
    const at = (h: number) => new Date(Date.UTC(2030, 0, 1, 0, h * 60, 0))
    const booking = (
      startsAt: Date,
      endsAt: Date,
      status: schema.AppointmentStatus,
    ): schema.NewAppointment => ({
      petId: p!.id,
      clinicId: CLINIC_A,
      vetUserId: vet!.id,
      startsAt,
      endsAt,
      status,
      reason: 'r',
    })
    await db.insert(schema.appointments).values(booking(at(10), at(11), 'confirmed'))
    await expectDbError(
      db.insert(schema.appointments).values(booking(at(10), at(10.5), 'requested')),
      /appointments_vet_no_overlap/,
    )
    // Adjacent slots do not overlap (half-open ranges).
    await db.insert(schema.appointments).values(booking(at(11), at(12), 'requested'))
    // A cancelled booking does not block the slot.
    await db.insert(schema.appointments).values(booking(at(10), at(11), 'cancelled'))
  })

  it('extensions vector and btree_gist are installed', async () => {
    const result = await app.deps.db.execute(sql`select extname from pg_extension order by extname`)
    const names = result.rows.map((r) => r['extname'])
    expect(names).toEqual(expect.arrayContaining(['btree_gist', 'vector']))
  })
})
