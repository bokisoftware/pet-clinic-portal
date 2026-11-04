import { describe, expect, it } from 'vitest';
import type { PetRecord } from '../../../api/generated/portal';
import { toCandidate, vaccinationStatuses } from './patientRecords';

function vaccination(id: string, vaccine: string, occurredAt: string, nextDueAt?: string): PetRecord {
  return {
    id,
    petId: 'pet',
    clinicId: 'clinic',
    authorUserId: 'vet',
    kind: 'vaccination',
    occurredAt,
    data: nextDueAt ? { vaccine, nextDueAt } : { vaccine },
    summary: null,
    explainable: false,
    createdAt: occurredAt,
  };
}

describe('vaccinationStatuses', () => {
  const today = new Date(2026, 9, 31);

  it('keeps the latest dose per vaccine and orders overdue, due, current', () => {
    const statuses = vaccinationStatuses(
      [
        vaccination('1', 'Rabies', '2024-10-01T10:00:00Z', '2025-10-01'),
        vaccination('2', 'rabies', '2025-11-20T10:00:00Z', '2026-11-20'),
        vaccination('3', 'DHPP', '2025-01-10T10:00:00Z', '2026-01-10'),
        vaccination('4', 'Lepto', '2026-06-01T10:00:00Z', '2027-06-01'),
        vaccination('5', 'Kennel cough', '2026-06-01T10:00:00Z'),
      ],
      today,
    );
    expect(statuses.map((s) => [s.vaccine, s.state])).toEqual([
      ['DHPP', 'overdue'],
      ['rabies', 'due'],
      ['Lepto', 'current'],
      ['Kennel cough', 'none'],
    ]);
  });
});

describe('toCandidate', () => {
  it('turns an extracted visit into a create-record body at local noon', () => {
    const candidate = toCandidate({
      kind: 'visit',
      occurredAt: '2023-07-03',
      data: {
        diagnosis: ' Gastroenteritis ',
        medications: [{ name: 'Metronidazole', dosage: '15 mg/kg', durationDays: 5 }, { name: '' }],
        followUpAt: '2023-07-10',
      },
    });
    expect(candidate?.occurredAt).toBe('2023-07-03');
    expect(candidate?.input).toEqual({
      kind: 'visit',
      occurredAt: new Date('2023-07-03T12:00:00').toISOString(),
      data: {
        diagnosis: 'Gastroenteritis',
        medications: [{ name: 'Metronidazole', dosage: '15 mg/kg', durationDays: 5 }],
        followUpAt: '2023-07-10',
      },
    });
  });

  it('rejects unknown kinds, bad dates and empty data', () => {
    expect(toCandidate({ kind: 'surgery', occurredAt: '2023-01-01', data: {} })).toBeNull();
    expect(toCandidate({ kind: 'weight', occurredAt: '01.01.2023', data: { kg: 3 } })).toBeNull();
    expect(toCandidate({ kind: 'weight', occurredAt: '2023-01-01', data: { kg: 0 } })).toBeNull();
    expect(toCandidate({ kind: 'note', occurredAt: '2023-01-01', data: { text: ' ' } })).toBeNull();
  });
});
