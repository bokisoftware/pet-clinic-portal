import type { RecordFormValues, ChoiceOption } from './RecordFormDialog.types';
import { ImagingModality, LabFlag, AllergySeverity } from '../../api/generated';
import { FLAG_LABEL, MODALITY_LABEL, SEVERITY_LABEL } from '../../lib/records';

export const FIELD_FOR_PATH: Partial<Record<string, keyof RecordFormValues>> = {
  occurredAt: 'occurredAt',
  kg: 'kg',
  vaccine: 'vaccine',
  nextDueAt: 'nextDueAt',
  name: 'name',
  dosage: 'dosage',
  durationDays: 'durationDays',
  diagnosis: 'diagnosis',
  followUpAt: 'followUpAt',
  text: 'text',
  test: 'test',
  result: 'result',
  unit: 'unit',
  referenceRange: 'referenceRange',
  region: 'region',
  findings: 'findings',
  procedure: 'procedure',
  notes: 'notes',
  substance: 'substance',
  reaction: 'reaction',
};

export const MODALITIES: ChoiceOption[] = Object.values(ImagingModality).map((value) => ({
  value,
  label: MODALITY_LABEL[value],
}));

export const LAB_FLAGS: ChoiceOption[] = [
  { value: '', label: '—' },
  ...Object.values(LabFlag).map((value) => ({ value, label: FLAG_LABEL[value] })),
];

export const SEVERITIES: ChoiceOption[] = Object.values(AllergySeverity).map((value) => ({
  value,
  label: SEVERITY_LABEL[value],
}));
