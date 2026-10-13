import { and, eq } from 'drizzle-orm'
import type { Db } from '../db.js'
import { clinics, type Clinic, type NewClinic } from '../schema/clinics.js'

// Clinics are the tenant itself, so these methods are not clinic-scoped.

export interface ClinicsRepo {
  listActive(): Promise<Clinic[]>
  listAll(): Promise<Clinic[]>
  findBySlug(slug: string): Promise<Clinic | undefined>
  findById(id: string): Promise<Clinic | undefined>
  create(row: NewClinic): Promise<Clinic>
  update(id: string, patch: Partial<NewClinic>): Promise<Clinic | undefined>
}

export class ClinicsRepository implements ClinicsRepo {
  constructor(private readonly db: Db) {}

  async listActive(): Promise<Clinic[]> {
    return this.db.select().from(clinics).where(eq(clinics.isActive, true)).orderBy(clinics.name)
  }

  async listAll(): Promise<Clinic[]> {
    return this.db.select().from(clinics).orderBy(clinics.name)
  }

  async findBySlug(slug: string): Promise<Clinic | undefined> {
    const [row] = await this.db.select().from(clinics).where(eq(clinics.slug, slug)).limit(1)
    return row
  }

  async findById(id: string): Promise<Clinic | undefined> {
    const [row] = await this.db.select().from(clinics).where(eq(clinics.id, id)).limit(1)
    return row
  }

  async create(row: NewClinic): Promise<Clinic> {
    const [created] = await this.db.insert(clinics).values(row).returning()
    if (!created) throw new Error('insert returned no row')
    return created
  }

  async update(id: string, patch: Partial<NewClinic>): Promise<Clinic | undefined> {
    const [updated] = await this.db
      .update(clinics)
      .set(patch)
      .where(and(eq(clinics.id, id)))
      .returning()
    return updated
  }
}
