import type { RecordItem } from '../../../api/types'

export type VaccinationState = 'overdue' | 'due' | 'current'

export type VaccinationDue = {
  petId: string
  vaccine: string
  givenAt: string
  nextDueAt: string
  state: VaccinationState
}

export const DUE_SOON_DAYS = 45

export function addDaysIso(dateIso: string, days: number): string {
  const date = new Date(`${dateIso}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function vaccinationStateOf(nextDueAt: string, today: string): VaccinationState {
  if (nextDueAt < today) return 'overdue'
  if (nextDueAt <= addDaysIso(today, DUE_SOON_DAYS)) return 'due'
  return 'current'
}

export function vaccinationsOf(records: RecordItem[], today: string): VaccinationDue[] {
  const latest = new Map<string, VaccinationDue>()
  for (const record of records) {
    if (record.kind !== 'vaccination' || !('vaccine' in record.data) || !record.data.nextDueAt) continue
    const key = record.data.vaccine.trim().toLowerCase()
    const known = latest.get(key)
    if (known && known.givenAt >= record.occurredAt) continue
    latest.set(key, {
      petId: record.petId,
      vaccine: record.data.vaccine.trim(),
      givenAt: record.occurredAt,
      nextDueAt: record.data.nextDueAt,
      state: vaccinationStateOf(record.data.nextDueAt, today),
    })
  }
  return [...latest.values()].sort((a, b) => a.nextDueAt.localeCompare(b.nextDueAt))
}

export function needsAttention(vaccination: VaccinationDue): boolean {
  return vaccination.state !== 'current'
}

export function groupByVisit(vaccinations: VaccinationDue[]): VaccinationDue[] {
  const groups = new Map<string, VaccinationDue>()
  for (const vaccination of vaccinations) {
    const key = `${vaccination.petId}|${vaccination.nextDueAt}`
    const group = groups.get(key)
    groups.set(key, group ? { ...group, vaccine: `${group.vaccine}, ${vaccination.vaccine}` } : vaccination)
  }
  return [...groups.values()]
}
