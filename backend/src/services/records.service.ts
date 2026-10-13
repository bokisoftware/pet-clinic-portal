import { RecordsAgent } from '../common/ai/agents/records.agent.js'
import type { ModelProvider } from '../common/ai/provider.js'
import { ForbiddenError, NotFoundError, ValidationError } from '../common/errors.js'
import type { Clock } from '../common/time.js'
import { Value } from '@sinclair/typebox/value'
import { parseOrThrow } from '../common/validation.js'
import type { OwnersRepo } from '../domain/repositories/owners.repository.js'
import type { PetsRepo } from '../domain/repositories/pets.repository.js'
import type { RecordsRepo } from '../domain/repositories/records.repository.js'
import type { Pet } from '../domain/schema/pets.js'
import type { RecordRow } from '../domain/schema/records.js'
import {
  RECORD_DATA_SCHEMAS,
  VisitData,
  type RecordKind,
  type VisitDataT,
} from '../schemas/records.schema.js'
import type { NotificationsService } from './notifications.service.js'

export type Actor = { sub: string; role: 'owner' | 'vet' | 'admin'; clinicId?: string }

export type CreateRecordInput = { kind: RecordKind; occurredAt: string; data: unknown }

/** Kinds an owner may author (section 7). Vets may author every kind. */
export const OWNER_KINDS: ReadonlySet<RecordKind> = new Set(['weight', 'medication', 'note'])

export class RecordsService {
  private readonly agent: RecordsAgent<typeof VisitData>

  constructor(
    private readonly records: RecordsRepo,
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly notifications: NotificationsService,
    provider: ModelProvider,
    private readonly clock: Clock,
  ) {
    this.agent = new RecordsAgent(provider, VisitData)
  }

  /** Vet only, same clinic: turns raw visit notes into a structured visit draft; nothing is persisted (section 10). */
  async structureVisitNotes(actor: Actor, petId: string, rawNotes: string): Promise<VisitDataT> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only vets structure visit notes')
    const pet = await this.readablePet(actor, petId, undefined)
    const trimmed = rawNotes.trim()
    if (!trimmed) throw new ValidationError('Notes are empty', [{ path: 'rawNotes', message: 'Required' }])
    return this.agent.structure(trimmed, { name: pet.name, species: pet.species })
  }

  /** Records of a pet, newest first; readable by the owner, any vet of the clinic, or an admin naming the clinic. */
  async listForPet(actor: Actor, petId: string, clinicIdForAdmin: string | undefined): Promise<RecordRow[]> {
    const pet = await this.readablePet(actor, petId, clinicIdForAdmin)
    return this.records.listByPet(pet.clinicId, pet.id)
  }

  /** One record, with the same readers as the pet it belongs to. */
  async getById(actor: Actor, recordId: string, clinicIdForAdmin: string | undefined): Promise<RecordRow> {
    const clinicId = this.clinicFor(actor, clinicIdForAdmin)
    const record = await this.records.findById(clinicId, recordId)
    if (!record) throw new NotFoundError('Record not found')
    await this.readablePet(actor, record.petId, clinicIdForAdmin)
    return record
  }

  /**
   * Creates a record: owners may add weight/medication/note, vets any kind; occurred_at cannot be in the
   * future; `data` must match the kind's schema. Visit records get an owner-facing summary from the records agent.
   */
  async create(actor: Actor, petId: string, input: CreateRecordInput): Promise<RecordRow> {
    if (actor.role === 'admin') throw new ForbiddenError('Admins do not author records')
    const pet = await this.readablePet(actor, petId, undefined)
    if (actor.role === 'owner' && !OWNER_KINDS.has(input.kind)) {
      throw new ForbiddenError(`Owners cannot create ${input.kind} records`)
    }
    const occurredAt = new Date(input.occurredAt)
    if (Number.isNaN(occurredAt.getTime())) {
      throw new ValidationError('Invalid date', [{ path: 'occurredAt', message: 'Not a valid date-time' }])
    }
    if (occurredAt.getTime() > this.clock.now().getTime()) {
      throw new ValidationError('occurred_at cannot be in the future', [
        { path: 'occurredAt', message: 'Cannot be in the future' },
      ])
    }
    const data = parseOrThrow(
      RECORD_DATA_SCHEMAS[input.kind],
      input.data,
      `Invalid data for a ${input.kind} record`,
    )
    // Visit records get an owner-facing summary from the records agent (section 7); a failure leaves it null.
    const summary = input.kind === 'visit' ? await this.summarizeVisit(data, pet) : null
    const created = await this.records.create({
      petId: pet.id,
      clinicId: pet.clinicId,
      authorUserId: actor.sub,
      kind: input.kind,
      occurredAt,
      data,
      summary,
    })
    if (actor.role === 'vet') {
      // Emits record.created to the pet's owner when a vet adds any record (section 12.4).
      const owner = await this.owners.findById(pet.clinicId, pet.ownerId)
      if (owner) {
        await this.notifications.notify({
          clinicId: pet.clinicId,
          recipientUserId: owner.userId,
          kind: 'record.created',
          title: `New record for ${pet.name}: ${input.kind}`,
          body: `Your clinic added a ${input.kind} record to ${pet.name}'s file.`,
          data: { petId: pet.id, recordId: created.id },
        })
      }
    }
    return created
  }

  private async summarizeVisit(data: unknown, pet: Pet): Promise<string | null> {
    if (!Value.Check(VisitData, data)) return null
    try {
      return await this.agent.summarize(data, { name: pet.name, species: pet.species })
    } catch {
      return null
    }
  }

  /** The pet if the actor may read it: owner → own pet; vet → same clinic; admin → the named clinic. */
  private async readablePet(actor: Actor, petId: string, clinicIdForAdmin: string | undefined): Promise<Pet> {
    const clinicId = this.clinicFor(actor, clinicIdForAdmin)
    const pet = await this.pets.findById(clinicId, petId)
    if (!pet) throw new NotFoundError('Pet not found')
    if (actor.role === 'owner') {
      const owner = await this.owners.findByUserId(clinicId, actor.sub)
      if (!owner || pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner')
    }
    return pet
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
}
