import { recordingLogger } from '../../../test/fakes/logger.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { FakeAppointmentsRepository } from '../../../test/fakes/appointments.repository.js';
import { FakeClinicsRepository } from '../../../test/fakes/clinics.repository.js';
import { FakeClock } from '../../../test/fakes/clock.js';
import { groundedItems } from './agents/briefing.agent.js';
import { RecordingProvider } from '../../../test/fakes/recording-provider.js';
import type { InvoiceSource, RevenueFacts } from '../../common/clients/billing-client.js';
import { ForbiddenError, NotFoundError } from '../../common/http/errors.js';
import type { ClinicInsightsSource } from '../../common/clients/insights-client.js';
import { BriefingService, ruleBriefing } from './briefing.service.js';

const hours = { mon: null, tue: null, wed: null, thu: null, fri: null, sat: null, sun: null };
const admin = { sub: 'admin', role: 'admin' as const };

function invoices(current: RevenueFacts | null, previous: RevenueFacts | null): InvoiceSource {
  let calls = 0;
  return {
    recentForPet: async () => [],
    summary: async () => (calls++ === 0 ? current : previous),
  };
}

const insights: ClinicInsightsSource = {
  retention: async () => ({ activeClients: 70, lapsedClients: 30, lapsedRate: 0.3 }),
  weeklyFindings: async () => [
    { metric: 'no_shows', weekStart: '2026-10-19', value: 9, expected: 3, direction: 'up' },
    { metric: 'bookings', weekStart: '2026-10-19', value: 40, expected: 25, direction: 'up' },
  ],
};

describe('BriefingService', () => {
  let clinics: FakeClinicsRepository;
  let clinicId: string;
  let clock: FakeClock;

  beforeEach(async () => {
    clinics = new FakeClinicsRepository();
    clinicId = (
      await clinics.create({
        slug: 'a',
        name: 'North Paws',
        address: '',
        timezone: 'UTC',
        openingHours: hours,
      })
    ).id;
    clock = new FakeClock(new Date('2026-10-31T10:00:00.000Z'));
  });

  function service(
    source: InvoiceSource,
    provider = new RecordingProvider(),
    clinicInsights = insights,
    log = recordingLogger(),
  ) {
    return new BriefingService({
      clinics,
      appointments: new FakeAppointmentsRepository(),
      invoices: source,
      insights: clinicInsights,
      provider,
      clock,
      log,
    });
  }

  it('turns billing, insights and api numbers into facts with tones', async () => {
    const facts = await service(
      invoices(
        { currency: 'EUR', issuedCents: 80000, outstandingCents: 40000, drafts: 7 },
        { currency: 'EUR', issuedCents: 100000, outstandingCents: 0, drafts: 0 },
      ),
    ).facts(clinicId);
    const byId = new Map(facts.map((fact) => [fact.id, fact]));
    expect(byId.get('revenue_30d')).toMatchObject({
      value: '€800.00 (-20% on the 30 days before)',
      tone: 'bad',
    });
    expect(byId.get('outstanding')?.tone).toBe('watch');
    expect(byId.get('drafts')).toMatchObject({ value: '7', tone: 'bad' });
    expect(byId.get('lapsed_clients')).toMatchObject({ value: '30 of 100 (30%)', tone: 'bad' });
    expect(byId.get('week_no_shows')).toMatchObject({ value: '9, usually about 3', tone: 'bad' });
    expect(byId.get('week_bookings')?.tone).toBe('good');
    expect(byId.has('no_show_rate')).toBe(false);
  });

  it('writes a grounded briefing with the model, caches a complete one for the day, and refreshes on request', async () => {
    const provider = new RecordingProvider();
    const steady: InvoiceSource = {
      recentForPet: async () => [],
      summary: async () => ({ currency: 'EUR', issuedCents: 100, outstandingCents: 0, drafts: 0 }),
    };
    const briefings = service(steady, provider);
    const first = await briefings.forClinic(admin, clinicId);
    expect(first.writtenBy).toBe('model');
    expect(
      first.items.every((item) => item.facts.every((id) => first.facts.some((fact) => fact.id === id))),
    ).toBe(true);
    expect(await briefings.forClinic(admin, clinicId)).toBe(first);
    await briefings.forClinic(admin, clinicId, true);
    expect(provider.requests).toHaveLength(2);
    await expect(briefings.forClinic({ sub: 'v', role: 'vet', clinicId }, clinicId)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(briefings.forClinic(admin, '00000000-0000-4000-8000-000000000000')).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it('briefs a demo admin on its own clinic only', async () => {
    const demoAdmin = { sub: 'demo', role: 'admin' as const, clinicId, demo: 'session' };
    const briefings = service(invoices(null, null), new RecordingProvider());
    expect((await briefings.forClinic(demoAdmin, clinicId)).clinicId).toBe(clinicId);
    const other = (
      await clinics.create({
        slug: 'other',
        name: 'Other',
        address: '',
        timezone: 'UTC',
        openingHours: hours,
      })
    ).id;
    await expect(briefings.forClinic(demoAdmin, other)).rejects.toBeInstanceOf(NotFoundError);
    await expect(briefings.forClinic(admin, other)).resolves.toMatchObject({ clinicId: other });
  });

  it('does not keep a briefing built while a service was unreachable', async () => {
    const provider = new RecordingProvider();
    const briefings = service(invoices(null, null), provider);
    await briefings.forClinic(admin, clinicId);
    await briefings.forClinic(admin, clinicId);
    expect(provider.requests).toHaveLength(2);
  });

  it('falls back to rules when the model fails and says so when there is no data', async () => {
    const broken = new RecordingProvider();
    broken.complete = async () => ({ text: 'not json', usage: { inputTokens: 1, outputTokens: 1 } });
    const log = recordingLogger();
    const ruled = await service(invoices(null, null), broken, insights, log).forClinic(admin, clinicId);
    expect(ruled.writtenBy).toBe('rules');
    expect(log.warnings.map((warning) => warning.message)).toEqual(['briefing fell back to rules']);
    expect(ruled.items[0]?.tone).toBe('bad');
    const nothing = await service(invoices(null, null), new RecordingProvider(), {
      retention: async () => null,
      weeklyFindings: async () => null,
    }).forClinic(admin, clinicId);
    expect(nothing).toMatchObject({ headline: 'Not enough data for a briefing yet.', items: [] });
    const newClinic = await service(invoices(null, null), new RecordingProvider(), {
      retention: async () => ({ activeClients: 0, lapsedClients: 0, lapsedRate: null }),
      weeklyFindings: async () => [],
    }).forClinic(admin, clinicId);
    expect(newClinic).toMatchObject({ headline: 'Not enough data for a briefing yet.', facts: [] });
    expect(ruleBriefing([])).toEqual({ headline: 'Nothing stands out.', items: [] });
  });

  it('keeps only points that cite known facts', () => {
    const facts = [{ id: 'drafts', label: 'Drafts', value: '3', tone: 'watch' as const }];
    expect(
      groundedItems(
        {
          headline: 'x',
          items: [
            { text: '**Three** drafts', facts: ['drafts', 'drafts', 'made_up'], tone: 'watch' },
            { text: 'Invented', facts: ['made_up'], tone: 'bad' },
            { text: ' ', facts: ['drafts'], tone: 'good' },
          ],
        },
        facts,
      ),
    ).toEqual([{ text: 'Three drafts', facts: ['drafts'], tone: 'watch' }]);
  });
});
