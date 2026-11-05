import { overlaps } from '../../src/common/booking.js';
import type {
  AdminFilters,
  AppointmentFilters,
  AppointmentsRepo,
  AppointmentView,
  ConfirmedStarting,
  DurationTotal,
  VetCount,
} from '../../src/domain/repositories/appointments.repository.js';
import type { Appointment, NewAppointment } from '../../src/domain/schema/appointments.js';
import type { FakeClinicsRepository } from './clinics.repository.js';
import { baseRow, stripUndefined } from './ids.js';
import type { FakeOwnersRepository } from './owners.repository.js';
import type { FakePetsRepository } from './pets.repository.js';
import type { FakeUsersRepository } from './users.repository.js';

const OPEN = new Set(['requested', 'confirmed']);

export function materializeAppointment(row: NewAppointment): Appointment {
  const base = baseRow();
  return {
    id: row.id ?? base.id,
    petId: row.petId,
    clinicId: row.clinicId,
    vetUserId: row.vetUserId,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    status: row.status ?? 'requested',
    reason: row.reason,
    urgency: row.urgency ?? null,
    triageNote: row.triageNote ?? null,
    cancelledByUserId: row.cancelledByUserId ?? null,
    cancelReason: row.cancelReason ?? null,
    createdAt: row.createdAt ?? base.createdAt,
    updatedAt: row.updatedAt ?? base.updatedAt,
  };
}

type Lookups = {
  pets?: FakePetsRepository;
  owners?: FakeOwnersRepository;
  users?: FakeUsersRepository;
  clinics?: FakeClinicsRepository;
};

export class FakeAppointmentsRepository implements AppointmentsRepo {
  rows: Appointment[] = [];

  constructor(private readonly lookups: Lookups = {}) {}

  add(row: NewAppointment): Appointment {
    const created = materializeAppointment(row);
    this.rows.push(created);
    return created;
  }

  async create(row: NewAppointment): Promise<Appointment> {
    return this.add(row);
  }
  async findById(clinicId: string, id: string): Promise<Appointment | undefined> {
    return this.rows.find((a) => a.clinicId === clinicId && a.id === id);
  }
  async findViewInAnyClinic(id: string): Promise<AppointmentView | undefined> {
    const row = this.rows.find((a) => a.id === id);
    return row ? this.findView(row.clinicId, id) : undefined;
  }
  async findView(clinicId: string, id: string): Promise<AppointmentView | undefined> {
    const a = await this.findById(clinicId, id);
    return a ? this.toView(a) : undefined;
  }
  async listForOwner(
    clinicId: string,
    ownerId: string,
    filters: AppointmentFilters = {},
  ): Promise<AppointmentView[]> {
    return this.rows
      .filter((a) => a.clinicId === clinicId && this.ownerOf(a) === ownerId && matches(a, filters))
      .sort(byStart)
      .map((a) => this.toView(a));
  }
  async listForClinic(clinicId: string, filters: AppointmentFilters = {}): Promise<AppointmentView[]> {
    return this.rows
      .filter((a) => a.clinicId === clinicId && matches(a, filters))
      .sort(byStart)
      .map((a) => this.toView(a));
  }
  async update(
    clinicId: string,
    id: string,
    patch: Partial<NewAppointment>,
  ): Promise<Appointment | undefined> {
    const idx = this.rows.findIndex((a) => a.clinicId === clinicId && a.id === id);
    const current = this.rows[idx];
    if (!current) return undefined;
    const updated = materializeAppointment({ ...current, ...stripUndefined(patch), id: current.id });
    this.rows[idx] = updated;
    return updated;
  }
  async transition(
    clinicId: string,
    id: string,
    fromStatuses: readonly Appointment['status'][],
    patch: Partial<NewAppointment>,
  ): Promise<Appointment | undefined> {
    const current = this.rows.find((a) => a.clinicId === clinicId && a.id === id);
    if (!current || !fromStatuses.includes(current.status)) return undefined;
    return this.update(clinicId, id, patch);
  }
  async findOpenForVetBetween(
    clinicId: string,
    vetUserId: string,
    from: Date,
    to: Date,
  ): Promise<Appointment[]> {
    return this.rows
      .filter(
        (a) =>
          a.clinicId === clinicId &&
          a.vetUserId === vetUserId &&
          OPEN.has(a.status) &&
          overlaps(a.startsAt, a.endsAt, from, to),
      )
      .sort(byStart);
  }
  async cancelOpenInClinic(
    clinicId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.cancelWhere((a) => a.clinicId === clinicId && a.startsAt >= after, cancelledByUserId, reason);
  }
  async cancelOpenForVet(
    clinicId: string,
    vetUserId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.cancelWhere(
      (a) => a.clinicId === clinicId && a.vetUserId === vetUserId && a.startsAt >= after,
      cancelledByUserId,
      reason,
    );
  }
  async cancelFutureForPet(
    clinicId: string,
    petId: string,
    after: Date,
    cancelledByUserId: string,
    reason: string,
  ): Promise<Appointment[]> {
    return this.cancelWhere(
      (a) => a.clinicId === clinicId && a.petId === petId && a.startsAt >= after,
      cancelledByUserId,
      reason,
    );
  }

  async findConfirmedStartingAllClinics(from: Date, to: Date): Promise<ConfirmedStarting[]> {
    const out: ConfirmedStarting[] = [];
    for (const a of this.rows) {
      if (a.status !== 'confirmed' || a.startsAt < from || a.startsAt >= to) continue;
      const pet = this.lookups.pets?.rows.find((p) => p.id === a.petId);
      const owner = pet ? this.lookups.owners?.rows.find((o) => o.id === pet.ownerId) : undefined;
      const clinic = this.lookups.clinics?.rows.find((c) => c.id === a.clinicId);
      out.push({
        appointmentId: a.id,
        clinicId: a.clinicId,
        petId: a.petId,
        petName: pet?.name ?? 'pet',
        startsAt: a.startsAt,
        ownerUserId: owner?.userId ?? 'owner-user',
        timezone: clinic?.timezone ?? 'UTC',
      });
    }
    return out.sort(byStart2);
  }

  private adminRows(f: AdminFilters): Appointment[] {
    return this.rows.filter(
      (a) =>
        (!f.clinicId || a.clinicId === f.clinicId) &&
        (!f.status || a.status === f.status) &&
        (!f.from || a.startsAt >= f.from) &&
        (!f.to || a.startsAt < f.to),
    );
  }
  async countForAdmin(filters: AdminFilters): Promise<number> {
    return this.adminRows(filters).length;
  }
  async noShowTotalsForAdmin(filters: AdminFilters): Promise<{ completed: number; noShow: number }> {
    const rows = this.adminRows({ ...filters, status: undefined });
    return {
      completed: rows.filter((a) => a.status === 'completed').length,
      noShow: rows.filter((a) => a.status === 'no_show').length,
    };
  }
  async countByVetForAdmin(
    clinicId: string,
    from: Date | undefined,
    to: Date | undefined,
  ): Promise<VetCount[]> {
    const counts = new Map<string, number>();
    for (const a of this.adminRows({ clinicId, from, to }))
      counts.set(a.vetUserId, (counts.get(a.vetUserId) ?? 0) + 1);
    return [...counts.entries()]
      .map(([vetUserId, n]) => ({
        vetUserId,
        vetDisplayName: this.lookups.users?.rows.find((u) => u.id === vetUserId)?.displayName ?? vetUserId,
        count: n,
      }))
      .sort((x, y) => y.count - x.count);
  }
  async completedMinutesForAdmin(filters: AdminFilters): Promise<DurationTotal> {
    const rows = this.adminRows({ ...filters, status: 'completed' });
    return {
      count: rows.length,
      minutes: rows.reduce(
        (acc, a) => acc + Math.round((a.endsAt.getTime() - a.startsAt.getTime()) / 60_000),
        0,
      ),
    };
  }

  private cancelWhere(
    pred: (a: Appointment) => boolean,
    cancelledByUserId: string,
    reason: string,
  ): Appointment[] {
    const cancelled: Appointment[] = [];
    this.rows = this.rows.map((a) => {
      if (!pred(a) || !OPEN.has(a.status)) return a;
      const next: Appointment = { ...a, status: 'cancelled', cancelledByUserId, cancelReason: reason };
      cancelled.push(next);
      return next;
    });
    return cancelled;
  }

  private ownerOf(a: Appointment): string | undefined {
    return this.lookups.pets?.rows.find((p) => p.id === a.petId)?.ownerId;
  }

  private toView(a: Appointment): AppointmentView {
    const pet = this.lookups.pets?.rows.find((p) => p.id === a.petId);
    const owner = pet ? this.lookups.owners?.rows.find((o) => o.id === pet.ownerId) : undefined;
    const ownerUser = owner ? this.lookups.users?.rows.find((u) => u.id === owner.userId) : undefined;
    const vet = this.lookups.users?.rows.find((u) => u.id === a.vetUserId);
    return {
      appointment: a,
      petName: pet?.name ?? 'pet',
      petSpecies: pet?.species ?? 'other',
      ownerId: owner?.id ?? pet?.ownerId ?? 'owner',
      ownerUserId: owner?.userId ?? 'owner-user',
      ownerDisplayName: ownerUser?.displayName ?? 'owner',
      vetDisplayName: vet?.displayName ?? 'vet',
    };
  }
}

function matches(a: Appointment, f: AppointmentFilters): boolean {
  if (f.vetUserId && a.vetUserId !== f.vetUserId) return false;
  if (f.petId && a.petId !== f.petId) return false;
  if (f.status && a.status !== f.status) return false;
  if (f.from && a.startsAt < f.from) return false;
  if (f.to && a.startsAt >= f.to) return false;
  return true;
}

function byStart2(a: ConfirmedStarting, b: ConfirmedStarting): number {
  return a.startsAt.getTime() - b.startsAt.getTime();
}

function byStart(a: Appointment, b: Appointment): number {
  return a.startsAt.getTime() - b.startsAt.getTime();
}
