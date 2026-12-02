import { dateTimeFormat, displayZone } from '../../../utils/regional';

export function formatDayMonth(iso: string, timeZone?: string): string {
  return dateTimeFormat({ day: 'numeric', month: 'short', timeZone: displayZone(timeZone) }).format(
    new Date(iso),
  );
}

export function formatWeekdayDate(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  const otherYear = date.getFullYear() !== new Date().getFullYear();
  return dateTimeFormat({
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(otherYear ? { year: 'numeric' } : {}),
    timeZone: displayZone(timeZone),
  }).format(date);
}
