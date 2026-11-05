import type { InvoiceStatus, InvoiceSummaryResponse } from '../../../../api/generated';
import type { Tone } from '../../../../lib/status.types';
import { STATUSES } from './BillingPage.constants';
import { vetPath } from '../../../../app/paths';

export function invoiceTone(status: InvoiceStatus): Tone {
  return STATUSES.find((s) => s.value === status)?.tone ?? 'neutral';
}

export function isoMonthsAgo(months: number): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}

export function invoiceHref(invoice: InvoiceSummaryResponse): string {
  return vetPath.patient(invoice.petId, 'invoices', invoice.id);
}
