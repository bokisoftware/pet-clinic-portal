import { expect, test } from '@playwright/test'
import { apiAs } from '../../fixtures/api.js'
import { clinic, manifest, pet, user } from '../../fixtures/seed.js'

// Section 14: clinic isolation. A vet or owner of clinic B gets 403/404 on a clinic A resource, every time.
test.describe('api: clinic isolation', () => {
  test('south-tails accounts cannot reach north-paws data', async () => {
    const wei = await apiAs('weiChen') // south-tails vet
    const noah = await apiAs('noahReed') // south-tails owner
    const max = pet('max').id
    const maxAppt = manifest().appointments['maxFollowUpRequested']!
    const maxRecord = manifest().records['maxRabies']!

    expect((await wei.get(`/api/v1/patients/${max}`)).status()).toBe(404)
    expect((await wei.get(`/api/v1/pets/${max}/records`)).status()).toBe(404)
    expect((await wei.get(`/api/v1/records/${maxRecord}`)).status()).toBe(404)
    expect((await wei.get(`/api/v1/appointments/${maxAppt}`)).status()).toBe(404)
    expect((await wei.post(`/api/v1/appointments/${maxAppt}/confirm`)).status()).toBe(404)
    expect((await wei.get(`/api/v1/appointments/${maxAppt}/brief`)).status()).toBe(404)
    expect(
      (
        await wei.post(`/api/v1/pets/${max}/records`, {
          data: { kind: 'weight', occurredAt: new Date(Date.now() - 60_000).toISOString(), data: { kg: 1 } },
        })
      ).status(),
    ).toBe(404)

    expect((await noah.get(`/api/v1/pets/${max}`)).status()).toBe(404)
    expect((await noah.post(`/api/v1/pets/${max}/assistant`, { data: { question: 'q' } })).status()).toBe(404)
    expect(
      (
        await noah.post('/api/v1/appointments', {
          data: {
            petId: max,
            vetUserId: user('anaNovak').id,
            startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
            durationMinutes: 30,
            reason: 'x',
          },
        })
      ).status(),
    ).toBe(404)

    // The patient list of each vet is its own clinic only.
    const weiPatients = (await (await wei.get('/api/v1/patients')).json()) as { pet: { id: string } }[]
    expect(weiPatients.map((p) => p.pet.id)).not.toContain(max)
    await wei.dispose()
    await noah.dispose()
  })

  test('the same email at two clinics is two accounts with two different pets', async () => {
    const north = await apiAs('samRiversNorth')
    const south = await apiAs('samRiversSouth')
    const northPets = (await (await north.get('/api/v1/pets')).json()) as { id: string }[]
    const southPets = (await (await south.get('/api/v1/pets')).json()) as { id: string }[]
    expect(northPets.map((p) => p.id)).toEqual([pet('luna').id])
    expect(southPets.map((p) => p.id)).toEqual([pet('biscuit').id])
    expect((await north.get(`/api/v1/pets/${pet('biscuit').id}`)).status()).toBe(404)
    expect((await south.get(`/api/v1/pets/${pet('luna').id}`)).status()).toBe(404)
    const me = (await (await north.get('/api/v1/me')).json()) as { clinicSlug: string }
    expect(me.clinicSlug).toBe(clinic('northPaws').slug)
    await north.dispose()
    await south.dispose()
  })
})
