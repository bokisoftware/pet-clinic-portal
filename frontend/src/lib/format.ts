import { dateTimeFormat, displayZone, getRegional, isoDate } from './regional';

export const DAY_MS = 24 * 60 * 60 * 1000;

function usesIsoDates(): boolean {
  return getRegional().dateOrder === 'ymd';
}

const kgFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export function formatKg(kg: number): string {
  return `${kgFormat.format(kg)} kg`;
}

export function formatDateTime(iso: string, timeZone?: string): string {
  const zone = displayZone(timeZone);
  const date = new Date(iso);
  if (usesIsoDates()) return `${isoDate(date, zone)} ${formatTime(iso, timeZone)}`;
  return dateTimeFormat({ dateStyle: 'medium', timeStyle: 'short', timeZone: zone }).format(date);
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (usesIsoDates()) return isoDate(date, displayZone(undefined));
  return dateTimeFormat({ dateStyle: 'medium', timeZone: displayZone(undefined) }).format(date);
}

export function formatCalendarDate(dateIso: string): string {
  if (usesIsoDates()) return dateIso.slice(0, 10);
  return dateTimeFormat({ dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${dateIso.slice(0, 10)}T00:00:00Z`),
  );
}

export function formatTime(iso: string, timeZone?: string): string {
  return dateTimeFormat({ timeStyle: 'short', timeZone: displayZone(timeZone) }).format(new Date(iso));
}

export function clinicTimeNote(iso: string, clinicTimeZone: string | undefined): string {
  const own = getRegional().timeZone;
  if (!own || !clinicTimeZone || own === clinicTimeZone) return '';
  const local = dateTimeFormat({ timeStyle: 'short', timeZone: clinicTimeZone }).format(new Date(iso));
  return local === formatTime(iso, clinicTimeZone) ? '' : ` (${local} clinic time)`;
}

export function dateIsoIn(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).format(new Date(iso));
}

export function todayIso(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
}

export function nowLocalInput(): string {
  const today = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}T${pad(today.getHours())}:${pad(today.getMinutes())}`;
}

export function addDaysIso(dateIso: string, days: number): string {
  const date = new Date(`${dateIso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function hourIn(iso: string, timeZone?: string): number {
  return Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: displayZone(timeZone),
    }).format(new Date(iso)),
  );
}

export function formatCents(cents: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(cents / 100);
}

export function signOf(value: number): string {
  if (value > 0) return '+';
  if (value < 0) return '−';
  return '';
}
