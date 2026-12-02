import { useAuth } from '../../../../auth/useAuth';
import './InvoiceView.css';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { errorMessage } from '../../../../api/problems';
import { ConfirmDialog } from '../../../../components/ui/ConfirmDialog';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { invoiceLabel, invoiceTone } from '../../../../utils/invoices';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  addInvoiceLineMutation,
  getPriceListOptions,
  issueInvoiceMutation,
  removeInvoiceLineMutation,
  voidInvoiceMutation,
} from '../../../../api/generated/@tanstack/react-query.gen';
import { AddLineForm } from './AddLineForm';
import { InvoiceLines } from './InvoiceLines';
import type { InvoiceDetailResponse } from '../../../../api/generated';
import { formatCalendarDate, formatDate } from '../../../../utils/format';

function invoiceDates(invoice: InvoiceDetailResponse): DateFact[] {
  const dates: DateFact[] = [{ label: 'Service date', value: formatCalendarDate(invoice.serviceDate) }];
  if (invoice.issuedAt) dates.push({ label: 'Issued', value: formatDate(invoice.issuedAt) });
  if (invoice.paidAt) dates.push({ label: 'Paid', value: formatDate(invoice.paidAt) });
  if (invoice.voidedAt) dates.push({ label: 'Voided', value: formatDate(invoice.voidedAt) });
  if (invoice.payment) dates.push({ label: 'Payment', value: invoice.payment.method });
  return dates;
}

export type Props = { invoice: InvoiceDetailResponse; showNumber?: boolean };

export type DateFact = { label: string; value: string };

export type NewLine = { code: string; quantity: number };

export function InvoiceView({ invoice, showNumber = true }: Props) {
  const isDraft = invoice.status === 'draft';
  const { user } = useAuth();
  const canVoid = (invoice.status === 'draft' || invoice.status === 'issued') && user?.isManager === true;
  const prices = useQuery({ ...getPriceListOptions(), enabled: isDraft });
  const addLine = useMutation(addInvoiceLineMutation());
  const removeLine = useMutation(removeInvoiceLineMutation());
  const issue = useMutation(issueInvoiceMutation());
  const voidInvoice = useMutation(voidInvoiceMutation());
  const [voiding, setVoiding] = useState(false);
  const busy = addLine.isPending || removeLine.isPending || issue.isPending || voidInvoice.isPending;

  const edits = [
    { mutation: addLine, fallback: 'The line could not be added.' },
    { mutation: removeLine, fallback: 'The line could not be removed.' },
    { mutation: issue, fallback: 'The invoice could not be issued.' },
  ];
  const failed = edits.find((edit) => edit.mutation.isError);
  const resetEdits = () => edits.forEach((edit) => edit.mutation.reset());

  function add(line: NewLine, onAdded: () => void) {
    resetEdits();
    addLine.mutate(
      { path: { id: invoice.id }, body: { ...line, description: null, unitPriceCents: null } },
      { onSuccess: onAdded },
    );
  }

  function remove(lineId: string) {
    resetEdits();
    removeLine.mutate({ path: { id: invoice.id, lineId } });
  }

  function closeVoid() {
    setVoiding(false);
    voidInvoice.reset();
  }

  return (
    <Stack className="invoice-view" data-testid="invoice-view">
      <Stack direction="row" className="heading">
        {showNumber && (
          <Typography variant="h6" component="h2" data-testid="invoice-number">
            {invoice.number}
          </Typography>
        )}
        <StatusDot
          tone={invoiceTone(invoice.status)}
          label={invoiceLabel(invoice.status, 'vet')}
          testId="invoice-status"
        />
      </Stack>
      <Stack direction="row" component="dl" className="dates">
        {invoiceDates(invoice).map((fact) => (
          <Stack key={fact.label} className="date">
            <Typography component="dt" variant="caption" className="muted">
              {fact.label}
            </Typography>
            <Typography component="dd" variant="body2" className="value">
              {fact.value}
            </Typography>
          </Stack>
        ))}
      </Stack>

      <InvoiceLines invoice={invoice} busy={busy} onRemove={remove} />

      {isDraft && <AddLineForm prices={prices.data} currency={invoice.currency} busy={busy} onAdd={add} />}

      {failed && (
        <Alert severity="error" onClose={resetEdits} data-testid="invoice-error">
          {errorMessage(failed.mutation.error, failed.fallback)}
        </Alert>
      )}

      {canVoid && (
        <Stack direction="row" className="actions">
          <Button
            color="error"
            disabled={busy}
            onClick={() => setVoiding(true)}
            data-testid="void-invoice-button"
          >
            Void invoice
          </Button>
          {isDraft && (
            <Button
              variant="contained"
              disabled={busy || invoice.lines.length === 0}
              onClick={() => {
                resetEdits();
                issue.mutate({ path: { id: invoice.id } });
              }}
              data-testid="issue-invoice-button"
            >
              Issue invoice
            </Button>
          )}
        </Stack>
      )}

      <ConfirmDialog
        open={voiding}
        title={`Void ${invoice.number}?`}
        confirmLabel="Void invoice"
        busy={voidInvoice.isPending}
        error={voidInvoice.error}
        onConfirm={() => voidInvoice.mutate({ path: { id: invoice.id } }, { onSuccess: closeVoid })}
        onClose={closeVoid}
      />
    </Stack>
  );
}
