import { formatCalendarDate, formatKg } from './format';
import {
  RecordKind,
  type AllergySeverity,
  type ImagingModality,
  type LabFlag,
  type PetRecord,
} from '../api/generated';
import { type AllergyData, type CreateRecordBody } from '../api/generated';

export type RecordCategory = {
  id: 'clinical' | 'preventive' | 'medications' | 'diagnostics' | 'procedures' | 'measurements' | 'alerts';
  label: string;
  ownerLabel: string;
  kinds: readonly RecordKind[];
};

export type Allergy = Pick<AllergyData, 'substance' | 'severity'>;

export type AnyRecord = CreateRecordBody | PetRecord;

export const RECORD_KINDS = Object.values(RecordKind);

export const RECORD_KIND_LABEL: Record<RecordKind, string> = {
  visit: 'Visit',
  note: 'Note',
  vaccination: 'Vaccination',
  medication: 'Medication',
  lab: 'Lab result',
  imaging: 'Imaging',
  procedure: 'Procedure',
  weight: 'Weight',
  allergy: 'Allergy',
};

export const RECORD_CATEGORIES: readonly RecordCategory[] = [
  { id: 'alerts', label: 'Alerts', ownerLabel: 'Allergies', kinds: ['allergy'] },
  { id: 'clinical', label: 'Clinical notes', ownerLabel: 'Notes', kinds: ['visit', 'note'] },
  { id: 'diagnostics', label: 'Diagnostics', ownerLabel: 'Tests', kinds: ['lab', 'imaging'] },
  { id: 'medications', label: 'Medications', ownerLabel: 'Medication', kinds: ['medication'] },
  { id: 'preventive', label: 'Preventive care', ownerLabel: 'Vaccines', kinds: ['vaccination'] },
  { id: 'procedures', label: 'Procedures', ownerLabel: 'Procedures', kinds: ['procedure'] },
  { id: 'measurements', label: 'Measurements', ownerLabel: 'Weight', kinds: ['weight'] },
];

export function isCategoryId(value: unknown): value is RecordCategory['id'] {
  return RECORD_CATEGORIES.some((category) => category.id === value);
}

export const MODALITY_LABEL: Record<ImagingModality, string> = {
  xray: 'X-ray',
  ultrasound: 'Ultrasound',
  ct: 'CT',
  mri: 'MRI',
  other: 'Other imaging',
};

export const FLAG_LABEL: Record<LabFlag, string> = { low: 'Low', normal: 'Normal', high: 'High' };

export const SEVERITY_LABEL: Record<AllergySeverity, string> = {
  mild: 'Mild',
  moderate: 'Moderate',
  severe: 'Severe',
};

export function describeRecord(record: AnyRecord): string {
  switch (record.kind) {
    case 'weight':
      return formatKg(record.data.kg);
    case 'vaccination':
      return record.data.nextDueAt
        ? `${record.data.vaccine}, next due ${formatCalendarDate(record.data.nextDueAt)}`
        : record.data.vaccine;
    case 'medication': {
      const { name, dosage, durationDays } = record.data;
      return `${name}: ${dosage}${durationDays ? ` for ${durationDays} days` : ''}`;
    }
    case 'visit':
      return record.data.diagnosis;
    case 'lab': {
      const { test, result, unit } = record.data;
      return `${test}: ${result}${unit ? ` ${unit}` : ''}`;
    }
    case 'imaging':
      return `${MODALITY_LABEL[record.data.modality]}, ${record.data.region}`;
    case 'procedure':
      return record.data.procedure;
    case 'allergy':
      return `Allergic to ${record.data.substance}`;
    case 'note':
      return record.data.text;
  }
}

export function recordDetails(record: AnyRecord): string[] {
  switch (record.kind) {
    case 'visit': {
      const lines = record.data.medications.map(
        (medication) =>
          `${medication.name}: ${medication.dosage}${medication.durationDays ? `, ${medication.durationDays} days` : ''}`,
      );
      if (record.data.followUpAt) lines.push(`Follow-up ${formatCalendarDate(record.data.followUpAt)}`);
      return lines;
    }
    case 'lab': {
      const { referenceRange, unit } = record.data;
      return referenceRange ? [`Reference ${referenceRange}${unit ? ` ${unit}` : ''}`] : [];
    }
    case 'imaging':
      return [record.data.findings];
    case 'procedure':
      return record.data.notes ? [record.data.notes] : [];
    case 'allergy': {
      const { reaction, severity } = record.data;
      return [reaction ? `${reaction} (${severity})` : severity];
    }
    default:
      return [];
  }
}

export function labFlag(record: AnyRecord): Extract<LabFlag, 'low' | 'high'> | null {
  if (record.kind !== 'lab') return null;
  const { flag } = record.data;
  return flag === 'low' || flag === 'high' ? flag : null;
}

export function allergiesOf(records: readonly PetRecord[]): Allergy[] {
  const seen = new Map<string, Allergy>();
  for (const record of records) {
    if (record.kind !== 'allergy') continue;
    const { substance, severity } = record.data;
    seen.set(substance.trim().toLowerCase(), { substance, severity });
  }
  return [...seen.values()];
}

export function ownerTitle(record: AnyRecord): string {
  if (record.kind === 'vaccination') return vaccineName(record.data.vaccine);
  if (record.kind !== 'lab') return describeRecord(record);
  const flag = labFlag(record);
  return `${record.data.test}: ${flag ?? 'in range'}`;
}

const VACCINE_NAMES: Record<string, string> = {
  DHPP: 'Distemper, hepatitis, parvovirus, parainfluenza',
  DHP: 'Distemper, hepatitis, parvovirus',
  FVRCP: 'Cat flu and panleukopenia',
  FELV: 'Feline leukaemia',
  RHDV: 'Rabbit haemorrhagic disease',
};

export function vaccineName(code: string): string {
  return code
    .split(',')
    .map((part) => VACCINE_NAMES[part.trim().toUpperCase()] ?? part.trim())
    .join(', ');
}
