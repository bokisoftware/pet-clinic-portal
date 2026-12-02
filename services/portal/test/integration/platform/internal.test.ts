import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { manifest, seedAll, seedClinic, seedPet, seedUser } from '../../helpers/seed.js';

describe('internal report data for other services', () => {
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

  const url = (id: string) => `/api/v1/internal/appointments/${id}/report-data`;
  const service = () => ({
    authorization: `Bearer ${app.deps.tokens.signService('00000000-0000-4000-8000-00000000a002')}`,
  });

  it('returns the appointment, clinic, pet, owner, vet and the records of that clinic day', async () => {
    const id = manifest().appointments['maxEarCompleted'] ?? '';
    const res = await app.inject({ method: 'GET', url: url(id), headers: service() });
    expect(res.statusCode).toBe(200);
    const body = res.json<{
      appointment: { id: string; status: string };
      clinic: { name: string; timezone: string };
      pet: { id: string; name: string };
      owner: { userId: string; email: string };
      vet: { displayName: string };
      records: { kind: string; occurredAt: string }[];
    }>();
    expect(body).toMatchObject({
      appointment: { id, status: 'completed' },
      clinic: { name: seedClinic('northPaws').name, timezone: 'Europe/Berlin' },
      pet: { id: seedPet('max').id, name: 'Max' },
      owner: { userId: seedUser('miaWalker').id, email: seedUser('miaWalker').email },
    });
    expect(body.vet.displayName).toEqual(expect.any(String));
    expect(body.records.length).toBeGreaterThan(0);
    const days = new Set(
      body.records.map((r) =>
        new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date(r.occurredAt)),
      ),
    );
    expect(days.size).toBe(1);
  });

  it('refuses people and unknown ids', async () => {
    const id = manifest().appointments['maxEarCompleted'] ?? '';
    expect((await app.inject({ method: 'GET', url: url(id) })).statusCode).toBe(401);
    expect(
      (await app.inject({ method: 'GET', url: url(id), headers: authHeader(app, 'annJames') })).statusCode,
    ).toBe(403);
    expect(
      (await app.inject({ method: 'GET', url: url(id), headers: authHeader(app, 'admin') })).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          method: 'GET',
          url: url('00000000-0000-4000-8000-0000000000ff'),
          headers: service(),
        })
      ).statusCode,
    ).toBe(404);
  });
});
