import { describe, expect, it } from 'vitest';
import { googleCalendarUrl, icsFile, outlookCalendarUrl } from './calendar';

const visit = {
  id: 'a1',
  petName: 'Miso',
  reason: 'Booster, second dose',
  vetName: 'Dr. Mary Johnson',
  startsAt: '2026-11-29T10:30:00.000Z',
  endsAt: '2026-11-29T11:00:00.000Z',
  confirmed: false,
  clinicName: 'Bridge Street Vets',
  address: '12 Bridge Street',
};

describe('calendar export', () => {
  it('writes an event in UTC with a stable id, so a second import updates the first', () => {
    const file = icsFile(visit) ?? '';
    expect(file).toContain('UID:a1@petportal');
    expect(file).toContain('DTSTART:20261129T103000Z');
    expect(file).toContain('DTEND:20261129T110000Z');
    expect(file).toContain('SUMMARY:Vet visit: Miso\\, Bridge Street Vets');
    expect(file).toContain('STATUS:TENTATIVE');
    expect(icsFile({ ...visit, confirmed: true })).toContain('STATUS:CONFIRMED');
  });

  it('builds the Google and Outlook links with the same times', () => {
    expect(googleCalendarUrl(visit)).toContain('dates=20261129T103000Z%2F20261129T110000Z');
    expect(outlookCalendarUrl(visit)).toContain('startdt=2026-11-29T10%3A30%3A00.000Z');
  });
});
