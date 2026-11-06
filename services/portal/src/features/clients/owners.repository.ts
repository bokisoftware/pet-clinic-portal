import { and, asc, count, eq, isNull, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../../db/connection.js';
import { owners, type Owner } from '../../db/schema/owners.js';
import { pets } from '../../db/schema/pets.js';
import { users, type NewUser, type User } from '../../db/schema/users.js';
import { inClinic } from '../../db/scoped.js';

export const portalActive = sql<boolean>`${users.passwordHash} is not null`;

export type OwnerWithUser = { owner: Owner; user: User };
export type ClientRow = {
  owner: Owner;
  displayName: string;
  email: string;
  portalActive: boolean;
  petCount: number;
};

export interface OwnersRepo {
  createWithUser(user: NewUser, profile: { phone: string }): Promise<OwnerWithUser>;
  findByUserId(clinicId: string, userId: string): Promise<Owner | undefined>;
  findById(clinicId: string, ownerId: string): Promise<Owner | undefined>;
  updatePhone(clinicId: string, userId: string, phone: string): Promise<Owner | undefined>;
  listClients(clinicId: string): Promise<ClientRow[]>;
  findClient(clinicId: string, ownerId: string): Promise<ClientRow | undefined>;
}

export class OwnersRepository implements OwnersRepo {
  constructor(private readonly db: Db) {}

  async createWithUser(user: NewUser, profile: { phone: string }): Promise<OwnerWithUser> {
    return this.db.transaction(async (tx) => {
      const [createdUser] = await tx.insert(users).values(user).returning();
      if (!createdUser) throw new Error('insert returned no row');
      if (createdUser.clinicId === null) throw new Error('owner user must have a clinic');
      const [createdOwner] = await tx
        .insert(owners)
        .values({ userId: createdUser.id, clinicId: createdUser.clinicId, phone: profile.phone })
        .returning();
      if (!createdOwner) throw new Error('insert returned no row');
      return { owner: createdOwner, user: createdUser };
    });
  }

  async findByUserId(clinicId: string, userId: string): Promise<Owner | undefined> {
    const [row] = await this.db
      .select()
      .from(owners)
      .where(inClinic(owners, clinicId, eq(owners.userId, userId)))
      .limit(1);
    return row;
  }

  async updatePhone(clinicId: string, userId: string, phone: string): Promise<Owner | undefined> {
    const [row] = await this.db
      .update(owners)
      .set({ phone })
      .where(inClinic(owners, clinicId, eq(owners.userId, userId)))
      .returning();
    return row;
  }

  async findById(clinicId: string, ownerId: string): Promise<Owner | undefined> {
    const [row] = await this.db
      .select()
      .from(owners)
      .where(inClinic(owners, clinicId, eq(owners.id, ownerId)))
      .limit(1);
    return row;
  }

  async listClients(clinicId: string): Promise<ClientRow[]> {
    return this.clientQuery(inClinic(owners, clinicId)).orderBy(asc(users.displayName));
  }

  async findClient(clinicId: string, ownerId: string): Promise<ClientRow | undefined> {
    const [row] = await this.clientQuery(inClinic(owners, clinicId, eq(owners.id, ownerId)));
    return row;
  }

  private clientQuery(where: SQL) {
    return this.db
      .select({
        owner: owners,
        displayName: users.displayName,
        email: users.email,
        portalActive,
        petCount: count(pets.id),
      })
      .from(owners)
      .innerJoin(users, eq(users.id, owners.userId))
      .leftJoin(pets, and(eq(pets.ownerId, owners.id), isNull(pets.archivedAt)))
      .where(where)
      .groupBy(owners.id, users.id)
      .$dynamic();
  }
}
