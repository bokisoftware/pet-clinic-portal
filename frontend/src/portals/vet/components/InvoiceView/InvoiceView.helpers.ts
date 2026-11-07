import type { InvoiceDetailResponse } from '../../../../api/generated';
import { formatCalendarDate, formatDate } from '../../../../lib/format';
import type { DateFact } from './InvoiceView.types';

export function invoiceDates(invoice: InvoiceDetailResponse): DateFact[] {
  const dates: DateFact[] = [{ label: 'Service date', value: formatCalendarDate(invoice.serviceDate) }];
  if (invoice.issuedAt) dates.push({ label: 'Issued', value: formatDate(invoice.issuedAt) });
  if (invoice.paidAt) dates.push({ label: 'Paid', value: formatDate(invoice.paidAt) });
  if (invoice.voidedAt) dates.push({ label: 'Voided', value: formatDate(invoice.voidedAt) });
  if (invoice.payment) dates.push({ label: 'Payment', value: invoice.payment.method });
  return dates;
}
