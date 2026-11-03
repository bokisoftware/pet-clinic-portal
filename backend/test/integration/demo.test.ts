import { sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { REFRESH_COOKIE } from '../../src/common/auth.js';
import type { Config } from '../../src/common/config.js';
import * as schema from '../../src/domain/schema/index.js';
import { buildTestApp, testConfig } from '../helpers/app.js';
import { seedAll, seedClinic, seedPassword, seedPet, seedUser } from '../helpers/seed.js';

type Auth = { accessToken: string; user: { role: string; clinicSlug: string | null; demo: boolean } };

function demoConfig(): Config['demo'] {
  return {
    ...testConfig().demo,
    enabled: true,
    leaseMs: 2 * 60 * 60 * 1000,
    sessionsPerIpHour: 50,
    replyDelayMs: 0,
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
    expect(third.res.json()).toMatchObject({ error: { code: 'BUSY' } });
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
    const again = await start();
    expect(again.res.statusCode).toBe(201);
    expect(again.auth.user.clinicSlug).toBe(first.auth.user.clinicSlug);
  });

  it('ends a session whose lease ran out and gives the sandbox to the next visitor', async () => {
    const first = await start();
    await start();
    await app.deps.db.execute(sql`update demo_sandboxes set leased_until = now() - interval '1 minute'`);
    app.deps.services.demo['liveChecks'].clear();
    const me = await app.inject({ method: 'GET', url: '/api/v1/me', headers: bearer(first.auth) });
    expect(me.statusCode).toBe(401);
    const refresh = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      cookies: { [REFRESH_COOKIE]: first.cookie },
    });
    expect(refresh.statusCode).toBe(401);
    expect((await start()).auth.user.clinicSlug).toBe('north-paws');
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
        password: 'password123',
      },
    });
    expect(signup.statusCode).toBe(201);
    const vet = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: seedUser('benCarter').email, password: seedPassword() },
    });
    expect(vet.statusCode).toBe(200);
    expect(vet.json<Auth>().user.demo).toBe(false);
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

  it('answers an owner message in the sandbox with a reply from its vet after a delay', async () => {
    const { auth } = await start();
    const owner = (
      await app.inject({
        method: 'POST',
        url: '/api/v1/demo/switch',
        headers: bearer(auth),
        payload: { role: 'owner' },
      })
    ).json<Auth>();
    const thread = '00000000-0000-4000-8000-000900000001';
    const sent = await app.inject({
      method: 'POST',
      url: `/api/v1/conversations/${thread}/messages`,
      headers: bearer(owner),
      payload: { body: 'Is it fine to give Max his drops after dinner?' },
    });
    expect(sent.statusCode).toBe(201);
    let fromClinic = 0;
    for (let attempt = 0; attempt < 50 && fromClinic === 0; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const detail = await app.inject({
        method: 'GET',
        url: `/api/v1/conversations/${thread}`,
        headers: bearer(owner),
      });
      const messages = detail.json<{ messages: { author: { fromClinic: boolean }; body: string }[] }>()
        .messages;
      const last = messages.at(-1);
      fromClinic = last?.author.fromClinic === true && last.body.length > 0 ? 1 : 0;
    }
    expect(fromClinic).toBe(1);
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
  it('lists only the visitor sandbox outbox events, newest first, without payload text', async () => {
    const north = (await start()).auth;
    const south = (await start()).auth;
    const traceId = '4bf92f3577b34da6a3ce929d0e0e4736';
    const enqueue = (clinicKey: 'northPaws' | 'southTails', type: string, comment = '') =>
      app.deps.db.execute(
        sql.raw(
          `select petportal_enqueue_event('petportal.test', '${type}', 'subject', now(), ` +
            `jsonb_build_object('clinicId', '${seedClinic(clinicKey).id}', 'note', 'Private note text')) ${comment}`,
        ),
      );
    await enqueue('northPaws', 'petportal.test.north_published.v1');
    await app.deps.db.execute(
      sql`update outbox_events set published_at = now() where envelope ->> 'type' = 'petportal.test.north_published.v1'`,
    );
    await enqueue(
      'northPaws',
      'petportal.test.north_pending.v1',
      `/*traceparent='00-${traceId}-00f067aa0ba902b7-01'*/`,
    );
    await enqueue('southTails', 'petportal.test.south.v1');

    type Events = { items: { type: string; topic: string; status: string; traceId: string | null }[] };
    const list = async (auth: Auth) => {
      const res = await app.inject({ method: 'GET', url: '/api/v1/demo/events', headers: bearer(auth) });
      expect(res.statusCode).toBe(200);
      expect(res.body).not.toContain('Private note text');
      return res.json<Events>().items;
    };
    const northItems = await list(north);
    expect(northItems.slice(0, 2)).toEqual([
      expect.objectContaining({ type: 'petportal.test.north_pending.v1', status: 'pending', traceId }),
      expect.objectContaining({
        type: 'petportal.test.north_published.v1',
        topic: 'petportal.test',
        status: 'published',
        traceId: null,
      }),
    ]);
    expect(northItems.map((item) => item.type)).not.toContain('petportal.test.south.v1');
    const southItems = await list(south);
    expect(southItems[0]?.type).toBe('petportal.test.south.v1');
    expect(southItems.map((item) => item.type).filter((type) => type.includes('north'))).toEqual([]);

    const staff = await app.inject({
      method: 'GET',
      url: '/api/v1/demo/events',
      headers: {
        authorization: `Bearer ${app.deps.tokens.signAccess({ sub: seedUser('benCarter').id, role: 'vet', clinicId: seedClinic('northPaws').id })}`,
      },
    });
    expect(staff.statusCode).toBe(403);
    expect((await app.inject({ method: 'GET', url: '/api/v1/demo/events' })).statusCode).toBe(401);
  });
});
