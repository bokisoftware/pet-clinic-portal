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

export function toRecordInput(values: RecordFormValues): CreateRecordBody {
  const occurredAt = values.occurredAt ? new Date(values.occurredAt).toISOString() : '';
  switch (values.kind) {
    case 'weight':
      return { kind: 'weight', occurredAt, data: { kg: Number(values.kg) } };
    case 'vaccination': {
      const data: VaccinationData = { vaccine: values.vaccine.trim() };
      if (values.nextDueAt) data.nextDueAt = values.nextDueAt;
      return { kind: 'vaccination', occurredAt, data };
    }
    case 'medication': {
      const data: MedicationData = {
        name: values.name.trim(),
        dosage: values.dosage.trim(),
      };
      if (values.durationDays) data.durationDays = Number(values.durationDays);
      return { kind: 'medication', occurredAt, data };
    }
    case 'visit': {
      const data: VisitData = {
        diagnosis: values.diagnosis.trim(),
        medications: values.medications.map((medication) =>
          medication.durationDays
            ? {
                name: medication.name.trim(),
                dosage: medication.dosage.trim(),
                durationDays: Number(medication.durationDays),
              }
            : { name: medication.name.trim(), dosage: medication.dosage.trim() },
        ),
      };
      if (values.followUpAt) data.followUpAt = values.followUpAt;
      return { kind: 'visit', occurredAt, data };
    }
    case 'lab':
      return {
        kind: 'lab',
        occurredAt,
        data: {
          test: values.test.trim(),
          result: values.result.trim(),
          ...(values.unit.trim() ? { unit: values.unit.trim() } : {}),
          ...(values.referenceRange.trim() ? { referenceRange: values.referenceRange.trim() } : {}),
          ...(values.flag ? { flag: values.flag } : {}),
        },
      };
    case 'imaging':
      return {
        kind: 'imaging',
        occurredAt,
        data: { modality: values.modality, region: values.region.trim(), findings: values.findings.trim() },
      };
    case 'procedure':
      return {
        kind: 'procedure',
        occurredAt,
        data: {
          procedure: values.procedure.trim(),
          ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
        },
      };
    case 'allergy':
      return {
        kind: 'allergy',
        occurredAt,
        data: {
          substance: values.substance.trim(),
          severity: values.severity,
          ...(values.reaction.trim() ? { reaction: values.reaction.trim() } : {}),
        },
      };
    case 'note':
      return { kind: 'note', occurredAt, data: { text: values.text.trim() } };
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
