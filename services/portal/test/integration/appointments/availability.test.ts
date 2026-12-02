import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as schema from '../../../src/db/schema/index.js';
import { FakeClock } from '../../fakes/clock.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedClinic, seedUser } from '../../helpers/seed.js';

describe('GET /clinics/:slug/availability viewer', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp({ clock: new FakeClock(new Date('2030-01-07T08:10:00.000Z')) });
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
    app.activeUsers.clear();
  });

  const firstSlot = async (headers: Record<string, string> = {}) => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/clinics/${seedClinic('northPaws').slug}/availability?vetUserId=${seedUser('annJames').id}&date=2030-01-07&durationMinutes=30`,
      headers,
    });
    expect(res.statusCode).toBe(200);
    return res.json<{ slots: { startsAt: string }[] }>().slots[0]?.startsAt;
  };

  it("lets the clinic's own active vet book inside the lead time and treats everyone else as anonymous", async () => {
    const anonymous = await firstSlot();
    expect(anonymous).toBe('2030-01-07T09:15:00.000Z');
    expect(await firstSlot(authHeader(app, 'benCarter'))).toBe('2030-01-07T08:15:00.000Z');
    expect(await firstSlot(authHeader(app, 'williamClark'))).toBe(anonymous);
    expect(await firstSlot({ authorization: 'Bearer not-a-token' })).toBe(anonymous);
  });

  it('treats a deactivated vet or a revoked token as anonymous', async () => {
    const headers = authHeader(app, 'benCarter');
    await app.deps.db
      .update(schema.users)
      .set({ tokenVersion: 1 })
      .where(eq(schema.users.id, seedUser('benCarter').id));
    app.activeUsers.clear();
    expect(await firstSlot(headers)).toBe('2030-01-07T09:15:00.000Z');
    await app.deps.db
      .update(schema.users)
      .set({ tokenVersion: 0, isActive: false })
      .where(eq(schema.users.id, seedUser('benCarter').id));
    app.activeUsers.clear();
    expect(await firstSlot(headers)).toBe('2030-01-07T09:15:00.000Z');
  });
});
