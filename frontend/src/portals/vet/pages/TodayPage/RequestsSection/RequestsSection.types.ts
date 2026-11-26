import type { Appointment } from '../../../../../api/generated';

export type Props = {
  pending: Appointment[] | undefined;
  timeZone: string | undefined;
  confirming: boolean;
  onConfirm: (id: string) => void;
};
