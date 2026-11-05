import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InvoiceSummaryResponse, RevenueSummary } from '../../../../api/generated';
import { clearSession, setSession } from '../../../../auth/store';
import { vetUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { invoiceSummary } from '../../../../test-utils/vet-fixtures';
import { BillingPage } from './BillingPage';
import { invoiceTone } from './BillingPage.helpers';
import { handleGetRevenueSummary, handleListInvoices } from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

const summary: RevenueSummary = {
  from: '2026-01-01',
  to: '2026-06-17',
  totals: [{ currency: 'EUR', issuedCents: 120000, paidCents: 95000, outstandingCents: 25000 }],
  countsByStatus: { draft: 3, issued: 4, paid: 20, void: 1 },
  months: [
    { month: '2026-05', currency: 'EUR', issuedCents: 60000, paidCents: 50000, issuedCount: 12 },
    { month: '2026-06', currency: 'EUR', issuedCents: 60000, paidCents: 45000, issuedCount: 11 },
    { month: '2026-06', currency: 'USD', issuedCents: 1000, paidCents: 0, issuedCount: 1 },
  ],
};

function many(count: number): InvoiceSummaryResponse[] {
  return Array.from({ length: count }, (_, i) =>
    invoiceSummary(`b1000000-0000-4000-8000-${String(i).padStart(12, '0')}`, {
      number: `INV-2026-${String(i + 1).padStart(4, '0')}`,
      status: i % 2 === 0 ? 'issued' : 'paid',
      issuedAt: '2026-06-10T10:00:00Z',
    }),
  );
}

describe('BillingPage', () => {
  let queries: URLSearchParams[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-17T06:00:00.000Z'));
    queries = [];
    setSession('tok', vetUser);
    server.use(
      handleGetRevenueSummary(({ request }) => {
        queries.push(new URL(request.url).searchParams);
        return HttpResponse.json(summary);
      }),
      handleListInvoices(({ request }) => {
        const query = new URL(request.url).searchParams;
        queries.push(query);
        const page = Number(query.get('page'));
        const items = query.get('status') === 'draft' ? [] : many(60).slice((page - 1) * 50, page * 50);
        return HttpResponse.json({
          items,
          total: query.get('status') === 'draft' ? 0 : 60,
          page,
          pageSize: 50,
        });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('shows outstanding totals for six months and the first page of invoices linked to the patient', async () => {
    renderRoute(<BillingPage />, { path: '/clinic/billing' });
    expect(await screen.findByTestId('outstanding-total')).toHaveTextContent('250.00');
    expect(screen.getByText(/Issued .*1,200\.00 · Paid .*950\.00/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Issued and paid revenue per month' }).children).toHaveLength(2);
    const summaryQuery = queries.find((q) => q.has('from'));
    expect(summaryQuery?.get('from')).toBe('2026-01-01');
    expect(summaryQuery?.get('to')).toBe('2026-06-17');
    const rows = await screen.findAllByTestId('invoice-row');
    expect(rows).toHaveLength(50);
    expect(within(rows[0]!).getByRole('link', { name: 'INV-2026-0001' }).getAttribute('href')).toMatch(
      /^\/clinic\/patients\/[1-9A-Za-z]+\?tab=invoices&invoice=b1000000-0000-4000-8000-000000000000$/,
    );
  });

  it('pages through invoices with the page kept in the URL', async () => {
    const { user, router } = renderRoute(<BillingPage />, { path: '/clinic/billing' });
    await screen.findAllByTestId('invoice-row');
    await user.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(router.state.location.search).toBe('?page=2');
    await waitFor(() => expect(screen.getAllByTestId('invoice-row')).toHaveLength(10));
    await user.click(screen.getByRole('button', { name: 'Go to previous page' }));
    expect(router.state.location.search).toBe('');
  });

  it('jumps to drafts from the outstanding panel and filters by status', async () => {
    const { user, router } = renderRoute(<BillingPage />, {
      path: '/clinic/billing',
      route: '/clinic/billing?page=2',
    });
    await user.click(await screen.findByRole('button', { name: '3 drafts to issue' }));
    expect(router.state.location.search).toBe('?status=draft');
    expect(await screen.findByText('No invoices')).toBeInTheDocument();
    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'All invoices' }));
    expect(router.state.location.search).toBe('');
    expect(await screen.findAllByTestId('invoice-row')).toHaveLength(50);
  });

  it('offers a retry when invoices fail to load', async () => {
    server.use(handleListInvoices(() => problem(503, 'Down')));
    renderRoute(<BillingPage />, { path: '/clinic/billing' });
    expect(await screen.findByText('Invoices could not be loaded.')).toBeInTheDocument();
  });

  it('maps invoice statuses to tones', () => {
    expect(invoiceTone('paid')).toBe('success');
    expect(invoiceTone('issued')).toBe('warning');
    expect(invoiceTone('void')).toBe('neutral');
  });
});
