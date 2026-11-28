import { describe, expect, it } from 'vitest';
import { countByStatus, countByVet, instantRange } from './RecentActivity.helpers';

describe('recent activity', () => {
  it('counts statuses in a fixed order and drops empty ones', () => {
    const counts = countByStatus([
      { status: 'cancelled' },
      { status: 'completed' },
      { status: 'completed' },
      { status: 'requested' },
    ]);
    expect(counts).toEqual([
      { status: 'requested', count: 1 },
      { status: 'completed', count: 2 },
      { status: 'cancelled', count: 1 },
    ]);
  });

  it('ranks vets by appointment count, then by name', () => {
    const counts = countByVet([
      { vetUserId: 'b', vetDisplayName: 'Dr B' },
      { vetUserId: 'a', vetDisplayName: 'Dr A' },
      { vetUserId: 'c', vetDisplayName: 'Dr C' },
      { vetUserId: 'c', vetDisplayName: 'Dr C' },
    ]);
    expect(counts.map((entry) => entry.name)).toEqual(['Dr C', 'Dr A', 'Dr B']);
    expect(counts[0]?.count).toBe(2);
  });

  it('turns clinic days into instants: from the first midnight to the end of the last day', () => {
    expect(instantRange({ from: '2026-10-01', to: '2026-10-30' }, 'UTC')).toEqual({
      from: '2026-10-01T00:00:00.000Z',
      to: '2026-10-31T00:00:00.000Z',
    });
    expect(instantRange({ from: '2026-07-08', to: '2026-07-08' }, 'America/New_York')).toEqual({
      from: '2026-07-08T04:00:00.000Z',
      to: '2026-07-09T04:00:00.000Z',
    });
  });
});
