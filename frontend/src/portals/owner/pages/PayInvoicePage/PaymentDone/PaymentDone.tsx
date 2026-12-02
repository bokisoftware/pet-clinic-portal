import './PaymentDone.css';
import DoneIcon from '@mui/icons-material/CheckCircleOutline';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { getInvoicePdfOptions } from '../../../../../api/generated/@tanstack/react-query.gen';
import { PdfButton } from '../../../../../components/files/PdfButton';
import { formatDateTime } from '../../../../../utils/format';
import type { InvoiceDetailResponse } from '../../../../../api/generated';
import type { Receipt } from '../PayInvoicePage';

export type Props = { invoice: InvoiceDetailResponse; amount: string; receipt: Receipt; back: string };

export function PaymentDone({ invoice, amount, receipt, back }: Props) {
  return (
    <Paper variant="outlined" className="payment-done" role="status" data-testid="payment-done">
      <DoneIcon className="mark" />
      <Typography variant="h5" component="h1">
        Payment received
      </Typography>
      <Typography variant="body2">
        {invoice.clinicName ?? 'The clinic'} has your payment for {invoice.petName}&apos;s visit.
      </Typography>
      <dl className="facts">
        <dt>Amount</dt>
        <dd data-testid="paid-amount">{amount}</dd>
        <dt>Invoice</dt>
        <dd>{invoice.number}</dd>
        <dt>Paid with</dt>
        <dd>{receipt.card}</dd>
        <dt>When</dt>
        <dd>{formatDateTime(receipt.paidAt)}</dd>
      </dl>
      <div className="actions">
        <PdfButton
          label="Receipt"
          title={`Invoice ${invoice.number}`}
          filename={`invoice-${invoice.number}.pdf`}
          pdf={getInvoicePdfOptions({ path: { invoice_id: invoice.id } })}
          testId="receipt-pdf-button"
        />
        <Button variant="contained" component={RouterLink} to={back} data-testid="back-to-invoice-button">
          Back to the invoice
        </Button>
      </div>
    </Paper>
  );
}
