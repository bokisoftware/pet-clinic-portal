import { NotFoundError } from '../common/errors.js';
import { zonedDateIso } from '../common/time.js';
import type { AppointmentsRepo, AppointmentView } from '../domain/repositories/appointments.repository.js';
import type { ClinicsRepo } from '../domain/repositories/clinics.repository.js';
import type { OwnersRepo } from '../domain/repositories/owners.repository.js';
import type { PetsRepo } from '../domain/repositories/pets.repository.js';
import type { RecordsRepo } from '../domain/repositories/records.repository.js';
import type { UsersRepo } from '../domain/repositories/users.repository.js';
import type { Clinic } from '../domain/schema/clinics.js';
import type { Owner } from '../domain/schema/owners.js';
import type { Pet } from '../domain/schema/pets.js';
import type { RecordRow } from '../domain/schema/records.js';
import type { User } from '../domain/schema/users.js';

export type ReportData = {
  view: AppointmentView;
  clinic: Clinic;
  pet: Pet;
  owner: Owner;
  ownerUser: User;
  records: RecordRow[];
};

export class ReportsService {
  constructor(
    private readonly appointments: AppointmentsRepo,
    private readonly clinics: ClinicsRepo,
    private readonly pets: PetsRepo,
    private readonly owners: OwnersRepo,
    private readonly users: UsersRepo,
    private readonly records: RecordsRepo,
  ) {}

  async appointmentReport(appointmentId: string): Promise<ReportData> {
    const view = await this.appointments.findViewInAnyClinic(appointmentId);
    if (!view) throw new NotFoundError('Appointment not found');
    const clinicId = view.appointment.clinicId;
    const [clinic, pet, owner, ownerUser] = await Promise.all([
      this.clinics.findById(clinicId),
      this.pets.findById(clinicId, view.appointment.petId),
      this.owners.findById(clinicId, view.ownerId),
      this.users.findById(view.ownerUserId),
    ]);
    if (!clinic || !pet || !owner || !ownerUser) throw new NotFoundError('Appointment not found');
    const day = zonedDateIso(view.appointment.startsAt, clinic.timezone);
    const records = (await this.records.listByPet(clinicId, pet.id))
      .filter((record) => zonedDateIso(record.occurredAt, clinic.timezone) === day)
      .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
    return { view, clinic, pet, owner, ownerUser, records };
  }
}
