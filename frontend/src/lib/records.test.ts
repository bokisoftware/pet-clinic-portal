import { describe, expect, it } from 'vitest'
import type { RecordItem } from '../api/types'
import {
  allergiesOf,
  categoryOf,
  describeRecord,
  isCategoryId,
  labFlag,
  RECORD_CATEGORIES,
  RECORD_KINDS,
  recordDetails,
} from './records'

function rec(kind: RecordItem['kind'], data: object): RecordItem {
  return {
    id: `${kind}-${JSON.stringify(data)}`,
    petId: 'p',
    clinicId: 'c',
    authorUserId: 'a',
    kind,
    occurredAt: '2026-03-01T10:00:00Z',
    data: data as RecordItem['data'],
    summary: null,
    createdAt: '2026-03-01T10:00:00Z',
  }
}

describe('record helpers', () => {
  it('puts every kind in exactly one category', () => {
    for (const kind of RECORD_KINDS) {
      expect(RECORD_CATEGORIES.filter((category) => category.kinds.includes(kind))).toHaveLength(1)
    }
    expect(categoryOf('lab').id).toBe('diagnostics')
    expect(categoryOf('allergy').label).toBe('Alerts')
    expect(isCategoryId('diagnostics')).toBe(true)
    expect(isCategoryId('surgery')).toBe(false)
  })

  it('describes each kind in one line', () => {
    expect(describeRecord(rec('weight', { kg: 12.5 }))).toBe('12.5 kg')
    expect(describeRecord(rec('vaccination', { vaccine: 'Rabies' }))).toBe('Rabies')
    expect(describeRecord(rec('vaccination', { vaccine: 'Rabies', nextDueAt: '2027-03-05' }))).toMatch(
      /^Rabies, next due/,
    )
    expect(describeRecord(rec('medication', { name: 'Drops', dosage: '2x day', durationDays: 7 }))).toBe(
      'Drops: 2x day for 7 days',
    )
    expect(describeRecord(rec('medication', { name: 'Drops', dosage: '2x day' }))).toBe('Drops: 2x day')
    expect(describeRecord(rec('visit', { diagnosis: 'Otitis', medications: [] }))).toBe('Otitis')
    expect(describeRecord(rec('note', { text: 'Calm' }))).toBe('Calm')
    expect(describeRecord(rec('lab', { test: 'ALT', result: '210', unit: 'U/L' }))).toBe('ALT: 210 U/L')
    expect(describeRecord(rec('lab', { test: 'Smear', result: 'negative' }))).toBe('Smear: negative')
    expect(describeRecord(rec('imaging', { modality: 'xray', region: 'Thorax', findings: 'Clear' }))).toBe(
      'X-ray, Thorax',
    )
    expect(describeRecord(rec('procedure', { procedure: 'Dental cleaning' }))).toBe('Dental cleaning')
    expect(describeRecord(rec('allergy', { substance: 'Penicillin', severity: 'severe' }))).toBe(
      'Allergic to Penicillin',
    )
    for (const kind of RECORD_KINDS) expect(describeRecord(rec(kind, {}))).toBe('')
  })

  it('adds detail lines, lab flags and a de-duplicated allergy list', () => {
    expect(
      recordDetails(
        rec('visit', {
          diagnosis: 'x',
          medications: [{ name: 'A', dosage: 'b', durationDays: 3 }],
          followUpAt: '2026-04-01',
        }),
      ),
    ).toEqual(['A: b, 3 days', expect.stringMatching(/^Follow-up/)])
    expect(
      recordDetails(rec('lab', { test: 'ALT', result: '1', unit: 'U/L', referenceRange: '10-125' })),
    ).toEqual(['Reference 10-125 U/L'])
    expect(recordDetails(rec('lab', { test: 'ALT', result: '1' }))).toEqual([])
    expect(recordDetails(rec('imaging', { modality: 'ct', region: 'Head', findings: 'Mass' }))).toEqual([
      'Mass',
    ])
    expect(recordDetails(rec('procedure', { procedure: 'Spay', notes: 'Uneventful' }))).toEqual([
      'Uneventful',
    ])
    expect(recordDetails(rec('procedure', { procedure: 'Spay' }))).toEqual([])
    expect(recordDetails(rec('allergy', { substance: 'X', severity: 'mild', reaction: 'Itch' }))).toEqual([
      'Itch (mild)',
    ])
    expect(recordDetails(rec('allergy', { substance: 'X', severity: 'mild' }))).toEqual(['mild'])
    expect(recordDetails(rec('note', { text: 'x' }))).toEqual([])
    expect(labFlag(rec('lab', { test: 'A', result: '1', flag: 'high' }))).toBe('high')
    expect(labFlag(rec('lab', { test: 'A', result: '1', flag: 'normal' }))).toBeNull()
    expect(labFlag(rec('note', { text: 'x' }))).toBeNull()
    expect(
      allergiesOf([
        rec('allergy', { substance: 'Penicillin', severity: 'mild' }),
        rec('allergy', { substance: 'penicillin ', severity: 'severe' }),
        rec('note', { text: 'x' }),
      ]),
    ).toEqual([{ substance: 'penicillin ', severity: 'severe' }])
  })
})
