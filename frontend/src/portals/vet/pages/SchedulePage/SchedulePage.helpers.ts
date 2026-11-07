import { dateTimeFormat } from '../../../../lib/regional';
import type { Appointment, OpeningHours } from '../../../../api/generated';
import type { CalendarColumn } from './CalendarGrid/CalendarGrid.types';
import type {
  CalendarWindow,
  ColumnSource,
  Scope,
  View,
  PlacedAppointment,
  VisibleRange,
} from './SchedulePage.types';

export function localDateIso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function shiftDays(dateIso: string, days: number): string {
  const date = new Date(`${dateIso}T12:00:00`);
  date.setDate(date.getDate() + days);
  return localDateIso(date);
}

export function weekStart(dateIso: string): string {
  const date = new Date(`${dateIso}T12:00:00`);
  const offset = (date.getDay() + 6) % 7;
  return shiftDays(dateIso, -offset);
}

export function windowFor(view: View, dateIso: string): CalendarWindow {
  const start = view === 'day' ? dateIso : weekStart(dateIso);
  const count = view === 'day' ? 1 : 7;
  const days = Array.from({ length: count }, (_, index) => shiftDays(start, index));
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

export function isOpen(appointment: Appointment): boolean {
  return appointment.status === 'requested' || appointment.status === 'confirmed';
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
  const hour = Number(parts.find((part) => part.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value ?? 0);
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
  for (const place of placed) {
    start = Math.min(start, place.startMinute);
    end = Math.max(end, place.endMinute);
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
    .sort((first, second) => first.startMinute - second.startMinute || first.endMinute - second.endMinute);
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

export function viewOf(requested: string | null, phone: boolean): View {
  return requested === 'day' || (phone && requested !== 'week') ? 'day' : 'week';
}

export function scopeOf(requested: string | null): Scope {
  return requested === 'clinic' ? 'clinic' : 'mine';
}

export function vetColumns({ view, scope, date, today, staff, onDay }: ColumnSource): CalendarColumn[] {
  if (view !== 'day' || scope !== 'clinic') return [];
  return staff.map((vet) => ({
    key: vet.id,
    title: vet.displayName,
    subtitle: vet.specialties.join(', '),
    date,
    isToday: date === today,
    appointments: onDay(date).filter((appointment) => appointment.vetUserId === vet.id),
    dayTestId: false,
  }));
}

export function dayColumns({ view, today, days, onDay }: ColumnSource): CalendarColumn[] {
  return days.map((day) => ({
    key: day,
    title: dayTitle(day, view),
    date: day,
    isToday: day === today,
    appointments: onDay(day),
    dayTestId: true,
  }));
}
