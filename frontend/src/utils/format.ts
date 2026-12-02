import { dateTimeFormat, displayZone, getRegional, isoDate, numberFormat } from './regional';

export const DEFAULT_CURRENCY = 'EUR';

const CALENDAR_STYLES: Record<CalendarStyle, Intl.DateTimeFormatOptions> = {
  dayMonth: { day: 'numeric', month: 'short' },
  month: { month: 'short' },
  monthYear: { month: 'short', year: 'numeric' },
  longMonthYear: { month: 'long', year: 'numeric' },
  weekdayDayMonth: { weekday: 'short', day: 'numeric', month: 'short' },
};

const MONEY_STYLES: Record<MoneyStyle, Intl.NumberFormatOptions> = {
  exact: {},
  whole: { maximumFractionDigits: 0 },
  compact: { notation: 'compact', maximumFractionDigits: 1 },
};

const COMPACT_FROM = 10_000;

export type CalendarStyle = 'dayMonth' | 'month' | 'monthYear' | 'longMonthYear' | 'weekdayDayMonth';

export type MoneyStyle = 'exact' | 'whole' | 'compact';

export const DAY_MS = 24 * 60 * 60 * 1000;

function usesIsoDates(): boolean {
  return getRegional().dateOrder === 'ymd';
}

export function formatNumber(value: number, maximumFractionDigits = 0): string {
  return numberFormat({ maximumFractionDigits }).format(value);
}

export function formatCount(value: number): string {
  if (value < COMPACT_FROM) return formatNumber(value);
  return numberFormat({ notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatKg(kg: number): string {
  return `${formatNumber(kg, 2)} kg`;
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
  return isoDate(new Date(iso), timeZone);
}

export function todayIso(timeZone?: string): string {
  return isoDate(new Date(), timeZone ?? displayZone(undefined));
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

export function formatCents(cents: number, currency: string, style: MoneyStyle = 'exact'): string {
  return numberFormat({ style: 'currency', currency, ...MONEY_STYLES[style] }).format(cents / 100);
}

export function formatCentsShort(cents: number, currency: string): string {
  return formatCents(cents, currency, Math.abs(cents) / 100 >= COMPACT_FROM ? 'compact' : 'whole');
}

export function formatCalendar(dateIso: string, style: CalendarStyle): string {
  return dateTimeFormat({ ...CALENDAR_STYLES[style], timeZone: 'UTC' }).format(
    new Date(`${dateIso.slice(0, 10)}T00:00:00Z`),
  );
}

export function formatInstant(at: string | number, style: CalendarStyle, timeZone?: string): string {
  return dateTimeFormat({ ...CALENDAR_STYLES[style], timeZone: displayZone(timeZone) }).format(new Date(at));
}

export function minutesIn(iso: string, timeZone: string | undefined): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

export function signOf(value: number): string {
  if (value > 0) return '+';
  if (value < 0) return '−';
  return '';
}
