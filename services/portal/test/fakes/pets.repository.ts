import type {
  ClinicPatientCount,
  PatientRow,
  PetsRepo,
} from '../../src/domain/repositories/pets.repository.js';
import type { NewPet, Pet } from '../../src/domain/schema/pets.js';
import { baseRow, stripUndefined } from './ids.js';
import type { FakeOwnersRepository } from './owners.repository.js';
import type { FakeUsersRepository } from './users.repository.js';

export function materializePet(row: NewPet): Pet {
  const base = baseRow();
  return {
    id: row.id ?? base.id,
    ownerId: row.ownerId,
    clinicId: row.clinicId,
    name: row.name,
    species: row.species,
    breed: row.breed ?? null,
    sex: row.sex,
    birthDate: row.birthDate ?? null,
    neutered: row.neutered ?? false,
    microchip: row.microchip ?? null,
    archivedAt: row.archivedAt ?? null,
    photoUpdatedAt: null,
    createdAt: row.createdAt ?? base.createdAt,
    updatedAt: row.updatedAt ?? base.updatedAt,
  };
}

export class FakePetsRepository implements PetsRepo {
  rows: Pet[] = [];

  constructor(
    private readonly owners: FakeOwnersRepository,
    private readonly users: FakeUsersRepository,
  ) {
    owners.petRows = () => this.rows;
  }

  async create(row: NewPet): Promise<Pet> {
    const created = materializePet(row);
    this.rows.push(created);
    return created;
  }
  async findById(clinicId: string, petId: string): Promise<Pet | undefined> {
    return this.rows.find((p) => p.clinicId === clinicId && p.id === petId);
  }
  async findByMicrochip(clinicId: string, microchip: string): Promise<Pet | undefined> {
    return this.rows.find((p) => p.clinicId === clinicId && p.microchip === microchip);
  }
  async listByOwner(
    clinicId: string,
    ownerId: string,
    opts: { includeArchived?: boolean } = {},
  ): Promise<Pet[]> {
    return this.rows
      .filter(
        (p) =>
          p.clinicId === clinicId && p.ownerId === ownerId && (opts.includeArchived || p.archivedAt === null),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  async listPatients(clinicId: string, opts: { includeArchived?: boolean } = {}): Promise<PatientRow[]> {
    const out: PatientRow[] = [];
    for (const pet of this.rows) {
      if (pet.clinicId !== clinicId || (!opts.includeArchived && pet.archivedAt !== null)) continue;
      const row = this.toPatient(pet);
      if (row) out.push(row);
    }
    return out.sort((a, b) => a.pet.name.localeCompare(b.pet.name));
  }
  async findPatient(clinicId: string, petId: string): Promise<PatientRow | undefined> {
    const pet = await this.findById(clinicId, petId);
    return pet ? this.toPatient(pet) : undefined;
  }
  async update(clinicId: string, petId: string, patch: Partial<NewPet>): Promise<Pet | undefined> {
    const idx = this.rows.findIndex((p) => p.clinicId === clinicId && p.id === petId);
    const current = this.rows[idx];
    if (!current) return undefined;
    const updated = materializePet({ ...current, ...stripUndefined(patch), id: current.id });
    this.rows[idx] = updated;
    return updated;
  }

  async countByClinicForAdmin(from: Date | undefined, to: Date | undefined): Promise<ClinicPatientCount[]> {
    const counts = new Map<string, number>();
    for (const p of this.rows) {
      if (from && p.createdAt < from) continue;
      if (to && p.createdAt >= to) continue;
      counts.set(p.clinicId, (counts.get(p.clinicId) ?? 0) + 1);
    }
    return [...counts.entries()].map(([clinicId, n]) => ({ clinicId, clinicName: clinicId, count: n }));
  }

  private toPatient(pet: Pet): PatientRow | undefined {
    const owner = this.owners.rows.find((o) => o.id === pet.ownerId);
    const user = owner ? this.users.rows.find((u) => u.id === owner.userId) : undefined;
    if (!owner || !user) return undefined;
    return {
      pet,
      owner,
      ownerDisplayName: user.displayName,
      ownerEmail: user.email,
      ownerPortalActive: user.passwordHash !== null,
    };
  }
}
