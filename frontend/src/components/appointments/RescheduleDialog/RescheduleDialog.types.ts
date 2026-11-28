import type { Appointment } from '../../../api/generated';

export type Props = {
  open: boolean;
  appointment: Pick<Appointment, 'id' | 'petName' | 'vetUserId' | 'startsAt' | 'endsAt'>;
  clinicSlug: string;
  timeZone: string | undefined;
  onClose: () => void;
};
