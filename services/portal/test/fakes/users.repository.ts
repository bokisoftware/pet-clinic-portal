import type { UsersRepo } from '../../src/features/auth/users.repository.js';
import type { NewUser, User } from '../../src/db/schema/users.js';
import { baseRow, stripUndefined } from './ids.js';

export class FakeUsersRepository implements UsersRepo {
  rows: User[] = [];

  async findById(id: string): Promise<User | undefined> {
    return this.rows.find((u) => u.id === id);
  }
  async findStaffOrOwnerByEmail(clinicId: string, email: string): Promise<User | undefined> {
    return this.rows.find((u) => u.clinicId === clinicId && u.email === email && u.role !== 'admin');
  }
  async findAdminByEmail(email: string): Promise<User | undefined> {
    return this.rows.find((u) => u.clinicId === null && u.email === email && u.role === 'admin');
  }
  async findVetByEmail(email: string): Promise<User | undefined> {
    return this.rows.find((u) => u.email === email && u.role === 'vet');
  }
  async findOwnerByEmail(clinicId: string, email: string): Promise<User | undefined> {
    return this.rows.find((u) => u.clinicId === clinicId && u.email === email && u.role === 'owner');
  }
  async findByLoginTokenHash(tokenHash: string): Promise<User | undefined> {
    return this.rows.find((u) => u.loginTokenHash === tokenHash);
  }
  async findByVerifyTokenHash(tokenHash: string): Promise<User | undefined> {
    return this.rows.find((u) => u.verifyTokenHash === tokenHash);
  }
  async findByInviteTokenHash(tokenHash: string): Promise<User | undefined> {
    return this.rows.find((u) => u.inviteTokenHash === tokenHash);
  }
  async listActiveVets(clinicId: string): Promise<User[]> {
    return this.rows
      .filter((u) => u.clinicId === clinicId && u.role === 'vet' && u.isActive)
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }
  async findVet(clinicId: string, userId: string): Promise<User | undefined> {
    return this.rows.find((u) => u.clinicId === clinicId && u.id === userId && u.role === 'vet');
  }
  async create(row: NewUser): Promise<User> {
    const created = materializeUser(row);
    this.rows.push(created);
    return created;
  }
  async update(clinicId: string, userId: string, patch: Partial<NewUser>): Promise<User | undefined> {
    const idx = this.rows.findIndex((u) => u.clinicId === clinicId && u.id === userId);
    const current = this.rows[idx];
    if (!current) return undefined;
    const updated = materializeUser({ ...current, ...stripUndefined(patch), id: current.id });
    this.rows[idx] = updated;
    return updated;
  }
  async updateById(userId: string, patch: Partial<NewUser>): Promise<User | undefined> {
    const current = this.rows.find((u) => u.id === userId);
    if (!current) return undefined;
    return this.update(current.clinicId ?? '', userId, patch).then(
      (updated) => updated ?? this.replace(current, patch),
    );
  }
  private replace(current: User, patch: Partial<NewUser>): User {
    const updated = materializeUser({ ...current, ...stripUndefined(patch), id: current.id });
    this.rows = this.rows.map((u) => (u.id === current.id ? updated : u));
    return updated;
  }
  async listClinicStaff(clinicId: string): Promise<User[]> {
    return this.rows
      .filter((u) => u.clinicId === clinicId && u.role === 'vet')
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }
  async countActiveManagers(clinicId: string): Promise<number> {
    return this.rows.filter((u) => u.clinicId === clinicId && u.role === 'vet' && u.isActive && u.isManager)
      .length;
  }
  async updateKeepingAManager(
    clinicId: string,
    userId: string,
    patch: Partial<NewUser>,
  ): Promise<User | undefined | 'last-manager'> {
    const managers = this.rows.filter(
      (u) => u.clinicId === clinicId && u.role === 'vet' && u.isActive && u.isManager,
    );
    const losesRole = patch.isManager === false || patch.isActive === false;
    if (losesRole && managers.length <= 1 && managers.some((m) => m.id === userId)) return 'last-manager';
    return this.update(clinicId, userId, patch);
  }
  async reactivateInClinicSince(clinicId: string, since: Date): Promise<number> {
    const rows = this.rows.filter((u) => u.clinicId === clinicId && !u.isActive && u.updatedAt >= since);
    for (const row of rows) row.isActive = true;
    return rows.length;
  }
  async deactivateAllInClinic(clinicId: string): Promise<string[]> {
    const ids: string[] = [];
    this.rows = this.rows.map((u) => {
      if (u.clinicId === clinicId && u.isActive) {
        ids.push(u.id);
        return { ...u, isActive: false };
      }
      return u;
    });
    return ids;
  }
  async listAdministrators(): Promise<User[]> {
    return this.rows
      .filter((u) => u.isActive && (u.role === 'admin' || (u.role === 'vet' && u.isAdmin)))
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }
  async setAdminKeepingOne(userId: string, isAdmin: boolean): Promise<User | undefined | 'last-admin'> {
    const current = await this.listAdministrators();
    if (!isAdmin && current.length <= 1 && current.some((u) => u.id === userId)) return 'last-admin';
    const user = this.rows.find((u) => u.id === userId && u.role === 'vet');
    if (!user) return undefined;
    return this.replace(user, { isAdmin, tokenVersion: user.tokenVersion + 1 });
  }
}

export function materializeUser(row: NewUser): User {
  const base = baseRow();
  return {
    id: row.id ?? base.id,
    clinicId: row.clinicId ?? null,
    email: row.email,
    passwordHash: row.passwordHash ?? null,
    inviteTokenHash: row.inviteTokenHash ?? null,
    inviteExpiresAt: row.inviteExpiresAt ?? null,
    emailVerifiedAt: row.emailVerifiedAt === undefined ? base.createdAt : row.emailVerifiedAt,
    verifyTokenHash: row.verifyTokenHash ?? null,
    loginTokenHash: row.loginTokenHash ?? null,
    loginExpiresAt: row.loginExpiresAt ?? null,
    role: row.role,
    displayName: row.displayName,
    specialties: row.specialties ?? null,
    isManager: row.isManager ?? false,
    isAdmin: row.isAdmin ?? false,
    preferences: row.preferences ?? {},
    tokenVersion: row.tokenVersion ?? 0,
    isActive: row.isActive ?? true,
    createdAt: row.createdAt ?? base.createdAt,
    updatedAt: row.updatedAt ?? base.updatedAt,
  };
}
