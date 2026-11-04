import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PetRecord } from '../../../api/generated/portal';
import { formatCents } from '../../../lib/format';
import { BOOKING_STEPS, durationFrom } from './booking';
import { formatDayMonth, formatWeekdayDate } from './dates';
import { formatCalendarDate, hourIn } from '../../../lib/format';
import { INVOICE_STATUSES, invoiceLabel, invoiceTone } from './invoices';
import { speciesLabel } from '../../../lib/pets';
import { isRecordKind, RECORD_KIND_LABEL } from '../../../lib/records';
import { formatKg, formatKgChange, weightSeries } from './weights';

describe('owner booking helpers', () => {
  it('accepts only the lengths the api offers and falls back to its default', () => {
    const meta = { ownerRecordKinds: [], appointmentDurations: [15, 30, 60], defaultAppointmentDuration: 30 };
    expect(durationFrom('15', meta)).toBe(15);
    expect(durationFrom('60', meta)).toBe(60);
    expect(durationFrom('45', meta)).toBe(30);
    expect(durationFrom(null, meta)).toBe(30);
    expect(BOOKING_STEPS).toEqual(['Pet', 'Vet', 'Time', 'Reason', 'Review']);
  });
});

describe('owner date helpers', () => {
  afterEach(() => vi.useRealTimers());

  it('formats short and long calendar dates', () => {
    expect(formatDayMonth('2026-03-05T12:00:00Z', 'UTC')).toBe('Mar 5');
    expect(formatCalendarDate('2026-03-05')).toBe('Mar 5, 2026');
  });

  it('adds the year only when the date is not in the current year', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-01T12:00:00Z'));
    expect(formatWeekdayDate('2026-03-05T12:00:00Z', 'UTC')).toBe('Thu, Mar 5');
    expect(formatWeekdayDate('2025-03-05T12:00:00Z', 'UTC')).toBe('Wed, Mar 5, 2025');
  });

  it('reads the hour of an instant in the clinic zone', () => {
    expect(hourIn('2026-01-10T10:00:00Z', 'Europe/Belgrade')).toBe(11);
    expect(hourIn('2026-01-10T23:00:00Z', 'UTC')).toBe(23);
  });
});

describe('owner invoice helpers', () => {
  it('labels an issued invoice as due and colours it as a warning', () => {
    expect(invoiceLabel('issued')).toBe('Due');
    expect(invoiceTone('issued')).toBe('warning');
    expect(invoiceLabel('paid')).toBe('Paid');
    expect(invoiceTone('paid')).toBe('success');
    expect(invoiceLabel('void')).toBe('Void');
    expect(invoiceLabel('draft')).toBe('Draft');
    expect(INVOICE_STATUSES).toEqual(['issued', 'paid', 'void']);
  });

  it('formats string or number cents as money', () => {
    expect(formatCents('2500', 'EUR')).toBe(formatCents(2500, 'EUR'));
    expect(formatCents(2500, 'USD')).toBe('$25.00');
  });
});

describe('owner pet and record labels', () => {
  it('names species and record kinds', () => {
    expect(speciesLabel('rabbit')).toBe('Rabbit');
    expect(RECORD_KIND_LABEL.vaccination).toBe('Vaccination');
  });

  it('accepts only known record kinds from the URL', () => {
    expect(isRecordKind('visit')).toBe(true);
    expect(isRecordKind('surgery')).toBe(false);
    expect(isRecordKind(null)).toBe(false);
  });
});

describe('owner weight helpers', () => {
  it('builds a chronological weight series from mixed records', () => {
    const records = [
      { kind: 'weight', occurredAt: '2026-03-01T00:00:00Z', data: { kg: 10 } },
      { kind: 'note', occurredAt: '2026-02-01T00:00:00Z', data: { text: 'x' } },
      { kind: 'weight', occurredAt: '2026-01-01T00:00:00Z', data: { kg: 9 } },
    ] as PetRecord[];
    expect(weightSeries(records)).toEqual([
      { at: '2026-01-01T00:00:00Z', kg: 9 },
      { at: '2026-03-01T00:00:00Z', kg: 10 },
    ]);
  });

  it('formats weights and signed changes to one decimal', () => {
    expect(formatKg(12.345)).toBe('12.3 kg');
    expect(formatKgChange(0.04)).toBe('No change');
    expect(formatKgChange(1.25)).toBe('+1.3 kg');
    expect(formatKgChange(-0.5)).toBe('−0.5 kg');
  });
});
