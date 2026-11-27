import type { ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import {
  type PetSpecies,
  type RecordKind,
  type AllergySeverity,
  type ImagingModality,
  type LabFlag,
  type CreateRecordBody,
} from '../../../api/generated';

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
  shared: boolean;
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
  petId: string;
  kinds: readonly RecordKind[];
  onClose: () => void;
  canRefine?: boolean | undefined;
  species?: PetSpecies | undefined;
};

export type RefinableField = 'text' | 'findings' | 'notes';

type RecordBody<K extends RecordKind> = Extract<CreateRecordBody, { kind: K }>;

export type RecordBuilders = {
  [K in RecordKind]: (values: RecordFormValues, occurredAt: string) => RecordBody<K>;
};

export type KindFieldsProps = {
  kind: RecordKind;
  control: RecordControl;
  species?: PetSpecies | undefined;
  refineAction: (name: RefinableField) => ReactNode;
};
