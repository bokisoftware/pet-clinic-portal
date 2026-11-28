import type { InvoiceSummaryResponse } from '../../../../api/generated';
import { vetPath } from '../../../../app/paths';

export function invoiceHref(invoice: InvoiceSummaryResponse): string {
  return vetPath.patient(invoice.petId, 'invoices', invoice.id);
}
