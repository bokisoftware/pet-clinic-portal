import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { REFRESH_COOKIE } from '../../../src/common/auth/auth.js';
import type { Config } from '../../../src/common/config.js';
import { parseDuration } from '../../../src/common/time.js';
import * as schema from '../../../src/db/schema/index.js';
import { buildTestApp, testConfig } from '../../helpers/app.js';
import { manifest, seedAll, seedClinic, seedPassword, seedPet, seedUser } from '../../helpers/seed.js';

type Auth = { accessToken: string; user: { role: string; clinicSlug: string | null; demo: boolean } };

function demoConfig(): Config['demo'] {
  return {
    ...testConfig().demo,
    enabled: true,
    leaseMs: 2 * 60 * 60 * 1000,
    sessionsPerIpHour: 50,
    budgets: { sessionCalls: 2, ipDailyCalls: 50, dailyCalls: 1000, dailyUsd: 100 },
  };
}

describe('public demo: sandbox leasing, isolation, guard rails and AI budgets', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp({}, { demo: demoConfig() });
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await app.deps.services.demo.idle();
    await seedAll(app.deps.db);
    await app.deps.db.insert(schema.demoSandboxes).values([
      {
        clinicId: seedClinic('northPaws').id,
        vetUserId: seedUser('benCarter').id,
        ownerUserId: seedUser('miaWalker').id,
      },
      {
        clinicId: seedClinic('southTails').id,
        vetUserId: seedUser('williamClark').id,
        ownerUserId: seedUser('noahReed').id,
      },
    ]);
    app.activeUsers.clear();
  });

  async function start() {
    const res = await app.inject({ method: 'POST', url: '/api/v1/demo/start', payload: {} });
    const cookie = res.cookies.find((c) => c.name === REFRESH_COOKIE)?.value ?? '';
    return { res, auth: res.json<Auth>(), cookie };
  }

  const bearer = (auth: Auth) => ({ authorization: `Bearer ${auth.accessToken}` });

  it('leases a sandbox, signs in as its vet and switches to its pet owner in one click', async () => {
    const { res, auth } = await start();
    expect(res.statusCode).toBe(201);
    expect(auth.user).toMatchObject({ role: 'vet', clinicSlug: 'north-paws', demo: true });

    const session = await app.inject({ method: 'GET', url: '/api/v1/demo/session', headers: bearer(auth) });
    expect(session.json()).toMatchObject({ clinicSlug: 'north-paws', aiCallsLeft: 2, aiExhausted: false });

    const owner = await app.inject({
      method: 'POST',
      url: '/api/v1/demo/switch',
      headers: bearer(auth),
      payload: { role: 'owner' },
    });
    expect(owner.statusCode).toBe(200);
    expect(owner.json<Auth>().user).toMatchObject({ role: 'owner', clinicSlug: 'north-paws', demo: true });
    const pets = await app.inject({
      method: 'GET',
      url: '/api/v1/pets',
      headers: bearer(owner.json<Auth>()),
    });
    expect(pets.json<{ name: string }[]>().map((p) => p.name)).toContain('Max');
  });

  it('keeps two visitors apart', async () => {
    const north = (await start()).auth;
    const south = (await start()).auth;
    expect(south.user.clinicSlug).toBe('south-tails');
    const rocky = seedPet('rocky').id;
    const max = seedPet('max').id;
    expect(
      (await app.inject({ method: 'GET', url: `/api/v1/patients/${rocky}`, headers: bearer(north) }))
        .statusCode,
    ).toBe(404);
    expect(
      (await app.inject({ method: 'GET', url: `/api/v1/patients/${max}`, headers: bearer(south) }))
        .statusCode,
    ).toBe(404);
    expect(
      (await app.inject({ method: 'GET', url: `/api/v1/patients/${max}`, headers: bearer(north) }))
        .statusCode,
    ).toBe(200);
    const threads = await app.inject({ method: 'GET', url: '/api/v1/conversations', headers: bearer(south) });
    const subjects = new Set(threads.json<{ subject: string }[]>().map((t) => t.subject));
    expect(subjects.has('Max still scratching his ear')).toBe(false);
  });

  it('says the demo is busy when every sandbox is leased', async () => {
    await start();
    await start();
    const third = await start();
    expect(third.res.statusCode).toBe(503);
    expect(third.res.json()).toMatchObject({ code: 'BUSY' });
  });

  it('hands out no more demo clinics at once than the configured number', async () => {
    const capped = await buildTestApp({}, { demo: { ...demoConfig(), sandboxes: 1 } });
    try {
      const login = (ip: string) =>
        capped.inject({ method: 'POST', url: '/api/v1/demo/start', remoteAddress: ip, payload: {} });
      expect((await login('203.0.113.50')).statusCode).toBe(201);
      const second = await login('203.0.113.51');
      expect(second.statusCode).toBe(503);
      expect(second.json()).toMatchObject({ code: 'BUSY' });
    } finally {
      await capped.close();
    }
  });

  it('ends a session on request, signs the visitor out and frees the sandbox', async () => {
    const first = await start();
    await start();
    expect((await start()).res.statusCode).toBe(503);
    const ended = await app.inject({ method: 'POST', url: '/api/v1/demo/end', headers: bearer(first.auth) });
    expect(ended.statusCode).toBe(200);
    expect(ended.cookies.find((c) => c.name === REFRESH_COOKIE)?.value).toBe('');
    const me = await app.inject({ method: 'GET', url: '/api/v1/me', headers: bearer(first.auth) });
    expect(me.statusCode).toBe(401);
    const lower = await app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { authorization: `bearer ${first.auth.accessToken}` },
    });
    expect(lower.statusCode).toBe(401);
    expect((await start()).res.statusCode).toBe(503);
    const [held] = (
      await app.deps.db.execute<{ seconds: number }>(sql`
        select extract(epoch from leased_until - now())::int as seconds from demo_sandboxes
        where clinic_id = ${seedClinic('northPaws').id}`)
    ).rows;
    const accessSeconds = parseDuration(testConfig().jwt.accessTtl) / 1000;
    expect(held?.seconds).toBeGreaterThan(accessSeconds - 60);
    expect(held?.seconds).toBeLessThanOrEqual(accessSeconds + 60);
    await app.deps.db.execute(
      sql`update demo_sandboxes set leased_until = now() - interval '1 second' where clinic_id = ${seedClinic('northPaws').id}`,
    );
    const again = await start();
    expect(again.res.statusCode).toBe(201);
    expect(again.auth.user.clinicSlug).toBe(first.auth.user.clinicSlug);
    const old = await app.inject({ method: 'GET', url: '/api/v1/me', headers: bearer(first.auth) });
    expect(old.statusCode).toBe(401);
  });

  it('applies the session-ended and AI limits whatever the letter case of the bearer scheme', async () => {
    const { auth } = await start();
    const headers = { authorization: `bearer ${auth.accessToken}` };
    const blocked = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/role',
      headers,
      payload: { role: 'admin' },
    });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json()).toMatchObject({ detail: 'Not available in the demo.' });
    const password = await app.inject({
      method: 'POST',
      url: '/api/v1/me/password',
      headers: { authorization: `BEARER ${auth.accessToken}` },
      payload: { currentPassword: seedPassword(), newPassword: 'longer-password' },
    });
    expect(password.statusCode).toBe(403);
    const photo = await app.inject({
      method: 'PUT',
      url: '/api/v1/pets/00000000-0000-4000-8000-000000000001/photo',
      headers: { ...headers, 'content-type': 'multipart/form-data; boundary=x' },
      payload:
        '--x\r\ncontent-disposition: form-data; name="file"; filename="a.png"\r\ncontent-type: image/png\r\n\r\nabc\r\n--x--\r\n',
    });
    expect(photo.statusCode).toBe(403);
    expect(photo.json()).toMatchObject({
      detail: "For security reasons we don't allow image uploads in demo mode.",
    });
    await app.inject({ method: 'POST', url: '/api/v1/demo/end', headers: bearer(auth) });
    const ended = await app.inject({ method: 'GET', url: '/api/v1/pets', headers });
    expect(ended.statusCode).toBe(401);
  });

  it('ends a session whose lease ran out and gives the sandbox to the next visitor', async () => {
    const first = await start();
    await start();
    await app.deps.db.execute(sql`update demo_sessions set expires_at = now() - interval '1 minute'`);
    app.deps.services.demo['liveChecks'].clear();
    const me = await app.inject({ method: 'GET', url: '/api/v1/me', headers: bearer(first.auth) });
    expect(me.statusCode).toBe(401);
    const refresh = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { [REFRESH_COOKIE]: first.cookie },
    });
    expect(refresh.statusCode).toBe(401);
    expect((await start()).res.statusCode).toBe(503);
    await app.deps.db.execute(sql`update demo_sandboxes set leased_until = now() - interval '1 second'`);
    expect((await start()).auth.user.clinicSlug).toBe('north-paws');
    expect(
      (await app.inject({ method: 'GET', url: '/api/v1/me', headers: bearer(first.auth) })).statusCode,
    ).toBe(401);
  });

  it('rebuilds a used sandbox from the seed: what the visitor wrote is gone, what was seeded is back', async () => {
    const counts = async () =>
      (
        await app.deps.db.execute<{ pets: number; messages: number; appointments: number; off: string }>(sql`
          select
            (select count(*)::int from pets where clinic_id = ${seedClinic('northPaws').id}) as pets,
            (select count(*)::int from messages where clinic_id = ${seedClinic('northPaws').id}) as messages,
            (select count(*)::int from appointments where clinic_id = ${seedClinic('northPaws').id}) as appointments,
            (select ai_off::text from clinics where id = ${seedClinic('northPaws').id}) as off`)
      ).rows[0];
    const dirty = async () =>
      (
        await app.deps.db.execute<{ n: number }>(
          sql`select count(*)::int as n from demo_sandboxes where dirty`,
        )
      ).rows[0]?.n;
    await app.deps.db.execute(sql`update demo_sandboxes set dirty = true`);
    await app.deps.services.demo.rebuildUsed();
    await app.deps.services.demo.rebuildUsed();
    expect(await dirty()).toBe(0);
    const before = await counts();
    const { auth } = await start();
    const owner = (
      await app.inject({
        method: 'POST',
        url: '/api/v1/demo/switch',
        headers: bearer(auth),
        payload: { role: 'owner' },
      })
    ).json<Auth>();
    const wrote = await app.inject({
      method: 'POST',
      url: '/api/v1/conversations',
      headers: bearer(owner),
      payload: { subject: 'From a visitor', body: 'Only this visitor should ever see this.' },
    });
    expect(wrote.statusCode).toBe(201);
    await app.deps.db.execute(
      sql`update clinics set ai_off = '["visit_notes"]'::jsonb where id = ${seedClinic('northPaws').id}`,
    );
    expect((await counts())?.messages).toBe((before?.messages ?? 0) + 1);

    expect(await app.deps.services.demo.rebuildUsed()).toBe(0);
    await app.inject({ method: 'POST', url: '/api/v1/demo/end', headers: bearer(auth) });
    await app.deps.db.execute(sql`update demo_sandboxes set leased_until = now() - interval '1 second'`);
    await app.deps.services.demo.rebuildUsed();
    await app.deps.services.demo.rebuildUsed();
    expect(await dirty()).toBe(0);

    expect(await counts()).toEqual({ ...before, off: '[]' });
    const left = await app.deps.db.execute(sql`select 1 from conversations where subject = 'From a visitor'`);
    expect(left.rows).toHaveLength(0);
    const [sandbox] = (
      await app.deps.db.execute<{ dirty: boolean; session_id: string | null }>(
        sql`select dirty, session_id from demo_sandboxes where clinic_id = ${seedClinic('northPaws').id}`,
      )
    ).rows;
    expect(sandbox).toEqual({ dirty: false, session_id: null });
  });

  it('keeps a session alive on real requests but not on background polling', async () => {
    const { auth } = await start();
    const expiry = async () =>
      (
        await app.deps.db.execute<{ at: string }>(
          sql`select expires_at::text as at from demo_sessions order by created_at desc limit 1`,
        )
      ).rows[0]?.at;
    await app.deps.db.execute(sql`update demo_sessions set expires_at = now() + interval '1 minute'`);
    app.deps.services.demo['liveChecks'].clear();
    const short = await expiry();
    await app.inject({ method: 'GET', url: '/api/v1/demo/session', headers: bearer(auth) });
    await app.inject({ method: 'GET', url: '/api/v1/notifications/unread-count', headers: bearer(auth) });
    expect(await expiry()).toBe(short);
    await app.inject({ method: 'GET', url: '/api/v1/me', headers: bearer(auth) });
    expect(await expiry()).not.toBe(short);
  });

  it('refreshes a live demo session with the demo flag kept', async () => {
    const first = await start();
    const refresh = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { [REFRESH_COOKIE]: first.cookie },
    });
    expect(refresh.statusCode).toBe(200);
    expect(refresh.json<Auth>().user.demo).toBe(true);
  });

  it('blocks password, role and manager changes for demo sessions', async () => {
    const { auth } = await start();
    const clinic = seedClinic('northPaws').id;
    const blocked = [
      {
        method: 'POST' as const,
        url: '/api/v1/me/password',
        payload: { currentPassword: 'x', newPassword: 'longer-password' },
      },
      { method: 'POST' as const, url: '/api/v1/auth/role', payload: { role: 'admin' } },
      {
        method: 'POST' as const,
        url: `/api/v1/clinics/${clinic}/staff/${seedUser('annJames').id}/deactivate`,
      },
      {
        method: 'PATCH' as const,
        url: `/api/v1/clinics/${clinic}/staff/${seedUser('annJames').id}`,
        payload: { isManager: false },
      },
    ];
    for (const request of blocked) {
      const res = await app.inject({ ...request, headers: bearer(auth) });
      expect(res.statusCode, request.url).toBe(403);
    }
  });

  it('keeps sign-up and password login next to the demo', async () => {
    const signup = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/signup',
      payload: {
        clinicName: 'Mine',
        address: 'x',
        timezone: 'UTC',
        displayName: 'Me',
        email: 'me@test.com',
        password: 'tall-otter-sails-42',
      },
    });
    expect(signup.statusCode).toBe(201);
    const admin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: seedUser('admin').email, password: seedPassword() },
    });
    expect(admin.statusCode).toBe(200);
    expect(admin.json<Auth>().user.demo).toBe(false);
  });

  it('refuses password sign-in, sign-up and non-demo refresh for people of a demo clinic', async () => {
    const vet = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: seedUser('benCarter').email, password: seedPassword() },
    });
    expect(vet.statusCode).toBe(401);
    const owner = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { clinicSlug: 'north-paws', email: seedUser('miaWalker').email, password: seedPassword() },
    });
    expect(owner.statusCode).toBe(401);
    const register = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        clinicSlug: 'north-paws',
        email: 'newcomer@test.com',
        password: 'tall-otter-sails-42',
        displayName: 'New',
        phone: '+1 555 0100',
      },
    });
    expect(register.statusCode).toBe(400);
    const plainRefresh = app.deps.tokens.signRefresh(seedUser('benCarter').id, 0);
    const refreshed = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { [REFRESH_COOKIE]: plainRefresh },
    });
    expect(refreshed.statusCode).toBe(401);
  });

  it('cannot create password logins inside the sandbox', async () => {
    const { auth } = await start();
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/clients',
      headers: bearer(auth),
      payload: { displayName: 'Lena Park', email: 'lena.park@test.com', phone: '+1 555 0101' },
    });
    expect(created.statusCode).toBe(201);
    const invite = await app.inject({
      method: 'POST',
      url: `/api/v1/clients/${created.json<{ id: string }>().id}/invite`,
      headers: bearer(auth),
    });
    expect(invite.statusCode).toBe(403);
    expect(invite.json()).toMatchObject({ detail: 'Not available in the demo.' });
    await app.deps.db.execute(sql`update users set is_manager = true where id = ${seedUser('benCarter').id}`);
    app.activeUsers.clear();
    for (const email of ['brand.new@test.com', seedUser('williamClark').email]) {
      const staff = await app.inject({
        method: 'POST',
        url: `/api/v1/clinics/${seedClinic('northPaws').id}/staff`,
        headers: bearer(auth),
        payload: { email, password: 'tall-otter-sails-42', displayName: 'Intruder' },
      });
      expect(staff.statusCode, email).toBe(403);
      expect(staff.json()).toMatchObject({ detail: 'Not available in the demo.' });
    }
  });

  it('falls back to the canned model once the session budget is spent and says so', async () => {
    const { auth } = await start();
    const refine = () =>
      app.inject({
        method: 'POST',
        url: `/api/v1/pets/${seedPet('max').id}/notes/refine`,
        headers: bearer(auth),
        payload: { notes: 'ear red, drops 7d', format: 'prose' },
      });
    const first = await refine();
    expect(first.statusCode).toBe(200);
    expect(first.headers['x-ai-fallback']).toBeUndefined();
    await refine();
    const third = await refine();
    expect(third.statusCode).toBe(200);
    expect(third.headers['x-ai-fallback']).toBe('budget');
    const session = await app.inject({ method: 'GET', url: '/api/v1/demo/session', headers: bearer(auth) });
    expect(session.json()).toMatchObject({ aiCallsLeft: 0, aiExhausted: true });
  });

  it('ticks scenario steps off from the sandbox data', async () => {
    const { auth } = await start();
    const before = await app.inject({ method: 'GET', url: '/api/v1/demo/scenarios', headers: bearer(auth) });
    expect(before.json()).toMatchObject({
      'messages.owner': false,
      'messages.vet': false,
      'visit.booked': false,
    });
    const owner = (
      await app.inject({
        method: 'POST',
        url: '/api/v1/demo/switch',
        headers: bearer(auth),
        payload: { role: 'owner' },
      })
    ).json<Auth>();
    await app.inject({
      method: 'POST',
      url: '/api/v1/conversations/00000000-0000-4000-8000-000900000001/messages',
      headers: bearer(owner),
      payload: { body: 'Quick question about the drops' },
    });
    const after = await app.inject({ method: 'GET', url: '/api/v1/demo/scenarios', headers: bearer(owner) });
    expect(after.json()).toMatchObject({ 'messages.owner': true });
  });
});

describe('public demo: the admin role is scoped to the sandbox clinic', () => {
  let app: FastifyInstance;
  const north = () => seedClinic('northPaws').id;
  const south = () => seedClinic('southTails').id;

  beforeAll(async () => {
    app = await buildTestApp({}, { demo: demoConfig() });
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await app.deps.services.demo.idle();
    await seedAll(app.deps.db);
    await app.deps.db.execute(sql`update users set is_manager = true where id = ${seedUser('benCarter').id}`);
    await app.deps.db.insert(schema.demoSandboxes).values([
      {
        clinicId: seedClinic('northPaws').id,
        vetUserId: seedUser('benCarter').id,
        ownerUserId: seedUser('miaWalker').id,
      },
      {
        clinicId: seedClinic('southTails').id,
        vetUserId: seedUser('williamClark').id,
        ownerUserId: seedUser('noahReed').id,
      },
    ]);
    app.activeUsers.clear();
  });

  type AdminAuth = Auth & { user: Auth['user'] & { roles: string[]; clinicId: string | null } };
  const bearer = (auth: Auth) => ({ authorization: `Bearer ${auth.accessToken}` });
  const realAdmin = () => ({
    authorization: `Bearer ${app.deps.tokens.signAccess({ sub: seedUser('admin').id, role: 'admin' })}`,
  });

  async function switchTo(auth: Auth, role: 'vet' | 'owner' | 'admin') {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/demo/switch',
      headers: bearer(auth),
      payload: { role },
    });
    expect(res.statusCode).toBe(200);
    const cookie = res.cookies.find((c) => c.name === REFRESH_COOKIE)?.value ?? '';
    return { auth: res.json<AdminAuth>(), cookie };
  }

  async function demoAdmin() {
    const res = await app.inject({ method: 'POST', url: '/api/v1/demo/start', payload: {} });
    expect(res.statusCode).toBe(201);
    return switchTo(res.json<Auth>(), 'admin');
  }

  it('switches to the sandbox manager as an admin of the sandbox clinic, keeps it on refresh and switches back', async () => {
    const { auth, cookie } = await demoAdmin();
    expect(app.deps.tokens.verifyAccess(auth.accessToken)).toMatchObject({
      sub: seedUser('benCarter').id,
      role: 'admin',
      clinicId: north(),
      demo: expect.any(String),
    });
    const me = await app.inject({ method: 'GET', url: '/api/v1/me', headers: bearer(auth) });
    expect(me.json()).toMatchObject({
      role: 'admin',
      roles: ['admin'],
      clinicId: north(),
      clinicSlug: 'north-paws',
      demo: true,
    });
    const refreshed = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { [REFRESH_COOKIE]: cookie },
    });
    expect(refreshed.statusCode).toBe(200);
    expect(refreshed.json<AdminAuth>().user).toMatchObject({ role: 'admin', roles: ['admin'], demo: true });
    expect(app.deps.tokens.verifyAccess(refreshed.json<Auth>().accessToken)).toMatchObject({
      role: 'admin',
      clinicId: north(),
    });
    const owner = await switchTo(auth, 'owner');
    expect(owner.auth.user).toMatchObject({ role: 'owner', clinicSlug: 'north-paws' });
    const vet = await switchTo(owner.auth, 'vet');
    expect(vet.auth.user).toMatchObject({ role: 'vet', roles: ['vet'] });
  });

  it('lists only the sandbox clinic, its people and its data', async () => {
    const { auth } = await demoAdmin();
    const get = (url: string) => app.inject({ method: 'GET', url, headers: bearer(auth) });

    const clinics = await get('/api/v1/admin/clinics');
    expect(clinics.json<{ id: string }[]>().map((c) => c.id)).toEqual([north()]);
    const everyone = await app.inject({ method: 'GET', url: '/api/v1/admin/clinics', headers: realAdmin() });
    expect(everyone.json<{ id: string }[]>().map((c) => c.id)).toEqual(
      expect.arrayContaining([north(), south()]),
    );

    const admins = await get('/api/v1/admin/administrators');
    expect(admins.json<{ id: string }[]>().map((a) => a.id)).toEqual([seedUser('benCarter').id]);

    const dashboard = await get('/api/v1/admin/analytics/dashboard');
    expect(dashboard.statusCode).toBe(200);
    expect(dashboard.json()).toMatchObject({ clinicId: north() });
    expect(dashboard.json<{ kpis: { id: string }[] }>().kpis.map((k) => k.id)).not.toContain('ai_requests');
    const realDashboard = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/analytics/dashboard?clinicId=${north()}`,
      headers: realAdmin(),
    });
    expect(realDashboard.json<{ kpis: { id: string }[] }>().kpis.map((k) => k.id)).toContain('ai_requests');
    const insights = await get('/api/v1/admin/analytics/insights');
    expect(insights.json()).toMatchObject({ clinicId: north() });

    const briefing = await get(`/api/v1/admin/clinics/${north()}/briefing`);
    expect(briefing.statusCode).toBe(200);

    const asked = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/ask',
      headers: bearer(auth),
      payload: { question: 'How many appointments?' },
    });
    expect(asked.statusCode).toBe(200);
    expect(
      asked.json<{ toolCalls: { arguments: Record<string, string> }[] }>().toolCalls[0]?.arguments,
    ).toEqual({
      clinicId: north(),
    });

    const patients = await get('/api/v1/patients');
    const names = patients.json<{ pet: { name: string } }[]>().map((p) => p.pet.name);
    expect(names).toContain('Max');
    expect(names).not.toContain('Rocky');
    expect((await get('/api/v1/appointments')).statusCode).toBe(200);
    expect((await get('/api/v1/clients')).statusCode).toBe(200);
    expect((await get(`/api/v1/clinics/${north()}/team`)).statusCode).toBe(200);

    await app.inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge',
      headers: realAdmin(),
      payload: { clinicId: south(), title: 'South only', body: 'South Tails house rules.' },
    });
    await app.inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge',
      headers: realAdmin(),
      payload: { title: 'Shared draft', body: 'Not ready for every clinic yet.' },
    });
    const articles = await get('/api/v1/admin/knowledge');
    expect(articles.statusCode).toBe(200);
    const visible = articles.json<{ title: string; clinicId: string | null; published: boolean }[]>();
    expect(visible.length).toBeGreaterThan(0);
    expect(visible.map((a) => a.title)).not.toContain('South only');
    expect(visible.map((a) => a.title)).not.toContain('Shared draft');
    expect(visible.every((a) => (a.clinicId === null && a.published) || a.clinicId === north())).toBe(true);
    const everything = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/knowledge',
      headers: realAdmin(),
    });
    expect(everything.json<{ title: string }[]>().map((a) => a.title)).toContain('Shared draft');
  });

  it('answers 404 for every request that names another clinic', async () => {
    const { auth } = await demoAdmin();
    const rocky = seedPet('rocky').id;
    const southAppointment = manifest().appointments['rockyRabiesRequested'];
    const requests = [
      { method: 'GET' as const, url: `/api/v1/admin/analytics/dashboard?clinicId=${south()}` },
      { method: 'GET' as const, url: `/api/v1/admin/analytics/insights?clinicId=${south()}` },
      { method: 'GET' as const, url: `/api/v1/admin/clinics/${south()}/briefing` },
      { method: 'POST' as const, url: '/api/v1/admin/ask', payload: { question: 'x', clinicId: south() } },
      {
        method: 'POST' as const,
        url: '/api/v1/campaigns/draft',
        payload: { clinicId: south(), goal: 'news' },
      },
      { method: 'GET' as const, url: `/api/v1/patients?clinicId=${south()}` },
      { method: 'GET' as const, url: `/api/v1/patients/${rocky}` },
      { method: 'GET' as const, url: `/api/v1/patients/${rocky}?clinicId=${south()}` },
      { method: 'GET' as const, url: `/api/v1/appointments?clinicId=${south()}` },
      { method: 'GET' as const, url: `/api/v1/appointments/${southAppointment}?clinicId=${south()}` },
      { method: 'GET' as const, url: `/api/v1/appointments/${southAppointment}` },
      { method: 'GET' as const, url: `/api/v1/clients?clinicId=${south()}` },
      { method: 'GET' as const, url: `/api/v1/pets/${rocky}/records?clinicId=${south()}` },
      { method: 'GET' as const, url: `/api/v1/clinics/${south()}/team` },
      { method: 'PATCH' as const, url: `/api/v1/clinics/${south()}`, payload: { name: 'Taken over' } },
      {
        method: 'POST' as const,
        url: `/api/v1/clinics/${south()}/staff`,
        payload: { email: 'intruder@test.com', password: 'tall-otter-sails-42', displayName: 'Intruder' },
      },
      {
        method: 'PATCH' as const,
        url: `/api/v1/clinics/${south()}/staff/${seedUser('williamClark').id}`,
        payload: { displayName: 'Renamed' },
      },
    ];
    for (const request of requests) {
      const res = await app.inject({ ...request, headers: bearer(auth) });
      expect(res.statusCode, `${request.method} ${request.url}`).toBe(404);
    }
    const southClinic = await app.inject({ method: 'GET', url: '/api/v1/clinics/south-tails' });
    expect(southClinic.json()).toMatchObject({ name: 'Southtail' });
    for (const request of requests) {
      const res = await app.inject({ ...request, headers: realAdmin() });
      expect(res.statusCode, `real admin: ${request.method} ${request.url}`).not.toBe(404);
    }
  });

  it('blocks platform-wide changes with the demo message and allows clinic work', async () => {
    const { auth } = await demoAdmin();
    const article = (
      await app.inject({ method: 'GET', url: '/api/v1/admin/knowledge', headers: bearer(auth) })
    ).json<{ id: string }[]>()[0]?.id;
    const blocked = [
      {
        method: 'POST' as const,
        url: '/api/v1/clinics',
        payload: {
          slug: 'mine',
          name: 'Mine',
          address: 'x',
          timezone: 'UTC',
          openingHours: { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null },
        },
      },
      { method: 'POST' as const, url: `/api/v1/clinics/${north()}/deactivate` },
      { method: 'POST' as const, url: `/api/v1/clinics/${south()}/deactivate` },
      {
        method: 'POST' as const,
        url: '/api/v1/admin/administrators',
        payload: { email: 'wei.chen@test.com' },
      },
      { method: 'DELETE' as const, url: `/api/v1/admin/administrators/${seedUser('annJames').id}` },
      { method: 'POST' as const, url: '/api/v1/admin/knowledge', payload: { title: 'New', body: 'Body' } },
      { method: 'PATCH' as const, url: `/api/v1/admin/knowledge/${article}`, payload: { published: false } },
      { method: 'POST' as const, url: '/api/v1/auth/role', payload: { role: 'vet' } },
    ];
    for (const request of blocked) {
      const res = await app.inject({ ...request, headers: bearer(auth) });
      expect(res.statusCode, `${request.method} ${request.url}`).toBe(403);
      expect(res.json()).toMatchObject({ detail: 'Not available in the demo.' });
    }
    const admins = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/administrators',
      headers: realAdmin(),
    });
    expect(admins.json<{ id: string }[]>().map((a) => a.id)).toContain(seedUser('annJames').id);
    const clinic = await app.inject({ method: 'GET', url: '/api/v1/clinics/north-paws' });
    expect(clinic.json()).toMatchObject({ isActive: true });

    const draft = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/knowledge/draft',
      headers: bearer(auth),
      payload: { title: 'Ear care' },
    });
    expect(draft.statusCode).not.toBe(403);
    const campaign = await app.inject({
      method: 'POST',
      url: '/api/v1/campaigns/draft',
      headers: bearer(auth),
      payload: { clinicId: north(), goal: 'Remind owners about vaccinations' },
    });
    expect(campaign.statusCode).toBe(200);
    const renamed = await app.inject({
      method: 'PATCH',
      url: `/api/v1/clinics/${north()}`,
      headers: bearer(auth),
      payload: { address: '1 Demo Street' },
    });
    expect(renamed.statusCode).toBe(200);
  });

  it('remembers the admin tour and ticks admin steps off as the visitor does them', async () => {
    const { auth } = await demoAdmin();
    const tour = await app.inject({
      method: 'PUT',
      url: '/api/v1/demo/tutorial/admin',
      headers: bearer(auth),
      payload: { state: 'finished' },
    });
    expect(tour.json()).toEqual({ admin: 'finished' });
    const session = await app.inject({ method: 'GET', url: '/api/v1/demo/session', headers: bearer(auth) });
    expect(session.json()).toMatchObject({ tutorial: { admin: 'finished' } });

    const scenarios = () =>
      app.inject({ method: 'GET', url: '/api/v1/demo/scenarios', headers: bearer(auth) });
    expect((await scenarios()).json()).toMatchObject({ 'admin.briefing': false, 'admin.team': false });
    await app.inject({
      method: 'GET',
      url: `/api/v1/admin/clinics/${north()}/briefing`,
      headers: bearer(auth),
    });
    await app.inject({ method: 'GET', url: `/api/v1/clinics/${north()}/team`, headers: bearer(auth) });
    await app.inject({ method: 'GET', url: `/api/v1/clinics/${south()}/team`, headers: bearer(auth) });
    await app.inject({
      method: 'POST',
      url: '/api/v1/admin/ask',
      headers: bearer(auth),
      payload: { question: 'How many appointments?' },
    });
    await app.inject({
      method: 'POST',
      url: '/api/v1/campaigns/draft',
      headers: bearer(auth),
      payload: { clinicId: north(), goal: 'Vaccination reminder' },
    });
    expect((await scenarios()).json()).toMatchObject({
      'admin.briefing': true,
      'admin.team': true,
      'admin.asked': true,
      'admin.campaign.drafted': true,
      'admin.settings': false,
    });
  });
});
