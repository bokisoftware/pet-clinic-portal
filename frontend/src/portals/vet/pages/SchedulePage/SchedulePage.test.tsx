import { describe, expect, it } from 'vitest'
import { localDateIso, windowFor } from './SchedulePage'

describe('SchedulePage windows', () => {
  it('day view shows one day and fetches a day either side, so clinic-time bucketing never misses one', () => {
    const w = windowFor('day', '2026-06-17')
    expect(w.days).toEqual(['2026-06-17'])
    expect(new Date(w.to).getTime() - new Date(w.from).getTime()).toBe(3 * 24 * 3_600_000)
  })

  it('week view starts on Monday and covers seven days', () => {
    const w = windowFor('week', '2026-06-17')
    expect(w.days[0]).toBe('2026-06-15')
    expect(w.days).toHaveLength(7)
    expect(w.days.at(-1)).toBe('2026-06-21')
  })

  it('formats local dates', () => {
    expect(localDateIso(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})
