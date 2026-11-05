import { RECORD_KINDS, describeRecord } from '../../../lib/records';
import type { CreateRecordBody, PetRecord, RecordKind } from '../../../api/generated/portal';
import type { RecordCandidate as ExtractedRecord } from '../../../api/generated/insights';
import { zCreateRecordBody } from '../../../api/generated/portal/zod.gen';
import { withoutNulls } from '../../../lib/withoutNulls';
import { DAY_MS } from '../../../lib/format';
import type { VaccinationState, VaccinationStatus, RecordCandidate } from './patientRecords.types';

export const VET_RECORD_KINDS: readonly RecordKind[] = RECORD_KINDS;

const DUE_SOON_DAYS = 30;

export function vaccinationStatuses(records: PetRecord[], today: Date = new Date()): VaccinationStatus[] {
  const latest = new Map<string, VaccinationStatus>();
  for (const record of records) {
    if (record.kind !== 'vaccination' || !('vaccine' in record.data)) continue;
    const key = record.data.vaccine.trim().toLowerCase();
    const known = latest.get(key);
    if (known && Date.parse(known.givenAt) >= Date.parse(record.occurredAt)) continue;
    const nextDueAt = record.data.nextDueAt ?? null;
    latest.set(key, {
      vaccine: record.data.vaccine,
      givenAt: record.occurredAt,
      nextDueAt,
      state: stateOf(nextDueAt, today),
    });
  }
  const order: Record<VaccinationState, number> = { overdue: 0, due: 1, current: 2, none: 3 };
  return [...latest.values()].sort(
    (a, b) =>
      order[a.state] - order[b.state] ||
      (a.nextDueAt ?? '9999').localeCompare(b.nextDueAt ?? '9999') ||
      a.vaccine.localeCompare(b.vaccine),
  );
}

function stateOf(nextDueAt: string | null, today: Date): VaccinationState {
  if (!nextDueAt) return 'none';
  const due = Date.parse(`${nextDueAt}T00:00:00`);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (due < start) return 'overdue';
  if (due - start <= DUE_SOON_DAYS * DAY_MS) return 'due';
  return 'current';
}

export function toCandidate(extracted: ExtractedRecord): RecordCandidate | null {
  const occurredAt = new Date(`${extracted.occurredAt}T12:00:00`).toISOString();
  const parsed = zCreateRecordBody.safeParse({
    kind: extracted.kind,
    occurredAt,
    data: withoutNulls(extracted.data),
  });
  return parsed.success
    ? { kind: parsed.data.kind, occurredAt: extracted.occurredAt, input: parsed.data }
    : null;
}

export function describeData(input: CreateRecordBody): string {
  return describeRecord(input);
}
