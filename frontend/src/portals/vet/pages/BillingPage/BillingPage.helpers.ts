import type { InvoiceSummaryResponse } from '../../../../api/generated';
import { vetPath } from '../../../../app/paths';

export function isoMonthsAgo(months: number): string {
  const firstOfMonth = new Date();
  firstOfMonth.setUTCDate(1);
  firstOfMonth.setUTCMonth(firstOfMonth.getUTCMonth() - months);
  return firstOfMonth.toISOString().slice(0, 10);
}

export function invoiceHref(invoice: InvoiceSummaryResponse): string {
  return vetPath.patient(invoice.petId, 'invoices', invoice.id);
}
