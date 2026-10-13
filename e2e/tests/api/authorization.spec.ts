import { expect, test, type APIRequestContext } from '@playwright/test'
import { apiAs, API_URL } from '../../fixtures/api.js'
import { clinic, manifest, pet } from '../../fixtures/seed.js'

// Section 14: the authorization matrix. Each row is (actor, request) → expected status. Read-only requests.
type Row = {
  actor: string
  method: 'get' | 'post'
  path: string
  expect: number
  note: string
  data?: unknown
}

// Fastify validates the body before the role preHandler runs, so POST rows carry a body that passes validation.
const CLINIC_BODY = {
  slug: 'matrix-clinic',
  name: 'Matrix',
  address: '1 Test St',
  timezone: 'UTC',
  openingHours: { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null },
}
const STAFF_BODY = { email: 'matrix.vet@example.com', password: 'Passw0rd!', displayName: 'Dr Matrix' }

test.describe('api: authorization matrix', () => {
  test('role gating per route', async ({ request }) => {
    const north = clinic('northPaws')
    const max = pet('max').id
    const appt = manifest().appointments['maxFollowUpRequested']!
    const rows: Row[] = [
      { actor: 'anonymous', method: 'get', path: '/api/v1/me', expect: 401, note: 'no token' },
      {
        actor: 'anonymous',
        method: 'get',
        path: `/api/v1/clinics/${north.slug}`,
        expect: 200,
        note: 'public clinic read',
      },
      { actor: 'miaWalker', method: 'get', path: '/api/v1/pets', expect: 200, note: 'owner lists own pets' },
      { actor: 'anaNovak', method: 'get', path: '/api/v1/pets', expect: 403, note: 'vet has no /pets' },
      {
        actor: 'miaWalker',
        method: 'get',
        path: '/api/v1/patients',
        expect: 403,
        note: 'owner has no /patients',
      },
      {
        actor: 'anaNovak',
        method: 'get',
        path: '/api/v1/patients',
        expect: 200,
        note: 'vet lists clinic patients',
      },
      {
        actor: 'admin',
        method: 'get',
        path: '/api/v1/patients',
        expect: 400,
        note: 'admin must name a clinic',
      },
      {
        actor: 'admin',
        method: 'get',
        path: `/api/v1/patients?clinicId=${north.id}`,
        expect: 200,
        note: 'admin with clinic',
      },
      {
        actor: 'miaWalker',
        method: 'get',
        path: `/api/v1/appointments/${appt}/brief`,
        expect: 403,
        note: 'brief is vet-only',
      },
      {
        actor: 'benCarter',
        method: 'get',
        path: `/api/v1/appointments/${appt}/brief`,
        expect: 200,
        note: 'any vet of the clinic',
      },
      {
        actor: 'admin',
        method: 'get',
        path: `/api/v1/appointments/${appt}/brief`,
        expect: 403,
        note: 'admins get no brief',
      },
      {
        actor: 'anaNovak',
        method: 'post',
        path: `/api/v1/pets/${max}/assistant`,
        expect: 403,
        note: 'assistant is owner-only',
        data: { question: 'q' },
      },
      { actor: 'anaNovak', method: 'get', path: '/api/v1/admin/clinics', expect: 403, note: 'admin routes' },
      {
        actor: 'miaWalker',
        method: 'post',
        path: '/api/v1/admin/ask',
        expect: 403,
        note: 'admin routes',
        data: { question: 'q' },
      },
      {
        actor: 'admin',
        method: 'get',
        path: '/api/v1/admin/knowledge',
        expect: 200,
        note: 'admin reads knowledge',
      },
      {
        actor: 'miaWalker',
        method: 'post',
        path: `/api/v1/appointments/${appt}/confirm`,
        expect: 403,
        note: 'owners cannot confirm',
      },
      {
        actor: 'miaWalker',
        method: 'post',
        path: '/api/v1/clinics',
        expect: 403,
        note: 'owners cannot create clinics',
        data: CLINIC_BODY,
      },
      {
        actor: 'anaNovak',
        method: 'post',
        path: `/api/v1/clinics/${north.id}/staff`,
        expect: 403,
        note: 'vets cannot create staff',
        data: STAFF_BODY,
      },
    ]
    const contexts = new Map<string, APIRequestContext>()
    for (const row of rows) {
      let ctx = contexts.get(row.actor)
      if (!ctx) {
        ctx = row.actor === 'anonymous' ? request : await apiAs(row.actor)
        contexts.set(row.actor, ctx)
      }
      const res =
        row.method === 'get'
          ? await ctx.get(`${API_URL}${row.path}`)
          : await ctx.post(`${API_URL}${row.path}`, { data: row.data ?? {} })
      expect(res.status(), `${row.actor} ${row.method.toUpperCase()} ${row.path} (${row.note})`).toBe(
        row.expect,
      )
    }
    for (const [name, ctx] of contexts) if (name !== 'anonymous') await ctx.dispose()
  })
})
