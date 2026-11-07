import type { Appointment } from '../../../../../api/generated';
import type { AppointmentActions } from '../AppointmentPage.types';

export type Props = {
  appointment: Appointment;
  isAssigned: boolean;
  actions: AppointmentActions;
  onHomeCare: () => void;
};
