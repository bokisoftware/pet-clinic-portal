import { InvoiceStatus } from '../api/generated';
import type { InvoiceReader } from './invoices.types';
import type { StatusDotProps, Tone } from './status.types';

const INVOICE_TONE: Record<InvoiceStatus, Tone> = {
  draft: 'neutral',
  issued: 'warning',
  paid: 'success',
  void: 'neutral',
};

const STAFF_LABEL: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  issued: 'Issued',
  paid: 'Paid',
  void: 'Void',
};

const OWNER_LABEL: Record<InvoiceStatus, string> = { ...STAFF_LABEL, issued: 'Due' };

export const ALL_INVOICE_STATUSES = Object.values(InvoiceStatus);

export const OWNER_INVOICE_STATUSES = ALL_INVOICE_STATUSES.filter((status) => status !== 'draft');

export function invoiceTone(status: InvoiceStatus): Tone {
  return INVOICE_TONE[status];
}

export function invoiceLabel(status: InvoiceStatus, reader: InvoiceReader): string {
  return (reader === 'owner' ? OWNER_LABEL : STAFF_LABEL)[status];
}

export function invoiceStatus(status: InvoiceStatus, reader: InvoiceReader): StatusDotProps {
  return { label: invoiceLabel(status, reader), tone: invoiceTone(status) };
}
