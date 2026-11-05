import type { Appointment, PetRecord } from '../../../../../api/generated';

export type Props = {
  petId: string;
  records: PetRecord[];
  appointments: Appointment[] | undefined;
  timeZone: string | undefined;
};
