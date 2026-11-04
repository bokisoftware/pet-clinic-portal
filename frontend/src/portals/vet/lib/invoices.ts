import type { InvoiceStatus } from '../../../api/generated/billing';
import type { Tone } from '../../../lib/status.types';

const INVOICE_TONE: Record<InvoiceStatus, Tone> = {
  draft: 'neutral',
  issued: 'warning',
  paid: 'success',
  void: 'neutral',
};

const INVOICE_LABEL: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  issued: 'Issued',
  paid: 'Paid',
  void: 'Void',
};

export function invoiceStatusTone(status: InvoiceStatus): Tone {
  return INVOICE_TONE[status];
}

export function invoiceStatusLabel(status: InvoiceStatus): string {
  return INVOICE_LABEL[status];
}

export const BILLING_PAGE_SIZE = 50;
