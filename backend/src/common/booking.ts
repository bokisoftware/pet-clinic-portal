import { HOUR_MS, MINUTE_MS, toZonedParts, zonedDateIso, zonedTimeToUtc } from './time.js'

// Booking constants shared by clinics (availability) and appointments (section 7). Pure, no I/O.

export const SLOT_STEP_MINUTES = 15
export const ALLOWED_DURATIONS = [15, 30, 60] as const
export type DurationMinutes = (typeof ALLOWED_DURATIONS)[number]

/** An appointment must start at least this far in the future. */
export const MIN_LEAD_MS = 1 * HOUR_MS
/** Owners may cancel until this long before the start. */
export const OWNER_CANCEL_WINDOW_MS = 2 * HOUR_MS

export const SLOT_STEP_MS = SLOT_STEP_MINUTES * MINUTE_MS

export function isAllowedDuration(minutes: number): minutes is DurationMinutes {
  return ALLOWED_DURATIONS.some((d) => d === minutes)
}

/** Half-open interval overlap: [aStart, aEnd) ∩ [bStart, bEnd) ≠ ∅. */
export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd
}

/** The parts of a clinic the booking rules need; structural so common/ never imports domain/. */
export type ClinicHours = {
  timezone: string
  openingHours: Record<string, { open: string; close: string } | null>
}

/** The clinic's open/close instants on a local calendar date (`YYYY-MM-DD`), or null when closed that day. */
export function openingWindow(clinic: ClinicHours, date: string): { open: Date; close: Date } | null {
  const noon = zonedTimeToUtc(date, '12:00', clinic.timezone)
  const weekday = toZonedParts(noon, clinic.timezone).weekday
  const hours = clinic.openingHours[weekday]
  if (!hours) return null
  return {
    open: zonedTimeToUtc(date, hours.open, clinic.timezone),
    close: zonedTimeToUtc(date, hours.close, clinic.timezone),
  }
}

/** True when [startsAt, endsAt] falls inside the clinic's opening window for that local date. */
export function insideOpeningHours(clinic: ClinicHours, startsAt: Date, endsAt: Date): boolean {
  const window = openingWindow(clinic, zonedDateIso(startsAt, clinic.timezone))
  if (!window) return false
  return startsAt >= window.open && endsAt <= window.close
}
