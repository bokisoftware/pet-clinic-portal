import type { InvoiceDetailResponse } from '../api/generated/billing';
import type { Appointment, Pet, PetRecord, StaffMember } from '../api/generated/portal';

export type OwnerData = {
  pets: Pet[];
  appointments: Appointment[];
  records: Record<string, PetRecord[]>;
  staff: StaffMember[];
  invoices: InvoiceDetailResponse[];
};
