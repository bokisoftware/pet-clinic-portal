import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { periodDates } from './PeriodPicker.helpers';

describe('periodDates', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-28T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('gives whole days ending yesterday for a preset, and the chosen days for a custom range', () => {
    expect(periodDates(new URLSearchParams())).toEqual({ from: '2026-10-29', to: '2026-11-27' });
    expect(periodDates(new URLSearchParams('period=90d'))).toEqual({ from: '2026-08-30', to: '2026-11-27' });
    expect(periodDates(new URLSearchParams('period=custom&from=2026-01-01&to=2026-02-01'))).toEqual({
      from: '2026-01-01',
      to: '2026-02-01',
    });
  });

  it('can end today and start from another default period', () => {
    expect(periodDates(new URLSearchParams(), '12m', 0)).toEqual({ from: '2025-11-29', to: '2026-11-28' });
  });
});
