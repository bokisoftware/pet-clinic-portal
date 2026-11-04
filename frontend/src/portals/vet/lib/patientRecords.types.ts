import type { CreateRecordBody, RecordKind } from '../../../api/generated/portal';

export type VaccinationState = 'overdue' | 'due' | 'current' | 'none';

export type VaccinationStatus = {
  vaccine: string;
  givenAt: string;
  nextDueAt: string | null;
  state: VaccinationState;
};

export type RecordCandidate = { kind: RecordKind; occurredAt: string; input: CreateRecordBody };

export type Fields = Record<string, unknown>;
