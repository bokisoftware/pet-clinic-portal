import type { FastifyInstance } from 'fastify';
import type { JwtUser } from '../../src/common/auth/auth.js';
import { manifest, seedClinic, seedUser } from './seed.js';

export function tokenFor(app: FastifyInstance, userKey: string): string {
  const u = seedUser(userKey);
  const claims: JwtUser =
    u.clinic === null
      ? { sub: u.id, role: u.role }
      : { sub: u.id, role: u.role, clinicId: seedClinic(u.clinic).id };
  return app.deps.tokens.signAccess(claims);
}

export function authHeader(app: FastifyInstance, userKey: string): { authorization: string } {
  return { authorization: `Bearer ${tokenFor(app, userKey)}` };
}

export async function loginAs(app: FastifyInstance, userKey: string) {
  const u = seedUser(userKey);
  const body: Record<string, string> = { email: u.email, password: manifest().password };
  if (u.role === 'owner' && u.clinic !== null) body['clinicSlug'] = seedClinic(u.clinic).slug;
  const res = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload: body });
  return res;
}
