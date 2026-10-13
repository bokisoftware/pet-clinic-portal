import type { RecordItem } from './types'

// Display formatting shared by pages. Dates arrive as ISO strings; the browser renders them in its own zone.

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(iso))
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(new Date(iso))
}

/** `YYYY-MM-DD` of today in the browser's zone, for date inputs. */
export function todayIso(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Local `YYYY-MM-DDTHH:mm` for datetime-local inputs. */
export function nowLocalInput(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** One-line description of a record's data, per kind. */
export function describeRecord(r: RecordItem): string {
  const d = r.data
  if ('kg' in d) return `${d.kg} kg`
  if ('vaccine' in d) return d.nextDueAt ? `${d.vaccine}, next due ${formatDate(d.nextDueAt)}` : d.vaccine
  if ('diagnosis' in d) return d.diagnosis
  if ('dosage' in d) return `${d.name}: ${d.dosage}${d.durationDays ? ` for ${d.durationDays} days` : ''}`
  if ('text' in d) return d.text
  return ''
}
