import { request, type APIRequestContext } from '@playwright/test'
import { credentials } from './seed.js'

// Direct API access for e2e (section 14): tests that need data the UI cannot create yet, and tests/api/.

export const API_URL = process.env['API_URL'] ?? 'http://localhost:3000'

/** An API context authenticated as a seeded account. Dispose it when done. */
export async function apiAs(userKey: string): Promise<APIRequestContext> {
  const c = credentials(userKey)
  const anonymous = await request.newContext({ baseURL: API_URL })
  const body: Record<string, string> = { email: c.email, password: c.password }
  if (c.role === 'owner' && c.clinicSlug) body['clinicSlug'] = c.clinicSlug // staff and admins log in by email alone (ADR 0009)
  const login = await anonymous.post('/api/v1/auth/login', { data: body })
  if (!login.ok()) throw new Error(`api login failed for ${userKey}: ${login.status()}`)
  const { accessToken } = (await login.json()) as { accessToken: string }
  await anonymous.dispose()
  return request.newContext({
    baseURL: API_URL,
    extraHTTPHeaders: { authorization: `Bearer ${accessToken}` },
  })
}

/** Next Monday at least a week out, at the given UTC hour, as an ISO instant. */
export function nextMondayUtc(hour: number, minute = 0): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + 7)
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, minute)).toISOString()
}
