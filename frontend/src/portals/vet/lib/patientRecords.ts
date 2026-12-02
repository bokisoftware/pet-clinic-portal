import { RECORD_KINDS, describeRecord } from '../../../utils/records';
import type {
  CreateRecordBody,
  PetRecord,
  RecordKind,
  RecordCandidate as ExtractedRecord,
} from '../../../api/generated';
import { DAY_MS } from '../../../utils/format';

type VaccinationState = 'overdue' | 'due' | 'current' | 'none';

export type VaccinationStatus = {
  vaccine: string;
  givenAt: string;
  nextDueAt: string | null;
  state: VaccinationState;
};

export type RecordCandidate = { kind: RecordKind; occurredAt: string; input: CreateRecordBody };

export const VET_RECORD_KINDS: readonly RecordKind[] = RECORD_KINDS;

const DUE_SOON_DAYS = 30;

export function vaccinationStatuses(records: PetRecord[], today: Date = new Date()): VaccinationStatus[] {
  const latest = new Map<string, VaccinationStatus>();
  for (const record of records) {
    if (record.kind !== 'vaccination') continue;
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
    (first, second) =>
      order[first.state] - order[second.state] ||
      (first.nextDueAt ?? '9999').localeCompare(second.nextDueAt ?? '9999') ||
      first.vaccine.localeCompare(second.vaccine),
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

export function toCandidate(extracted: ExtractedRecord): RecordCandidate {
  const occurredAt = new Date(`${extracted.occurredAt}T12:00:00`).toISOString();
  return {
    kind: extracted.kind,
    occurredAt: extracted.occurredAt,
    input: { ...extracted, occurredAt },
  };
}

export function describeData(input: CreateRecordBody): string {
  return describeRecord(input);
}
