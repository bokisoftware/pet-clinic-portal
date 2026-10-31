import { afterEach, describe, expect, it, vi } from 'vitest'
import { billingApi, formatCents } from './billing'
import {
  dateIsoIn,
  describeRecord,
  formatDate,
  formatDateTime,
  formatTime,
  nowLocalInput,
  todayIso,
} from './format'
import { insightsApi } from './insights'
import type { RecordItem } from './types'

function record(data: RecordItem['data']): RecordItem {
  return { data } as RecordItem
}

describe('date formatting', () => {
  afterEach(() => vi.useRealTimers())

  it('formats instants in the given time zone', () => {
    const iso = '2026-03-05T23:30:00Z'
    expect(formatDateTime(iso, 'UTC')).toMatch(/Mar 5, 2026.*11:30/)
    expect(formatDateTime(iso, 'Europe/Belgrade')).toMatch(/Mar 6, 2026.*12:30/)
    expect(formatTime(iso, 'UTC')).toMatch(/11:30/)
    expect(formatDate('2026-03-05T12:00:00Z')).toMatch(/Mar 5, 2026/)
  })

  it('reads the calendar date of an instant in a zone', () => {
    expect(dateIsoIn('2026-03-05T23:30:00Z', 'UTC')).toBe('2026-03-05')
    expect(dateIsoIn('2026-03-05T23:30:00Z', 'Asia/Tokyo')).toBe('2026-03-06')
  })

  it('gives today and now in local wall-clock form', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 7, 9, 5))
    expect(todayIso()).toBe('2026-01-07')
    expect(nowLocalInput()).toBe('2026-01-07T09:05')
  })
})

describe('describeRecord', () => {
  it('summarises each record kind in one line', () => {
    expect(describeRecord(record({ kg: 12.5 }))).toBe('12.5 kg')
    expect(describeRecord(record({ vaccine: 'Rabies' }))).toBe('Rabies')
    expect(describeRecord(record({ vaccine: 'Rabies', nextDueAt: '2027-03-05T12:00:00Z' }))).toMatch(
      /^Rabies, next due Mar 5, 2027$/,
    )
    expect(describeRecord(record({ diagnosis: 'Otitis', medications: [] }))).toBe('Otitis')
    expect(describeRecord(record({ name: 'Drops', dosage: '2x day' }))).toBe('Drops: 2x day')
    expect(describeRecord(record({ name: 'Drops', dosage: '2x day', durationDays: 7 }))).toBe(
      'Drops: 2x day for 7 days',
    )
    expect(describeRecord(record({ text: 'Calm patient' }))).toBe('Calm patient')
    expect(describeRecord(record({} as RecordItem['data']))).toBe('')
  })
})

describe('service clients', () => {
  it('formats cents as currency', () => {
    expect(formatCents(123456, 'EUR')).toMatch(/1,234\.56/)
    expect(formatCents(0, 'USD')).toBe('$0.00')
  })

  it('exposes billing and insights clients', () => {
    expect(typeof billingApi.GET).toBe('function')
    expect(typeof insightsApi.POST).toBe('function')
  })
})
