import { beforeEach, describe, expect, it } from 'vitest';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { recordingLogger } from '../../../test/fakes/logger.js';
import { RecordingProvider } from '../../../test/fakes/recording-provider.js';
import type { InvoiceSource, RevenueFacts } from '../../common/clients/billing-client.js';
import { NotFoundError, ValidationError } from '../../common/http/errors.js';
import type { AnalyticsRepo, AnalyticsWindow, DashboardRows } from './analytics.repository.js';
import { AnalyticsService } from './analytics.service.js';
import {
  busiestTimes,
  combineRevenue,
  fullMonths,
  newPatientBuckets,
  noShowTrend,
  reasonMix,
  speciesMix,
  weeklyOutcomes,
  weekStarts,
} from './dashboard-figures.js';
import { figureFacts, kpiTone, ruleFindings, topUp } from './insight-facts.js';
import { periodDays } from './analytics-range.js';
import { type Kpi } from './analytics.types.js';

const hours = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };
const TODAY = '2026-10-31';
const admin = { sub: '00000000-0000-4000-8000-0000000000ad', role: 'admin' as const };

function rows(patch: Partial<DashboardRows> = {}): DashboardRows {
  return {
    appointmentsByDay: [
      { day: '2026-09-10', status: 'completed', count: 8 },
      { day: '2026-09-10', status: 'no_show', count: 2 },
      { day: '2026-09-11', status: 'cancelled', count: 2 },
      { day: '2026-10-02', status: 'completed', count: 3 },
      { day: '2026-10-05', status: 'completed', count: 6 },
      { day: '2026-10-05', status: 'no_show', count: 1 },
      { day: '2026-10-23', status: 'cancelled', count: 2 },
      { day: '2026-10-24', status: 'completed', count: 4 },
      { day: '2026-10-30', status: 'no_show', count: 2 },
      { day: '2026-10-30', status: 'confirmed', count: 1 },
    ],
    firstVisitsByDay: [
      { day: '2026-09-20', count: 4 },
      { day: '2026-10-04', count: 1 },
      { day: '2026-10-29', count: 2 },
    ],
    activeOwners: { current: 11, previous: 10 },
    reasons: [
      { reason: 'Annual check-up', count: 9 },
      { reason: 'Vaccination', count: 4 },
    ],
    reasonTotal: 16,
    species: [
      { species: 'dog', count: 12 },
      { species: 'cat', count: 4 },
    ],
    slots: [
      { weekday: 1, hour: 9, count: 3 },
      { weekday: 1, hour: 10, count: 5 },
      { weekday: 3, hour: 10, count: 4 },
      { weekday: 6, hour: 14, count: 1 },
    ],
    aiRequests: { current: 40, previous: 32 },
    ...patch,
  };
}

class StubAnalyticsRepo implements AnalyticsRepo {
  windows: AnalyticsWindow[] = [];
  constructor(private readonly data: DashboardRows = rows()) {}
  async dashboardForAdmin(window: AnalyticsWindow): Promise<DashboardRows> {
    this.windows.push(window);
    return this.data;
  }
}

const eur = (issuedCents: number): RevenueFacts => ({
  currency: 'EUR',
  issuedCents,
  outstandingCents: 0,
  drafts: 0,
});

function billing(byRange: Record<string, RevenueFacts | null>): InvoiceSource & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    recentForPet: async () => [],
    summary: async (clinicId, from, to) => {
      calls.push(`${clinicId}:${from}:${to}`);
      return byRange[from] ?? null;
    },
  };
}

describe('analytics shaping', () => {
  const days = periodDays(TODAY, '30d');

  it('ends every period yesterday and compares it with the same span before', () => {
    expect(days).toEqual({
      from: '2026-10-01',
      to: '2026-10-30',
      end: TODAY,
      previousFrom: '2026-09-01',
      previousTo: '2026-09-30',
    });
    expect(periodDays(TODAY, '12m')).toMatchObject({ from: '2025-10-31', previousFrom: '2024-10-31' });
  });

  it('buckets days into full weeks counted back from the end and drops the partial leading days', () => {
    expect(weekStarts(days)).toEqual(['2026-10-03', '2026-10-10', '2026-10-17', '2026-10-24']);
    expect(weekStarts(periodDays(TODAY, '90d'))).toHaveLength(12);
    expect(weekStarts(periodDays(TODAY, '12m'))).toHaveLength(52);
    const weeks = weeklyOutcomes(rows().appointmentsByDay, days);
    expect(weeks).toEqual([
      { start: '2026-10-03', end: '2026-10-09', completed: 6, cancelled: 0, noShow: 1, open: 0 },
      { start: '2026-10-10', end: '2026-10-16', completed: 0, cancelled: 0, noShow: 0, open: 0 },
      { start: '2026-10-17', end: '2026-10-23', completed: 0, cancelled: 2, noShow: 0, open: 0 },
      { start: '2026-10-24', end: '2026-10-30', completed: 4, cancelled: 0, noShow: 2, open: 1 },
    ]);
    expect(noShowTrend(weeks).map((p) => p.rate)).toEqual([1 / 7, null, null, 2 / 6]);
  });

  it('uses full calendar months for a year and weeks otherwise', () => {
    const year = periodDays(TODAY, '12m');
    const months = fullMonths(year);
    expect(months[0]).toEqual({ start: '2025-11-01', end: '2025-11-30' });
    expect(months.at(-1)).toEqual({ start: '2026-09-01', end: '2026-09-30' });
    expect(months).toHaveLength(11);
    expect(fullMonths({ ...year, from: '2025-11-01', end: '2026-11-01' })).toHaveLength(12);
    const monthly = newPatientBuckets(rows().firstVisitsByDay, year);
    expect(monthly.unit).toBe('month');
    expect(monthly.buckets.find((b) => b.start === '2026-09-01')?.count).toBe(4);
    const weekly = newPatientBuckets(rows().firstVisitsByDay, days);
    expect(weekly).toEqual({
      unit: 'week',
      buckets: [
        { start: '2026-10-03', end: '2026-10-09', count: 1 },
        { start: '2026-10-10', end: '2026-10-16', count: 0 },
        { start: '2026-10-17', end: '2026-10-23', count: 0 },
        { start: '2026-10-24', end: '2026-10-30', count: 2 },
      ],
    });
  });

  it('turns counts into shares, an other bucket and weekday and hour totals', () => {
    expect(reasonMix(rows().reasons, 16)).toEqual({
      total: 16,
      other: 3,
      items: [
        { reason: 'Annual check-up', count: 9, share: 9 / 16 },
        { reason: 'Vaccination', count: 4, share: 0.25 },
      ],
    });
    expect(reasonMix([], 0)).toEqual({ total: 0, other: 0, items: [] });
    expect(speciesMix(rows().species).items[0]).toEqual({ species: 'dog', count: 12, share: 0.75 });
    const times = busiestTimes(rows().slots);
    expect(times.byWeekday.map((d) => d.count)).toEqual([8, 0, 4, 0, 0, 1, 0]);
    expect(times.byHour).toEqual([
      { hour: 9, count: 3 },
      { hour: 10, count: 9 },
      { hour: 14, count: 1 },
    ]);
  });

  it('adds revenue only when every clinic answered in one currency', () => {
    expect(combineRevenue([eur(100), eur(250)])).toMatchObject({ currency: 'EUR', issuedCents: 350 });
    expect(combineRevenue([eur(100), null])).toBeNull();
    expect(combineRevenue([eur(100), { ...eur(5), currency: 'USD' }])).toBeNull();
    expect(combineRevenue([])).toBeNull();
  });

  it('colours a change by whether up is good, with a dead band for small slips', () => {
    const base: Kpi = {
      id: 'appointments',
      label: 'Appointments',
      unit: 'count',
      value: 10,
      previous: 10,
      change: 0.1,
      currency: null,
      platformWide: false,
    };
    expect(kpiTone(base)).toBe('good');
    expect(kpiTone({ ...base, change: -0.02 })).toBe('watch');
    expect(kpiTone({ ...base, change: -0.2 })).toBe('bad');
    expect(kpiTone({ ...base, change: null })).toBe('watch');
    expect(kpiTone({ ...base, id: 'no_show_rate', unit: 'rate', change: 0.02 })).toBe('bad');
    expect(kpiTone({ ...base, id: 'no_show_rate', unit: 'rate', change: -0.02 })).toBe('good');
    expect(kpiTone({ ...base, id: 'ai_requests' })).toBe('watch');
  });

  it('tops a short analysis up to three with rule findings on figures not yet cited', () => {
    const finding = (figure: string) => ({ headline: figure, text: figure, figure, tone: 'watch' as const });
    expect(topUp([finding('a')], [finding('a'), finding('b'), finding('c'), finding('d')])).toEqual([
      finding('a'),
      finding('b'),
      finding('c'),
    ]);
    const many = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(finding);
    expect(topUp(many, [])).toHaveLength(6);
  });
});

describe('AnalyticsService', () => {
  let clinics: FakeClinicsRepository;
  let northId: string;
  let southId: string;
  let sandboxId: string;
  let clock: FakeClock;

  beforeEach(async () => {
    clinics = new FakeClinicsRepository();
    const create = async (slug: string, name: string) =>
      (await clinics.create({ slug, name, address: '', timezone: 'UTC', openingHours: hours })).id;
    northId = await create('north', 'North Paws');
    southId = await create('south', 'South Tails');
    sandboxId = await create('sandbox', 'Demo sandbox');
    clinics.sandboxIds.add(sandboxId);
    clock = new FakeClock(new Date(`${TODAY}T10:00:00.000Z`));
  });

  function service(
    repo: AnalyticsRepo = new StubAnalyticsRepo(),
    invoices: InvoiceSource = billing({}),
    provider = new RecordingProvider(),
    log = recordingLogger(),
  ) {
    return new AnalyticsService({ analytics: repo, clinics, invoices, provider, clock, log });
  }

  it('computes the KPIs against the period before from one repository call', async () => {
    const repo = new StubAnalyticsRepo();
    const dashboard = await service(repo).dashboard(admin, undefined, { period: '30d' });
    expect(repo.windows).toEqual([
      {
        clinicId: null,
        previousFrom: new Date('2026-09-01T00:00:00Z'),
        from: new Date('2026-10-01T00:00:00Z'),
        to: new Date(`${TODAY}T00:00:00Z`),
      },
    ]);
    const byId = Object.fromEntries(dashboard.kpis.map((k) => [k.id, k]));
    expect(byId['appointments']).toMatchObject({ value: 19, previous: 12 });
    expect(byId['appointments']?.change).toBeCloseTo(7 / 12);
    expect(byId['completion_rate']).toMatchObject({ value: 13 / 18, previous: 8 / 12 });
    expect(byId['no_show_rate']).toMatchObject({ value: 3 / 16, previous: 2 / 10 });
    expect(byId['no_show_rate']?.change).toBeCloseTo(3 / 16 - 0.2);
    expect(byId['new_patients']).toMatchObject({ value: 3, previous: 4, change: -0.25 });
    expect(byId['active_owners']).toMatchObject({ value: 11, previous: 10 });
    expect(byId['ai_requests']).toMatchObject({ value: 40, previous: 32, change: 0.25, platformWide: false });
    expect(byId['revenue']).toBeUndefined();
    expect(dashboard).toMatchObject({ clinicId: null, from: '2026-10-01', to: '2026-10-30' });
  });

  it('adds revenue from billing across the real clinics, leaving the sandboxes out', async () => {
    const invoices = billing({ '2026-10-01': eur(10_000), '2026-09-01': eur(8_000) });
    const dashboard = await service(new StubAnalyticsRepo(), invoices).dashboard(admin, undefined, {
      period: '30d',
    });
    expect(dashboard.kpis.find((k) => k.id === 'revenue')).toMatchObject({
      value: 20_000,
      previous: 16_000,
      change: 0.25,
      currency: 'EUR',
      unit: 'money',
    });
    expect(invoices.calls.some((call) => call.startsWith(sandboxId))).toBe(false);
    expect(invoices.calls).toHaveLength(4);
  });

  it('scopes to one clinic, marks AI requests as platform-wide, and refuses an unknown clinic', async () => {
    const repo = new StubAnalyticsRepo();
    const dashboard = await service(repo).dashboard(admin, southId, { period: '90d' });
    expect(repo.windows[0]?.clinicId).toBe(southId);
    expect(dashboard.clinicName).toBe('South Tails');
    expect(dashboard.kpis.find((k) => k.id === 'ai_requests')?.platformWide).toBe(true);
    await expect(
      service().dashboard(admin, '00000000-0000-4000-8000-0000000000ff', { period: '30d' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('reads a custom range against the same number of days before it and refuses bad ranges', async () => {
    const dashboard = await service().dashboard(admin, undefined, {
      period: 'custom',
      from: '2026-09-01',
      to: '2026-09-14',
    });
    expect(dashboard).toMatchObject({
      period: 'custom',
      from: '2026-09-01',
      to: '2026-09-14',
      previousFrom: '2026-08-18',
      previousTo: '2026-08-31',
    });
    expect(dashboard.newPatients.unit).toBe('week');
    const bad = (from?: string, to?: string) =>
      service().dashboard(admin, undefined, { period: 'custom', from, to });
    await expect(bad('2026-09-14', '2026-09-01')).rejects.toBeInstanceOf(ValidationError);
    await expect(bad('2026-09-01')).rejects.toBeInstanceOf(ValidationError);
    await expect(bad('2020-01-01', '2026-09-01')).rejects.toBeInstanceOf(ValidationError);
    await expect(bad('2026-09-01', '2099-01-01')).rejects.toBeInstanceOf(ValidationError);
  });

  it('pins a demo admin to its sandbox clinic and hides every other clinic', async () => {
    const demoAdmin = { sub: 'demo', role: 'admin' as const, clinicId: sandboxId, demo: 'session' };
    const repo = new StubAnalyticsRepo();
    const dashboard = await service(repo).dashboard(demoAdmin, undefined, { period: '30d' });
    expect(repo.windows[0]?.clinicId).toBe(sandboxId);
    expect(dashboard.clinicId).toBe(sandboxId);
    expect(dashboard.kpis.map((k) => k.id)).not.toContain('ai_requests');
    expect(figureFacts(dashboard).map((f) => f.id)).not.toContain('ai_requests');
    await expect(service().dashboard(demoAdmin, northId, { period: '30d' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    const analytics = service();
    const real = await analytics.insights(admin, sandboxId, { period: '30d' });
    const demo = await analytics.insights(demoAdmin, undefined, { period: '30d' });
    expect(demo).not.toBe(real);
    expect(demo.clinicId).toBe(sandboxId);
    expect((await service().dashboard(admin, sandboxId, { period: '30d' })).kpis.map((k) => k.id)).toContain(
      'ai_requests',
    );
    await expect(service().insights(demoAdmin, southId, { period: '30d' })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('writes figure facts with the same rounding the tiles use', async () => {
    const dashboard = await service().dashboard(admin, northId, { period: '30d' });
    const facts = Object.fromEntries(figureFacts(dashboard).map((f) => [f.id, f.facts]));
    expect(facts['appointments']).toBe('19 in the last 30 days; 12 in the 30 days before (+58%).');
    expect(facts['no_show_rate']).toBe(
      '18.8% in the last 30 days; 20.0% in the 30 days before (-1.3 points).',
    );
    expect(facts['ai_requests']).toContain('across the whole platform');
    expect(facts['visit_reasons']).toContain('Annual check-up 9 (56.3%)');
    expect(facts['species_mix']).toBe('Visits by species: Dogs 12 (75.0%), Cats 4 (25.0%).');
    expect(facts['busiest_times']).toContain('Busiest weekday: Monday with 8 visits');
    expect(facts['busiest_times']).toContain('Busiest hour: 10:00 with 9 visits');
    expect(facts['no_show_trend']).toBe(
      'Weekly no-show rate: 14.3% in the first week, 33.3% in the last week; highest 33.3% (week starting 2026-10-24).',
    );
  });

  it('leaves out figures without data', async () => {
    const empty = rows({
      appointmentsByDay: [],
      firstVisitsByDay: [],
      reasons: [],
      reasonTotal: 0,
      species: [],
      slots: [],
    });
    const ids = figureFacts(
      await service(new StubAnalyticsRepo(empty)).dashboard(admin, undefined, { period: '30d' }),
    ).map((f) => f.id);
    expect(ids).toEqual([
      'appointments',
      'new_patients',
      'active_owners',
      'ai_requests',
      'new_patients_trend',
    ]);
  });

  it('analyses with the model, caches per clinic, period and day, and regenerates on request', async () => {
    const provider = new RecordingProvider();
    const analytics = service(new StubAnalyticsRepo(), billing({}), provider);
    const first = await analytics.insights(admin, northId, { period: '30d' });
    expect(first.writtenBy).toBe('model');
    expect(first.findings.map((f) => f.figure)).toEqual(['appointments', 'completion_rate', 'no_show_rate']);
    expect(first.followUps).toEqual(['Which vet saw the most appointments in the last 30 days?']);
    expect(await analytics.insights(admin, northId, { period: '30d' })).toBe(first);
    await analytics.insights(admin, northId, { period: '90d' });
    await analytics.insights(admin, undefined, { period: '30d' });
    expect(provider.requests).toHaveLength(3);
    const again = await analytics.insights(admin, northId, { period: '30d' }, true);
    expect(again).not.toBe(first);
    expect(provider.requests).toHaveLength(4);
    clock.advance(24 * 60 * 60 * 1000);
    await analytics.insights(admin, northId, { period: '30d' });
    expect(provider.requests).toHaveLength(5);
  });

  it('does not cache an analysis that came from the budget fallback', async () => {
    const provider = new RecordingProvider();
    const answer = provider.complete.bind(provider);
    provider.complete = async (request) => ({
      ...(await answer(request)),
      fallback: provider.requests.length === 1,
    });
    const analytics = service(new StubAnalyticsRepo(), billing({}), provider);
    await analytics.insights(admin, northId, { period: '30d' });
    await analytics.insights(admin, northId, { period: '30d' });
    await analytics.insights(admin, northId, { period: '30d' });
    expect(provider.requests).toHaveLength(2);
  });

  it('falls back to rule findings when the model fails, and retries next time', async () => {
    const provider = new RecordingProvider();
    provider.complete = async () => {
      throw new Error('model down');
    };
    const log = recordingLogger();
    const analytics = service(new StubAnalyticsRepo(), billing({}), provider, log);
    const insights = await analytics.insights(admin, undefined, { period: '30d' });
    expect(insights.writtenBy).toBe('rules');
    expect(insights.findings.length).toBeGreaterThan(0);
    expect(insights.findings[0]?.tone).toBe('bad');
    expect(insights.followUps).toHaveLength(2);
    expect(log.warnings[0]?.message).toBe('dashboard analysis fell back to rules');
    expect(await analytics.insights(admin, undefined, { period: '30d' })).not.toBe(insights);
  });

  it('has no rule findings when nothing changed and no chart has data', async () => {
    const empty = rows({
      appointmentsByDay: [],
      firstVisitsByDay: [],
      activeOwners: { current: 0, previous: 0 },
      reasons: [],
      reasonTotal: 0,
      species: [],
      slots: [],
      aiRequests: { current: 0, previous: 0 },
    });
    const dashboard = await service(new StubAnalyticsRepo(empty)).dashboard(admin, undefined, {
      period: '30d',
    });
    expect(ruleFindings(dashboard, figureFacts(dashboard))).toEqual([]);
  });
});
