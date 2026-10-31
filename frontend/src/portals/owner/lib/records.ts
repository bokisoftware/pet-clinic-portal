import type { RecordKind } from '../../../api/types'

export const RECORD_KIND_LABEL: Record<RecordKind, string> = {
  visit: 'Visit',
  vaccination: 'Vaccination',
  weight: 'Weight',
  medication: 'Medication',
  note: 'Note',
}

export const RECORD_KINDS: readonly RecordKind[] = ['visit', 'vaccination', 'weight', 'medication', 'note']

export const OWNER_RECORD_KINDS: readonly RecordKind[] = ['weight', 'medication', 'note']

export function isRecordKind(value: string | null): value is RecordKind {
  return value !== null && (RECORD_KINDS as readonly string[]).includes(value)
}

export const RECORD_KIND_FILTER_LABEL: Record<RecordKind, string> = {
  visit: 'Visits',
  vaccination: 'Vaccinations',
  weight: 'Weights',
  medication: 'Medications',
  note: 'Notes',
}
