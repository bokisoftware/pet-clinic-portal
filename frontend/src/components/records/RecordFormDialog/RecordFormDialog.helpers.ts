import type { FieldPath } from 'react-hook-form';
import type { RecordFormValues } from './RecordFormDialog.types';
import type {
  CreateRecordBody,
  VaccinationData,
  MedicationData,
  VisitData,
  RecordKind,
} from '../../../api/generated';
import { nowLocalInput } from '../../../lib/format';
import { KIND_FIELDS } from './RecordFormDialog.constants';

export function toRecordInput(v: RecordFormValues): CreateRecordBody {
  const occurredAt = v.occurredAt ? new Date(v.occurredAt).toISOString() : '';
  switch (v.kind) {
    case 'weight':
      return { kind: 'weight', occurredAt, data: { kg: Number(v.kg) } };
    case 'vaccination': {
      const data: VaccinationData = { vaccine: v.vaccine.trim() };
      if (v.nextDueAt) data.nextDueAt = v.nextDueAt;
      return { kind: 'vaccination', occurredAt, data };
    }
    case 'medication': {
      const data: MedicationData = {
        name: v.name.trim(),
        dosage: v.dosage.trim(),
      };
      if (v.durationDays) data.durationDays = Number(v.durationDays);
      return { kind: 'medication', occurredAt, data };
    }
    case 'visit': {
      const data: VisitData = {
        diagnosis: v.diagnosis.trim(),
        medications: v.medications.map((m) =>
          m.durationDays
            ? { name: m.name.trim(), dosage: m.dosage.trim(), durationDays: Number(m.durationDays) }
            : { name: m.name.trim(), dosage: m.dosage.trim() },
        ),
      };
      if (v.followUpAt) data.followUpAt = v.followUpAt;
      return { kind: 'visit', occurredAt, data };
    }
    case 'lab':
      return {
        kind: 'lab',
        occurredAt,
        data: {
          test: v.test.trim(),
          result: v.result.trim(),
          ...(v.unit.trim() ? { unit: v.unit.trim() } : {}),
          ...(v.referenceRange.trim() ? { referenceRange: v.referenceRange.trim() } : {}),
          ...(v.flag ? { flag: v.flag } : {}),
        },
      };
    case 'imaging':
      return {
        kind: 'imaging',
        occurredAt,
        data: { modality: v.modality, region: v.region.trim(), findings: v.findings.trim() },
      };
    case 'procedure':
      return {
        kind: 'procedure',
        occurredAt,
        data: { procedure: v.procedure.trim(), ...(v.notes.trim() ? { notes: v.notes.trim() } : {}) },
      };
    case 'allergy':
      return {
        kind: 'allergy',
        occurredAt,
        data: {
          substance: v.substance.trim(),
          severity: v.severity,
          ...(v.reaction.trim() ? { reaction: v.reaction.trim() } : {}),
        },
      };
    case 'note':
      return { kind: 'note', occurredAt, data: { text: v.text.trim() } };
  }
}

export const emptyValues = (kind: RecordKind): RecordFormValues => ({
  kind,
  occurredAt: nowLocalInput(),
  kg: '',
  vaccine: '',
  nextDueAt: '',
  name: '',
  dosage: '',
  durationDays: '',
  diagnosis: '',
  medications: [],
  followUpAt: '',
  text: '',
  test: '',
  result: '',
  unit: '',
  referenceRange: '',
  flag: '',
  modality: 'xray',
  region: '',
  findings: '',
  procedure: '',
  notes: '',
  substance: '',
  reaction: '',
  severity: 'moderate',
});

function shownField(name: string, kind: RecordKind): name is FieldPath<RecordFormValues> {
  const [head] = name.split('.');
  return head === 'occurredAt' || KIND_FIELDS[kind].some((field) => field === head);
}

export function recordField(
  path: readonly PropertyKey[],
  values: RecordFormValues,
): FieldPath<RecordFormValues> | undefined {
  const name = (path[0] === 'data' ? path.slice(1) : path).map(String).join('.');
  return shownField(name, values.kind) ? name : undefined;
}
