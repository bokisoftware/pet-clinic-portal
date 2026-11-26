import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { issuedInvoice, ownerData, ownerHandlers, paidInvoice } from '../../../../test-utils/owner-fixtures';
import type { OwnerData } from '../../../../test-utils/owner-fixtures.types';
import { renderRoute } from '../../../../test-utils/router';
import { InvoiceDetailPage } from './InvoiceDetailPage';
import { handlePayInvoice } from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

const renderInvoice = (id: string) =>
  renderRoute(<InvoiceDetailPage />, {
    path: '/portal/:clinicSlug/invoices/:invoiceId',
    route: `/portal/north-paws/invoices/${toShortId(id)}`,
  });

describe('owner InvoiceDetailPage', () => {
  let data: OwnerData;
  let payBodies: unknown[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    setSession('tok', ownerUser);
    data = ownerData();
    payBodies = [];
    server.use(
      handlePayInvoice(async ({ request, params }) => {
        payBodies.push(await request.json());
        const paid = {
          ...issuedInvoice,
          status: 'paid' as const,
          paidAt: '2026-06-15T09:00:00.000Z',
          payment: {
            id: 'cccccccc-cccc-4ccc-8ccc-ccccccccccc9',
            method: 'card',
            reference: 'pay_999',
            amountCents: 8500,
            currency: 'EUR',
            paidAt: '2026-06-15T09:00:00.000Z',
          },
        };
        data.invoices = data.invoices.map((invoice) => (invoice.id === params['id'] ? paid : invoice));
        return HttpResponse.json(paid);
      }),
      ...ownerHandlers(data),
    );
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

  it('pays an issued invoice through the card form and shows it as paid', async () => {
    const { user } = renderInvoice(issuedInvoice.id);
    await user.click(await screen.findByTestId('pay-invoice-button'));
    const dialog = await screen.findByTestId('pay-dialog');
    expect(within(dialog).getByTestId('pay-amount')).toHaveTextContent('85.00');
    await user.click(within(dialog).getByTestId('confirm-pay-button'));
    expect((await within(dialog).findAllByText('Required')).length).toBeGreaterThan(1);
    await user.type(within(dialog).getByTestId('card-number-input'), '4242424242424241');
    await user.click(within(dialog).getByTestId('confirm-pay-button'));
    expect(await within(dialog).findByText('Check the card number')).toBeInTheDocument();
    await user.clear(within(dialog).getByTestId('card-number-input'));
    await user.type(await screen.findByTestId('card-number-input'), '4242424242424242');
    await user.type(screen.getByTestId('card-expiry-input'), '1234');
    await user.type(screen.getByTestId('card-cvc-input'), '123');
    await user.type(screen.getByTestId('card-name-input'), 'Mia Walker');
    expect(within(dialog).getByTestId('card-number-input')).toHaveValue('4242 4242 4242 4242');
    expect(within(dialog).getByTestId('card-expiry-input')).toHaveValue('12/34');
    await user.click(within(dialog).getByTestId('confirm-pay-button'));
    await waitFor(() => expect(screen.getByTestId('invoice-status')).toHaveTextContent('Paid'));
    expect(payBodies).toEqual([{ method: 'card' }]);
    expect(screen.queryByTestId('pay-invoice-button')).not.toBeInTheDocument();
    expect(screen.getByText('card')).toBeInTheDocument();
  });

  it('keeps the dialog open with the problem detail when the payment fails', async () => {
    server.use(handlePayInvoice(() => problem(402, 'Card declined')));
    const { user } = renderInvoice(issuedInvoice.id);
    await user.click(await screen.findByTestId('pay-invoice-button'));
    await user.type(await screen.findByTestId('card-number-input'), '4242424242424242');
    await user.type(screen.getByTestId('card-expiry-input'), '1234');
    await user.type(screen.getByTestId('card-cvc-input'), '123');
    await user.type(screen.getByTestId('card-name-input'), 'Mia Walker');
    await user.click(await screen.findByTestId('confirm-pay-button'));
    expect(await screen.findByTestId('pay-error')).toHaveTextContent('Card declined');
    await user.click(screen.getByTestId('cancel-button'));
    await waitFor(() => expect(screen.queryByTestId('pay-dialog')).not.toBeInTheDocument());
    await user.click(screen.getByTestId('pay-invoice-button'));
    expect(screen.queryByTestId('pay-error')).not.toBeInTheDocument();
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
