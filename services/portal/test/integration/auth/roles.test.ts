import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { REFRESH_COOKIE } from '../../../src/common/auth/auth.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedPassword, seedUser } from '../../helpers/seed.js';

describe('one account, two roles', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
    app.activeUsers.clear();
  });

  const login = (email: string, as?: 'vet' | 'admin') =>
    app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email, password: seedPassword(), ...(as ? { as } : {}) },
    });

  it('Ann logs in as a vet, switches to the admin console and back, and the refresh keeps the role', async () => {
    const vet = await login(seedUser('annJames').email);
    expect(vet.json()).toMatchObject({ user: { role: 'vet', roles: ['vet', 'admin'] } });
    const bearer = { authorization: `Bearer ${vet.json<{ accessToken: string }>().accessToken}` };

    const toAdmin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/role',
      headers: bearer,
      payload: { role: 'admin' },
    });
    expect(toAdmin.statusCode).toBe(200);
    const adminBearer = { authorization: `Bearer ${toAdmin.json<{ accessToken: string }>().accessToken}` };
    const clinics = await app.inject({ method: 'GET', url: '/api/v1/admin/clinics', headers: adminBearer });
    expect(clinics.statusCode).toBe(200);
    const patients = await app.inject({ method: 'GET', url: '/api/v1/patients', headers: adminBearer });
    expect(patients.statusCode).toBe(400);

    const cookie = toAdmin.cookies.find((c) => c.name === REFRESH_COOKIE);
    const refreshed = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { [REFRESH_COOKIE]: cookie?.value ?? '' },
    });
    expect(refreshed.json()).toMatchObject({ user: { role: 'admin' } });

    const back = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/role',
      headers: adminBearer,
      payload: { role: 'vet' },
    });
    expect(back.json()).toMatchObject({ user: { role: 'vet', clinicSlug: 'north-paws' } });
  });

  it('the admin login refuses a plain vet; admins grant and revoke admin access, never the last one', async () => {
    expect((await login(seedUser('benCarter').email, 'admin')).statusCode).toBe(403);
    const admin = authHeader(app, 'admin');
    const granted = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/administrators',
      headers: admin,
      payload: { email: seedUser('benCarter').email },
    });
    expect(granted.statusCode).toBe(201);
    expect((await login(seedUser('benCarter').email, 'admin')).statusCode).toBe(200);
    const list = await app.inject({ method: 'GET', url: '/api/v1/admin/administrators', headers: admin });
    expect(
      list
        .json<{ email: string }[]>()
        .map((a) => a.email)
        .sort(),
    ).toEqual([seedUser('admin').email, seedUser('annJames').email, seedUser('benCarter').email].sort());
    const revoked = await app.inject({
      method: 'DELETE',
      url: `/api/v1/admin/administrators/${seedUser('benCarter').id}`,
      headers: admin,
    });
    expect(revoked.statusCode).toBe(200);
    expect((await login(seedUser('benCarter').email, 'admin')).statusCode).toBe(403);
    const byVet = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/administrators',
      headers: authHeader(app, 'annJames'),
    });
    expect(byVet.statusCode).toBe(403);
  });
});
