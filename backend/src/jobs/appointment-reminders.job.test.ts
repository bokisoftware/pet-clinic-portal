import { beforeEach, describe, expect, it } from 'vitest'
import { FakeAppointmentsRepository } from '../../test/fakes/appointments.repository.js'
import { FakeClinicsRepository } from '../../test/fakes/clinics.repository.js'
import { FakeClock } from '../../test/fakes/clock.js'
import { fakeNotifications } from '../../test/fakes/notifications.js'
import { FakeOwnersRepository } from '../../test/fakes/owners.repository.js'
import { FakePetsRepository } from '../../test/fakes/pets.repository.js'
import { FakeUsersRepository } from '../../test/fakes/users.repository.js'
import { relativeDay, runAppointmentReminders } from './appointment-reminders.job.js'

const closed = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null }

describe('appointment-reminders job', () => {
  let users: FakeUsersRepository
  let owners: FakeOwnersRepository
  let pets: FakePetsRepository
  let clinics: FakeClinicsRepository
  let appointments: FakeAppointmentsRepository
  let clock: FakeClock
  let notifications: ReturnType<typeof fakeNotifications>
  let clinicId: string
  let petId: string
  let ownerUserId: string
  const config = { appointmentReminderHours: 24 }

  beforeEach(async () => {
    users = new FakeUsersRepository()
    owners = new FakeOwnersRepository(users)
    pets = new FakePetsRepository(owners, users)
    clinics = new FakeClinicsRepository()
    appointments = new FakeAppointmentsRepository({ pets, owners, users, clinics })
    clock = new FakeClock(new Date('2026-06-15T10:00:00.000Z')) // 12:00 Berlin
    notifications = fakeNotifications(clock)
    clinicId = (
      await clinics.create({
        slug: 'a',
        name: 'A',
        address: '',
        timezone: 'Europe/Berlin',
        openingHours: closed,
      })
    ).id
    const m = await owners.createWithUser(
      { clinicId, email: 'mia@x', passwordHash: 'h', role: 'owner', displayName: 'Mia' },
      { phone: '1' },
    )
    ownerUserId = m.user.id
    petId = (await pets.create({ ownerId: m.owner.id, clinicId, name: 'Max', species: 'dog', sex: 'male' }))
      .id
  })

  const deps = () => ({ appointments, notifications: notifications.service, clock, config })
  const at = (iso: string, status: 'requested' | 'confirmed' = 'confirmed') =>
    appointments.add({
      petId,
      clinicId,
      vetUserId: 'vet',
      startsAt: new Date(iso),
      endsAt: new Date(new Date(iso).getTime() + 1_800_000),
      status,
      reason: 'r',
    })

  it('creates an appointment.reminder for a confirmed appointment starting within the window', async () => {
    const a = at('2026-06-16T08:00:00.000Z') // tomorrow 10:00 Berlin
    expect(await runAppointmentReminders(deps())).toEqual({ created: 1, candidates: 1 })
    expect(notifications.repo.rows[0]).toMatchObject({
      kind: 'appointment.reminder',
      recipientUserId: ownerUserId,
      dedupeKey: `appointment.reminder:${a.id}`,
      title: 'Reminder: Max tomorrow at 10:00',
      data: { petId, appointmentId: a.id },
    })
  })

  it('ignores requested appointments and confirmed ones outside the window', async () => {
    at('2026-06-16T08:00:00.000Z', 'requested')
    at('2026-06-16T10:30:00.000Z') // 24h30 ahead
    at('2026-06-15T09:00:00.000Z') // already started
    expect(await runAppointmentReminders(deps())).toEqual({ created: 0, candidates: 0 })
  })

  it('a second run creates nothing (dedupe)', async () => {
    at('2026-06-15T16:00:00.000Z')
    expect((await runAppointmentReminders(deps())).created).toBe(1)
    expect(await runAppointmentReminders(deps())).toEqual({ created: 0, candidates: 1 })
  })

  it('relativeDay says today, tomorrow or the date in the clinic zone', () => {
    const now = new Date('2026-06-15T10:00:00.000Z')
    expect(relativeDay(new Date('2026-06-15T20:00:00.000Z'), now, 'Europe/Berlin')).toBe('today')
    expect(relativeDay(new Date('2026-06-15T22:30:00.000Z'), now, 'Europe/Berlin')).toBe('tomorrow') // 00:30 Berlin next day
    expect(relativeDay(new Date('2026-06-18T08:00:00.000Z'), now, 'Europe/Berlin')).toBe('on 2026-06-18')
  })
})
