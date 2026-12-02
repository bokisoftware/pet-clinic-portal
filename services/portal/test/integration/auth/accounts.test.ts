import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { REFRESH_COOKIE } from '../../../src/common/auth/auth.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { manifest, seedAll, seedClinic, seedUser } from '../../helpers/seed.js';

describe('accounts API', () => {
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

  const signupBody = {
    clinicName: 'Riverbank Animal Care',
    address: '5 River Road',
    timezone: 'Europe/Belgrade',
    displayName: 'Dr. Emily Moore',
    email: 'mila@test.com',
    password: 'tall-otter-sails-42',
  };

  describe('POST /auth/signup', () => {
    it('201 creates the clinic and a manager who is logged in and can change the clinic', async () => {
      const res = await app.inject({ method: 'POST', url: '/api/v1/auth/signup', payload: signupBody });
      expect(res.statusCode).toBe(201);
      const body = res.json<{
        accessToken: string;
        user: { clinicId: string; clinicSlug: string; isManager: boolean };
      }>();
      expect(body.user).toMatchObject({ clinicSlug: 'riverbank-animal-care', isManager: true });
      expect(res.cookies.some((c) => c.name === REFRESH_COOKIE)).toBe(true);

      const portal = await app.inject({ method: 'GET', url: '/api/v1/clinics/riverbank-animal-care' });
      expect(portal.json()).toMatchObject({ name: 'Riverbank Animal Care', timezone: 'Europe/Belgrade' });

      const update = await app.inject({
        method: 'PATCH',
        url: `/api/v1/clinics/${body.user.clinicId}`,
        headers: { authorization: `Bearer ${body.accessToken}` },
        payload: { address: '6 River Road' },
      });
      expect(update.statusCode).toBe(200);

      const login = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: signupBody.email, password: signupBody.password },
      });
      expect(login.statusCode).toBe(200);
    });

    it('409 for a vet email in use; 400 for a bad time zone or missing fields', async () => {
      const taken = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/signup',
        payload: { ...signupBody, email: seedUser('annJames').email },
      });
      expect(taken.statusCode).toBe(409);
      const zone = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/signup',
        payload: { ...signupBody, timezone: 'Nowhere/City' },
      });
      expect(zone.statusCode).toBe(400);
      const missing = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/signup',
        payload: { email: 'a@test.com' },
      });
      expect(missing.statusCode).toBe(400);
    });
  });

  describe('/me', () => {
    it('GET shows manager and phone; PATCH updates name and an owner phone', async () => {
      const ann = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: authHeader(app, 'annJames'),
      });
      expect(ann.json()).toMatchObject({ isManager: true, phone: null });
      const ben = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: authHeader(app, 'benCarter'),
      });
      expect(ben.json()).toMatchObject({ isManager: false });

      const mia = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me',
        headers: authHeader(app, 'miaWalker'),
        payload: { displayName: 'Mia W.', phone: '+49 30 9999' },
      });
      expect(mia.statusCode).toBe(200);
      expect(mia.json()).toMatchObject({ displayName: 'Mia W.', phone: '+49 30 9999' });

      const vetPhone = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me',
        headers: authHeader(app, 'annJames'),
        payload: { phone: '+1' },
      });
      expect(vetPhone.statusCode).toBe(400);
      const empty = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me',
        headers: authHeader(app, 'annJames'),
        payload: {},
      });
      expect(empty.statusCode).toBe(400);
      const anonymous = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me',
        payload: { displayName: 'x' },
      });
      expect(anonymous.statusCode).toBe(401);
    });

    it('PATCH /me stores date and time preferences and returns them from GET /me', async () => {
      const saved = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me',
        headers: authHeader(app, 'miaWalker'),
        payload: { preferences: { timeZone: 'America/New_York', dateOrder: 'ymd', hourCycle: 'h23' } },
      });
      expect(saved.statusCode).toBe(200);
      const me = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: authHeader(app, 'miaWalker'),
      });
      expect(me.json()).toMatchObject({
        preferences: { timeZone: 'America/New_York', dateOrder: 'ymd', hourCycle: 'h23' },
      });
      const bad = await app.inject({
        method: 'PATCH',
        url: '/api/v1/me',
        headers: authHeader(app, 'miaWalker'),
        payload: { preferences: { dateOrder: 'yy' } },
      });
      expect(bad.statusCode).toBe(400);
    });

    it('POST /me/password needs the current password and then the new one logs in', async () => {
      const wrong = await app.inject({
        method: 'POST',
        url: '/api/v1/me/password',
        headers: authHeader(app, 'miaWalker'),
        payload: { currentPassword: 'nope-nope', newPassword: 'quiet-harbor-lamp-73' },
      });
      expect(wrong.statusCode).toBe(400);
      const ok = await app.inject({
        method: 'POST',
        url: '/api/v1/me/password',
        headers: authHeader(app, 'miaWalker'),
        payload: { currentPassword: manifest().password, newPassword: 'quiet-harbor-lamp-73' },
      });
      expect(ok.statusCode).toBe(200);
      expect(ok.json<{ accessToken: string }>().accessToken).toEqual(expect.any(String));
      const staleAccess = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: authHeader(app, 'miaWalker'),
      });
      expect(staleAccess.statusCode).toBe(401);
      const login = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: {
          clinicSlug: seedClinic('northPaws').slug,
          email: seedUser('miaWalker').email,
          password: 'quiet-harbor-lamp-73',
        },
      });
      expect(login.statusCode).toBe(200);
    });
  });

  describe('GET /clinics/:id/team', () => {
    it('lists every vet with email and manager flag for staff of the clinic; 403 for others', async () => {
      const north = seedClinic('northPaws');
      const team = await app.inject({
        method: 'GET',
        url: `/api/v1/clinics/${north.id}/team`,
        headers: authHeader(app, 'benCarter'),
      });
      expect(team.statusCode).toBe(200);
      const members = team.json<{ email: string; isManager: boolean }[]>();
      expect(members.map((m) => m.email).sort()).toEqual(
        [seedUser('annJames').email, seedUser('benCarter').email].sort(),
      );
      expect(members.find((m) => m.email === seedUser('annJames').email)?.isManager).toBe(true);
      const other = await app.inject({
        method: 'GET',
        url: `/api/v1/clinics/${north.id}/team`,
        headers: authHeader(app, 'williamClark'),
      });
      expect(other.statusCode).toBe(403);
      const owner = await app.inject({
        method: 'GET',
        url: `/api/v1/clinics/${north.id}/team`,
        headers: authHeader(app, 'miaWalker'),
      });
      expect(owner.statusCode).toBe(403);
    });

    it('a manager adds and promotes a colleague; a plain vet cannot', async () => {
      const north = seedClinic('northPaws');
      const plain = await app.inject({
        method: 'POST',
        url: `/api/v1/clinics/${north.id}/staff`,
        headers: authHeader(app, 'benCarter'),
        payload: { email: 'nurse@test.com', password: 'tall-otter-sails-42', displayName: 'Dr. New' },
      });
      expect(plain.statusCode).toBe(403);
      const created = await app.inject({
        method: 'POST',
        url: `/api/v1/clinics/${north.id}/staff`,
        headers: authHeader(app, 'annJames'),
        payload: { email: 'nurse@test.com', password: 'tall-otter-sails-42', displayName: 'Dr. New' },
      });
      expect(created.statusCode).toBe(201);
      const promoted = await app.inject({
        method: 'PATCH',
        url: `/api/v1/clinics/${north.id}/staff/${created.json<{ id: string }>().id}`,
        headers: authHeader(app, 'annJames'),
        payload: { isManager: true },
      });
      expect(promoted.json()).toMatchObject({ isManager: true });
      const lastManager = await app.inject({
        method: 'PATCH',
        url: `/api/v1/clinics/${seedClinic('southTails').id}/staff/${seedUser('williamClark').id}`,
        headers: authHeader(app, 'williamClark'),
        payload: { isManager: false },
      });
      expect(lastManager.statusCode).toBe(400);
    });
  });
});
