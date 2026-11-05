import type { RecordKind } from '../../../api/generated';
import type { ChoiceOption, RecordFormValues } from './RecordFormDialog.types';
import { ImagingModality, LabFlag, AllergySeverity } from '../../../api/generated';
import { FLAG_LABEL, MODALITY_LABEL, SEVERITY_LABEL } from '../../../lib/records';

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

export const KIND_FIELDS: Record<RecordKind, readonly (keyof RecordFormValues)[]> = {
  weight: ['kg'],
  vaccination: ['vaccine', 'nextDueAt'],
  medication: ['name', 'dosage', 'durationDays'],
  visit: ['diagnosis', 'medications', 'followUpAt'],
  note: ['text'],
  lab: ['test', 'result', 'unit', 'referenceRange', 'flag'],
  imaging: ['modality', 'region', 'findings'],
  procedure: ['procedure', 'notes'],
  allergy: ['substance', 'reaction', 'severity'],
};
