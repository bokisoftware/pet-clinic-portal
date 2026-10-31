import { and, eq } from 'drizzle-orm'
import type { Db } from '../db.js'
import { owners, type Owner } from '../schema/owners.js'
import { users, type NewUser, type User } from '../schema/users.js'

export type OwnerWithUser = { owner: Owner; user: User }

export interface OwnersRepo {
  createWithUser(user: NewUser, profile: { phone: string }): Promise<OwnerWithUser>
  findByUserId(clinicId: string, userId: string): Promise<Owner | undefined>
  findById(clinicId: string, ownerId: string): Promise<Owner | undefined>
  updatePhone(clinicId: string, userId: string, phone: string): Promise<Owner | undefined>
}

export class OwnersRepository implements OwnersRepo {
  constructor(private readonly db: Db) {}

  async createWithUser(user: NewUser, profile: { phone: string }): Promise<OwnerWithUser> {
    return this.db.transaction(async (tx) => {
      const [createdUser] = await tx.insert(users).values(user).returning()
      if (!createdUser) throw new Error('insert returned no row')
      if (createdUser.clinicId === null) throw new Error('owner user must have a clinic')
      const [createdOwner] = await tx
        .insert(owners)
        .values({ userId: createdUser.id, clinicId: createdUser.clinicId, phone: profile.phone })
        .returning()
      if (!createdOwner) throw new Error('insert returned no row')
      return { owner: createdOwner, user: createdUser }
    })
  }

  async findByUserId(clinicId: string, userId: string): Promise<Owner | undefined> {
    const [row] = await this.db
      .select()
      .from(owners)
      .where(and(eq(owners.clinicId, clinicId), eq(owners.userId, userId)))
      .limit(1)
    return row
  }

  async updatePhone(clinicId: string, userId: string, phone: string): Promise<Owner | undefined> {
    const [row] = await this.db
      .update(owners)
      .set({ phone })
      .where(and(eq(owners.clinicId, clinicId), eq(owners.userId, userId)))
      .returning()
    return row
  }

  async findById(clinicId: string, ownerId: string): Promise<Owner | undefined> {
    const [row] = await this.db
      .select()
      .from(owners)
      .where(and(eq(owners.clinicId, clinicId), eq(owners.id, ownerId)))
      .limit(1)
    return row
  }
}
