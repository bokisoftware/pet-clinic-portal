import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../common/errors.js'
import type { Clock } from '../common/time.js'
import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js'
import type { OwnersRepo } from '../domain/repositories/owners.repository.js'
import type { PatientRow, PetsRepo } from '../domain/repositories/pets.repository.js'
import type { Appointment } from '../domain/schema/appointments.js'
import type { Owner } from '../domain/schema/owners.js'
import type { Pet, PetSex, PetSpecies } from '../domain/schema/pets.js'

export type Actor = { sub: string; role: 'owner' | 'vet' | 'admin'; clinicId?: string }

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
/** What vets and admins see: the pet plus owner contact details. */
export type PatientView = PatientRow

export class PetsService {
  constructor(
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly appointments: AppointmentsRepo,
    private readonly clock: Clock,
  ) {}

  // ---- owner side ------------------------------------------------------------------------------

  /** An owner sees only their own, non-archived pets (section 7). */
  async listMine(actor: Actor): Promise<Pet[]> {
    const owner = await this.ownerOf(actor)
    return this.pets.listByOwner(owner.clinicId, owner.id)
  }

  /** Creates a pet for the acting owner; the clinic is copied from the owner and never changes. */
  async create(actor: Actor, input: CreatePetInput): Promise<Pet> {
    const owner = await this.ownerOf(actor)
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

  /** A pet the acting owner owns; 404 outside the clinic, 403 for another owner's pet. */
  async getMine(actor: Actor, petId: string): Promise<Pet> {
    const owner = await this.ownerOf(actor)
    const pet = await this.pets.findById(owner.clinicId, petId)
    if (!pet) throw new NotFoundError('Pet not found')
    if (pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner')
    return pet
  }

  /** Updates editable fields of an owned pet; clinic and owner are immutable. */
  async update(actor: Actor, petId: string, patch: UpdatePetInput): Promise<Pet> {
    const owner = await this.ownerOf(actor)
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

  /** Archives (soft-deletes) an owned pet and cancels its future open appointments (section 7). */
  async archive(actor: Actor, petId: string): Promise<ArchiveResult> {
    const owner = await this.ownerOf(actor)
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

  // ---- vet / admin side (patients) --------------------------------------------------------------

  /** Vets list their clinic's patients; admins must name the clinic (`clinicId` query, admin-only). */
  async listPatients(
    actor: Actor,
    clinicIdForAdmin: string | undefined,
    includeArchived = false,
  ): Promise<PatientRow[]> {
    const clinicId = this.clinicFor(actor, clinicIdForAdmin)
    return this.pets.listPatients(clinicId, { includeArchived })
  }

  /** One patient of the clinic; a pet of another clinic is a 404. */
  async getPatient(actor: Actor, petId: string, clinicIdForAdmin: string | undefined): Promise<PatientRow> {
    const clinicId = this.clinicFor(actor, clinicIdForAdmin)
    const row = await this.pets.findPatient(clinicId, petId)
    if (!row) throw new NotFoundError('Patient not found')
    return row
  }

  private clinicFor(actor: Actor, clinicIdForAdmin: string | undefined): string {
    if (actor.role === 'admin') {
      if (!clinicIdForAdmin)
        throw new ValidationError('clinicId is required for admins', [
          { path: 'clinicId', message: 'Required' },
        ])
      return clinicIdForAdmin
    }
    if (!actor.clinicId) throw new ForbiddenError('No clinic in token')
    return actor.clinicId
  }

  private async ownerOf(actor: Actor): Promise<Owner> {
    if (actor.role !== 'owner' || !actor.clinicId) throw new ForbiddenError('Owner account required')
    const owner = await this.owners.findByUserId(actor.clinicId, actor.sub)
    if (!owner) throw new ForbiddenError('Owner profile not found')
    return owner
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
