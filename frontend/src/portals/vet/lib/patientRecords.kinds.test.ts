import { describe, expect, it } from 'vitest';
import { describeData, vaccinationStatuses } from './patientRecords';
import type { PetRecord } from '../../../api/generated/portal';

describe('patient record kinds', () => {
  it('describes each kind of record data for the review list', () => {
    const at = '2026-01-02T12:00:00.000Z';
    expect(describeData({ kind: 'weight', occurredAt: at, data: { kg: 4 } })).toBe('4 kg');
    expect(describeData({ kind: 'note', occurredAt: at, data: { text: 'calm' } })).toBe('calm');
  });

  it('marks vaccinations without a due date as none and skips non-vaccination records', () => {
    const records = [
      { kind: 'vaccination', occurredAt: '2026-01-01T00:00:00Z', data: { vaccine: 'Lepto' } },
      { kind: 'note', occurredAt: '2026-01-01T00:00:00Z', data: { text: 'x' } },
      {
        kind: 'vaccination',
        occurredAt: '2025-01-01T00:00:00Z',
        data: { vaccine: 'lepto', nextDueAt: '2025-06-01' },
      },
    ] as PetRecord[];
    expect(vaccinationStatuses(records, new Date(2026, 5, 1))).toEqual([
      { vaccine: 'Lepto', givenAt: '2026-01-01T00:00:00Z', nextDueAt: null, state: 'none' },
    ]);
  });
});
