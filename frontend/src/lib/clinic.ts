import type { Clinic } from '../api/types'

// Opening hours live on the clinic as mon..sun; the footer wants "today" in the clinic's own time zone.

type DayKey = keyof Clinic['openingHours']
const DAYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

export function todayKey(timeZone: string, now: Date = new Date()): DayKey {
  try {
    const short = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone }).format(now).toLowerCase()
    return DAYS.find((d) => short.startsWith(d)) ?? DAYS[now.getDay()] ?? 'mon'
  } catch {
    return DAYS[now.getDay()] ?? 'mon'
  }
}

/** "Open today 08:00–18:00" or "Closed today". */
export function describeTodayHours(
  clinic: Pick<Clinic, 'openingHours' | 'timezone'>,
  now: Date = new Date(),
): string {
  const hours = clinic.openingHours[todayKey(clinic.timezone, now)]
  return hours ? `Open today ${hours.open}–${hours.close}` : 'Closed today'
}
