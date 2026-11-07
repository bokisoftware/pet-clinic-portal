import { describe, expect, it } from 'vitest';
import { invoiceLabel, invoiceStatus, invoiceTone, OWNER_INVOICE_STATUSES } from './invoices';

describe('invoice statuses', () => {
  it('tells owners an issued invoice is due and staff that it is issued, in the same tone', () => {
    expect(invoiceLabel('issued', 'owner')).toBe('Due');
    expect(invoiceLabel('issued', 'staff')).toBe('Issued');
    expect(invoiceTone('issued')).toBe('warning');
    expect(invoiceLabel('paid', 'owner')).toBe('Paid');
    expect(invoiceTone('paid')).toBe('success');
    expect(invoiceLabel('void', 'staff')).toBe('Void');
    expect(invoiceTone('void')).toBe('neutral');
    expect(invoiceLabel('draft', 'staff')).toBe('Draft');
  });

  it('gives a status dot its label and tone', () => {
    expect(invoiceStatus('void', 'owner')).toEqual({ label: 'Void', tone: 'neutral' });
  });

  it('never shows owners a draft', () => {
    expect(OWNER_INVOICE_STATUSES).toEqual(['issued', 'paid', 'void']);
  });
});
