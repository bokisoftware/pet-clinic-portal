import { cleanup, screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { handlePayInvoice } from '../../../../api/generated/msw.gen';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { issuedInvoice, ownerData, ownerHandlers } from '../../../../test-utils/owner-fixtures';
import type { OwnerData } from '../../../../test-utils/owner-fixtures.types';
import { problem } from '../../../../test-utils/problems';
import { renderRoute } from '../../../../test-utils/router';
import { PayInvoicePage } from './PayInvoicePage';
import { cardLabel } from './PayInvoicePage.helpers';

vi.mock('./PayInvoicePage.constants', () => ({ MIN_PROCESSING_MS: 800 }));

const renderPay = () =>
  renderRoute(<PayInvoicePage />, {
    path: '/portal/:clinicSlug/invoices/:invoiceId/pay',
    route: `/portal/north-paws/invoices/${toShortId(issuedInvoice.id)}/pay`,
  });

describe('owner PayInvoicePage', () => {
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
        const paid = { ...issuedInvoice, status: 'paid' as const, paidAt: '2026-06-15T09:00:00.000Z' };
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

  it('shows what is being paid, checks the card, shows progress and ends on a receipt', async () => {
    const { user } = renderPay();
    expect(await screen.findByTestId('pay-amount')).toHaveTextContent('85.00');
    expect(screen.getAllByTestId('summary-line')).toHaveLength(2);
    await user.click(screen.getByTestId('confirm-pay-button'));
    expect((await screen.findAllByText('Required')).length).toBeGreaterThan(1);
    await user.type(screen.getByTestId('card-number-input'), '4242424242424241');
    await user.click(screen.getByTestId('confirm-pay-button'));
    expect(await screen.findByText('Check the card number')).toBeInTheDocument();
    await user.click(screen.getByTestId('use-test-card-button'));
    expect(screen.getByTestId('card-number-input')).toHaveValue('4242 4242 4242 4242');
    await user.click(screen.getByTestId('confirm-pay-button'));
    await waitFor(() =>
      expect(screen.getByTestId('confirm-pay-button')).toHaveTextContent('Processing payment'),
    );
    expect(screen.getByTestId('confirm-pay-button')).toBeDisabled();
    const done = await screen.findByTestId('payment-done');
    expect(done).toHaveTextContent('Payment received');
    expect(done).toHaveTextContent('Visa ending 4242');
    expect(screen.getByTestId('paid-amount')).toHaveTextContent('85.00');
    expect(payBodies).toEqual([{ method: 'card' }]);
    expect(screen.getByTestId('back-to-invoice-button')).toHaveAttribute(
      'href',
      `/portal/north-paws/invoices/${toShortId(issuedInvoice.id)}`,
    );
  });

  it('keeps the form with the reason when the payment fails', async () => {
    server.use(handlePayInvoice(() => problem(402, 'Card declined')));
    const { user } = renderPay();
    await user.click(await screen.findByTestId('use-test-card-button'));
    await user.click(screen.getByTestId('confirm-pay-button'));
    expect(await screen.findByTestId('pay-error')).toHaveTextContent('Card declined');
    expect(screen.getByTestId('confirm-pay-button')).toBeEnabled();
    expect(screen.queryByTestId('payment-done')).not.toBeInTheDocument();
  });

  it('names the card on the receipt by brand and last four digits', () => {
    expect(cardLabel('4242 4242 4242 4242')).toBe('Visa ending 4242');
    expect(cardLabel('5555 5555 5555 4444')).toBe('Mastercard ending 4444');
  });
});
