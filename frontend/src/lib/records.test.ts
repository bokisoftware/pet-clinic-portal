import { describe, expect, it } from 'vitest';
import {
  allergiesOf,
  describeRecord,
  isCategoryId,
  labFlag,
  RECORD_CATEGORIES,
  RECORD_KINDS,
  recordDetails,
} from './records';
import { petRecord } from '../test-utils/records';

describe('record helpers', () => {
  it('puts every kind in exactly one category', () => {
    for (const kind of RECORD_KINDS) {
      expect(RECORD_CATEGORIES.filter((category) => category.kinds.includes(kind))).toHaveLength(1);
    }
    expect(isCategoryId('diagnostics')).toBe(true);
    expect(isCategoryId('surgery')).toBe(false);
  });

  it('describes each kind in one line', () => {
    expect(describeRecord(petRecord({ kind: 'weight', data: { kg: 12.5 } }))).toBe('12.5 kg');
    expect(describeRecord(petRecord({ kind: 'vaccination', data: { vaccine: 'Rabies' } }))).toBe('Rabies');
    expect(
      describeRecord(
        petRecord({ kind: 'vaccination', data: { vaccine: 'Rabies', nextDueAt: '2027-03-05' } }),
      ),
    ).toMatch(/^Rabies, next due/);
    expect(
      describeRecord(
        petRecord({ kind: 'medication', data: { name: 'Drops', dosage: '2x day', durationDays: 7 } }),
      ),
    ).toBe('Drops: 2x day for 7 days');
    expect(describeRecord(petRecord({ kind: 'medication', data: { name: 'Drops', dosage: '2x day' } }))).toBe(
      'Drops: 2x day',
    );
    expect(describeRecord(petRecord({ kind: 'visit', data: { diagnosis: 'Otitis', medications: [] } }))).toBe(
      'Otitis',
    );
    expect(describeRecord(petRecord({ kind: 'note', data: { text: 'Calm' } }))).toBe('Calm');
    expect(
      describeRecord(petRecord({ kind: 'lab', data: { test: 'ALT', result: '210', unit: 'U/L' } })),
    ).toBe('ALT: 210 U/L');
    expect(describeRecord(petRecord({ kind: 'lab', data: { test: 'Smear', result: 'negative' } }))).toBe(
      'Smear: negative',
    );
    expect(
      describeRecord(
        petRecord({ kind: 'imaging', data: { modality: 'xray', region: 'Thorax', findings: 'Clear' } }),
      ),
    ).toBe('X-ray, Thorax');
    expect(describeRecord(petRecord({ kind: 'procedure', data: { procedure: 'Dental cleaning' } }))).toBe(
      'Dental cleaning',
    );
    expect(
      describeRecord(petRecord({ kind: 'allergy', data: { substance: 'Penicillin', severity: 'severe' } })),
    ).toBe('Allergic to Penicillin');
  });

  it('adds detail lines, lab flags and a de-duplicated allergy list', () => {
    expect(
      recordDetails(
        petRecord({
          kind: 'visit',
          data: {
            diagnosis: 'x',
            medications: [{ name: 'A', dosage: 'b', durationDays: 3 }],
            followUpAt: '2026-04-01',
          },
        }),
      ),
    ).toEqual(['A: b, 3 days', expect.stringMatching(/^Follow-up/)]);
    expect(
      recordDetails(
        petRecord({ kind: 'lab', data: { test: 'ALT', result: '1', unit: 'U/L', referenceRange: '10-125' } }),
      ),
    ).toEqual(['Reference 10-125 U/L']);
    expect(recordDetails(petRecord({ kind: 'lab', data: { test: 'ALT', result: '1' } }))).toEqual([]);
    expect(
      recordDetails(
        petRecord({ kind: 'imaging', data: { modality: 'ct', region: 'Head', findings: 'Mass' } }),
      ),
    ).toEqual(['Mass']);
    expect(
      recordDetails(petRecord({ kind: 'procedure', data: { procedure: 'Spay', notes: 'Uneventful' } })),
    ).toEqual(['Uneventful']);
    expect(recordDetails(petRecord({ kind: 'procedure', data: { procedure: 'Spay' } }))).toEqual([]);
    expect(
      recordDetails(
        petRecord({ kind: 'allergy', data: { substance: 'X', severity: 'mild', reaction: 'Itch' } }),
      ),
    ).toEqual(['Itch (mild)']);
    expect(recordDetails(petRecord({ kind: 'allergy', data: { substance: 'X', severity: 'mild' } }))).toEqual(
      ['mild'],
    );
    expect(recordDetails(petRecord({ kind: 'note', data: { text: 'x' } }))).toEqual([]);
    expect(labFlag(petRecord({ kind: 'lab', data: { test: 'A', result: '1', flag: 'high' } }))).toBe('high');
    expect(labFlag(petRecord({ kind: 'lab', data: { test: 'A', result: '1', flag: 'normal' } }))).toBeNull();
    expect(labFlag(petRecord({ kind: 'note', data: { text: 'x' } }))).toBeNull();
    expect(
      allergiesOf([
        petRecord({ kind: 'allergy', data: { substance: 'Penicillin', severity: 'mild' } }),
        petRecord({ kind: 'allergy', data: { substance: 'penicillin ', severity: 'severe' } }),
        petRecord({ kind: 'note', data: { text: 'x' } }),
      ]),
    ).toEqual([{ substance: 'penicillin ', severity: 'severe' }]);
  });
});
