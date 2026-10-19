import type { Pet } from '../api/types'

// Small, pure helpers for showing a pet: age from its birth date and a readable sex label.

const DAY = 24 * 60 * 60 * 1000

/** "3 years", "8 months", "2 weeks" or "newborn"; null when the birth date is unknown or in the future. */
export function describeAge(birthDate: string | null, now: Date = new Date()): string | null {
  if (!birthDate) return null
  const born = new Date(`${birthDate}T00:00:00Z`)
  if (Number.isNaN(born.getTime())) return null
  const days = Math.floor((now.getTime() - born.getTime()) / DAY)
  if (days < 0) return null
  if (days < 14) return 'newborn'
  if (days < 61) return plural(Math.floor(days / 7), 'week')
  const months =
    (now.getUTCFullYear() - born.getUTCFullYear()) * 12 + (now.getUTCMonth() - born.getUTCMonth())
  const adjusted = now.getUTCDate() < born.getUTCDate() ? months - 1 : months
  if (adjusted < 24) return plural(Math.max(adjusted, 2), 'month')
  return plural(Math.floor(adjusted / 12), 'year')
}

function plural(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`
}

export function sexLabel(sex: Pet['sex']): string | null {
  if (sex === 'unknown') return null
  return sex === 'male' ? 'Male' : 'Female'
}
