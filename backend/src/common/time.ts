// Clock interface + system clock (section 5). Services take a Clock so tests can freeze time.

export interface Clock {
  now(): Date
}

export const systemClock: Clock = {
  now: () => new Date(),
}

export const MINUTE_MS = 60_000
export const HOUR_MS = 60 * MINUTE_MS
export const DAY_MS = 24 * HOUR_MS

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * MINUTE_MS)
}
export function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * HOUR_MS)
}
export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS)
}

/** Parses a duration like '1h', '7d', '30m', '15s' into milliseconds. */
export function parseDuration(value: string): number {
  const match = /^(\d+)\s*(ms|s|m|h|d)$/.exec(value.trim())
  if (!match) throw new Error(`Invalid duration: "${value}"`)
  const amount = Number(match[1])
  switch (match[2]) {
    case 'ms':
      return amount
    case 's':
      return amount * 1000
    case 'm':
      return amount * MINUTE_MS
    case 'h':
      return amount * HOUR_MS
    default:
      return amount * DAY_MS
  }
}

export type ZonedParts = {
  year: number
  month: number // 1-12
  day: number
  hour: number
  minute: number
  second: number
  weekday: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
}

const WEEKDAYS: Record<string, ZonedParts['weekday']> = {
  Mon: 'mon',
  Tue: 'tue',
  Wed: 'wed',
  Thu: 'thu',
  Fri: 'fri',
  Sat: 'sat',
  Sun: 'sun',
}

const formatterCache = new Map<string, Intl.DateTimeFormat>()

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
    formatterCache.set(timeZone, f)
  }
  return f
}

/** Breaks an instant into wall-clock parts in an IANA time zone. */
export function toZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts: Record<string, string> = {}
  for (const p of formatterFor(timeZone).formatToParts(date)) parts[p.type] = p.value
  const weekday = WEEKDAYS[parts['weekday'] ?? '']
  if (!weekday) throw new Error(`Cannot resolve weekday for time zone ${timeZone}`)
  return {
    year: Number(parts['year']),
    month: Number(parts['month']),
    day: Number(parts['day']),
    hour: Number(parts['hour']) % 24,
    minute: Number(parts['minute']),
    second: Number(parts['second']),
    weekday,
  }
}

/** Offset of a time zone at the given instant, in milliseconds east of UTC. */
export function zoneOffsetMs(date: Date, timeZone: string): number {
  const p = toZonedParts(date, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return asUtc - Math.floor(date.getTime() / 1000) * 1000
}

/** Builds the instant for a wall-clock date and time (`YYYY-MM-DD`, `HH:mm`) in an IANA time zone. */
export function zonedTimeToUtc(dateIso: string, time: string, timeZone: string): Date {
  const [y, m, d] = dateIso.split('-').map(Number)
  const [hh, mm] = time.split(':').map(Number)
  if (y === undefined || m === undefined || d === undefined || hh === undefined || mm === undefined) {
    throw new Error(`Invalid date/time: ${dateIso} ${time}`)
  }
  const guess = Date.UTC(y, m - 1, d, hh, mm, 0)
  // Two passes handle DST transitions: the offset at the guess may differ from the offset at the result.
  const first = guess - zoneOffsetMs(new Date(guess), timeZone)
  const second = guess - zoneOffsetMs(new Date(first), timeZone)
  return new Date(second)
}

/** `YYYY-MM-DD` of an instant in a time zone. */
export function zonedDateIso(date: Date, timeZone: string): string {
  const p = toZonedParts(date, timeZone)
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
}

/** `HH:mm` of an instant in a time zone. */
export function zonedTimeHm(date: Date, timeZone: string): string {
  const p = toZonedParts(date, timeZone)
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`
}

/** Adds whole calendar days to a `YYYY-MM-DD` string. */
export function addDaysIso(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.split('-').map(Number)
  if (y === undefined || m === undefined || d === undefined) throw new Error(`Invalid date: ${dateIso}`)
  const next = new Date(Date.UTC(y, m - 1, d + days))
  return next.toISOString().slice(0, 10)
}
