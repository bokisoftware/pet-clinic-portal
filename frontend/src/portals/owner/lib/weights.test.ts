import { describe, expect, it } from 'vitest';
import type { PetRecord } from '../../../api/generated/portal';
import { formatKgChange, weightSeries } from './weights';

describe('weights', () => {
  it('orders weight records oldest first and ignores other kinds', () => {
    const records = [
      { kind: 'weight', occurredAt: '2026-10-01T00:00:00Z', data: { kg: 31.8 } },
      { kind: 'note', occurredAt: '2026-09-01T00:00:00Z', data: { text: 'x' } },
      { kind: 'weight', occurredAt: '2026-08-01T00:00:00Z', data: { kg: 30.2 } },
    ] as PetRecord[];
    expect(weightSeries(records)).toEqual([
      { at: '2026-08-01T00:00:00Z', kg: 30.2 },
      { at: '2026-10-01T00:00:00Z', kg: 31.8 },
    ]);
  });

  it('formats a change with its sign', () => {
    expect(formatKgChange(0.7)).toBe('+0.7 kg');
    expect(formatKgChange(-1.25)).toBe('−1.3 kg');
    expect(formatKgChange(0.01)).toBe('No change');
  });
});
