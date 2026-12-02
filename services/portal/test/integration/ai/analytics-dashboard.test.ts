import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { RevenueFacts } from '../../../src/common/clients/billing-client.js';
import { addDaysIso, utcDateIso } from '../../../src/common/time.js';
import { aiUsage } from '../../../src/db/schema/ai-usage.js';
import { demoSandboxes } from '../../../src/db/schema/demo.js';
import { buildTestApp } from '../../helpers/app.js';
import { authHeader } from '../../helpers/auth.js';
import { seedAll, seedClinic, seedUser } from '../../helpers/seed.js';

type Kpi = {
  id: string;
  value: number | null;
  previous: number | null;
  change: number | null;
  platformWide: boolean;
};
type Dashboard = {
  clinicId: string | null;
  from: string;
  to: string;
  kpis: Kpi[];
  appointmentsByWeek: { completed: number; cancelled: number; noShow: number; open: number }[];
  newPatients: { unit: string; buckets: { count: number }[] };
  visitReasons: { total: number; items: { reason: string; count: number }[] };
  speciesMix: { total: number; items: { species: string; count: number }[] };
  busiestTimes: { cells: { weekday: number; hour: number; count: number }[] };
};
type Insights = {
  writtenBy: string;
  findings: { headline: string; text: string; figure: string }[];
  followUps: string[];
  generatedAt: string;
};

const FIGURE_IDS = new Set([
  'appointments',
  'completion_rate',
  'no_show_rate',
  'new_patients',
  'active_owners',
  'revenue',
  'ai_requests',
  'appointments_by_week',
  'no_show_trend',
  'new_patients_trend',
  'visit_reasons',
  'species_mix',
  'busiest_times',
]);

describe('admin analytics dashboard and AI analysis', () => {
  let app: FastifyInstance;
  const summaries: string[] = [];

  beforeAll(async () => {
    app = await buildTestApp({
      invoices: {
        recentForPet: async () => [],
        summary: async (clinicId, from): Promise<RevenueFacts> => {
          summaries.push(clinicId);
          const today = utcDateIso(new Date());
          const current = from === addDaysIso(today, -30);
          return {
            currency: 'EUR',
            issuedCents: current ? 120_000 : 100_000,
            outstandingCents: 0,
            drafts: 0,
          };
        },
      },
    });
  });
  afterAll(async () => {
    await app.deps.db.delete(aiUsage);
    await app.close();
  });
  beforeEach(async () => {
    summaries.length = 0;
    await seedAll(app.deps.db);
    await app.deps.db.delete(aiUsage);
  });

  const get = (url: string, user = 'admin') =>
    app.inject({ method: 'GET', url, headers: authHeader(app, user) });
  const kpi = (body: Dashboard, id: string) => body.kpis.find((k) => k.id === id);

  it('computes North Paws figures from the seeded appointments', async () => {
    const today = utcDateIso(new Date());
    await app.deps.db.insert(aiUsage).values([
      {
        day: addDaysIso(today, -1),
        provider: 'fake',
        kind: 'chat',
        calls: 5,
        inputTokens: 1,
        outputTokens: 1,
        costUsd: 0,
      },
      {
        day: addDaysIso(today, -1),
        provider: 'fake',
        kind: 'embed',
        calls: 9,
        inputTokens: 1,
        outputTokens: 0,
        costUsd: 0,
      },
      { day: today, provider: 'fake', kind: 'chat', calls: 100, inputTokens: 1, outputTokens: 1, costUsd: 0 },
      {
        day: addDaysIso(today, -40),
        provider: 'fake',
        kind: 'chat',
        calls: 3,
        inputTokens: 1,
        outputTokens: 1,
        costUsd: 0,
      },
    ]);
    const north = seedClinic('northPaws').id;
    const res = await get(`/api/v1/admin/analytics/dashboard?clinicId=${north}&period=30d`);
    expect(res.statusCode).toBe(200);
    const body = res.json<Dashboard>();
    expect(body).toMatchObject({ clinicId: north, from: addDaysIso(today, -30), to: addDaysIso(today, -1) });
    expect(kpi(body, 'appointments')).toMatchObject({ value: 3, previous: 0, change: null });
    expect(kpi(body, 'completion_rate')?.value).toBeCloseTo(1 / 3);
    expect(kpi(body, 'no_show_rate')?.value).toBe(0.5);
    expect(kpi(body, 'new_patients')).toMatchObject({ value: 1, previous: 0 });
    expect(kpi(body, 'active_owners')).toMatchObject({ value: 1, previous: 0 });
    expect(kpi(body, 'revenue')).toMatchObject({ value: 120_000, previous: 100_000, change: 0.2 });
    expect(kpi(body, 'ai_requests')).toMatchObject({ value: 5, previous: 3, platformWide: true });
    const weeks = body.appointmentsByWeek;
    expect(weeks).toHaveLength(4);
    const sum = (key: 'completed' | 'cancelled' | 'noShow' | 'open') => weeks.reduce((n, w) => n + w[key], 0);
    expect([sum('completed'), sum('cancelled'), sum('noShow'), sum('open')]).toEqual([1, 1, 1, 0]);
    expect(body.newPatients.unit).toBe('week');
    expect(body.newPatients.buckets.reduce((n, b) => n + b.count, 0)).toBe(1);
    expect(body.visitReasons).toMatchObject({ total: 2 });
    expect(body.visitReasons.items.map((i) => i.reason).sort()).toEqual(['Dental check', 'Ear scratching']);
    expect(body.speciesMix.items).toEqual([{ species: 'dog', count: 2, share: 1 }]);
    expect(body.busiestTimes.cells.map((c) => c.hour).sort()).toEqual([10, 14]);
    expect(summaries).toEqual([north, north]);
  });

  it('leaves demo sandboxes out of all clinics and refuses vets, owners and unknown clinics', async () => {
    const south = seedClinic('southTails').id;
    const all = (await get('/api/v1/admin/analytics/dashboard?period=90d')).json<Dashboard>();
    expect(all.clinicId).toBeNull();
    expect(kpi(all, 'appointments')?.value).toBe(4);
    expect(kpi(all, 'ai_requests')?.platformWide).toBe(false);
    await app.deps.db.insert(demoSandboxes).values({
      clinicId: south,
      vetUserId: seedUser('williamClark').id,
      ownerUserId: seedUser('noahReed').id,
    });
    summaries.length = 0;
    const withoutSouth = (await get('/api/v1/admin/analytics/dashboard?period=90d')).json<Dashboard>();
    expect(kpi(withoutSouth, 'appointments')?.value).toBe(3);
    expect(summaries.includes(south)).toBe(false);
    const southOnly = (
      await get(`/api/v1/admin/analytics/dashboard?clinicId=${south}&period=90d`)
    ).json<Dashboard>();
    expect(kpi(southOnly, 'appointments')?.value).toBe(1);

    for (const user of ['annJames', 'miaWalker']) {
      expect((await get('/api/v1/admin/analytics/dashboard', user)).statusCode).toBe(403);
      expect((await get('/api/v1/admin/analytics/insights', user)).statusCode).toBe(403);
    }
    const unknown = '00000000-0000-4000-8000-0000000000ff';
    expect((await get(`/api/v1/admin/analytics/dashboard?clinicId=${unknown}`)).statusCode).toBe(400);
    expect((await get(`/api/v1/admin/analytics/insights?clinicId=${unknown}`)).statusCode).toBe(400);
    expect((await get('/api/v1/admin/analytics/dashboard?period=7d')).statusCode).toBe(400);
  });

  it('writes an analysis grounded in the figures, cached for the day until regenerated', async () => {
    const north = seedClinic('northPaws').id;
    const url = `/api/v1/admin/analytics/insights?clinicId=${north}&period=30d`;
    const res = await get(url);
    expect(res.statusCode).toBe(200);
    const body = res.json<Insights>();
    expect(body.writtenBy).toBe('model');
    expect(body.findings.length).toBeGreaterThanOrEqual(3);
    expect(body.findings.length).toBeLessThanOrEqual(6);
    expect(body.findings.every((f) => FIGURE_IDS.has(f.figure))).toBe(true);
    expect(body.findings[0]).toEqual({
      headline: 'Appointments',
      text: 'Appointments: 3 in the last 30 days; 0 in the 30 days before (no comparison).',
      figure: 'appointments',
      tone: 'watch',
    });
    expect(body.followUps).toEqual(['Which vet saw the most appointments in the last 30 days?']);
    expect((await get(url)).json<Insights>().generatedAt).toBe(body.generatedAt);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const regenerated = (await get(`${url}&refresh=true`)).json<Insights>();
    expect(regenerated.generatedAt).not.toBe(body.generatedAt);
  });
});
