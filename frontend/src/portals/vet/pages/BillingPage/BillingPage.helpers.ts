import type { InvoiceStatus, InvoiceSummaryResponse } from '../../../../api/generated';
import type { Tone } from '../../../../lib/status.types';
import { toShortId } from '../../../../lib/ids';
import { STATUSES } from './BillingPage.constants';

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
  return `/clinic/patients/${toShortId(invoice.petId)}?tab=invoices&invoice=${invoice.id}`;
}
