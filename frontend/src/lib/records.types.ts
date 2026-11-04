import { type RecordKind, type AllergyData } from '../api/generated/portal';

export type RecordCategory = {
  id: 'clinical' | 'preventive' | 'medications' | 'diagnostics' | 'procedures' | 'measurements' | 'alerts';
  label: string;
  kinds: readonly RecordKind[];
};

export type Allergy = Pick<AllergyData, 'substance' | 'severity'>;
