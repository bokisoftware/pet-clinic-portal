import { type Actor, clinicFor, requireOwner } from '../../common/auth/actor.js';
import { HomeCareAgent } from './agents/home-care.agent.js';
import { SynopsisAgent } from './agents/synopsis.agent.js';
import { TriageAgent } from './agents/triage.agent.js';
import { VisitPrepAgent } from './agents/visit-prep.agent.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import {
  insideOpeningHours,
  isAllowedDuration,
  MIN_LEAD_MS,
  overlaps,
  OWNER_CANCEL_WINDOW_MS,
} from '../../common/booking.js';
import {
  ConflictError,
  errorMessage,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../common/http/errors.js';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
import { formatWhen } from '../../common/notify-text.js';
import {
  addDaysIso,
  ageInYears,
  DAY_MS,
  MINUTE_MS,
  utcDateIso,
  zonedDateIso,
  type Clock,
} from '../../common/time.js';
import type { AppointmentFilters, AppointmentsRepo, AppointmentView } from './appointments.repository.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { PetsRepo } from '../pets/pets.repository.js';
import type { RecordsRepo } from '../records/records.repository.js';
import type { UsersRepo } from '../auth/users.repository.js';
import { appointmentStatus, type Appointment, type AppointmentStatus } from '../../db/schema/appointments.js';
import type { Clinic } from '../../db/schema/clinics.js';
import type { Pet } from '../../db/schema/pets.js';
import type { RecordRow } from '../../db/schema/records.js';
import type { User } from '../../db/schema/users.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { CreateAppointmentBody, WEIGHT_TRENDS } from './appointments.schema.js';
import type { Static } from '@sinclair/typebox';
import type { Urgency } from '../../common/vocabulary.js';
type WeightTrend = (typeof WEIGHT_TRENDS)[number];

export type CreateAppointmentInput = Static<typeof CreateAppointmentBody>;
export type ListFilters = {
  mine?: boolean;
  petId?: string;
  status?: AppointmentStatus;
  from?: string;
  to?: string;
};
export type AppointmentDetail = AppointmentView;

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

const BRIEF_RECORDS = 5;
const HISTORY_RECORDS = 200;
const SYNOPSIS_RECENT_RECORDS = 30;
const SYNOPSIS_SUMMARY_CHARS = 300;
const DUE_WINDOW_DAYS = 30;
const PREP_RECENT_RECORDS = 10;
const PREP_CACHE_TTL_MS = DAY_MS;
const PREP_CACHE_MAX = 500;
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

type PrepEntry = { lines: Promise<string[]>; expiresAt: number };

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
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
}

type Booking = { clinic: Clinic; pet: Pet; vet: User; startsAt: Date; endsAt: Date; reason: string };

export function recordsForSynopsis(records: RecordRow[]): RecordRow[] {
  const newestFirst = [...records].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  const chosen = new Set(newestFirst.slice(0, SYNOPSIS_RECENT_RECORDS));
  const latestOfKind = new Set<string>();
  for (const record of newestFirst) {
    const vaccine =
      record.kind === 'vaccination' && 'vaccine' in record.data ? record.data.vaccine.toLowerCase() : '';
    const key = `${record.kind}:${vaccine}`;
    if (latestOfKind.has(key)) continue;
    latestOfKind.add(key);
    chosen.add(record);
  }
  return newestFirst.filter((record) => chosen.has(record));
}

const TRANSITIONS: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  requested: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled', 'no_show'],
  completed: [],
  cancelled: [],
  no_show: [],
};

export class AppointmentsService {
  private readonly triage: TriageAgent;
  private readonly synopsisAgent: SynopsisAgent;
  private readonly homeCareAgent: HomeCareAgent;
  private readonly prepAgent: VisitPrepAgent;
  private readonly synopsisCache = new Map<string, Promise<string[]>>();
  private readonly prepCache = new Map<string, PrepEntry>();

  constructor(
    private readonly appointments: AppointmentsRepo,
    private readonly pets: PetsRepo,
    private readonly users: UsersRepo,
    private readonly clinics: ClinicsRepo,
    private readonly owners: OwnersRepo,
    private readonly records: RecordsRepo,
    private readonly notifications: NotificationsService,
    provider: ModelProvider,
    private readonly clock: Clock,
    private readonly log: WarnLogger = silentLogger,
  ) {
    this.triage = new TriageAgent(provider);
    this.synopsisAgent = new SynopsisAgent(provider);
    this.homeCareAgent = new HomeCareAgent(provider);
    this.prepAgent = new VisitPrepAgent(provider);
  }

  async create(actor: Actor, input: CreateAppointmentInput): Promise<AppointmentView> {
    const byStaff = actor.role === 'vet';
    const owner = byStaff ? null : await requireOwner(this.owners, actor);
    const clinicId = owner ? owner.clinicId : clinicFor(actor, undefined);
    const pet = await this.pets.findById(clinicId, input.petId);
    if (!pet) throw new NotFoundError('Pet not found');
    if (owner && pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner');
    const booking = await this.validateBooking(clinicId, pet, input, byStaff);
    const created = await this.appointments.create({
      petId: pet.id,
      clinicId,
      vetUserId: booking.vet.id,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      status: byStaff ? 'confirmed' : 'requested',
      reason: booking.reason,
    });
    await this.triageBooking(clinicId, created.id, booking);
    const view = await this.view(clinicId, created.id);
    await this.notifyBooked(view, booking, byStaff ? actor.sub : null);
    return view;
  }

  private async validateBooking(
    clinicId: string,
    pet: Pet,
    input: CreateAppointmentInput,
    byStaff: boolean,
  ): Promise<Booking> {
    if (pet.archivedAt)
      throw new ValidationError('Archived pets cannot be booked', [
        { path: 'petId', message: 'Pet is archived' },
      ]);
    const vet = await this.users.findVet(clinicId, input.vetUserId);
    if (!vet || !vet.isActive) {
      throw new ValidationError('The vet must be active staff of your clinic', [
        { path: 'vetUserId', message: 'Not an active vet at this clinic' },
      ]);
    }
    if (!isAllowedDuration(input.durationMinutes)) {
      throw new ValidationError('Duration must be 15, 30 or 60 minutes', [
        { path: 'durationMinutes', message: 'Invalid' },
      ]);
    }
    const startsAt = new Date(input.startsAt);
    if (Number.isNaN(startsAt.getTime()))
      throw new ValidationError('Invalid start', [{ path: 'startsAt', message: 'Not a valid date-time' }]);
    const endsAt = new Date(startsAt.getTime() + input.durationMinutes * MINUTE_MS);
    const now = this.clock.now().getTime();
    if (byStaff && startsAt.getTime() < now) {
      throw new ValidationError('Appointments cannot start in the past', [
        { path: 'startsAt', message: 'In the past' },
      ]);
    }
    if (!byStaff && startsAt.getTime() < now + MIN_LEAD_MS) {
      throw new ValidationError('Appointments must start at least 1 hour from now', [
        { path: 'startsAt', message: 'Too soon' },
      ]);
    }
    const clinic = await this.clinics.findById(clinicId);
    if (!clinic || !clinic.isActive) throw new ValidationError('Clinic is not active');
    if (!insideOpeningHours(clinic, startsAt, endsAt)) {
      throw new ValidationError('Outside the clinic opening hours', [
        { path: 'startsAt', message: 'Clinic is closed at this time' },
      ]);
    }
    const clashes = await this.appointments.findOpenForVetBetween(clinicId, vet.id, startsAt, endsAt);
    if (clashes.some((c) => overlaps(startsAt, endsAt, c.startsAt, c.endsAt))) {
      throw new ConflictError('The vet is already booked at this time', [
        { path: 'startsAt', message: 'Slot taken' },
      ]);
    }
    const reason = input.reason.trim();
    if (!reason) throw new ValidationError('A reason is required', [{ path: 'reason', message: 'Required' }]);
    return { clinic, pet, vet, startsAt, endsAt, reason };
  }

  private async triageBooking(clinicId: string, appointmentId: string, booking: Booking): Promise<void> {
    let triage;
    try {
      triage = await this.triage.run({
        reason: booking.reason,
        species: booking.pet.species,
        ageYears: ageInYears(booking.pet.birthDate, this.clock.now()),
      });
    } catch (error) {
      this.log.warn({ err: errorMessage(error), appointmentId }, 'triage fell back to no urgency');
      return;
    }
    await this.appointments
      .update(clinicId, appointmentId, { urgency: triage.urgency, triageNote: triage.note })
      .catch((error: unknown) =>
        this.log.warn({ err: errorMessage(error), appointmentId }, 'triage result not saved'),
      );
  }

  private async notifyBooked(
    view: AppointmentView,
    booking: Booking,
    bookedByVetId: string | null,
  ): Promise<void> {
    const clinicId = booking.clinic.id;
    const when = formatWhen(view.appointment.startsAt, booking.clinic.timezone);
    const data = notificationData(view);
    if (bookedByVetId === null) {
      await this.notifications.notify({
        clinicId,
        recipientUserId: view.appointment.vetUserId,
        kind: 'appointment.requested',
        title: `New booking: ${view.petName}, ${when}`,
        body: `${view.ownerDisplayName} requested an appointment for ${view.petName}: ${booking.reason}`,
        data,
      });
      return;
    }
    await this.notifications.notify({
      clinicId,
      recipientUserId: view.ownerUserId,
      kind: 'appointment.confirmed',
      title: `Booked: ${view.petName}, ${when} with ${view.vetDisplayName}`,
      body: `The clinic booked an appointment for ${view.petName}: ${booking.reason}`,
      data,
    });
    if (booking.vet.id !== bookedByVetId)
      await this.notifications.notify({
        clinicId,
        recipientUserId: booking.vet.id,
        kind: 'appointment.confirmed',
        title: `Booked for you: ${view.petName}, ${when}`,
        body: `${view.ownerDisplayName}'s ${view.petName}: ${booking.reason}`,
        data,
      });
  }

  async list(
    actor: Actor,
    filters: ListFilters,
    clinicIdForAdmin: string | undefined,
  ): Promise<AppointmentView[]> {
    const repoFilters: AppointmentFilters = {};
    if (filters.status) repoFilters.status = filters.status;
    if (filters.from) repoFilters.from = new Date(filters.from);
    if (filters.to) repoFilters.to = new Date(filters.to);
    if (filters.petId) repoFilters.petId = filters.petId;
    if (actor.role === 'owner') {
      const owner = await requireOwner(this.owners, actor);
      return this.appointments.listForOwner(owner.clinicId, owner.id, repoFilters);
    }
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    if (actor.role === 'vet' && filters.mine) repoFilters.vetUserId = actor.sub;
    return this.appointments.listForClinic(clinicId, repoFilters);
  }

  async get(actor: Actor, id: string, clinicIdForAdmin: string | undefined): Promise<AppointmentView> {
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    const view = await this.appointments.findView(clinicId, id);
    if (!view) throw new NotFoundError('Appointment not found');
    if (actor.role === 'owner') {
      const owner = await requireOwner(this.owners, actor);
      if (view.ownerId !== owner.id) throw new ForbiddenError('This appointment belongs to another owner');
    }
    return view;
  }

  async confirm(actor: Actor, id: string, clinicIdForAdmin: string | undefined): Promise<AppointmentView> {
    if (actor.role === 'owner') throw new ForbiddenError('Owners cannot confirm appointments');
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    const current = await this.require(clinicId, id);
    this.assertTransition(current, 'confirmed');
    const view = await this.apply(clinicId, current, { status: 'confirmed' });
    await this.notifications.notify({
      clinicId,
      recipientUserId: view.ownerUserId,
      kind: 'appointment.confirmed',
      title: `Confirmed: ${view.petName}, ${await this.when(clinicId, view.appointment.startsAt)} with ${view.vetDisplayName}`,
      body: `Your appointment for ${view.petName} has been confirmed by ${view.vetDisplayName}.`,
      data: notificationData(view),
    });
    return view;
  }

  async cancel(
    actor: Actor,
    id: string,
    reason: string | undefined,
    clinicIdForAdmin: string | undefined,
  ): Promise<AppointmentView> {
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    const current = await this.require(clinicId, id);
    this.assertTransition(current, 'cancelled');
    const trimmed = reason?.trim() ?? '';
    if (actor.role === 'owner') {
      const owner = await requireOwner(this.owners, actor);
      const pet = await this.pets.findById(clinicId, current.petId);
      if (!pet || pet.ownerId !== owner.id)
        throw new ForbiddenError('This appointment belongs to another owner');
      if (current.startsAt.getTime() - this.clock.now().getTime() < OWNER_CANCEL_WINDOW_MS) {
        throw new ConflictError('Owners may cancel up to 2 hours before the start; please call the clinic');
      }
    } else if (!trimmed) {
      throw new ValidationError('A reason is required when staff cancel', [
        { path: 'reason', message: 'Required' },
      ]);
    }
    const view = await this.apply(clinicId, current, {
      status: 'cancelled',
      cancelledByUserId: actor.sub,
      cancelReason: trimmed || null,
    });
    const recipientUserId = actor.role === 'owner' ? view.appointment.vetUserId : view.ownerUserId;
    await this.notifications.notify({
      clinicId,
      recipientUserId,
      kind: 'appointment.cancelled',
      title: `Cancelled: ${view.petName}, ${await this.when(clinicId, view.appointment.startsAt)}`,
      body: trimmed ? `Reason: ${trimmed}` : `The appointment for ${view.petName} was cancelled.`,
      data: notificationData(view),
    });
    return view;
  }

  async complete(actor: Actor, id: string): Promise<AppointmentView> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only the assigned vet can complete an appointment');
    const clinicId = clinicFor(actor, undefined);
    const current = await this.require(clinicId, id);
    if (current.vetUserId !== actor.sub)
      throw new ForbiddenError('Only the assigned vet can complete an appointment');
    this.assertTransition(current, 'completed');
    const view = await this.apply(clinicId, current, { status: 'completed' });
    await this.notifications.notify({
      clinicId,
      recipientUserId: view.ownerUserId,
      kind: 'appointment.completed',
      title: `Visit summary for ${view.petName} is ready`,
      body: `${view.vetDisplayName} completed the visit for ${view.petName}.`,
      data: notificationData(view),
    });
    return view;
  }

  async noShow(actor: Actor, id: string, clinicIdForAdmin: string | undefined): Promise<AppointmentView> {
    if (actor.role === 'owner') throw new ForbiddenError('Owners cannot mark no-shows');
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    const current = await this.require(clinicId, id);
    this.assertTransition(current, 'no_show');
    return this.apply(clinicId, current, { status: 'no_show' });
  }

  async brief(actor: Actor, id: string): Promise<Brief> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only vets see the pre-visit brief');
    const clinicId = clinicFor(actor, undefined);
    const view = await this.appointments.findView(clinicId, id);
    if (!view) throw new NotFoundError('Appointment not found');
    const records = await this.records.listByPet(clinicId, view.appointment.petId, HISTORY_RECORDS);
    return {
      appointment: view,
      reason: view.appointment.reason,
      triageNote: view.appointment.triageNote,
      urgency: view.appointment.urgency,
      lastRecords: records.slice(0, BRIEF_RECORDS),
      dueVaccinations: dueVaccinations(
        records,
        this.clock.now(),
        (await this.clinics.findById(clinicId))?.timezone,
      ),
      lastWeight: weightTrend(records),
    };
  }

  async synopsis(actor: Actor, id: string): Promise<string[]> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only vets see the pre-visit brief');
    const clinicId = clinicFor(actor, undefined);
    const view = await this.appointments.findView(clinicId, id);
    if (!view) throw new NotFoundError('Appointment not found');
    return this.synopsisForPet(clinicId, view.appointment.petId);
  }

  async patientSynopsis(actor: Actor, petId: string): Promise<string[]> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only vets see the history summary');
    return this.synopsisForPet(clinicFor(actor, undefined), petId);
  }

  async homeCareDraft(actor: Actor, id: string): Promise<string> {
    if (actor.role !== 'vet') throw new ForbiddenError('Only vets write home-care instructions');
    const clinicId = clinicFor(actor, undefined);
    const view = await this.appointments.findView(clinicId, id);
    if (!view) throw new NotFoundError('Appointment not found');
    if (view.appointment.status !== 'completed')
      throw new ConflictError('Home-care instructions are written once the visit is completed');
    const pet = await this.pets.findById(clinicId, view.appointment.petId);
    if (!pet) throw new NotFoundError('Patient not found');
    const timeZone = (await this.clinics.findById(clinicId))?.timezone ?? 'UTC';
    const now = this.clock.now();
    const records = await this.records.listByPet(clinicId, pet.id, HISTORY_RECORDS);
    return this.homeCareAgent.draft({
      petName: pet.name,
      species: pet.species,
      ageYears: ageInYears(pet.birthDate, now),
      visitDate: formatVisitDate(view.appointment.startsAt, timeZone),
      reason: view.appointment.reason,
      today: zonedDateIso(now, timeZone),
      records: recordsOfVisit(records, view.appointment.startsAt, timeZone).map((record) => ({
        kind: record.kind,
        occurredAt: utcDateIso(record.occurredAt),
        data: record.data,
        summary: record.summary ? record.summary.slice(0, SYNOPSIS_SUMMARY_CHARS) : null,
      })),
    });
  }

  async prep(actor: Actor, id: string): Promise<string[]> {
    if (actor.role === 'admin') throw new ForbiddenError('Preparation notes are for owners and vets');
    const clinicId = clinicFor(actor, undefined);
    const view = await this.appointments.findView(clinicId, id);
    if (!view) throw new NotFoundError('Appointment not found');
    if (actor.role === 'owner') {
      const owner = await requireOwner(this.owners, actor);
      if (view.ownerId !== owner.id) throw new NotFoundError('Appointment not found');
    }
    const now = this.clock.now().getTime();
    const cacheKey = `${view.appointment.id}:${view.appointment.reason}`;
    const known = this.prepCache.get(cacheKey);
    if (known && known.expiresAt > now) return known.lines;
    const lines = this.prepForView(clinicId, view).catch((error: unknown) => {
      this.prepCache.delete(cacheKey);
      throw error;
    });
    this.prepCache.delete(cacheKey);
    this.prepCache.set(cacheKey, { lines, expiresAt: now + PREP_CACHE_TTL_MS });
    for (const key of this.prepCache.keys()) {
      if (this.prepCache.size <= PREP_CACHE_MAX) break;
      this.prepCache.delete(key);
    }
    return lines;
  }

  private async prepForView(clinicId: string, view: AppointmentView): Promise<string[]> {
    const pet = await this.pets.findById(clinicId, view.appointment.petId);
    if (!pet) throw new NotFoundError('Patient not found');
    const timeZone = (await this.clinics.findById(clinicId))?.timezone ?? 'UTC';
    const now = this.clock.now();
    const records = await this.records.listByPet(clinicId, pet.id, HISTORY_RECORDS);
    const past = await this.appointments.listForClinic(clinicId, { petId: pet.id, status: 'completed' });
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
    const pet = await this.pets.findById(clinicId, petId);
    if (!pet) throw new NotFoundError('Patient not found');
    const records = await this.records.listByPet(clinicId, pet.id, HISTORY_RECORDS);
    if (records.length === 0) return [];
    const clinic = await this.clinics.findById(clinicId);
    const now = this.clock.now();
    const today = zonedDateIso(now, clinic?.timezone ?? 'UTC');
    const newest = records.reduce((latest, record) => Math.max(latest, record.updatedAt.getTime()), 0);
    const cacheKey = `${pet.id}:${today}:${records.length}:${newest}`;
    const known = this.synopsisCache.get(cacheKey);
    if (known) return known;
    const pending = this.synopsisAgent
      .run({
        petName: pet.name,
        species: pet.species,
        breed: pet.breed,
        ageYears: ageInYears(pet.birthDate, now),
        today,
        records: recordsForSynopsis(records).map((record) => ({
          kind: record.kind,
          occurredAt: utcDateIso(record.occurredAt),
          data: record.data,
          summary: record.summary ? record.summary.slice(0, SYNOPSIS_SUMMARY_CHARS) : null,
        })),
      })
      .catch((error: unknown) => {
        this.synopsisCache.delete(cacheKey);
        throw error;
      });
    for (const key of this.synopsisCache.keys())
      if (key.startsWith(`${pet.id}:`)) this.synopsisCache.delete(key);
    this.synopsisCache.set(cacheKey, pending);
    return pending;
  }

  private assertTransition(current: Appointment, next: AppointmentStatus): void {
    if (!TRANSITIONS[current.status].includes(next)) {
      throw new ConflictError(`Cannot move an appointment from ${current.status} to ${next}`);
    }
  }

  private async require(clinicId: string, id: string): Promise<Appointment> {
    const current = await this.appointments.findById(clinicId, id);
    if (!current) throw new NotFoundError('Appointment not found');
    return current;
  }

  private async apply(
    clinicId: string,
    current: Appointment,
    patch: Partial<Appointment> & { status: AppointmentStatus },
  ): Promise<AppointmentView> {
    const allowedFrom = appointmentStatus.enumValues.filter((status) =>
      TRANSITIONS[status].includes(patch.status),
    );
    const updated = await this.appointments.transition(clinicId, current.id, allowedFrom, patch);
    if (!updated) throw new ConflictError('The appointment changed in the meantime; reload and try again');
    return this.view(clinicId, current.id);
  }

  private async when(clinicId: string, at: Date): Promise<string> {
    const clinic = await this.clinics.findById(clinicId);
    return formatWhen(at, clinic?.timezone ?? 'UTC');
  }

  private async view(clinicId: string, id: string): Promise<AppointmentView> {
    const view = await this.appointments.findView(clinicId, id);
    if (!view) throw new NotFoundError('Appointment not found');
    return view;
  }
}

function notificationData(view: AppointmentView): { petId: string; appointmentId: string } {
  return { petId: view.appointment.petId, appointmentId: view.appointment.id };
}

export function dueVaccinations(records: RecordRow[], now: Date, timeZone = 'UTC'): Brief['dueVaccinations'] {
  const today = zonedDateIso(now, timeZone);
  const horizon = addDaysIso(today, DUE_WINDOW_DAYS);
  const latestByVaccine = new Map<string, RecordRow>();
  for (const r of records) {
    if (r.kind !== 'vaccination' || !('vaccine' in r.data)) continue;
    const key = r.data.vaccine.trim().toLowerCase();
    const known = latestByVaccine.get(key);
    if (!known || r.occurredAt > known.occurredAt) latestByVaccine.set(key, r);
  }
  const out: Brief['dueVaccinations'] = [];
  for (const r of latestByVaccine.values()) {
    if (!('vaccine' in r.data) || !r.data.nextDueAt) continue;
    if (r.data.nextDueAt > horizon) continue;
    out.push({
      recordId: r.id,
      vaccine: r.data.vaccine,
      nextDueAt: r.data.nextDueAt,
      overdue: r.data.nextDueAt < today,
    });
  }
  return out.sort((a, b) => a.nextDueAt.localeCompare(b.nextDueAt));
}

export function weightTrend(records: RecordRow[]): Brief['lastWeight'] {
  const weights = records
    .filter((r) => r.kind === 'weight' && 'kg' in r.data)
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  const last = weights[0];
  if (!last || !('kg' in last.data)) return null;
  const previous = weights[1];
  if (!previous || !('kg' in previous.data))
    return { kg: last.data.kg, occurredAt: last.occurredAt, trend: null, deltaKg: null };
  const delta = Math.round((last.data.kg - previous.data.kg) * 10) / 10;
  const trend = trendOf(delta);
  return { kg: last.data.kg, occurredAt: last.occurredAt, trend, deltaKg: delta };
}

function trendOf(delta: number): WeightTrend {
  if (Math.abs(delta) < 0.1) return 'stable';
  return delta > 0 ? 'up' : 'down';
}
