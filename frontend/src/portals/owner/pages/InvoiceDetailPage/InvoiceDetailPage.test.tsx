import { cleanup, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { issuedInvoice, ownerData, ownerHandlers, paidInvoice } from '../../../../test-utils/owner-fixtures';
import type { OwnerData } from '../../../../test-utils/owner-fixtures.types';
import { renderRoute } from '../../../../test-utils/router';
import { InvoiceDetailPage } from './InvoiceDetailPage';

const renderInvoice = (id: string) =>
  renderRoute(<InvoiceDetailPage />, {
    path: '/portal/:clinicSlug/invoices/:invoiceId',
    route: `/portal/north-paws/invoices/${toShortId(id)}`,
  });

describe('owner InvoiceDetailPage', () => {
  let data: OwnerData;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', ownerUser);
    data = ownerData();
    server.use(...ownerHandlers(data));
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('shows the lines, the total and the due status', async () => {
    renderInvoice(issuedInvoice.id);
    expect(await screen.findByText('NP-2026-0042')).toBeInTheDocument();
    expect(screen.getByTestId('invoice-status')).toHaveTextContent('Due');
    const lines = screen.getAllByTestId('invoice-line');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toHaveTextContent('Chlorhexidine gel');
    expect(lines[1]).toHaveTextContent('3');
    expect(screen.getByTestId('invoice-total')).toHaveTextContent('85.00');
    expect(screen.getByTestId('back-to-invoices-link')).toHaveAttribute(
      'href',
      '/portal/north-paws/invoices',
    );
  });

  it('sends an issued invoice to the payment page', async () => {
    renderInvoice(issuedInvoice.id);
    expect(await screen.findByTestId('pay-invoice-button')).toHaveAttribute(
      'href',
      `/portal/north-paws/invoices/${toShortId(issuedInvoice.id)}/pay`,
    );
  });

  it('shows payment facts and no pay button for a paid invoice', async () => {
    renderInvoice(paidInvoice.id);
    expect(await screen.findByTestId('invoice-status')).toHaveTextContent('Paid');
    expect(screen.queryByTestId('pay-invoice-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('invoice-total')).toHaveTextContent('30.00');
  });

  it('offers a retry when the invoice cannot be loaded', async () => {
    renderInvoice('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa9');
    expect(await screen.findByText('This invoice could not be loaded.')).toBeInTheDocument();
    expect(screen.getByTestId('retry-button')).toBeInTheDocument();
  });
});
