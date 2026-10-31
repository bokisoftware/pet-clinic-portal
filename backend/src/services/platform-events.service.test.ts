import { beforeEach, describe, expect, it } from 'vitest'
import { FakeAppointmentsRepository } from '../../test/fakes/appointments.repository.js'
import { FakeClinicsRepository } from '../../test/fakes/clinics.repository.js'
import { FakeClock } from '../../test/fakes/clock.js'
import { fakeNotifications } from '../../test/fakes/notifications.js'
import { FakeOwnersRepository } from '../../test/fakes/owners.repository.js'
import { FakePetsRepository } from '../../test/fakes/pets.repository.js'
import { FakeUsersRepository } from '../../test/fakes/users.repository.js'
import type { ConsumedEventsRepo } from '../domain/repositories/outbox.repository.js'
import { formatMoney, NOTIFY_WITHIN_MS, PlatformEventsService } from './platform-events.service.js'

class MemoryConsumed implements ConsumedEventsRepo {
  seen = new Set<string>()
  async markConsumed(id: string): Promise<boolean> {
    if (this.seen.has(id)) return false
    this.seen.add(id)
    return true
  }
}

const NOW = new Date('2026-10-31T12:00:00.000Z')
const OWNER_USER = '00000000-0000-4000-8000-0000000000a1'
const VET_USER = '00000000-0000-4000-8000-0000000000b1'
const APPOINTMENT = '00000000-0000-4000-8000-0000000000d1'

describe('PlatformEventsService', () => {
  let clock: FakeClock
  let notifications: ReturnType<typeof fakeNotifications>
  let consumed: MemoryConsumed
  let service: PlatformEventsService
  let clinicId: string
  let petId: string
  let counter = 0

  const envelope = (type: string, data: Record<string, unknown>, time = NOW.toISOString()) => {
    counter += 1
    return JSON.stringify({
      specversion: '1.0',
      id: `00000000-0000-4000-8000-${String(counter).padStart(12, '0')}`,
      source: '/petportal/billing',
      type,
      time,
      subject: 'x',
      datacontenttype: 'application/json',
      data,
    })
  }

  beforeEach(async () => {
    clock = new FakeClock(NOW)
    notifications = fakeNotifications(clock)
    consumed = new MemoryConsumed()
    const users = new FakeUsersRepository()
    const owners = new FakeOwnersRepository(users)
    const pets = new FakePetsRepository(owners, users)
    const clinics = new FakeClinicsRepository()
    const appointments = new FakeAppointmentsRepository()
    service = new PlatformEventsService(
      notifications.service,
      consumed,
      pets,
      owners,
      appointments,
      clinics,
      clock,
    )
    clinicId = (
      await clinics.create({
        slug: 'n',
        name: 'North',
        address: '',
        timezone: 'Europe/Berlin',
        openingHours: { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null },
      })
    ).id
    const { owner } = await owners.createWithUser(
      { id: OWNER_USER, clinicId, email: 'o@n', passwordHash: 'h', role: 'owner', displayName: 'Owner' },
      { phone: '+1' },
    )
    petId = (
      await pets.create({
        clinicId,
        ownerId: owner.id,
        name: 'Max',
        species: 'dog',
        sex: 'male',
        neutered: true,
      })
    ).id
    appointments.add({
      id: APPOINTMENT,
      clinicId,
      petId,
      vetUserId: VET_USER,
      startsAt: new Date('2026-11-02T08:00:00.000Z'),
      endsAt: new Date('2026-11-02T08:30:00.000Z'),
      status: 'confirmed',
      reason: 'Check',
    })
  })

  const invoice = () => ({
    invoiceId: '00000000-0000-4000-8000-0000000000c1',
    invoiceNumber: 'NP-2026-000001',
    clinicId,
    petId,
    ownerUserId: OWNER_USER,
    totalCents: 6050,
    currency: 'EUR',
  })

  it('tells the owner about an issued invoice with the pet name and the amount, once', async () => {
    const raw = envelope('petportal.invoice.issued.v1', invoice())
    expect(await service.handle(raw)).toBe('handled')
    expect(await service.handle(raw)).toBe('duplicate')
    expect(notifications.repo.rows).toHaveLength(1)
    expect(notifications.repo.rows[0]).toMatchObject({
      recipientUserId: OWNER_USER,
      kind: 'invoice.issued',
      title: 'Invoice for Max',
      body: 'NP-2026-000001: €60.50',
    })
  })

  it('skips history, unknown types, garbage and malformed data', async () => {
    const old = new Date(NOW.getTime() - NOTIFY_WITHIN_MS - 1000).toISOString()
    expect(await service.handle(envelope('petportal.invoice.issued.v1', invoice(), old))).toBe('stale')
    expect(await service.handle(envelope('petportal.invoice.paid.v1', invoice()))).toBe('ignored')
    expect(await service.handle('not json')).toBe('invalid')
    expect(await service.handle(JSON.stringify({ hello: 'world' }))).toBe('invalid')
    expect(await service.handle(envelope('petportal.invoice.issued.v1', { invoiceId: 1 }))).toBe('invalid')
    expect(notifications.repo.rows).toHaveLength(0)
  })

  it('warns the owner about a weight change in plain words', async () => {
    const outcome = await service.handle(
      envelope('petportal.insight.weight_anomaly.v1', {
        petId,
        clinicId,
        ownerUserId: OWNER_USER,
        latestKg: 34.9,
        expectedKg: 32.6,
        deltaPct: 7.06,
        measuredAt: NOW.toISOString(),
      }),
    )
    expect(outcome).toBe('handled')
    expect(notifications.repo.rows[0]).toMatchObject({
      title: "Max's weight changed",
      body: '34.9 kg is 7.1% above the usual trend. A check-up can rule out a problem.',
    })
    const unknownPet = await service.handle(
      envelope('petportal.insight.weight_anomaly.v1', {
        petId: '00000000-0000-4000-8000-0000000000ff',
        clinicId,
        ownerUserId: OWNER_USER,
        latestKg: 3,
        expectedKg: 3.3,
        deltaPct: -9,
      }),
    )
    expect(unknownPet).toBe('ignored')
  })

  it('tells the vet about a likely no-show in the clinic time zone', async () => {
    const outcome = await service.handle(
      envelope('petportal.insight.no_show_risk.v1', {
        appointmentId: APPOINTMENT,
        clinicId,
        vetUserId: VET_USER,
        startsAt: '2026-11-02T08:00:00.000Z',
        probability: 0.414,
      }),
    )
    expect(outcome).toBe('handled')
    expect(notifications.repo.rows[0]).toMatchObject({
      recipientUserId: VET_USER,
      kind: 'insight.no_show_risk',
    })
    expect(notifications.repo.rows[0]?.body).toContain('41% chance')
    expect(notifications.repo.rows[0]?.body).toContain('09:00')
  })

  it("never notifies someone who does not own the pet or is not the visit's vet", async () => {
    const stranger = '00000000-0000-4000-8000-0000000000e9'
    expect(
      await service.handle(envelope('petportal.invoice.issued.v1', { ...invoice(), ownerUserId: stranger })),
    ).toBe('ignored')
    expect(
      await service.handle(
        envelope('petportal.insight.weight_anomaly.v1', {
          petId,
          clinicId,
          ownerUserId: stranger,
          latestKg: 30,
          expectedKg: 28,
          deltaPct: 7,
        }),
      ),
    ).toBe('ignored')
    expect(
      await service.handle(
        envelope('petportal.insight.no_show_risk.v1', {
          appointmentId: APPOINTMENT,
          clinicId,
          vetUserId: stranger,
          startsAt: '2026-11-02T08:00:00.000Z',
          probability: 0.5,
        }),
      ),
    ).toBe('ignored')
    expect(notifications.repo.rows).toHaveLength(0)
  })

  it('a failed notification insert is not marked consumed, so the redelivery succeeds', async () => {
    const raw = envelope('petportal.invoice.issued.v1', invoice())
    const insert = notifications.repo.insertIgnoringDuplicate.bind(notifications.repo)
    notifications.repo.insertIgnoringDuplicate = async () => {
      throw new Error('database blip')
    }
    await expect(service.handle(raw)).rejects.toThrow('database blip')
    expect(consumed.seen.size).toBe(0)
    notifications.repo.insertIgnoringDuplicate = insert
    expect(await service.handle(raw)).toBe('handled')
    expect(notifications.repo.rows).toHaveLength(1)
  })

  it('rejects envelope ids that are not uuids', async () => {
    expect(
      await service.handle(
        JSON.stringify({
          specversion: '1.0',
          id: 'x',
          type: 'petportal.invoice.issued.v1',
          time: NOW.toISOString(),
          subject: 's',
          data: invoice(),
        }),
      ),
    ).toBe('invalid')
  })

  it('formats money in the invoice currency', () => {
    expect(formatMoney(4500, 'USD')).toBe('$45.00')
    expect(formatMoney(0, 'EUR')).toBe('€0.00')
  })
})
