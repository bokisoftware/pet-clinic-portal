import { HOUR_MS, MINUTE_MS } from './time.js'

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
