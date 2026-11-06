import { and, desc, eq, gte, lt, ne, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { aiUsage } from '../../db/schema/ai-usage.js';
import { appointments, type AppointmentStatus } from '../../db/schema/appointments.js';
import { clinics } from '../../db/schema/clinics.js';
import { pets, type PetSpecies } from '../../db/schema/pets.js';

export type AnalyticsWindow = {
  clinicId: string | null;
  previousFrom: Date;
  from: Date;
  to: Date;
};

export type DailyStatusCount = { day: string; status: AppointmentStatus; count: number };
export type DailyCount = { day: string; count: number };
export type PeriodPair = { current: number; previous: number };
export type ReasonCount = { reason: string; count: number };
export type SpeciesCount = { species: PetSpecies; count: number };
export type SlotCount = { weekday: number; hour: number; count: number };

export type DashboardRows = {
  appointmentsByDay: DailyStatusCount[];
  firstVisitsByDay: DailyCount[];
  activeOwners: PeriodPair;
  reasons: ReasonCount[];
  reasonTotal: number;
  species: SpeciesCount[];
  slots: SlotCount[];
  aiRequests: PeriodPair;
};

export interface AnalyticsRepo {
  dashboardForAdmin(window: AnalyticsWindow, topReasons: number): Promise<DashboardRows>;
}

const utcDay = (column: typeof appointments.startsAt) =>
  sql<string>`to_char((${column} at time zone 'UTC')::date, 'YYYY-MM-DD')`;

function inScope(clinicId: string | null): SQL {
  return clinicId
    ? eq(appointments.clinicId, clinicId)
    : sql`${appointments.clinicId} not in (select clinic_id from demo_sandboxes)`;
}

function startsWithin(from: Date, to: Date): SQL {
  const where = and(gte(appointments.startsAt, from), lt(appointments.startsAt, to));
  if (!where) throw new Error('empty time window');
  return where;
}

export class AnalyticsRepository implements AnalyticsRepo {
  constructor(private readonly db: Db) {}

  async dashboardForAdmin(window: AnalyticsWindow, topReasons: number): Promise<DashboardRows> {
    const [appointmentsByDay, firstVisitsByDay, activeOwners, reasons, reasonTotal, species, slots, ai] =
      await Promise.all([
        this.appointmentsByDay(window),
        this.firstVisitsByDay(window),
        this.activeOwners(window),
        this.reasons(window, topReasons),
        this.settledVisits(window),
        this.species(window),
        this.slots(window),
        this.aiRequests(window),
      ]);
    return {
      appointmentsByDay,
      firstVisitsByDay,
      activeOwners,
      reasons,
      reasonTotal,
      species,
      slots,
      aiRequests: ai,
    };
  }

  private async appointmentsByDay(w: AnalyticsWindow): Promise<DailyStatusCount[]> {
    const day = utcDay(appointments.startsAt);
    return this.db
      .select({ day, status: appointments.status, count: sql<number>`count(*)`.mapWith(Number) })
      .from(appointments)
      .where(and(inScope(w.clinicId), startsWithin(w.previousFrom, w.to)))
      .groupBy(day, appointments.status)
      .orderBy(day);
  }

  private async firstVisitsByDay(w: AnalyticsWindow): Promise<DailyCount[]> {
    const firsts = this.db
      .select({ firstAt: sql<Date>`min(${appointments.startsAt})`.as('first_at') })
      .from(appointments)
      .where(and(inScope(w.clinicId), eq(appointments.status, 'completed'), lt(appointments.startsAt, w.to)))
      .groupBy(appointments.petId)
      .as('firsts');
    const day = sql<string>`to_char((${firsts.firstAt} at time zone 'UTC')::date, 'YYYY-MM-DD')`;
    return this.db
      .select({ day, count: sql<number>`count(*)`.mapWith(Number) })
      .from(firsts)
      .where(gte(firsts.firstAt, w.previousFrom))
      .groupBy(day)
      .orderBy(day);
  }

  private async activeOwners(w: AnalyticsWindow): Promise<PeriodPair> {
    const [row] = await this.db
      .select({
        current:
          sql<number>`count(distinct ${pets.ownerId}) filter (where ${appointments.startsAt} >= ${w.from})`.mapWith(
            Number,
          ),
        previous:
          sql<number>`count(distinct ${pets.ownerId}) filter (where ${appointments.startsAt} < ${w.from})`.mapWith(
            Number,
          ),
      })
      .from(appointments)
      .innerJoin(pets, eq(pets.id, appointments.petId))
      .where(
        and(inScope(w.clinicId), eq(appointments.status, 'completed'), startsWithin(w.previousFrom, w.to)),
      );
    return { current: row?.current ?? 0, previous: row?.previous ?? 0 };
  }

  private async reasons(w: AnalyticsWindow, limit: number): Promise<ReasonCount[]> {
    const key = sql`lower(btrim(${appointments.reason}))`;
    const n = sql<number>`count(*)`.mapWith(Number);
    return this.db
      .select({ reason: sql<string>`min(btrim(${appointments.reason}))`, count: n })
      .from(appointments)
      .where(and(inScope(w.clinicId), ne(appointments.status, 'cancelled'), startsWithin(w.from, w.to)))
      .groupBy(key)
      .orderBy(desc(n), sql`min(btrim(${appointments.reason}))`)
      .limit(limit);
  }

  private async settledVisits(w: AnalyticsWindow): Promise<number> {
    const [row] = await this.db
      .select({ count: sql<number>`count(*)`.mapWith(Number) })
      .from(appointments)
      .where(and(inScope(w.clinicId), ne(appointments.status, 'cancelled'), startsWithin(w.from, w.to)));
    return row?.count ?? 0;
  }

  private async species(w: AnalyticsWindow): Promise<SpeciesCount[]> {
    const n = sql<number>`count(*)`.mapWith(Number);
    return this.db
      .select({ species: pets.species, count: n })
      .from(appointments)
      .innerJoin(pets, eq(pets.id, appointments.petId))
      .where(and(inScope(w.clinicId), ne(appointments.status, 'cancelled'), startsWithin(w.from, w.to)))
      .groupBy(pets.species)
      .orderBy(desc(n), pets.species);
  }

  private async slots(w: AnalyticsWindow): Promise<SlotCount[]> {
    const local = sql`(${appointments.startsAt} at time zone ${clinics.timezone})`;
    const weekday = sql<number>`extract(isodow from ${local})::int`.mapWith(Number);
    const hour = sql<number>`extract(hour from ${local})::int`.mapWith(Number);
    return this.db
      .select({ weekday, hour, count: sql<number>`count(*)`.mapWith(Number) })
      .from(appointments)
      .innerJoin(clinics, eq(clinics.id, appointments.clinicId))
      .where(and(inScope(w.clinicId), ne(appointments.status, 'cancelled'), startsWithin(w.from, w.to)))
      .groupBy(weekday, hour)
      .orderBy(weekday, hour);
  }

  private async aiRequests(w: AnalyticsWindow): Promise<PeriodPair> {
    const from = w.from.toISOString().slice(0, 10);
    const [row] = await this.db
      .select({
        current:
          sql<number>`coalesce(sum(${aiUsage.calls}) filter (where ${aiUsage.day} >= ${from}), 0)`.mapWith(
            Number,
          ),
        previous:
          sql<number>`coalesce(sum(${aiUsage.calls}) filter (where ${aiUsage.day} < ${from}), 0)`.mapWith(
            Number,
          ),
      })
      .from(aiUsage)
      .where(
        and(
          eq(aiUsage.kind, 'chat'),
          gte(aiUsage.day, w.previousFrom.toISOString().slice(0, 10)),
          lt(aiUsage.day, w.to.toISOString().slice(0, 10)),
        ),
      );
    return { current: row?.current ?? 0, previous: row?.previous ?? 0 };
  }
}
