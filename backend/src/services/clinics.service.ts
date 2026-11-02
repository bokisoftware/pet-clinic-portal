import type { Actor } from '../common/actor.js';
import {
  isAllowedDuration,
  MIN_LEAD_MS,
  openingWindow,
  overlaps,
  SLOT_STEP_MS,
  type DurationMinutes,
} from '../common/booking.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  type FieldError,
} from '../common/errors.js';
import { formatWhen } from '../common/notify-text.js';
import { hashPassword } from '../common/password.js';
import { MINUTE_MS, type Clock } from '../common/time.js';
import { canonicalTimeZone } from '../common/timezone.js';
import { normalizeEmail } from '../common/validation.js';
import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js';
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js';
import type { OwnersRepo } from '../domain/repositories/owners.repository.js';
import type { PetsRepo } from '../domain/repositories/pets.repository.js';
import type { UsersRepo } from '../domain/repositories/users.repository.js';
import type { Appointment } from '../domain/schema/appointments.js';
import type { Clinic, OpeningHours } from '../domain/schema/clinics.js';
import type { User } from '../domain/schema/users.js';
import type { NotificationsService } from './notifications.service.js';

export type StaffMember = { id: string; displayName: string; specialties: string[] };
export type StaffDetail = StaffMember & {
  email: string;
  isActive: boolean;
  isManager: boolean;
  clinicId: string;
};

export type CreateClinicInput = {
  slug: string;
  name: string;
  address: string;
  timezone: string;
  openingHours: OpeningHours;
};
export type UpdateClinicInput = Partial<CreateClinicInput>;
export type CreateStaffInput = {
  email: string;
  password: string;
  displayName: string;
  specialties?: string[];
  isManager?: boolean;
};
export type UpdateStaffInput = { displayName?: string; specialties?: string[]; isManager?: boolean };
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

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export class ClinicsService {
  constructor(
    private readonly clinics: ClinicsRepo,
    private readonly users: UsersRepo,
    private readonly appointments: AppointmentsRepo,
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly notifications: NotificationsService,
    private readonly clock: Clock,
  ) {}

  async getBySlug(slug: string): Promise<Clinic> {
    const clinic = await this.clinics.findBySlug(slug);
    if (!clinic) throw new NotFoundError('Clinic not found');
    return clinic;
  }

  async getById(id: string): Promise<Clinic> {
    const clinic = await this.clinics.findById(id);
    if (!clinic) throw new NotFoundError('Clinic not found');
    return clinic;
  }

  async listStaff(slug: string): Promise<StaffMember[]> {
    const clinic = await this.getBySlug(slug);
    const vets = await this.users.listActiveVets(clinic.id);
    return vets.map(toStaffMember);
  }

  async create(input: CreateClinicInput): Promise<Clinic> {
    validateClinicFields(input);
    if (await this.clinics.findBySlug(input.slug)) {
      throw new ConflictError('A clinic with this slug already exists', [
        { path: 'slug', message: 'Already taken' },
      ]);
    }
    return this.clinics.create({
      ...input,
      timezone: canonicalTimeZone(input.timezone) ?? input.timezone,
      isActive: true,
    });
  }

  async isManagerOf(actor: Actor, clinicId: string): Promise<boolean> {
    if (actor.role === 'admin') return true;
    if (actor.role !== 'vet' || actor.clinicId !== clinicId) return false;
    const user = await this.users.findById(actor.sub);
    return user?.isManager === true && user.isActive;
  }

  private async requireManager(actor: Actor, clinicId: string): Promise<void> {
    if (!(await this.isManagerOf(actor, clinicId)))
      throw new ForbiddenError('Only a clinic manager can do this');
  }

  async listTeam(clinicId: string, actor: Actor): Promise<StaffDetail[]> {
    if (actor.role === 'owner' || (actor.role === 'vet' && actor.clinicId !== clinicId))
      throw new ForbiddenError('Only staff of this clinic can see its team');
    await this.getById(clinicId);
    return (await this.users.listClinicStaff(clinicId)).map(toStaffDetail);
  }

  async update(id: string, patch: UpdateClinicInput, actor: Actor): Promise<Clinic> {
    if (actor.role === 'owner') throw new ForbiddenError('Owners cannot update a clinic');
    if (actor.role === 'vet' && actor.clinicId !== id)
      throw new ForbiddenError('Vets may only update their own clinic');
    await this.requireManager(actor, id);
    await this.getById(id);
    validateClinicFields(patch);
    if (patch.slug !== undefined) {
      const taken = await this.clinics.findBySlug(patch.slug);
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
    const updated = await this.clinics.update(id, canonical);
    if (!updated) throw new NotFoundError('Clinic not found');
    return updated;
  }

  async deactivate(id: string, actor: Actor): Promise<DeactivationResult> {
    await this.getById(id);
    const clinic = await this.clinics.update(id, { isActive: false });
    if (!clinic) throw new NotFoundError('Clinic not found');
    const deactivatedUserIds = await this.users.deactivateAllInClinic(id);
    this.notifications.endSessions(deactivatedUserIds);
    const deactivatedUsers = deactivatedUserIds.length;
    const cancelledAppointments = await this.appointments.cancelOpenInClinic(
      id,
      this.clock.now(),
      actor.sub,
      'Clinic deactivated',
    );
    await this.notifyCancelled(clinic, cancelledAppointments);
    return { clinic, deactivatedUsers, cancelledAppointments };
  }

  async createStaff(clinicId: string, input: CreateStaffInput, actor: Actor): Promise<StaffDetail> {
    await this.requireManager(actor, clinicId);
    const clinic = await this.getById(clinicId);
    if (!clinic.isActive) throw new ValidationError('Clinic is deactivated');
    const email = normalizeEmail(input.email);
    const passwordHash = await hashPassword(input.password);
    const returningVet = await this.users.findVetByEmail(email);
    if (returningVet && !returningVet.isActive && returningVet.clinicId === clinic.id) {
      const reactivated = await this.users.update(clinic.id, returningVet.id, {
        isActive: true,
        passwordHash,
        displayName: input.displayName.trim(),
        specialties: input.specialties ?? [],
        isManager: input.isManager ?? false,
      });
      if (!reactivated) throw new NotFoundError('Staff member not found');
      return toStaffDetail(reactivated);
    }
    if (
      returningVet ||
      (await this.users.findStaffOrOwnerByEmail(clinic.id, email)) ||
      (await this.users.findAdminByEmail(email))
    ) {
      throw new ConflictError('An account with this email already exists', [
        { path: 'email', message: 'Already in use' },
      ]);
    }
    const user = await this.users.create({
      clinicId: clinic.id,
      email,
      passwordHash,
      role: 'vet',
      displayName: input.displayName.trim(),
      specialties: input.specialties ?? [],
      isManager: input.isManager ?? false,
      isActive: true,
    });
    return toStaffDetail(user);
  }

  async updateStaff(
    clinicId: string,
    userId: string,
    patch: UpdateStaffInput,
    actor: Actor,
  ): Promise<StaffDetail> {
    const manager = await this.isManagerOf(actor, clinicId);
    if (actor.role === 'owner' || (actor.role === 'vet' && actor.clinicId !== clinicId))
      throw new ForbiddenError('Vets may only update their own clinic');
    if (!manager && actor.sub !== userId) throw new ForbiddenError('Vets may only update their own profile');
    if (!manager && patch.isManager !== undefined)
      throw new ForbiddenError('Only a clinic manager can do this');
    await this.getById(clinicId);
    const existing = await this.users.findVet(clinicId, userId);
    if (!existing) throw new NotFoundError('Staff member not found');
    const changes: { displayName?: string; specialties?: string[]; isManager?: boolean } = {};
    if (patch.displayName !== undefined) changes.displayName = patch.displayName.trim();
    if (patch.specialties !== undefined) changes.specialties = patch.specialties;
    if (patch.isManager !== undefined) changes.isManager = patch.isManager;
    const updated = await this.users.updateKeepingAManager(clinicId, userId, changes);
    if (updated === 'last-manager') throw lastManagerError();
    if (!updated) throw new NotFoundError('Staff member not found');
    return toStaffDetail(updated);
  }

  async deactivateStaff(clinicId: string, userId: string, actor: Actor): Promise<StaffDeactivationResult> {
    await this.requireManager(actor, clinicId);
    const clinic = await this.getById(clinicId);
    const existing = await this.users.findVet(clinicId, userId);
    if (!existing) throw new NotFoundError('Staff member not found');
    const updated = await this.users.updateKeepingAManager(clinicId, userId, { isActive: false });
    if (updated === 'last-manager') throw lastManagerError();
    if (!updated) throw new NotFoundError('Staff member not found');
    this.notifications.endSessions([userId]);
    const cancelledAppointments = await this.appointments.cancelOpenForVet(
      clinicId,
      userId,
      this.clock.now(),
      actor.sub,
      'Vet no longer available',
    );
    await this.notifyCancelled(clinic, cancelledAppointments);
    return { staff: toStaffDetail(updated), cancelledAppointments };
  }

  private async notifyCancelled(clinic: Clinic, cancelled: Appointment[]): Promise<void> {
    for (const a of cancelled) {
      const pet = await this.pets.findById(clinic.id, a.petId);
      const owner = pet ? await this.owners.findById(clinic.id, pet.ownerId) : undefined;
      if (!pet || !owner) continue;
      await this.notifications.notify({
        clinicId: clinic.id,
        recipientUserId: owner.userId,
        kind: 'appointment.cancelled',
        title: `Cancelled: ${pet.name}, ${formatWhen(a.startsAt, clinic.timezone)}`,
        body: `${a.cancelReason ?? 'Cancelled by the clinic'}. Please book again.`,
        data: { petId: pet.id, appointmentId: a.id },
      });
    }
  }

  async availability(
    slug: string,
    vetUserId: string,
    date: string,
    durationMinutes: number,
    viewerClinicId?: string,
  ): Promise<Availability> {
    const clinic = await this.getBySlug(slug);
    const vet = await this.users.findVet(clinic.id, vetUserId);
    if (!vet || !vet.isActive) throw new NotFoundError('Vet not found at this clinic');
    if (!isAllowedDuration(durationMinutes)) {
      throw new ValidationError('Duration must be 15, 30 or 60 minutes', [
        { path: 'durationMinutes', message: 'Invalid' },
      ]);
    }
    const leadMs = viewerClinicId === clinic.id ? 0 : MIN_LEAD_MS;
    const slots = await this.freeSlots(clinic, vetUserId, date, durationMinutes, leadMs);
    return { date, timezone: clinic.timezone, vetUserId, durationMinutes, slots };
  }

  async freeSlots(
    clinic: Clinic,
    vetUserId: string,
    date: string,
    durationMinutes: DurationMinutes,
    leadMs: number = MIN_LEAD_MS,
  ): Promise<Slot[]> {
    const window = openingWindow(clinic, date);
    if (!window) return [];
    const booked = await this.appointments.findOpenForVetBetween(
      clinic.id,
      vetUserId,
      window.open,
      window.close,
    );
    const earliest = new Date(this.clock.now().getTime() + leadMs);
    const durationMs = durationMinutes * MINUTE_MS;
    const slots: Slot[] = [];
    for (let t = window.open.getTime(); t + durationMs <= window.close.getTime(); t += SLOT_STEP_MS) {
      const startsAt = new Date(t);
      const endsAt = new Date(t + durationMs);
      if (startsAt < earliest) continue;
      if (booked.some((b) => overlaps(startsAt, endsAt, b.startsAt, b.endsAt))) continue;
      slots.push({ startsAt, endsAt });
    }
    return slots;
  }
}

function validateClinicFields(input: Partial<CreateClinicInput>): void {
  const details: FieldError[] = [];
  if (input.slug !== undefined && !SLUG.test(input.slug))
    details.push({ path: 'slug', message: 'Use lowercase letters, digits and dashes' });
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

function toStaffMember(u: User): StaffMember {
  return { id: u.id, displayName: u.displayName, specialties: u.specialties ?? [] };
}

function toStaffDetail(u: User): StaffDetail {
  if (u.clinicId === null) throw new Error('staff member without clinic');
  return {
    ...toStaffMember(u),
    email: u.email,
    isActive: u.isActive,
    isManager: u.isManager,
    clinicId: u.clinicId,
  };
}
