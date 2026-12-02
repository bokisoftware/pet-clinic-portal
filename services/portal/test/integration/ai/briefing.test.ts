import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedClinic } from '../../helpers/seed.js';

describe('admin briefing', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp({
      invoices: {
        recentForPet: async () => [],
        summary: async () => ({ currency: 'EUR', issuedCents: 250000, outstandingCents: 40000, drafts: 4 }),
      },
      clinicInsights: {
        retention: async () => ({ activeClients: 9, lapsedClients: 1, lapsedRate: 0.1 }),
        weeklyFindings: async () => [],
      },
    });
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await seedAll(app.deps.db);
  });

  it('writes a grounded briefing for an admin and refuses everyone else', async () => {
    const url = `/api/v1/admin/clinics/${seedClinic('northPaws').id}/briefing`;
    const res = await app.inject({ method: 'GET', url, headers: authHeader(app, 'admin') });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ writtenBy: string; items: { facts: string[] }[]; facts: { id: string }[] }>();
    expect(body.writtenBy).toBe('model');
    const ids = new Set(body.facts.map((fact) => fact.id));
    expect([...ids]).toEqual(expect.arrayContaining(['revenue_30d', 'drafts', 'lapsed_clients']));
    expect(body.items.every((item) => item.facts.every((id) => ids.has(id)))).toBe(true);
    expect((await app.inject({ method: 'GET', url, headers: authHeader(app, 'annJames') })).statusCode).toBe(
      403,
    );
    const missing = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/clinics/00000000-0000-4000-8000-0000000000ff/briefing',
      headers: authHeader(app, 'admin'),
    });
    expect(missing.statusCode).toBe(404);
  });
});
