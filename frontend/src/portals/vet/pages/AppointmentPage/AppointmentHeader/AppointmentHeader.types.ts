import type { ReactNode } from 'react';
import type { Appointment, Patient } from '../../../../../api/generated';

export type Props = {
  appointment: Appointment;
  patient: Patient | undefined;
  timeZone: string | undefined;
  actions: ReactNode;
  tabs: ReactNode;
};
