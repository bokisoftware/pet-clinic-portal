import { describe, expect, it } from 'vitest';
import { isRecordKind } from '../../../lib/records';
import { describeData, toCandidate, vaccinationStatuses } from './patientRecords';
import type { PetRecord } from '../../../api/generated/portal';

describe('patient record import candidates', () => {
  it('keeps a valid next-due date on a vaccination and drops a malformed one', () => {
    expect(
      toCandidate({
        kind: 'vaccination',
        occurredAt: '2026-01-02',
        data: { vaccine: ' Rabies ', nextDueAt: '2027-01-02' },
      })?.input.data,
    ).toEqual({ vaccine: 'Rabies', nextDueAt: '2027-01-02' });
    expect(
      toCandidate({
        kind: 'vaccination',
        occurredAt: '2026-01-02',
        data: { vaccine: 'Rabies', nextDueAt: 'soon' },
      })?.input.data,
    ).toEqual({ vaccine: 'Rabies' });
    expect(toCandidate({ kind: 'vaccination', occurredAt: '2026-01-02', data: { vaccine: '' } })).toBeNull();
  });

  it('reads medications with an optional rounded duration', () => {
    expect(
      toCandidate({
        kind: 'medication',
        occurredAt: '2026-01-02',
        data: { name: 'Drops', dosage: '2/day', durationDays: 6.6 },
      })?.input.data,
    ).toEqual({ name: 'Drops', dosage: '2/day', durationDays: 7 });
    expect(
      toCandidate({ kind: 'medication', occurredAt: '2026-01-02', data: { name: 'Drops', dosage: '2/day' } })
        ?.input.data,
    ).toEqual({ name: 'Drops', dosage: '2/day' });
    expect(toCandidate({ kind: 'medication', occurredAt: '2026-01-02', data: { name: 'Drops' } })).toBeNull();
  });

  it('keeps weights, notes and visits without a follow-up', () => {
    expect(toCandidate({ kind: 'weight', occurredAt: '2026-01-02', data: { kg: 4.2 } })).toMatchObject({
      kind: 'weight',
      occurredAt: '2026-01-02',
      input: { data: { kg: 4.2 } },
    });
    expect(
      toCandidate({ kind: 'note', occurredAt: '2026-01-02', data: { text: ' calm ' } })?.input.data,
    ).toEqual({
      text: 'calm',
    });
    expect(
      toCandidate({
        kind: 'visit',
        occurredAt: '2026-01-02',
        data: { diagnosis: 'Otitis', medications: 'none' },
      })?.input.data,
    ).toEqual({ diagnosis: 'Otitis', medications: [] });
    expect(toCandidate({ kind: 'visit', occurredAt: '2026-01-02', data: { diagnosis: ' ' } })).toBeNull();
  });

  it('rejects candidates whose data is not an object', () => {
    expect(toCandidate({ kind: 'note', occurredAt: '2026-01-02', data: ['x'] })).toBeNull();
    expect(toCandidate({ kind: 'medication', occurredAt: '2026-01-02', data: null })).toBeNull();
    expect(isRecordKind(5)).toBe(false);
  });

  it('describes each kind of record data for the review list', () => {
    const at = '2026-01-02T12:00:00.000Z';
    expect(describeData({ kind: 'weight', occurredAt: at, data: { kg: 4 } })).toBe('4 kg');
    expect(describeData({ kind: 'note', occurredAt: at, data: { text: 'calm' } })).toBe('calm');
  });

  it('accepts lab, imaging, procedure and allergy candidates and falls back on loose values', () => {
    const lab = toCandidate({
      kind: 'lab',
      occurredAt: '2026-01-02',
      data: { test: 'ALT', result: '210', unit: 'U/L', referenceRange: '10-125', flag: 'high' },
    });
    expect(lab?.input.data).toEqual({
      test: 'ALT',
      result: '210',
      unit: 'U/L',
      referenceRange: '10-125',
      flag: 'high',
    });
    expect(
      toCandidate({ kind: 'lab', occurredAt: '2026-01-02', data: { test: 'ALT', flag: 'odd' } }),
    ).toBeNull();
    expect(
      toCandidate({ kind: 'lab', occurredAt: '2026-01-02', data: { test: 'ALT', result: '9', flag: 'odd' } })
        ?.input.data,
    ).toEqual({ test: 'ALT', result: '9' });
    expect(
      toCandidate({
        kind: 'imaging',
        occurredAt: '2026-01-02',
        data: { modality: 'pet', region: 'Hip', findings: 'OK' },
      })?.input.data,
    ).toEqual({ modality: 'other', region: 'Hip', findings: 'OK' });
    expect(
      toCandidate({
        kind: 'imaging',
        occurredAt: '2026-01-02',
        data: { modality: 'xray', region: 'Hip', findings: 'OK' },
      })?.input.data,
    ).toMatchObject({ modality: 'xray' });
    expect(toCandidate({ kind: 'imaging', occurredAt: '2026-01-02', data: { region: 'Hip' } })).toBeNull();
    expect(
      toCandidate({
        kind: 'procedure',
        occurredAt: '2026-01-02',
        data: { procedure: 'Dental', notes: 'Two extractions' },
      })?.input.data,
    ).toEqual({ procedure: 'Dental', notes: 'Two extractions' });
    expect(toCandidate({ kind: 'procedure', occurredAt: '2026-01-02', data: {} })).toBeNull();
    expect(
      toCandidate({
        kind: 'allergy',
        occurredAt: '2026-01-02',
        data: { substance: 'Penicillin', severity: 'x' },
      })?.input.data,
    ).toEqual({ substance: 'Penicillin', severity: 'moderate' });
    expect(
      toCandidate({
        kind: 'allergy',
        occurredAt: '2026-01-02',
        data: { substance: 'Penicillin', severity: 'severe', reaction: 'Hives' },
      })?.input.data,
    ).toEqual({ substance: 'Penicillin', severity: 'severe', reaction: 'Hives' });
    expect(toCandidate({ kind: 'allergy', occurredAt: '2026-01-02', data: {} })).toBeNull();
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
