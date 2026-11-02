import { describe, expect, it } from 'vitest';
import { groupByAge } from './historyGroups';

describe('groupByAge', () => {
  it('groups newest-first items into Today, Yesterday, Previous 7 days, Previous 30 days, then months', () => {
    const now = new Date(2026, 10, 2, 15, 0);
    const at = (month: number, day: number, hour = 12) => ({
      id: `${month}-${day}-${hour}`,
      updatedAt: new Date(2026, month, day, hour).toISOString(),
    });
    const items = [
      at(10, 2, 9),
      at(10, 2, 0),
      at(10, 1, 23),
      at(9, 28),
      at(9, 10),
      at(8, 20),
      at(8, 2),
      at(6, 1),
    ];
    expect(groupByAge(items, now).map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
      ['Today', ['10-2-9', '10-2-0']],
      ['Yesterday', ['10-1-23']],
      ['Previous 7 days', ['9-28-12']],
      ['Previous 30 days', ['9-10-12']],
      ['September 2026', ['8-20-12', '8-2-12']],
      ['July 2026', ['6-1-12']],
    ]);
  });

  it('returns no groups for no items', () => {
    expect(groupByAge([])).toEqual([]);
  });
});
