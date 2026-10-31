import { dateTimeFormat, displayZone } from '../../../lib/regional'
export function formatDayMonth(iso: string, timeZone?: string): string {
  return dateTimeFormat({ day: 'numeric', month: 'short', timeZone: displayZone(timeZone) }).format(
    new Date(iso),
  )
}

export function formatWeekdayDate(iso: string, timeZone?: string): string {
  const date = new Date(iso)
  const otherYear = date.getFullYear() !== new Date().getFullYear()
  return dateTimeFormat({
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(otherYear ? { year: 'numeric' } : {}),
    timeZone: displayZone(timeZone),
  }).format(date)
}

export function formatLongDate(dateIso: string): string {
  return dateTimeFormat({
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${dateIso}T00:00:00Z`))
}

export { formatCalendarDate } from '../../../api/format'
