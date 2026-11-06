import { and, asc, count, desc, eq, gt, gte, inArray, lt, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { Db } from '../../db/connection.js';
import {
  appointments,
  type Appointment,
  type AppointmentStatus,
  type NewAppointment,
} from '../../db/schema/appointments.js';
import { clinics } from '../../db/schema/clinics.js';
import { owners } from '../../db/schema/owners.js';
import { pets } from '../../db/schema/pets.js';
import { users } from '../../db/schema/users.js';
import { inClinic } from '../../db/scoped.js';

export const OPEN_STATUSES = ['requested', 'confirmed'] as const;

export type AppointmentView = {
  appointment: Appointment;
  petName: string;
  petSpecies: string;
  ownerId: string;
  ownerUserId: string;
  ownerDisplayName: string;
  vetDisplayName: string;
};

export type ConfirmedStarting = {
  appointmentId: string;
  clinicId: string;
  petId: string;
  petName: string;
  startsAt: Date;
  ownerUserId: string;
  timezone: string;
};

export type AdminFilters = {
  clinicId?: string | undefined;
  from?: Date | undefined;
  to?: Date | undefined;
  status?: AppointmentStatus | undefined;
};
export type VetCount = { vetUserId: string; vetDisplayName: string; count: number };
export type DurationTotal = { count: number; minutes: number };

export type AppointmentFilters = {
  vetUserId?: string;
  petId?: string;
  status?: AppointmentStatus;
  from?: Date;
  to?: Date;
};

export interface AppointmentsRepo {
  create(row: NewAppointment): Promise<Appointment>;
  findById(clinicId: string, id: string): Promise<Appointment | undefined>;
  findView(clinicId: string, id: string): Promise<AppointmentView | undefined>;
  findViewInAnyClinic(id: string): Promise<AppointmentView | undefined>;
  listForOwner(clinicId: string, ownerId: string, filters?: AppointmentFilters): Promise<AppointmentView[]>;
  listForClinic(clinicId: string, filters?: AppointmentFilters): Promise<AppointmentView[]>;
  update(clinicId: string, id: string, patch: Partial<NewAppointment>): Promise<Appointment | undefined>;
  transition(
    clinicId: string,
    id: string,
    fromStatuses: readonly Appointment['status'][],
    patch: Partial<NewAppointment>,
  ): Promise<Appointment | undefined>;
  findOpenForVetBetween(clinicId: string, vetUserId: string, from: Date, to: Date): Promise<Appointment[]>;
  cancelOpenInClinic(
    clinicId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]>;
  cancelOpenForVet(
    clinicId: string,
    vetUserId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]>;
  cancelFutureForPet(
    clinicId: string,
    petId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]>;
  findConfirmedStartingAllClinics(from: Date, to: Date): Promise<ConfirmedStarting[]>;
  countForAdmin(filters: AdminFilters): Promise<number>;
  noShowTotalsForAdmin(filters: AdminFilters): Promise<{ completed: number; noShow: number }>;
  countByVetForAdmin(clinicId: string, from: Date | undefined, to: Date | undefined): Promise<VetCount[]>;
  completedMinutesForAdmin(filters: AdminFilters): Promise<DurationTotal>;
}

const vetUsers = alias(users, 'vet_users');
const ownerUsers = alias(users, 'owner_users');

function adminClauses(f: AdminFilters): (SQL | undefined)[] {
  return [
    f.clinicId
      ? eq(appointments.clinicId, f.clinicId)
      : sql`${appointments.clinicId} not in (select clinic_id from demo_sandboxes)`,
    f.status ? eq(appointments.status, f.status) : undefined,
    f.from ? gte(appointments.startsAt, f.from) : undefined,
    f.to ? lt(appointments.startsAt, f.to) : undefined,
  ];
}

function filterClauses(f: AppointmentFilters): (SQL | undefined)[] {
  return [
    f.vetUserId ? eq(appointments.vetUserId, f.vetUserId) : undefined,
    f.petId ? eq(appointments.petId, f.petId) : undefined,
    f.status ? eq(appointments.status, f.status) : undefined,
    f.from ? gte(appointments.startsAt, f.from) : undefined,
    f.to ? lt(appointments.startsAt, f.to) : undefined,
  ];
}

export class AppointmentsRepository implements AppointmentsRepo {
  constructor(private readonly db: Db) {}

  private viewQuery() {
    return this.db
      .select({
        appointment: appointments,
        petName: pets.name,
        petSpecies: pets.species,
        ownerId: owners.id,
        ownerUserId: owners.userId,
        ownerDisplayName: ownerUsers.displayName,
        vetDisplayName: vetUsers.displayName,
      })
      .from(appointments)
      .innerJoin(pets, eq(pets.id, appointments.petId))
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(ownerUsers, eq(ownerUsers.id, owners.userId))
      .innerJoin(vetUsers, eq(vetUsers.id, appointments.vetUserId));
  }

  async create(row: NewAppointment): Promise<Appointment> {
    const [created] = await this.db.insert(appointments).values(row).returning();
    if (!created) throw new Error('insert returned no row');
    return created;
  }

  async findById(clinicId: string, id: string): Promise<Appointment | undefined> {
    const [row] = await this.db
      .select()
      .from(appointments)
      .where(inClinic(appointments, clinicId, eq(appointments.id, id)))
      .limit(1);
    return row;
  }

  async findView(clinicId: string, id: string): Promise<AppointmentView | undefined> {
    const [row] = await this.viewQuery()
      .where(inClinic(appointments, clinicId, eq(appointments.id, id)))
      .limit(1);
    return row;
  }

  async findViewInAnyClinic(id: string): Promise<AppointmentView | undefined> {
    const [row] = await this.viewQuery().where(eq(appointments.id, id)).limit(1);
    return row;
  }

  async listForOwner(
    clinicId: string,
    ownerId: string,
    filters: AppointmentFilters = {},
  ): Promise<AppointmentView[]> {
    return this.viewQuery()
      .where(inClinic(appointments, clinicId, eq(pets.ownerId, ownerId), ...filterClauses(filters)))
      .orderBy(asc(appointments.startsAt), desc(appointments.createdAt));
  }

  async listForClinic(clinicId: string, filters: AppointmentFilters = {}): Promise<AppointmentView[]> {
    return this.viewQuery()
      .where(inClinic(appointments, clinicId, ...filterClauses(filters)))
      .orderBy(asc(appointments.startsAt), desc(appointments.createdAt));
  }

  async update(
    clinicId: string,
    id: string,
    patch: Partial<NewAppointment>,
  ): Promise<Appointment | undefined> {
    const [updated] = await this.db
      .update(appointments)
      .set(patch)
      .where(inClinic(appointments, clinicId, eq(appointments.id, id)))
      .returning();
    return updated;
  }

  async transition(
    clinicId: string,
    id: string,
    fromStatuses: readonly Appointment['status'][],
    patch: Partial<NewAppointment>,
  ): Promise<Appointment | undefined> {
    const [updated] = await this.db
      .update(appointments)
      .set(patch)
      .where(
        inClinic(
          appointments,
          clinicId,
          eq(appointments.id, id),
          inArray(appointments.status, [...fromStatuses]),
        ),
      )
      .returning();
    return updated;
  }

  async findOpenForVetBetween(
    clinicId: string,
    vetUserId: string,
    from: Date,
    to: Date,
  ): Promise<Appointment[]> {
    return this.db
      .select()
      .from(appointments)
      .where(
        inClinic(
          appointments,
          clinicId,
          eq(appointments.vetUserId, vetUserId),
          inArray(appointments.status, [...OPEN_STATUSES]),
          lt(appointments.startsAt, to),
          gt(appointments.endsAt, from),
        ),
      )
      .orderBy(appointments.startsAt);
  }

  async cancelOpenInClinic(
    clinicId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.db
      .update(appointments)
      .set({ status: 'cancelled', cancelledByUserId, cancelReason: reason })
      .where(
        inClinic(
          appointments,
          clinicId,
          inArray(appointments.status, [...OPEN_STATUSES]),
          gte(appointments.startsAt, after),
        ),
      )
      .returning();
  }

  async cancelOpenForVet(
    clinicId: string,
    vetUserId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.db
      .update(appointments)
      .set({ status: 'cancelled', cancelledByUserId, cancelReason: reason })
      .where(
        inClinic(
          appointments,
          clinicId,
          eq(appointments.vetUserId, vetUserId),
          inArray(appointments.status, [...OPEN_STATUSES]),
          gte(appointments.startsAt, after),
        ),
      )
      .returning();
  }

  async cancelFutureForPet(
    clinicId: string,
    petId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.db
      .update(appointments)
      .set({ status: 'cancelled', cancelledByUserId, cancelReason: reason })
      .where(
        inClinic(
          appointments,
          clinicId,
          eq(appointments.petId, petId),
          inArray(appointments.status, [...OPEN_STATUSES]),
          gte(appointments.startsAt, after),
        ),
      )
      .returning();
  }

  async findConfirmedStartingAllClinics(from: Date, to: Date): Promise<ConfirmedStarting[]> {
    return this.db
      .select({
        appointmentId: appointments.id,
        clinicId: appointments.clinicId,
        petId: appointments.petId,
        petName: pets.name,
        startsAt: appointments.startsAt,
        ownerUserId: owners.userId,
        timezone: clinics.timezone,
      })
      .from(appointments)
      .innerJoin(pets, eq(pets.id, appointments.petId))
      .innerJoin(owners, eq(owners.id, pets.ownerId))
      .innerJoin(clinics, eq(clinics.id, appointments.clinicId))
      .where(
        and(
          eq(appointments.status, 'confirmed'),
          gte(appointments.startsAt, from),
          lt(appointments.startsAt, to),
        ),
      )
      .orderBy(asc(appointments.startsAt));
  }

  async countForAdmin(filters: AdminFilters): Promise<number> {
    const [row] = await this.db
      .select({ n: count() })
      .from(appointments)
      .where(and(...adminClauses(filters)));
    return row?.n ?? 0;
  }

  async noShowTotalsForAdmin(filters: AdminFilters): Promise<{ completed: number; noShow: number }> {
    const rows = await this.db
      .select({ status: appointments.status, n: count() })
      .from(appointments)
      .where(
        and(
          ...adminClauses({ ...filters, status: undefined }),
          inArray(appointments.status, ['completed', 'no_show']),
        ),
      )
      .groupBy(appointments.status);
    return {
      completed: rows.find((r) => r.status === 'completed')?.n ?? 0,
      noShow: rows.find((r) => r.status === 'no_show')?.n ?? 0,
    };
  }

  async countByVetForAdmin(
    clinicId: string,
    from: Date | undefined,
    to: Date | undefined,
  ): Promise<VetCount[]> {
    const rows = await this.db
      .select({ vetUserId: appointments.vetUserId, vetDisplayName: vetUsers.displayName, n: count() })
      .from(appointments)
      .innerJoin(vetUsers, eq(vetUsers.id, appointments.vetUserId))
      .where(and(...adminClauses({ clinicId, from, to })))
      .groupBy(appointments.vetUserId, vetUsers.displayName)
      .orderBy(desc(count()), vetUsers.displayName);
    return rows.map((r) => ({ vetUserId: r.vetUserId, vetDisplayName: r.vetDisplayName, count: r.n }));
  }

  async completedMinutesForAdmin(filters: AdminFilters): Promise<DurationTotal> {
    const minutes = sql<number>`coalesce(sum(extract(epoch from (${appointments.endsAt} - ${appointments.startsAt})) / 60), 0)::int`;
    const [row] = await this.db
      .select({ n: count(), minutes })
      .from(appointments)
      .where(and(...adminClauses({ ...filters, status: 'completed' })));
    return { count: row?.n ?? 0, minutes: row?.minutes ?? 0 };
  }
}
