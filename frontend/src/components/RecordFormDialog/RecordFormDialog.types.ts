import type { Control } from 'react-hook-form';
import {
  type CreateRecordBody,
  type NoteFormat,
  type PetSpecies,
  type RecordKind,
  type AllergySeverity,
  type ImagingModality,
  type LabFlag,
} from '../../api/generated';

export type RecordFormValues = {
  kind: RecordKind;
  occurredAt: string;
  kg: string;
  vaccine: string;
  nextDueAt: string;
  name: string;
  dosage: string;
  durationDays: string;
  diagnosis: string;
  medications: MedicationRow[];
  followUpAt: string;
  text: string;
  test: string;
  result: string;
  unit: string;
  referenceRange: string;
  flag: LabFlag | '';
  modality: ImagingModality;
  region: string;
  findings: string;
  procedure: string;
  notes: string;
  substance: string;
  reaction: string;
  severity: AllergySeverity;
};

export type MedicationRow = { name: string; dosage: string; durationDays: string };

export type ChoiceField = keyof Pick<RecordFormValues, 'flag' | 'modality' | 'severity'>;

export type TextFieldName = {
  [K in keyof RecordFormValues]: RecordFormValues[K] extends string ? K : never;
}[keyof RecordFormValues];

export type RecordControl = Control<RecordFormValues>;

export type ChoiceOption = { value: string; label: string };

export type Props = {
  open: boolean;
  kinds: readonly RecordKind[];
  onSubmit: (body: CreateRecordBody) => Promise<void>;
  onClose: () => void;
  onRefine?: ((notes: string, format: NoteFormat) => Promise<string>) | undefined;
  species?: PetSpecies | undefined;
};

export type RefinableField = 'text' | 'findings' | 'notes';
