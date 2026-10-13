import type { ClinicsRepo } from '../../src/domain/repositories/clinics.repository.js'
import type { Clinic, NewClinic } from '../../src/domain/schema/clinics.js'
import { baseRow } from './ids.js'

export function materializeClinic(row: NewClinic): Clinic {
  const base = baseRow()
  return {
    id: row.id ?? base.id,
    slug: row.slug,
    name: row.name,
    address: row.address,
    timezone: row.timezone,
    openingHours: row.openingHours,
    isActive: row.isActive ?? true,
    createdAt: row.createdAt ?? base.createdAt,
    updatedAt: row.updatedAt ?? base.updatedAt,
  }
}

/** Drops undefined values so a partial patch never erases a field when spread over a row. */
export function stripUndefined<T extends object>(obj: T): Partial<T> {
  const out: Partial<T> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) Object.assign(out, { [k]: v })
  }
  return out
}

export class FakeClinicsRepository implements ClinicsRepo {
  rows: Clinic[] = []

  async listActive(): Promise<Clinic[]> {
    return this.rows.filter((c) => c.isActive).sort((a, b) => a.name.localeCompare(b.name))
  }
  async listAll(): Promise<Clinic[]> {
    return [...this.rows].sort((a, b) => a.name.localeCompare(b.name))
  }
  async findBySlug(slug: string): Promise<Clinic | undefined> {
    return this.rows.find((c) => c.slug === slug)
  }
  async findById(id: string): Promise<Clinic | undefined> {
    return this.rows.find((c) => c.id === id)
  }
  async create(row: NewClinic): Promise<Clinic> {
    const created = materializeClinic(row)
    this.rows.push(created)
    return created
  }
  async update(id: string, patch: Partial<NewClinic>): Promise<Clinic | undefined> {
    const idx = this.rows.findIndex((c) => c.id === id)
    const current = this.rows[idx]
    if (!current) return undefined
    const updated = materializeClinic({ ...current, ...stripUndefined(patch), id: current.id })
    this.rows[idx] = updated
    return updated
  }
}
