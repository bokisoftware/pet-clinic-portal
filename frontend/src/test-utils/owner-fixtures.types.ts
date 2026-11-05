import type { InvoiceDetailResponse, Appointment, Pet, PetRecord, StaffMember } from '../api/generated';

export type OwnerData = {
  pets: Pet[];
  appointments: Appointment[];
  records: Record<string, PetRecord[]>;
  staff: StaffMember[];
  invoices: InvoiceDetailResponse[];
};
