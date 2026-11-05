import type { InvoiceSummaryResponse } from '../../../../../api/generated';

export function dateOf(invoice: InvoiceSummaryResponse): string {
  return invoice.issuedAt ?? invoice.createdAt;
}
