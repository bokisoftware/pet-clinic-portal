import { describe, expect, it } from 'vitest';
import { describeAgo, describeDue, withDateFacts } from './record-facts.js';

describe('record date facts', () => {
  it('says how long ago a record happened', () => {
    expect(describeAgo('2026-10-30T09:00:00.000Z', '2026-10-30')).toBe('today');
    expect(describeAgo('2026-10-29', '2026-10-30')).toBe('yesterday');
    expect(describeAgo('2026-10-16', '2026-10-30')).toBe('14 days ago');
  });

  it('says whether something is due or overdue', () => {
    expect(describeDue('2026-11-04', '2026-10-30')).toBe('due in 5 days');
    expect(describeDue('2026-10-31', '2026-10-30')).toBe('due in 1 day');
    expect(describeDue('2026-10-30', '2026-10-30')).toBe('due today');
    expect(describeDue('2026-10-27', '2026-10-30')).toBe('overdue by 3 days');
  });

  it('adds due only to records that carry a next due date', () => {
    expect(
      withDateFacts(
        { occurredAt: '2025-11-04', data: { vaccine: 'Rabies', nextDueAt: '2026-11-04' } },
        '2026-10-30',
      ),
    ).toEqual({
      occurredAt: '2025-11-04',
      data: { vaccine: 'Rabies', nextDueAt: '2026-11-04' },
      when: '360 days ago',
      due: 'due in 5 days',
    });
    expect('due' in withDateFacts({ occurredAt: '2026-10-01', data: { kg: 30 } }, '2026-10-30')).toBe(false);
  });
});
