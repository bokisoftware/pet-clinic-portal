import { count } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MINUTE_MS } from '../../../src/common/time.js';
import * as schema from '../../../src/db/schema/index.js';
import { runJob } from '../../../src/jobs/scheduler.js';
import { MAX_FAILED_LOGINS } from '../../../src/features/auth/login.service.js';
import { MAX_SIGNUPS_PER_WINDOW } from '../../../src/features/auth/registration.service.js';
import { buildTestApp, testConfig } from '../../helpers/app.js';
import { seedAll, seedClinic, seedUser } from '../../helpers/seed.js';

describe('rate limits in Postgres', () => {
  let app: FastifyInstance;
  let other: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp();
    other = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
    await other.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
  });

  const hits = async () => {
    const [row] = await app.deps.db.select({ n: count() }).from(schema.rateLimitHits);
    return row?.n ?? 0;
  };

  it('the repository counts inside the window per bucket and key, resets one key and deletes old rows', async () => {
    const repo = app.deps.repos.rateLimits;
    const now = new Date('2026-06-15T10:00:00.000Z');
    const ago = (minutes: number) => new Date(now.getTime() - minutes * MINUTE_MS);
    await repo.add('login', 'a', ago(20));
    await repo.add('login', 'a', ago(5));
    await repo.add('login', 'a', ago(1));
    await repo.add('login', 'b', ago(1));
    await repo.add('signup', 'a', ago(1));
    expect(await repo.count('login', 'a', ago(15))).toBe(2);
    expect(await repo.count('login', 'b', ago(15))).toBe(1);
    expect(await repo.count('signup', 'a', ago(15))).toBe(1);
    await repo.reset('login', 'a');
    expect(await repo.count('login', 'a', ago(60))).toBe(0);
    expect(await repo.count('signup', 'a', ago(60))).toBe(1);
    expect(await repo.deleteBefore(ago(1))).toBe(0);
    expect(await repo.deleteBefore(now)).toBe(2);
    expect(await hits()).toBe(0);
  });

  it('a lockout from failed logins on one api instance holds on another', async () => {
    const owner = seedUser('samRiversNorth');
    const payload = {
      clinicSlug: seedClinic('northPaws').slug,
      email: owner.email,
      password: 'wrong-password',
    };
    for (let tries = 0; tries < MAX_FAILED_LOGINS; tries++) {
      const res = await app.inject({ method: 'POST', url: '/api/v1/auth/login', payload });
      expect(res.statusCode).toBe(401);
    }
    const res = await other.inject({ method: 'POST', url: '/api/v1/auth/login', payload });
    expect(res.statusCode).toBe(429);
    expect(await hits()).toBe(MAX_FAILED_LOGINS);
  });

  it('sign-ups per address are counted across instances', async () => {
    const signup = (target: FastifyInstance, i: number) =>
      target.inject({
        method: 'POST',
        url: '/api/v1/auth/signup',
        remoteAddress: '203.0.113.77',
        payload: {
          clinicName: `Rate Clinic ${i}`,
          address: 'Street 1',
          timezone: 'UTC',
          displayName: 'Dr Rate',
          email: `rate${i}@example.com`,
          password: 'tall-otter-sails-42',
        },
      });
    for (let i = 0; i < MAX_SIGNUPS_PER_WINDOW; i++)
      expect((await signup(i % 2 === 0 ? app : other, i)).statusCode).toBe(201);
    expect((await signup(other, 99)).statusCode).toBe(429);
  });

  it('the retention job removes hits older than the longest window and keeps recent ones', async () => {
    const now = app.deps.clock.now();
    await app.deps.repos.rateLimits.add('failed-login', 'x', new Date(now.getTime() - 26 * 60 * MINUTE_MS));
    await app.deps.repos.rateLimits.add('failed-login', 'x', now);
    const result = await runJob(
      'rate-limit-retention',
      {
        records: app.deps.repos.records,
        appointments: app.deps.repos.appointments,
        outbox: app.deps.repos.outbox,
        rateLimits: app.deps.repos.rateLimits,
        notifications: app.deps.services.notifications,
        clock: app.deps.clock,
      },
      testConfig(),
    );
    expect(result).toEqual({ created: 0, candidates: 1 });
    expect(await hits()).toBe(1);
  });
});
