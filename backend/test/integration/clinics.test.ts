import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { buildTestApp } from '../helpers/app.js'
import { seedAll, seedClinic, seedUser } from '../helpers/seed.js'

describe('clinics API (read side)', () => {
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

  it('GET /clinics: 200 with both active clinics', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/clinics' })
    expect(res.statusCode).toBe(200)
    expect(
      res
        .json()
        .map((c: { slug: string }) => c.slug)
        .sort(),
    ).toEqual([seedClinic('northPaws').slug, seedClinic('southTails').slug].sort())
  })

  it('GET /clinics/:slug: 200 with opening hours; 404 when unknown', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/v1/clinics/${seedClinic('northPaws').slug}` })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({
      id: seedClinic('northPaws').id,
      timezone: 'Europe/Berlin',
      openingHours: { mon: { open: '08:00', close: '18:00' }, sun: null },
    })
    expect((await app.inject({ method: 'GET', url: '/api/v1/clinics/nope' })).statusCode).toBe(404)
  })

  it('GET /clinics/:slug/staff: 200 with only that clinic’s active vets; 404 when unknown', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/clinics/${seedClinic('northPaws').slug}/staff`,
    })
    expect(res.statusCode).toBe(200)
    const ids = res.json().map((s: { id: string }) => s.id)
    expect(ids.sort()).toEqual([seedUser('anaNovak').id, seedUser('benCarter').id].sort())
    expect(ids).not.toContain(seedUser('weiChen').id)
    expect(res.json().find((s: { id: string }) => s.id === seedUser('anaNovak').id)).toMatchObject({
      displayName: 'Dr. Ana Novak',
      specialties: ['general', 'surgery'],
    })
    expect((await app.inject({ method: 'GET', url: '/api/v1/clinics/nope/staff' })).statusCode).toBe(404)
  })
})
