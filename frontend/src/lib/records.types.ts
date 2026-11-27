import { type AllergyData, type CreateRecordBody, type PetRecord, type RecordKind } from '../api/generated';

export type RecordCategory = {
  id: 'clinical' | 'preventive' | 'medications' | 'diagnostics' | 'procedures' | 'measurements' | 'alerts';
  label: string;
  ownerLabel: string;
  kinds: readonly RecordKind[];
};

export type Allergy = Pick<AllergyData, 'substance' | 'severity'>;

export type AnyRecord = CreateRecordBody | PetRecord;
