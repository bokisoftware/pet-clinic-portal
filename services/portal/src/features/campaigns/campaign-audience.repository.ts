import { and, asc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { appointments } from '../../db/schema/appointments.js';
import { owners } from '../../db/schema/owners.js';
import { pets, type PetSpecies } from '../../db/schema/pets.js';
import { records } from '../../db/schema/records.js';
import { users } from '../../db/schema/users.js';

export type AudienceFilter = {
  species?: PetSpecies[];
  vaccinationDue?: boolean;
  noVisitForMonths?: number;
  upcomingAppointment?: boolean;
  ownerUserIds?: string[];
};

export type AudienceQuery = {
  clinicId: string;
  filter: AudienceFilter;
  now: Date;
  vaccinationDueBy: string;
  lastVisitAfter: Date | null;
};

export type AudienceRecipient = { userId: string; ownerId: string; email: string; displayName: string };

export interface CampaignAudienceRepo {
  findRecipients(query: AudienceQuery): Promise<AudienceRecipient[]>;
}

export class CampaignAudienceRepository implements CampaignAudienceRepo {
  constructor(private readonly db: Db) {}

  async findRecipients(query: AudienceQuery): Promise<AudienceRecipient[]> {
    const conditions: SQL[] = [
      eq(owners.clinicId, query.clinicId),
      eq(users.role, 'owner'),
      eq(users.isActive, true),
    ];
    const { filter } = query;
    if (filter.ownerUserIds !== undefined && filter.ownerUserIds.length > 0)
      conditions.push(inArray(users.id, filter.ownerUserIds));
    if (filter.species !== undefined)
      conditions.push(
        filter.species.length === 0
          ? sql`false`
          : sql`exists (
              select 1 from ${pets}
              where ${pets.ownerId} = ${owners.id}
                and ${pets.archivedAt} is null
                and ${inArray(pets.species, filter.species)}
            )`,
      );
    if (filter.vaccinationDue !== undefined) {
      const due = sql`exists (
        select 1 from ${records} as r
        join ${pets} as p on p.id = r.pet_id
        where p.owner_id = ${owners.id}
          and p.archived_at is null
          and r.kind = 'vaccination'
          and r.data->>'nextDueAt' <= ${query.vaccinationDueBy}
          and not exists (
            select 1 from ${records} as later
            where later.pet_id = r.pet_id
              and later.kind = 'vaccination'
              and lower(later.data->>'vaccine') = lower(r.data->>'vaccine')
              and later.occurred_at > r.occurred_at
          )
      )`;
      conditions.push(filter.vaccinationDue ? due : sql`not ${due}`);
    }
    if (query.lastVisitAfter !== null)
      conditions.push(sql`not exists (
        select 1 from ${appointments} as a
        join ${pets} as p on p.id = a.pet_id
        where p.owner_id = ${owners.id}
          and a.status = 'completed'
          and a.starts_at >= ${query.lastVisitAfter.toISOString()}
      )`);
    if (filter.upcomingAppointment !== undefined) {
      const upcoming = sql`exists (
        select 1 from ${appointments} as a
        join ${pets} as p on p.id = a.pet_id
        where p.owner_id = ${owners.id}
          and a.status in ('requested', 'confirmed')
          and a.starts_at > ${query.now.toISOString()}
      )`;
      conditions.push(filter.upcomingAppointment ? upcoming : sql`not ${upcoming}`);
    }
    return this.db
      .select({
        userId: users.id,
        ownerId: owners.id,
        email: users.email,
        displayName: users.displayName,
      })
      .from(owners)
      .innerJoin(users, eq(users.id, owners.userId))
      .where(and(...conditions))
      .orderBy(asc(users.displayName), asc(users.id));
  }
}
