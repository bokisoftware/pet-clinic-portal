import { type Actor, clinicFor, requireOwner } from '../../common/auth/actor.js';
import { AnswerCache } from '../../common/ai/answer-cache.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import { ConflictError, NotFoundError } from '../../common/http/errors.js';
import { addDaysIso, ageInYears, DAY_MS, utcDateIso, zonedDateIso, type Clock } from '../../common/time.js';
import type { Urgency } from '../../common/vocabulary.js';
import { isModelRecord, type ModelRecord } from '../../common/record-data.js';
import type { RecordRow } from '../../db/schema/records.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { PetsRepo } from '../pets/pets.repository.js';
import type { RecordsRepo } from '../records/records.repository.js';
import { HomeCareAgent } from './agents/home-care.agent.js';
import { SynopsisAgent } from './agents/synopsis.agent.js';
import { VisitPrepAgent } from './agents/visit-prep.agent.js';
import type { AppointmentsRepo, AppointmentView } from './appointments.repository.js';
import type { WEIGHT_TRENDS } from './appointments.schema.js';

type WeightTrend = (typeof WEIGHT_TRENDS)[number];

export type Brief = {
  appointment: AppointmentView;
  reason: string;
  triageNote: string | null;
  urgency: Urgency | null;
  lastRecords: RecordRow[];
  dueVaccinations: { recordId: string; vaccine: string; nextDueAt: string; overdue: boolean }[];
  lastWeight: {
    kg: number;
    occurredAt: Date;
    trend: WeightTrend | null;
    deltaKg: number | null;
  } | null;
};

export type VisitAssistantDeps = {
  appointments: AppointmentsRepo;
  pets: PetsRepo;
  clinics: ClinicsRepo;
  owners: OwnersRepo;
  records: RecordsRepo;
  provider: ModelProvider;
  clock: Clock;
};


const BRIEF_RECORDS = 5;
const HISTORY_RECORDS = 200;
const SYNOPSIS_RECENT_RECORDS = 30;
const SYNOPSIS_SUMMARY_CHARS = 300;
const DUE_WINDOW_DAYS = 30;
const PREP_RECENT_RECORDS = 10;
const ANSWER_CACHE = { ttlMs: DAY_MS, maxEntries: 500 };
const FALLBACK_TIME_ZONE = 'UTC';
const HOME_CARE_KINDS = new Set([
  'visit',
  'medication',
  'vaccination',
  'lab',
  'imaging',
  'procedure',
  'weight',
  'note',
]);

export function formatVisitDate(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone,
  }).format(at);
}

export function recordsOfVisit(records: RecordRow[], startsAt: Date, timeZone: string): RecordRow[] {
  const visitDay = zonedDateIso(startsAt, timeZone);
  return records
    .filter(
      (record) => HOME_CARE_KINDS.has(record.kind) && zonedDateIso(record.occurredAt, timeZone) === visitDay,
    )
    .sort((first, second) => first.occurredAt.getTime() - second.occurredAt.getTime());
}

export function recordsForSynopsis(records: RecordRow[]): RecordRow[] {
  const newestFirst = [...records].sort(
    (first, second) => second.occurredAt.getTime() - first.occurredAt.getTime(),
  );
  const chosen = new Set(newestFirst.slice(0, SYNOPSIS_RECENT_RECORDS));
  const latestOfKind = new Set<string>();
  for (const record of newestFirst) {
    const vaccine = record.kind === 'vaccination' ? record.data.vaccine.toLowerCase() : '';
    const key = `${record.kind}:${vaccine}`;
    if (latestOfKind.has(key)) continue;
    latestOfKind.add(key);
    chosen.add(record);
  }
  return newestFirst.filter((record) => chosen.has(record));
}

export function toModelRecord(record: RecordRow): ModelRecord {
  const model = {
    kind: record.kind,
    occurredAt: utcDateIso(record.occurredAt),
    data: record.data,
    summary: record.summary ? record.summary.slice(0, SYNOPSIS_SUMMARY_CHARS) : null,
  };
  if (isModelRecord(model)) return model;
  throw new Error(`record ${record.id} holds data that does not fit a ${record.kind} record`);
}

export function dueVaccinations(
  records: RecordRow[],
  now: Date,
  timeZone = FALLBACK_TIME_ZONE,
): Brief['dueVaccinations'] {
  const today = zonedDateIso(now, timeZone);
  const horizon = addDaysIso(today, DUE_WINDOW_DAYS);
  const latestByVaccine = new Map<string, Extract<RecordRow, { kind: 'vaccination' }>>();
  for (const record of records) {
    if (record.kind !== 'vaccination') continue;
    const key = record.data.vaccine.trim().toLowerCase();
    const known = latestByVaccine.get(key);
    if (!known || record.occurredAt > known.occurredAt) latestByVaccine.set(key, record);
  }
  const due: Brief['dueVaccinations'] = [];
  for (const record of latestByVaccine.values()) {
    const nextDueAt = record.data.nextDueAt;
    if (!nextDueAt || nextDueAt > horizon) continue;
    due.push({ recordId: record.id, vaccine: record.data.vaccine, nextDueAt, overdue: nextDueAt < today });
  }
  return due.sort((first, second) => first.nextDueAt.localeCompare(second.nextDueAt));
}

export function weightTrend(records: RecordRow[]): Brief['lastWeight'] {
  const weights = records
    .filter((record): record is Extract<RecordRow, { kind: 'weight' }> => record.kind === 'weight')
    .sort((first, second) => second.occurredAt.getTime() - first.occurredAt.getTime());
  const [last, previous] = weights;
  if (!last) return null;
  if (!previous) return { kg: last.data.kg, occurredAt: last.occurredAt, trend: null, deltaKg: null };
  const deltaKg = Math.round((last.data.kg - previous.data.kg) * 10) / 10;
  return { kg: last.data.kg, occurredAt: last.occurredAt, trend: trendOf(deltaKg), deltaKg };
}

function trendOf(deltaKg: number): WeightTrend {
  if (Math.abs(deltaKg) < 0.1) return 'stable';
  return deltaKg > 0 ? 'up' : 'down';
}

export class VisitAssistantService {
  private readonly synopsisAgent: SynopsisAgent;
  private readonly homeCareAgent: HomeCareAgent;
  private readonly prepAgent: VisitPrepAgent;
  private readonly synopses = new AnswerCache<string[]>(ANSWER_CACHE);
  private readonly preparations = new AnswerCache<string[]>(ANSWER_CACHE);

  constructor(private readonly deps: VisitAssistantDeps) {
    this.synopsisAgent = new SynopsisAgent(deps.provider);
    this.homeCareAgent = new HomeCareAgent(deps.provider);
    this.prepAgent = new VisitPrepAgent(deps.provider);
  }

  async brief(actor: Actor, id: string): Promise<Brief> {
    const clinicId = clinicFor(actor, undefined);
    const view = await this.view(clinicId, id);
    const records = await this.deps.records.listByPet(clinicId, view.appointment.petId, HISTORY_RECORDS);
    return {
      appointment: view,
      reason: view.appointment.reason,
      triageNote: view.appointment.triageNote,
      urgency: view.appointment.urgency,
      lastRecords: records.slice(0, BRIEF_RECORDS),
      dueVaccinations: dueVaccinations(records, this.deps.clock.now(), await this.clinicZone(clinicId)),
      lastWeight: weightTrend(records),
    };
  }

  async synopsis(actor: Actor, id: string): Promise<string[]> {
    const clinicId = clinicFor(actor, undefined);
    const view = await this.view(clinicId, id);
    return this.synopsisForPet(clinicId, view.appointment.petId);
  }

  patientSynopsis(actor: Actor, petId: string): Promise<string[]> {
    return this.synopsisForPet(clinicFor(actor, undefined), petId);
  }

  async homeCareDraft(actor: Actor, id: string): Promise<string> {
    const clinicId = clinicFor(actor, undefined);
    const view = await this.view(clinicId, id);
    if (view.appointment.status !== 'completed')
      throw new ConflictError('Home-care instructions are written once the visit is completed');
    const pet = await this.patient(clinicId, view.appointment.petId);
    const timeZone = await this.clinicZone(clinicId);
    const now = this.deps.clock.now();
    const records = await this.deps.records.listByPet(clinicId, pet.id, HISTORY_RECORDS);
    return this.homeCareAgent.draft({
      petName: pet.name,
      species: pet.species,
      ageYears: ageInYears(pet.birthDate, now),
      visitDate: formatVisitDate(view.appointment.startsAt, timeZone),
      reason: view.appointment.reason,
      today: zonedDateIso(now, timeZone),
      records: recordsOfVisit(records, view.appointment.startsAt, timeZone).map(toModelRecord),
    });
  }

  async prep(actor: Actor, id: string): Promise<string[]> {
    const clinicId = clinicFor(actor, undefined);
    const view = await this.view(clinicId, id);
    if (actor.role === 'owner') {
      const owner = await requireOwner(this.deps.owners, actor);
      if (view.ownerId !== owner.id) throw new NotFoundError('Appointment not found');
    }
    const key = `${view.appointment.id}:${view.appointment.reason}`;
    return this.preparations.remember(key, this.deps.clock.now().getTime(), () =>
      this.prepForView(clinicId, view),
    );
  }

  private async prepForView(clinicId: string, view: AppointmentView): Promise<string[]> {
    const pet = await this.patient(clinicId, view.appointment.petId);
    const timeZone = await this.clinicZone(clinicId);
    const now = this.deps.clock.now();
    const records = await this.deps.records.listByPet(clinicId, pet.id, HISTORY_RECORDS);
    const past = await this.deps.appointments.listForClinic(clinicId, { petId: pet.id, status: 'completed' });
    return this.prepAgent.run({
      petName: pet.name,
      species: pet.species,
      ageYears: ageInYears(pet.birthDate, now),
      reason: view.appointment.reason,
      today: zonedDateIso(now, timeZone),
      firstVisit: records.length === 0 && past.length === 0,
      records: recordsForSynopsis(records)
        .slice(0, PREP_RECENT_RECORDS)
        .map((record) => ({
          kind: record.kind,
          occurredAt: utcDateIso(record.occurredAt),
          data: record.data,
        })),
    });
  }

  private async synopsisForPet(clinicId: string, petId: string): Promise<string[]> {
    const pet = await this.patient(clinicId, petId);
    const records = await this.deps.records.listByPet(clinicId, pet.id, HISTORY_RECORDS);
    if (records.length === 0) return [];
    const now = this.deps.clock.now();
    const today = zonedDateIso(now, await this.clinicZone(clinicId));
    const newest = records.reduce((latest, record) => Math.max(latest, record.updatedAt.getTime()), 0);
    const key = `${pet.id}:${today}:${records.length}:${newest}`;
    this.synopses.forgetOthers(`${pet.id}:`, key);
    return this.synopses.remember(key, now.getTime(), () =>
      this.synopsisAgent.run({
        petName: pet.name,
        species: pet.species,
        breed: pet.breed,
        ageYears: ageInYears(pet.birthDate, now),
        today,
        records: recordsForSynopsis(records).map(toModelRecord),
      }),
    );
  }

  private async view(clinicId: string, id: string): Promise<AppointmentView> {
    const view = await this.deps.appointments.findView(clinicId, id);
    if (!view) throw new NotFoundError('Appointment not found');
    return view;
  }

  private async patient(clinicId: string, petId: string) {
    const pet = await this.deps.pets.findById(clinicId, petId);
    if (!pet) throw new NotFoundError('Patient not found');
    return pet;
  }

  private async clinicZone(clinicId: string): Promise<string> {
    return (await this.deps.clinics.findById(clinicId))?.timezone ?? FALLBACK_TIME_ZONE;
  }
}
