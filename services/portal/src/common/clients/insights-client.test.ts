import { describe, expect, it, vi } from 'vitest';
import { BillingHttpClient, NO_INVOICES } from './billing-client.js';
import { InsightsHttpClient, NO_CLINIC_INSIGHTS } from './insights-client.js';

const silent = { warn: vi.fn() };

function respond(status: number, body: unknown) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

describe('clinic numbers from the other services', () => {
  it('reads retention and weekly findings from insights with a service token', async () => {
    const fetchFn = respond(200, {
      activeClients: 80,
      lapsedClients: 20,
      lapsedRate: 0.2,
      lapsed: [],
      findings: [
        { metric: 'no_shows', weekStart: '2026-10-19', value: 9, expected: 3, direction: 'up', score: 4 },
      ],
    });
    const client = new InsightsHttpClient({
      baseUrl: 'http://insights/',
      serviceToken: () => 'svc',
      log: silent,
      timeoutMs: 1000,
      fetchFn,
    });
    expect(await client.retention('c1')).toEqual({ activeClients: 80, lapsedClients: 20, lapsedRate: 0.2 });
    expect((await client.weeklyFindings('c1'))?.[0]?.metric).toBe('no_shows');
    expect(fetchFn.mock.calls[0]?.[0]).toBe('http://insights/api/insights/clinics/c1/retention');
    expect(fetchFn.mock.calls[0]?.[1]?.headers).toEqual({ authorization: 'Bearer svc' });
  });

  it('returns null on errors, odd bodies and network failures', async () => {
    expect(
      await new InsightsHttpClient({
        baseUrl: 'http://i',
        serviceToken: () => 't',
        log: silent,
        timeoutMs: 1000,
        fetchFn: respond(503, {}),
      }).retention('c'),
    ).toBeNull();
    expect(
      await new InsightsHttpClient({
        baseUrl: 'http://i',
        serviceToken: () => 't',
        log: silent,
        timeoutMs: 1000,
        fetchFn: respond(200, { x: 1 }),
      }).weeklyFindings('c'),
    ).toBeNull();
    const failing = vi.fn<typeof fetch>(async () => {
      throw new Error('down');
    });
    expect(
      await new InsightsHttpClient({
        baseUrl: 'http://i',
        serviceToken: () => 't',
        log: silent,
        timeoutMs: 1000,
        fetchFn: failing,
      }).retention('c'),
    ).toBeNull();
    const thrown = vi.fn<typeof fetch>(async () => {
      throw new TypeError('odd');
    });
    expect(
      await new InsightsHttpClient({
        baseUrl: 'http://i',
        serviceToken: () => 't',
        log: silent,
        timeoutMs: 1000,
        fetchFn: thrown,
      }).retention('c'),
    ).toBeNull();
    expect(await NO_CLINIC_INSIGHTS.retention('c')).toBeNull();
    expect(await NO_CLINIC_INSIGHTS.weeklyFindings('c')).toBeNull();
  });

  it('reads the revenue summary from billing for one clinic and period', async () => {
    const fetchFn = respond(200, {
      totals: [{ currency: 'EUR', issuedCents: '120000', paidCents: 90000, outstandingCents: 30000 }],
      countsByStatus: { draft: 3, issued: 10, paid: 40, void: 0 },
    });
    const client = new BillingHttpClient({
      baseUrl: 'http://billing',
      serviceToken: () => 'svc',
      log: silent,
      timeoutMs: 1000,
      fetchFn,
    });
    expect(await client.summary('c1', '2026-10-01', '2026-10-30')).toEqual({
      currency: 'EUR',
      issuedCents: 120000,
      outstandingCents: 30000,
      drafts: 3,
    });
    expect(String(fetchFn.mock.calls[0]?.[0])).toBe(
      'http://billing/api/billing/summary?clinicId=c1&from=2026-10-01&to=2026-10-30',
    );
    const empty = new BillingHttpClient({
      baseUrl: 'http://b',
      serviceToken: () => 't',
      log: silent,
      timeoutMs: 1000,
      fetchFn: respond(200, { totals: [], countsByStatus: { draft: 0, issued: 0, paid: 0, void: 0 } }),
    });
    expect(await empty.summary('c', 'a', 'b')).toEqual({
      currency: null,
      issuedCents: 0,
      outstandingCents: 0,
      drafts: 0,
    });
    expect(await NO_INVOICES.summary('c', 'a', 'b')).toBeNull();
  });
});
