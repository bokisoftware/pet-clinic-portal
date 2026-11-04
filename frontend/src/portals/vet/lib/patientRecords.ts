import { isRecordKind, RECORD_KINDS, describeRecord } from '../../../lib/records';
import type { CreateRecordBody, PetRecord, RecordKind } from '../../../api/generated/portal';
import { DAY_MS } from '../../../lib/format';

export const VET_RECORD_KINDS: readonly RecordKind[] = RECORD_KINDS;

export type VaccinationState = 'overdue' | 'due' | 'current' | 'none';

export type VaccinationStatus = {
  vaccine: string;
  givenAt: string;
  nextDueAt: string | null;
  state: VaccinationState;
};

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

export type RecordCandidate = { kind: RecordKind; occurredAt: string; input: CreateRecordBody };

type Fields = Record<string, unknown>;

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

function positiveNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function isoDate(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function medicationOf(value: unknown): { name: string; dosage: string; durationDays?: number } | null {
  if (!isFields(value)) return null;
  const name = text(value['name']);
  const dosage = text(value['dosage']);
  if (!name || !dosage) return null;
  const days = positiveNumber(value['durationDays']);
  return days ? { name, dosage, durationDays: Math.round(days) } : { name, dosage };
}

function dataOf(kind: RecordKind, data: Fields): CreateRecordBody['data'] | null {
  switch (kind) {
    case 'weight': {
      const kg = positiveNumber(data['kg']);
      return kg ? { kg } : null;
    }
    case 'vaccination': {
      const vaccine = text(data['vaccine']);
      if (!vaccine) return null;
      const nextDueAt = isoDate(data['nextDueAt']);
      return nextDueAt ? { vaccine, nextDueAt } : { vaccine };
    }
    case 'medication':
      return medicationOf(data);
    case 'visit': {
      const diagnosis = text(data['diagnosis']);
      if (!diagnosis) return null;
      const raw = Array.isArray(data['medications']) ? data['medications'] : [];
      const medications = raw.map(medicationOf).filter((m) => m !== null);
      const followUpAt = isoDate(data['followUpAt']);
      return followUpAt ? { diagnosis, medications, followUpAt } : { diagnosis, medications };
    }
    case 'note': {
      const note = text(data['text']);
      return note ? { text: note } : null;
    }
    case 'lab': {
      const test = text(data['test']);
      const result = text(data['result']);
      if (!test || !result) return null;
      const flag = data['flag'];
      return {
        test,
        result,
        ...optional('unit', text(data['unit'])),
        ...optional('referenceRange', text(data['referenceRange'])),
        ...(flag === 'low' || flag === 'normal' || flag === 'high' ? { flag } : {}),
      };
    }
    case 'imaging': {
      const region = text(data['region']);
      const findings = text(data['findings']);
      if (!region || !findings) return null;
      const modality = data['modality'];
      return {
        modality:
          modality === 'xray' || modality === 'ultrasound' || modality === 'ct' || modality === 'mri'
            ? modality
            : 'other',
        region,
        findings,
      };
    }
    case 'procedure': {
      const procedure = text(data['procedure']);
      return procedure ? { procedure, ...optional('notes', text(data['notes'])) } : null;
    }
    case 'allergy': {
      const substance = text(data['substance']);
      if (!substance) return null;
      const severity = data['severity'];
      return {
        substance,
        severity: severity === 'mild' || severity === 'severe' ? severity : 'moderate',
        ...optional('reaction', text(data['reaction'])),
      };
    }
  }
}

function optional<K extends string>(key: K, value: string | null): Partial<Record<K, string>> {
  return value ? ({ [key]: value } as Record<K, string>) : {};
}

export function toCandidate(raw: Fields): RecordCandidate | null {
  const kind = raw['kind'];
  const day = isoDate(raw['occurredAt']);
  const data = raw['data'];
  if (!isRecordKind(kind) || !day || !isFields(data)) return null;
  const parsed = dataOf(kind, data);
  if (!parsed) return null;
  const occurredAt = new Date(`${day}T12:00:00`).toISOString();
  return { kind, occurredAt: day, input: { kind, occurredAt, data: parsed } };
}

export function describeData(input: CreateRecordBody): string {
  return describeRecord(input);
}
