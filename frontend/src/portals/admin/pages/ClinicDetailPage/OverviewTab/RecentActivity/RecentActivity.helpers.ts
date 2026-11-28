import { minutesIn } from '../../../../../../lib/format';
import type { Appointment } from '../../../../../../api/generated';
import { STATUS_ORDER } from './RecentActivity.constants';
import type { PeriodDates } from '../../../../../../components/ui/PeriodPicker/PeriodPicker.types';
import type { StatusCount, VetCount, DateRange } from './RecentActivity.types';

export function countByStatus(items: readonly Pick<Appointment, 'status'>[]): StatusCount[] {
  return STATUS_ORDER.map((status) => ({
    status,
    count: items.filter((item) => item.status === status).length,
  })).filter((entry) => entry.count > 0);
}

export function countByVet(items: readonly Pick<Appointment, 'vetUserId' | 'vetDisplayName'>[]): VetCount[] {
  const byVet = new Map<string, VetCount>();
  for (const item of items) {
    const entry = byVet.get(item.vetUserId) ?? {
      vetUserId: item.vetUserId,
      name: item.vetDisplayName,
      count: 0,
    };
    entry.count += 1;
    byVet.set(item.vetUserId, entry);
  }
  return [...byVet.values()].sort(
    (first, second) => second.count - first.count || first.name.localeCompare(second.name),
  );
}

export function instantRange(dates: PeriodDates, timeZone?: string): DateRange {
  const offsetMs = minutesIn(`${dates.from}T00:00:00.000Z`, timeZone) * 60_000;
  const shift = offsetMs > 12 * 60 * 60_000 ? offsetMs - 24 * 60 * 60_000 : offsetMs;
  const start = Date.parse(`${dates.from}T00:00:00.000Z`) - shift;
  const end = Date.parse(`${dates.to}T00:00:00.000Z`) - shift + 24 * 60 * 60_000;
  return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
}
