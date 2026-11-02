import { afterEach, describe, expect, it } from 'vitest';
import {
  clinicTimeNote,
  formatCalendarDate,
  formatDate,
  formatDateTime,
  formatTime,
  hourIn,
} from '../api/format';
import { dateTimeFormat, regionalKey, regionalLocale, setRegional } from './regional';

const AT = '2026-11-02T13:30:00.000Z';

describe('regional formatting', () => {
  afterEach(() => setRegional(null));

  it('uses the browser defaults with no preferences', () => {
    expect(regionalLocale()).toBeUndefined();
    expect(regionalKey()).toBe('||');
    expect(formatTime(AT, 'UTC')).toBe(
      new Intl.DateTimeFormat(undefined, { timeStyle: 'short', timeZone: 'UTC' }).format(new Date(AT)),
    );
  });

  it('writes dates day first, month first or as ISO', () => {
    setRegional({ timeZone: null, dateOrder: 'dmy', hourCycle: 'h23' });
    expect(formatCalendarDate('2026-11-02')).toBe('2 Nov 2026');
    expect(formatDateTime(AT, 'UTC')).toBe('2 Nov 2026, 13:30');
    setRegional({ timeZone: null, dateOrder: 'mdy', hourCycle: 'h12' });
    expect(formatCalendarDate('2026-11-02')).toBe('Nov 2, 2026');
    expect(formatTime(AT, 'UTC')).toMatch(/^1:30\sPM$/);
    setRegional({ timeZone: 'UTC', dateOrder: 'ymd', hourCycle: 'h23' });
    expect(formatCalendarDate('2026-11-02T00:00:00Z')).toBe('2026-11-02');
    expect(formatDate(AT)).toBe('2026-11-02');
    expect(formatDateTime(AT)).toBe('2026-11-02 13:30');
  });

  it("shows times in the person's own zone and notes the clinic time when it differs", () => {
    setRegional({ timeZone: 'America/New_York', dateOrder: 'dmy', hourCycle: 'h23' });
    expect(formatTime(AT, 'Europe/Berlin')).toBe('08:30');
    expect(hourIn(AT, 'Europe/Berlin')).toBe(8);
    expect(clinicTimeNote(AT, 'Europe/Berlin')).toBe(' (14:30 clinic time)');
    expect(clinicTimeNote(AT, 'America/New_York')).toBe('');
    expect(clinicTimeNote(AT, undefined)).toBe('');
    expect(dateTimeFormat({ month: 'long', timeZone: 'UTC' }).format(new Date(AT))).toBe('November');
    setRegional(null);
    expect(clinicTimeNote(AT, 'Europe/Berlin')).toBe('');
  });
});
