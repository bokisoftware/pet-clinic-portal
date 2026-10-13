import { expect, test } from '@playwright/test'
import { apiAs, nextMondayUtc } from '../../fixtures/api.js'
import { pet, user } from '../../fixtures/seed.js'

// Section 14: API-only checks through Playwright's request fixture, a direct line into backend behaviour.
// Appointments booked here use slots no UI spec touches (Monday 15:00Z–16:00Z with Ben).
test.describe('api: appointment status machine', () => {
  test('requested → confirmed → completed; terminal states refuse further transitions with 409', async () => {
    const mia = await apiAs('miaWalker')
    const ben = await apiAs('benCarter')
    const booked = await mia.post('/api/v1/appointments', {
      data: {
        petId: pet('max').id,
        vetUserId: user('benCarter').id,
        startsAt: nextMondayUtc(15),
        durationMinutes: 15,
        reason: 'API status machine',
      },
    })
    expect(booked.status()).toBe(201)
    const { id } = (await booked.json()) as { id: string }

    expect((await ben.post(`/api/v1/appointments/${id}/complete`)).status()).toBe(409) // not confirmed yet
    expect((await ben.post(`/api/v1/appointments/${id}/no-show`)).status()).toBe(409)
    expect((await ben.post(`/api/v1/appointments/${id}/confirm`)).status()).toBe(200)
    expect((await ben.post(`/api/v1/appointments/${id}/confirm`)).status()).toBe(409)
    const done = await ben.post(`/api/v1/appointments/${id}/complete`)
    expect(done.status()).toBe(200)
    expect(((await done.json()) as { status: string }).status).toBe('completed')
    expect((await ben.post(`/api/v1/appointments/${id}/cancel`, { data: { reason: 'late' } })).status()).toBe(
      409,
    )
    expect((await mia.post(`/api/v1/appointments/${id}/cancel`, { data: {} })).status()).toBe(409)

    await mia.dispose()
    await ben.dispose()
  })

  test('requested → cancelled by the owner; staff cancellation needs a reason', async () => {
    const mia = await apiAs('miaWalker')
    const ana = await apiAs('anaNovak')
    const booked = await mia.post('/api/v1/appointments', {
      data: {
        petId: pet('max').id,
        vetUserId: user('benCarter').id,
        startsAt: nextMondayUtc(15, 30),
        durationMinutes: 15,
        reason: 'API cancel',
      },
    })
    expect(booked.status()).toBe(201)
    const { id } = (await booked.json()) as { id: string }
    expect((await ana.post(`/api/v1/appointments/${id}/cancel`, { data: {} })).status()).toBe(400)
    const cancelled = await mia.post(`/api/v1/appointments/${id}/cancel`, { data: {} })
    expect(cancelled.status()).toBe(200)
    expect(((await cancelled.json()) as { status: string }).status).toBe('cancelled')
    expect((await ana.post(`/api/v1/appointments/${id}/confirm`)).status()).toBe(409)
    await mia.dispose()
    await ana.dispose()
  })
})
