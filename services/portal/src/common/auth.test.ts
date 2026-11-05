import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../test/fakes/clock.js';
import { ActiveUsers } from './active-users.js';
import { jwtPlugin, optionalViewer, requireRole, TokenService, verifyToken } from './auth.js';
import { errorHandler } from './errors.js';

const jwt = { secret: 'unit-test-secret-unit-test-secret', accessTtl: '1h', refreshTtl: '7d' };

async function appWithRoutes(inactive: string[] = []) {
  const app = Fastify();
  await app.register(jwtPlugin, jwt);
  app.decorate(
    'activeUsers',
    new ActiveUsers(
      async (userId) => (inactive.includes(userId) ? null : 0),
      new FakeClock(new Date('2026-10-30T10:00:00Z')),
    ),
  );
  app.setErrorHandler(errorHandler);
  app.get('/vet-only', { preHandler: requireRole('vet') }, async (req) => ({ sub: req.user.sub }));
  app.get('/vet-or-admin', { preHandler: requireRole('vet', 'admin') }, async () => ({ ok: true }));
  app.get('/public', async (req) => ({ viewer: (await optionalViewer(req))?.sub ?? null }));
  await app.ready();
  return app;
}

describe('requireRole', () => {
  const tokens = new TokenService(jwt);

  it('rejects a missing token with 401', async () => {
    const app = await appWithRoutes();
    const res = await app.inject({ method: 'GET', url: '/vet-only' });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: { code: 'UNAUTHORIZED' } });
  });

  it('rejects a token for the wrong role with 403', async () => {
    const app = await appWithRoutes();
    const token = tokens.signAccess({ sub: 'u1', role: 'owner', clinicId: 'c1' });
    const res = await app.inject({
      method: 'GET',
      url: '/vet-only',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json()).toMatchObject({ error: { code: 'FORBIDDEN' } });
  });

  it('accepts any of the listed roles', async () => {
    const app = await appWithRoutes();
    const vet = tokens.signAccess({ sub: 'u1', role: 'vet', clinicId: 'c1' });
    const admin = tokens.signAccess({ sub: 'u2', role: 'admin' });
    expect(
      (
        await app.inject({ method: 'GET', url: '/vet-only', headers: { authorization: `Bearer ${vet}` } })
      ).json(),
    ).toEqual({ sub: 'u1' });
    expect(
      (
        await app.inject({
          method: 'GET',
          url: '/vet-or-admin',
          headers: { authorization: `Bearer ${admin}` },
        })
      ).statusCode,
    ).toBe(200);
  });

  it('rejects a valid token of a deactivated account with 401', async () => {
    const app = await appWithRoutes(['u1']);
    const token = tokens.signAccess({ sub: 'u1', role: 'vet', clinicId: 'c1' });
    const res = await app.inject({
      method: 'GET',
      url: '/vet-only',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('rejects a refresh token used as an access token', async () => {
    const app = await appWithRoutes();
    const refresh = tokens.signRefresh('u1');
    const res = await app.inject({
      method: 'GET',
      url: '/vet-only',
      headers: { authorization: `Bearer ${refresh}` },
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('verifyToken', () => {
  const tokens = new TokenService(jwt);

  it('returns the claims for a valid access token', () => {
    const token = tokens.signAccess({ sub: 'u1', role: 'vet', clinicId: 'c1' });
    expect(verifyToken(jwt.secret, token)).toEqual({ sub: 'u1', role: 'vet', clinicId: 'c1' });
  });

  it('throws UnauthorizedError for a missing, tampered or wrongly signed token', () => {
    const token = tokens.signAccess({ sub: 'u1', role: 'vet', clinicId: 'c1' });
    expect(() => verifyToken(jwt.secret, undefined)).toThrow(/Missing token/);
    expect(() => verifyToken(jwt.secret, `${token}x`)).toThrow(/Invalid or expired/);
    expect(() => verifyToken('another-secret-another-secret', token)).toThrow(/Invalid or expired/);
  });
});

describe('optionalViewer', () => {
  const tokens = new TokenService(jwt);
  const viewer = async (app: Awaited<ReturnType<typeof appWithRoutes>>, authorization?: string) =>
    (
      await app.inject({
        method: 'GET',
        url: '/public',
        headers: authorization === undefined ? {} : { authorization },
      })
    ).json<{ viewer: string | null }>().viewer;

  it('names an active signed-in user and treats everyone else as anonymous', async () => {
    const app = await appWithRoutes(['gone']);
    expect(await viewer(app)).toBeNull();
    expect(await viewer(app, 'Bearer nonsense')).toBeNull();
    expect(await viewer(app, `Bearer ${tokens.signAccess({ sub: 'u1', role: 'vet', clinicId: 'c1' })}`)).toBe(
      'u1',
    );
    expect(
      await viewer(app, `Bearer ${tokens.signAccess({ sub: 'gone', role: 'vet', clinicId: 'c1' })}`),
    ).toBeNull();
    expect(
      await viewer(app, `Bearer ${tokens.signAccess({ sub: 'u1', role: 'vet', clinicId: 'c1', ver: 3 })}`),
    ).toBeNull();
  });
});
