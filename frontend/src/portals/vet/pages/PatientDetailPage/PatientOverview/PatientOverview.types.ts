import type { Appointment, PetRecord } from '../../../../../api/generated/portal';

export type Props = {
  petId: string;
  records: PetRecord[];
  appointments: Appointment[] | undefined;
  timeZone: string | undefined;
};
