import type { ClinicListRow, ClinicsRepo } from '../../src/features/clinics/clinics.repository.js';
import type { Clinic, NewClinic } from '../../src/db/schema/clinics.js';
import type { NewUser, User } from '../../src/db/schema/users.js';
import { baseRow, stripUndefined } from './ids.js';
import type { FakeUsersRepository } from './users.repository.js';

export function materializeClinic(row: NewClinic): Clinic {
  const base = baseRow();
  return {
    id: row.id ?? base.id,
    slug: row.slug,
    name: row.name,
    address: row.address,
    timezone: row.timezone,
    openingHours: row.openingHours,
    isActive: row.isActive ?? true,
    aiOff: row.aiOff ?? [],
    createdAt: row.createdAt ?? base.createdAt,
    updatedAt: row.updatedAt ?? base.updatedAt,
  };
}

export class FakeClinicsRepository implements ClinicsRepo {
  rows: Clinic[] = [];
  sandboxIds = new Set<string>();
  users: FakeUsersRepository | undefined;

  async createWithManager(
    clinic: NewClinic,
    manager: Omit<NewUser, 'clinicId'>,
  ): Promise<{ clinic: Clinic; manager: User }> {
    if (!this.users) throw new Error('FakeClinicsRepository.users is not attached');
    const created = await this.create(clinic);
    return { clinic: created, manager: await this.users.create({ ...manager, clinicId: created.id }) };
  }

  async listActive(): Promise<Clinic[]> {
    return this.rows.filter((c) => c.isActive).sort((a, b) => a.name.localeCompare(b.name));
  }
  async listAll(): Promise<ClinicListRow[]> {
    return [...this.rows]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((clinic) => ({ ...clinic, demoSandbox: this.sandboxIds.has(clinic.id) }));
  }
  async findBySlug(slug: string): Promise<Clinic | undefined> {
    return this.rows.find((c) => c.slug === slug);
  }
  async findByName(name: string): Promise<Clinic | undefined> {
    return this.rows.find((c) => c.name.toLowerCase() === name.toLowerCase());
  }
  async findById(id: string): Promise<Clinic | undefined> {
    return this.rows.find((c) => c.id === id);
  }
  async create(row: NewClinic): Promise<Clinic> {
    const created = materializeClinic(row);
    this.rows.push(created);
    return created;
  }
  async update(id: string, patch: Partial<NewClinic>): Promise<Clinic | undefined> {
    const idx = this.rows.findIndex((c) => c.id === id);
    const current = this.rows[idx];
    if (!current) return undefined;
    const updated = materializeClinic({ ...current, ...stripUndefined(patch), id: current.id });
    this.rows[idx] = updated;
    return updated;
  }
}
