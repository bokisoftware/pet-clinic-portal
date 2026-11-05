import { toZonedParts } from './time.js';

const DAYS: Record<string, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export function formatWhen(at: Date, timeZone: string): string {
  const p = toZonedParts(at, timeZone);
  return `${DAYS[p.weekday] ?? p.weekday} ${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

export function formatDay(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return dateIso;
  const date = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
}

const RECORD_LABEL: Record<string, string> = {
  weight: 'Weight',
  vaccination: 'Vaccination',
  medication: 'Medication',
  visit: 'Visit',
  note: 'Note',
  lab: 'Lab result',
  imaging: 'Imaging',
  procedure: 'Procedure',
  allergy: 'Allergy',
};

export function recordCitationLabel(kind: string, occurredAt: Date, timeZone: string): string {
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone });
  return `${RECORD_LABEL[kind] ?? 'Record'}, ${day.format(occurredAt)}`;
}
