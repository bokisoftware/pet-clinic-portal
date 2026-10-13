import type { RecordsRepo } from '../../src/domain/repositories/records.repository.js'
import type { NewRecord, RecordRow } from '../../src/domain/schema/records.js'
import { stripUndefined } from './clinics.repository.js'
import { baseRow } from './ids.js'

export function materializeRecord(row: NewRecord): RecordRow {
  const base = baseRow()
  return {
    id: row.id ?? base.id,
    petId: row.petId,
    clinicId: row.clinicId,
    authorUserId: row.authorUserId,
    kind: row.kind,
    occurredAt: row.occurredAt,
    data: row.data,
    summary: row.summary ?? null,
    createdAt: row.createdAt ?? base.createdAt,
    updatedAt: row.updatedAt ?? base.updatedAt,
  }
}

export class FakeRecordsRepository implements RecordsRepo {
  rows: RecordRow[] = []

  async create(row: NewRecord): Promise<RecordRow> {
    const created = materializeRecord(row)
    this.rows.push(created)
    return created
  }
  async findById(clinicId: string, recordId: string): Promise<RecordRow | undefined> {
    return this.rows.find((r) => r.clinicId === clinicId && r.id === recordId)
  }
  async listByPet(clinicId: string, petId: string, limit = 500): Promise<RecordRow[]> {
    return this.rows
      .filter((r) => r.clinicId === clinicId && r.petId === petId)
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
      .slice(0, limit)
  }
  async update(
    clinicId: string,
    recordId: string,
    patch: Partial<NewRecord>,
  ): Promise<RecordRow | undefined> {
    const idx = this.rows.findIndex((r) => r.clinicId === clinicId && r.id === recordId)
    const current = this.rows[idx]
    if (!current) return undefined
    const updated = materializeRecord({ ...current, ...stripUndefined(patch), id: current.id })
    this.rows[idx] = updated
    return updated
  }
}
