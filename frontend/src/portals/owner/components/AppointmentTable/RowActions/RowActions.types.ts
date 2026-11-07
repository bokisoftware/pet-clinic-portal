import type { Appointment } from '../../../../../api/generated';

export type Props = {
  appointment: Appointment;
  now: number;
  onCancel: (appointment: Appointment) => void;
  onPrepare?: ((appointment: Appointment) => void) | undefined;
};
