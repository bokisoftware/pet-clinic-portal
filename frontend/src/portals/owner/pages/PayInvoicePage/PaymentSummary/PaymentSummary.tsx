import './PaymentSummary.css';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { formatCalendarDate, formatCents } from '../../../../../utils/format';
import type { InvoiceDetailResponse } from '../../../../../api/generated';

export type Props = { invoice: InvoiceDetailResponse };

export function PaymentSummary({ invoice }: Props) {
  return (
    <Paper variant="outlined" component="aside" className="payment-summary" data-testid="payment-summary">
      <div>
        <Typography variant="h6" component="h2">
          {invoice.clinicName ?? 'Invoice'}
        </Typography>
        <Typography variant="body2" className="about">
          {invoice.number} · {invoice.petName}, visit {formatCalendarDate(invoice.serviceDate)}
        </Typography>
      </div>
      <ul className="lines">
        {invoice.lines.map((line) => (
          <li key={line.id} className="line" data-testid="summary-line">
            <Typography variant="body2" component="span" className="what">
              {line.description}
              {line.quantity > 1 ? ` × ${line.quantity}` : ''}
            </Typography>
            <Typography variant="body2" component="span">
              {formatCents(line.totalCents, invoice.currency)}
            </Typography>
          </li>
        ))}
      </ul>
      <div className="total">
        <Typography component="span">Total</Typography>
        <Typography component="span" data-testid="pay-amount">
          {formatCents(invoice.totalCents, invoice.currency)}
        </Typography>
      </div>
    </Paper>
  );
}
