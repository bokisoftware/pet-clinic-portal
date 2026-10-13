import { and, desc, eq, isNull } from 'drizzle-orm'
import type { Db } from '../db.js'
import { owners, type Owner } from '../schema/owners.js'
import { pets, type NewPet, type Pet } from '../schema/pets.js'
import { users } from '../schema/users.js'
import { inClinic } from './_scoped.js'

/** A pet with its owner, as vets and admins see patients. */
export type PatientRow = { pet: Pet; owner: Owner; ownerDisplayName: string; ownerEmail: string }

export interface PetsRepo {
  create(row: NewPet): Promise<Pet>
  findById(clinicId: string, petId: string): Promise<Pet | undefined>
  findByMicrochip(clinicId: string, microchip: string): Promise<Pet | undefined>
  listByOwner(clinicId: string, ownerId: string, opts?: { includeArchived?: boolean }): Promise<Pet[]>
  listPatients(clinicId: string, opts?: { includeArchived?: boolean }): Promise<PatientRow[]>
  findPatient(clinicId: string, petId: string): Promise<PatientRow | undefined>
  update(clinicId: string, petId: string, patch: Partial<NewPet>): Promise<Pet | undefined>
}

export class PetsRepository implements PetsRepo {
  constructor(private readonly db: Db) {}

  async create(row: NewPet): Promise<Pet> {
    const [created] = await this.db.insert(pets).values(row).returning()
    if (!created) throw new Error('insert returned no row')
    return created
  }

  async findById(clinicId: string, petId: string): Promise<Pet | undefined> {
    const [row] = await this.db
      .select()
      .from(pets)
      .where(inClinic(pets, clinicId, eq(pets.id, petId)))
      .limit(1)
    return row
  }

  async findByMicrochip(clinicId: string, microchip: string): Promise<Pet | undefined> {
    const [row] = await this.db
      .select()
      .from(pets)
      .where(inClinic(pets, clinicId, eq(pets.microchip, microchip)))
      .limit(1)
    return row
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
      .orderBy(pets.name)
  }

  async listPatients(clinicId: string, opts: { includeArchived?: boolean } = {}): Promise<PatientRow[]> {
    const rows = await this.db
      .select({ pet: pets, owner: owners, ownerDisplayName: users.displayName, ownerEmail: users.email })
      .from(pets)
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(users, eq(users.id, owners.userId))
      .where(inClinic(pets, clinicId, opts.includeArchived ? undefined : isNull(pets.archivedAt)))
      .orderBy(pets.name, desc(pets.createdAt))
    return rows
  }

  async findPatient(clinicId: string, petId: string): Promise<PatientRow | undefined> {
    const [row] = await this.db
      .select({ pet: pets, owner: owners, ownerDisplayName: users.displayName, ownerEmail: users.email })
      .from(pets)
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(users, eq(users.id, owners.userId))
      .where(inClinic(pets, clinicId, eq(pets.id, petId)))
      .limit(1)
    return row
  }

  async update(clinicId: string, petId: string, patch: Partial<NewPet>): Promise<Pet | undefined> {
    const [updated] = await this.db
      .update(pets)
      .set(patch)
      .where(and(inClinic(pets, clinicId, eq(pets.id, petId))))
      .returning()
    return updated
  }
}
