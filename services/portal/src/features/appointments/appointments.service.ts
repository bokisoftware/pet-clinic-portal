import type { RecordsRepo } from '../records/records.repository.js';
import { type Actor, clinicFor, requireOwner } from '../../common/auth/actor.js';
import type { ModelProvider } from '../../common/ai/provider.js';
import { mayMove, statusesThatMayMoveTo } from '../../common/appointment-status.js';
import {
  allowedDurationsText,
  hoursText,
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
import {
  bookedForOwnerText,
  bookedForVetText,
  cancelledText,
  completedText,
  confirmedText,
  formatWhen,
  requestedText,
  movedText,
  type NotificationText,
} from '../../common/notify-text.js';
import { silentLogger, type WarnLogger } from '../../common/observability/logger.js';
import { ageInYears, MINUTE_MS, type Clock } from '../../common/time.js';
import type { Appointment, AppointmentStatus } from '../../db/schema/appointments.js';
import type { Clinic } from '../../db/schema/clinics.js';
import type { Pet } from '../../db/schema/pets.js';
import type { User } from '../../db/schema/users.js';
import type { UsersRepo } from '../auth/users.repository.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PetsRepo } from '../pets/pets.repository.js';
import { TriageAgent } from './agents/triage.agent.js';
import type { AppointmentFilters, AppointmentsRepo, AppointmentView } from './appointments.repository.js';
import type { CreateAppointmentBody, RescheduleAppointmentBody } from './appointments.schema.js';
import type { Static } from '@sinclair/typebox';

export type RescheduleInput = Static<typeof RescheduleAppointmentBody>;
export type CreateAppointmentInput = Static<typeof CreateAppointmentBody>;
export type ListFilters = {
  mine?: boolean;
  petId?: string;
  status?: AppointmentStatus;
  from?: string;
  to?: string;
};
export type AppointmentDetail = AppointmentView;

const VISIT_RECORD_WINDOW_MS = 12 * 60 * 60 * 1000;

export type AppointmentsDeps = {
  appointments: AppointmentsRepo;
  pets: PetsRepo;
  users: UsersRepo;
  clinics: ClinicsRepo;
  owners: OwnersRepo;
  notifications: NotificationsService;
  provider: ModelProvider;
  clock: Clock;
  log?: WarnLogger;
  records?: Pick<RecordsRepo, 'listByPet'>;
};

type Booking = { clinic: Clinic; pet: Pet; vet: User; startsAt: Date; endsAt: Date; reason: string };

function invalid(path: string, summary: string, message: string): ValidationError {
  return new ValidationError(summary, [{ path, message }]);
}

export class AppointmentsService {
  private readonly triage: TriageAgent;
  private readonly log: WarnLogger;

  constructor(private readonly deps: AppointmentsDeps) {
    this.triage = new TriageAgent(deps.provider);
    this.log = deps.log ?? silentLogger;
  }

  async create(actor: Actor, input: CreateAppointmentInput): Promise<AppointmentView> {
    const byStaff = actor.role === 'vet';
    const owner = byStaff ? null : await requireOwner(this.deps.owners, actor);
    const clinicId = owner ? owner.clinicId : clinicFor(actor, undefined);
    const pet = await this.deps.pets.findById(clinicId, input.petId);
    if (!pet) throw new NotFoundError('Pet not found');
    if (owner && pet.ownerId !== owner.id) throw new ForbiddenError('This pet belongs to another owner');
    const booking = await this.validateBooking(clinicId, pet, input, { byStaff });
    const created = await this.deps.appointments.create({
      petId: pet.id,
      clinicId,
      vetUserId: booking.vet.id,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      status: byStaff ? 'confirmed' : 'requested',
      reason: booking.reason,
    });
    if (!booking.clinic.aiOff.includes('booking_triage'))
      await this.triageBooking(clinicId, created.id, booking);
    const view = await this.view(clinicId, created.id);
    await this.notifyBooked(view, booking, byStaff ? actor.sub : null);
    return view;
  }

  private async validateBooking(
    clinicId: string,
    pet: Pet,
    input: CreateAppointmentInput,
    { byStaff, movingId }: { byStaff: boolean; movingId?: string },
  ): Promise<Booking> {
    if (pet.archivedAt) throw invalid('petId', 'Archived pets cannot be booked', 'Pet is archived');
    const vet = await this.deps.users.findVet(clinicId, input.vetUserId);
    if (!vet || !vet.isActive)
      throw invalid(
        'vetUserId',
        'The vet must be active staff of your clinic',
        'Not an active vet at this clinic',
      );
    if (!isAllowedDuration(input.durationMinutes))
      throw invalid('durationMinutes', `Duration must be ${allowedDurationsText()}`, 'Invalid');
    const startsAt = new Date(input.startsAt);
    if (Number.isNaN(startsAt.getTime())) throw invalid('startsAt', 'Invalid start', 'Not a valid date-time');
    const endsAt = new Date(startsAt.getTime() + input.durationMinutes * MINUTE_MS);
    const now = this.deps.clock.now().getTime();
    if (byStaff && startsAt.getTime() < now)
      throw invalid('startsAt', 'Appointments cannot start in the past', 'In the past');
    if (!byStaff && startsAt.getTime() < now + MIN_LEAD_MS)
      throw invalid(
        'startsAt',
        `Appointments must start at least ${hoursText(MIN_LEAD_MS)} from now`,
        'Too soon',
      );
    const clinic = await this.deps.clinics.findById(clinicId);
    if (!clinic || !clinic.isActive) throw new ValidationError('Clinic is not active');
    if (!insideOpeningHours(clinic, startsAt, endsAt))
      throw invalid('startsAt', 'Outside the clinic opening hours', 'Clinic is closed at this time');
    const clashes = await this.deps.appointments.findOpenForVetBetween(clinicId, vet.id, startsAt, endsAt);
    if (
      clashes.some(
        (clash) => clash.id !== movingId && overlaps(startsAt, endsAt, clash.startsAt, clash.endsAt),
      )
    )
      throw new ConflictError('The vet is already booked at this time', [
        { path: 'startsAt', message: 'Slot taken' },
      ]);
    const reason = input.reason.trim();
    if (!reason) throw invalid('reason', 'A reason is required', 'Required');
    return { clinic, pet, vet, startsAt, endsAt, reason };
  }

  private async triageBooking(clinicId: string, appointmentId: string, booking: Booking): Promise<void> {
    let triage;
    try {
      triage = await this.triage.run({
        reason: booking.reason,
        species: booking.pet.species,
        ageYears: ageInYears(booking.pet.birthDate, this.deps.clock.now()),
      });
    } catch (error) {
      this.log.warn({ err: errorMessage(error), appointmentId }, 'triage fell back to no urgency');
      return;
    }
    await this.deps.appointments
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
    const visit = {
      petName: view.petName,
      when: formatWhen(view.appointment.startsAt, booking.clinic.timezone),
      reason: booking.reason,
    };
    if (bookedByVetId === null) {
      const vets = await this.deps.users.listActiveVets(view.appointment.clinicId);
      const managers = vets.filter((vet) => vet.isManager).map((vet) => vet.id);
      for (const recipient of new Set([view.appointment.vetUserId, ...managers]))
        await this.notify(
          view,
          recipient,
          'appointment.requested',
          requestedText(visit, view.ownerDisplayName),
        );
      return;
    }
    await this.notify(
      view,
      view.ownerUserId,
      'appointment.confirmed',
      bookedForOwnerText(visit, view.vetDisplayName),
    );
    if (booking.vet.id !== bookedByVetId)
      await this.notify(
        view,
        booking.vet.id,
        'appointment.confirmed',
        bookedForVetText(visit, view.ownerDisplayName),
      );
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
      const owner = await requireOwner(this.deps.owners, actor);
      return this.deps.appointments.listForOwner(owner.clinicId, owner.id, repoFilters);
    }
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    if (actor.role === 'vet' && filters.mine) repoFilters.vetUserId = actor.sub;
    return this.deps.appointments.listForClinic(clinicId, repoFilters);
  }

  async get(actor: Actor, id: string, clinicIdForAdmin: string | undefined): Promise<AppointmentView> {
    const view = await this.view(clinicFor(actor, clinicIdForAdmin), id);
    if (actor.role === 'owner') {
      const owner = await requireOwner(this.deps.owners, actor);
      if (view.ownerId !== owner.id) throw new ForbiddenError('This appointment belongs to another owner');
    }
    return view;
  }

  async confirm(actor: Actor, id: string, clinicIdForAdmin: string | undefined): Promise<AppointmentView> {
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    const view = await this.apply(clinicId, await this.require(clinicId, id), { status: 'confirmed' });
    const when = await this.when(clinicId, view.appointment.startsAt);
    await this.notify(
      view,
      view.ownerUserId,
      'appointment.confirmed',
      confirmedText(view.petName, when, view.vetDisplayName),
    );
    return view;
  }

  async cancel(
    actor: Actor,
    id: string,
    reason: string | undefined,
    clinicIdForAdmin: string | undefined,
  ): Promise<AppointmentView> {
    if (actor.role === 'admin') throw new ForbiddenError('Only the clinic cancels its appointments');
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    const current = await this.require(clinicId, id);
    assertTransition(current, 'cancelled');
    const trimmed = reason?.trim() ?? '';
    if (actor.role === 'owner') await this.assertOwnerMayCancel(actor, clinicId, current);
    else if (!trimmed) throw invalid('reason', 'A reason is required when staff cancel', 'Required');
    const view = await this.apply(clinicId, current, {
      status: 'cancelled',
      cancelledByUserId: actor.sub,
      cancelReason: trimmed || null,
    });
    const recipient = actor.role === 'owner' ? view.appointment.vetUserId : view.ownerUserId;
    const when = await this.when(clinicId, view.appointment.startsAt);
    await this.notify(
      view,
      recipient,
      'appointment.cancelled',
      cancelledText(view.petName, when, trimmed || null),
    );
    return view;
  }

  async reschedule(actor: Actor, id: string, input: RescheduleInput): Promise<AppointmentView> {
    if (actor.role === 'admin') throw new ForbiddenError('Only the clinic moves its appointments');
    const clinicId = clinicFor(actor, undefined);
    const current = await this.require(clinicId, id);
    if (current.status !== 'requested' && current.status !== 'confirmed')
      throw new ConflictError('Only an upcoming appointment can be moved');
    const byStaff = actor.role === 'vet';
    if (!byStaff) await this.assertOwnerMayCancel(actor, clinicId, current);
    const pet = await this.deps.pets.findById(clinicId, current.petId);
    if (!pet) throw new NotFoundError('Pet not found');
    const booking = await this.validateBooking(
      clinicId,
      pet,
      {
        petId: pet.id,
        vetUserId: input.vetUserId ?? current.vetUserId,
        startsAt: input.startsAt,
        durationMinutes: Math.round((current.endsAt.getTime() - current.startsAt.getTime()) / MINUTE_MS),
        reason: current.reason,
      },
      { byStaff, movingId: current.id },
    );
    await this.deps.appointments.update(clinicId, current.id, {
      vetUserId: booking.vet.id,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      status: byStaff ? current.status : 'requested',
    });
    const view = await this.view(clinicId, current.id);
    const when = formatWhen(view.appointment.startsAt, booking.clinic.timezone);
    await this.notify(
      view,
      byStaff ? view.ownerUserId : view.appointment.vetUserId,
      byStaff ? 'appointment.confirmed' : 'appointment.requested',
      movedText(view.petName, when),
    );
    return view;
  }

  private async assertOwnerMayCancel(actor: Actor, clinicId: string, current: Appointment): Promise<void> {
    const owner = await requireOwner(this.deps.owners, actor);
    const pet = await this.deps.pets.findById(clinicId, current.petId);
    if (!pet || pet.ownerId !== owner.id)
      throw new ForbiddenError('This appointment belongs to another owner');
    if (current.startsAt.getTime() - this.deps.clock.now().getTime() < OWNER_CANCEL_WINDOW_MS)
      throw new ConflictError(
        `Owners may cancel up to ${hoursText(OWNER_CANCEL_WINDOW_MS)} before the start; please call the clinic`,
      );
  }

  async complete(actor: Actor, id: string): Promise<AppointmentView> {
    const clinicId = clinicFor(actor, undefined);
    const current = await this.require(clinicId, id);
    if (current.vetUserId !== actor.sub)
      throw new ForbiddenError('Only the assigned vet can complete an appointment');
    assertTransition(current, 'completed');
    await this.requireSomethingRecorded(clinicId, current);
    const view = await this.apply(clinicId, current, { status: 'completed' });
    await this.notify(
      view,
      view.ownerUserId,
      'appointment.completed',
      completedText(view.petName, view.vetDisplayName),
    );
    return view;
  }

  async noShow(actor: Actor, id: string, clinicIdForAdmin: string | undefined): Promise<AppointmentView> {
    const clinicId = clinicFor(actor, clinicIdForAdmin);
    return this.apply(clinicId, await this.require(clinicId, id), { status: 'no_show' });
  }

  private async requireSomethingRecorded(clinicId: string, visit: Appointment): Promise<void> {
    if (!this.deps.records) return;
    const from = Math.min(visit.startsAt.getTime(), this.deps.clock.now().getTime()) - VISIT_RECORD_WINDOW_MS;
    const rows = await this.deps.records.listByPet(clinicId, visit.petId, 50);
    const recorded = rows.some((row) => !row.byOwner && row.occurredAt.getTime() >= from);
    if (!recorded)
      throw new ValidationError('Record what was done before completing the visit', [
        { path: 'records', message: 'Add at least a note' },
      ]);
  }

  private async require(clinicId: string, id: string): Promise<Appointment> {
    const current = await this.deps.appointments.findById(clinicId, id);
    if (!current) throw new NotFoundError('Appointment not found');
    return current;
  }

  private async apply(
    clinicId: string,
    current: Appointment,
    patch: Partial<Appointment> & { status: AppointmentStatus },
  ): Promise<AppointmentView> {
    assertTransition(current, patch.status);
    const updated = await this.deps.appointments.transition(
      clinicId,
      current.id,
      statusesThatMayMoveTo(patch.status),
      patch,
    );
    if (!updated) throw new ConflictError('The appointment changed in the meantime; reload and try again');
    return this.view(clinicId, current.id);
  }

  private async when(clinicId: string, at: Date): Promise<string> {
    const clinic = await this.deps.clinics.findById(clinicId);
    return formatWhen(at, clinic?.timezone ?? 'UTC');
  }

  private async view(clinicId: string, id: string): Promise<AppointmentView> {
    const view = await this.deps.appointments.findView(clinicId, id);
    if (!view) throw new NotFoundError('Appointment not found');
    return view;
  }

  private notify(
    view: AppointmentView,
    recipientUserId: string,
    kind:
      'appointment.requested' | 'appointment.confirmed' | 'appointment.cancelled' | 'appointment.completed',
    text: NotificationText,
  ) {
    return this.deps.notifications.notify({
      clinicId: view.appointment.clinicId,
      recipientUserId,
      kind,
      ...text,
      data: { petId: view.appointment.petId, appointmentId: view.appointment.id },
    });
  }
}

function assertTransition(current: Appointment, next: AppointmentStatus): void {
  if (!mayMove(current.status, next))
    throw new ConflictError(`Cannot move an appointment from ${current.status} to ${next}`);
}
