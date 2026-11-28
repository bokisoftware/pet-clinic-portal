import { and, eq, gte, inArray, isNull, or, sql } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { users, type NewUser, type User } from '../../db/schema/users.js';
import { inClinic } from '../../db/scoped.js';
import { firstRow } from '../../db/rows.js';

export interface UsersRepo {
  findById(id: string): Promise<User | undefined>;
  findStaffOrOwnerByEmail(clinicId: string, email: string): Promise<User | undefined>;
  findAdminByEmail(email: string): Promise<User | undefined>;
  findVetByEmail(email: string): Promise<User | undefined>;
  findOwnerByEmail(clinicId: string, email: string): Promise<User | undefined>;
  findByInviteTokenHash(tokenHash: string): Promise<User | undefined>;
  findByVerifyTokenHash(tokenHash: string): Promise<User | undefined>;
  findByLoginTokenHash(tokenHash: string): Promise<User | undefined>;
  listActiveVets(clinicId: string): Promise<User[]>;
  findVet(clinicId: string, userId: string): Promise<User | undefined>;
  create(row: NewUser): Promise<User>;
  update(clinicId: string, userId: string, patch: Partial<NewUser>): Promise<User | undefined>;
  updateById(userId: string, patch: Partial<NewUser>): Promise<User | undefined>;
  listClinicStaff(clinicId: string): Promise<User[]>;
  countActiveManagers(clinicId: string): Promise<number>;
  updateKeepingAManager(
    clinicId: string,
    userId: string,
    patch: Partial<NewUser>,
  ): Promise<User | undefined | 'last-manager'>;
  deactivateAllInClinic(clinicId: string): Promise<string[]>;
  reactivateInClinicSince(clinicId: string, since: Date): Promise<number>;
  listAdministrators(): Promise<User[]>;
  setAdminKeepingOne(userId: string, isAdmin: boolean): Promise<User | undefined | 'last-admin'>;
}

export class UsersRepository implements UsersRepo {
  constructor(private readonly db: Db) {}

  async findById(id: string): Promise<User | undefined> {
    const [row] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return row;
  }

  async findStaffOrOwnerByEmail(clinicId: string, email: string): Promise<User | undefined> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(inClinic(users, clinicId, eq(users.email, email), inArray(users.role, ['owner', 'vet'])))
      .limit(1);
    return row;
  }

  async findAdminByEmail(email: string): Promise<User | undefined> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(isNull(users.clinicId), eq(users.email, email), eq(users.role, 'admin')))
      .limit(1);
    return row;
  }

  async findVetByEmail(email: string): Promise<User | undefined> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(and(eq(users.email, email), eq(users.role, 'vet')))
      .limit(1);
    return row;
  }

  async findOwnerByEmail(clinicId: string, email: string): Promise<User | undefined> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(inClinic(users, clinicId, eq(users.email, email), eq(users.role, 'owner')))
      .limit(1);
    return row;
  }

  async findByLoginTokenHash(tokenHash: string): Promise<User | undefined> {
    const [row] = await this.db.select().from(users).where(eq(users.loginTokenHash, tokenHash)).limit(1);
    return row;
  }

  async findByVerifyTokenHash(tokenHash: string): Promise<User | undefined> {
    const [row] = await this.db.select().from(users).where(eq(users.verifyTokenHash, tokenHash)).limit(1);
    return row;
  }

  async findByInviteTokenHash(tokenHash: string): Promise<User | undefined> {
    const [row] = await this.db.select().from(users).where(eq(users.inviteTokenHash, tokenHash)).limit(1);
    return row;
  }

  async listActiveVets(clinicId: string): Promise<User[]> {
    return this.db
      .select()
      .from(users)
      .where(inClinic(users, clinicId, eq(users.role, 'vet'), eq(users.isActive, true)))
      .orderBy(users.displayName);
  }

  async findVet(clinicId: string, userId: string): Promise<User | undefined> {
    const [row] = await this.db
      .select()
      .from(users)
      .where(inClinic(users, clinicId, eq(users.id, userId), eq(users.role, 'vet')))
      .limit(1);
    return row;
  }

  async create(row: NewUser): Promise<User> {
    const created = firstRow(await this.db.insert(users).values(row).returning(), 'users');
    return created;
  }

  async update(clinicId: string, userId: string, patch: Partial<NewUser>): Promise<User | undefined> {
    const [updated] = await this.db
      .update(users)
      .set(patch)
      .where(inClinic(users, clinicId, eq(users.id, userId)))
      .returning();
    return updated;
  }

  async updateById(userId: string, patch: Partial<NewUser>): Promise<User | undefined> {
    const [updated] = await this.db.update(users).set(patch).where(eq(users.id, userId)).returning();
    return updated;
  }

  async listClinicStaff(clinicId: string): Promise<User[]> {
    return this.db
      .select()
      .from(users)
      .where(inClinic(users, clinicId, eq(users.role, 'vet')))
      .orderBy(users.displayName);
  }

  async countActiveManagers(clinicId: string): Promise<number> {
    const rows = await this.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.clinicId, clinicId),
          eq(users.role, 'vet'),
          eq(users.isActive, true),
          eq(users.isManager, true),
        ),
      );
    return rows.length;
  }

  async updateKeepingAManager(
    clinicId: string,
    userId: string,
    patch: Partial<NewUser>,
  ): Promise<User | undefined | 'last-manager'> {
    return this.db.transaction(async (tx) => {
      const managers = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.clinicId, clinicId),
            eq(users.role, 'vet'),
            eq(users.isActive, true),
            eq(users.isManager, true),
          ),
        )
        .for('update');
      const losesRole = patch.isManager === false || patch.isActive === false;
      if (losesRole && managers.length <= 1 && managers.some((manager) => manager.id === userId))
        return 'last-manager';
      const [updated] = await tx
        .update(users)
        .set(patch)
        .where(inClinic(users, clinicId, eq(users.id, userId)))
        .returning();
      return updated;
    });
  }

  async reactivateInClinicSince(clinicId: string, since: Date): Promise<number> {
    const rows = await this.db
      .update(users)
      .set({ isActive: true })
      .where(inClinic(users, clinicId, and(eq(users.isActive, false), gte(users.updatedAt, since))))
      .returning({ id: users.id });
    return rows.length;
  }

  async deactivateAllInClinic(clinicId: string): Promise<string[]> {
    const rows = await this.db
      .update(users)
      .set({ isActive: false })
      .where(inClinic(users, clinicId, eq(users.isActive, true)))
      .returning({ id: users.id });
    return rows.map((row) => row.id);
  }

  async listAdministrators(): Promise<User[]> {
    return this.db.select().from(users).where(administrators).orderBy(users.displayName);
  }

  async setAdminKeepingOne(userId: string, isAdmin: boolean): Promise<User | undefined | 'last-admin'> {
    return this.db.transaction(async (tx) => {
      const current = await tx.select({ id: users.id }).from(users).where(administrators).for('update');
      if (!isAdmin && current.length <= 1 && current.some((user) => user.id === userId)) return 'last-admin';
      const [updated] = await tx
        .update(users)
        .set({ isAdmin, tokenVersion: sql`${users.tokenVersion} + 1` })
        .where(and(eq(users.id, userId), eq(users.role, 'vet')))
        .returning();
      return updated;
    });
  }
}

const administrators = and(
  eq(users.isActive, true),
  or(eq(users.role, 'admin'), and(eq(users.role, 'vet'), eq(users.isAdmin, true))),
);
