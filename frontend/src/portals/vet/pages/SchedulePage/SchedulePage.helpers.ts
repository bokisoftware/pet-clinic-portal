import type { View } from './calendar.types';
import type { CalendarWindow } from './SchedulePage.types';
import { dateTimeFormat } from '../../../../lib/regional';
import type { Appointment } from '../../../../api/generated';

export function localDateIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftDays(dateIso: string, days: number): string {
  const d = new Date(`${dateIso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localDateIso(d);
}

export function weekStart(dateIso: string): string {
  const d = new Date(`${dateIso}T12:00:00`);
  const offset = (d.getDay() + 6) % 7;
  return shiftDays(dateIso, -offset);
}

export function windowFor(view: View, dateIso: string): CalendarWindow {
  const start = view === 'day' ? dateIso : weekStart(dateIso);
  const count = view === 'day' ? 1 : 7;
  const days = Array.from({ length: count }, (_, i) => shiftDays(start, i));
  return {
    from: new Date(`${shiftDays(start, -1)}T00:00:00`).toISOString(),
    to: new Date(`${shiftDays(start, count + 1)}T00:00:00`).toISOString(),
    days,
  };
}

export function rangeLabel(view: View, days: string[]): string {
  const first = days[0];
  const last = days[days.length - 1];
  if (first === undefined || last === undefined) return '';
  const at = (iso: string) => new Date(`${iso}T12:00:00`);
  if (view === 'day')
    return dateTimeFormat({
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(at(first));
  return dateTimeFormat({ day: 'numeric', month: 'short', year: 'numeric' }).formatRange(at(first), at(last));
}

export function dayTitle(dateIso: string, view: View): string {
  const at = new Date(`${dateIso}T12:00:00`);
  return dateTimeFormat(view === 'week' ? { weekday: 'short', day: 'numeric' } : { weekday: 'long' }).format(
    at,
  );
}

export function isOpen(a: Appointment): boolean {
  return a.status === 'requested' || a.status === 'confirmed';
}
