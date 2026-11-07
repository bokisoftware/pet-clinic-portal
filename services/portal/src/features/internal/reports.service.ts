import { NotFoundError } from '../../common/http/errors.js';
import { zonedDateIso } from '../../common/time.js';
import type { AppointmentsRepo, AppointmentView } from '../appointments/appointments.repository.js';
import type { ClinicsRepo } from '../clinics/clinics.repository.js';
import type { OwnersRepo } from '../clients/owners.repository.js';
import type { PetsRepo } from '../pets/pets.repository.js';
import type { RecordsRepo } from '../records/records.repository.js';
import type { UsersRepo } from '../auth/users.repository.js';
import type { Clinic } from '../../db/schema/clinics.js';
import type { Owner } from '../../db/schema/owners.js';
import type { Pet } from '../../db/schema/pets.js';
import type { RecordRow } from '../../db/schema/records.js';
import type { User } from '../../db/schema/users.js';

export type ReportData = {
  view: AppointmentView;
  clinic: Clinic;
  pet: Pet;
  owner: Owner;
  ownerUser: User;
  records: RecordRow[];
};

export type ReportsDeps = {
  appointments: AppointmentsRepo;
  clinics: ClinicsRepo;
  pets: PetsRepo;
  owners: OwnersRepo;
  users: UsersRepo;
  records: RecordsRepo;
};

export class ReportsService {
  constructor(private readonly deps: ReportsDeps) {}

  async appointmentReport(appointmentId: string): Promise<ReportData> {
    const view = await this.deps.appointments.findViewInAnyClinic(appointmentId);
    if (!view) throw new NotFoundError('Appointment not found');
    const clinicId = view.appointment.clinicId;
    const [clinic, pet, owner, ownerUser] = await Promise.all([
      this.deps.clinics.findById(clinicId),
      this.deps.pets.findById(clinicId, view.appointment.petId),
      this.deps.owners.findById(clinicId, view.ownerId),
      this.deps.users.findById(view.ownerUserId),
    ]);
    if (!clinic || !pet || !owner || !ownerUser) throw new NotFoundError('Appointment not found');
    const day = zonedDateIso(view.appointment.startsAt, clinic.timezone);
    const records = (await this.deps.records.listByPet(clinicId, pet.id))
      .filter((record) => zonedDateIso(record.occurredAt, clinic.timezone) === day)
      .sort((first, second) => first.occurredAt.getTime() - second.occurredAt.getTime());
    return { view, clinic, pet, owner, ownerUser, records };
  }
}
