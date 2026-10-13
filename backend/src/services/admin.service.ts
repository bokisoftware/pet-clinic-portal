import type { AppointmentsRepo } from '../domain/repositories/appointments.repository.js'
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js'
import type { PetsRepo } from '../domain/repositories/pets.repository.js'
import type { Clinic } from '../domain/schema/clinics.js'

// Admin-only reads across clinics (section 7, admin). Analytics and knowledge arrive in steps 16 and 21.
export class AdminService {
  constructor(
    private readonly clinics: ClinicsRepo,
    private readonly appointments: AppointmentsRepo,
    private readonly pets: PetsRepo,
  ) {}

  /** Every clinic, active or not, for the admin console. */
  async listClinics(): Promise<Clinic[]> {
    void this.appointments
    void this.pets
    return this.clinics.listAll()
  }
}
