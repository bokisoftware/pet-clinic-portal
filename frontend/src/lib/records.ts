import { formatCalendarDate } from '../api/format'
import type { RecordItem, RecordKind } from '../api/types'

export const RECORD_KINDS: readonly RecordKind[] = [
  'visit',
  'note',
  'vaccination',
  'medication',
  'lab',
  'imaging',
  'procedure',
  'weight',
  'allergy',
]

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
}

export type RecordCategory = {
  id: 'clinical' | 'preventive' | 'medications' | 'diagnostics' | 'procedures' | 'measurements' | 'alerts'
  label: string
  kinds: readonly RecordKind[]
}

export const RECORD_CATEGORIES: readonly RecordCategory[] = [
  { id: 'alerts', label: 'Alerts', kinds: ['allergy'] },
  { id: 'clinical', label: 'Clinical notes', kinds: ['visit', 'note'] },
  { id: 'diagnostics', label: 'Diagnostics', kinds: ['lab', 'imaging'] },
  { id: 'medications', label: 'Medications', kinds: ['medication'] },
  { id: 'preventive', label: 'Preventive care', kinds: ['vaccination'] },
  { id: 'procedures', label: 'Procedures', kinds: ['procedure'] },
  { id: 'measurements', label: 'Measurements', kinds: ['weight'] },
]

export function isRecordKind(value: unknown): value is RecordKind {
  return typeof value === 'string' && (RECORD_KINDS as readonly string[]).includes(value)
}

export function categoryOf(kind: RecordKind): RecordCategory {
  return RECORD_CATEGORIES.find((category) => category.kinds.includes(kind)) ?? RECORD_CATEGORIES[1]!
}

export function isCategoryId(value: unknown): value is RecordCategory['id'] {
  return RECORD_CATEGORIES.some((category) => category.id === value)
}

const MODALITY: Record<string, string> = {
  xray: 'X-ray',
  ultrasound: 'Ultrasound',
  ct: 'CT',
  mri: 'MRI',
  other: 'Imaging',
}

export function describeRecord(record: Pick<RecordItem, 'kind' | 'data'>): string {
  const d = record.data
  switch (record.kind) {
    case 'weight':
      return 'kg' in d ? `${d.kg} kg` : ''
    case 'vaccination':
      if (!('vaccine' in d)) return ''
      return d.nextDueAt ? `${d.vaccine}, next due ${formatCalendarDate(d.nextDueAt)}` : d.vaccine
    case 'medication':
      if (!('dosage' in d)) return ''
      return `${d.name}: ${d.dosage}${d.durationDays ? ` for ${d.durationDays} days` : ''}`
    case 'visit':
      return 'diagnosis' in d ? d.diagnosis : ''
    case 'lab':
      return 'test' in d ? `${d.test}: ${d.result}${d.unit ? ` ${d.unit}` : ''}` : ''
    case 'imaging':
      return 'modality' in d ? `${MODALITY[d.modality] ?? 'Imaging'}, ${d.region}` : ''
    case 'procedure':
      return 'procedure' in d ? d.procedure : ''
    case 'allergy':
      return 'substance' in d ? `Allergic to ${d.substance}` : ''
    default:
      return 'text' in d ? d.text : ''
  }
}

export function recordDetails(record: Pick<RecordItem, 'kind' | 'data'>): string[] {
  const d = record.data
  if ('medications' in d) {
    const lines = d.medications.map(
      (m) => `${m.name}: ${m.dosage}${m.durationDays ? `, ${m.durationDays} days` : ''}`,
    )
    if (d.followUpAt) lines.push(`Follow-up ${formatCalendarDate(d.followUpAt)}`)
    return lines
  }
  if ('test' in d)
    return d.referenceRange ? [`Reference ${d.referenceRange}${d.unit ? ` ${d.unit}` : ''}`] : []
  if ('findings' in d) return [d.findings]
  if ('procedure' in d) return d.notes ? [d.notes] : []
  if ('severity' in d) return [d.reaction ? `${d.reaction} (${d.severity})` : d.severity]
  return []
}

export function labFlag(record: Pick<RecordItem, 'kind' | 'data'>): 'low' | 'high' | null {
  const d = record.data
  if (record.kind !== 'lab' || !('test' in d)) return null
  return d.flag === 'low' || d.flag === 'high' ? d.flag : null
}

export function allergiesOf(records: readonly RecordItem[]): { substance: string; severity: string }[] {
  const seen = new Map<string, { substance: string; severity: string }>()
  for (const record of records) {
    const d = record.data
    if (record.kind !== 'allergy' || !('substance' in d)) continue
    seen.set(d.substance.trim().toLowerCase(), { substance: d.substance, severity: d.severity })
  }
  return [...seen.values()]
}
