import { type Actor, clinicFor, requireOwner } from '../../common/auth/actor.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type FieldError,
} from '../../common/http/errors.js';
import { utcDateIso, type Clock } from '../../common/time.js';
import type { AppointmentsRepo } from '../appointments/appointments.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { PatientRow, PetsRepo } from './pets.repository.js';
import type { Appointment } from '../../db/schema/appointments.js';
import type { Owner } from '../../db/schema/owners.js';
import type { Pet } from '../../db/schema/pets.js';
import type { CreatePetBody, UpdatePatientBody, UpdatePetBody } from './pets.schema.js';
import type { Static } from '@sinclair/typebox';

export type CreatePetInput = Static<typeof CreatePetBody>;
export type UpdatePetInput = Static<typeof UpdatePetBody>;
export type UpdatePatientInput = Static<typeof UpdatePatientBody>;
export type ArchiveResult = { pet: Pet; cancelledAppointments: Appointment[] };
export type PatientView = PatientRow;

export class PetsService {
  constructor(
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly appointments: AppointmentsRepo,
    private readonly clock: Clock,
  ) {}

  async listMine(actor: Actor): Promise<Pet[]> {
    const owner = await requireOwner(this.owners, actor);
    return this.pets.listByOwner(owner.clinicId, owner.id);
  }

  async create(actor: Actor, input: CreatePetInput): Promise<Pet> {
    const owner = await requireOwner(this.owners, actor);
    return this.createFor(owner, input);
  }

  async createPatient(actor: Actor, ownerId: string, input: CreatePetInput): Promise<PatientRow> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only clinic staff add patients');
    const clinicId = clinicFor(actor, undefined);
    const owner = await this.owners.findById(clinicId, ownerId);
    if (!owner)
      throw new ValidationError('Unknown owner', [
        { path: 'ownerId', message: 'Not an owner at this clinic' },
      ]);
    const pet = await this.createFor(owner, input);
    const row = await this.pets.findPatient(clinicId, pet.id);
    if (!row) throw new NotFoundError('Patient not found');
    return row;
  }

  private async createFor(owner: Owner, input: CreatePetInput): Promise<Pet> {
    validatePetFields(input, this.clock.now());
    const microchip = normalizeChip(input.microchip);
    if (microchip && (await this.pets.findByMicrochip(owner.clinicId, microchip))) throw microchipTaken();
    return this.pets.create({
      ownerId: owner.id,
      clinicId: owner.clinicId,
      name: input.name.trim(),
      species: input.species,
      breed: input.breed?.trim() || null,
      sex: input.sex,
      birthDate: input.birthDate ?? null,
      neutered: input.neutered ?? false,
      microchip,
    });
  }

  async getMine(actor: Actor, petId: string): Promise<Pet> {
    return this.ownedPet(await requireOwner(this.owners, actor), petId);
  }

  private async ownedPet(owner: Owner, petId: string): Promise<Pet> {
    const pet = await this.pets.findById(owner.clinicId, petId);
    if (!pet) throw new NotFoundError('Pet not found');
    if (pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner');
    return pet;
  }

  async update(actor: Actor, petId: string, patch: UpdatePetInput): Promise<Pet> {
    const owner = await requireOwner(this.owners, actor);
    const pet = await this.ownedPet(owner, petId);
    validatePetFields(patch, this.clock.now());
    const changes: Partial<Pet> = {};
    if (patch.name !== undefined) changes.name = patch.name.trim();
    const updated = await this.pets.update(owner.clinicId, pet.id, changes);
    if (!updated) throw new NotFoundError('Pet not found');
    return updated;
  }

  async updatePatient(actor: Actor, petId: string, patch: UpdatePatientInput): Promise<PatientRow> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only clinic staff edit patients');
    const clinicId = clinicFor(actor, undefined);
    const current = await this.pets.findPatient(clinicId, petId);
    if (!current) throw new NotFoundError('Patient not found');
    validatePetFields(patch, this.clock.now());
    const changes = detailChanges(patch);
    if (patch.microchip !== undefined) {
      const microchip = normalizeChip(patch.microchip);
      const other = microchip ? await this.pets.findByMicrochip(clinicId, microchip) : undefined;
      if (other && other.id !== petId) throw microchipTaken();
      changes.microchip = microchip;
    }
    await this.pets.update(clinicId, petId, changes);
    const row = await this.pets.findPatient(clinicId, petId);
    if (!row) throw new NotFoundError('Patient not found');
    return row;
  }

  async archive(actor: Actor, petId: string): Promise<ArchiveResult> {
    const owner = await requireOwner(this.owners, actor);
    const pet = await this.ownedPet(owner, petId);
    const now = this.clock.now();
    const archived = pet.archivedAt
      ? pet
      : await this.pets.update(owner.clinicId, pet.id, { archivedAt: now });
    if (!archived) throw new NotFoundError('Pet not found');
    const cancelledAppointments = await this.appointments.cancelOpen(
      owner.clinicId,
      { petId: pet.id, startingFrom: now },
      { byUserId: actor.sub, reason: 'Pet archived by owner' },
    );
    return { pet: archived, cancelledAppointments };
  }

  async archivePatient(
    actor: Actor,
    petId: string,
  ): Promise<{ row: PatientRow; cancelledAppointments: number }> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only clinic staff archive patients');
    const clinicId = clinicFor(actor, undefined);
    const current = await this.pets.findPatient(clinicId, petId);
    if (!current) throw new NotFoundError('Patient not found');
    const now = this.clock.now();
    if (!current.pet.archivedAt) await this.pets.update(clinicId, petId, { archivedAt: now });
    const cancelled = await this.appointments.cancelOpen(
      clinicId,
      { petId, startingFrom: now },
      { byUserId: actor.sub, reason: 'Patient archived by the clinic' },
    );
    const row = await this.pets.findPatient(clinicId, petId);
    if (!row) throw new NotFoundError('Patient not found');
    return { row, cancelledAppointments: cancelled.length };
  }

  async restorePatient(actor: Actor, petId: string): Promise<PatientRow> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only clinic staff restore patients');
    const clinicId = clinicFor(actor, undefined);
    const current = await this.pets.findPatient(clinicId, petId);
    if (!current) throw new NotFoundError('Patient not found');
    await this.pets.update(clinicId, petId, { archivedAt: null });
    const row = await this.pets.findPatient(clinicId, petId);
    if (!row) throw new NotFoundError('Patient not found');
    return row;
  }

  async listPatients(
    actor: Actor,
    clinicIdForAdmin: string | undefined,
    includeArchived = false,
  ): Promise<PatientRow[]> {
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    return this.pets.listPatients(clinicId, { includeArchived });
  }

  async getPatient(actor: Actor, petId: string, clinicIdForAdmin: string | undefined): Promise<PatientRow> {
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    const row = await this.pets.findPatient(clinicId, petId);
    if (!row) throw new NotFoundError('Patient not found');
    return row;
  }
}

function detailChanges(patch: UpdatePatientInput): Partial<Pet> {
  const changes: Partial<Pet> = {};
  if (patch.name !== undefined) changes.name = patch.name.trim();
  if (patch.species !== undefined) changes.species = patch.species;
  if (patch.breed !== undefined) changes.breed = patch.breed?.trim() || null;
  if (patch.sex !== undefined) changes.sex = patch.sex;
  if (patch.birthDate !== undefined) changes.birthDate = patch.birthDate;
  if (patch.neutered !== undefined) changes.neutered = patch.neutered;
  return changes;
}

function microchipTaken(): ConflictError {
  return new ConflictError('A pet with this microchip already exists at this clinic', [
    { path: 'microchip', message: 'Already registered at this clinic' },
  ]);
}

function normalizeChip(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function validatePetFields(input: UpdatePatientInput, now: Date): void {
  const details: FieldError[] = [];
  if (input.name !== undefined && input.name.trim().length === 0)
    details.push({ path: 'name', message: 'Required' });
  if (input.birthDate && input.birthDate > utcDateIso(now))
    details.push({ path: 'birthDate', message: 'Cannot be in the future' });
  if (details.length > 0) throw new ValidationError('Invalid pet', details);
}
