import { Value } from '@sinclair/typebox/value';
import { type Actor, clinicFor } from '../../common/auth/actor.js';
import { RecordExplainAgent } from './agents/record-explain.agent.js';
import { RecordsAgent, type NoteFormat } from './agents/records.agent.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import {
  ConflictError,
  errorMessage,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../common/http/errors.js';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
import { ageInYears, utcDateIso, type Clock } from '../../common/time.js';
import { parseOrThrow } from '../../common/http/validation.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { PetsRepo } from '../pets/pets.repository.js';
import type { RecordExplanationsRepo } from './record-explanations.repository.js';
import type { RecordsRepo } from './records.repository.js';
import type { Pet } from '../../db/schema/pets.js';
import type { RecordRow } from '../../db/schema/records.js';
import {
  EXPLAINABLE_RECORD_KINDS,
  OWNER_RECORD_KINDS,
  RECORD_DATA_SCHEMAS,
  VisitData,
  type RecordKind,
} from './records.schema.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { RecordDataByKind } from '../../common/record-data.js';

export type CreateRecordInput = { kind: RecordKind; occurredAt: string; data: unknown };

export const OWNER_KINDS: ReadonlySet<RecordKind> = new Set(OWNER_RECORD_KINDS);
export const EXPLAINABLE_KINDS: ReadonlySet<RecordKind> = new Set(EXPLAINABLE_RECORD_KINDS);

const RECORD_DELETE_WINDOW_MS = 24 * 60 * 60 * 1000;

export type RecordsDeps = {
  records: RecordsRepo;
  pets: PetsRepo;
  owners: OwnersRepo;
  explanations: RecordExplanationsRepo;
  notifications: NotificationsService;
  provider: ModelProvider;
  clock: Clock;
  log?: WarnLogger;
};

export class RecordsService {
  private readonly log: WarnLogger;
  private readonly agent: RecordsAgent;
  private readonly explainer: RecordExplainAgent;
  private readonly model: string;

  constructor(private readonly deps: RecordsDeps) {
    this.log = deps.log ?? silentLogger;
    this.agent = new RecordsAgent(deps.provider);
    this.explainer = new RecordExplainAgent(deps.provider);
    this.model = deps.provider.name;
  }

  async explain(
    actor: Actor,
    petId: string,
    recordId: string,
    clinicIdForAdmin: string | undefined,
  ): Promise<string> {
    const pet = await this.readablePet(actor, petId, clinicIdForAdmin);
    const record = await this.deps.records.findById(pet.clinicId, recordId);
    if (!record || record.petId !== pet.id) throw new NotFoundError('Record not found');
    if (!EXPLAINABLE_KINDS.has(record.kind)) {
      throw new ValidationError(`A ${record.kind} record has no explanation`, [
        { path: 'recordId', message: 'Only lab, imaging, visit, medication and allergy records' },
      ]);
    }
    const cached = await this.deps.explanations.findByRecord(record.id);
    if (cached) return cached.text;
    const { text, fallback } = await this.explainer.explain(
      { kind: record.kind, occurredAt: record.occurredAt.toISOString(), data: record.data },
      { name: pet.name, species: pet.species, ageYears: ageInYears(pet.birthDate, this.deps.clock.now()) },
    );
    if (fallback) return text;
    await this.deps.explanations.save({ recordId: record.id, text, model: this.model });
    return text;
  }

  async structureVisitNotes(
    actor: Actor,
    petId: string,
    rawNotes: string,
  ): Promise<RecordDataByKind['visit']> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only vets structure visit notes');
    const pet = await this.readablePet(actor, petId, undefined);
    const trimmed = rawNotes.trim();
    if (!trimmed) throw new ValidationError('Notes are empty', [{ path: 'rawNotes', message: 'Required' }]);
    const today = utcDateIso(this.deps.clock.now());
    return this.agent.structure(trimmed, { name: pet.name, species: pet.species }, today);
  }

  async refineNotes(actor: Actor, petId: string, notes: string, format: NoteFormat): Promise<string> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only vets refine notes');
    const pet = await this.readablePet(actor, petId, undefined);
    const trimmed = notes.trim();
    if (!trimmed) throw new ValidationError('Notes are empty', [{ path: 'notes', message: 'Required' }]);
    return this.agent.refine(
      trimmed,
      { name: pet.name, species: pet.species, ageYears: ageInYears(pet.birthDate, this.deps.clock.now()) },
      format,
    );
  }

  async listForPet(actor: Actor, petId: string, clinicIdForAdmin: string | undefined): Promise<RecordRow[]> {
    const pet = await this.readablePet(actor, petId, clinicIdForAdmin);
    const rows = await this.deps.records.listByPet(pet.clinicId, pet.id);
    return actor.role === 'owner' ? rows.filter(ownerMayRead) : rows;
  }

  async getById(actor: Actor, recordId: string, clinicIdForAdmin: string | undefined): Promise<RecordRow> {
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    const record = await this.deps.records.findById(clinicId, recordId);
    if (!record) throw new NotFoundError('Record not found');
    await this.readablePet(actor, record.petId, clinicIdForAdmin);
    return record;
  }

  async remove(actor: Actor, recordId: string): Promise<void> {
    if (actor.role === 'admin') throw new ForbiddenError('Admins do not change records');
    const record = await this.getById(actor, recordId, undefined);
    if (record.authorUserId !== actor.sub)
      throw new ForbiddenError('Only the person who added a record can delete it');
    if (this.deps.clock.now().getTime() - record.createdAt.getTime() > RECORD_DELETE_WINDOW_MS)
      throw new ConflictError('A record can be deleted for 24 hours after it was added');
    await this.deps.records.remove(record.clinicId, record.id);
  }

  async create(actor: Actor, petId: string, input: CreateRecordInput): Promise<RecordRow> {
    if (actor.role === 'admin') throw new ForbiddenError('Admins do not author records');
    const pet = await this.readablePet(actor, petId, undefined);
    if (actor.role === 'owner' && !OWNER_KINDS.has(input.kind)) {
      throw new ForbiddenError(`Owners cannot create ${input.kind} records`);
    }
    const occurredAt = new Date(input.occurredAt);
    if (Number.isNaN(occurredAt.getTime())) {
      throw new ValidationError('Invalid date', [{ path: 'occurredAt', message: 'Not a valid date-time' }]);
    }
    if (occurredAt.getTime() > this.deps.clock.now().getTime()) {
      throw new ValidationError('occurred_at cannot be in the future', [
        { path: 'occurredAt', message: 'Cannot be in the future' },
      ]);
    }
    const schema = RECORD_DATA_SCHEMAS[input.kind];
    const data = parseOrThrow(
      schema,
      Value.Clean(schema, structuredClone(input.data)),
      `Invalid data for a ${input.kind} record`,
    );
    const summary = input.kind === 'visit' ? await this.summarizeVisit(data, pet) : null;
    const created = await this.deps.records.create({
      petId: pet.id,
      clinicId: pet.clinicId,
      authorUserId: actor.sub,
      kind: input.kind,
      occurredAt,
      data,
      summary,
      byOwner: actor.role === 'owner',
    });
    if (actor.role === 'vet') {
      const owner = await this.deps.owners.findById(pet.clinicId, pet.ownerId);
      if (owner) {
        await this.deps.notifications.notify({
          clinicId: pet.clinicId,
          recipientUserId: owner.userId,
          kind: 'record.created',
          title: `New record for ${pet.name}: ${input.kind}`,
          body: `Your clinic added a ${input.kind} record to ${pet.name}'s file.`,
          data: { petId: pet.id, recordId: created.id },
        });
      }
    }
    return created;
  }

  private async summarizeVisit(data: unknown, pet: Pet): Promise<string | null> {
    if (!Value.Check(VisitData, data)) return null;
    try {
      return await this.agent.summarize(data, { name: pet.name, species: pet.species });
    } catch (error) {
      this.log.warn({ err: errorMessage(error), petId: pet.id }, 'visit summary fell back to none');
      return null;
    }
  }

  private async readablePet(actor: Actor, petId: string, clinicIdForAdmin: string | undefined): Promise<Pet> {
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    const pet = await this.deps.pets.findById(clinicId, petId);
    if (!pet) throw new NotFoundError('Pet not found');
    if (actor.role === 'owner') {
      const owner = await this.deps.owners.findByUserId(clinicId, actor.sub);
      if (!owner || pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner');
    }
    return pet;
  }
}

function ownerMayRead(record: RecordRow): boolean {
  return record.kind !== 'note' || record.byOwner || record.data.shared === true;
}
