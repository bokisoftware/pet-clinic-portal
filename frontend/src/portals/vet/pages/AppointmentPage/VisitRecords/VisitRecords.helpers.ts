import type { Appointment, PetRecord } from '../../../../../api/generated';

const BEFORE_MS = 12 * 60 * 60 * 1000;
const AFTER_MS = 24 * 60 * 60 * 1000;

export function recordedAtVisit(records: PetRecord[], visit: Appointment, now: number): PetRecord[] {
  const start = Date.parse(visit.startsAt);
  const from = Math.min(start, now) - BEFORE_MS;
  return records.filter((record) => {
    const at = Date.parse(record.occurredAt);
    return !record.byOwner && at >= from && at <= start + AFTER_MS;
  });
}
