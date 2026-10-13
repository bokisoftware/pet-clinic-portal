import { desc, eq } from 'drizzle-orm'
import type { Db } from '../db.js'
import { records, type NewRecord, type RecordRow } from '../schema/records.js'
import { inClinic } from './_scoped.js'

export interface RecordsRepo {
  create(row: NewRecord): Promise<RecordRow>
  findById(clinicId: string, recordId: string): Promise<RecordRow | undefined>
  /** Newest first. */
  listByPet(clinicId: string, petId: string, limit?: number): Promise<RecordRow[]>
  update(clinicId: string, recordId: string, patch: Partial<NewRecord>): Promise<RecordRow | undefined>
}

export class RecordsRepository implements RecordsRepo {
  constructor(private readonly db: Db) {}

  async create(row: NewRecord): Promise<RecordRow> {
    const [created] = await this.db.insert(records).values(row).returning()
    if (!created) throw new Error('insert returned no row')
    return created
  }

  async findById(clinicId: string, recordId: string): Promise<RecordRow | undefined> {
    const [row] = await this.db
      .select()
      .from(records)
      .where(inClinic(records, clinicId, eq(records.id, recordId)))
      .limit(1)
    return row
  }

  async listByPet(clinicId: string, petId: string, limit = 500): Promise<RecordRow[]> {
    return this.db
      .select()
      .from(records)
      .where(inClinic(records, clinicId, eq(records.petId, petId)))
      .orderBy(desc(records.occurredAt), desc(records.createdAt))
      .limit(limit)
  }

  async update(
    clinicId: string,
    recordId: string,
    patch: Partial<NewRecord>,
  ): Promise<RecordRow | undefined> {
    const [updated] = await this.db
      .update(records)
      .set(patch)
      .where(inClinic(records, clinicId, eq(records.id, recordId)))
      .returning()
    return updated
  }
}
