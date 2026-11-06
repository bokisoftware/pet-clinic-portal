import { and, eq, getTableColumns, sql } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { clinics, type Clinic, type NewClinic } from '../../db/schema/clinics.js';
import { users, type NewUser, type User } from '../../db/schema/users.js';

export type ClinicListRow = Clinic & { demoSandbox: boolean };

export interface ClinicsRepo {
  listActive(): Promise<Clinic[]>;
  listAll(): Promise<ClinicListRow[]>;
  findBySlug(slug: string): Promise<Clinic | undefined>;
  findByName(name: string): Promise<Clinic | undefined>;
  findById(id: string): Promise<Clinic | undefined>;
  create(row: NewClinic): Promise<Clinic>;
  update(id: string, patch: Partial<NewClinic>): Promise<Clinic | undefined>;
  createWithManager(
    clinic: NewClinic,
    manager: Omit<NewUser, 'clinicId'>,
  ): Promise<{ clinic: Clinic; manager: User }>;
}

const sandboxesLast = sql`${clinics.id} in (select clinic_id from demo_sandboxes)`;

export class ClinicsRepository implements ClinicsRepo {
  constructor(private readonly db: Db) {}

  async listActive(): Promise<Clinic[]> {
    return this.db.select().from(clinics).where(eq(clinics.isActive, true)).orderBy(clinics.name);
  }

  async listAll(): Promise<ClinicListRow[]> {
    return this.db
      .select({ ...getTableColumns(clinics), demoSandbox: sql<boolean>`${sandboxesLast}` })
      .from(clinics)
      .orderBy(sandboxesLast, clinics.name);
  }

  async findBySlug(slug: string): Promise<Clinic | undefined> {
    const [row] = await this.db.select().from(clinics).where(eq(clinics.slug, slug)).limit(1);
    return row;
  }

  async findByName(name: string): Promise<Clinic | undefined> {
    const [row] = await this.db
      .select()
      .from(clinics)
      .where(sql`lower(${clinics.name}) = lower(${name})`)
      .limit(1);
    return row;
  }

  async findById(id: string): Promise<Clinic | undefined> {
    const [row] = await this.db.select().from(clinics).where(eq(clinics.id, id)).limit(1);
    return row;
  }

  async create(row: NewClinic): Promise<Clinic> {
    const [created] = await this.db.insert(clinics).values(row).returning();
    if (!created) throw new Error('insert returned no row');
    return created;
  }

  async createWithManager(
    clinic: NewClinic,
    manager: Omit<NewUser, 'clinicId'>,
  ): Promise<{ clinic: Clinic; manager: User }> {
    return this.db.transaction(async (tx) => {
      const [createdClinic] = await tx.insert(clinics).values(clinic).returning();
      if (!createdClinic) throw new Error('insert returned no row');
      const [createdUser] = await tx
        .insert(users)
        .values({ ...manager, clinicId: createdClinic.id })
        .returning();
      if (!createdUser) throw new Error('insert returned no row');
      return { clinic: createdClinic, manager: createdUser };
    });
  }

  async update(id: string, patch: Partial<NewClinic>): Promise<Clinic | undefined> {
    const [updated] = await this.db
      .update(clinics)
      .set(patch)
      .where(and(eq(clinics.id, id)))
      .returning();
    return updated;
  }
}
