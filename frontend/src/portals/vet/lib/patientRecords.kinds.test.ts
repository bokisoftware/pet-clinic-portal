import { describe, expect, it } from 'vitest'
import { describeData, isRecordKind, toCandidate, vaccinationStatuses } from './patientRecords'
import type { RecordItem } from '../../../api/types'

describe('patient record import candidates', () => {
  it('keeps a valid next-due date on a vaccination and drops a malformed one', () => {
    expect(
      toCandidate({
        kind: 'vaccination',
        occurredAt: '2026-01-02',
        data: { vaccine: ' Rabies ', nextDueAt: '2027-01-02' },
      })?.input.data,
    ).toEqual({ vaccine: 'Rabies', nextDueAt: '2027-01-02' })
    expect(
      toCandidate({
        kind: 'vaccination',
        occurredAt: '2026-01-02',
        data: { vaccine: 'Rabies', nextDueAt: 'soon' },
      })?.input.data,
    ).toEqual({ vaccine: 'Rabies' })
    expect(toCandidate({ kind: 'vaccination', occurredAt: '2026-01-02', data: { vaccine: '' } })).toBeNull()
  })

  it('reads medications with an optional rounded duration', () => {
    expect(
      toCandidate({
        kind: 'medication',
        occurredAt: '2026-01-02',
        data: { name: 'Drops', dosage: '2/day', durationDays: 6.6 },
      })?.input.data,
    ).toEqual({ name: 'Drops', dosage: '2/day', durationDays: 7 })
    expect(
      toCandidate({ kind: 'medication', occurredAt: '2026-01-02', data: { name: 'Drops', dosage: '2/day' } })
        ?.input.data,
    ).toEqual({ name: 'Drops', dosage: '2/day' })
    expect(toCandidate({ kind: 'medication', occurredAt: '2026-01-02', data: { name: 'Drops' } })).toBeNull()
  })

  it('keeps weights, notes and visits without a follow-up', () => {
    expect(toCandidate({ kind: 'weight', occurredAt: '2026-01-02', data: { kg: 4.2 } })).toMatchObject({
      kind: 'weight',
      occurredAt: '2026-01-02',
      input: { data: { kg: 4.2 } },
    })
    expect(
      toCandidate({ kind: 'note', occurredAt: '2026-01-02', data: { text: ' calm ' } })?.input.data,
    ).toEqual({
      text: 'calm',
    })
    expect(
      toCandidate({
        kind: 'visit',
        occurredAt: '2026-01-02',
        data: { diagnosis: 'Otitis', medications: 'none' },
      })?.input.data,
    ).toEqual({ diagnosis: 'Otitis', medications: [] })
    expect(toCandidate({ kind: 'visit', occurredAt: '2026-01-02', data: { diagnosis: ' ' } })).toBeNull()
  })

  it('rejects candidates whose data is not an object', () => {
    expect(toCandidate({ kind: 'note', occurredAt: '2026-01-02', data: ['x'] })).toBeNull()
    expect(toCandidate({ kind: 'medication', occurredAt: '2026-01-02', data: null })).toBeNull()
    expect(isRecordKind(5)).toBe(false)
  })

  it('describes each kind of record data for the review list', () => {
    expect(describeData({ kg: 4 })).toBe('4 kg')
    expect(describeData({ vaccine: 'Rabies' })).toBe('Rabies')
    expect(describeData({ vaccine: 'Rabies', nextDueAt: '2027-01-02' })).toMatch(
      /^Rabies, next due Jan 2, 2027$/,
    )
    expect(describeData({ diagnosis: 'Otitis', medications: [] })).toBe('Otitis')
    expect(describeData({ name: 'Drops', dosage: '2/day' })).toBe('Drops: 2/day')
    expect(describeData({ name: 'Drops', dosage: '2/day', durationDays: 5 })).toBe('Drops: 2/day for 5 days')
    expect(describeData({ text: 'calm' })).toBe('calm')
  })

  it('marks vaccinations without a due date as none and skips non-vaccination records', () => {
    const records = [
      { kind: 'vaccination', occurredAt: '2026-01-01T00:00:00Z', data: { vaccine: 'Lepto' } },
      { kind: 'note', occurredAt: '2026-01-01T00:00:00Z', data: { text: 'x' } },
      {
        kind: 'vaccination',
        occurredAt: '2025-01-01T00:00:00Z',
        data: { vaccine: 'lepto', nextDueAt: '2025-06-01' },
      },
    ] as RecordItem[]
    expect(vaccinationStatuses(records, new Date(2026, 5, 1))).toEqual([
      { vaccine: 'Lepto', givenAt: '2026-01-01T00:00:00Z', nextDueAt: null, state: 'none' },
    ])
  })
})
