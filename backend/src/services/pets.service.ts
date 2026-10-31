import { type Actor, clinicFor, requireOwner } from '../common/actor.js'
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../common/errors.js'
import type { Clock } from '../common/time.js'
import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js'
import type { OwnersRepo } from '../domain/repositories/owners.repository.js'
import type { Owner } from '../domain/schema/owners.js'
import type { PatientRow, PetsRepo } from '../domain/repositories/pets.repository.js'
import type { Appointment } from '../domain/schema/appointments.js'
import type { Pet, PetSex, PetSpecies } from '../domain/schema/pets.js'

export type { Actor }

export type CreatePetInput = {
  name: string
  species: PetSpecies
  breed?: string | null
  sex: PetSex
  birthDate?: string | null
  neutered?: boolean
  microchip?: string | null
}
export type UpdatePetInput = Partial<CreatePetInput>
export type ArchiveResult = { pet: Pet; cancelledAppointments: Appointment[] }
export type PatientView = PatientRow

export class PetsService {
  constructor(
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly appointments: AppointmentsRepo,
    private readonly clock: Clock,
  ) {}

  async listMine(actor: Actor): Promise<Pet[]> {
    const owner = await requireOwner(this.owners, actor)
    return this.pets.listByOwner(owner.clinicId, owner.id)
  }

  async create(actor: Actor, input: CreatePetInput): Promise<Pet> {
    const owner = await requireOwner(this.owners, actor)
    return this.createFor(owner, input)
  }

  async createPatient(actor: Actor, ownerId: string, input: CreatePetInput): Promise<PatientRow> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only clinic staff add patients')
    const clinicId = clinicFor(actor, undefined)
    const owner = await this.owners.findById(clinicId, ownerId)
    if (!owner)
      throw new ValidationError('Unknown client', [
        { path: 'ownerId', message: 'Not a client of this clinic' },
      ])
    const pet = await this.createFor(owner, input)
    const row = await this.pets.findPatient(clinicId, pet.id)
    if (!row) throw new NotFoundError('Patient not found')
    return row
  }

  private async createFor(owner: Owner, input: CreatePetInput): Promise<Pet> {
    validatePetFields(input, this.clock.now())
    const microchip = normalizeChip(input.microchip)
    if (microchip && (await this.pets.findByMicrochip(owner.clinicId, microchip))) {
      throw new ConflictError('A pet with this microchip already exists at this clinic', [
        { path: 'microchip', message: 'Already registered at this clinic' },
      ])
    }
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
    })
  }

  async getMine(actor: Actor, petId: string): Promise<Pet> {
    const owner = await requireOwner(this.owners, actor)
    const pet = await this.pets.findById(owner.clinicId, petId)
    if (!pet) throw new NotFoundError('Pet not found')
    if (pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner')
    return pet
  }

  async update(actor: Actor, petId: string, patch: UpdatePetInput): Promise<Pet> {
    const owner = await requireOwner(this.owners, actor)
    const pet = await this.getMine(actor, petId)
    validatePetFields(patch, this.clock.now())
    const changes: Partial<Pet> = {}
    if (patch.name !== undefined) changes.name = patch.name.trim()
    if (patch.species !== undefined) changes.species = patch.species
    if (patch.breed !== undefined) changes.breed = patch.breed?.trim() || null
    if (patch.sex !== undefined) changes.sex = patch.sex
    if (patch.birthDate !== undefined) changes.birthDate = patch.birthDate
    if (patch.neutered !== undefined) changes.neutered = patch.neutered
    if (patch.microchip !== undefined) {
      const microchip = normalizeChip(patch.microchip)
      if (microchip && microchip !== pet.microchip) {
        const other = await this.pets.findByMicrochip(owner.clinicId, microchip)
        if (other && other.id !== pet.id) {
          throw new ConflictError('A pet with this microchip already exists at this clinic', [
            { path: 'microchip', message: 'Already registered at this clinic' },
          ])
        }
      }
      changes.microchip = microchip
    }
    const updated = await this.pets.update(owner.clinicId, pet.id, changes)
    if (!updated) throw new NotFoundError('Pet not found')
    return updated
  }

  async archive(actor: Actor, petId: string): Promise<ArchiveResult> {
    const owner = await requireOwner(this.owners, actor)
    const pet = await this.getMine(actor, petId)
    const now = this.clock.now()
    const archived = pet.archivedAt
      ? pet
      : await this.pets.update(owner.clinicId, pet.id, { archivedAt: now })
    if (!archived) throw new NotFoundError('Pet not found')
    const cancelledAppointments = await this.appointments.cancelFutureForPet(
      owner.clinicId,
      pet.id,
      now,
      actor.sub,
      'Pet archived by owner',
    )
    return { pet: archived, cancelledAppointments }
  }

  async listPatients(
    actor: Actor,
    clinicIdForAdmin: string | undefined,
    includeArchived = false,
  ): Promise<PatientRow[]> {
    const clinicId = clinicFor(actor, clinicIdForAdmin)
    return this.pets.listPatients(clinicId, { includeArchived })
  }

  async getPatient(actor: Actor, petId: string, clinicIdForAdmin: string | undefined): Promise<PatientRow> {
    const clinicId = clinicFor(actor, clinicIdForAdmin)
    const row = await this.pets.findPatient(clinicId, petId)
    if (!row) throw new NotFoundError('Patient not found')
    return row
  }
}

function normalizeChip(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function validatePetFields(input: UpdatePetInput, now: Date): void {
  const details: { path: string; message: string }[] = []
  if (input.name !== undefined && input.name.trim().length === 0)
    details.push({ path: 'name', message: 'Required' })
  if (input.birthDate) {
    const today = now.toISOString().slice(0, 10)
    if (input.birthDate > today) details.push({ path: 'birthDate', message: 'Cannot be in the future' })
  }
  if (details.length > 0) throw new ValidationError('Invalid pet', details)
}
