import type { CreateRecordBody, NoteFormat, PetSpecies, RecordKind } from '../../api/generated/portal';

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
  medications: { name: string; dosage: string; durationDays: string }[];
  followUpAt: string;
  text: string;
  test: string;
  result: string;
  unit: string;
  referenceRange: string;
  flag: '' | 'low' | 'normal' | 'high';
  modality: 'xray' | 'ultrasound' | 'ct' | 'mri' | 'other';
  region: string;
  findings: string;
  procedure: string;
  notes: string;
  substance: string;
  reaction: string;
  severity: 'mild' | 'moderate' | 'severe';
};

export type Props = {
  open: boolean;
  kinds: readonly RecordKind[];
  onSubmit: (body: CreateRecordBody) => Promise<void>;
  onClose: () => void;
  onRefine?: ((notes: string, format: NoteFormat) => Promise<string>) | undefined;
  species?: PetSpecies | undefined;
};

export type RefinableField = 'text' | 'findings' | 'notes';
