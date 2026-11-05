import type { RecordFormValues, ChoiceOption } from './RecordFormDialog.types';
import { ImagingModality, LabFlag, AllergySeverity } from '../../api/generated';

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

export const MODALITY_LABEL: Record<ImagingModality, string> = {
  xray: 'X-ray',
  ultrasound: 'Ultrasound',
  ct: 'CT',
  mri: 'MRI',
  other: 'Other',
};

export const FLAG_LABEL: Record<LabFlag, string> = { low: 'Low', normal: 'Normal', high: 'High' };

export const SEVERITY_LABEL: Record<AllergySeverity, string> = {
  mild: 'Mild',
  moderate: 'Moderate',
  severe: 'Severe',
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
