import type { FastifyInstance } from 'fastify'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { buildTestApp } from '../helpers/app.js'
import { authHeader } from '../helpers/auth.js'
import { seedAll, seedClinic } from '../helpers/seed.js'

describe('admin API', () => {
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

  it('GET /admin/clinics: 200 with every clinic including deactivated ones; 403 for a vet; 401 without a token', async () => {
    await app.inject({
      method: 'POST',
      url: `/api/v1/clinics/${seedClinic('southTails').id}/deactivate`,
      headers: authHeader(app, 'admin'),
    })
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/clinics',
      headers: authHeader(app, 'admin'),
    })
    expect(res.statusCode).toBe(200)
    const rows: { slug: string; isActive: boolean }[] = res.json()
    expect(rows.map((c) => c.slug).sort()).toEqual(
      [seedClinic('northPaws').slug, seedClinic('southTails').slug].sort(),
    )
    expect(rows.find((c) => c.slug === seedClinic('southTails').slug)?.isActive).toBe(false)
    const pub = await app.inject({ method: 'GET', url: '/api/v1/clinics' })
    expect(pub.json().map((c: { slug: string }) => c.slug)).toEqual([seedClinic('northPaws').slug])
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/api/v1/admin/clinics',
          headers: authHeader(app, 'anaNovak'),
        })
      ).statusCode,
    ).toBe(403)
    expect((await app.inject({ method: 'GET', url: '/api/v1/admin/clinics' })).statusCode).toBe(401)
  })
})
