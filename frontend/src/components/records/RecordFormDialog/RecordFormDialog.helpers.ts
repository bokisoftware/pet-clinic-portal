import type { FieldPath, UseFormSetError } from 'react-hook-form';
import { fieldErrorsOf, isProblem } from '../../../api/problems';
import type { RecordBuilders, RecordFormValues } from './RecordFormDialog.types';
import type { CreateRecordBody, MedicationData, RecordKind } from '../../../api/generated';
import { nowLocalInput } from '../../../lib/format';
import { KIND_FIELDS } from './RecordFormDialog.constants';

function optional<K extends string>(key: K, value: string): Partial<Record<K, string>> {
  const trimmed = value.trim();
  const result: Partial<Record<K, string>> = {};
  if (trimmed) result[key] = trimmed;
  return result;
}

function visitMedication(medication: RecordFormValues['medications'][number]) {
  const base = { name: medication.name.trim(), dosage: medication.dosage.trim() };
  return medication.durationDays ? { ...base, durationDays: Number(medication.durationDays) } : base;
}

const BUILDERS: RecordBuilders = {
  weight: (values, occurredAt) => ({ kind: 'weight', occurredAt, data: { kg: Number(values.kg) } }),
  vaccination: (values, occurredAt) => ({
    kind: 'vaccination',
    occurredAt,
    data: { vaccine: values.vaccine.trim(), ...optional('nextDueAt', values.nextDueAt) },
  }),
  medication: (values, occurredAt) => {
    const data: MedicationData = { name: values.name.trim(), dosage: values.dosage.trim() };
    if (values.durationDays) data.durationDays = Number(values.durationDays);
    return { kind: 'medication', occurredAt, data };
  },
  visit: (values, occurredAt) => ({
    kind: 'visit',
    occurredAt,
    data: {
      diagnosis: values.diagnosis.trim(),
      medications: values.medications.map(visitMedication),
      ...optional('followUpAt', values.followUpAt),
    },
  }),
  lab: (values, occurredAt) => ({
    kind: 'lab',
    occurredAt,
    data: {
      test: values.test.trim(),
      result: values.result.trim(),
      ...optional('unit', values.unit),
      ...optional('referenceRange', values.referenceRange),
      ...(values.flag ? { flag: values.flag } : {}),
    },
  }),
  imaging: (values, occurredAt) => ({
    kind: 'imaging',
    occurredAt,
    data: { modality: values.modality, region: values.region.trim(), findings: values.findings.trim() },
  }),
  procedure: (values, occurredAt) => ({
    kind: 'procedure',
    occurredAt,
    data: { procedure: values.procedure.trim(), ...optional('notes', values.notes) },
  }),
  allergy: (values, occurredAt) => ({
    kind: 'allergy',
    occurredAt,
    data: {
      substance: values.substance.trim(),
      severity: values.severity,
      ...optional('reaction', values.reaction),
    },
  }),
  note: (values, occurredAt) => ({
    kind: 'note',
    occurredAt,
    data: values.shared ? { text: values.text.trim(), shared: true } : { text: values.text.trim() },
  }),
};

export function occurredAtOf(day: string, now: Date): string {
  if (!day) return '';
  if (day.length > 10) return new Date(day).toISOString();
  if (day === localDay(now)) return now.toISOString();
  return new Date(`${day}T12:00`).toISOString();
}

function localDay(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function toRecordInput(values: RecordFormValues): CreateRecordBody {
  const occurredAt = occurredAtOf(values.occurredAt, new Date());
  return BUILDERS[values.kind](values, occurredAt);
}

export const emptyValues = (kind: RecordKind): RecordFormValues => ({
  kind,
  occurredAt: nowLocalInput().slice(0, 10),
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
  shared: false,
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

export function showServerErrors(
  setError: UseFormSetError<RecordFormValues>,
  values: RecordFormValues,
  err: unknown,
) {
  const details = fieldErrorsOf(err);
  let shown = false;
  for (const detail of details) {
    const field = recordField(detail.path.split('.'), values);
    if (!field) continue;
    setError(field, { message: detail.message });
    shown = true;
  }
  if (!shown)
    setError('root', {
      message:
        isProblem(err) && details.length === 0
          ? err.detail
          : 'Saving failed. Check the fields and try again.',
    });
}
