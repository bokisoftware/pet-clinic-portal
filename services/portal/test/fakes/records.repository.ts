import type { RecordsRepo, VaccinationDue } from '../../src/features/records/records.repository.js';
import { recordRow, type NewRecord, type RecordRow } from '../../src/db/schema/records.js';
import { baseRow, stripUndefined } from './ids.js';
import type { FakeOwnersRepository } from './owners.repository.js';
import type { FakePetsRepository } from './pets.repository.js';
import type { FakeUsersRepository } from './users.repository.js';

type Lookups = { pets?: FakePetsRepository; owners?: FakeOwnersRepository; users?: FakeUsersRepository };

export function materializeRecord(row: NewRecord): RecordRow {
  const base = baseRow();
  return recordRow({
    id: row.id ?? base.id,
    petId: row.petId,
    clinicId: row.clinicId,
    authorUserId: row.authorUserId,
    kind: row.kind,
    occurredAt: row.occurredAt,
    data: row.data,
    summary: row.summary ?? null,
    byOwner: row.byOwner ?? false,
    createdAt: row.createdAt ?? base.createdAt,
    updatedAt: row.updatedAt ?? base.updatedAt,
  });
}

export class FakeRecordsRepository implements RecordsRepo {
  rows: RecordRow[] = [];

  constructor(private readonly lookups: Lookups = {}) {}

  async findVaccinationsDueAllClinics(from: string, to: string): Promise<VaccinationDue[]> {
    const out: VaccinationDue[] = [];
    for (const r of this.rows) {
      if (r.kind !== 'vaccination' || !('vaccine' in r.data) || !r.data.nextDueAt) continue;
      if (r.data.nextDueAt < from || r.data.nextDueAt > to) continue;
      const pet = this.lookups.pets?.rows.find((p) => p.id === r.petId);
      if (!pet || pet.archivedAt) continue;
      const owner = this.lookups.owners?.rows.find((o) => o.id === pet.ownerId);
      const user = owner ? this.lookups.users?.rows.find((u) => u.id === owner.userId) : undefined;
      if (!owner || !user || !user.isActive) continue;
      out.push({
        recordId: r.id,
        clinicId: r.clinicId,
        petId: pet.id,
        petName: pet.name,
        vaccine: r.data.vaccine,
        nextDueAt: r.data.nextDueAt,
        ownerUserId: owner.userId,
      });
    }
    return out.sort((a, b) => a.nextDueAt.localeCompare(b.nextDueAt));
  }

  async create(row: NewRecord): Promise<RecordRow> {
    const created = materializeRecord(row);
    this.rows.push(created);
    return created;
  }
  async remove(clinicId: string, recordId: string): Promise<void> {
    this.rows = this.rows.filter((r) => !(r.clinicId === clinicId && r.id === recordId));
  }
  async findById(clinicId: string, recordId: string): Promise<RecordRow | undefined> {
    return this.rows.find((r) => r.clinicId === clinicId && r.id === recordId);
  }
  async listByPet(clinicId: string, petId: string, limit = 500): Promise<RecordRow[]> {
    return this.rows
      .filter((r) => r.clinicId === clinicId && r.petId === petId)
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
      .slice(0, limit);
  }
  async update(
    clinicId: string,
    recordId: string,
    patch: Partial<NewRecord>,
  ): Promise<RecordRow | undefined> {
    const idx = this.rows.findIndex((r) => r.clinicId === clinicId && r.id === recordId);
    const current = this.rows[idx];
    if (!current) return undefined;
    const updated = materializeRecord({ ...current, ...stripUndefined(patch), id: current.id });
    this.rows[idx] = updated;
    return updated;
  }
}
