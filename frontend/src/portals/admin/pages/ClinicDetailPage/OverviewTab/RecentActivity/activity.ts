import type { AppointmentStatus } from '../../../../../../api/generated/portal';

export const STATUS_ORDER: readonly AppointmentStatus[] = [
  'completed',
  'confirmed',
  'requested',
  'no_show',
  'cancelled',
];

export type StatusCount = { status: AppointmentStatus; count: number };
export type VetCount = { vetUserId: string; name: string; count: number };

export function countByStatus(items: readonly { status: AppointmentStatus }[]): StatusCount[] {
  return STATUS_ORDER.map((status) => ({
    status,
    count: items.filter((item) => item.status === status).length,
  })).filter((entry) => entry.count > 0);
}

export function countByVet(items: readonly { vetUserId: string; vetDisplayName: string }[]): VetCount[] {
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
  return [...byVet.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function lastDaysRange(days: number, now: Date = new Date()): { from: string; to: string } {
  const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return { from: from.toISOString(), to: now.toISOString() };
}
