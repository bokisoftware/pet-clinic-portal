import { formatCents, type InvoiceStatus } from '../../../api/billing'
import type { Tone } from '../../../lib/status'

const INVOICE_TONE: Record<InvoiceStatus, Tone> = {
  draft: 'neutral',
  issued: 'warning',
  paid: 'success',
  void: 'neutral',
}

const INVOICE_LABEL: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  issued: 'Due',
  paid: 'Paid',
  void: 'Void',
}

export function invoiceTone(status: InvoiceStatus): Tone {
  return INVOICE_TONE[status]
}

export function invoiceLabel(status: InvoiceStatus): string {
  return INVOICE_LABEL[status]
}

export function money(cents: number | string, currency: string): string {
  return formatCents(Number(cents), currency)
}

export const INVOICE_STATUSES: readonly InvoiceStatus[] = ['issued', 'paid', 'void']
