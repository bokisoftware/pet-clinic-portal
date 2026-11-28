import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { InvoiceDetailResponse } from '../../../../api/generated';
import { clearSession, setSession } from '../../../../auth/store';
import { vetUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { invoiceDetail, priceList } from '../../../../test-utils/vet-fixtures';
import { InvoiceView } from './InvoiceView';
import {
  handleAddInvoiceLine,
  handleGetPriceList,
  handleIssueInvoice,
  handleRemoveInvoiceLine,
  handleVoidInvoice,
} from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

const INVOICE_ID = 'e0000000-0000-4000-8000-000000000001';

describe('InvoiceView', () => {
  let added: unknown[];
  let removed: string[];
  let issued: number;
  let voided: number;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    added = [];
    removed = [];
    issued = 0;
    voided = 0;
    setSession('tok', { ...vetUser, isManager: true });
    server.use(
      handleGetPriceList(() => HttpResponse.json(priceList)),
      handleAddInvoiceLine(async ({ request }) => {
        added.push(await request.json());
        return HttpResponse.json(invoiceDetail(INVOICE_ID));
      }),
      handleRemoveInvoiceLine(({ params }) => {
        removed.push(String(params['lineId']));
        return HttpResponse.json(invoiceDetail(INVOICE_ID));
      }),
      handleIssueInvoice(() => {
        issued++;
        return HttpResponse.json(invoiceDetail(INVOICE_ID, { status: 'issued' }));
      }),
      handleVoidInvoice(() => {
        voided++;
        return HttpResponse.json(invoiceDetail(INVOICE_ID, { status: 'void' }));
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  function renderView(invoice: InvoiceDetailResponse, showNumber?: boolean) {
    return renderRoute(
      <InvoiceView invoice={invoice} {...(showNumber === undefined ? {} : { showNumber })} />,
    );
  }

  it('shows a draft with its lines, total, and add, remove, void and issue actions', async () => {
    renderView(invoiceDetail(INVOICE_ID));
    expect(screen.getByTestId('invoice-number')).toHaveTextContent('INV-2026-0001');
    expect(screen.getByTestId('invoice-status')).toHaveTextContent('Draft');
    expect(screen.getAllByTestId('invoice-line')).toHaveLength(2);
    expect(screen.getByTestId('invoice-total')).toHaveTextContent('55.00');
    expect(screen.getAllByTestId('remove-invoice-line-button')).toHaveLength(2);
    expect(screen.getByTestId('issue-invoice-button')).toBeEnabled();
    expect(screen.getByTestId('void-invoice-button')).toBeEnabled();
    expect(screen.getByTestId('add-invoice-line-button')).toBeDisabled();
    await waitFor(() => expect(screen.getByTestId('invoice-line-item-select')).toBeInTheDocument());
  });

  it('adds a price list line with the chosen quantity', async () => {
    const { user } = renderView(invoiceDetail(INVOICE_ID));
    const select = await screen.findByRole('combobox');
    await waitFor(() => expect(select).not.toHaveAttribute('aria-disabled', 'true'));
    await user.click(select);
    await user.click(await screen.findByRole('option', { name: /Vaccination/ }));
    const quantity = screen.getByTestId('invoice-line-quantity-input');
    await user.clear(quantity);
    await user.type(quantity, '0');
    expect(screen.getByTestId('add-invoice-line-button')).toBeDisabled();
    await user.clear(quantity);
    await user.type(quantity, '3');
    await user.click(screen.getByTestId('add-invoice-line-button'));
    await waitFor(() =>
      expect(added).toEqual([{ code: 'VAC', quantity: 3, description: null, unitPriceCents: null }]),
    );
    await waitFor(() => expect(screen.getByTestId('invoice-line-quantity-input')).toHaveValue(1));
  });

  it('removes a line and issues the invoice', async () => {
    const { user } = renderView(invoiceDetail(INVOICE_ID));
    await user.click(screen.getByRole('button', { name: 'Remove Vaccination' }));
    await waitFor(() => expect(removed).toEqual(['99999999-9999-4999-8999-999999999992']));
    await user.click(screen.getByTestId('issue-invoice-button'));
    await waitFor(() => expect(issued).toBe(1));
  });

  it('shows the server message when issuing fails and lets it be dismissed', async () => {
    server.use(handleIssueInvoice(() => problem(409, 'Invoice has no lines')));
    const { user } = renderView(invoiceDetail(INVOICE_ID));
    await user.click(screen.getByTestId('issue-invoice-button'));
    const error = await screen.findByTestId('invoice-error');
    expect(error).toHaveTextContent('Invoice has no lines');
    await user.click(within(error).getByRole('button'));
    await waitFor(() => expect(screen.queryByTestId('invoice-error')).not.toBeInTheDocument());
  });

  it('voids only after confirming', async () => {
    const { user } = renderView(
      invoiceDetail(INVOICE_ID, { status: 'issued', issuedAt: '2026-06-18T10:00:00Z' }),
    );
    expect(screen.queryByTestId('issue-invoice-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('add-invoice-line-button')).not.toBeInTheDocument();
    expect(screen.getByText('Issued', { selector: 'dt' })).toBeInTheDocument();
    await user.click(screen.getByTestId('void-invoice-button'));
    expect(await screen.findByText('Void INV-2026-0001?')).toBeInTheDocument();
    await user.click(screen.getByTestId('confirm-button'));
    await waitFor(() => expect(voided).toBe(1));
  });

  it('shows a paid invoice read-only with its payment and no number when asked', () => {
    renderView(
      invoiceDetail(INVOICE_ID, {
        status: 'paid',
        issuedAt: '2026-06-18T10:00:00Z',
        paidAt: '2026-06-19T10:00:00Z',
        payment: {
          id: 'f0000000-0000-4000-8000-000000000001',
          method: 'card',
          reference: 'PAY-1',
          amountCents: 5500,
          currency: 'EUR',
          paidAt: '2026-06-19T10:00:00Z',
        },
      }),
      false,
    );
    expect(screen.queryByTestId('invoice-number')).not.toBeInTheDocument();
    expect(screen.getByTestId('invoice-status')).toHaveTextContent('Paid');
    expect(screen.getByText('card')).toBeInTheDocument();
    expect(screen.queryByTestId('void-invoice-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('remove-invoice-line-button')).not.toBeInTheDocument();
  });

  it('shows a voided invoice with no lines', () => {
    renderView(
      invoiceDetail(INVOICE_ID, {
        status: 'void',
        voidedAt: '2026-06-20T10:00:00Z',
        lines: [],
        totalCents: 0,
      }),
    );
    expect(screen.getByText('No lines')).toBeInTheDocument();
    expect(screen.getByText('Voided')).toBeInTheDocument();
  });

  it('offers Void to the clinic manager only', async () => {
    setSession('tok', vetUser);
    renderView(invoiceDetail(INVOICE_ID));
    expect(await screen.findByTestId('issue-invoice-button')).toBeInTheDocument();
    expect(screen.queryByTestId('void-invoice-button')).not.toBeInTheDocument();
  });
});
