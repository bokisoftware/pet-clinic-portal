import { recordExplanations } from '../../db/schema/record-explanations.js';
import { and, desc, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { owners } from '../../db/schema/owners.js';
import { pets } from '../../db/schema/pets.js';
import { recordRow, records, type NewRecord, type RecordRow } from '../../db/schema/records.js';
import { users } from '../../db/schema/users.js';
import { inClinic } from '../../db/scoped.js';
import { firstRow } from '../../db/rows.js';

export type VaccinationDue = {
  recordId: string;
  clinicId: string;
  petId: string;
  petName: string;
  vaccine: string;
  nextDueAt: string;
  ownerUserId: string;
};

export interface RecordsRepo {
  create(row: NewRecord): Promise<RecordRow>;
  findById(clinicId: string, recordId: string): Promise<RecordRow | undefined>;
  listByPet(clinicId: string, petId: string, limit?: number): Promise<RecordRow[]>;
  update(clinicId: string, recordId: string, patch: Partial<NewRecord>): Promise<RecordRow | undefined>;
  remove(clinicId: string, recordId: string): Promise<void>;
  findVaccinationsDueAllClinics(from: string, to: string): Promise<VaccinationDue[]>;
}

export class RecordsRepository implements RecordsRepo {
  constructor(private readonly db: Db) {}

  async create(row: NewRecord): Promise<RecordRow> {
    const created = firstRow(await this.db.insert(records).values(row).returning(), 'records');
    return recordRow(created);
  }

  async remove(clinicId: string, recordId: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.delete(recordExplanations).where(eq(recordExplanations.recordId, recordId));
      await tx.delete(records).where(inClinic(records, clinicId, eq(records.id, recordId)));
    });
  }

  async findById(clinicId: string, recordId: string): Promise<RecordRow | undefined> {
    const [row] = await this.db
      .select()
      .from(records)
      .where(inClinic(records, clinicId, eq(records.id, recordId)))
      .limit(1);
    return row && recordRow(row);
  }

  async listByPet(clinicId: string, petId: string, limit = 500): Promise<RecordRow[]> {
    const rows = await this.db
      .select()
      .from(records)
      .where(inClinic(records, clinicId, eq(records.petId, petId)))
      .orderBy(desc(records.occurredAt), desc(records.createdAt))
      .limit(limit);
    return rows.map(recordRow);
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
      .returning();
    return updated && recordRow(updated);
  }

  async findVaccinationsDueAllClinics(from: string, to: string): Promise<VaccinationDue[]> {
    const nextDueAt = sql<string>`${records.data}->>'nextDueAt'`;
    const vaccine = sql<string>`${records.data}->>'vaccine'`;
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
          sql`not exists (
            select 1 from ${records} as later
            where later.pet_id = ${records.petId}
              and later.kind = 'vaccination'
              and lower(later.data->>'vaccine') = lower(${vaccine})
              and later.occurred_at > ${records.occurredAt}
          )`,
        ),
      )
      .orderBy(nextDueAt, records.id);
  }
}
