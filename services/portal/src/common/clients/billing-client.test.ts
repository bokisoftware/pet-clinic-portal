import { describe, expect, it, vi } from 'vitest';
import { BillingHttpClient, formatAmount, toInvoiceFacts } from './billing-client.js';

const page = {
  items: [
    {
      number: 'NP-2026-000001',
      status: 'issued',
      totalCents: 6000,
      currency: 'EUR',
      issuedAt: '2026-10-20T10:00:00Z',
      paidAt: null,
      createdAt: '2026-10-19T10:00:00Z',
    },
    {
      number: 'NP-2026-000002',
      status: 'draft',
      totalCents: '4500',
      currency: 'EUR',
      issuedAt: null,
      paidAt: null,
      createdAt: '2026-10-29T10:00:00Z',
    },
    {
      number: 'NP-2026-000003',
      status: 'paid',
      totalCents: '2500',
      currency: 'USD',
      issuedAt: '2026-09-01T10:00:00Z',
      paidAt: '2026-09-05T10:00:00Z',
      createdAt: '2026-09-01T10:00:00Z',
    },
  ],
};

const silent = { warn: vi.fn() };

function respond(status: number, body: unknown) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

describe('billing client', () => {
  it('keeps what an owner can see and formats the amounts', () => {
    expect(toInvoiceFacts(page)).toEqual([
      {
        number: 'NP-2026-000001',
        status: 'issued',
        total: '€60.00',
        issuedAt: '2026-10-20T10:00:00Z',
        paidAt: null,
      },
      {
        number: 'NP-2026-000003',
        status: 'paid',
        total: '$25.00',
        issuedAt: '2026-09-01T10:00:00Z',
        paidAt: '2026-09-05T10:00:00Z',
      },
    ]);
    expect(formatAmount(1234, 'EUR')).toBe('€12.34');
    expect(formatAmount(4500, 'USD')).toBe('$45.00');
    expect(formatAmount(0, 'EUR')).toBe('€0.00');
  });

  it('asks billing with a service token for the pet and never throws', async () => {
    const fetchFn = respond(200, page);
    const client = new BillingHttpClient({
      baseUrl: 'http://billing:8080/',
      serviceToken: () => 'service-token',
      log: silent,
      timeoutMs: 1000,
      fetchFn,
    });
    expect(await client.recentForPet('pet-1')).toHaveLength(2);
    const [url, init] = vi.mocked(fetchFn).mock.calls[0] ?? [];
    expect(String(url)).toBe('http://billing:8080/api/billing/invoices?petId=pet-1&pageSize=10');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer service-token');

    expect(
      await new BillingHttpClient({
        baseUrl: 'http://b',
        serviceToken: () => 't',
        log: silent,
        timeoutMs: 1000,
        fetchFn: respond(503, {}),
      }).recentForPet('p'),
    ).toEqual([]);
    expect(
      await new BillingHttpClient({
        baseUrl: 'http://b',
        serviceToken: () => 't',
        log: silent,
        timeoutMs: 1000,
        fetchFn: respond(200, { odd: true }),
      }).recentForPet('p'),
    ).toEqual([]);
    const failing = vi.fn<typeof fetch>(async () => {
      throw new Error('connection refused');
    });
    expect(
      await new BillingHttpClient({
        baseUrl: 'http://b',
        serviceToken: () => 't',
        log: silent,
        timeoutMs: 1000,
        fetchFn: failing,
      }).recentForPet('p'),
    ).toEqual([]);
    expect(silent.warn).toHaveBeenCalledTimes(3);
  });
});
