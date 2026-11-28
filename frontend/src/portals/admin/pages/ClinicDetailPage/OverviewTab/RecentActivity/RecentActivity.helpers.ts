import { minutesIn } from '../../../../../../lib/format';
import type { Appointment } from '../../../../../../api/generated';
import { STATUS_ORDER } from './RecentActivity.constants';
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

export function lastDaysRange(days: number, timeZone?: string, now: Date = new Date()): DateRange {
  const minute = Math.floor(now.getTime() / 60_000) * 60_000;
  const today = minute - minutesIn(new Date(minute).toISOString(), timeZone) * 60_000;
  const from = today - days * 24 * 60 * 60 * 1000;
  return { from: new Date(from).toISOString(), to: new Date(today).toISOString() };
}
