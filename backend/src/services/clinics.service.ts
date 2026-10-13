import { NotFoundError } from '../common/errors.js'
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js'
import type { UsersRepo } from '../domain/repositories/users.repository.js'
import type { Clinic } from '../domain/schema/clinics.js'

export type StaffMember = { id: string; displayName: string; specialties: string[] }

// Read side (step 3). Write side (create, update, deactivate, staff, availability) lands in step 5.
export class ClinicsService {
  constructor(
    private readonly clinics: ClinicsRepo,
    private readonly users: UsersRepo,
  ) {}

  /** Public list of active clinics for the landing page. */
  async listActive(): Promise<Clinic[]> {
    return this.clinics.listActive()
  }

  /** Public clinic by slug; 404 when unknown. */
  async getBySlug(slug: string): Promise<Clinic> {
    const clinic = await this.clinics.findBySlug(slug)
    if (!clinic) throw new NotFoundError('Clinic not found')
    return clinic
  }

  /** Public list of the clinic's active vets (id, displayName, specialties). */
  async listStaff(slug: string): Promise<StaffMember[]> {
    const clinic = await this.getBySlug(slug)
    const vets = await this.users.listActiveVets(clinic.id)
    return vets.map((v) => ({ id: v.id, displayName: v.displayName, specialties: v.specialties ?? [] }))
  }
}
