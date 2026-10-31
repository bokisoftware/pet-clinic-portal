import type { OwnersRepo, OwnerWithUser } from '../../src/domain/repositories/owners.repository.js'
import type { Owner } from '../../src/domain/schema/owners.js'
import type { NewUser } from '../../src/domain/schema/users.js'
import { baseRow } from './ids.js'
import type { FakeUsersRepository } from './users.repository.js'

export class FakeOwnersRepository implements OwnersRepo {
  rows: Owner[] = []

  constructor(private readonly users: FakeUsersRepository) {}

  async createWithUser(user: NewUser, profile: { phone: string }): Promise<OwnerWithUser> {
    const createdUser = await this.users.create(user)
    if (createdUser.clinicId === null) throw new Error('owner user must have a clinic')
    const owner: Owner = {
      ...baseRow(),
      userId: createdUser.id,
      clinicId: createdUser.clinicId,
      phone: profile.phone,
    }
    this.rows.push(owner)
    return { owner, user: createdUser }
  }
  async findByUserId(clinicId: string, userId: string): Promise<Owner | undefined> {
    return this.rows.find((o) => o.clinicId === clinicId && o.userId === userId)
  }
  async updatePhone(clinicId: string, userId: string, phone: string): Promise<Owner | undefined> {
    const owner = this.rows.find((o) => o.clinicId === clinicId && o.userId === userId)
    if (!owner) return undefined
    owner.phone = phone
    return owner
  }
  async findById(clinicId: string, ownerId: string): Promise<Owner | undefined> {
    return this.rows.find((o) => o.clinicId === clinicId && o.id === ownerId)
  }
}
