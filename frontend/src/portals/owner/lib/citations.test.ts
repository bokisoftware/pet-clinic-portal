import { describe, expect, it } from 'vitest';
import { formatCalendarDate } from '../../../utils/format';
import { regionalCitationLabel } from './citations';

describe('regionalCitationLabel', () => {
  it('rewrites a record date in the regional format', () => {
    expect(regionalCitationLabel('Weight, 29 Oct 2026')).toBe(`Weight, ${formatCalendarDate('2026-10-29')}`);
    expect(regionalCitationLabel('Weight, 29 Oct 2026')).not.toContain('29 Oct');
  });

  it('keeps labels without a date', () => {
    expect(regionalCitationLabel('Dog ears')).toBe('Dog ears');
  });
});
