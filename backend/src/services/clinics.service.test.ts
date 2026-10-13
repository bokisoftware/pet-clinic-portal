import { beforeEach, describe, expect, it } from 'vitest'
import { NotFoundError } from '../common/errors.js'
import { FakeClinicsRepository } from '../../test/fakes/clinics.repository.js'
import { FakeUsersRepository } from '../../test/fakes/users.repository.js'
import { ClinicsService } from './clinics.service.js'

const hours = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null }

describe('ClinicsService (read side)', () => {
  let clinics: FakeClinicsRepository
  let users: FakeUsersRepository
  let service: ClinicsService

  beforeEach(async () => {
    clinics = new FakeClinicsRepository()
    users = new FakeUsersRepository()
    service = new ClinicsService(clinics, users)
    const a = await clinics.create({
      slug: 'a',
      name: 'Zeta',
      address: '',
      timezone: 'UTC',
      openingHours: hours,
    })
    await clinics.create({ slug: 'b', name: 'Alpha', address: '', timezone: 'UTC', openingHours: hours })
    await clinics.create({
      slug: 'off',
      name: 'Off',
      address: '',
      timezone: 'UTC',
      openingHours: hours,
      isActive: false,
    })
    await users.create({
      clinicId: a.id,
      email: 'v1@a',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet One',
      specialties: ['surgery'],
    })
    await users.create({
      clinicId: a.id,
      email: 'v2@a',
      passwordHash: 'h',
      role: 'vet',
      displayName: 'Vet Two',
      isActive: false,
    })
    await users.create({
      clinicId: a.id,
      email: 'o@a',
      passwordHash: 'h',
      role: 'owner',
      displayName: 'Owner',
    })
  })

  it('lists active clinics sorted by name', async () => {
    expect((await service.listActive()).map((c) => c.slug)).toEqual(['b', 'a'])
  })

  it('getBySlug throws NotFoundError for an unknown slug', async () => {
    await expect(service.getBySlug('nope')).rejects.toBeInstanceOf(NotFoundError)
  })

  it('listStaff returns only active vets with their specialties', async () => {
    expect(await service.listStaff('a')).toEqual([
      { id: expect.any(String), displayName: 'Vet One', specialties: ['surgery'] },
    ])
  })
})
