import { describe, expect, it } from 'vitest';
import { invoiceStatusLabel, invoiceStatusTone } from './invoices';
import { formatCents } from '../../../api/billing';

describe('vet invoice helpers', () => {
  it('labels and colours every invoice status', () => {
    expect(invoiceStatusLabel('draft')).toBe('Draft');
    expect(invoiceStatusLabel('issued')).toBe('Issued');
    expect(invoiceStatusLabel('paid')).toBe('Paid');
    expect(invoiceStatusLabel('void')).toBe('Void');
    expect(invoiceStatusTone('issued')).toBe('warning');
    expect(invoiceStatusTone('paid')).toBe('success');
    expect(invoiceStatusTone('draft')).toBe('neutral');
  });

  it('formats string cents as money', () => {
    expect(formatCents('1999', 'USD')).toBe('$19.99');
  });
});
