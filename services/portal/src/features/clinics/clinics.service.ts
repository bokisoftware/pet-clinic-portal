import { hashInviteToken, newInviteToken } from '../../common/auth/invite-token.js';
import type { Mailer } from '../../common/mail/mailer.js';
import { assertStrongPassword } from '../../common/auth/password-policy.js';
import { assertClinicScope, forbidInDemo, isDemoAdmin, type Actor } from '../../common/auth/actor.js';
import {
  allowedDurationsText,
  isAllowedDuration,
  MIN_LEAD_MS,
  openingWindow,
  overlaps,
  SLOT_STEP_MS,
  type DurationMinutes,
} from '../../common/booking.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type FieldError,
} from '../../common/http/errors.js';
import { formatWhen } from '../../common/notify-text.js';
import { hashPassword } from '../../common/auth/password.js';
import { MINUTE_MS, type Clock } from '../../common/time.js';
import { canonicalTimeZone } from '../../common/timezone.js';
import { normalizeEmail } from '../../common/http/validation.js';
import type { AppointmentsRepo } from '../appointments/appointments.repository.js';
import type { ClinicsRepo } from './clinics.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { PetsRepo } from '../pets/pets.repository.js';
import type { UsersRepo } from '../auth/users.repository.js';
import type { Appointment } from '../../db/schema/appointments.js';
import type { Clinic } from '../../db/schema/clinics.js';
import type { User } from '../../db/schema/users.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type {
  CreateClinicBody,
  UpdateClinicBody,
  CreateStaffBody,
  UpdateStaffBody,
  StaffMemberResponse,
  StaffDetailResponse,
} from './clinics.schema.js';
import type { Static } from '@sinclair/typebox';

export type StaffMember = Static<typeof StaffMemberResponse>;
export type StaffDetail = Static<typeof StaffDetailResponse>;

export type CreateClinicInput = Static<typeof CreateClinicBody>;
export type UpdateClinicInput = Static<typeof UpdateClinicBody>;
export type CreateStaffInput = Static<typeof CreateStaffBody>;
export type UpdateStaffInput = Static<typeof UpdateStaffBody>;
export type Slot = { startsAt: Date; endsAt: Date };
export type Availability = {
  date: string;
  timezone: string;
  vetUserId: string;
  durationMinutes: number;
  slots: Slot[];
};

export type DeactivationResult = {
  clinic: Clinic;
  deactivatedUsers: number;
  cancelledAppointments: Appointment[];
};
export type StaffDeactivationResult = { staff: StaffDetail; cancelledAppointments: Appointment[] };

export type SlotQuery = { vetUserId: string; date: string; durationMinutes: number };

const STAFF_INVITE_MS = 7 * 24 * 60 * 60 * 1000;

export type ClinicsDeps = {
  clinics: ClinicsRepo;
  users: UsersRepo;
  appointments: AppointmentsRepo;
  pets: PetsRepo;
  owners: OwnersRepo;
  notifications: NotificationsService;
  clock: Clock;
  mailer?: Mailer;
  publicBaseUrl?: string;
};

export class ClinicsService {
  constructor(private readonly deps: ClinicsDeps) {}

  async getBySlug(slug: string): Promise<Clinic> {
    const clinic = await this.deps.clinics.findBySlug(slug);
    if (!clinic) throw new NotFoundError('Clinic not found');
    return clinic;
  }

  async getById(id: string): Promise<Clinic> {
    const clinic = await this.deps.clinics.findById(id);
    if (!clinic) throw new NotFoundError('Clinic not found');
    return clinic;
  }

  async listStaff(slug: string): Promise<StaffMember[]> {
    const clinic = await this.getBySlug(slug);
    const vets = await this.deps.users.listActiveVets(clinic.id);
    return vets.map(toStaffMember);
  }

  async create(input: CreateClinicInput, actor: Actor): Promise<Clinic> {
    forbidInDemo(actor);
    validateClinicFields(input);
    if (await this.deps.clinics.findBySlug(input.slug)) {
      throw new ConflictError('A clinic with this slug already exists', [
        { path: 'slug', message: 'Already taken' },
      ]);
    }
    return this.deps.clinics.create({
      ...input,
      timezone: canonicalTimeZone(input.timezone) ?? input.timezone,
      isActive: true,
    });
  }

  async isManagerOf(actor: Actor, clinicId: string): Promise<boolean> {
    if (actor.role === 'admin') return !isDemoAdmin(actor) || actor.clinicId === clinicId;
    if (actor.role !== 'vet' || actor.clinicId !== clinicId) return false;
    const user = await this.deps.users.findById(actor.sub);
    return user?.isManager === true && user.isActive;
  }

  private async requireManager(actor: Actor, clinicId: string): Promise<void> {
    if (!(await this.isManagerOf(actor, clinicId)))
      throw new ForbiddenError('Only a clinic manager can do this');
  }

  async listTeam(clinicId: string, actor: Actor): Promise<StaffDetail[]> {
    assertClinicScope(actor, clinicId);
    if (actor.role === 'owner' || (actor.role === 'vet' && actor.clinicId !== clinicId))
      throw new ForbiddenError('Only staff of this clinic can see its team');
    await this.getById(clinicId);
    return (await this.deps.users.listClinicStaff(clinicId)).map(toStaffDetail);
  }

  async update(id: string, patch: UpdateClinicInput, actor: Actor): Promise<Clinic> {
    assertClinicScope(actor, id);
    if (actor.role === 'owner') throw new ForbiddenError('Owners cannot update a clinic');
    if (actor.role === 'vet' && actor.clinicId !== id)
      throw new ForbiddenError('Vets may only update their own clinic');
    await this.requireManager(actor, id);
    await this.getById(id);
    validateClinicFields(patch);
    if (patch.slug !== undefined) {
      const taken = await this.deps.clinics.findBySlug(patch.slug);
      if (taken && taken.id !== id) {
        throw new ConflictError('A clinic with this slug already exists', [
          { path: 'slug', message: 'Already taken' },
        ]);
      }
    }
    const canonical =
      patch.timezone === undefined
        ? patch
        : { ...patch, timezone: canonicalTimeZone(patch.timezone) ?? patch.timezone };
    const updated = await this.deps.clinics.update(id, canonical);
    if (!updated) throw new NotFoundError('Clinic not found');
    return updated;
  }

  async deactivate(id: string, actor: Actor): Promise<DeactivationResult> {
    forbidInDemo(actor);
    await this.getById(id);
    const clinic = await this.deps.clinics.update(id, { isActive: false });
    if (!clinic) throw new NotFoundError('Clinic not found');
    const deactivatedUserIds = await this.deps.users.deactivateAllInClinic(id);
    this.deps.notifications.endSessions(deactivatedUserIds);
    const deactivatedUsers = deactivatedUserIds.length;
    const cancelledAppointments = await this.deps.appointments.cancelOpen(
      id,
      { startingFrom: this.deps.clock.now() },
      { byUserId: actor.sub, reason: 'Clinic deactivated' },
    );
    await this.notifyCancelled(clinic, cancelledAppointments);
    return { clinic, deactivatedUsers, cancelledAppointments };
  }

  async reactivate(id: string, actor: Actor): Promise<Clinic> {
    forbidInDemo(actor);
    const current = await this.getById(id);
    if (current.isActive) return current;
    const clinic = await this.deps.clinics.update(id, { isActive: true });
    if (!clinic) throw new NotFoundError('Clinic not found');
    await this.deps.users.reactivateInClinicSince(id, current.updatedAt);
    return clinic;
  }

  async reactivateStaff(clinicId: string, userId: string, actor: Actor): Promise<StaffDetail> {
    forbidInDemo(actor);
    assertClinicScope(actor, clinicId);
    await this.requireManager(actor, clinicId);
    const clinic = await this.getById(clinicId);
    if (!clinic.isActive) throw new ValidationError('Clinic is deactivated');
    const existing = await this.deps.users.findVet(clinicId, userId);
    if (!existing) throw new NotFoundError('Staff member not found');
    const updated = await this.deps.users.update(clinicId, userId, { isActive: true });
    if (!updated) throw new NotFoundError('Staff member not found');
    return toStaffDetail(updated);
  }

  async createStaff(clinicId: string, input: CreateStaffInput, actor: Actor): Promise<StaffDetail> {
    assertClinicScope(actor, clinicId);
    forbidInDemo(actor);
    await this.requireManager(actor, clinicId);
    const clinic = await this.getById(clinicId);
    if (!clinic.isActive) throw new ValidationError('Clinic is deactivated');
    const email = normalizeEmail(input.email);
    const passwordHash = await staffPasswordHash(input, email, clinic.name);
    const returningVet = await this.deps.users.findVetByEmail(email);
    if (returningVet && !returningVet.isActive && returningVet.clinicId === clinic.id) {
      const reactivated = await this.deps.users.update(clinic.id, returningVet.id, {
        isActive: true,
        passwordHash,
        displayName: input.displayName.trim(),
        specialties: input.specialties ?? [],
        isManager: input.isManager ?? false,
      });
      if (!reactivated) throw new NotFoundError('Staff member not found');
      return this.welcomed(reactivated, input, clinic.name);
    }
    if (
      returningVet ||
      (await this.deps.users.findStaffOrOwnerByEmail(clinic.id, email)) ||
      (await this.deps.users.findAdminByEmail(email))
    ) {
      throw new ConflictError('An account with this email already exists', [
        { path: 'email', message: 'Already in use' },
      ]);
    }
    const user = await this.deps.users.create({
      clinicId: clinic.id,
      email,
      passwordHash,
      role: 'vet',
      displayName: input.displayName.trim(),
      specialties: input.specialties ?? [],
      isManager: input.isManager ?? false,
      isActive: true,
    });
    return this.welcomed(user, input, clinic.name);
  }

  private async welcomed(user: User, input: CreateStaffInput, clinicName: string): Promise<StaffDetail> {
    if (input.password === undefined) await this.invite(user, clinicName);
    return toStaffDetail(user);
  }

  private async invite(user: User, clinicName: string): Promise<void> {
    const token = newInviteToken();
    await this.deps.users.updateById(user.id, {
      inviteTokenHash: hashInviteToken(token),
      inviteExpiresAt: new Date(this.deps.clock.now().getTime() + STAFF_INVITE_MS),
    });
    const link = `${this.deps.publicBaseUrl ?? ''}/reset?token=${encodeURIComponent(token)}`;
    await this.deps.mailer
      ?.send({
        to: user.email,
        subject: `You were added to ${clinicName} on Pet Portal`,
        text: `Open this link within seven days to set your password:\n\n${link}`,
      })
      .catch(() => undefined);
  }

  async updateStaff(
    clinicId: string,
    userId: string,
    patch: UpdateStaffInput,
    actor: Actor,
  ): Promise<StaffDetail> {
    assertClinicScope(actor, clinicId);
    const manager = await this.isManagerOf(actor, clinicId);
    if (actor.role === 'owner' || (actor.role === 'vet' && actor.clinicId !== clinicId))
      throw new ForbiddenError('Vets may only update their own clinic');
    if (!manager && actor.sub !== userId) throw new ForbiddenError('Vets may only update their own profile');
    if (!manager && patch.isManager !== undefined)
      throw new ForbiddenError('Only a clinic manager can do this');
    await this.getById(clinicId);
    const existing = await this.deps.users.findVet(clinicId, userId);
    if (!existing) throw new NotFoundError('Staff member not found');
    const changes: { displayName?: string; specialties?: string[]; isManager?: boolean } = {};
    if (patch.displayName !== undefined) changes.displayName = patch.displayName.trim();
    if (patch.specialties !== undefined) changes.specialties = patch.specialties;
    if (patch.isManager !== undefined) changes.isManager = patch.isManager;
    const updated = await this.deps.users.updateKeepingAManager(clinicId, userId, changes);
    if (updated === 'last-manager') throw lastManagerError();
    if (!updated) throw new NotFoundError('Staff member not found');
    return toStaffDetail(updated);
  }

  async deactivateStaff(clinicId: string, userId: string, actor: Actor): Promise<StaffDeactivationResult> {
    forbidInDemo(actor);
    assertClinicScope(actor, clinicId);
    await this.requireManager(actor, clinicId);
    const clinic = await this.getById(clinicId);
    const existing = await this.deps.users.findVet(clinicId, userId);
    if (!existing) throw new NotFoundError('Staff member not found');
    const updated = await this.deps.users.updateKeepingAManager(clinicId, userId, { isActive: false });
    if (updated === 'last-manager') throw lastManagerError();
    if (!updated) throw new NotFoundError('Staff member not found');
    this.deps.notifications.endSessions([userId]);
    const cancelledAppointments = await this.deps.appointments.cancelOpen(
      clinicId,
      { vetUserId: userId, startingFrom: this.deps.clock.now() },
      { byUserId: actor.sub, reason: 'Vet no longer available' },
    );
    await this.notifyCancelled(clinic, cancelledAppointments);
    return { staff: toStaffDetail(updated), cancelledAppointments };
  }

  private async notifyCancelled(clinic: Clinic, cancelled: Appointment[]): Promise<void> {
    for (const appointment of cancelled) {
      const pet = await this.deps.pets.findById(clinic.id, appointment.petId);
      const owner = pet ? await this.deps.owners.findById(clinic.id, pet.ownerId) : undefined;
      if (!pet || !owner) continue;
      await this.deps.notifications.notify({
        clinicId: clinic.id,
        recipientUserId: owner.userId,
        kind: 'appointment.cancelled',
        title: `Cancelled: ${pet.name}, ${formatWhen(appointment.startsAt, clinic.timezone)}`,
        body: `${appointment.cancelReason ?? 'Cancelled by the clinic'}. Please book again.`,
        data: { petId: pet.id, appointmentId: appointment.id },
      });
    }
  }

  async availability(slug: string, query: SlotQuery, viewerClinicId?: string): Promise<Availability> {
    const { vetUserId, date, durationMinutes } = query;
    const clinic = await this.getBySlug(slug);
    const vet = await this.deps.users.findVet(clinic.id, vetUserId);
    if (!vet || !vet.isActive) throw new NotFoundError('Vet not found at this clinic');
    if (!isAllowedDuration(durationMinutes)) {
      throw new ValidationError(`Duration must be ${allowedDurationsText()}`, [
        { path: 'durationMinutes', message: 'Invalid' },
      ]);
    }
    const leadMs = viewerClinicId === clinic.id ? 0 : MIN_LEAD_MS;
    const slots = await this.freeSlots(clinic, { vetUserId, date, durationMinutes }, leadMs);
    return { date, timezone: clinic.timezone, vetUserId, durationMinutes, slots };
  }

  async freeSlots(
    clinic: Clinic,
    { vetUserId, date, durationMinutes }: SlotQuery & { durationMinutes: DurationMinutes },
    leadMs: number = MIN_LEAD_MS,
  ): Promise<Slot[]> {
    const window = openingWindow(clinic, date);
    if (!window) return [];
    const booked = await this.deps.appointments.findOpenForVetBetween(
      clinic.id,
      vetUserId,
      window.open,
      window.close,
    );
    const earliest = new Date(this.deps.clock.now().getTime() + leadMs);
    const durationMs = durationMinutes * MINUTE_MS;
    const slots: Slot[] = [];
    for (
      let slotStart = window.open.getTime();
      slotStart + durationMs <= window.close.getTime();
      slotStart += SLOT_STEP_MS
    ) {
      const startsAt = new Date(slotStart);
      const endsAt = new Date(slotStart + durationMs);
      if (startsAt < earliest) continue;
      if (booked.some((booking) => overlaps(startsAt, endsAt, booking.startsAt, booking.endsAt))) continue;
      slots.push({ startsAt, endsAt });
    }
    return slots;
  }
}

function validateClinicFields(input: Partial<CreateClinicInput>): void {
  const details: FieldError[] = [];
  if (input.timezone !== undefined && canonicalTimeZone(input.timezone) === null)
    details.push({ path: 'timezone', message: 'Not an IANA time zone' });
  if (input.openingHours !== undefined) {
    for (const [day, hours] of Object.entries(input.openingHours)) {
      if (hours && hours.open >= hours.close)
        details.push({ path: `openingHours.${day}`, message: 'open must be before close' });
    }
  }
  if (details.length > 0) throw new ValidationError('Invalid clinic', details);
}

function lastManagerError(): ValidationError {
  return new ValidationError('A clinic needs at least one manager', [
    { path: 'isManager', message: 'Make someone else a manager first' },
  ]);
}

function toStaffMember(user: User): StaffMember {
  return { id: user.id, displayName: user.displayName, specialties: user.specialties ?? [] };
}

function toStaffDetail(user: User): StaffDetail {
  if (user.clinicId === null) throw new Error('staff member without clinic');
  return {
    ...toStaffMember(user),
    email: user.email,
    isActive: user.isActive,
    isManager: user.isManager,
    clinicId: user.clinicId,
  };
}

async function staffPasswordHash(
  input: CreateStaffInput,
  email: string,
  clinicName: string,
): Promise<string> {
  if (input.password === undefined) return hashPassword(newInviteToken());
  assertStrongPassword(input.password, 'password', [email, input.displayName, clinicName]);
  return hashPassword(input.password);
}
