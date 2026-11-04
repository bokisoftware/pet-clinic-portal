import { describe, expect, it } from 'vitest';
import type { PetRecord } from '../../../api/generated/portal';
import { groupByVisit, vaccinationsOf } from './vaccinations';

function vaccination(vaccine: string, occurredAt: string, nextDueAt?: string): PetRecord {
  return {
    id: `${vaccine}-${occurredAt}`,
    petId: 'pet',
    kind: 'vaccination',
    occurredAt,
    data: nextDueAt ? { vaccine, nextDueAt } : { vaccine },
  } as PetRecord;
}

describe('vaccinationsOf', () => {
  it('keeps the latest dose per vaccine and grades it against today', () => {
    const result = vaccinationsOf(
      [
        vaccination('Rabies', '2024-11-05T10:00:00Z', '2025-11-05'),
        vaccination('rabies', '2025-11-05T10:00:00Z', '2026-11-05'),
        vaccination('DHPP', '2025-01-04T10:00:00Z', '2026-01-04'),
        vaccination('Lepto', '2026-04-01T10:00:00Z', '2027-04-01'),
        vaccination('Kennel cough', '2026-04-01T10:00:00Z'),
      ],
      '2026-10-31',
    );
    expect(result.map((v) => [v.vaccine, v.state])).toEqual([
      ['DHPP', 'overdue'],
      ['rabies', 'due'],
      ['Lepto', 'current'],
    ]);
  });
});

describe('groupByVisit', () => {
  it('joins vaccines of one pet that fall due on the same day', () => {
    const due = vaccinationsOf(
      [
        vaccination('Rabies', '2025-12-03T10:00:00Z', '2026-12-03'),
        vaccination('DHPP', '2025-12-03T10:00:00Z', '2026-12-03'),
        vaccination('Lepto', '2025-11-01T10:00:00Z', '2026-11-20'),
      ],
      '2026-10-31',
    );
    expect(groupByVisit(due).map((v) => v.vaccine)).toEqual(['Lepto', 'Rabies, DHPP']);
  });
});
