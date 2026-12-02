import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { REFRESH_COOKIE } from '../../../src/common/auth/auth.js';
import * as schema from '../../../src/db/schema/index.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader, loginAs } from '../../helpers/auth.js';
import { seedAll, seedClinic, seedPassword, seedUser } from '../../helpers/seed.js';

describe('auth API', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
  });

  const north = () => seedClinic('northPaws');
  const south = () => seedClinic('southTails');

  describe('POST /auth/register', () => {
    const body = (clinicSlug: string) => ({
      clinicSlug,
      email: 'new.owner@example.com',
      password: 'tall-otter-sails-42',
      displayName: 'New Owner',
      phone: '+49 30 0000',
    });

    it('201: creates an owner in that clinic, returns a token and sets the refresh cookie', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: body(north().slug),
      });
      expect(res.statusCode).toBe(201);
      expect(res.json()).toMatchObject({
        accessToken: expect.any(String),
        user: {
          role: 'owner',
          clinicId: north().id,
          clinicSlug: north().slug,
          email: 'new.owner@example.com',
        },
      });
      expect(res.cookies.find((c) => c.name === REFRESH_COOKIE)).toMatchObject({
        httpOnly: true,
        path: '/api/v1/auth',
      });
      const [user] = await app.deps.db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, 'new.owner@example.com'));
      expect(user?.clinicId).toBe(north().id);
      const [owner] = await app.deps.db
        .select()
        .from(schema.owners)
        .where(eq(schema.owners.userId, user!.id));
      expect(owner?.phone).toBe('+49 30 0000');
    });

    it('201: the same email registers again at a second clinic as a separate account', async () => {
      const a = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: body(north().slug),
      });
      const b = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: body(south().slug),
      });
      expect(a.statusCode).toBe(201);
      expect(b.statusCode).toBe(201);
      expect(b.json().user.id).not.toBe(a.json().user.id);
    });

    it('409: the same email at the same clinic', async () => {
      await app.inject({ method: 'POST', url: '/api/v1/auth/register', payload: body(north().slug) });
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: body(north().slug),
      });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toMatchObject({ code: 'CONFLICT', errors: [{ path: 'email' }] });
    });

    it('400: unknown clinic, and 400: schema violations', async () => {
      const unknown = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: body('nope'),
      });
      expect(unknown.statusCode).toBe(400);
      expect(unknown.json()).toMatchObject({
        code: 'VALIDATION_ERROR',
        errors: [{ path: 'clinicSlug' }],
      });
      const short = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/register',
        payload: { ...body(north().slug), password: 'short' },
      });
      expect(short.statusCode).toBe(400);
      expect(short.json()).toMatchObject({ code: 'VALIDATION_ERROR' });
      for (const weak of ['aaaaaaaaaa', 'password123', 'qwertyuiop']) {
        const refused = await app.inject({
          method: 'POST',
          url: '/api/v1/auth/register',
          payload: { ...body(north().slug), password: weak },
        });
        expect(refused.statusCode, weak).toBe(400);
        expect(refused.json<{ errors: { path: string; message: string }[] }>().errors[0]).toMatchObject({
          path: 'password',
          message: expect.stringContaining('Too easy to guess'),
        });
      }
    });
  });

  describe('POST /auth/login', () => {
    it('200: every seeded owner (at their portal) and vet (by email alone) logs in with the clinic in the token', async () => {
      for (const key of [
        'annJames',
        'benCarter',
        'williamClark',
        'lauraMiller',
        'miaWalker',
        'samRiversNorth',
        'noahReed',
        'samRiversSouth',
      ]) {
        const res = await loginAs(app, key);
        expect(res.statusCode, key).toBe(200);
        const u = seedUser(key);
        expect(res.json().user).toMatchObject({ id: u.id, role: u.role, clinicId: seedClinic(u.clinic!).id });
      }
    });

    it('200: the admin logs in without clinicSlug and has no clinic', async () => {
      const res = await loginAs(app, 'admin');
      expect(res.statusCode).toBe(200);
      expect(res.json().user).toMatchObject({ role: 'admin', clinicId: null, clinicSlug: null });
    });

    it('401: wrong password, admin via a clinic, owner without a clinic', async () => {
      const mia = seedUser('miaWalker');
      const wrong = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { clinicSlug: north().slug, email: mia.email, password: 'nope-nope-nope' },
      });
      expect(wrong.statusCode).toBe(401);
      const adminViaClinic = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { clinicSlug: north().slug, email: seedUser('admin').email, password: seedPassword() },
      });
      expect(adminViaClinic.statusCode).toBe(401);
      const ownerNoClinic = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { email: mia.email, password: seedPassword() },
      });
      expect(ownerNoClinic.statusCode).toBe(401);
    });

    it('cross-clinic: Sam at north-paws and Sam at south-tails are different accounts', async () => {
      const northSam = await loginAs(app, 'samRiversNorth');
      const southSam = await loginAs(app, 'samRiversSouth');
      expect(northSam.json().user.id).toBe(seedUser('samRiversNorth').id);
      expect(southSam.json().user.id).toBe(seedUser('samRiversSouth').id);
      expect(northSam.json().user.clinicId).toBe(north().id);
      expect(southSam.json().user.clinicId).toBe(south().id);
    });

    it("cross-clinic: a north-paws vet's credentials do not work at south-tails", async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/login',
        payload: { clinicSlug: south().slug, email: seedUser('annJames').email, password: seedPassword() },
      });
      expect(res.statusCode).toBe(401);
    });
  });

  describe('POST /auth/refresh and /auth/logout', () => {
    it('200: the refresh cookie yields a new access token; 401 without it', async () => {
      const login = await loginAs(app, 'miaWalker');
      const cookie = login.cookies.find((c) => c.name === REFRESH_COOKIE)!;
      const res = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        cookies: { [REFRESH_COOKIE]: cookie.value },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().user.id).toBe(seedUser('miaWalker').id);
      const none = await app.inject({ method: 'POST', url: '/api/v1/auth/refresh' });
      expect(none.statusCode).toBe(204);
      expect(none.body).toBe('');
      const forged = await app.inject({
        method: 'POST',
        url: '/api/v1/auth/refresh',
        cookies: { pp_refresh: 'not-a-token' },
      });
      expect(forged.statusCode).toBe(401);
    });

    it('200: logout clears the cookie', async () => {
      const res = await app.inject({ method: 'POST', url: '/api/v1/auth/logout' });
      expect(res.statusCode).toBe(200);
      const cleared = res.cookies.find((c) => c.name === REFRESH_COOKIE);
      expect(cleared?.value).toBe('');
    });
  });

  describe('GET /me', () => {
    it('200 with a token; 401 without', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/v1/me',
        headers: authHeader(app, 'williamClark'),
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({
        id: seedUser('williamClark').id,
        role: 'vet',
        clinicSlug: south().slug,
      });
      expect((await app.inject({ method: 'GET', url: '/api/v1/me' })).statusCode).toBe(401);
    });
  });
});
