import { and, count, desc, eq, gte, isNull, lt, sql } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { clinics } from '../../db/schema/clinics.js';
import { owners, type Owner } from '../../db/schema/owners.js';
import { pets, type NewPet, type Pet } from '../../db/schema/pets.js';
import { users } from '../../db/schema/users.js';
import { inClinic } from '../../db/scoped.js';
import { portalActive } from '../clients/owners.repository.js';
import { firstRow } from '../../db/rows.js';

export type PatientRow = {
  pet: Pet;
  owner: Owner;
  ownerDisplayName: string;
  ownerEmail: string;
  ownerPortalActive: boolean;
};

const patientColumns = {
  pet: pets,
  owner: owners,
  ownerDisplayName: users.displayName,
  ownerEmail: users.email,
  ownerPortalActive: portalActive,
};

export type ClinicPatientCount = { clinicId: string; clinicName: string; count: number };

export interface PetsRepo {
  create(row: NewPet): Promise<Pet>;
  findById(clinicId: string, petId: string): Promise<Pet | undefined>;
  findByMicrochip(clinicId: string, microchip: string): Promise<Pet | undefined>;
  listByOwner(clinicId: string, ownerId: string, opts?: { includeArchived?: boolean }): Promise<Pet[]>;
  listPatients(clinicId: string, opts?: { includeArchived?: boolean }): Promise<PatientRow[]>;
  findPatient(clinicId: string, petId: string): Promise<PatientRow | undefined>;
  update(clinicId: string, petId: string, patch: Partial<NewPet>): Promise<Pet | undefined>;
  countByClinicForAdmin(from: Date | undefined, to: Date | undefined): Promise<ClinicPatientCount[]>;
}

export class PetsRepository implements PetsRepo {
  constructor(private readonly db: Db) {}

  async create(row: NewPet): Promise<Pet> {
    const created = firstRow(await this.db.insert(pets).values(row).returning(), 'pets');
    return created;
  }

  async findById(clinicId: string, petId: string): Promise<Pet | undefined> {
    const [row] = await this.db
      .select()
      .from(pets)
      .where(inClinic(pets, clinicId, eq(pets.id, petId)))
      .limit(1);
    return row;
  }

  async findByMicrochip(clinicId: string, microchip: string): Promise<Pet | undefined> {
    const [row] = await this.db
      .select()
      .from(pets)
      .where(inClinic(pets, clinicId, eq(pets.microchip, microchip)))
      .limit(1);
    return row;
  }

  async listByOwner(
    clinicId: string,
    ownerId: string,
    opts: { includeArchived?: boolean } = {},
  ): Promise<Pet[]> {
    return this.db
      .select()
      .from(pets)
      .where(
        inClinic(
          pets,
          clinicId,
          eq(pets.ownerId, ownerId),
          opts.includeArchived ? undefined : isNull(pets.archivedAt),
        ),
      )
      .orderBy(pets.name);
  }

  async listPatients(clinicId: string, opts: { includeArchived?: boolean } = {}): Promise<PatientRow[]> {
    const rows = await this.db
      .select(patientColumns)
      .from(pets)
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(users, eq(users.id, owners.userId))
      .where(inClinic(pets, clinicId, opts.includeArchived ? undefined : isNull(pets.archivedAt)))
      .orderBy(pets.name, desc(pets.createdAt));
    return rows;
  }

  async findPatient(clinicId: string, petId: string): Promise<PatientRow | undefined> {
    const [row] = await this.db
      .select(patientColumns)
      .from(pets)
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(users, eq(users.id, owners.userId))
      .where(inClinic(pets, clinicId, eq(pets.id, petId)))
      .limit(1);
    return row;
  }

  async update(clinicId: string, petId: string, patch: Partial<NewPet>): Promise<Pet | undefined> {
    const [updated] = await this.db
      .update(pets)
      .set(patch)
      .where(inClinic(pets, clinicId, eq(pets.id, petId)))
      .returning();
    return updated;
  }

  async countByClinicForAdmin(from: Date | undefined, to: Date | undefined): Promise<ClinicPatientCount[]> {
    const rows = await this.db
      .select({ clinicId: clinics.id, clinicName: clinics.name, n: count(pets.id) })
      .from(clinics)
      .leftJoin(
        pets,
        and(
          eq(pets.clinicId, clinics.id),
          from ? gte(pets.createdAt, from) : undefined,
          to ? lt(pets.createdAt, to) : undefined,
        ),
      )
      .where(sql`${clinics.id} not in (select clinic_id from demo_sandboxes)`)
      .groupBy(clinics.id, clinics.name)
      .orderBy(clinics.name);
    return rows.map((row) => ({ clinicId: row.clinicId, clinicName: row.clinicName, count: row.n }));
  }
}
