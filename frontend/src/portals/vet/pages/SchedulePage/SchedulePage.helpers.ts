import { dateTimeFormat } from '../../../../lib/regional';
import type { Appointment, OpeningHours } from '../../../../api/generated';
import type { CalendarWindow, View, PlacedAppointment, VisibleRange } from './SchedulePage.types';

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

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

const DEFAULT_RANGE = { start: 8 * 60, end: 18 * 60 };

export function minutesInZone(iso: string, timeZone: string | undefined): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso));
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

export function toMinutes(hhmm: string): number {
  const [hours = '0', minutes = '0'] = hhmm.split(':');
  return Number(hours) * 60 + Number(minutes);
}

export function weekdayOf(dateIso: string): (typeof WEEKDAYS)[number] {
  return WEEKDAYS[new Date(`${dateIso}T12:00:00Z`).getUTCDay()] ?? 'mon';
}

export function visibleRange(
  hours: OpeningHours | undefined,
  days: string[],
  placed: PlacedAppointment[],
): VisibleRange {
  let start = Number.POSITIVE_INFINITY;
  let end = Number.NEGATIVE_INFINITY;
  for (const day of days) {
    const span = hours?.[weekdayOf(day)];
    if (span) {
      start = Math.min(start, toMinutes(span.open));
      end = Math.max(end, toMinutes(span.close));
    }
  }
  for (const p of placed) {
    start = Math.min(start, p.startMinute);
    end = Math.max(end, p.endMinute);
  }
  if (!Number.isFinite(start) || !Number.isFinite(end)) return DEFAULT_RANGE;
  return { start: Math.floor(start / 60) * 60, end: Math.ceil(end / 60) * 60 };
}

export function placeInLanes(appointments: Appointment[], timeZone: string | undefined): PlacedAppointment[] {
  const items = appointments
    .map((appointment) => ({
      appointment,
      startMinute: minutesInZone(appointment.startsAt, timeZone),
      endMinute: Math.max(
        minutesInZone(appointment.endsAt, timeZone),
        minutesInZone(appointment.startsAt, timeZone) + 10,
      ),
      lane: 0,
      lanes: 1,
    }))
    .sort((a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute);
  let cluster: typeof items = [];
  let clusterEnd = -1;
  const flush = () => {
    const laneEnds: number[] = [];
    for (const item of cluster) {
      const free = laneEnds.findIndex((end) => end <= item.startMinute);
      item.lane = free === -1 ? laneEnds.length : free;
      laneEnds[item.lane] = item.endMinute;
    }
    for (const item of cluster) item.lanes = laneEnds.length;
  };
  for (const item of items) {
    if (item.startMinute >= clusterEnd && cluster.length > 0) {
      flush();
      cluster = [];
    }
    cluster.push(item);
    clusterEnd = Math.max(clusterEnd, item.endMinute);
  }
  if (cluster.length > 0) flush();
  return items;
}

export function formatClock(minute: number): string {
  const date = new Date(Date.UTC(2000, 0, 1, Math.floor(minute / 60), minute % 60));
  return dateTimeFormat({ hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(date);
}

export function formatHour(minute: number): string {
  const date = new Date(Date.UTC(2000, 0, 1, Math.floor(minute / 60), minute % 60));
  return dateTimeFormat({ hour: 'numeric', timeZone: 'UTC' }).format(date);
}
