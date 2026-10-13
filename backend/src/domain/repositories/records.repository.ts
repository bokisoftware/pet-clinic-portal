import { and, desc, eq, gte, isNull, lte, sql } from 'drizzle-orm'
import type { Db } from '../db.js'
import { owners } from '../schema/owners.js'
import { pets } from '../schema/pets.js'
import { records, type NewRecord, type RecordRow } from '../schema/records.js'
import { users } from '../schema/users.js'
import { inClinic } from './_scoped.js'

/** A vaccination whose next due date falls in a window, with what the reminder needs (section 12.6). */
export type VaccinationDue = {
  recordId: string
  clinicId: string
  petId: string
  petName: string
  vaccine: string
  nextDueAt: string
  ownerUserId: string
}

export interface RecordsRepo {
  create(row: NewRecord): Promise<RecordRow>
  findById(clinicId: string, recordId: string): Promise<RecordRow | undefined>
  /** Newest first. */
  listByPet(clinicId: string, petId: string, limit?: number): Promise<RecordRow[]>
  update(clinicId: string, recordId: string, patch: Partial<NewRecord>): Promise<RecordRow | undefined>
  /** Jobs only (section 12.6): vaccination records due in [from, to] (dates), pet not archived, owner active. */
  findVaccinationsDueAllClinics(from: string, to: string): Promise<VaccinationDue[]>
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

  async findVaccinationsDueAllClinics(from: string, to: string): Promise<VaccinationDue[]> {
    const nextDueAt = sql<string>`${records.data}->>'nextDueAt'`
    const vaccine = sql<string>`${records.data}->>'vaccine'`
    return this.db
      .select({
        recordId: records.id,
        clinicId: records.clinicId,
        petId: records.petId,
        petName: pets.name,
        vaccine,
        nextDueAt,
        ownerUserId: owners.userId,
      })
      .from(records)
      .innerJoin(pets, eq(pets.id, records.petId))
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(users, eq(users.id, owners.userId))
      .where(
        and(
          eq(records.kind, 'vaccination'),
          gte(nextDueAt, from),
          lte(nextDueAt, to),
          isNull(pets.archivedAt),
          eq(users.isActive, true),
        ),
      )
      .orderBy(nextDueAt, records.id)
  }
}
