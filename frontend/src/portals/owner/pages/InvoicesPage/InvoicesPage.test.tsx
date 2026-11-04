import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import { issuedInvoice, ownerData, ownerHandlers, pepperPet } from '../../../../test-utils/owner-fixtures';
import { renderRoute } from '../../../../test-utils/router';
import { InvoicesPage } from './InvoicesPage';
import { handleListInvoices } from '../../../../api/generated/billing/msw.gen';

const renderInvoices = (search = '') =>
  renderRoute(<InvoicesPage />, {
    path: '/portal/:clinicSlug/invoices',
    route: `/portal/north-paws/invoices${search}`,
  });

describe('owner InvoicesPage', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', ownerUser);
    server.use(...ownerHandlers(ownerData()));
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.unstubAllGlobals();
  });

  it('lists invoices newest first with status and total, linking to the detail', async () => {
    const { user } = renderInvoices();
    const rows = await screen.findAllByTestId('invoice-item');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('NP-2026-0042');
    expect(rows[0]).toHaveTextContent('Due');
    expect(rows[1]).toHaveTextContent('Paid');
    await user.click(rows[0]!.querySelector('td')!);
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        `/portal/north-paws/invoices/${toShortId(issuedInvoice.id)}`,
      ),
    );
  });

  it('filters by pet and status from the link', async () => {
    renderInvoices(`?pet=${toShortId(pepperPet.id)}`);
    await waitFor(() => expect(screen.getAllByTestId('invoice-item')).toHaveLength(1));
    expect(screen.getByTestId('invoice-item')).toHaveTextContent('Pepper');
    expect(screen.getByRole('combobox', { name: 'Status' })).toBeInTheDocument();
  });

  it('searches by invoice number', async () => {
    const { user } = renderInvoices();
    await screen.findAllByTestId('invoice-item');
    await user.type(screen.getByTestId('invoices-search'), '0017');
    await waitFor(() => expect(screen.getAllByTestId('invoice-item')).toHaveLength(1));
    expect(screen.getByTestId('invoice-item')).toHaveTextContent('NP-2026-0017');
  });

  it('shows invoice cards on a phone', async () => {
    setPhone(true);
    renderInvoices('?status=issued');
    const cards = await screen.findAllByTestId('invoice-item');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveTextContent('Max ·');
  });

  it('offers a retry when invoices fail to load', async () => {
    server.use(
      handleListInvoices(() => HttpResponse.json({ title: 'Unavailable', status: 503 }, { status: 503 })),
    );
    renderInvoices();
    expect(await screen.findByText('Invoices could not be loaded.')).toBeInTheDocument();
  });
});
