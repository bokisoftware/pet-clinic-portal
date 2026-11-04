import { InvoiceStatus } from '../../../api/generated/billing';
import type { Tone } from '../../../lib/status.types';

const INVOICE_TONE: Record<InvoiceStatus, Tone> = {
  draft: 'neutral',
  issued: 'warning',
  paid: 'success',
  void: 'neutral',
};

const INVOICE_LABEL: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  issued: 'Due',
  paid: 'Paid',
  void: 'Void',
};

export function invoiceTone(status: InvoiceStatus): Tone {
  return INVOICE_TONE[status];
}

export function invoiceLabel(status: InvoiceStatus): string {
  return INVOICE_LABEL[status];
}

export const INVOICE_STATUSES = Object.values(InvoiceStatus).filter((status) => status !== 'draft');

export const OWNER_PAGE_SIZE = 100;
