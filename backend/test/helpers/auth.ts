import type { FastifyInstance } from 'fastify'
import type { JwtUser } from '../../src/common/auth.js'
import { manifest, seedClinic, seedUser } from './seed.js'

// Tokens per role and clinic for integration tests, signed with the app's own TokenService.

export function tokenFor(app: FastifyInstance, userKey: string): string {
  const u = seedUser(userKey)
  const claims: JwtUser =
    u.clinic === null
      ? { sub: u.id, role: u.role }
      : { sub: u.id, role: u.role, clinicId: seedClinic(u.clinic).id }
  return app.deps.tokens.signAccess(claims)
}

export function authHeader(app: FastifyInstance, userKey: string): { authorization: string } {
  return { authorization: `Bearer ${tokenFor(app, userKey)}` }
}

/** Logs in through the HTTP API, returning the access token and the Set-Cookie header. */
export async function loginAs(app: FastifyInstance, userKey: string) {
  const u = seedUser(userKey)
  const body: Record<string, string> = { email: u.email, password: manifest().password }
  if (u.role === 'owner' && u.clinic !== null) body['clinicSlug'] = seedClinic(u.clinic).slug // staff log in by email alone (ADR 0009)
  const res = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: body })
  return res
}
